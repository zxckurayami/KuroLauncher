use crate::{
    auth, modrinth,
    util::{self, err, text},
    AppState,
};
use base64::Engine;
use serde_json::{json, Value};
use std::{fs, path::PathBuf, sync::atomic::Ordering};
fn skin_path(state: &AppState, id: &str) -> Result<PathBuf, String> {
    if id.contains(['/', '\\', ':']) || id == "." || id == ".." {
        return Err("Invalid profile ID".into());
    }
    util::safe_join(&state.root.join("skins"), &format!("{id}.png"))
}
fn csl(name: &str) -> bool {
    let n = name.to_lowercase();
    n.contains("customskinloader") && (n.ends_with(".jar") || n.ends_with(".jar.disabled"))
}
pub async fn prepare(
    state: &AppState,
    app: &tauri::AppHandle,
    profile: &Value,
    name: &str,
    explicit: bool,
) -> Result<Value, String> {
    let source = skin_path(state, text(profile, "id"))?;
    if !source.is_file() {
        return Ok(json!({"ok":true,"skipped":true,"reason":"no_local_skin"}));
    }
    let game = state.game_dir(profile)?;
    let data = game.join("CustomSkinLoader");
    let marker_path = data.join("kuro-launcher.json");
    let mut marker = util::read_json(&marker_path, &json!({}))?;
    let entries: Vec<_> = fs::read_dir(game.join("mods"))
        .ok()
        .into_iter()
        .flatten()
        .filter_map(Result::ok)
        .filter(|e| e.file_type().is_ok_and(|t| t.is_file()))
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .collect();
    let active = entries.iter().find(|e| csl(e) && !e.ends_with(".disabled"));
    let tracked = text(&marker["customSkinLoader"], "fileName");
    let tracked_missing = !tracked.is_empty()
        && util::safe_join(&game.join("mods"), tracked).is_ok_and(|p| !p.is_file());
    if !explicit
        && (marker["disabled"] == true
            || tracked_missing
            || entries.iter().any(|e| csl(e) && e.ends_with(".disabled")) && active.is_none())
    {
        marker["disabled"] = json!(true);
        util::write_json(&marker_path, &marker)?;
        return Ok(json!({"ok":true,"skipped":true,"reason":"disabled"}));
    }
    let name = auth::username(name);
    if name.len() < 3 {
        return Err("Invalid Minecraft username".into());
    }
    let local = format!("LocalSkin/skins/{name}.png");
    let destination = util::safe_join(&data, &local)?;
    fs::create_dir_all(destination.parent().ok_or("Invalid skin path")?).map_err(err)?;
    fs::copy(&source, &destination).map_err(err)?;
    let id = text(profile, "id");
    let mut locals = marker["profileSkins"][id]["localSkins"]
        .as_array()
        .cloned()
        .unwrap_or_default();
    if let Some(old) = marker["profileSkins"][id]["localSkin"].as_str() {
        if !locals.contains(&json!(old)) {
            locals.push(json!(old));
        }
    }
    if !locals.contains(&json!(local)) {
        locals.push(json!(local));
    }
    marker["profileSkins"][id] = json!({"username":name,"localSkin":local,"localSkins":locals,"model":if profile["skin"]["model"]=="slim"{"slim"}else{"default"}});
    marker["managedBy"] = json!("KuroLauncher");
    marker["disabled"] = json!(false);
    util::write_json(&marker_path, &marker)?;
    let config_path = data.join("CustomSkinLoader.json");
    let mut config = util::read_json(&config_path, &json!({}))?;
    let mut loadlist = config["loadlist"].as_array().cloned().unwrap_or_default();
    loadlist.retain(|e| text(e, "name") != "KuroLauncher LocalSkin");
    loadlist.insert(0,json!({"name":"KuroLauncher LocalSkin","type":"Legacy","checkPNG":false,"skin":"LocalSkin/skins/{USERNAME}.png","model":if profile["skin"]["model"]=="slim"{"slim"}else{"default"}}));
    config["loadlist"] = json!(loadlist);
    if config["version"].is_null() {
        config["version"] = json!("14.0");
    }
    config["enableLocalProfileCache"] = json!(false);
    util::write_json(&config_path, &config)?;
    let loader = text(profile, "loader");
    if !["forge", "fabric", "quilt", "neoforge"].contains(&loader) {
        return Ok(json!({"ok":true,"skipped":true,"reason":"vanilla"}));
    }
    if let Some(existing) = active {
        return Ok(json!({"ok":true,"mod":{"ok":true,"existing":true,"fileName":existing}}));
    }
    state.progress(
        app,
        "launcher:installProgress",
        "Установка CustomSkinLoader",
        0,
        1,
    );
    let version = modrinth::select_version(
        state,
        "customskinloader",
        text(profile, "versionId"),
        loader,
    )
    .await?;
    let file = modrinth::select_file(&version)?;
    let destination = util::safe_join(&game.join("mods"), text(&file, "filename"))?;
    util::download(
        &state.client,
        text(&file, "url"),
        &destination,
        file["hashes"]["sha1"].as_str(),
    )
    .await?;
    marker["customSkinLoader"] = json!({"managedBy":"KuroLauncher","projectId":"customskinloader","fileName":text(&file,"filename"),"gameVersion":text(profile,"versionId"),"loader":loader,"versionId":version["id"]});
    util::write_json(&marker_path, &marker)?;
    Ok(json!({"ok":true,"mod":{"ok":true,"installed":true,"fileName":text(&file,"filename")}}))
}
fn remove(state: &AppState, profile: &Value) -> Result<Value, String> {
    if state.running.load(Ordering::SeqCst) {
        return Err("game_running".into());
    }
    let game = state.game_dir(profile)?;
    let data = game.join("CustomSkinLoader");
    let marker_path = data.join("kuro-launcher.json");
    let mut marker = util::read_json(&marker_path, &json!({}))?;
    let id = text(profile, "id");
    marker["disabled"] = json!(true);
    util::write_json(&marker_path, &marker)?;
    let mut updated = profile.clone();
    updated
        .as_object_mut()
        .ok_or("Invalid profile")?
        .remove("skin");
    state.save_profile(&updated)?;
    let mut removed = vec![];
    let image = skin_path(state, id)?;
    if image.is_file() {
        trash::delete(&image).map_err(err)?;
        removed.push(image);
    }
    let mut local = marker["profileSkins"][id]["localSkins"]
        .as_array()
        .cloned()
        .unwrap_or_default();
    if let Some(name) = marker["profileSkins"][id]["localSkin"].as_str() {
        local.push(json!(name));
    }
    if let Some(entries) = marker["profileSkins"].as_object_mut() {
        entries.remove(id);
    }
    for entry in local {
        if let Some(raw) = entry.as_str() {
            let still_used = marker["profileSkins"].as_object().is_some_and(|m| {
                m.values().any(|v| {
                    text(v, "localSkin") == raw
                        || v["localSkins"]
                            .as_array()
                            .is_some_and(|a| a.contains(&entry))
                })
            });
            if !still_used && raw.starts_with("LocalSkin/skins/") && raw.ends_with(".png") {
                let path = util::safe_join(&data, raw)?;
                if path.is_file() {
                    trash::delete(&path).map_err(err)?;
                    removed.push(path);
                }
            }
        }
    }
    if let Ok(entries) = fs::read_dir(game.join("mods")) {
        for entry in entries.flatten() {
            if entry.file_type().is_ok_and(|t| t.is_file())
                && csl(&entry.file_name().to_string_lossy())
            {
                trash::delete(entry.path()).map_err(err)?;
                removed.push(entry.path());
            }
        }
    }
    util::write_json(&marker_path, &marker)?;
    if marker["profileSkins"]
        .as_object()
        .is_none_or(|m| m.is_empty())
    {
        let config_path = data.join("CustomSkinLoader.json");
        if config_path.exists() {
            let mut config = util::read_json(&config_path, &json!({}))?;
            if let Some(list) = config["loadlist"].as_array_mut() {
                list.retain(|v| text(v, "name") != "KuroLauncher LocalSkin");
            }
            util::write_json(&config_path, &config)?;
        }
    }
    Ok(json!({"ok":true,"removedFiles":removed}))
}
pub async fn dispatch(
    state: &AppState,
    app: &tauri::AppHandle,
    method: &str,
    args: &Value,
) -> Result<Value, String> {
    let id = args[0].as_str().unwrap_or("");
    let mut profile = state.profile(id)?;
    let path = skin_path(state, id)?;
    if method == "getSkinUrl" {
        return if path.is_file() {
            Ok(json!(format!(
                "data:image/png;base64,{}",
                base64::engine::general_purpose::STANDARD.encode(fs::read(path).map_err(err)?)
            )))
        } else {
            Ok(Value::Null)
        };
    }
    if method == "deleteSkin" {
        return match remove(state, &profile) {
            Ok(value) => Ok(value),
            Err(e) => Ok(json!({"ok":false,"error":e})),
        };
    }
    if state.running.load(Ordering::SeqCst) {
        return Ok(json!({"ok":false,"error":"game_running"}));
    }
    if let Some(raw) = args[1].as_str().filter(|s| !s.is_empty()) {
        let raw = raw.split_once(',').map(|(_, s)| s).unwrap_or(raw);
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(raw)
            .map_err(err)?;
        if bytes.len() > 4 * 1024 * 1024 || bytes.len() < 24 || &bytes[..8] != b"\x89PNG\r\n\x1a\n"
        {
            return Err("Invalid PNG skin".into());
        }
        let width = u32::from_be_bytes(bytes[16..20].try_into().unwrap());
        let height = u32::from_be_bytes(bytes[20..24].try_into().unwrap());
        if ![64, 128, 256, 512, 1024].contains(&width) || !(height == width || height == width / 2)
        {
            return Err("Invalid skin dimensions".into());
        }
        fs::write(&path, bytes).map_err(err)?;
    }
    if !path.is_file() {
        return Ok(json!({"ok":false,"error":"skin_file_missing"}));
    }
    profile["skin"]["model"] = json!(if args[2]["model"] == "slim" {
        "slim"
    } else {
        "classic"
    });
    state.save_profile(&profile)?;
    let auth = state.read_json("auth.json", &json!({}))?;
    let name = auth::resolve_name(
        &auth,
        &state.settings()?,
        &profile,
        text(&args[2], "username"),
    );
    let integration = prepare(state, app, &profile, &name, true)
        .await
        .unwrap_or_else(|e| json!({"ok":false,"error":e}));
    let url = format!(
        "data:image/png;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(fs::read(&path).map_err(err)?)
    );
    Ok(json!({"ok":true,"url":url,"customSkinLoader":integration}))
}
