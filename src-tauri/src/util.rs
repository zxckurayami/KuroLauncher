use futures_util::StreamExt;
use sha1::{Digest, Sha1};
use std::{
    fs,
    io::{Read, Write},
    path::{Component, Path, PathBuf},
};

pub fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
pub fn now_millis() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
pub fn now_iso() -> String {
    time::OffsetDateTime::now_utc()
        .format(&time::format_description::well_known::Rfc3339)
        .expect("UTC time fits RFC3339")
}
pub fn safe_join(root: &Path, relative: &str) -> Result<PathBuf, String> {
    let normalized = relative.replace('\\', "/");
    if normalized.is_empty() || normalized.contains(':') || normalized.contains('\0') {
        return Err("Invalid relative path".into());
    }
    let path = Path::new(&normalized);
    if path
        .components()
        .any(|c| !matches!(c, Component::Normal(_) | Component::CurDir))
    {
        return Err("Path escapes managed directory".into());
    }
    let joined = root.join(path);
    // Never traverse an existing symlink/junction in a downloaded archive or user path.
    let mut ancestor = joined.as_path();
    while ancestor.starts_with(root) {
        if let Ok(meta) = fs::symlink_metadata(ancestor) {
            if meta.file_type().is_symlink() {
                return Err("Symbolic links are not allowed here".into());
            }
        }
        if ancestor == root {
            break;
        }
        ancestor = ancestor.parent().ok_or("Invalid path")?;
    }
    Ok(joined)
}
pub fn write_json(path: &Path, value: &serde_json::Value) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(err)?;
    }
    let temp = path.with_extension(format!("{}.tmp", uuid::Uuid::new_v4()));
    let mut out = fs::File::create(&temp).map_err(err)?;
    out.write_all(&serde_json::to_vec_pretty(value).map_err(err)?)
        .map_err(err)?;
    out.sync_all().map_err(err)?;
    fs::rename(&temp, path).map_err(err)
}
pub fn read_json(path: &Path, fallback: &serde_json::Value) -> Result<serde_json::Value, String> {
    match fs::read(path) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(|e| format!("{}: {e}", path.display())),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(fallback.clone()),
        Err(e) => Err(err(e)),
    }
}
pub fn hash_file(path: &Path) -> Result<String, String> {
    let mut source = fs::File::open(path).map_err(err)?;
    let mut hasher = Sha1::new();
    let mut buffer = [0; 65536];
    loop {
        let n = source.read(&mut buffer).map_err(err)?;
        if n == 0 {
            break;
        }
        hasher.update(&buffer[..n]);
    }
    Ok(hex::encode(hasher.finalize()))
}
pub async fn download(
    client: &reqwest::Client,
    url: &str,
    dest: &Path,
    sha1: Option<&str>,
) -> Result<(), String> {
    if dest.is_file()
        && sha1.is_some_and(|hash| {
            hash_file(dest).is_ok_and(|actual| actual.eq_ignore_ascii_case(hash))
        })
    {
        return Ok(());
    }
    let mut parsed = reqwest::Url::parse(url).map_err(err)?;
    // Historical Forge metadata contains pre-HTTPS Maven URLs.
    if parsed.host_str() == Some("files.minecraftforge.net") && parsed.path().starts_with("/maven/")
    {
        let relative = parsed.path().trim_start_matches("/maven/").to_owned();
        parsed = reqwest::Url::parse(&format!("https://maven.minecraftforge.net/{relative}"))
            .map_err(err)?;
    } else if parsed.scheme() == "http"
        && [
            Some("libraries.minecraft.net"),
            Some("maven.minecraftforge.net"),
            Some("resources.download.minecraft.net"),
        ]
        .contains(&parsed.host_str())
    {
        parsed
            .set_scheme("https")
            .map_err(|_| "Invalid download URL")?;
    }
    if parsed.scheme() != "https" {
        return Err("Downloads require HTTPS".into());
    }
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(err)?;
    }
    let temp = dest.with_extension(format!("{}.part", uuid::Uuid::new_v4()));
    let result = async {
        let response = client
            .get(parsed)
            .send()
            .await
            .map_err(err)?
            .error_for_status()
            .map_err(err)?;
        let expected_size = response.content_length();
        let mut stream = response.bytes_stream();
        let mut file = tokio::fs::File::create(&temp).await.map_err(err)?;
        let mut hasher = Sha1::new();
        let mut length = 0;
        use tokio::io::AsyncWriteExt;
        while let Some(chunk) = stream.next().await {
            let bytes = chunk.map_err(err)?;
            length += bytes.len() as u64;
            hasher.update(&bytes);
            file.write_all(&bytes).await.map_err(err)?;
        }
        file.sync_all().await.map_err(err)?;
        drop(file);
        if expected_size.is_some_and(|expected| expected != length) {
            return Err("Incomplete download".into());
        }
        if sha1.is_some_and(|hash| !hex::encode(hasher.finalize()).eq_ignore_ascii_case(hash)) {
            return Err("SHA-1 download mismatch".into());
        }
        fs::rename(&temp, dest).map_err(err)
    }
    .await;
    if result.is_err() {
        let _ = fs::remove_file(&temp);
    }
    result
}
pub fn extract_zip(archive: &Path, dest: &Path) -> Result<(), String> {
    let file = fs::File::open(archive).map_err(err)?;
    let mut zip = zip::ZipArchive::new(file).map_err(err)?;
    let mut expanded = 0u64;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(err)?;
        if entry.unix_mode().is_some_and(|m| m & 0o170000 == 0o120000) {
            return Err("Archive contains a symlink".into());
        }
        expanded = expanded
            .checked_add(entry.size())
            .ok_or("Archive too large")?;
        if expanded > 32 * 1024 * 1024 * 1024 {
            return Err("Archive expansion limit exceeded".into());
        }
        let target = safe_join(dest, &entry.name().map_err(err)?)?;
        if entry.is_dir() {
            fs::create_dir_all(&target).map_err(err)?;
        } else {
            fs::create_dir_all(target.parent().ok_or("Invalid archive entry")?).map_err(err)?;
            let mut out = fs::File::create(target).map_err(err)?;
            std::io::copy(&mut entry, &mut out).map_err(err)?;
        }
    }
    Ok(())
}
pub fn hidden(command: &mut tokio::process::Command) {
    #[cfg(windows)]
    {
        command.creation_flags(0x08000000);
    }
    #[cfg(not(windows))]
    let _ = command;
}
pub fn open_path(path: &Path) -> Result<(), String> {
    open::that_detached(path).map_err(err)
}
pub fn text<'a>(v: &'a serde_json::Value, key: &str) -> &'a str {
    v[key].as_str().unwrap_or("")
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_traversal() {
        let root = Path::new("managed");
        for entry in [
            "../world",
            "C:/data",
            "/absolute",
            "a/../../b",
            "\\\\server\\file",
        ] {
            assert!(safe_join(root, entry).is_err(), "{entry}");
        }
        assert_eq!(
            safe_join(root, "mods/example.jar").unwrap(),
            root.join("mods/example.jar")
        );
    }
}
