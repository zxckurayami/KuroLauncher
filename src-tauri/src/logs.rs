use crate::{
    util::{self, err, text},
    AppState,
};
use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs::{self, OpenOptions},
    io::{Read, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
    sync::{Mutex, OnceLock},
};
static LOCK: Mutex<()> = Mutex::new(());
fn linked(meta: &fs::Metadata) -> bool {
    if meta.file_type().is_symlink() {
        return true;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 {
            return true;
        }
    }
    false
}
fn regular(path: &Path, dir: bool) -> bool {
    fs::symlink_metadata(path)
        .is_ok_and(|m| !linked(&m) && if dir { m.is_dir() } else { m.is_file() })
}
fn redact(message: &str) -> String {
    static RULES: OnceLock<Vec<regex::Regex>> = OnceLock::new();
    let rules=RULES.get_or_init(||[
        r#"(?i)("(?:access[_-]?token|refresh[_-]?token|client[_-]?token|client[_-]?secret|password|authorization)"\s*:\s*)"[^"\n]*""#,
        r#"(?i)((?:--|\b)(?:access[_-]?token|refresh[_-]?token|client[_-]?secret|password|authorization)\s*(?:[:=]\s*|\s+))[^\s,;&}\]]+"#,
        r"(?i)(Bearer\s+)[A-Za-z0-9._~+/=\-]+"
    ].iter().map(|s|regex::Regex::new(s).unwrap()).collect());
    let mut value = message.to_owned();
    for rule in rules {
        value = rule.replace_all(&value, "${1}[REDACTED]").into_owned();
    }
    value
}
fn write(path: &Path, line: &str) -> Result<(), String> {
    if path.exists() && !regular(path, false) {
        return Err("Invalid log file".into());
    }
    if let Some(p) = path.parent() {
        if p.exists() && !regular(p, true) {
            return Err("Invalid logs directory".into());
        }
        fs::create_dir_all(p).map_err(err)?;
    }
    OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .map_err(err)?
        .write_all(line.as_bytes())
        .map_err(err)
}
fn append_unlocked(game: &Path, stream: &str, message: &str) -> Result<(), String> {
    let time = util::now_iso();
    let stream: String = stream
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
        .take(40)
        .collect();
    let line = redact(message)
        .lines()
        .map(|l| format!("[{time}] [{stream}] {l}\n"))
        .collect::<String>();
    write(&game.join("logs/kuro-launcher.log"), &line)
}
pub fn append(game: &Path, stream: &str, message: &str) -> Result<(), String> {
    let _lock = LOCK.lock().map_err(err)?;
    append_unlocked(game, stream, message)
}
pub fn begin(game: &Path, id: &str) -> Result<(), String> {
    let _lock = LOCK.lock().map_err(err)?;
    let path = game.join("logs/kuro-launcher.log");
    write(&path, "")?;
    fs::write(path, format!("KuroLauncher launch {id}\n")).map_err(err)?;
    append_unlocked(game, "run", &json!({"id":id}).to_string())
}
fn tail(path: &Path) -> Result<String, String> {
    if !regular(path, false) {
        return Ok(String::new());
    }
    let mut file = fs::File::open(path).map_err(err)?;
    let len = file.metadata().map_err(err)?.len();
    let offset = len.saturating_sub(65536);
    file.seek(SeekFrom::Start(offset)).map_err(err)?;
    let mut bytes = vec![];
    file.take(65536).read_to_end(&mut bytes).map_err(err)?;
    if offset > 0 {
        if let Some(i) = bytes.iter().position(|b| *b == b'\n') {
            bytes.drain(..=i);
        } else {
            bytes.clear();
        }
    }
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}
fn split(line: &str) -> Option<(&str, &str, &str)> {
    let (time, rest) = line.strip_prefix('[')?.split_once("] [")?;
    let (stream, message) = rest.split_once("] ")?;
    Some((time, stream, message))
}
pub fn crash(
    game: &Path,
    id: &str,
    profile: &Value,
    message: &str,
    code: Option<i32>,
) -> Result<(), String> {
    let _lock = LOCK.lock().map_err(err)?;
    let history = game.join("logs/kuro-notifications.log");
    let id = format!("crash:{id}");
    if tail(&history)?.lines().any(|l| {
        split(l)
            .and_then(|(_, s, m)| {
                if s == "notification" {
                    serde_json::from_str::<Value>(m).ok()
                } else {
                    None
                }
            })
            .is_some_and(|v| v["id"] == id)
    }) {
        return Ok(());
    }
    let timestamp = util::now_iso();
    let note = json!({"id":id,"timestamp":timestamp,"stream":"crash","tone":"error","message":redact(message).chars().take(1200).collect::<String>(),"profileName":text(profile,"name"),"version":text(profile,"versionId"),"exitCode":code});
    let line = format!("[{timestamp}] [notification] {note}\n");
    write(&history, &line)?;
    write(&game.join("logs/kuro-launcher.log"), &line)
}
pub fn fatal(line: &str) -> bool {
    let l = line.to_lowercase();
    [
        "---- minecraft crash report ----",
        "exception in thread \"main\"",
        "exception in thread \"render thread\"",
        "could not find or load main class",
        "could not create the java virtual machine",
        "a fatal error has been detected",
        "crash report saved to",
        "crash report has been saved to",
        "java.lang.outofmemoryerror",
    ]
    .iter()
    .any(|s| l.contains(s))
}
fn games(state: &AppState) -> Result<BTreeSet<PathBuf>, String> {
    let mut games = BTreeSet::from([state.root.join("minecraft")]);
    for p in state.profiles()? {
        if let Ok(dir) = state.game_dir(&p) {
            games.insert(dir);
        }
    }
    if let Ok(entries) = fs::read_dir(state.root.join("modpacks")) {
        for e in entries.flatten() {
            if regular(&e.path(), true) {
                games.insert(e.path());
            }
        }
    }
    Ok(games)
}
fn latest(games: &BTreeSet<PathBuf>) -> Option<(PathBuf, u64)> {
    games
        .iter()
        .flat_map(|g| [g.join("logs/kuro-launcher.log"), g.join("logs/latest.log")])
        .filter(|p| regular(p, false))
        .filter_map(|p| {
            let time = fs::metadata(&p)
                .ok()?
                .modified()
                .ok()?
                .duration_since(std::time::UNIX_EPOCH)
                .ok()?
                .as_millis() as u64;
            Some((p, time))
        })
        .max_by_key(|(_, t)| *t)
}
pub fn dispatch(state: &AppState, method: &str) -> Result<Value, String> {
    let games = games(state)?;
    match method {
        "getRecentLogs" => {
            let mut unique = BTreeMap::new();
            for game in &games {
                if !regular(&game.join("logs"), true) {
                    continue;
                }
                for name in ["kuro-launcher.log", "kuro-notifications.log"] {
                    let path = game.join("logs").join(name);
                    let content = tail(&path)?;
                    let mut fallback = None;
                    let mut first = "";
                    let mut structured = false;
                    for line in content.lines() {
                        let Some((time, stream, message)) = split(line) else {
                            continue;
                        };
                        if first.is_empty() {
                            first = time;
                        }
                        if stream == "notification" {
                            if let Ok(mut note) = serde_json::from_str::<Value>(message) {
                                let id = text(&note, "id").to_owned();
                                if id.is_empty() {
                                    continue;
                                }
                                note["timestamp"] = json!(time);
                                note["stream"] = json!("crash");
                                note["tone"] = json!("error");
                                note["message"] = json!(redact(text(&note, "message")));
                                unique.insert(id, note);
                                structured = true;
                            }
                        } else if stream == "close" {
                            let re =
                                regex::Regex::new(r"(?:closed with code|close event:)\s*(-?\d+)")
                                    .unwrap();
                            if let Some(code) = re
                                .captures(message)
                                .and_then(|c| c[1].parse::<i32>().ok())
                                .filter(|c| *c != 0)
                            {
                                fallback = Some(
                                    json!({"id":format!("legacy:{}:{first}",game.display()),"timestamp":time,"stream":"crash","tone":"error","message":redact(message),"exitCode":code}),
                                );
                            }
                        }
                    }
                    if !structured {
                        if let Some(note) = fallback {
                            unique.insert(text(&note, "id").to_owned(), note);
                        }
                    }
                }
            }
            let mut entries: Vec<_> = unique.into_values().collect();
            entries.sort_by(|a, b| text(b, "timestamp").cmp(text(a, "timestamp")));
            entries.truncate(24);
            let latest = latest(&games);
            Ok(
                json!({"entries":entries,"hasLog":latest.is_some(),"updatedAt":latest.map(|(_,t)|t)}),
            )
        }
        "openLatestLog" => {
            if let Some((path, _)) = latest(&games) {
                util::open_path(&path)?;
                Ok(json!({"ok":true}))
            } else {
                Ok(json!({"ok":false,"error":"log_not_found"}))
            }
        }
        "clearLogs" => {
            let _lock = LOCK.lock().map_err(err)?;
            let mut deleted = 0;
            let mut truncated = 0;
            let mut failed = 0;
            let pattern = regex::Regex::new(r"(?i)\.log(?:\.\d+)?(?:\.gz)?$").unwrap();
            for game in games {
                if !regular(&game, true) {
                    continue;
                }
                for (folder, crash) in [("logs", false), ("crash-reports", true)] {
                    let dir = game.join(folder);
                    if !regular(&dir, true) {
                        continue;
                    }
                    for entry in fs::read_dir(dir).map_err(err)?.flatten() {
                        let path = entry.path();
                        let name = entry.file_name().to_string_lossy().into_owned();
                        if !regular(&path, false)
                            || !(if crash {
                                name.to_lowercase().ends_with(".txt")
                            } else {
                                pattern.is_match(&name)
                            })
                        {
                            continue;
                        }
                        match fs::remove_file(&path) {
                            Ok(()) => deleted += 1,
                            Err(_) => {
                                if name.ends_with(".log")
                                    && OpenOptions::new()
                                        .write(true)
                                        .open(&path)
                                        .and_then(|f| f.set_len(0))
                                        .is_ok()
                                {
                                    truncated += 1;
                                } else {
                                    failed += 1;
                                }
                            }
                        }
                    }
                }
            }
            Ok(
                json!({"ok":failed==0,"deletedFiles":deleted,"truncatedFiles":truncated,"failedFiles":failed}),
            )
        }
        _ => Err("Unknown log method".into()),
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn one_crash_per_run_and_no_clean_notification() {
        let root = tempfile::tempdir().unwrap();
        begin(root.path(), "run1").unwrap();
        append(root.path(), "close", "Minecraft process closed with code 0").unwrap();
        assert!(!tail(&root.path().join("logs/kuro-launcher.log"))
            .unwrap()
            .contains("[notification]"));
        crash(
            root.path(),
            "run1",
            &json!({"name":"Test","versionId":"1.20.1"}),
            "Oops",
            Some(1),
        )
        .unwrap();
        crash(root.path(), "run1", &json!({}), "Again", Some(1)).unwrap();
        assert_eq!(
            tail(&root.path().join("logs/kuro-notifications.log"))
                .unwrap()
                .lines()
                .count(),
            1
        );
    }
    #[test]
    fn secrets_removed() {
        assert!(!redact("--accessToken secret-token").contains("secret-token"));
        assert!(fatal("Exception in thread \"Render thread\" failure"));
        assert!(!fatal("Resource warning: missing optional texture"));
    }
}
