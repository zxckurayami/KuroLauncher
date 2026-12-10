use crate::{
    auth, boost,
    lifecycle::{LaunchSession, MainWindow},
    logs, runtime, skins,
    util::{self, err, hidden, text},
    AppState,
};
use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, HashMap, HashSet},
    fs,
    path::{Path, PathBuf},
    sync::{atomic::Ordering, Arc, Mutex},
};
use tauri::Emitter;
const MANIFEST: &str = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
const PROGRESS: &str = "launcher:installProgress";
pub async fn manifest(state: &AppState) -> Result<Value, String> {
    match state.client.get(MANIFEST).send().await {
        Ok(response) => {
            let value = response
                .error_for_status()
                .map_err(err)?
                .json::<Value>()
                .await
                .map_err(err)?;
            state.write_json("version_manifest.json", &value)?;
            Ok(value)
        }
        Err(error) => {
            let cached = state.read_json("version_manifest.json", &json!(null))?;
            if cached["versions"].is_array() {
                Ok(cached)
            } else {
                Err(err(error))
            }
        }
    }
}
fn version_dir(state: &AppState, id: &str) -> Result<PathBuf, String> {
    if id.contains(['/', '\\', ':']) || id == "." || id == ".." {
        return Err("Invalid version ID".into());
    }
    util::safe_join(&state.root.join("minecraft/versions"), id)
}
async fn metadata(state: &AppState, id: &str) -> Result<Value, String> {
    let path = version_dir(state, id)?.join(format!("{id}.json"));
    if path.is_file() {
        return util::read_json(&path, &json!({}));
    }
    let versions = manifest(state).await?;
    let item = versions["versions"]
        .as_array()
        .and_then(|v| v.iter().find(|v| text(v, "id") == id))
        .ok_or(format!("Minecraft {id} отсутствует в официальном manifest"))?;
    util::download(
        &state.client,
        text(item, "url"),
        &path,
        item["sha1"].as_str(),
    )
    .await?;
    util::read_json(&path, &json!({}))
}
fn library_key(lib: &Value) -> String {
    let name = text(lib, "name");
    let parts: Vec<_> = name.split(':').collect();
    if parts.len() >= 3 {
        format!("{}:{}:{}", parts[0], parts[1], parts.get(3).unwrap_or(&""))
    } else {
        name.into()
    }
}
pub fn merge(parent: Value, child: Value) -> Value {
    let mut result = parent.clone();
    if let Some(fields) = child.as_object() {
        for (k, v) in fields {
            if !matches!(k.as_str(), "libraries" | "arguments") {
                result[k] = v.clone();
            }
        }
    }
    let mut libs = BTreeMap::new();
    for lib in parent["libraries"]
        .as_array()
        .into_iter()
        .flatten()
        .chain(child["libraries"].as_array().into_iter().flatten())
    {
        libs.insert(library_key(lib), lib.clone());
    }
    result["libraries"] = json!(libs.into_values().collect::<Vec<_>>());
    for kind in ["jvm", "game"] {
        let args: Vec<_> = parent["arguments"][kind]
            .as_array()
            .into_iter()
            .flatten()
            .chain(child["arguments"][kind].as_array().into_iter().flatten())
            .cloned()
            .collect();
        if !args.is_empty() {
            result["arguments"][kind] = json!(args);
        }
    }
    if child["minecraftArguments"].is_string() && child["arguments"]["game"].is_null() {
        if let Some(arguments) = result["arguments"].as_object_mut() {
            arguments.remove("game");
        }
    }
    result
}
pub async fn resolve(state: &AppState, id: &str) -> Result<(Value, String), String> {
    let mut chain = vec![];
    let mut current = id.to_owned();
    let mut visited = HashSet::new();
    loop {
        if !visited.insert(current.clone()) || chain.len() > 20 {
            return Err("Cyclic version inheritance".into());
        }
        let data = metadata(state, &current).await?;
        let parent = text(&data, "inheritsFrom").to_owned();
        chain.push(data);
        if parent.is_empty() {
            break;
        }
        current = parent;
    }
    let base = current;
    let mut data = json!({});
    for part in chain.into_iter().rev() {
        data = merge(data, part);
    }
    Ok((data, base))
}
pub fn allowed(rules: &Value) -> bool {
    let Some(rules) = rules.as_array() else {
        return true;
    };
    let mut allow = false;
    for rule in rules {
        let os = &rule["os"];
        let name = text(os, "name");
        let arch = text(os, "arch");
        let arch_ok = arch.is_empty()
            || arch == "x86_64"
            || arch == "amd64"
            || (arch == "x86" && cfg!(target_pointer_width = "32"))
            || (arch == "aarch64" && cfg!(target_arch = "aarch64"));
        let os_ok = name.is_empty()
            || name == std::env::consts::OS
            || (name == "osx" && cfg!(target_os = "macos"));
        let features_ok = rule["features"]
            .as_object()
            .is_none_or(|m| m.iter().all(|(_, v)| v == false));
        let version_ok = text(os, "version").is_empty()
            || regex::Regex::new(text(os, "version")).is_ok_and(|re| re.is_match("10.0"));
        if os_ok && arch_ok && features_ok && version_ok {
            allow = text(rule, "action") == "allow";
        }
    }
    allow
}
pub fn maven_path(name: &str) -> Result<String, String> {
    let (name, ext) = name.split_once('@').unwrap_or((name, "jar"));
    let p: Vec<_> = name.split(':').collect();
    if p.len() < 3 || p.len() > 4 {
        return Err(format!("Invalid Maven coordinate {name}"));
    }
    Ok(format!(
        "{}/{}/{}/{}-{}{}.{}",
        p[0].replace('.', "/"),
        p[1],
        p[2],
        p[1],
        p[2],
        p.get(3).map(|c| format!("-{c}")).unwrap_or_default(),
        ext
    ))
}
async fn libraries(
    state: &AppState,
    app: &tauri::AppHandle,
    data: &Value,
    natives: Option<&Path>,
) -> Result<Vec<PathBuf>, String> {
    let mut cp = vec![];
    let libs = data["libraries"].as_array().cloned().unwrap_or_default();
    let count = libs.len() as u64;
    for (index, lib) in libs.iter().enumerate() {
        if !allowed(&lib["rules"]) {
            continue;
        }
        let base = lib["url"]
            .as_str()
            .unwrap_or("https://libraries.minecraft.net/");
        let default_path = maven_path(text(lib, "name"))?;
        let artifact = &lib["downloads"]["artifact"];
        let relative = artifact["path"].as_str().unwrap_or(&default_path);
        let path = util::safe_join(&state.root.join("minecraft/libraries"), relative)?;
        let classifier_only = lib["natives"].is_object() && lib["downloads"]["artifact"].is_null();
        if !classifier_only {
            if artifact["url"].as_str() == Some("") {
                if !path.is_file()
                    || artifact["sha1"].as_str().is_some_and(|sha| {
                        !util::hash_file(&path).is_ok_and(|actual| actual.eq_ignore_ascii_case(sha))
                    })
                {
                    return Err(format!("Processor-generated library is missing or corrupt: {}. Reinstall the mod loader.",path.display()));
                }
                cp.push(path);
                continue;
            }
            let url = artifact["url"]
                .as_str()
                .map(str::to_owned)
                .unwrap_or(format!(
                    "{}{relative}",
                    if base.ends_with('/') {
                        base.to_owned()
                    } else {
                        format!("{base}/")
                    }
                ));
            if !path.is_file() || artifact["sha1"].is_string() {
                util::download(&state.client, &url, &path, artifact["sha1"].as_str()).await?;
            }
            cp.push(path);
        }
        if let Some(dest) = natives {
            let classifier = lib["natives"][std::env::consts::OS].as_str().map(|s| {
                s.replace(
                    "${arch}",
                    if cfg!(target_pointer_width = "64") {
                        "64"
                    } else {
                        "32"
                    },
                )
            });
            if let Some(classifier) = classifier {
                let item = &lib["downloads"]["classifiers"][&classifier];
                let named = format!("{}:{classifier}", text(lib, "name"));
                let fallback = maven_path(&named)?;
                let relative = item["path"].as_str().unwrap_or(&fallback);
                let path = util::safe_join(&state.root.join("minecraft/libraries"), relative)?;
                let url = item["url"]
                    .as_str()
                    .map(str::to_owned)
                    .unwrap_or(format!("{base}{relative}"));
                util::download(&state.client, &url, &path, item["sha1"].as_str()).await?;
                extract_natives(&path, dest, &lib["extract"]["exclude"])?;
            }
        }
        state.progress(
            app,
            PROGRESS,
            "Проверка библиотек Minecraft",
            index as u64 + 1,
            count,
        );
    }
    Ok(cp)
}
fn extract_natives(archive: &Path, dest: &Path, excludes: &Value) -> Result<(), String> {
    let mut zip = zip::ZipArchive::new(fs::File::open(archive).map_err(err)?).map_err(err)?;
    for i in 0..zip.len() {
        let mut item = zip.by_index(i).map_err(err)?;
        let name = item.name().map_err(err)?.into_owned();
        if item.is_dir()
            || name.starts_with("META-INF/")
            || excludes.as_array().is_some_and(|v| {
                v.iter()
                    .any(|e| e.as_str().is_some_and(|s| name.starts_with(s)))
            })
        {
            continue;
        }
        if item.unix_mode().is_some_and(|m| m & 0o170000 == 0o120000) {
            return Err("Native archive symlink".into());
        }
        let target = util::safe_join(dest, &name)?;
        fs::create_dir_all(target.parent().ok_or("Invalid native path")?).map_err(err)?;
        let mut file = fs::File::create(target).map_err(err)?;
        std::io::copy(&mut item, &mut file).map_err(err)?;
    }
    Ok(())
}
async fn assets(
    state: &AppState,
    app: &tauri::AppHandle,
    data: &Value,
    game: &Path,
) -> Result<String, String> {
    let index = &data["assetIndex"];
    let id = index["id"]
        .as_str()
        .or(data["assets"].as_str())
        .unwrap_or("legacy");
    let root = state.root.join("minecraft/assets");
    let path = util::safe_join(&root.join("indexes"), &format!("{id}.json"))?;
    if let Some(url) = index["url"].as_str() {
        util::download(&state.client, url, &path, index["sha1"].as_str()).await?;
    } else if !path.exists() {
        return Ok(root.to_string_lossy().into_owned());
    }
    let value = util::read_json(&path, &json!({}))?;
    let objects = value["objects"].as_object().ok_or("Invalid assets index")?;
    let entries: Vec<(String, Value)> = objects
        .iter()
        .map(|(name, item)| (name.clone(), item.clone()))
        .collect();
    let futures = entries.into_iter().map(|(name, item)| {
        let root = root.clone();
        async move {
            let hash = text(&item, "hash");
            if hash.len() != 40 || !hash.bytes().all(|b| b.is_ascii_hexdigit()) {
                return Err("Invalid asset hash".into());
            }
            let object = root.join("objects").join(&hash[..2]).join(hash);
            util::download(
                &state.client,
                &format!(
                    "https://resources.download.minecraft.net/{}/{hash}",
                    &hash[..2]
                ),
                &object,
                Some(hash),
            )
            .await?;
            Ok::<_, String>((name, object))
        }
    });
    use futures_util::{stream, StreamExt, TryStreamExt};
    let mut completed = 0u64;
    let downloaded = stream::iter(futures)
        .buffer_unordered(12)
        .map_ok(|pair| {
            completed += 1;
            if completed % 50 == 0 {
                state.progress(
                    app,
                    PROGRESS,
                    "Загрузка ресурсов Minecraft",
                    completed,
                    objects.len() as u64,
                );
            }
            pair
        })
        .try_collect::<Vec<_>>()
        .await?;
    let virtual_root = root.join("virtual").join(id);
    for (name, source) in downloaded {
        for target in [
            if value["virtual"] == true {
                Some(util::safe_join(&virtual_root, &name)?)
            } else {
                None
            },
            if value["map_to_resources"] == true {
                Some(util::safe_join(&game.join("resources"), &name)?)
            } else {
                None
            },
        ]
        .into_iter()
        .flatten()
        {
            if !target.is_file() {
                fs::create_dir_all(target.parent().ok_or("Invalid asset target")?).map_err(err)?;
                if fs::hard_link(&source, &target).is_err() {
                    fs::copy(&source, &target).map_err(err)?;
                }
            }
        }
    }
    Ok(if value["virtual"] == true {
        virtual_root
    } else {
        root
    }
    .to_string_lossy()
    .into_owned())
}
pub async fn install(state: &AppState, app: &tauri::AppHandle, id: &str) -> Result<(), String> {
    let (data, base) = resolve(state, id).await?;
    let base_data = metadata(state, &base).await?;
    let client = &base_data["downloads"]["client"];
    let jar = version_dir(state, &base)?.join(format!("{base}.jar"));
    if client["url"].is_string() {
        util::download(
            &state.client,
            text(client, "url"),
            &jar,
            client["sha1"].as_str(),
        )
        .await?;
    } else if !jar.is_file() {
        return Err("Minecraft client JAR unavailable".into());
    }
    libraries(state, app, &data, None).await?;
    assets(state, app, &data, &state.root.join("minecraft")).await?;
    state.progress(
        app,
        PROGRESS,
        &format!("Minecraft {id} установлен"),
        100,
        100,
    );
    Ok(())
}
fn numeric_key(value: &str) -> Vec<u64> {
    regex::Regex::new(r"\d+")
        .unwrap()
        .find_iter(value)
        .filter_map(|s| s.as_str().parse().ok())
        .collect()
}
pub async fn loader_versions(state: &AppState, mc: &str, loader: &str) -> Result<Value, String> {
    if loader == "vanilla" {
        return Ok(json!([]));
    }
    if ["fabric", "quilt"].contains(&loader) {
        let base = if loader == "fabric" {
            "https://meta.fabricmc.net/v2"
        } else {
            "https://meta.quiltmc.org/v3"
        };
        let list = state
            .client
            .get(format!("{base}/versions/loader/{mc}"))
            .send()
            .await
            .map_err(err)?
            .error_for_status()
            .map_err(err)?
            .json::<Value>()
            .await
            .map_err(err)?;
        return Ok(json!(list
            .as_array()
            .unwrap_or(&vec![])
            .iter()
            .map(|v| json!({"version":v["loader"]["version"],"stable":v["loader"]["stable"]}))
            .collect::<Vec<_>>()));
    }
    let (url, prefix, project) = if loader == "forge" {
        (
            "https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml",
            format!("{mc}-"),
            "forge",
        )
    } else if loader == "neoforge" {
        let parts = numeric_key(mc);
        if mc == "1.20.1" {
            (
                "https://maven.neoforged.net/releases/net/neoforged/forge/maven-metadata.xml",
                format!("{mc}-"),
                "forge",
            )
        } else if parts.len() >= 2 && parts[0] == 1 && parts[1] >= 20 {
            (
                "https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml",
                format!("{}.{}.", parts[1], parts.get(2).unwrap_or(&0)),
                "neoforge",
            )
        } else if parts.len() >= 2 && parts[0] >= 26 {
            (
                "https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml",
                format!("{}.{}.{}.", parts[0], parts[1], parts.get(2).unwrap_or(&0)),
                "neoforge",
            )
        } else {
            return Ok(json!([]));
        }
    } else {
        return Err("Unknown mod loader".into());
    };
    let xml = state
        .client
        .get(url)
        .send()
        .await
        .map_err(err)?
        .error_for_status()
        .map_err(err)?
        .text()
        .await
        .map_err(err)?;
    let re = regex::Regex::new(r"<version>([^<]+)</version>").unwrap();
    let mut versions: Vec<String> = re
        .captures_iter(&xml)
        .map(|c| c[1].trim().to_owned())
        .filter(|v| v.starts_with(&prefix))
        .collect();
    versions.sort_by_key(|v| std::cmp::Reverse(numeric_key(v)));
    Ok(json!(versions.iter().map(|v|json!({"version":if loader=="forge"{v.strip_prefix(&prefix).unwrap_or(v).strip_suffix(&format!("-{mc}")).unwrap_or(v.strip_prefix(&prefix).unwrap_or(v))}else{v},"artifactVersion":v,"project":project,"mcversion":mc,"stable":!v.contains("beta")&&!v.contains("alpha")})).collect::<Vec<_>>()))
}
async fn ensure_loader(
    state: &AppState,
    app: &tauri::AppHandle,
    profile: &Value,
    java: &Path,
) -> Result<String, String> {
    let mc = text(profile, "versionId");
    let loader = text(profile, "loader");
    let version = text(profile, "loaderVersion");
    if loader.is_empty() || loader == "vanilla" {
        return Ok(mc.into());
    }
    if version.is_empty() {
        return Err("Выберите версию загрузчика".into());
    }
    let wanted = if loader == "fabric" {
        format!("fabric-loader-{version}-{mc}")
    } else if loader == "quilt" {
        format!("quilt-loader-{version}-{mc}")
    } else if loader == "neoforge" && mc != "1.20.1" {
        format!("neoforge-{version}")
    } else {
        format!("{mc}-forge-{version}")
    };
    if version_dir(state, &wanted)?
        .join(format!("{wanted}.json"))
        .exists()
    {
        return Ok(wanted);
    }
    state.progress(
        app,
        "launcher:launchProgress",
        &format!("Установка {loader} {version}"),
        0,
        100,
    );
    if ["fabric", "quilt"].contains(&loader) {
        let base = if loader == "fabric" {
            "https://meta.fabricmc.net/v2"
        } else {
            "https://meta.quiltmc.org/v3"
        };
        let data = state
            .client
            .get(format!(
                "{base}/versions/loader/{mc}/{version}/profile/json"
            ))
            .send()
            .await
            .map_err(err)?
            .error_for_status()
            .map_err(err)?
            .json::<Value>()
            .await
            .map_err(err)?;
        let id = text(&data, "id");
        if id.is_empty() {
            return Err("Invalid loader metadata".into());
        }
        util::write_json(&version_dir(state, id)?.join(format!("{id}.json")), &data)?;
        return Ok(id.into());
    }
    if loader == "forge" && numeric_key(mc).get(1).is_some_and(|v| *v < 5) {
        return install_legacy_forge(state, app, profile).await;
    }
    let list = loader_versions(state, mc, loader).await?;
    let selected = list
        .as_array()
        .and_then(|v| v.iter().find(|v| text(v, "version") == version))
        .ok_or("Loader version is unavailable")?;
    let artifact = text(selected, "artifactVersion");
    let project = if loader == "forge" {
        "forge"
    } else {
        text(selected, "project")
    };
    let base = if loader == "forge" {
        "https://maven.minecraftforge.net/net/minecraftforge"
    } else {
        "https://maven.neoforged.net/releases/net/neoforged"
    };
    let installer = state
        .root
        .join("installers")
        .join(format!("{loader}-{artifact}.jar"));
    util::download(
        &state.client,
        &format!("{base}/{project}/{artifact}/{project}-{artifact}-installer.jar"),
        &installer,
        None,
    )
    .await?;
    let root = state.root.join("minecraft");
    let launcher_profiles = root.join("launcher_profiles.json");
    if !launcher_profiles.exists() {
        util::write_json(&launcher_profiles, &json!({"profiles":{}}))?;
    }
    let mut command = tokio::process::Command::new(java);
    command
        .args(["-Djava.awt.headless=true", "-jar"])
        .arg(&installer)
        .arg("--installClient")
        .arg(&root)
        .current_dir(&root)
        .kill_on_drop(true);
    hidden(&mut command);
    let output = tokio::time::timeout(std::time::Duration::from_secs(900), command.output())
        .await
        .map_err(|_| "Mod loader installation timed out")?
        .map_err(err)?;
    let log = format!(
        "{}\n{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
    let _ = logs::append(&root, "installer", &log);
    if !output.status.success() {
        return Err(format!(
            "{loader} installer failed: {}",
            log.chars()
                .rev()
                .take(1600)
                .collect::<String>()
                .chars()
                .rev()
                .collect::<String>()
        ));
    }
    if version_dir(state, &wanted)?
        .join(format!("{wanted}.json"))
        .exists()
    {
        return Ok(wanted);
    }
    // Installer versions use several historical naming conventions. Trust the
    // generated JSON's inheritance and loader version, never an unrelated file.
    for entry in fs::read_dir(root.join("versions"))
        .map_err(err)?
        .filter_map(Result::ok)
    {
        let id = entry.file_name().to_string_lossy().into_owned();
        let path = entry.path().join(format!("{id}.json"));
        if path.is_file() {
            let data = util::read_json(&path, &json!({}))?;
            if text(&data, "inheritsFrom") == mc
                && id.to_lowercase().contains("forge")
                && id.contains(version)
            {
                return Ok(id);
            }
        }
    }
    Err(format!(
        "{loader} installer did not create a usable version JSON"
    ))
}
async fn install_legacy_forge(
    state: &AppState,
    app: &tauri::AppHandle,
    profile: &Value,
) -> Result<String, String> {
    let mc = text(profile, "versionId");
    let version = text(profile, "loaderVersion");
    let list = loader_versions(state, mc, "forge").await?;
    let artifact = list
        .as_array()
        .and_then(|v| v.iter().find(|v| text(v, "version") == version))
        .and_then(|v| v["artifactVersion"].as_str())
        .ok_or("Legacy Forge unavailable")?;
    let suffix = if numeric_key(mc).get(1).is_some_and(|v| *v < 4) {
        "client"
    } else {
        "universal"
    };
    let archive = state
        .root
        .join("installers")
        .join(format!("forge-{artifact}-{suffix}.zip"));
    util::download(&state.client,&format!("https://maven.minecraftforge.net/net/minecraftforge/forge/{artifact}/forge-{artifact}-{suffix}.zip"),&archive,None).await?;
    let id = format!("{mc}-forge-{version}");
    let dir = version_dir(state, &id)?;
    fs::create_dir_all(&dir).map_err(err)?;
    let basejar = version_dir(state, mc)?.join(format!("{mc}.jar"));
    let target = dir.join(format!("{id}.jar"));
    let mut additions =
        zip::ZipArchive::new(fs::File::open(&archive).map_err(err)?).map_err(err)?;
    let mut names = HashSet::new();
    for i in 0..additions.len() {
        names.insert(
            additions
                .by_index(i)
                .map_err(err)?
                .name()
                .map_err(err)?
                .into_owned(),
        );
    }
    let mut base = zip::ZipArchive::new(fs::File::open(&basejar).map_err(err)?).map_err(err)?;
    let mut writer = zip::ZipWriter::new(fs::File::create(&target).map_err(err)?);
    let opts = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated);
    for i in 0..base.len() {
        let mut entry = base.by_index(i).map_err(err)?;
        let name = entry.name().map_err(err)?.into_owned();
        if entry.is_dir() || name.starts_with("META-INF/") || names.contains(&name) {
            continue;
        }
        writer.start_file(name, opts).map_err(err)?;
        std::io::copy(&mut entry, &mut writer).map_err(err)?;
    }
    for i in 0..additions.len() {
        let mut entry = additions.by_index(i).map_err(err)?;
        let name = entry.name().map_err(err)?.into_owned();
        if entry.is_dir() || name.starts_with("META-INF/") {
            continue;
        }
        util::safe_join(&dir, &name)?;
        writer.start_file(name, opts).map_err(err)?;
        std::io::copy(&mut entry, &mut writer).map_err(err)?;
    }
    writer.finish().map_err(err)?;
    util::write_json(
        &dir.join(format!("{id}.json")),
        &json!({"id":id,"inheritsFrom":mc,"jar":id,"libraries":[]}),
    )?;
    state.progress(
        app,
        "launcher:launchProgress",
        "Legacy Forge установлен",
        100,
        100,
    );
    Ok(id)
}
pub fn ram_mb(profile: &Value, settings: &Value, total_gb: f64, mods: usize) -> u64 {
    let parse = |value: &Value| -> Option<u64> {
        if let Some(n) = value.as_u64() {
            return Some(n * 1024);
        }
        let raw = value
            .as_str()?
            .trim()
            .to_uppercase()
            .replace("GB", "G")
            .replace("MB", "M")
            .replace(' ', "");
        if raw == "AUTO" || raw == "GLOBAL" || raw.is_empty() {
            return None;
        }
        if let Some(v) = raw.strip_suffix('M') {
            return v.parse().ok();
        }
        raw.trim_end_matches('G')
            .parse::<f64>()
            .ok()
            .map(|n| (n * 1024.0) as u64)
    };
    parse(&profile["ram"])
        .or_else(|| parse(&settings["ram"]))
        .unwrap_or_else(|| {
            let want: f64 = if mods > 150 {
                10.0
            } else if mods > 80 {
                8.0
            } else if mods > 35 || profile["modpackPath"].is_string() {
                6.0
            } else if text(profile, "loader") != "vanilla" {
                5.0
            } else {
                4.0
            };
            let cap: f64 = if total_gb <= 8.0 {
                3.0
            } else if total_gb <= 12.0 {
                4.0
            } else if total_gb <= 16.0 {
                6.0
            } else if total_gb <= 24.0 {
                8.0
            } else {
                total_gb - 3.0
            };
            (want.min(cap).min((total_gb - 3.0).max(1.0)) * 1024.0) as u64
        })
        .max(512)
}
pub fn required_java(data: &Value, mc: &str) -> u64 {
    if let Some(major) = data["javaVersion"]["majorVersion"].as_u64() {
        return major;
    }
    let parts = numeric_key(mc);
    if !mc.starts_with(|c: char| c.is_ascii_digit()) {
        return 8;
    }
    match (
        parts.first().copied().unwrap_or(1),
        parts.get(1).copied().unwrap_or(0),
        parts.get(2).copied().unwrap_or(0),
    ) {
        (26.., _, _) => 25,
        (1, 21.., _) | (1, 20, 5..) => 21,
        (1, 18.., _) => 17,
        (1, 17, _) => 16,
        _ => 8,
    }
}
fn set_memory_arguments(args: &mut Vec<String>, ram: u64) {
    let mut skip = false;
    args.retain(|arg| {
        if skip {
            skip = false;
            return false;
        }
        if arg == "-Xmx" || arg == "-Xms" {
            skip = true;
            return false;
        }
        !arg.starts_with("-Xmx") && !arg.starts_with("-Xms")
    });
    args.push(format!("-Xmx{ram}M"));
    args.push(format!("-Xms{}M", ram.min(1024)));
}
fn bootstrap_arguments(args: &mut [String], primary_jar: &Path, classpath: &str, loader: &str) {
    // BootstrapLauncher must not discover the vanilla jar as a second Minecraft
    // automatic module. Derived profile ids differ from the actual jar filename.
    for arg in args {
        if let Some(value) = arg.strip_prefix("-DignoreList=") {
            if let Some(name) = primary_jar.file_name().and_then(|s| s.to_str()) {
                if !value.split(',').any(|entry| entry == name) {
                    *arg = format!("{arg},{name}");
                }
            }
        } else if loader == "neoforge" && arg.starts_with("-DlegacyClassPath=") {
            let sep = if cfg!(windows) { ";" } else { ":" };
            let existing = arg.trim_start_matches("-DlegacyClassPath=");
            let mut entries: Vec<_> = existing
                .split(sep)
                .filter(|s| !s.is_empty())
                .map(String::from)
                .collect();
            for item in classpath.split(sep) {
                if !entries.iter().any(|v| v == item) {
                    entries.push(item.to_owned());
                }
            }
            *arg = format!("-DlegacyClassPath={}", entries.join(sep));
        }
    }
}
fn expand(raw: &str, values: &HashMap<&str, String>) -> Result<String, String> {
    let re = regex::Regex::new(r"\$\{([^}]+)\}").unwrap();
    let mut unresolved = None;
    let out = re
        .replace_all(raw, |c: &regex::Captures| {
            values.get(&c[1]).cloned().unwrap_or_else(|| {
                unresolved = Some(c[1].to_owned());
                String::new()
            })
        })
        .to_string();
    if let Some(name) = unresolved {
        return Err(format!(
            "Unsupported Minecraft argument placeholder: {name}"
        ));
    }
    Ok(out)
}
fn arguments(
    data: &Value,
    kind: &str,
    values: &HashMap<&str, String>,
) -> Result<Vec<String>, String> {
    let mut result = vec![];
    for arg in data["arguments"][kind].as_array().into_iter().flatten() {
        if let Some(raw) = arg.as_str() {
            result.push(expand(raw, values)?);
        } else if allowed(&arg["rules"]) {
            if let Some(s) = arg["value"].as_str() {
                result.push(expand(s, values)?);
            } else {
                for raw in arg["value"].as_array().into_iter().flatten() {
                    if let Some(s) = raw.as_str() {
                        result.push(expand(s, values)?);
                    }
                }
            }
        }
    }
    Ok(result)
}
fn offline_lan_requested(
    mode: &str,
    stored_auth: &Value,
    authorization: &Value,
    loader: &str,
) -> bool {
    mode != "disabled"
        && !auth::official(stored_auth)
        && authorization["meta"]["offline"] == true
        && ["forge", "fabric", "quilt", "neoforge"].contains(&loader)
}

async fn lan_arg(state: &AppState, base: &Value) -> Result<String, String> {
    let mapping = &base["downloads"]["client_mappings"];
    let url = text(mapping, "url");
    let sha = text(mapping, "sha1");
    let parsed = reqwest::Url::parse(url).map_err(err)?;
    if ![Some("piston-data.mojang.com"), Some("launcher.mojang.com")].contains(&parsed.host_str())
        || sha.len() != 40
    {
        return Err("Official client mappings unavailable".into());
    }
    let path = state.root.join("offline-lan").join(format!("{sha}.txt"));
    util::download(&state.client, url, &path, Some(sha)).await?;
    let input = fs::read_to_string(&path).map_err(err)?;
    let mut scope = "";
    let mut integrated = String::new();
    let mut init = String::new();
    let mut setter = String::new();
    let def = regex::Regex::new(r"^(\S+) -> (\S+):$").unwrap();
    let initre = regex::Regex::new(r"\bboolean initServer\(\) -> ([\w$]+)$").unwrap();
    let setre = regex::Regex::new(r"\bvoid setUsesAuthentication\(boolean\) -> ([\w$]+)$").unwrap();
    for line in input.lines() {
        if let Some(c) = def.captures(line) {
            scope = c.get(1).unwrap().as_str();
            if scope == "net.minecraft.client.server.IntegratedServer" {
                integrated = c[2].replace('.', "/");
            }
        } else if scope == "net.minecraft.client.server.IntegratedServer" {
            if let Some(c) = initre.captures(line) {
                init = c[1].into();
            }
        } else if scope == "net.minecraft.server.MinecraftServer" {
            if let Some(c) = setre.captures(line) {
                setter = c[1].into();
            }
        }
    }
    if [&integrated, &init, &setter].iter().any(|s| s.is_empty()) {
        return Err("Unsupported integrated server mappings".into());
    }
    let agent = state.root.join("offline-lan/kuro-offline-lan-1.0.0.jar");
    let bytes = include_bytes!("../../compatibility/offline-lan/kuro-offline-lan-1.0.0.jar");
    fs::write(&agent, bytes).map_err(err)?;
    Ok(format!(
        "-javaagent:{}={integrated},{init},{setter}",
        agent.display()
    ))
}
async fn launch(
    state: &AppState,
    app: &tauri::AppHandle,
    id: &str,
    explicit: &str,
) -> Result<Value, String> {
    let mut running_guard = Some(LaunchSession::acquire(
        &state.running,
        &state.game_running,
        MainWindow(app.clone()),
    )?);
    let profile = state.profile(id)?;
    let game = state.game_dir(&profile)?;
    fs::create_dir_all(&game).map_err(err)?;
    let runid = uuid::Uuid::new_v4().to_string();
    logs::begin(&game, &runid)?;
    let started = std::time::SystemTime::now();
    let mut exit_code = None;
    let result=async {
        let settings=state.settings()?;let mc=text(&profile,"versionId");let base=metadata(state,mc).await?;
        let major=required_java(&base,mc);
        let configured=if !text(&profile,"javaPath").is_empty()&&text(&profile,"javaPath")!="java"{text(&profile,"javaPath")}else{text(&settings,"javaPath")};let java=runtime::ensure_java(state,app,major,configured).await?;
        let _install=state.install.lock().await;install(state,app,mc).await?;let version=ensure_loader(state,app,&profile,&java).await?;let(data,baseid)=resolve(state,&version).await?;
        let natives=state.root.join("minecraft/versions").join(&version).join("natives");fs::create_dir_all(&natives).map_err(err)?;
        let mut cp=libraries(state,app,&data,Some(&natives)).await?;
        let jarid=data["jar"].as_str().unwrap_or(&baseid);let mut jar=version_dir(state,jarid)?.join(format!("{jarid}.jar"));
        if text(&profile,"loader")=="forge" && text(&data,"mainClass")=="cpw.mods.bootstraplauncher.BootstrapLauncher" {let coordinate=format!("{mc}-{}",text(&profile,"loaderVersion"));let processed=state.root.join("minecraft/libraries/net/minecraftforge/forge").join(&coordinate).join(format!("forge-{coordinate}-client.jar"));if processed.is_file(){jar=processed;}}
        if !jar.is_file(){return Err(format!("Minecraft jar missing: {}",jar.display()));}cp.push(jar.clone());
        let assets_dir=assets(state,app,&data,&game).await?;drop(_install);
        let stored_auth=state.read_json("auth.json",&json!({}))?;let authorization=auth::authorization(&stored_auth,&settings,&profile,explicit)?;let name=text(&authorization,"name");let _=skins::prepare(state,app,&profile,name,false).await;
        let memory=crate::memory();let mods=fs::read_dir(game.join("mods")).map(|d|d.filter_map(Result::ok).filter(|e|e.path().extension().is_some_and(|x|x=="jar")).count()).unwrap_or(0);
        let boost_plan=if settings["kuroBoost"]!=false {boost::prepare(&game,&profile,memory["totalGB"].as_f64().unwrap_or(8.0),memory["availableGB"].as_f64().unwrap_or(0.0))} else {json!({"enabled":false})};
        let mut memory_settings=settings.clone(); if boost_plan["enabled"]==true && matches!(text(&settings,"ram"),""|"auto"|"global") {memory_settings["ram"]=boost_plan["recommendedRam"].clone();}
        let ram=ram_mb(&profile,&memory_settings,memory["totalGB"].as_f64().unwrap_or(8.0),mods);
        let sep=if cfg!(windows){";"}else{":"};let classpath=cp.iter().map(|p|p.to_string_lossy()).collect::<Vec<_>>().join(sep);
        let root=state.root.join("minecraft");let mut values=HashMap::from([
            ("auth_player_name",name.into()),("auth_uuid",text(&authorization,"uuid").replace('-',"")),("auth_access_token",text(&authorization,"access_token").into()),("auth_session",if authorization["meta"]["offline"]==true{"0".into()}else{format!("token:{}:{}",text(&authorization,"access_token"),text(&authorization,"uuid"))}),
            ("user_type",text(&authorization["meta"],"type").into()),("user_properties",text(&authorization,"user_properties").into()),("version_name",version.clone()),("version_type",data["type"].as_str().unwrap_or("release").into()),("game_directory",game.to_string_lossy().into_owned()),("assets_root",root.join("assets").to_string_lossy().into_owned()),("assets_index_name",data["assetIndex"]["id"].as_str().or(data["assets"].as_str()).unwrap_or("legacy").into()),("game_assets",assets_dir),
            ("natives_directory",natives.to_string_lossy().into_owned()),("launcher_name","KuroLauncher".into()),("launcher_version","0.6.0".into()),("classpath",classpath.clone()),("classpath_separator",sep.into()),("library_directory",root.join("libraries").to_string_lossy().into_owned()),("auth_xuid",text(&authorization["meta"],"xuid").into()),("clientid",text(&authorization["meta"],"clientId").into()),("resolution_width","1280".into()),("resolution_height","720".into())]);
        values.insert("auth_username",name.into());
        values.insert("primary_jar",cp.last().map(|p|p.to_string_lossy().into_owned()).unwrap_or_default());
        let mut jvm=arguments(&data,"jvm",&values)?;if jvm.is_empty(){jvm=vec![format!("-Djava.library.path={}",natives.display()),"-cp".into(),classpath];}
        set_memory_arguments(&mut jvm,ram);
        bootstrap_arguments(&mut jvm,&jar,values.get("classpath").map(String::as_str).unwrap_or(""),text(&profile,"loader"));
        if boost_plan["enabled"]==true {jvm.extend(boost_plan["jvmArgs"].as_array().into_iter().flatten().filter_map(|v|v.as_str().map(String::from)));if let Err(e)=boost::apply(&game,&boost_plan){let _=logs::append(&game,"warning",&format!("KuroBoost: {e}"));}let _=app.emit("launcher:launchProgress",json!({"message":format!("KuroBoost: AI Optimized • {} потоков CPU • RAM {} GB",boost_plan["hardware"]["cpu"]["cores"],boost_plan["hardware"]["ram"]["total"]),"tone":"info"}));for warning in boost_plan["warnings"].as_array().into_iter().flatten().take(4){let _=logs::append(&game,"warning",warning.as_str().unwrap_or(""));}}
        let loader=text(&profile,"loader");let mut enabled=false;let mut reason=String::new();
        if offline_lan_requested(text(&settings,"offlineLanCompatibility"),&stored_auth,&authorization,loader){match lan_arg(state,&base).await{Ok(arg)=>{jvm.push(arg);enabled=true;},Err(e)=>reason=e}}
        let loader_label=match loader {"forge"=>"Forge","fabric"=>"Fabric","quilt"=>"Quilt","neoforge"=>"NeoForge",_=>"Vanilla"};
        for line in [format!("[LAN] Offline LAN compatibility: {}",if enabled{"enabled"}else{"disabled"}),format!("[LAN] Loader: {loader_label}"),format!("[LAN] Minecraft: {mc}"),format!("[LAN] e4mc compatibility module: 1.0.0{}",if enabled{""}else{" (not loaded)"}),reason]{if !line.is_empty(){logs::append(&game,"lan",&line)?;}}
        let main=text(&data,"mainClass");if main.is_empty(){return Err("Minecraft mainClass unavailable".into());}
        let mut gameargs=if data["arguments"]["game"].is_array(){arguments(&data,"game",&values)?}else{shell_words::split(text(&data,"minecraftArguments")).map_err(err)?.iter().map(|a|expand(a,&values)).collect::<Result<Vec<_>,_>>()?};
        let fullscreen=match text(&profile,"fullscreenMode"){"on"|"fullscreen"=>true,"off"|"windowed"=>false,_=>settings["fullscreen"]==true};if fullscreen&&!gameargs.iter().any(|a|a=="--fullscreen"){gameargs.push("--fullscreen".into());}
        logs::append(&game,"launch",&format!("Minecraft {mc} / {loader}; Java {major}; RAM {ram} MiB; player {name}"))?;
        let mut command=tokio::process::Command::new(java);command.args(jvm).arg(main).args(gameargs).current_dir(if loader=="neoforge"{&root}else{&game}).stdout(std::process::Stdio::piped()).stderr(std::process::Stdio::piped());hidden(&mut command);
        command.kill_on_drop(true);
        let mut child=command.spawn().map_err(err)?;
        if let Some(session)=running_guard.as_mut(){if let Err(message)=session.game_started(){let _=logs::append(&game,"warning",&format!("Launcher window: {message}"));}}
        let fatal=Arc::new(Mutex::new(String::new()));let mut readers=vec![];
        use tokio::io::{AsyncBufReadExt,BufReader};
        for pipe in [child.stdout.take().map(|p|Box::new(p)as Box<dyn tokio::io::AsyncRead+Unpin+Send>),child.stderr.take().map(|p|Box::new(p)as Box<dyn tokio::io::AsyncRead+Unpin+Send>)].into_iter().flatten(){let game=game.clone();let fatal=fatal.clone();let token=text(&authorization,"access_token").to_owned();readers.push(tokio::spawn(async move{let mut reader=BufReader::new(pipe);let mut bytes=vec![];loop{bytes.clear();match reader.read_until(b'\n',&mut bytes).await{Ok(0)|Err(_)=>break,Ok(_)=>{let line=String::from_utf8_lossy(&bytes).trim_end_matches(['\r','\n']).to_owned();let line=if token.len()>8{line.replace(&token,"[REDACTED]")}else{line};let _=logs::append(&game,"minecraft",&line);if logs::fatal(&line){if let Ok(mut last)=fatal.lock(){*last=line;}}}}}}));}
        let _=app.emit("launcher:launchProgress",json!({"message":"Minecraft запущен","tone":"info","phase":"running","gameStarted":true,"processId":child.id()}));
        let status=child.wait().await.map_err(err)?;exit_code=status.code();
        if let Some(session)=running_guard.as_mut(){session.game_finished();}
        // Some mod subprocesses inherit stdout/stderr. Do not hold the launch
        // session forever waiting for those pipes after the game JVM has exited.
        if tokio::time::timeout(std::time::Duration::from_secs(2),async{for reader in &mut readers{let _=reader.await;}}).await.is_err(){for reader in readers{reader.abort();}}
        let detail=fatal.lock().map_err(err)?.clone();let report=fs::read_dir(game.join("crash-reports")).ok().into_iter().flatten().filter_map(Result::ok).filter(|e|e.path().extension().is_some_and(|x|x=="txt")).any(|e|e.metadata().and_then(|m|m.modified()).is_ok_and(|t|t>=started));
        if !status.success()||!detail.is_empty()||report {return Err(if detail.is_empty(){format!("Minecraft завершился с ошибкой (код {})",status.code().map(|c|c.to_string()).unwrap_or("signal".into()))}else{detail});}
        logs::append(&game,"close","Minecraft process closed with code 0")?;drop(running_guard.take());let _=app.emit("launcher:launchProgress",json!({"message":"Готово","tone":"info","phase":"idle","gameExited":true,"exitCode":0}));Ok(json!(true))
    }.await;
    if let Err(message) = &result {
        drop(running_guard.take());
        let _ = logs::crash(&game, &runid, &profile, message, exit_code);
        let _ = app.emit(
            "launcher:launchProgress",
            json!({"message":message,"tone":"error","phase":"error","gameExited":true,"exitCode":exit_code}),
        );
    }
    result
}
pub async fn dispatch(
    state: &AppState,
    app: &tauri::AppHandle,
    method: &str,
    args: &Value,
) -> Result<Value, String> {
    let id = args[0].as_str().unwrap_or("");
    match method {
        "fetchVersionManifest" => Ok(manifest(state).await?["versions"].clone()),
        "getLoaderVersions" => {
            loader_versions(state, id, args[1].as_str().unwrap_or("vanilla")).await
        }
        "getInstalledVersions" => {
            let root = state.root.join("minecraft/versions");
            let mut result = vec![];
            for entry in fs::read_dir(root).map_err(err)?.filter_map(Result::ok) {
                if !entry.file_type().map_err(err)?.is_dir() {
                    continue;
                }
                let id = entry.file_name().to_string_lossy().into_owned();
                let metadata_path = entry.path().join(format!("{id}.json"));
                if metadata_path.is_file() && entry.path().join(format!("{id}.jar")).is_file() {
                    let metadata = util::read_json(&metadata_path, &json!({}))?;
                    if metadata["inheritsFrom"].is_string() {
                        continue;
                    }
                    result.push(json!({"id":id,"status":"Установлено","path":entry.path()}));
                }
            }
            Ok(json!(result))
        }
        "installVersion" => {
            let _guard = state.install.lock().await;
            install(state, app, id).await?;
            Ok(json!(true))
        }
        "deleteInstalledVersion" => {
            if state.running.load(Ordering::SeqCst) {
                return Err("Minecraft is running".into());
            }
            let path = version_dir(state, id)?;
            if path.exists() {
                trash::delete(path).map_err(err)?;
            }
            Ok(json!(true))
        }
        "launchProfile" => launch(state, app, id, args[1].as_str().unwrap_or("")).await,
        _ => Err("Unknown Minecraft method".into()),
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn lan_policy_respects_modes_and_supported_loaders() {
        let local = json!({"provider":"local","loggedIn":true,"name":"LocalPlayer"});
        let authorization = auth::authorization(&local, &json!({}), &json!({}), "").unwrap();
        for mode in ["auto", "enabled"] {
            for loader in ["forge", "fabric", "quilt", "neoforge"] {
                assert!(offline_lan_requested(mode, &local, &authorization, loader));
            }
            for loader in ["vanilla", "liteloader", "unknown", ""] {
                assert!(!offline_lan_requested(mode, &local, &authorization, loader));
            }
        }
        for loader in ["forge", "fabric", "quilt", "neoforge"] {
            assert!(!offline_lan_requested(
                "disabled",
                &local,
                &authorization,
                loader
            ));
        }
    }

    #[test]
    fn lan_policy_never_modifies_official_or_non_offline_sessions() {
        let official = json!({"provider":"microsoft","loggedIn":true,"name":"OfficialPlayer","uuid":"12345678-1234-4234-9234-123456789012","access_token":"unit-test-session"});
        let authorization = auth::authorization(&official, &json!({}), &json!({}), "").unwrap();
        assert_eq!(authorization["meta"]["offline"], false);
        for mode in ["auto", "enabled", "disabled"] {
            assert!(!offline_lan_requested(
                mode,
                &official,
                &authorization,
                "forge"
            ));
            // Both sides of the check are required, even if stored auth and
            // resolved authorization were inconsistent.
            assert!(!offline_lan_requested(
                mode,
                &official,
                &json!({"meta":{"offline":true}}),
                "forge"
            ));
            assert!(!offline_lan_requested(
                mode,
                &json!({"provider":"local"}),
                &authorization,
                "forge"
            ));
        }
        let mut expired = official;
        expired["loggedIn"] = json!(false);
        assert!(auth::authorization(&expired, &json!({}), &json!({}), "LocalPlayer").is_err());
        assert!(!offline_lan_requested(
            "enabled",
            &expired,
            &json!({"meta":{"offline":true}}),
            "forge"
        ));
    }

    #[test]
    fn explicitly_local_profile_ignores_stale_microsoft_metadata() {
        let local = json!({"provider":"local","name":"LocalPlayer","loggedIn":true,"meta":{"type":"msa"},"access_token":"stale"});
        let authorization = auth::authorization(&local, &json!({}), &json!({}), "").unwrap();
        assert_eq!(authorization["meta"]["offline"], true);
        assert_eq!(authorization["access_token"], "0");
        assert_eq!(authorization["uuid"], auth::offline_uuid("LocalPlayer"));
        assert!(offline_lan_requested(
            "auto",
            &local,
            &authorization,
            "forge"
        ));
    }

    #[test]
    fn memory_priority() {
        assert_eq!(
            ram_mb(&json!({"ram":"4G"}), &json!({"ram":"6G"}), 8.0, 0),
            4096
        );
        assert_eq!(
            ram_mb(&json!({"ram":"global"}), &json!({"ram":"6G"}), 8.0, 0),
            6144
        );
        assert_eq!(
            ram_mb(&json!({"ram":"global"}), &json!({"ram":"auto"}), 8.0, 100),
            3072
        );
    }
    #[test]
    fn inheritance_overrides_library() {
        let p = json!({"libraries":[{"name":"a:b:1"}],"arguments":{"game":["--parent"]}});
        let c = json!({"libraries":[{"name":"a:b:2"}],"arguments":{"game":["--child"]}});
        let merged = merge(p, c);
        assert_eq!(merged["libraries"].as_array().unwrap().len(), 1);
        assert_eq!(merged["libraries"][0]["name"], "a:b:2");
        assert_eq!(merged["arguments"]["game"], json!(["--parent", "--child"]));
    }
    #[test]
    fn os_rules() {
        assert!(!allowed(&json!([{"action":"allow","os":{"name":"linux"}}])));
        assert!(allowed(
            &json!([{"action":"allow","os":{"name":"windows"}}])
        ));
        assert!(!allowed(
            &json!([{"action":"allow","features":{"is_demo_user":true}}])
        ));
    }
    #[test]
    fn maven_coordinates() {
        assert_eq!(
            maven_path("org.lwjgl:lwjgl:3.3.1:natives-windows").unwrap(),
            "org/lwjgl/lwjgl/3.3.1/lwjgl-3.3.1-natives-windows.jar"
        );
    }
    #[test]
    fn bootstrap_ignores_actual_jar_and_augments_neoforge_classpath() {
        let sep = if cfg!(windows) { ";" } else { ":" };
        let mut args = vec![
            "-DignoreList=bootstraplauncher,derived-profile.jar".to_owned(),
            "-DlegacyClassPath=loader.jar".to_owned(),
        ];
        bootstrap_arguments(
            &mut args,
            Path::new("1.20.1.jar"),
            &format!("base.jar{sep}loader.jar"),
            "neoforge",
        );
        assert!(args[0].ends_with(",1.20.1.jar"));
        assert_eq!(
            args[1],
            format!("-DlegacyClassPath=loader.jar{sep}base.jar")
        );
        let previous = args.clone();
        bootstrap_arguments(
            &mut args,
            Path::new("1.20.1.jar"),
            &format!("base.jar{sep}loader.jar"),
            "neoforge",
        );
        assert_eq!(args, previous);
    }
    #[test]
    fn native_identity_arguments() {
        let auth = auth::authorization(
            &json!({}),
            &json!({"profileName":"LocalPlayer"}),
            &json!({}),
            "",
        )
        .unwrap();
        let values = HashMap::from([
            ("auth_player_name", text(&auth, "name").to_owned()),
            ("auth_uuid", text(&auth, "uuid").to_owned()),
            ("auth_access_token", text(&auth, "access_token").to_owned()),
            ("user_type", text(&auth["meta"], "type").to_owned()),
        ]);
        let args=arguments(&json!({"arguments":{"game":["--username","${auth_player_name}","--uuid","${auth_uuid}","--accessToken","${auth_access_token}","--userType","${user_type}"]}}),"game",&values).unwrap();
        assert_eq!(
            args,
            vec![
                "--username",
                "LocalPlayer",
                "--uuid",
                &auth::offline_uuid("LocalPlayer"),
                "--accessToken",
                "0",
                "--userType",
                "mojang"
            ]
        );
        assert!(expand("${unknown}", &values).is_err());
    }
    #[test]
    fn java_metadata_and_memory_arguments() {
        for (mc, major) in [
            ("a1.2.6", 8),
            ("b1.8.1", 8),
            ("1.12.2", 8),
            ("1.17.1", 16),
            ("1.18.2", 17),
            ("1.20.1", 17),
            ("1.20.5", 21),
            ("1.21.1", 21),
            ("26.3", 25),
        ] {
            assert_eq!(required_java(&json!({}), mc), major, "{mc}");
        }
        assert_eq!(
            required_java(&json!({"javaVersion":{"majorVersion":26}}), "1.12.2"),
            26
        );
        let mut args = vec![
            "-Xmx".into(),
            "8G".into(),
            "-Xms4G".into(),
            "--add-opens".into(),
            "java.base/java.lang=ALL-UNNAMED".into(),
        ];
        set_memory_arguments(&mut args, 4096);
        assert_eq!(
            args,
            vec![
                "--add-opens",
                "java.base/java.lang=ALL-UNNAMED",
                "-Xmx4096M",
                "-Xms1024M"
            ]
        );
    }
}
