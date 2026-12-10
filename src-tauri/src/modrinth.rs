use crate::{
    util::{self, err, text},
    AppState,
};
use reqwest::Url;
use serde_json::{json, Value};
static CACHE_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
pub async fn get(
    state: &AppState,
    route: &str,
    query: Vec<(&str, String)>,
) -> Result<Value, String> {
    let mut url = Url::parse(&format!("https://api.modrinth.com/v2/{route}")).map_err(err)?;
    url.query_pairs_mut()
        .extend_pairs(query.iter().map(|(k, v)| (*k, v.as_str())));
    let key = url.to_string();
    for attempt in 0..4 {
        let response = state.client.get(url.clone()).send().await;
        if let Err(error) = &response {
            let cache = state.read_json("modrinth_cache.json", &json!({}))?;
            if !cache[&key]["data"].is_null() {
                return Ok(cache[&key]["data"].clone());
            }
            return Err(err(error));
        }
        let response = response.map_err(err)?;
        if response.status() == 429 && attempt < 3 {
            let wait = response
                .headers()
                .get("retry-after")
                .and_then(|v| v.to_str().ok())
                .and_then(|v| v.parse::<u64>().ok())
                .unwrap_or(1 << attempt)
                .min(30);
            tokio::time::sleep(std::time::Duration::from_secs(wait)).await;
            continue;
        }
        let data = response
            .error_for_status()
            .map_err(err)?
            .json::<Value>()
            .await
            .map_err(err)?;
        {
            let _guard = CACHE_LOCK.lock().await;
            let mut cache = state
                .read_json("modrinth_cache.json", &json!({}))
                .unwrap_or(json!({}));
            if !cache.is_object() {
                cache = json!({});
            }
            cache[&key] = json!({"time":util::now_millis()/1000,"data":data});
            if cache.as_object().is_some_and(|m| m.len() > 200) {
                if let Some(old) = cache
                    .as_object()
                    .unwrap()
                    .iter()
                    .min_by_key(|(_, v)| v["time"].as_i64().unwrap_or(0))
                    .map(|(k, _)| k.clone())
                {
                    cache.as_object_mut().unwrap().remove(&old);
                }
            }
            let _ = state.write_json("modrinth_cache.json", &cache);
        }
        return Ok(data);
    }
    Err("Modrinth rate limit".into())
}
fn id_segment(id: &str) -> Result<String, String> {
    if id.is_empty()
        || id.len() > 256
        || !id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
    {
        return Err("Invalid Modrinth ID".into());
    }
    Ok(id.into())
}
pub async fn dispatch(
    state: &AppState,
    _app: &tauri::AppHandle,
    method: &str,
    args: &Value,
) -> Result<Value, String> {
    let id = args[0].as_str().unwrap_or("");
    let options = &args[1];
    let mc = options["gameVersion"]
        .as_str()
        .or(options["minecraftVersion"].as_str())
        .or(options["version"].as_str())
        .unwrap_or("");
    let loader = text(options, "loader").to_lowercase();
    let kind = options["projectType"]
        .as_str()
        .or(options["type"].as_str())
        .unwrap_or("mod");
    if method == "searchModrinth" {
        let mut facets = vec![];
        if !kind.is_empty() && kind != "all" {
            facets.push(json!([format!("project_type:{kind}")]));
        }
        if !mc.is_empty() && mc != "all" {
            facets.push(json!([format!("versions:{mc}")]));
        }
        if !loader.is_empty()
            && !matches!(loader.as_str(), "all" | "vanilla")
            && !matches!(kind, "resourcepack" | "shader")
        {
            facets.push(json!([format!("categories:{loader}")]));
        }
        let limit = options["limit"]
            .as_u64()
            .or(options["pageSize"].as_u64())
            .unwrap_or(20)
            .clamp(1, 100);
        let offset = options["offset"]
            .as_u64()
            .unwrap_or_else(|| options["page"].as_u64().unwrap_or(1).saturating_sub(1) * limit);
        return get(
            state,
            "search",
            vec![
                ("query", id.into()),
                ("facets", json!(facets).to_string()),
                ("limit", limit.to_string()),
                ("offset", offset.to_string()),
                (
                    "index",
                    options["index"].as_str().unwrap_or("downloads").into(),
                ),
            ],
        )
        .await;
    }
    let id = id_segment(id)?;
    if method == "getModrinthVersions" {
        let mut query = vec![];
        if !mc.is_empty() && mc != "all" {
            query.push(("game_versions", json!([mc]).to_string()));
        }
        if !loader.is_empty()
            && !matches!(loader.as_str(), "all" | "vanilla")
            && !matches!(kind, "resourcepack" | "shader")
        {
            query.push(("loaders", json!([loader]).to_string()));
        }
        return get(state, &format!("project/{id}/version"), query).await;
    }
    get(
        state,
        &format!(
            "{}/{id}",
            if method == "getModrinthVersion" {
                "version"
            } else {
                "project"
            }
        ),
        vec![],
    )
    .await
}
pub async fn select_version(
    state: &AppState,
    project: &str,
    mc: &str,
    loader: &str,
) -> Result<Value, String> {
    let id = id_segment(project)?;
    let mut query = vec![];
    if !mc.is_empty() {
        query.push(("game_versions", json!([mc]).to_string()));
    }
    if !loader.is_empty() && loader != "vanilla" {
        query.push(("loaders", json!([loader.to_lowercase()]).to_string()));
    }
    let versions = get(state, &format!("project/{id}/version"), query).await?;
    versions
        .as_array()
        .and_then(|v| v.first())
        .cloned()
        .ok_or(format!("Нет совместимой версии {project}: {mc} / {loader}"))
}
pub fn select_file(version: &Value) -> Result<Value, String> {
    let files = version["files"].as_array().ok_or("No downloadable files")?;
    let valid = |f: &&Value| {
        let name = text(f, "filename");
        !name.is_empty()
            && !name.contains(['/', '\\', ':'])
            && name != "."
            && name != ".."
            && text(f, "url").starts_with("https://")
    };
    files
        .iter()
        .filter(valid)
        .find(|f| f["primary"] == true)
        .or_else(|| files.iter().filter(valid).next())
        .cloned()
        .ok_or("No valid downloadable file".into())
}
