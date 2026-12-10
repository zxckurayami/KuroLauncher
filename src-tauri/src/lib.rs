mod auth;
mod boost;
mod lifecycle;
mod logs;
mod minecraft;
mod modrinth;
mod runtime;
mod skins;
mod updates;
mod util;
mod workshop;

use serde_json::{json, Value};
use std::{
    fs,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
};
use tauri::{Emitter, Manager};
use util::{err, text};

pub struct AppState {
    pub root: PathBuf,
    pub client: reqwest::Client,
    pub running: AtomicBool,
    pub game_running: AtomicBool,
    pub mutation: Mutex<()>,
    pub install: tokio::sync::Mutex<()>,
}
pub fn defaults() -> Value {
    json!({"theme":"dark","language":"ru","fontStyle":"classic","javaPath":"java","ram":"auto","accent":"red","fullscreen":false,"offlineLanCompatibility":"auto","kuroBoost":true,"kuroBoostPreset":"ai","profileName":"","profileStatus":"","avatarDataUrl":"","checkUpdates":true})
}
impl AppState {
    pub fn new() -> Result<Self, String> {
        let root = std::env::var_os("KURO_USER_DATA")
            .map(PathBuf::from)
            .unwrap_or_else(|| {
                dirs::config_dir()
                    .unwrap_or_default()
                    .join("KuroLauncher/kuro")
            });
        Self::at(root)
    }
    pub fn at(root: PathBuf) -> Result<Self, String> {
        for sub in [
            "minecraft/versions",
            "minecraft/mods",
            "minecraft/resourcepacks",
            "minecraft/shaderpacks",
            "modpacks",
            "skins",
        ] {
            fs::create_dir_all(root.join(sub)).map_err(err)?;
        }
        let state = Self {
            root,
            client: reqwest::Client::builder()
                .user_agent("KuroLauncher/0.6.0 (https://github.com/zxckurayami/KuroLauncher)")
                .connect_timeout(std::time::Duration::from_secs(20))
                .timeout(std::time::Duration::from_secs(900))
                .build()
                .map_err(err)?,
            running: AtomicBool::new(false),
            game_running: AtomicBool::new(false),
            mutation: Mutex::new(()),
            install: tokio::sync::Mutex::new(()),
        };
        for (name, value) in [
            ("profiles.json", json!([])),
            ("settings.json", defaults()),
            ("auth.json", json!({})),
            ("modrinth_cache.json", json!({})),
        ] {
            if !state.root.join(name).exists() {
                state.write_json(name, &value)?;
            }
        }
        Ok(state)
    }
    pub fn read_json(&self, name: &str, fallback: &Value) -> Result<Value, String> {
        util::read_json(&util::safe_join(&self.root, name)?, fallback)
    }
    pub fn write_json(&self, name: &str, value: &Value) -> Result<(), String> {
        util::write_json(&util::safe_join(&self.root, name)?, value)
    }
    pub fn settings(&self) -> Result<Value, String> {
        let mut settings = defaults();
        let stored = self.read_json("settings.json", &json!({}))?;
        if let Some(map) = stored.as_object() {
            for (key, value) in map {
                settings[key] = value.clone();
            }
        }
        if !["auto", "enabled", "disabled"].contains(&text(&settings, "offlineLanCompatibility")) {
            settings["offlineLanCompatibility"] = json!("auto");
        }
        Ok(settings)
    }
    pub fn profiles(&self) -> Result<Vec<Value>, String> {
        self.read_json("profiles.json", &json!([]))?
            .as_array()
            .cloned()
            .ok_or("Invalid profiles.json".into())
    }
    pub fn profile(&self, id: &str) -> Result<Value, String> {
        self.profiles()?
            .into_iter()
            .find(|p| text(p, "id") == id)
            .ok_or("Profile not found".into())
    }
    pub fn save_profile(&self, profile: &Value) -> Result<(), String> {
        if text(profile, "id").is_empty()
            || text(profile, "name").trim().is_empty()
            || text(profile, "versionId").is_empty()
        {
            return Err("Invalid profile".into());
        }
        self.game_dir(profile)?;
        let _guard = self.mutation.lock().map_err(err)?;
        let mut profiles = self.profiles()?;
        if let Some(old) = profiles.iter_mut().find(|p| p["id"] == profile["id"]) {
            *old = profile.clone();
        } else {
            profiles.push(profile.clone());
        }
        self.write_json("profiles.json", &json!(profiles))
    }
    pub fn game_dir(&self, profile: &Value) -> Result<PathBuf, String> {
        let raw = text(profile, "modpackPath");
        if raw.is_empty() {
            return Ok(self.root.join("minecraft"));
        }
        let root = self.root.join("modpacks");
        let path = PathBuf::from(raw);
        let relative = path
            .strip_prefix(&root)
            .map_err(|_| "Modpack path is outside launcher storage")?;
        util::safe_join(&root, &relative.to_string_lossy())
    }
    pub fn progress(
        &self,
        app: &tauri::AppHandle,
        channel: &str,
        message: &str,
        current: u64,
        total: u64,
    ) {
        let _ = app.emit(
            channel,
            json!({"message":message,"progress":{"current":current,"total":total},"tone":"info"}),
        );
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn existing_settings_profiles_and_unknown_fields_survive() {
        let temp = tempfile::tempdir().unwrap();
        fs::write(temp.path().join("settings.json"),r#"{"theme":"light","language":"en","accent":"pink","ram":"6G","avatarDataUrl":"data:image/png;base64,abc","futureSetting":true}"#).unwrap();
        let state = AppState::at(temp.path().to_path_buf()).unwrap();
        assert_eq!(state.settings().unwrap()["ram"], "6G");
        assert_eq!(state.settings().unwrap()["futureSetting"], true);
        let profile = json!({"id":"old-id","name":"Existing","versionId":"1.20.1","loader":"forge","loaderVersion":"47.4.6","futureField":42});
        state.save_profile(&profile).unwrap();
        assert_eq!(state.profile("old-id").unwrap(), profile);
        assert_eq!(
            state.game_dir(&profile).unwrap(),
            temp.path().join("minecraft")
        );
        assert!(state
            .game_dir(&json!({"modpackPath":"C:/outside"}))
            .is_err());
    }
}
pub fn memory() -> Value {
    let mut system = sysinfo::System::new();
    system.refresh_memory();
    let mut total = system.total_memory();
    let mut source = "operating-system";
    #[cfg(windows)]
    unsafe {
        #[link(name = "kernel32")]
        extern "system" {
            fn GetPhysicallyInstalledSystemMemory(total: *mut u64) -> i32;
        }
        let mut kb = 0;
        if GetPhysicallyInstalledSystemMemory(&mut kb) != 0 && kb > 0 {
            total = kb * 1024;
            source = "physical-modules";
        }
    }
    let gib = 1073741824f64;
    json!({"totalBytes":total,"availableBytes":system.available_memory(),"totalGB":((total as f64 / gib) - 0.01).ceil().max(1.0),"availableGB":((system.available_memory() as f64 / gib)*10.0).floor()/10.0,"source":source})
}
#[tauri::command]
async fn launcher_command(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    method: String,
    args: Vec<Value>,
) -> Result<Value, String> {
    let args = json!(args);
    let id = args[0].as_str().unwrap_or("");
    match method.as_str() {
        "getSettings" => state.settings(),
        "saveSettings" => {
            let _guard = state.mutation.lock().map_err(err)?;
            let mut next = state.settings()?;
            if let Some(map) = args[0].as_object() {
                for (k, v) in map {
                    next[k] = v.clone();
                }
            }
            state.write_json("settings.json", &next)?;
            Ok(json!(true))
        }
        "getProfiles" => Ok(json!(state.profiles()?)),
        "saveProfile" => {
            state.save_profile(&args[0])?;
            Ok(json!(true))
        }
        "deleteProfile" => {
            if state.running.load(Ordering::SeqCst) {
                return Err("Minecraft is running".into());
            }
            let _guard = state.mutation.lock().map_err(err)?;
            let profiles: Vec<_> = state
                .profiles()?
                .into_iter()
                .filter(|p| text(p, "id") != id)
                .collect();
            state.write_json("profiles.json", &json!(profiles))?;
            Ok(json!(true))
        }
        "getSystemMemory" => Ok(memory()),
        "getAuthState" | "logoutUser" => auth::dispatch(&state, &method, &args),
        "loginUser" | "registerUser" => Ok(auth::dispatch(&state, &method, &args)
            .unwrap_or_else(|message| json!({"ok":false,"message":message}))),
        "getRecentLogs" | "openLatestLog" | "clearLogs" => logs::dispatch(&state, &method),
        "getUpdateState" | "checkForUpdates" | "installUpdate" | "dismissUpdate" => {
            Box::pin(updates::dispatch(&state, &app, &method, &args)).await
        }
        "saveSkin" | "deleteSkin" | "getSkinUrl" => {
            Box::pin(skins::dispatch(&state, &app, &method, &args)).await
        }
        "openExternal" => {
            let url = reqwest::Url::parse(id).map_err(err)?;
            if !["https", "http"].contains(&url.scheme()) {
                return Err("Unsupported URL protocol".into());
            }
            open::that_detached(url.as_str()).map_err(err)?;
            Ok(json!({"ok":true}))
        }
        "openGameFolder" | "openProfileFolder" => {
            let path = if method == "openProfileFolder" {
                state.game_dir(&state.profile(id)?)?
            } else {
                state.root.join("minecraft")
            };
            fs::create_dir_all(&path).map_err(err)?;
            util::open_path(&path)?;
            Ok(json!({"ok":true,"path":path}))
        }
        "window:minimize" | "window:toggleMaximize" | "window:isMaximized" | "window:close" => {
            let window = app.get_webview_window("main").ok_or("Window unavailable")?;
            match method.as_str() {
                "window:minimize" => window.minimize().map_err(err)?,
                "window:close" => window.close().map_err(err)?,
                "window:toggleMaximize" => {
                    if window.is_maximized().map_err(err)? {
                        window.unmaximize().map_err(err)?;
                    } else {
                        window.maximize().map_err(err)?;
                    }
                }
                _ => {}
            }
            Ok(json!(window.is_maximized().unwrap_or(false)))
        }
        "fetchVersionManifest"
        | "getInstalledVersions"
        | "installVersion"
        | "deleteInstalledVersion"
        | "getLoaderVersions"
        | "launchProfile" => Box::pin(minecraft::dispatch(&state, &app, &method, &args)).await,
        "searchModrinth" | "getModrinthProject" | "getModrinthVersions" | "getModrinthVersion" => {
            Box::pin(modrinth::dispatch(&state, &app, &method, &args)).await
        }
        "createCustomModpack"
        | "installModrinthProject"
        | "installModrinthVersion"
        | "installCurseForgeModpack"
        | "getInstalledModrinthAddons"
        | "toggleInstalledAddon"
        | "deleteInstalledAddon"
        | "deleteModpackDirectory" => {
            Box::pin(workshop::dispatch(&state, &app, &method, &args)).await
        }
        _ => Err(format!("Unknown launcher command: {method}")),
    }
}
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            app.manage(AppState::new().map_err(std::io::Error::other)?);
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_secs(3)).await;
                loop {
                    {
                        let state = handle.state::<AppState>();
                        if state.settings().is_ok_and(|s| s["checkUpdates"] != false) {
                            let _ =
                                updates::dispatch(&state, &handle, "checkForUpdates", &json!([]))
                                    .await;
                        }
                    }
                    tokio::time::sleep(std::time::Duration::from_secs(4 * 60 * 60)).await;
                }
            });
            if std::env::var_os("KURO_TEST_HIDE").is_some() {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.hide();
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window
                    .try_state::<AppState>()
                    .is_some_and(|state| state.game_running.load(Ordering::SeqCst))
                {
                    // Keep the supervisor alive so it can restore this window
                    // and report a crash when Minecraft finishes.
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
            if matches!(event, tauri::WindowEvent::Resized(_)) {
                let _ = window.emit(
                    "window:maximize-change",
                    window.is_maximized().unwrap_or(false),
                );
            }
        })
        .invoke_handler(tauri::generate_handler![launcher_command])
        .run(tauri::generate_context!())
        .expect("Unable to start KuroLauncher");
}
