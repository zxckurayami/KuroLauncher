use crate::{
    util::{self, err, text},
    AppState,
};
use futures_util::StreamExt;
use semver::Version;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{path::Path, sync::atomic::Ordering};
use tauri::Emitter;
const API: &str = "https://api.github.com/repos/zxckurayami/KuroLauncher/releases/latest";
const FILE: &str = "update_state.json";
const EVENT: &str = "launcher:updateProgress";
static OPERATION: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
fn initial() -> Value {
    json!({"status":"idle","currentVersion":env!("CARGO_PKG_VERSION"),"version":null,"checkedAt":null,"publishedAt":null,"releaseUrl":null,"notes":"","error":null,"downloadedBytes":0,"totalBytes":0,"dismissedVersion":null})
}
pub fn snapshot(state: &AppState) -> Result<Value, String> {
    let mut value = state.read_json(FILE, &initial())?;
    if !value.is_object() {
        value = initial();
    }
    value["currentVersion"] = json!(env!("CARGO_PKG_VERSION"));
    // A process exit during a check/download must not leave the next launch busy.
    if matches!(text(&value, "status"), "checking" | "downloading") && OPERATION.try_lock().is_ok()
    {
        value["status"] = json!(if value["version"].is_string() {
            "available"
        } else {
            "idle"
        });
        value["downloadedBytes"] = json!(0);
        state.write_json(FILE, &value)?;
    }
    if Version::parse(text(&value, "version"))
        .is_ok_and(|v| v <= Version::parse(env!("CARGO_PKG_VERSION")).unwrap())
    {
        let checked = value["checkedAt"].clone();
        value = initial();
        value["checkedAt"] = checked;
    }
    Ok(value)
}
fn publish(state: &AppState, app: &tauri::AppHandle, value: &Value) -> Result<(), String> {
    state.write_json(FILE, value)?;
    let _ = app.emit(EVENT, value);
    Ok(())
}
fn release(data: &Value, current: &Version) -> Result<Option<Value>, String> {
    if data["draft"] != false || data["prerelease"] != false {
        return Ok(None);
    }
    let tag = text(data, "tag_name");
    let version = Version::parse(tag.strip_prefix('v').unwrap_or(tag))
        .map_err(|_| "Invalid GitHub release version")?;
    if !version.pre.is_empty() || version <= *current {
        return Ok(None);
    }
    let name = format!("KuroLauncher-Setup-{version}-x64.exe");
    let expected =
        format!("https://github.com/zxckurayami/KuroLauncher/releases/download/{tag}/{name}");
    let matches: Vec<_> = data["assets"]
        .as_array()
        .ok_or("No release assets")?
        .iter()
        .filter(|a| text(a, "name") == name)
        .collect();
    if matches.len() != 1 {
        return Err("Windows x64 installer is not available in this release".into());
    }
    let asset = matches[0];
    if text(asset, "browser_download_url") != expected {
        return Err("Unexpected update download origin".into());
    }
    let hash = text(asset, "digest")
        .strip_prefix("sha256:")
        .filter(|s| s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit()))
        .ok_or("GitHub installer checksum is unavailable")?;
    let size = asset["size"]
        .as_u64()
        .filter(|n| *n > 0 && *n < 2_000_000_000)
        .ok_or("Invalid installer size")?;
    Ok(Some(
        json!({"version":version.to_string(),"name":name,"url":expected,"sha256":hash.to_lowercase(),"size":size,"releaseUrl":format!("https://github.com/zxckurayami/KuroLauncher/releases/tag/{tag}"),"publishedAt":data["published_at"],"notes":text(data,"body").chars().take(16000).collect::<String>()}),
    ))
}
async fn check(
    state: &AppState,
    app: &tauri::AppHandle,
    value: &mut Value,
) -> Result<Option<Value>, String> {
    value["status"] = json!("checking");
    value["error"] = Value::Null;
    publish(state, app, value)?;
    let response = state
        .client
        .get(API)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .timeout(std::time::Duration::from_secs(30))
        .send()
        .await
        .map_err(err)?;
    if response.status() == reqwest::StatusCode::NOT_FOUND {
        value["checkedAt"] = json!(util::now_millis());
        value["status"] = json!("idle");
        publish(state, app, value)?;
        return Ok(None);
    }
    let data = response
        .error_for_status()
        .map_err(err)?
        .json::<Value>()
        .await
        .map_err(err)?;
    let next = release(
        &data,
        &Version::parse(env!("CARGO_PKG_VERSION")).map_err(err)?,
    )?;
    value["checkedAt"] = json!(util::now_millis());
    if let Some(next) = &next {
        for key in ["version", "releaseUrl", "publishedAt", "notes"] {
            value[key] = next[key].clone();
        }
        value["status"] = json!("available");
        value["totalBytes"] = next["size"].clone();
        value["downloadedBytes"] = json!(0);
    } else {
        let checked = value["checkedAt"].clone();
        let dismissed = value["dismissedVersion"].clone();
        *value = initial();
        value["checkedAt"] = checked;
        value["dismissedVersion"] = dismissed;
    }
    publish(state, app, value)?;
    Ok(next)
}
async fn download(
    state: &AppState,
    app: &tauri::AppHandle,
    release: &Value,
    value: &mut Value,
) -> Result<std::path::PathBuf, String> {
    let directory = state.root.join("updates").join(format!(
        "{}-{}",
        text(release, "version"),
        uuid::Uuid::new_v4()
    ));
    std::fs::create_dir_all(&directory).map_err(err)?;
    let destination = util::safe_join(&directory, text(release, "name"))?;
    let part = directory.join("download.part");
    value["status"] = json!("downloading");
    publish(state, app, value)?;
    let result = async {
        let response = state
            .client
            .get(text(release, "url"))
            .send()
            .await
            .map_err(err)?
            .error_for_status()
            .map_err(err)?;
        let mut stream = response.bytes_stream();
        let mut file = tokio::fs::File::create(&part).await.map_err(err)?;
        let mut hash = Sha256::new();
        let mut size = 0u64;
        let expected = release["size"].as_u64().ok_or("Invalid update size")?;
        let mut last = std::time::Instant::now();
        use tokio::io::AsyncWriteExt;
        while let Some(chunk) = stream.next().await {
            let bytes = chunk.map_err(err)?;
            size += bytes.len() as u64;
            if size > expected {
                return Err("Update exceeds the published file size".into());
            }
            hash.update(&bytes);
            file.write_all(&bytes).await.map_err(err)?;
            value["downloadedBytes"] = json!(size);
            if last.elapsed() > std::time::Duration::from_millis(150) {
                let _ = app.emit(EVENT, &*value);
                last = std::time::Instant::now();
            }
        }
        file.sync_all().await.map_err(err)?;
        drop(file);
        if size != expected || hex::encode(hash.finalize()) != text(release, "sha256") {
            return Err("Update checksum verification failed".into());
        }
        std::fs::rename(&part, &destination).map_err(err)?;
        value["status"] = json!("ready");
        publish(state, app, value)?;
        Ok(destination)
    }
    .await;
    if result.is_err() {
        let _ = std::fs::remove_file(&part);
    }
    result
}
fn start_installer(path: &Path, install_dir: &Path, language: &str) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        #[link(name = "shell32")]
        extern "system" {
            fn ShellExecuteW(
                hwnd: isize,
                verb: *const u16,
                file: *const u16,
                args: *const u16,
                dir: *const u16,
                show: i32,
            ) -> isize;
        }
        let wide = |s: &std::ffi::OsStr| s.encode_wide().chain(Some(0)).collect::<Vec<_>>();
        let directory = install_dir.to_string_lossy();
        if directory.contains(['"', '\0', '\r', '\n']) {
            return Err("Invalid installation directory".into());
        }
        let slashes = directory.chars().rev().take_while(|c| *c == '\\').count();
        let arguments = format!(
            "--update-dir \"{}{}\" --lang {}",
            directory,
            "\\".repeat(slashes),
            if language == "en" { "en" } else { "ru" }
        );
        let verb = wide(std::ffi::OsStr::new("runas"));
        let exe = wide(path.as_os_str());
        let args = wide(std::ffi::OsStr::new(&arguments));
        let dir = wide(install_dir.as_os_str());
        let result = unsafe {
            ShellExecuteW(
                0,
                verb.as_ptr(),
                exe.as_ptr(),
                args.as_ptr(),
                dir.as_ptr(),
                1,
            )
        };
        if result <= 32 {
            return Err(format!(
                "Update installer was not started (Windows code {result})"
            ));
        }
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = (path, install_dir, language);
        Err("The update installer supports Windows only".into())
    }
}
pub async fn dispatch(
    state: &AppState,
    app: &tauri::AppHandle,
    method: &str,
    _args: &Value,
) -> Result<Value, String> {
    if method == "getUpdateState" {
        return snapshot(state);
    }
    let _guard = match OPERATION.try_lock() {
        Ok(guard) => guard,
        Err(_) if method == "checkForUpdates" => return snapshot(state),
        Err(_) => return Err("An update operation is already running".into()),
    };
    let mut value = snapshot(state)?;
    if method == "dismissUpdate" {
        value["dismissedVersion"] = value["version"].clone();
        publish(state, app, &value)?;
        return Ok(value);
    }
    let operation = async {
        if method == "installUpdate" && state.running.load(Ordering::SeqCst) {
            return Err("Закройте Minecraft перед обновлением лаунчера".into());
        }
        let next = check(state, app, &mut value).await?;
        if method == "installUpdate" {
            let release = next.ok_or("Более новая стабильная версия пока не опубликована")?;
            let path = download(state, app, &release, &mut value).await?;
            if state.running.load(Ordering::SeqCst) {
                return Err("Закройте Minecraft перед обновлением лаунчера".into());
            }
            let current = std::env::current_exe().map_err(err)?;
            start_installer(
                &path,
                current
                    .parent()
                    .ok_or("Installation directory unavailable")?,
                text(&state.settings()?, "language"),
            )?;
            let app = app.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_secs(1)).await;
                app.exit(0);
            });
        }
        Ok::<(), String>(())
    }
    .await;
    if let Err(message) = operation {
        value["status"] = json!("error");
        value["error"] = json!(message);
        publish(state, app, &value)?;
    }
    Ok(value)
}
#[cfg(test)]
mod tests {
    use super::*;
    fn fixture(tag: &str) -> Value {
        let version = tag.trim_start_matches('v');
        let name = format!("KuroLauncher-Setup-{version}-x64.exe");
        json!({"tag_name":tag,"draft":false,"prerelease":false,"assets":[{"name":name,"browser_download_url":format!("https://github.com/zxckurayami/KuroLauncher/releases/download/{tag}/{name}"),"digest":format!("sha256:{}","a".repeat(64)),"size":123}]})
    }
    #[test]
    fn interrupted_download_recovers_without_downgrading() {
        let directory = tempfile::tempdir().unwrap();
        let state = AppState::at(directory.path().to_path_buf()).unwrap();
        state
            .write_json(
                FILE,
                &json!({"status":"downloading","version":"0.6.1","downloadedBytes":123}),
            )
            .unwrap();
        assert_eq!(snapshot(&state).unwrap()["status"], "available");
        assert_eq!(
            state.read_json(FILE, &json!({})).unwrap()["status"],
            "available"
        );
        state
            .write_json(FILE, &json!({"status":"available","version":"0.5.1"}))
            .unwrap();
        assert_eq!(snapshot(&state).unwrap()["status"], "idle");
    }
    #[test]
    fn only_newer_stable_versions() {
        let current = Version::parse("0.6.0").unwrap();
        assert!(release(&fixture("v0.6.1"), &current).unwrap().is_some());
        for tag in ["v0.5.1", "v0.6.0", "v0.7.0-beta.1"] {
            assert!(release(&fixture(tag), &current).unwrap().is_none());
        }
    }
    #[test]
    fn only_official_assets_with_digest() {
        let current = Version::parse("0.6.0").unwrap();
        let mut data = fixture("v0.6.1");
        data["assets"][0]["browser_download_url"] = json!("https://example.com/setup.exe");
        assert!(release(&data, &current).is_err());
        data = fixture("v0.6.1");
        data["assets"][0]["digest"] = Value::Null;
        assert!(release(&data, &current).is_err());
        data = fixture("v0.6.1");
        data["draft"] = json!(true);
        assert!(release(&data, &current).unwrap().is_none());
    }
}
