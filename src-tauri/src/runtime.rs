use crate::{
    util::{err, hidden},
    AppState,
};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    path::{Path, PathBuf},
    time::Duration,
};

pub fn parse_major(output: &str) -> Option<u64> {
    let re = regex::Regex::new(r#"(?:openjdk|java)(?: version)?\s+\"?(\d+)(?:\.(\d+))?"#).ok()?;
    let c = re.captures(output)?;
    let major = c[1].parse().ok()?;
    if major == 1 {
        c.get(2)?.as_str().parse().ok()
    } else {
        Some(major)
    }
}
pub async fn java_major(path: &Path) -> Option<u64> {
    let path = if path
        .file_name()?
        .to_str()?
        .eq_ignore_ascii_case("javaw.exe")
    {
        path.with_file_name("java.exe")
    } else {
        path.to_path_buf()
    };
    let mut command = tokio::process::Command::new(path);
    command.arg("-version").kill_on_drop(true);
    hidden(&mut command);
    let output = tokio::time::timeout(Duration::from_secs(12), command.output())
        .await
        .ok()?
        .ok()?;
    if !output.status.success() {
        return None;
    }
    parse_major(&format!(
        "{}\n{}",
        String::from_utf8_lossy(&output.stderr),
        String::from_utf8_lossy(&output.stdout)
    ))
}
async fn find_java(root: &Path, major: u64) -> Option<PathBuf> {
    for entry in walkdir::WalkDir::new(root)
        .follow_links(false)
        .max_depth(6)
        .into_iter()
        .filter_map(Result::ok)
    {
        if entry.file_type().is_file()
            && entry
                .file_name()
                .to_str()
                .is_some_and(|n| n.eq_ignore_ascii_case("java.exe"))
            && java_major(entry.path()).await == Some(major)
        {
            return Some(entry.into_path());
        }
    }
    None
}
pub async fn ensure_java(
    state: &AppState,
    app: &tauri::AppHandle,
    major: u64,
    configured: &str,
) -> Result<PathBuf, String> {
    for candidate in [
        PathBuf::from(configured.trim_matches('"')),
        std::env::var_os("JAVA_HOME")
            .map(PathBuf::from)
            .unwrap_or_default(),
        PathBuf::from("java.exe"),
    ] {
        let candidate = if candidate.is_dir() {
            candidate.join("bin/java.exe")
        } else {
            candidate
        };
        if java_major(&candidate).await == Some(major) {
            return Ok(candidate);
        }
    }
    let managed = state.root.join("java").join(major.to_string());
    if let Some(path) = find_java(&managed, major).await {
        return Ok(path);
    }
    for legacy in [
        state.root.join("java").join(format!("jdk-{major}")),
        state.root.join("jre"),
    ] {
        if let Some(path) = find_java(&legacy, major).await {
            return Ok(path);
        }
    }
    for program_files in ["ProgramW6432", "ProgramFiles"] {
        if let Some(base) = std::env::var_os(program_files) {
            for vendor in ["Java", "Eclipse Adoptium", "Microsoft", "Zulu"] {
                if let Ok(entries) = std::fs::read_dir(PathBuf::from(&base).join(vendor)) {
                    for entry in entries.flatten() {
                        let java = entry.path().join("bin/java.exe");
                        if java.is_file() && java_major(&java).await == Some(major) {
                            return Ok(java);
                        }
                    }
                }
            }
        }
    }
    if !cfg!(windows) {
        return Err(format!("Укажите установленную Java {major}"));
    }
    state.progress(
        app,
        "launcher:launchProgress",
        &format!("Установка Java {major}"),
        0,
        100,
    );
    let mut package = Value::Null;
    for kind in ["jre", "jdk"] {
        let result = state
            .client
            .get(format!(
                "https://api.adoptium.net/v3/assets/latest/{major}/hotspot"
            ))
            .query(&[
                ("architecture", "x64"),
                ("image_type", kind),
                ("os", "windows"),
                ("vendor", "eclipse"),
                ("release_type", "ga"),
            ])
            .send()
            .await
            .map_err(err)?
            .error_for_status()
            .map_err(err)?
            .json::<Value>()
            .await
            .map_err(err)?;
        if let Some(asset) = result.as_array().and_then(|a| a.first()) {
            package = asset["binary"]["package"].clone();
            if package["link"].is_string() {
                break;
            }
        }
    }
    let url = package["link"].as_str().ok_or("Java package unavailable")?;
    let checksum = package["checksum"]
        .as_str()
        .filter(|s| s.len() == 64)
        .ok_or("Java SHA-256 unavailable")?;
    let staging = state
        .root
        .join("java")
        .join(format!(".install-{major}-{}", uuid::Uuid::new_v4()));
    std::fs::create_dir_all(&staging).map_err(err)?;
    let result = async {
        let archive = staging.join("runtime.zip");
        crate::util::download(&state.client, url, &archive, None).await?;
        use std::io::Read;
        let mut reader = std::fs::File::open(&archive).map_err(err)?;
        let mut hash = Sha256::new();
        let mut bytes = [0; 65536];
        loop {
            let n = reader.read(&mut bytes).map_err(err)?;
            if n == 0 {
                break;
            }
            hash.update(&bytes[..n]);
        }
        if !hex::encode(hash.finalize()).eq_ignore_ascii_case(checksum) {
            return Err("Java SHA-256 mismatch".into());
        }
        let extracted = staging.join("extracted");
        crate::util::extract_zip(&archive, &extracted)?;
        let java = find_java(&extracted, major)
            .await
            .ok_or("Downloaded Java failed validation")?;
        let home = java
            .parent()
            .and_then(Path::parent)
            .ok_or("Invalid Java archive layout")?;
        if managed.exists() {
            std::fs::rename(
                &managed,
                state
                    .root
                    .join("java")
                    .join(format!(".backup-{major}-{}", uuid::Uuid::new_v4())),
            )
            .map_err(err)?;
        }
        std::fs::rename(home, &managed).map_err(err)?;
        find_java(&managed, major)
            .await
            .ok_or("Installed Java failed validation".into())
    }
    .await;
    // Only our freshly allocated staging directory is removed.
    let _ = std::fs::remove_dir_all(&staging);
    result
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn java_versions() {
        for (input, major) in [
            ("java version \"1.8.0_452\"", 8),
            ("openjdk version \"17.0.15\"", 17),
            ("openjdk 25 2025-09-16", 25),
        ] {
            assert_eq!(parse_major(input), Some(major));
        }
        assert_eq!(parse_major("Error 17 starting JVM"), None);
    }
}
