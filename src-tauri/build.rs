fn main() {
    // WebView2/COM and async command construction share the Windows UI thread.
    // Reserve (not commit) headroom instead of the MSVC 1 MiB executable default.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        println!("cargo:rustc-link-arg-bin=KuroLauncher=/STACK:8388608");
    }
    tauri_build::build()
}
