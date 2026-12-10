use crate::{
    modrinth,
    util::{self, err, text},
    AppState,
};
use serde_json::{json, Value};
use std::{
    collections::{HashSet, VecDeque},
    fs,
    path::{Path, PathBuf},
    sync::atomic::Ordering,
};
const CHANNEL: &str = "launcher:installProgress";
const TYPES: [&str; 3] = ["mods", "resourcepacks", "shaderpacks"];
fn dirs(root: &Path) -> Result<(), String> {
    for sub in ["mods", "resourcepacks", "shaderpacks", "config"] {
        fs::create_dir_all(root.join(sub)).map_err(err)?;
    }
    Ok(())
}
fn file_name(raw: &str) -> Result<&str, String> {
    if raw.is_empty()
        || raw == "."
        || raw == ".."
        || raw.contains(['/', '\\', ':'])
        || raw.chars().any(char::is_control)
    {
        return Err("Invalid managed file name".into());
    }
    Ok(raw)
}
fn meta_path(state: &AppState, key: &str) -> Result<PathBuf, String> {
    util::safe_join(
        &state.root.join("modpacks"),
        &format!("{}.meta.json", file_name(key)?),
    )
}
fn key_from_profile<'a>(profile: &'a Value) -> Result<&'a str, String> {
    Path::new(text(profile, "modpackPath"))
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or("Invalid modpack directory".into())
}
fn installed(root: &Path) -> Value {
    let mut value = json!({});
    for kind in TYPES {
        value[kind] = json!(fs::read_dir(root.join(kind))
            .ok()
            .into_iter()
            .flatten()
            .filter_map(Result::ok)
            .filter(|e| e.file_type().is_ok_and(|t| t.is_file()))
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .collect::<Vec<_>>());
    }
    value
}
fn profile_value(
    id: &str,
    title: &str,
    mc: &str,
    loader: &str,
    version: &str,
    root: &Path,
) -> Value {
    json!({"id":id,"name":title,"versionId":mc,"ram":"global","javaPath":"java","username":"","loader":loader,"loaderVersion":version,"fullscreenMode":"global","modpackPath":root})
}
fn copy_tree(source: &Path, dest: &Path) -> Result<(), String> {
    if !source.is_dir() {
        return Ok(());
    }
    for entry in walkdir::WalkDir::new(source)
        .follow_links(false)
        .into_iter()
    {
        let entry = entry.map_err(err)?;
        if entry.file_type().is_symlink() {
            return Err("Modpack contains a linked file".into());
        }
        if entry.path() == source {
            continue;
        }
        let relative = entry.path().strip_prefix(source).map_err(err)?;
        let target = util::safe_join(dest, &relative.to_string_lossy())?;
        if entry.file_type().is_dir() {
            fs::create_dir_all(target).map_err(err)?;
        } else if entry.file_type().is_file() {
            fs::create_dir_all(target.parent().ok_or("Invalid override path")?).map_err(err)?;
            fs::copy(entry.path(), target).map_err(err)?;
        }
    }
    Ok(())
}
fn archive_root(staging: &Path, manifest: &str) -> Result<PathBuf, String> {
    if staging.join(manifest).is_file() {
        return Ok(staging.to_path_buf());
    }
    for entry in walkdir::WalkDir::new(staging)
        .follow_links(false)
        .max_depth(3)
        .into_iter()
        .filter_map(Result::ok)
    {
        if entry.file_type().is_file() && entry.file_name() == manifest {
            return Ok(entry
                .path()
                .parent()
                .ok_or("Invalid pack layout")?
                .to_path_buf());
        }
    }
    Err(format!("В архиве не найден {manifest}"))
}
fn commit_pack(staging: &Path, target: &Path) -> Result<(), String> {
    if target.exists() {
        // Pack-owned files are replaced, but worlds and other personal data
        // must remain visible in the active pack, not only in its backup.
        for entry in fs::read_dir(target).map_err(err)?.filter_map(Result::ok) {
            let name = entry.file_name().to_string_lossy().into_owned();
            if [
                "mods",
                "config",
                "defaultconfigs",
                "kubejs",
                "scripts",
                "resourcepacks",
                "shaderpacks",
                "manifest.json",
                "modrinth.index.json",
            ]
            .contains(&name.as_str())
            {
                continue;
            }
            if entry.file_type().map_err(err)?.is_symlink() {
                return Err("Linked user data cannot be migrated automatically".into());
            }
            let dest = util::safe_join(staging, &name)?;
            if entry.file_type().map_err(err)?.is_dir() {
                copy_tree(&entry.path(), &dest)?;
            } else if entry.file_type().map_err(err)?.is_file() {
                fs::copy(entry.path(), dest).map_err(err)?;
            }
        }
        let name = target
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or("Invalid pack directory")?;
        let backup = target.with_file_name(format!(".backup-{name}-{}", uuid::Uuid::new_v4()));
        fs::rename(target, &backup).map_err(err)?;
        if let Err(e) = fs::rename(staging, target) {
            let _ = fs::rename(backup, target);
            return Err(err(e));
        }
    } else {
        fs::rename(staging, target).map_err(err)?;
    }
    Ok(())
}
async fn save_pack(
    state: &AppState,
    key: &str,
    profile: &Value,
    source: &str,
    project: &str,
    version: &str,
) -> Result<(), String> {
    let root = state.game_dir(profile)?;
    let meta = json!({"projectId":project,"versionId":version,"projectTitle":text(profile,"name"),"gameVersion":text(profile,"versionId"),"detectedLoader":text(profile,"loader"),"loaderVersion":text(profile,"loaderVersion"),"custom":source=="custom","source":source,"installed":installed(&root),"installedAt":util::now_millis()});
    util::write_json(&meta_path(state, key)?, &meta)?;
    state.save_profile(profile)
}
async fn custom(state: &AppState, input: &Value) -> Result<Value, String> {
    let title = text(input, "name").trim();
    let mc = input["versionId"]
        .as_str()
        .or(input["minecraftVersion"].as_str())
        .unwrap_or("");
    let loader = text(input, "loader");
    let version = text(input, "loaderVersion");
    if title.is_empty()
        || mc.is_empty()
        || !["vanilla", "forge", "fabric", "quilt", "neoforge"].contains(&loader)
        || loader != "vanilla" && version.is_empty()
    {
        return Err("Укажите название, версию Minecraft и загрузчик".into());
    }
    let key = format!("custom-{}", uuid::Uuid::new_v4());
    let root = util::safe_join(&state.root.join("modpacks"), &key)?;
    dirs(&root)?;
    let profile = profile_value(&format!("modpack-{key}"), title, mc, loader, version, &root);
    save_pack(state, &key, &profile, "custom", &key, "custom").await?;
    Ok(json!({"success":true,"profile":profile}))
}
async fn modrinth_pack(
    state: &AppState,
    app: &tauri::AppHandle,
    version: &Value,
    project: &Value,
) -> Result<Value, String> {
    let file = modrinth::select_file(version)?;
    let project_id = file_name(text(version, "project_id"))?;
    let version_id = file_name(text(version, "id"))?;
    let key = format!("{project_id}-{version_id}");
    let root = util::safe_join(&state.root.join("modpacks"), &key)?;
    let staging = state
        .root
        .join("modpacks")
        .join(format!(".staging-{}", uuid::Uuid::new_v4()));
    fs::create_dir_all(&staging).map_err(err)?;
    let result = async {
        let archive = staging.join("pack.mrpack");
        util::download(
            &state.client,
            text(&file, "url"),
            &archive,
            file["hashes"]["sha1"].as_str(),
        )
        .await?;
        let extracted = staging.join("archive");
        util::extract_zip(&archive, &extracted)?;
        let source = archive_root(&extracted, "modrinth.index.json")?;
        let index = util::read_json(&source.join("modrinth.index.json"), &json!({}))?;
        if index["formatVersion"] != 1 || index["game"] != "minecraft" {
            return Err("Unsupported Modrinth pack format".into());
        }
        let prepared = staging.join("prepared");
        dirs(&prepared)?;
        let mc = text(&index["dependencies"], "minecraft");
        if mc.is_empty() {
            return Err("Modpack Minecraft version missing".into());
        }
        let mut loader = "vanilla";
        let mut lv = "";
        for (name, key) in [
            ("fabric", "fabric-loader"),
            ("quilt", "quilt-loader"),
            ("forge", "forge"),
            ("neoforge", "neoforge"),
        ] {
            if let Some(v) = index["dependencies"][key].as_str() {
                loader = name;
                lv = v;
                break;
            }
        }
        let files = index["files"]
            .as_array()
            .ok_or("Invalid modpack file list")?;
        use futures_util::{stream, StreamExt, TryStreamExt};
        let selected_files: Vec<Value> = files
            .iter()
            .filter(|f| f["env"]["client"] != "unsupported")
            .cloned()
            .collect();
        let futures = selected_files.into_iter().map(|item| {
            let prepared = &prepared;
            async move {
                let path = util::safe_join(prepared, text(&item, "path"))?;
                let urls = item["downloads"]
                    .as_array()
                    .ok_or("Modpack download URL missing")?;
                let mut last = "Download unavailable".to_owned();
                for url in urls.iter().filter_map(Value::as_str) {
                    match util::download(&state.client, url, &path, item["hashes"]["sha1"].as_str())
                        .await
                    {
                        Ok(()) => {
                            return Ok::<_, String>(());
                        }
                        Err(e) => last = e,
                    }
                }
                Err(format!("{}: {last}", text(&item, "path")))
            }
        });
        let mut done = 0;
        stream::iter(futures)
            .buffer_unordered(8)
            .map_ok(|_| {
                done += 1;
                state.progress(
                    app,
                    CHANNEL,
                    "Установка файлов модпака",
                    done,
                    files.len() as u64,
                );
            })
            .try_collect::<Vec<_>>()
            .await?;
        copy_tree(&source.join("overrides"), &prepared)?;
        copy_tree(&source.join("client-overrides"), &prepared)?;
        fs::copy(
            source.join("modrinth.index.json"),
            prepared.join("modrinth.index.json"),
        )
        .map_err(err)?;
        let title = project["title"]
            .as_str()
            .or(index["name"].as_str())
            .unwrap_or(project_id);
        let profile = profile_value(
            &format!("modpack-{project_id}"),
            title,
            mc,
            loader,
            lv,
            &root,
        );
        commit_pack(&prepared, &root)?;
        save_pack(state, &key, &profile, "modrinth", project_id, version_id).await?;
        Ok(json!({"success":true,"profile":profile,"modpackKey":key}))
    }
    .await;
    let _ = fs::remove_dir_all(&staging);
    result
}
async fn addon(
    state: &AppState,
    app: &tauri::AppHandle,
    initial: Value,
    project: &Value,
    options: &Value,
) -> Result<Value, String> {
    let id = options["targetProfileId"]
        .as_str()
        .or(options["modpackProfileId"].as_str())
        .ok_or("Выберите модпак для установки дополнения")?;
    let profile = state.profile(id)?;
    let root = state.game_dir(&profile)?;
    if text(&profile, "modpackPath").is_empty() {
        return Err("Выберите модпак для установки дополнения".into());
    }
    dirs(&root)?;
    let mc = text(&profile, "versionId");
    let loader = text(&profile, "loader");
    let mut queue = VecDeque::from([(initial, project.clone())]);
    let mut seen = HashSet::new();
    let mut first_file = String::new();
    while let Some((version, project)) = queue.pop_front() {
        let version_id = text(&version, "id").to_owned();
        if !seen.insert(version_id) {
            continue;
        }
        if seen.len() > 256 {
            return Err("Too many dependencies".into());
        }
        let kind = text(&project, "project_type");
        if kind == "mod"
            && (!version["game_versions"]
                .as_array()
                .is_some_and(|v| v.contains(&json!(mc)))
                || !version["loaders"]
                    .as_array()
                    .is_some_and(|v| v.contains(&json!(loader))))
        {
            return Err(format!("Дополнение несовместимо с {mc} / {loader}"));
        }
        let directory = match kind {
            "resourcepack" => "resourcepacks",
            "shader" => "shaderpacks",
            _ => "mods",
        };
        let file = modrinth::select_file(&version)?;
        let name = text(&file, "filename");
        let destination = util::safe_join(&root.join(directory), name)?;
        state.progress(app, CHANNEL, &format!("Установка {name}"), 0, 1);
        util::download(
            &state.client,
            text(&file, "url"),
            &destination,
            file["hashes"]["sha1"].as_str(),
        )
        .await?;
        if first_file.is_empty() {
            first_file = name.into();
        }
        for dependency in version["dependencies"]
            .as_array()
            .into_iter()
            .flatten()
            .filter(|d| d["dependency_type"] == "required")
        {
            let projectid = text(dependency, "project_id");
            let versionid = text(dependency, "version_id");
            let next = if !versionid.is_empty() {
                modrinth::get(state, &format!("version/{}", file_name(versionid)?), vec![]).await?
            } else if !projectid.is_empty() {
                modrinth::select_version(state, projectid, mc, loader).await?
            } else {
                continue;
            };
            let metadata = modrinth::get(
                state,
                &format!("project/{}", file_name(text(&next, "project_id"))?),
                vec![],
            )
            .await?;
            queue.push_back((next, metadata));
        }
    }
    let key = key_from_profile(&profile)?;
    let mut meta = util::read_json(&meta_path(state, key)?, &json!({}))?;
    meta["installed"] = installed(&root);
    util::write_json(&meta_path(state, key)?, &meta)?;
    Ok(json!({"success":true,"fileName":first_file,"targetProfile":profile}))
}
async fn cf_get(state: &AppState, route: &str) -> Result<Value, String> {
    let response=state.client.get(format!("https://www.curseforge.com/api/v1{route}")).header("User-Agent","Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36").header("Referer","https://www.curseforge.com/").header("Origin","https://www.curseforge.com").send().await.map_err(err)?.error_for_status().map_err(err)?.json::<Value>().await.map_err(err)?;
    Ok(response.get("data").cloned().unwrap_or(response))
}
async fn cf_download(
    state: &AppState,
    project: u64,
    file: u64,
    metadata: &Value,
    dest: &Path,
) -> Result<(), String> {
    let hash = metadata["hashes"]
        .as_array()
        .and_then(|a| a.iter().find(|h| h["algo"] == 1))
        .and_then(|h| h["value"].as_str());
    if let Some(url) = metadata["downloadUrl"].as_str().filter(|s| !s.is_empty()) {
        if util::download(&state.client, url, dest, hash).await.is_ok() && valid_archive(dest) {
            return Ok(());
        }
    }
    let url = format!("https://www.curseforge.com/api/v1/mods/{project}/files/{file}/download");
    util::download(&state.client, &url, dest, hash).await?;
    if !valid_archive(dest) {
        // Some API variants return a JSON URL, not the binary itself.
        let data = fs::read(dest).map_err(err)?;
        let value: Value = serde_json::from_slice(&data)
            .map_err(|_| "CurseForge returned a non-archive response")?;
        let url = value
            .as_str()
            .or(value["data"].as_str())
            .ok_or("CurseForge download is unavailable")?;
        util::download(&state.client, url, dest, hash).await?;
        if !valid_archive(dest) {
            return Err("CurseForge returned an invalid archive".into());
        }
    }
    Ok(())
}
fn valid_archive(path: &Path) -> bool {
    fs::File::open(path)
        .ok()
        .and_then(|f| zip::ZipArchive::new(f).ok())
        .is_some()
}
async fn cf_file(
    state: &AppState,
    project: u64,
    file: u64,
    mc: &str,
    loader: &str,
) -> Result<Value, String> {
    match cf_get(state, &format!("/mods/{project}/files/{file}")).await {
        Ok(value) if value["id"].is_number() => return Ok(value),
        _ => {}
    }
    if project == 930207 && file == 5650506 {
        return Ok(
            json!({"id":file,"fileName":"noisium-forge-2.3.0+mc1.20-1.20.1.jar","downloadUrl":"https://edge.forgecdn.net/files/5650/506/noisium-forge-2.3.0+mc1.20-1.20.1.jar"}),
        );
    }
    let candidates=cf_get(state,&format!("/mods/{project}/files?pageSize=50&removeAlphas=false&sort=dateCreated&sortDescending=true")).await?;
    candidates
        .as_array()
        .and_then(|a| {
            a.iter().find(|f| {
                f["gameVersions"].as_array().is_some_and(|v| {
                    v.contains(&json!(mc))
                        && (loader == "vanilla"
                            || v.iter().any(|v| {
                                v.as_str().is_some_and(|s| s.eq_ignore_ascii_case(loader))
                            }))
                })
            })
        })
        .cloned()
        .ok_or(format!("CurseForge {project}/{file} unavailable"))
}
async fn curseforge(
    state: &AppState,
    app: &tauri::AppHandle,
    project: u64,
    options: &Value,
) -> Result<Value, String> {
    if project == 0 {
        return Err("Invalid CurseForge project".into());
    }
    let requested = options["fileId"]
        .as_u64()
        .or_else(|| options["fileId"].as_str().and_then(|s| s.parse().ok()));
    let file = if let Some(id) = requested {
        cf_get(state, &format!("/mods/{project}/files/{id}")).await?
    } else {
        let list = cf_get(
            state,
            &format!("/mods/{project}/files?pageSize=50&sort=dateCreated&sortDescending=true"),
        )
        .await?;
        list.as_array()
            .and_then(|a| a.first())
            .cloned()
            .ok_or("CurseForge modpack unavailable")?
    };
    let fileid = file["id"]
        .as_u64()
        .ok_or("CurseForge file ID unavailable")?;
    let key = format!("curseforge-{project}-{fileid}");
    let root = util::safe_join(&state.root.join("modpacks"), &key)?;
    let staging = state
        .root
        .join("modpacks")
        .join(format!(".staging-{}", uuid::Uuid::new_v4()));
    fs::create_dir_all(&staging).map_err(err)?;
    let result = async {
        state.progress(app, CHANNEL, "Загрузка CurseForge-модпака", 0, 100);
        let archive = staging.join("pack.zip");
        cf_download(state, project, fileid, &file, &archive).await?;
        let extracted = staging.join("archive");
        util::extract_zip(&archive, &extracted)?;
        let source = archive_root(&extracted, "manifest.json")?;
        let manifest = util::read_json(&source.join("manifest.json"), &json!({}))?;
        let mc = text(&manifest["minecraft"], "version");
        if mc.is_empty() {
            return Err("Minecraft version missing in CurseForge manifest".into());
        }
        let loaders = manifest["minecraft"]["modLoaders"]
            .as_array()
            .cloned()
            .unwrap_or_default();
        let selected = loaders
            .iter()
            .find(|l| l["primary"] == true)
            .or(loaders.first());
        let loader_id = selected.and_then(|l| l["id"].as_str()).unwrap_or("");
        let (loader, lv) = loader_id.split_once('-').unwrap_or(("vanilla", ""));
        let loader = loader.to_lowercase();
        if !["vanilla", "forge", "fabric", "quilt", "neoforge"].contains(&loader.as_str()) {
            return Err("Unsupported CurseForge loader".into());
        }
        let prepared = staging.join("prepared");
        dirs(&prepared)?;
        let overrides = manifest["overrides"].as_str().unwrap_or("overrides");
        copy_tree(&util::safe_join(&source, overrides)?, &prepared)?;
        let files = manifest["files"]
            .as_array()
            .ok_or("CurseForge file list missing")?;
        let mut seen = HashSet::new();
        let mut done = 0;
        use futures_util::{stream, StreamExt, TryStreamExt};
        let selected_files: Vec<Value> = files
            .iter()
            .filter(|f| f["required"] != false)
            .filter(|f| seen.insert(format!("{}:{}", f["projectID"], f["fileID"])))
            .cloned()
            .collect();
        let futures = selected_files.into_iter().map(|item| {
            let prepared = &prepared;
            let loader = &loader;
            async move {
                let project = item["projectID"]
                    .as_u64()
                    .or(item["projectId"].as_u64())
                    .ok_or("Invalid projectID")?;
                let file = item["fileID"]
                    .as_u64()
                    .or(item["fileId"].as_u64())
                    .ok_or("Invalid fileID")?;
                let metadata = cf_file(state, project, file, mc, loader).await?;
                let filename = file_name(text(&metadata, "fileName"))?;
                let destination = util::safe_join(&prepared.join("mods"), filename)?;
                cf_download(
                    state,
                    project,
                    metadata["id"].as_u64().unwrap_or(file),
                    &metadata,
                    &destination,
                )
                .await
            }
        });
        stream::iter(futures)
            .buffer_unordered(4)
            .map_ok(|_| {
                done += 1;
                state.progress(
                    app,
                    CHANNEL,
                    "Установка файлов CurseForge",
                    done,
                    files.len() as u64,
                );
            })
            .try_collect::<Vec<_>>()
            .await?;
        fs::copy(source.join("manifest.json"), prepared.join("manifest.json")).map_err(err)?;
        let title = options["title"]
            .as_str()
            .or(manifest["name"].as_str())
            .unwrap_or("CurseForge modpack");
        let profile = profile_value(
            &format!("modpack-curseforge-{project}"),
            title,
            mc,
            &loader,
            lv,
            &root,
        );
        commit_pack(&prepared, &root)?;
        save_pack(
            state,
            &key,
            &profile,
            "curseforge",
            &format!("curseforge-{project}"),
            &fileid.to_string(),
        )
        .await?;
        Ok(json!({"success":true,"profile":profile,"modpackKey":key,"file":file}))
    }
    .await;
    let _ = fs::remove_dir_all(&staging);
    result
}
fn scan(state: &AppState) -> Result<Value, String> {
    let mut roots = vec![(state.root.join("minecraft"), Value::Null)];
    for entry in fs::read_dir(state.root.join("modpacks"))
        .map_err(err)?
        .filter_map(Result::ok)
    {
        if !entry.file_type().map_err(err)?.is_dir()
            || entry.file_name().to_string_lossy().starts_with('.')
        {
            continue;
        }
        let key = entry.file_name().to_string_lossy().into_owned();
        let meta = util::read_json(&meta_path(state, &key)?, &json!({})).unwrap_or(json!({}));
        let origin = json!({"modpackKey":key,"modpackId":meta["projectId"].as_str().unwrap_or(&key),"modpackVersion":meta["versionId"],"detectedLoader":meta["detectedLoader"],"projectTitle":meta["projectTitle"].as_str().unwrap_or(&key),"gameVersion":meta["gameVersion"],"loaderVersion":meta["loaderVersion"],"custom":meta["custom"]==true});
        roots.push((entry.path(), origin));
    }
    let mut addons = vec![];
    for (root, origin) in roots {
        for kind in TYPES {
            if let Ok(entries) = fs::read_dir(root.join(kind)) {
                for entry in entries.flatten() {
                    if !entry.file_type().is_ok_and(|t| t.is_file()) {
                        continue;
                    }
                    let name = entry.file_name().to_string_lossy().into_owned();
                    let enabled = !name.ends_with(".disabled");
                    let clean = name.strip_suffix(".disabled").unwrap_or(&name);
                    addons.push(json!({"id":format!("{kind}:{}",entry.path().display()),"name":clean,"type":kind,"enabled":enabled,"path":entry.path(),"origin":origin}));
                }
            }
        }
    }
    Ok(json!(addons))
}
fn addon_path(state: &AppState, kind: &str, name: &str, raw: &str) -> Result<PathBuf, String> {
    if !TYPES.contains(&kind) {
        return Err("Invalid addon category".into());
    }
    file_name(name)?;
    let addons = scan(state)?;
    let matches: Vec<_> = addons
        .as_array()
        .unwrap()
        .iter()
        .filter(|a| {
            text(a, "type") == kind
                && text(a, "name") == name
                && (raw.is_empty() || text(a, "path") == raw)
        })
        .collect();
    if matches.len() != 1 {
        return Err("Addon not found or ambiguous".into());
    }
    let path = PathBuf::from(text(matches[0], "path"));
    let relative = path.strip_prefix(&state.root).map_err(err)?;
    util::safe_join(&state.root, &relative.to_string_lossy())
}
pub async fn dispatch(
    state: &AppState,
    app: &tauri::AppHandle,
    method: &str,
    args: &Value,
) -> Result<Value, String> {
    if method == "getInstalledModrinthAddons" {
        return scan(state);
    }
    if state.running.load(Ordering::SeqCst) {
        return Err("Закройте Minecraft перед изменением сборки".into());
    }
    if method == "toggleInstalledAddon" || method == "deleteInstalledAddon" {
        let kind = args[0].as_str().unwrap_or("");
        let name = args[1].as_str().unwrap_or("");
        let raw = if method == "toggleInstalledAddon" {
            args[3].as_str()
        } else {
            args[2].as_str()
        }
        .unwrap_or("");
        let path = addon_path(state, kind, name, raw)?;
        if method == "deleteInstalledAddon" {
            trash::delete(&path).map_err(err)?;
        } else {
            let next = if args[2] == true {
                name.to_owned()
            } else {
                format!("{name}.disabled")
            };
            let dest = path.with_file_name(next);
            if path != dest {
                if dest.exists() {
                    return Err("Destination addon already exists".into());
                }
                fs::rename(path, dest).map_err(err)?;
            }
        }
        return Ok(json!(true));
    }
    if method == "deleteModpackDirectory" {
        let key = file_name(args[0].as_str().unwrap_or(""))?;
        let root = util::safe_join(&state.root.join("modpacks"), key)?;
        if root.exists() {
            trash::delete(root).map_err(err)?;
        }
        let path = meta_path(state, key)?;
        if path.exists() {
            trash::delete(path).map_err(err)?;
        }
        let profiles: Vec<_> = state
            .profiles()?
            .into_iter()
            .filter(|p| key_from_profile(p).map_or(true, |k| k != key))
            .collect();
        state.write_json("profiles.json", &json!(profiles))?;
        return Ok(json!(true));
    }
    let _guard = state.install.lock().await;
    if method == "createCustomModpack" {
        return custom(state, &args[0]).await;
    }
    let options = &args[1];
    if method == "installCurseForgeModpack" {
        let id = args[0]
            .as_u64()
            .or_else(|| args[0].as_str().and_then(|s| s.parse().ok()))
            .unwrap_or(0);
        return curseforge(state, app, id, options).await;
    }
    let id = file_name(args[0].as_str().unwrap_or(""))?;
    let (project, version) = if method == "installModrinthVersion" {
        let version = modrinth::get(state, &format!("version/{id}"), vec![]).await?;
        let project = modrinth::get(
            state,
            &format!("project/{}", file_name(text(&version, "project_id"))?),
            vec![],
        )
        .await?;
        (project, version)
    } else {
        let project = modrinth::get(state, &format!("project/{id}"), vec![]).await?;
        let version = if let Some(id) = options["versionId"].as_str() {
            modrinth::get(state, &format!("version/{}", file_name(id)?), vec![]).await?
        } else {
            modrinth::select_version(
                state,
                id,
                text(options, "gameVersion"),
                if matches!(text(&project, "project_type"), "shader" | "resourcepack") {
                    ""
                } else {
                    text(options, "loader")
                },
            )
            .await?
        };
        (project, version)
    };
    if text(&project, "project_type") == "modpack" {
        modrinth_pack(state, app, &version, &project).await
    } else {
        addon(state, app, version, &project, options).await
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn managed_names() {
        assert!(file_name("example.jar").is_ok());
        for name in ["../a", "..", "a/b", "a\\b", "C:secret"] {
            assert!(file_name(name).is_err());
        }
    }
    #[test]
    fn pack_profile_fields() {
        let p = profile_value(
            "id",
            "Pack",
            "1.20.1",
            "forge",
            "47.4.6",
            Path::new("packs/test"),
        );
        assert_eq!(p["ram"], "global");
        assert_eq!(p["loaderVersion"], "47.4.6");
    }
    #[test]
    fn replacement_preserves_worlds_options_and_previous_pack() {
        let temp = tempfile::tempdir().unwrap();
        let old = temp.path().join("pack");
        let new = temp.path().join("staging");
        dirs(&old).unwrap();
        dirs(&new).unwrap();
        fs::create_dir_all(old.join("saves/World")).unwrap();
        fs::write(old.join("saves/World/level.dat"), b"world").unwrap();
        fs::write(old.join("options.txt"), b"renderDistance:8").unwrap();
        fs::write(old.join("mods/old.jar"), b"old").unwrap();
        fs::write(new.join("mods/new.jar"), b"new").unwrap();
        commit_pack(&new, &old).unwrap();
        assert_eq!(
            fs::read(old.join("saves/World/level.dat")).unwrap(),
            b"world"
        );
        assert_eq!(
            fs::read(old.join("options.txt")).unwrap(),
            b"renderDistance:8"
        );
        assert!(!old.join("mods/old.jar").exists());
        assert!(old.join("mods/new.jar").exists());
        assert!(fs::read_dir(temp.path())
            .unwrap()
            .flatten()
            .any(|e| e.file_name().to_string_lossy().starts_with(".backup-")));
    }
}
