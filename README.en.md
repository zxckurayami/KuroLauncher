<img width="256" height="256" alt="KuroLauncher" src="logo/KuroLauncher.png" />

# KuroLauncher

**Current version: 0.6.0**

[Русский](README.md)

Author and developer: [zxckurayami](https://github.com/zxckurayami).

KuroLauncher is a Minecraft launcher for Windows with game profiles, a Modrinth browser, creator modpacks, skins, and a custom installer. It supports Russian and English, light and dark themes, color accents, and two font styles.

Version 0.6.0 moves the backend to Rust and Tauri 2, retaining the familiar React + TypeScript interface. Electron and Node.js are no longer required to run the application.

## What's new in 0.6.0

- Native downloads, file operations, and Minecraft launches without Electron or Node.js in the application.
- Profiles, local accounts, Java, modloaders, Modrinth, CurseForge, skins, logs, and KuroBoost move to Rust.
- Settings and installed add-ons are aligned, retaining the RU/EN interface, themes, accents, and branding.
- Slower, consistent page, appearance, menu, and notification transitions. Rapid changes retain typed form values, and reduced-motion preferences are respected.
- The original `%APPDATA%/KuroLauncher/kuro` data folder is reused. Updates retain existing settings.
- Automatic GitHub release checks, a settings check button, and update notifications. Installation is user-initiated and verifies SHA-256.
- The launcher window hides after Minecraft's process starts successfully and returns when the game exits or crashes. Failed starts leave it visible.
- Refined installer with consistent step navigation, aligned controls, fixed footer actions, and Russian/English localization.
- Exactly three home news cards: Rust/Tauri, GitHub updates, and the new installer.

Full changes and tested compatibility limits: [0.6.0 release notes](docs/releases/0.6.0.md). [Version history](CHANGELOG.md).

## Features

- Install and manage Minecraft versions and available Forge, Fabric, Quilt, and NeoForge builds.
- Create profiles with their own RAM, Java, modloader, and fullscreen settings.
- Browse and install mods, resource packs, shaders, and modpacks through Modrinth.
- Open project pages with versions, descriptions, images, and download statistics.
- Install creator projects, including NeverCraft, and supported CurseForge modpacks.
- Manage installed add-ons by category: search, enable, disable, or remove files from Modpack Center.
- Automatically select and install a compatible Java runtime when needed.
- Upload and preview classic/slim PNG skins; apply them through CustomSkinLoader in supported modded profiles.
- Use local accounts with consistent Minecraft nicknames and offline UUIDs.
- Review crash notifications, open the latest launch log, and clear log files.
- Choose a language, font, theme, accent, and local launcher name, status, or avatar.
- Check GitHub updates automatically or manually and install them from a notification.
- Hide the launcher during gameplay and restore its window when Minecraft exits.
- Install and uninstall through the custom KuroLauncher setup interface.

Modloader and add-on availability depends on the selected Minecraft version. Local registration does not create an official Microsoft/Mojang session. [Offline LAN Compatibility](docs/offline-lan.md) documents the supported host setup and its limits; obtaining or refreshing Microsoft sessions is not implemented by that module.

## Download

[Download for Windows x64](https://github.com/zxckurayami/KuroLauncher/releases/latest)

Run the installer, choose an installation folder, and create a Minecraft profile or install a ready-made modpack. The installer can create desktop and Start menu shortcuts.

## Getting started

1. Install Minecraft from **Versions**.
2. Open **Profiles** and create a launch profile.
3. Select a modloader and build if required.
4. Set Java, RAM, and display mode.
5. Install add-ons from **Mods**, or choose a pack from **Creator projects**.
6. Launch the profile.

Installed modpacks use their own game directory. **Open profile folder** opens the same directory used at launch.

Once the game process starts successfully, the launcher hides its window while continuing to monitor Minecraft and collect logs. Normal exits and crashes restore the window automatically; failures before process creation leave the interface visible.

## Java and memory

KuroLauncher selects a Java runtime using game metadata and modloader requirements. Downloaded Eclipse Temurin packages are checked using SHA-256 and the actual Java version before use.

An explicit profile RAM value takes priority over the launcher setting. Manual values are passed to Minecraft without hidden reductions; automatic memory allocation keeps a safety reserve.

## Skins

The **Skins** tab supports local PNG uploads, classic/slim models, a resizable 3D preview, and zooming. In-game skins require a compatible modloader and CustomSkinLoader; Vanilla profiles only show the preview. Removing a skin also removes its integration mod. Explicitly saving a skin enables the integration again.

## Development

Requires Node.js 22.12+, npm, stable Rust (MSVC), Visual Studio C++ Build Tools, Windows SDK, and WebView2. JDK 17+ is only required to rebuild the bundled Offline LAN agent explicitly.

```sh
npm ci
npm run dev
```

`npm run dev` starts Vite and Tauri together. Build the frontend, native application, and run Rust checks with:

```sh
npm run build
npm run build:native
npm run test:native
```

To create the custom Windows installer, use Windows with .NET Framework 4.x:

```sh
npm run package
```

The result is `release/KuroLauncher-Setup-0.6.0-x64.exe`. If WebView2 is absent, setup runs Microsoft's signed bootstrapper (internet required). Electron and Node.js are not shipped.

Release files and current download sizes are listed in the [0.6.0 release](https://github.com/zxckurayami/KuroLauncher/releases/tag/v0.6.0). Installer size alone is not a measurement of runtime speed or RAM usage.

Run `npm run test:desktop` to check the built application, `npm run test:ui-polish` for layout checks, and `npm run test:motion` for transitions and notifications in WebView2. Use `npm run audit:native` to audit active Rust dependencies. The optional `npm run test:native-minecraft` launches a real game using an existing local cache and an isolated temporary profile.

Use `npm run test:lifecycle` to check native window hiding and restoration around JVM startup and exit with isolated user data.

Branding is regenerated automatically during builds, or separately with `npm run build:branding`. See [logo sources and export sizes](logo/README.md).

Focused tests for transition cancellation, overlapping changes, and reduced motion are available with `npm run test:motion-unit`.

## Technology

Rust, Tauri 2, WebView2, React, TypeScript, Vite, a native Minecraft runtime, Modrinth API, CurseForge Web API, and CustomSkinLoader.

Minecraft files are downloaded from official Mojang servers. Mod compatibility still depends on the chosen Minecraft, loader, and Java versions.

## Feedback

[Report an issue](https://github.com/zxckurayami/KuroLauncher/issues) with the launcher version, Minecraft version, modloader, and the relevant log. Remove personal information before posting logs publicly.
