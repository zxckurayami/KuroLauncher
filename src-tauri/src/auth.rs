use crate::{
    util::{err, text},
    AppState,
};
use rand::RngCore;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;

pub fn username(raw: &str) -> String {
    raw.chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_')
        .take(16)
        .collect()
}
pub fn offline_uuid(name: &str) -> String {
    let mut hash = md5::compute(format!("OfflinePlayer:{name}")).0;
    hash[6] = (hash[6] & 0x0f) | 0x30;
    hash[8] = (hash[8] & 0x3f) | 0x80;
    uuid::Uuid::from_bytes(hash).to_string()
}
pub fn official(auth: &Value) -> bool {
    if text(auth, "provider") == "local" {
        return false;
    }
    text(auth, "provider") == "microsoft"
        || text(&auth["meta"], "type") == "msa"
        || (auth["loggedIn"] == true
            && text(auth, "provider") != "local"
            && !text(auth, "access_token").is_empty()
            && text(auth, "access_token") != "0"
            && auth["meta"]["offline"] != true
            && text(auth, "access_token") != text(auth, "uuid")
            && (text(auth, "access_token") != text(auth, "client_token")
                || auth["selected_profile"].is_object())
            && auth["selected_profile"]["id"].is_string())
}
pub fn resolve_name(auth: &Value, settings: &Value, profile: &Value, explicit: &str) -> String {
    if official(auth) {
        return auth["name"]
            .as_str()
            .or(auth["selected_profile"]["name"].as_str())
            .unwrap_or("")
            .to_owned();
    }
    for candidate in [
        explicit,
        text(settings, "profileName"),
        if auth["loggedIn"] == true {
            text(auth, "name")
        } else {
            ""
        },
        if auth["loggedIn"] == true {
            text(auth, "email").split('@').next().unwrap_or("")
        } else {
            ""
        },
        text(profile, "username"),
        "KuroPlayer",
    ] {
        let name = username(candidate);
        if name.len() >= 3 {
            return name;
        }
    }
    "KuroPlayer".into()
}
pub fn authorization(
    auth: &Value,
    settings: &Value,
    profile: &Value,
    explicit: &str,
) -> Result<Value, String> {
    let name = resolve_name(auth, settings, profile, explicit);
    if official(auth) {
        let token = text(auth, "access_token");
        let id = auth["uuid"]
            .as_str()
            .or(auth["selected_profile"]["id"].as_str())
            .unwrap_or("");
        if token.is_empty()
            || token == "0"
            || auth["loggedIn"] != true
            || uuid::Uuid::parse_str(id).is_err()
            || uuid::Uuid::parse_str(id).is_ok_and(|id| id.is_nil())
            || name.len() < 3
            || username(&name) != name
        {
            return Err("Microsoft session is invalid. Sign in again.".into());
        }
        let properties = if auth["user_properties"].is_object() {
            auth["user_properties"].clone()
        } else {
            serde_json::from_str::<Value>(auth["user_properties"].as_str().unwrap_or("{}"))
                .unwrap_or(json!({}))
        };
        Ok(
            json!({"name":name,"uuid":id,"access_token":token,"client_token":text(auth,"client_token"),"user_properties":if properties.is_object(){properties.to_string()}else{"{}".into()},"meta":{"type":if text(&auth["meta"],"type")=="msa"||text(auth,"provider")=="microsoft"{"msa"}else{"mojang"},"offline":false,"demo":auth["meta"]["demo"]==true,"xuid":auth["meta"]["xuid"].as_str().unwrap_or("0"),"clientId":auth["meta"]["clientId"].as_str().unwrap_or("")}}),
        )
    } else {
        Ok(
            json!({"name":name,"uuid":offline_uuid(&name),"access_token":"0","client_token":"0","user_properties":"{}","meta":{"type":"mojang","offline":true,"xuid":"0","clientId":"0"}}),
        )
    }
}
fn public(auth: &Value) -> Value {
    if auth["loggedIn"] != true {
        json!({"email":"","loggedIn":false})
    } else {
        json!({"email":text(auth,"email"),"loggedIn":true,"name":auth["name"].as_str().unwrap_or_else(||text(auth,"email").split('@').next().unwrap_or(""))})
    }
}
fn hash(password: &str) -> Result<String, String> {
    let mut salt = [0u8; 16];
    rand::thread_rng().fill_bytes(&mut salt);
    let salt = hex::encode(salt);
    let mut output = [0u8; 64];
    scrypt::scrypt(
        password.as_bytes(),
        salt.as_bytes(),
        &scrypt::Params::new(14, 8, 1, 64).map_err(err)?,
        &mut output,
    )
    .map_err(err)?;
    Ok(format!("scrypt:{salt}:{}", hex::encode(output)))
}
fn verify(password: &str, stored: &str) -> bool {
    if let Some(rest) = stored.strip_prefix("scrypt:") {
        if let Some((salt, digest)) = rest.split_once(':') {
            if let Ok(expected) = hex::decode(digest) {
                let mut output = [0u8; 64];
                if expected.len() == 64
                    && scrypt::scrypt(
                        password.as_bytes(),
                        salt.as_bytes(),
                        &scrypt::Params::new(14, 8, 1, 64).unwrap(),
                        &mut output,
                    )
                    .is_ok()
                {
                    return bool::from(output.as_slice().ct_eq(&expected));
                }
            }
        }
    } else if stored.len() == 64 {
        return bool::from(
            hex::encode(Sha256::digest(password.as_bytes()))
                .as_bytes()
                .ct_eq(stored.as_bytes()),
        );
    }
    false
}
pub fn dispatch(state: &AppState, method: &str, args: &Value) -> Result<Value, String> {
    let _guard = state.mutation.lock().map_err(err)?;
    let mut auth = state.read_json("auth.json", &json!({}))?;
    if method == "getAuthState" {
        return Ok(public(&auth));
    }
    if method == "logoutUser" {
        let next = json!({"email":text(&auth,"email"),"password":text(&auth,"password"),"name":text(&auth,"name"),"provider":"local","loggedIn":false});
        state.write_json("auth.json", &next)?;
        return Ok(json!(true));
    }
    let email = args[0].as_str().unwrap_or("").trim();
    let password = args[1].as_str().unwrap_or("");
    if !(3..=254).contains(&email.len())
        || email.chars().any(|c| c.is_whitespace() || c.is_control())
        || password.is_empty()
        || password.len() > 256
    {
        return Err("Введите корректные имя/почту и пароль".into());
    }
    if method == "registerUser" {
        if !text(&auth, "email").is_empty() {
            return Err("Аккаунт уже зарегистрирован. Войдите с существующим паролем.".into());
        }
        let name = username(email.split('@').next().unwrap_or(email));
        if name.len() < 3 {
            return Err("Ник Minecraft должен содержать 3–16 символов: A–Z, 0–9 и _.".into());
        }
        auth = json!({"email":email,"password":hash(password)?,"name":name,"provider":"local","loggedIn":true});
    } else {
        if !text(&auth, "email").eq_ignore_ascii_case(email)
            || !verify(password, text(&auth, "password"))
        {
            return Err("Неверные данные для входа".into());
        }
        let name = if text(&auth, "name").is_empty() {
            username(email.split('@').next().unwrap_or(email))
        } else {
            text(&auth, "name").to_owned()
        };
        auth = json!({"email":text(&auth,"email"),"password":hash(password)?,"name":name,"loggedIn":true,"provider":"local"});
    }
    state.write_json("auth.json", &auth)?;
    let mut result = public(&auth);
    result["ok"] = json!(true);
    result["message"] = json!(if method == "registerUser" {
        "Регистрация прошла успешно"
    } else {
        "Вход выполнен"
    });
    Ok(result)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn uuid_matches_java() {
        assert_eq!(
            offline_uuid("Notch"),
            "b50ad385-829d-3141-a216-7e7d7539ba7f"
        );
        assert_ne!(offline_uuid("notch"), offline_uuid("Notch"));
    }
    #[test]
    fn passwords_node_compatible() {
        let stored = hash("пароль").unwrap();
        assert!(verify("пароль", &stored));
        assert!(!verify("wrong", &stored));
        assert!(verify("test", &hex::encode(Sha256::digest(b"test"))));
        assert!(verify("пароль","scrypt:00112233445566778899aabbccddeeff:9c28bd69477e017b0bb929481ee9661144c3c84f9110b10a352714382b35ed9ff09b92e7ac63d58bc40282d8ee973477c3420f2462c8a440cb5f5191f6bd48c8"));
    }
    #[test]
    fn names_and_microsoft_priority() {
        assert_eq!(
            resolve_name(
                &json!({}),
                &json!({"profileName":"My Name"}),
                &json!({}),
                ""
            ),
            "MyName"
        );
        assert_eq!(
            resolve_name(
                &json!({"provider":"microsoft","name":"Official"}),
                &json!({"profileName":"Other"}),
                &json!({}),
                "Override"
            ),
            "Official"
        );
    }
    #[test]
    fn public_has_no_secrets() {
        let out = public(
            &json!({"email":"test","loggedIn":true,"password":"secret","access_token":"secret"}),
        );
        assert!(out.get("password").is_none());
        assert!(out.get("access_token").is_none());
    }
    #[test]
    fn registration_logout_login_and_empty_password() {
        let temp = tempfile::tempdir().unwrap();
        let state = AppState::at(temp.path().to_path_buf()).unwrap();
        assert!(dispatch(&state, "registerUser", &json!(["Player", ""])).is_err());
        let result = dispatch(
            &state,
            "registerUser",
            &json!(["Player@example.test", "password"]),
        )
        .unwrap();
        assert_eq!(result["ok"], true);
        assert!(result.get("password").is_none());
        dispatch(&state, "logoutUser", &json!([])).unwrap();
        assert_eq!(
            dispatch(&state, "getAuthState", &json!([])).unwrap()["loggedIn"],
            false
        );
        assert!(dispatch(&state, "loginUser", &json!(["Player@example.test", ""])).is_err());
        assert_eq!(
            dispatch(
                &state,
                "loginUser",
                &json!(["player@example.test", "password"])
            )
            .unwrap()["ok"],
            true
        );
        assert!(
            state.read_json("auth.json", &json!({})).unwrap()["password"]
                .as_str()
                .unwrap()
                .starts_with("scrypt:")
        );
    }
    #[test]
    fn expired_microsoft_never_falls_back_offline() {
        assert!(authorization(
            &json!({"provider":"microsoft","loggedIn":false,"name":"Official"}),
            &json!({}),
            &json!({}),
            "Local"
        )
        .is_err());
        let auth = authorization(
            &json!({"provider":"local","meta":{"type":"msa"},"access_token":"stale"}),
            &json!({"profileName":"Local"}),
            &json!({}),
            "",
        )
        .unwrap();
        assert_eq!(auth["access_token"], "0");
        assert_eq!(auth["name"], "Local");
    }
}
