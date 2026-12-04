<p align="center">
  <img width="256" height="256" alt="KuroLauncher" src="https://raw.githubusercontent.com/zxckurayami/KuroLauncher/main/logo/KuroLauncher.png" />
</p>

# KuroLauncher

**Current version: 0.5.1** · [Русский](README.md)

KuroLauncher is a Minecraft launcher for Windows with game profiles, a Modrinth browser, creator modpacks, skins, and a custom installer. It supports Russian and English, light and dark themes, color accents, and two font styles.

## What's new in 0.5.1

- An iOS-style logo with a visible soft red gradient, a fine outline, and the familiar cube / K mark.
- One editable vector source and a 2048 × 2048 PNG master for GitHub, the app, and the installer, with a multi-resolution Windows ICO.
- One notification per crash, smooth transitions, and an opaque themed panel. Clearing history also removes logs and crash reports.
- Skin removal also removes CustomSkinLoader; a removed mod is no longer silently reinstalled.
- Correct local Minecraft usernames and offline UUIDs, plus fixes for signing out and signing back in.
- Aligned search, settings, and profile forms, with quick access to each profile's folder.
- Updated news, installer, release notes, and English documentation.

Full details: [0.5.1 release notes](docs/releases/0.5.1.md). [Version history](CHANGELOG.md).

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

## Java and memory

KuroLauncher selects a Java runtime using game metadata and modloader requirements. Downloaded Eclipse Temurin packages are checked using SHA-256 and the actual Java version before use.

An explicit profile RAM value takes priority over the launcher setting. Manual values are passed to Minecraft without hidden reductions; automatic memory allocation keeps a safety reserve.

## Skins

The **Skins** tab supports local PNG uploads, classic/slim models, a resizable 3D preview, and zooming. In-game skins require a compatible modloader and CustomSkinLoader; Vanilla profiles only show the preview. Removing a skin also removes its integration mod. Explicitly saving a skin enables the integration again.

## Development

Requires Node.js 22.12+, npm, and JDK 17+ (`java` and `javac` in PATH).

```sh
npm ci
npm run dev
```

`npm run dev` starts Vite and Electron together. To build the renderer and the Offline LAN module:

```sh
npm run build
```

To create the custom Windows installer, use Windows with .NET Framework 4.x:

```sh
npm run package
```

The result is `release/KuroLauncher-Setup-0.5.1-x64.exe`. The legacy NSIS build remains available as `npm run package:nsis`.

Branding is regenerated automatically during builds, or separately with `npm run build:branding`. See [logo sources and export sizes](logo/README.md).

Run the focused checks with `npm run test:runtime`, `npm run test:ui-state`, `npm run test:auth`, `npm run test:skins`, and `npm run test:lan`.

## Technology

Electron, React, TypeScript, Vite, minecraft-launcher-core, Modrinth API, CurseForge Web API, and CustomSkinLoader.

Minecraft files are downloaded from official Mojang servers. Mod compatibility still depends on the chosen Minecraft, loader, and Java versions.

## Feedback

[Report an issue](https://github.com/zxckurayami/KuroLauncher/issues) with the launcher version, Minecraft version, modloader, and the relevant log. Remove personal information before posting logs publicly.
