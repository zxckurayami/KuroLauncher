use crate::util::{self, err, text};
use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    path::Path,
};
use sysinfo::{Disks, System};

fn scan(root: &Path, extension: &str) -> Vec<String> {
    let mut names: Vec<_> = fs::read_dir(root)
        .ok()
        .into_iter()
        .flatten()
        .filter_map(Result::ok)
        .filter(|e| e.file_type().is_ok_and(|t| t.is_file()))
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .filter(|name| {
            let name = name.to_lowercase();
            name.ends_with(extension) || name.ends_with(&format!("{extension}.disabled"))
        })
        .collect();
    names.sort();
    names
}

#[cfg(windows)]
fn native_hardware() -> (Vec<Value>, bool) {
    #[repr(C)]
    struct Display {
        cb: u32,
        name: [u16; 32],
        description: [u16; 128],
        flags: u32,
        id: [u16; 128],
        key: [u16; 128],
    }
    #[repr(C)]
    struct Power {
        ac: u8,
        battery: u8,
        percent: u8,
        flags: u8,
        remaining: u32,
        full: u32,
    }
    #[link(name = "user32")]
    extern "system" {
        fn EnumDisplayDevicesW(
            device: *const u16,
            index: u32,
            display: *mut Display,
            flags: u32,
        ) -> i32;
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn GetSystemPowerStatus(status: *mut Power) -> i32;
    }
    let mut gpu = vec![];
    let mut seen = BTreeSet::new();
    for index in 0..64 {
        let mut display: Display = unsafe { std::mem::zeroed() };
        display.cb = std::mem::size_of::<Display>() as u32;
        if unsafe { EnumDisplayDevicesW(std::ptr::null(), index, &mut display, 0) } == 0 {
            break;
        }
        if display.flags & 1 == 0 {
            continue;
        }
        let end = display
            .description
            .iter()
            .position(|v| *v == 0)
            .unwrap_or(128);
        let name = String::from_utf16_lossy(&display.description[..end])
            .trim()
            .to_owned();
        if !name.is_empty() && seen.insert(name.clone()) {
            gpu.push(json!({"name":name,"vramGB":0}));
        }
    }
    let mut power: Power = unsafe { std::mem::zeroed() };
    let laptop = unsafe { GetSystemPowerStatus(&mut power) } != 0
        && power.battery != 128
        && power.battery != 255;
    (gpu, laptop)
}
#[cfg(not(windows))]
fn native_hardware() -> (Vec<Value>, bool) {
    (vec![], false)
}

fn policy(
    total: f64,
    laptop: bool,
    pack: bool,
    modded: bool,
    mods: usize,
    shaders: usize,
) -> Value {
    let mut ram = if modded { 5u64 } else { 4 };
    if pack || mods > 35 {
        ram = 6;
    }
    if mods > 80 || shaders > 0 {
        ram = 8;
    }
    if mods > 150 {
        ram = 10;
    }
    let cap = if total <= 8.0 {
        3
    } else if total <= 12.0 {
        4
    } else if total <= 16.0 {
        6
    } else if total <= 24.0 {
        8
    } else {
        u64::MAX
    };
    ram = ram.min(cap).min((total - 3.0).max(2.0) as u64).max(2);
    let heavy = pack || mods > 55 || shaders > 0;
    let render: u64 = if laptop {
        8
    } else if heavy {
        if total >= 24.0 {
            12
        } else {
            10
        }
    } else if total >= 16.0 {
        12
    } else {
        10
    };
    let mut jvm = vec![
        "-XX:+UseG1GC",
        "-XX:+ParallelRefProcEnabled",
        "-XX:+UnlockExperimentalVMOptions",
        "-XX:MaxGCPauseMillis=80",
        "-XX:+DisableExplicitGC",
        "-XX:+UseStringDeduplication",
        "-XX:+PerfDisableSharedMem",
        "-Dkuroboost.enabled=true",
        "-Dkuroboost.preset=ai-optimized",
    ];
    if total >= 16.0 {
        jvm.extend(["-XX:G1NewSizePercent=20", "-XX:G1ReservePercent=20"]);
    }
    json!({"enabled":true,"preset":"AI Optimized","recommendedRam":format!("{ram}G"),"gameOptions":{"renderDistance":render.to_string(),"simulationDistance":render.saturating_sub(2).clamp(5,10).to_string(),"maxFps":if laptop {"75"} else {"144"},"particles":if heavy {"1"} else {"0"},"mipmapLevels":if total<=8.0 {"2"} else {"4"}},"jvmArgs":jvm})
}
pub fn prepare(game: &Path, profile: &Value, total: f64, available: f64) -> Value {
    let mods = scan(&game.join("mods"), ".jar");
    let shaders = scan(&game.join("shaderpacks"), ".zip");
    let resources = scan(&game.join("resourcepacks"), ".zip");
    let (gpu, laptop) = native_hardware();
    let mut system = System::new();
    system.refresh_cpu_all();
    let disks = Disks::new_with_refreshed_list()
        .iter()
        .map(
            |disk| json!({"name":disk.name().to_string_lossy(),"type":format!("{:?}",disk.kind())}),
        )
        .collect::<Vec<_>>();
    let mut plan = policy(
        total,
        laptop,
        !text(profile, "modpackPath").is_empty(),
        text(profile, "loader") != "vanilla",
        mods.len(),
        shaders.len(),
    );
    plan["hardware"] = json!({"cpu":{"model":system.cpus().first().map(|c| c.brand()).unwrap_or(std::env::consts::ARCH),"cores":system.cpus().len().max(1)},"ram":{"total":total,"free":available},"gpu":gpu,"disks":disks,"laptop":laptop,"platform":std::env::consts::OS});
    plan["gameState"] =
        json!({"mods":mods.len(),"shaderpacks":shaders.len(),"resourcepacks":resources.len()});
    let active: Vec<_> = mods
        .iter()
        .map(|v| v.to_lowercase())
        .filter(|v| !v.ends_with(".disabled"))
        .collect();
    let has = |value: &str| active.iter().any(|v| v.contains(value));
    let mut warnings = vec![];
    if has("sodium") && has("optifine") {
        warnings.push(
            "Sodium и OptiFine обычно конфликтуют: оставьте один рендер-пайплайн.".to_owned(),
        );
    }
    if has("sodium") && has("embeddium") {
        warnings.push(
            "Sodium и Embeddium выполняют одну роль; дубликат может ломать запуск.".to_owned(),
        );
    }
    if has("iris") && has("oculus") {
        warnings.push(
            "Iris и Oculus относятся к разным loader-экосистемам; проверьте совместимость."
                .to_owned(),
        );
    }
    if has("betterfoliage") || has("better-foliage") {
        warnings.push(
            "BetterFoliage найден: на слабых GPU он часто даёт просадки frametime.".to_owned(),
        );
    }
    let version = regex::Regex::new(
        r"(?:^|[-_.+ ])(?:mc|forge|fabric|quilt|neoforge)?\d+(?:\.\d+){1,4}[\w.+-]*",
    )
    .unwrap();
    let separators = regex::Regex::new(r"[-_.+ ]+").unwrap();
    let mut groups = BTreeMap::<String, Vec<String>>::new();
    for name in active {
        let stem = name.trim_end_matches(".jar");
        let stripped = version.replace_all(stem, "");
        let key = separators.replace_all(&stripped, "").into_owned();
        if !key.is_empty() {
            groups.entry(key).or_default().push(name);
        }
    }
    for group in groups.values().filter(|v| v.len() > 1).take(3) {
        warnings.push(format!(
            "Найден возможный дубликат мода: {}",
            group.join(" / ")
        ));
    }
    plan["warnings"] = json!(warnings);
    plan
}
pub fn apply(game: &Path, plan: &Value) -> Result<(), String> {
    let path = game.join("options.txt");
    let original = match fs::read_to_string(&path) {
        Ok(text) => text,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => String::new(),
        Err(e) => return Err(err(e)),
    };
    let mut values: BTreeMap<String, String> = original
        .lines()
        .filter_map(|l| l.split_once(':').map(|(k, v)| (k.into(), v.into())))
        .collect();
    let options = plan["gameOptions"]
        .as_object()
        .ok_or("Invalid KuroBoost plan")?;
    for (k, v) in options {
        values.insert(
            k.clone(),
            v.as_str().ok_or("Invalid KuroBoost option")?.to_owned(),
        );
    }
    fs::write(
        &path,
        values
            .iter()
            .map(|(k, v)| format!("{k}:{v}\n"))
            .collect::<String>(),
    )
    .map_err(err)?;
    let mut record = plan.clone();
    record["createdAt"] = json!(util::now_iso());
    util::write_json(&game.join(".kuroboost/last-plan.json"), &record)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn laptop_and_heavy_pack_policies() {
        let laptop = policy(8.0, true, false, false, 0, 0);
        assert_eq!(laptop["recommendedRam"], "3G");
        assert_eq!(laptop["gameOptions"]["maxFps"], "75");
        assert_eq!(laptop["gameOptions"]["renderDistance"], "8");
        let heavy = policy(32.0, false, true, true, 180, 1);
        assert_eq!(heavy["recommendedRam"], "10G");
        assert_eq!(heavy["gameOptions"]["renderDistance"], "12");
        assert_eq!(
            policy(12.0, false, true, true, 180, 1)["recommendedRam"],
            "4G"
        );
    }
    #[test]
    fn preserves_user_options_and_plan() {
        let temp = tempfile::tempdir().unwrap();
        fs::write(
            temp.path().join("options.txt"),
            "fov:90\nrenderDistance:2\n",
        )
        .unwrap();
        apply(temp.path(), &policy(16.0, false, false, false, 0, 0)).unwrap();
        let options = fs::read_to_string(temp.path().join("options.txt")).unwrap();
        assert!(options.contains("fov:90"));
        assert!(options.contains("renderDistance:12"));
        assert!(temp.path().join(".kuroboost/last-plan.json").is_file());
    }
}
