import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useLauncherActivity } from './useLauncherActivity';
const logoIcon = new URL('../logo/KuroLauncher.png', import.meta.url).href;
const heroReleaseArtwork = new URL('./assets/hero-release.png', import.meta.url).href;
const heroWorkshopArtwork = new URL('./assets/hero-workshop.png', import.meta.url).href;
const heroProfilesArtwork = new URL('./assets/hero-profiles.png', import.meta.url).href;
const heroBoostArtwork = new URL('./assets/hero-boost.png', import.meta.url).href;
const nevercraftAuthorHeroArtwork = new URL('./assets/nevercraft-author-hero.png', import.meta.url).href;
const nevercraftAuthorCardArtwork = new URL('./assets/nevercraft-author-card.png', import.meta.url).href;
const newsUpdateArtwork = new URL('./assets/news-update.png', import.meta.url).href;
const newsReleaseArtwork = new URL('./assets/news-release.png', import.meta.url).href;
const newsBoostArtwork = new URL('./assets/news-boost.png', import.meta.url).href;
const APP_VERSION = '0.5.1';
const tabs = [
    { id: 'Dashboard', label: 'Главная', icon: 'home' },
    { id: 'Versions', label: 'Версии', icon: 'versions' },
    { id: 'Profiles', label: 'Профили', icon: 'profiles' },
    { id: 'Mods', label: 'Моды', icon: 'mods' },
    { id: 'Author', label: 'Авторские проекты', icon: 'spark' },
    { id: 'Skins', label: 'Скины', icon: 'skins' },
    { id: 'Settings', label: 'Настройки', icon: 'settings' }
];
const defaultSteveSkinUrl = new URL('../skins/default-skin.png', import.meta.url).href;
const socialLinks = [
    { id: 'discord', title: 'Discord', url: 'https://discord.gg/4WmemBZzut', icon: 'discord' },
    { id: 'telegram', title: 'Telegram', url: 'https://t.me/+kYL4EsOD7c1jYjUy', icon: 'telegram' },
    { id: 'telegram-updates', title: 'Telegram: обновления', url: 'https://t.me/+8zlPNjNz6QNjMTdi', icon: 'download' }
];
const nevercraftVersions = [
    {
        fileId: 6957768,
        fileName: 'NeverCraft 1.0-NeverCraft 1.0.4.zip',
        version: 'NeverCraft v1.0.4',
        releaseType: 'release',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 144496750,
        downloads: 399,
        updatedAt: '2025-09-03T01:57:12.943Z'
    },
    {
        fileId: 6582284,
        fileName: 'NeverCraft 1.0-NeverCraft 1.0.3.zip',
        version: 'NeverCraft v1.0.3',
        releaseType: 'release',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 255650379,
        downloads: 726,
        updatedAt: '2025-05-27T01:41:10.69Z'
    },
    {
        fileId: 6189646,
        fileName: 'NeverCraft 1.0-1.0.2.zip',
        version: 'NeverCraft v1.0.2',
        releaseType: 'release',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 260409149,
        downloads: 641,
        updatedAt: '2025-02-13T16:31:38.603Z'
    },
    {
        fileId: 5655781,
        fileName: 'NeverCraft 1.0-v1.0.1.zip',
        version: 'NeverCraft v1.0.1',
        releaseType: 'release',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 224085300,
        downloads: 2300,
        updatedAt: '2024-08-23T12:32:33.31Z'
    },
    {
        fileId: 5648388,
        fileName: 'NeverCraft 1.0-v1.0.zip',
        version: 'NeverCraft v1.0',
        releaseType: 'release',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 216650196,
        downloads: 151,
        updatedAt: '2024-08-20T22:17:37.597Z'
    },
    {
        fileId: 5216135,
        fileName: 'NeverCraft [FORGE]-v0.5 Beta.zip',
        version: 'NeverCraft v0.5 Beta',
        releaseType: 'beta',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 82103445,
        downloads: 116,
        updatedAt: '2024-03-27T18:49:56.04Z'
    },
    {
        fileId: 4987524,
        fileName: 'NeverCraft [FORGE]-v0.4 Beta.zip',
        version: 'NeverCraft v0.4 Beta',
        releaseType: 'beta',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 132440130,
        downloads: 53,
        updatedAt: '2023-12-27T18:07:19.063Z'
    },
    {
        fileId: 4954348,
        fileName: 'NeverCraft [FORGE]-v0.3.1 Beta.zip',
        version: 'NeverCraft v0.3.1 Beta',
        releaseType: 'beta',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 73542616,
        downloads: 51,
        updatedAt: '2023-12-13T11:53:51.863Z'
    },
    {
        fileId: 4928595,
        fileName: 'NeverCraft [FORGE]-v0.3 beta.zip',
        version: 'NeverCraft v0.3 Beta',
        releaseType: 'beta',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 67446130,
        downloads: 64,
        updatedAt: '2023-12-05T09:18:45.037Z'
    },
    {
        fileId: 4771178,
        fileName: 'NeverCraft-v0.2 beta.zip',
        version: 'NeverCraft v0.2 Beta',
        releaseType: 'beta',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 88852906,
        downloads: 200,
        updatedAt: '2023-09-27T12:29:05.447Z'
    },
    {
        fileId: 4750549,
        fileName: 'NeverCraft-v0.1 beta.zip',
        version: 'NeverCraft v0.1 Beta',
        releaseType: 'beta',
        gameVersion: '1.20.1',
        loaderLabel: 'Forge',
        fileSize: 139693469,
        downloads: 201,
        updatedAt: '2023-09-13T12:36:46.7Z'
    }
];
const authorModpacks = [
    {
        id: 'nevercraft-forge',
        title: 'NeverCraft',
        subtitle: 'Личный проект zxckurayami',
        description: 'Сборка на 1.20.1 с исследованием, магией, данжами, технологиями, квестами и готовыми настройками для долгого прохождения.',
        credit: 'Автор: zxckurayami',
        projectType: 'Личный релиз',
        projectId: 912760,
        gameVersion: '1.20.1',
        loader: 'forge',
        loaderLabel: 'Forge',
        versions: nevercraftVersions,
        url: 'https://www.curseforge.com/minecraft/modpacks/nevercraft-forge',
        heroImage: nevercraftAuthorHeroArtwork,
        image: nevercraftAuthorCardArtwork,
        tags: ['Exploration', 'Hardcore', 'Multiplayer', 'Vanilla+', 'Extra Large']
    }
];
function Icon({ name, className = '' }) {
    const common = {
        width: 20,
        height: 20,
        viewBox: '0 0 24 24',
        fill: 'none',
        xmlns: 'http://www.w3.org/2000/svg',
        'aria-hidden': true,
        className
    };
    switch (name) {
        case 'home':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M3 11.4 12 4l9 7.4V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-8.6Z", stroke: "currentColor", strokeWidth: "1.7", strokeLinejoin: "round" }) }));
        case 'versions':
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M12 3 4 7l8 4 8-4-8-4Z", stroke: "currentColor", strokeWidth: "1.7", strokeLinejoin: "round" }), _jsx("path", { d: "M4 12l8 4 8-4M4 17l8 4 8-4", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round" })] }));
        case 'profiles':
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M16 20c0-2.2-1.8-4-4-4H8c-2.2 0-4 1.8-4 4", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round" }), _jsx("path", { d: "M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 19c0-1.9-1.1-3.5-2.8-4.2M16.4 4.4a3.5 3.5 0 0 1 0 6.2", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round" })] }));
        case 'settings':
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M9.7 4.1a2.35 2.35 0 0 1 4.6 0 2.35 2.35 0 0 0 3.3 1.9 2.35 2.35 0 0 1 2.3 4 2.35 2.35 0 0 0 0 3.9 2.35 2.35 0 0 1-2.3 4 2.35 2.35 0 0 0-3.3 1.9 2.35 2.35 0 0 1-4.6 0 2.35 2.35 0 0 0-3.3-1.9 2.35 2.35 0 0 1-2.3-4 2.35 2.35 0 0 0 0-3.9 2.35 2.35 0 0 1 2.3-4 2.35 2.35 0 0 0 3.3-1.9Z", stroke: "currentColor", strokeWidth: "1.65", strokeLinecap: "round", strokeLinejoin: "round" }), _jsx("circle", { cx: "12", cy: "12", r: "3", stroke: "currentColor", strokeWidth: "1.65" })] }));
        case 'mods':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M8.5 3.5 6 6l2 2-2 2-2-2-2.5 2.5L5 14l-2 2 5 5 2-2 3.5 3.5L16 20l-2-2 2-2 2 2 2.5-2.5L17 12l2-2-5-5-2 2-3.5-3.5Z", stroke: "currentColor", strokeWidth: "1.6", strokeLinejoin: "round" }) }));
        case 'skins':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M8 5 5 7l2 4 2-1v9h6v-9l2 1 2-4-3-2-2 2h-4L8 5Z", stroke: "currentColor", strokeWidth: "1.7", strokeLinejoin: "round" }) }));
        case 'play':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M8 5.5v13l10-6.5-10-6.5Z", stroke: "currentColor", strokeWidth: "1.8", strokeLinejoin: "round" }) }));
        case 'download':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M12 4v10m0 0 4-4m-4 4-4-4M5 19h14", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }) }));
        case 'discord':
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M7.4 7.7c3-1.3 6.2-1.3 9.2 0l.6.3 1.5 6.1c.1.5-.1 1-.5 1.3-1 .8-2.2 1.4-3.5 1.8l-.9-1.3c-1.2.2-2.4.2-3.6 0l-.9 1.3c-1.3-.4-2.5-1-3.5-1.8-.4-.3-.6-.8-.5-1.3L6.8 8l.6-.3Z", stroke: "currentColor", strokeWidth: "1.55", strokeLinejoin: "round" }), _jsx("path", { d: "M9.1 12.7c.55 0 1-.5 1-1.1s-.45-1.1-1-1.1-1 .5-1 1.1.45 1.1 1 1.1ZM14.9 12.7c.55 0 1-.5 1-1.1s-.45-1.1-1-1.1-1 .5-1 1.1.45 1.1 1 1.1Z", fill: "currentColor" }), _jsx("path", { d: "M9.4 8.2 8.8 6.7M14.6 8.2l.6-1.5", stroke: "currentColor", strokeWidth: "1.55", strokeLinecap: "round" })] }));
        case 'telegram':
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M20.4 4.7 4 11.1c-.9.35-.85 1.65.08 1.92l4.22 1.22 1.6 4.78c.32.94 1.55 1.1 2.1.27l2.28-3.42 4.15 3.03c.75.55 1.83.14 2.01-.77l2.08-12.02c.17-.98-.92-1.75-1.84-1.4Z", stroke: "currentColor", strokeWidth: "1.55", strokeLinejoin: "round" }), _jsx("path", { d: "m8.4 14.2 11.5-8.5-8.9 11.2", stroke: "currentColor", strokeWidth: "1.55", strokeLinecap: "round", strokeLinejoin: "round" })] }));
        case 'spark':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M13 3 9.8 10.2 3 13l6.8 2.8L13 23l3.2-7.2L23 13l-6.8-2.8L13 3Z", stroke: "currentColor", strokeWidth: "1.6", strokeLinejoin: "round" }) }));
        case 'folder':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M3 7.5A1.5 1.5 0 0 1 4.5 6h5l2 2h8A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5v-10Z", stroke: "currentColor", strokeWidth: "1.7", strokeLinejoin: "round" }) }));
        case 'shirt':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M8 5 5 7l2 4 2-1v9h6v-9l2 1 2-4-3-2-2 2h-4L8 5Z", stroke: "currentColor", strokeWidth: "1.7", strokeLinejoin: "round" }) }));
        case 'search':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14ZM16.5 16.5 21 21", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round" }) }));
        case 'alert':
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M10.3 4.9 3.1 17.4A2 2 0 0 0 4.8 20h14.4a2 2 0 0 0 1.7-2.6L13.7 4.9a2 2 0 0 0-3.4 0Z", stroke: "currentColor", strokeWidth: "1.7", strokeLinejoin: "round" }), _jsx("path", { d: "M12 9v4.5M12 16.5v.1", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round" })] }));
        case 'bell':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round" }) }));
        case 'trash':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round" }) }));
        case 'user':
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M20 20c0-3.3-2.7-6-6-6h-4c-3.3 0-6 2.7-6 6", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round" }), _jsx("path", { d: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", stroke: "currentColor", strokeWidth: "1.7" })] }));
        case 'friends':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "M8 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2.5 20c.6-2.9 2.8-5 5.5-5 1.4 0 2.6.5 3.6 1.4M17 11a3 3 0 1 0 0-6M14.8 14.5c2.5.2 4.6 2.1 5.2 4.7", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round" }) }));
        case 'shield':
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M12 3 5 6v5.2c0 4.4 2.8 8.4 7 9.8 4.2-1.4 7-5.4 7-9.8V6l-7-3Z", stroke: "currentColor", strokeWidth: "1.7", strokeLinejoin: "round" }), _jsx("path", { d: "m8.8 12 2.1 2.1 4.4-4.6", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round" })] }));
        case 'refresh':
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M20 7v5h-5M4 17v-5h5", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }), _jsx("path", { d: "M18.4 9A7 7 0 0 0 6 7.8M5.6 15A7 7 0 0 0 18 16.2", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round" })] }));
        case 'chevron':
            return (_jsx("svg", { ...common, children: _jsx("path", { d: "m9 5 7 7-7 7", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }) }));
        case 'globe':
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", stroke: "currentColor", strokeWidth: "1.7" }), _jsx("path", { d: "M3.6 9h16.8M3.6 15h16.8M12 3c2.1 2.5 3.1 5.5 3.1 9s-1 6.5-3.1 9c-2.1-2.5-3.1-5.5-3.1-9S9.9 5.5 12 3Z", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round" })] }));
        default:
            return null;
    }
}
function createProfileDraft(settings, initialProfile) {
    return {
        name: initialProfile?.name || '',
        versionId: initialProfile?.versionId || '',
        ram: initialProfile?.ram || 'global',
        javaPath: initialProfile?.javaPath || settings.javaPath,
        loader: (initialProfile?.loader || 'vanilla'),
        loaderVersion: initialProfile?.loaderVersion || '',
        fullscreenMode: (initialProfile?.fullscreenMode || 'global')
    };
}
function formatProfileFullscreen(mode) {
    if (mode === 'on')
        return 'Фуллскрин';
    if (mode === 'off')
        return 'Окно';
    return 'Экран: по лаунчеру';
}
function formatRamLabel(value) {
    if (!value || value === 'global')
        return 'по лаунчеру';
    if (value === 'auto')
        return 'авто';
    return value;
}
function formatProfileRam(profile, settings) {
    if (!profile.ram || profile.ram === 'global') {
        return `RAM: по лаунчеру (${formatRamLabel(settings.ram)})`;
    }
    return `RAM: ${formatRamLabel(profile.ram)}`;
}
const addonCategoryLabels = {
    mods: 'Моды',
    resourcepacks: 'Ресурспаки',
    shaderpacks: 'Шейдеры'
};
function isNeoForgeMinecraftVersionPotentiallySupported(versionId) {
    const match = String(versionId || '').match(/^(\d+)\.(\d+)(?:\.(\d+))?$/);
    if (!match)
        return false;
    const major = Number(match[1]);
    const minor = Number(match[2]);
    const patch = Number(match[3] || 0);
    if (major >= 26)
        return true;
    return major === 1 && (minor > 20 || (minor === 20 && patch >= 1));
}
const addonCategoryEmptyMessages = {
    mods: 'В этой сборке пока нет модов.',
    resourcepacks: 'В этой сборке пока нет ресурспаков.',
    shaderpacks: 'В этой сборке пока нет шейдеров.'
};
function getAddonCategoryIcon(type) {
    if (type === 'resourcepacks')
        return 'folder';
    if (type === 'shaderpacks')
        return 'spark';
    return 'mods';
}
function createAddonBuckets() {
    return {
        mods: [],
        resourcepacks: [],
        shaderpacks: []
    };
}
function getDefaultAddonCategory(categories) {
    if (categories.mods.length > 0)
        return 'mods';
    if (categories.resourcepacks.length > 0)
        return 'resourcepacks';
    if (categories.shaderpacks.length > 0)
        return 'shaderpacks';
    return 'mods';
}
function getProfileModpackKey(profile) {
    if (!profile?.modpackPath)
        return profile?.id || '';
    const parts = profile.modpackPath.split(/[\\/]/).filter(Boolean);
    return parts[parts.length - 1] || profile.id;
}
function isAddonCategoryKey(value) {
    return value === 'mods' || value === 'resourcepacks' || value === 'shaderpacks';
}
function getAuthorProfileId(pack) {
    return `modpack-curseforge-${pack.projectId}`;
}
function getAuthorModpackKey(pack, version) {
    return `curseforge-${pack.projectId}-${version.fileId}`;
}
function getAuthorVersionShortLabel(version) {
    return version?.version.replace(/^NeverCraft\s*/i, '').trim() || '';
}
function formatLoaderName(loader, loaderVersion) {
    const labels = {
        vanilla: 'Vanilla',
        forge: 'Forge',
        fabric: 'Fabric',
        quilt: 'Quilt',
        neoforge: 'NeoForge'
    };
    const label = labels[loader || 'vanilla'] || loader || 'Vanilla';
    return loaderVersion ? `${label} ${loaderVersion}` : label;
}
function formatAddonType(type) {
    return isAddonCategoryKey(type) ? addonCategoryLabels[type] : type || 'Дополнение';
}
const modrinthProjectTypeLabels = {
    mod: { ru: 'Мод', en: 'Mod' },
    modpack: { ru: 'Модпак', en: 'Modpack' },
    resourcepack: { ru: 'Ресурспак', en: 'Resource pack' },
    shader: { ru: 'Шейдер', en: 'Shader' }
};
const modrinthVersionTypeLabels = {
    release: 'Релиз',
    beta: 'Бета',
    alpha: 'Альфа'
};
const modrinthLoaderCategorySlugs = new Set([
    'bukkit',
    'bungeecord',
    'datapack',
    'fabric',
    'folia',
    'forge',
    'liteloader',
    'minecraft',
    'modloader',
    'neoforge',
    'paper',
    'purpur',
    'quilt',
    'rift',
    'spigot',
    'sponge',
    'velocity',
    'waterfall'
]);
const modrinthCategoryLabels = {
    adventure: { ru: 'Приключения', en: 'Adventure' },
    audio: { ru: 'Аудио', en: 'Audio' },
    blocks: { ru: 'Блоки', en: 'Blocks' },
    challenging: { ru: 'Сложные', en: 'Challenging' },
    combat: { ru: 'Бой', en: 'Combat' },
    cursed: { ru: 'Cursed', en: 'Cursed' },
    decoration: { ru: 'Декор', en: 'Decoration' },
    economy: { ru: 'Экономика', en: 'Economy' },
    equipment: { ru: 'Снаряжение', en: 'Equipment' },
    fabric: { ru: 'Fabric', en: 'Fabric' },
    fantasy: { ru: 'Фэнтези', en: 'Fantasy' },
    forge: { ru: 'Forge', en: 'Forge' },
    food: { ru: 'Еда', en: 'Food' },
    fonts: { ru: 'Шрифты', en: 'Fonts' },
    'game-mechanics': { ru: 'Механики', en: 'Game mechanics' },
    gui: { ru: 'Интерфейс', en: 'GUI' },
    items: { ru: 'Предметы', en: 'Items' },
    'kitchen-sink': { ru: 'Kitchen Sink', en: 'Kitchen Sink' },
    library: { ru: 'Библиотеки', en: 'Library' },
    lightweight: { ru: 'Лёгкие', en: 'Lightweight' },
    magic: { ru: 'Магия', en: 'Magic' },
    management: { ru: 'Управление', en: 'Management' },
    minigame: { ru: 'Мини-игры', en: 'Minigame' },
    mobs: { ru: 'Мобы', en: 'Mobs' },
    models: { ru: 'Модели', en: 'Models' },
    multiplayer: { ru: 'Мультиплеер', en: 'Multiplayer' },
    neoforge: { ru: 'NeoForge', en: 'NeoForge' },
    optimization: { ru: 'Оптимизация', en: 'Optimization' },
    quilt: { ru: 'Quilt', en: 'Quilt' },
    quests: { ru: 'Квесты', en: 'Quests' },
    realistic: { ru: 'Реализм', en: 'Realistic' },
    storage: { ru: 'Хранилища', en: 'Storage' },
    technology: { ru: 'Технологии', en: 'Technology' },
    transportation: { ru: 'Транспорт', en: 'Transportation' },
    utility: { ru: 'Утилиты', en: 'Utility' },
    'vanilla-plus': { ru: 'Vanilla+', en: 'Vanilla+' },
    worldgen: { ru: 'Генерация мира', en: 'World generation' }
};
function formatModrinthProjectType(type, language = 'ru') {
    return modrinthProjectTypeLabels[type || '']?.[language] || type || (language === 'en' ? 'Project' : 'Проект');
}
function normalizeModrinthCategorySlug(category) {
    return String(category || '').trim().toLowerCase();
}
function getModrinthCategoryList(project) {
    const rawCategories = [
        project?.primary_category,
        project?.loader_type,
        ...(Array.isArray(project?.display_categories) ? project.display_categories : []),
        ...(Array.isArray(project?.categories) ? project.categories : [])
    ];
    const seen = new Set();
    return rawCategories
        .map(normalizeModrinthCategorySlug)
        .filter((category) => {
        if (!category || seen.has(category))
            return false;
        seen.add(category);
        return true;
    });
}
function getModrinthPrimaryCategory(project) {
    const categories = getModrinthCategoryList(project);
    return categories.find((category) => !modrinthLoaderCategorySlugs.has(category)) || categories[0] || '';
}
function humanizeModrinthCategory(category) {
    return category
        .split(/[-_\s]+/)
        .filter(Boolean)
        .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
        .join(' ');
}
function formatModrinthCategory(category, language = 'ru') {
    const normalized = normalizeModrinthCategorySlug(category);
    if (!normalized)
        return language === 'en' ? 'Uncategorized' : 'Без категории';
    return modrinthCategoryLabels[normalized]?.[language] || humanizeModrinthCategory(normalized);
}
function formatModrinthProjectCategory(project, language = 'ru') {
    return formatModrinthCategory(getModrinthPrimaryCategory(project), language);
}
function formatCompactNumber(value) {
    const number = typeof value === 'number' && Number.isFinite(value) ? value : 0;
    return new Intl.NumberFormat('ru-RU', { notation: 'compact', maximumFractionDigits: 1 }).format(number);
}
function formatModrinthDate(value, language = 'ru', month = 'short') {
    if (!value)
        return language === 'en' ? 'Date not specified' : 'Дата не указана';
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return language === 'en' ? 'Date not specified' : 'Дата не указана';
    return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'ru-RU', {
        day: 'numeric',
        month,
        year: 'numeric',
        ...(/^\d{4}-\d{2}-\d{2}$/.test(value) ? { timeZone: 'UTC' } : {})
    }).format(date);
}
function getModrinthProjectId(item) {
    return item?.slug || item?.project_id || item?.id || '';
}
function getModrinthProjectUrl(project) {
    const slug = project?.slug || project?.project_id || project?.id;
    return slug ? `https://modrinth.com/${project?.project_type || 'mod'}/${slug}` : 'https://modrinth.com';
}
function formatSideSupport(value) {
    if (value === 'required')
        return 'требуется';
    if (value === 'optional')
        return 'опционально';
    if (value === 'unsupported')
        return 'не поддерживается';
    return value || 'не указано';
}
function getVersionPrimaryFile(version) {
    const files = Array.isArray(version?.files) ? version.files : [];
    return files.find((file) => file?.primary) || files[0] || null;
}
function formatFileSize(bytes) {
    if (!bytes || !Number.isFinite(bytes))
        return '';
    const mb = bytes / 1024 / 1024;
    if (mb >= 1)
        return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
function summarizeVersionFile(version) {
    const file = getVersionPrimaryFile(version);
    if (!file)
        return 'Файл не указан';
    const size = formatFileSize(file.size);
    return [file.filename, size].filter(Boolean).join(' • ');
}
function normalizeMarkdownText(value) {
    return String(value || '')
        .replace(/\r\n/g, '\n')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/```[\s\S]*?```/g, '')
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/<img\b[^>]*>/gi, '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/p>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .split('\n')
        .map((line) => line.replace(/[*_~`>#]/g, '').trim())
        .filter((line) => line && !/^https?:\/\//i.test(line) && !/^(src|alt|width|height)=/i.test(line))
        .join('\n')
        .trim();
}
function getProjectBodySummary(project) {
    const body = normalizeMarkdownText(project?.body || project?.description || '');
    if (!body)
        return 'Описание отсутствует.';
    return body.length > 2400 ? `${body.slice(0, 2400).trim()}...` : body;
}
function getProjectGalleryImages(project) {
    const gallery = Array.isArray(project?.gallery) ? project.gallery : [];
    return gallery
        .map((image, index) => ({
        ...image,
        index,
        url: image?.url || image?.raw_url || image?.thumbnail_url || '',
        title: image?.title || `Изображение ${index + 1}`,
        description: normalizeMarkdownText(image?.description || '').slice(0, 220)
    }))
        .filter((image) => image.url)
        .sort((a, b) => {
        if (Boolean(a.featured) !== Boolean(b.featured))
            return a.featured ? -1 : 1;
        const aOrder = typeof a.ordering === 'number' ? a.ordering : a.index;
        const bOrder = typeof b.ordering === 'number' ? b.ordering : b.index;
        return aOrder - bOrder;
    });
}
function normalizeAccent(accent) {
    if (accent === 'pink' || accent === 'violet' || accent === 'white')
        return accent;
    return 'red';
}
function normalizeProfileText(value, maxLength) {
    return typeof value === 'string' ? value.slice(0, maxLength) : '';
}
function normalizeAvatarDataUrl(value) {
    return typeof value === 'string' && value.startsWith('data:image/') ? value : '';
}
const uiTranslations = {
    'Главная': 'Home',
    'Версии': 'Versions',
    'Профили': 'Profiles',
    'Моды': 'Mods',
    'Авторские проекты': 'Author Projects',
    'Скины': 'Skins',
    'Выберите профиль': 'Select a profile',
    'В игре: CustomSkinLoader + Forge/Fabric/Quilt/NeoForge. Vanilla — только предпросмотр.': 'In-game: CustomSkinLoader + Forge/Fabric/Quilt/NeoForge. Vanilla: preview only.',
    'Удалить скин': 'Delete skin',
    'Отмена': 'Cancel',
    'Удаление...': 'Deleting...',
    'Скин и мод удалены. Автоустановка CustomSkinLoader отключена.': 'Skin and mod removed. CustomSkinLoader auto-installation is disabled.',
    'Закройте Minecraft перед удалением скина.': 'Close Minecraft before deleting the skin.',
    'Не удалось удалить скин. Закройте Minecraft и попробуйте снова.': 'Could not delete the skin. Close Minecraft and try again.',
    'Удалить скин и CustomSkinLoader из папки этого профиля? Мод больше не будет устанавливаться автоматически.': 'Delete the skin and CustomSkinLoader from this profile folder? The mod will no longer be installed automatically.',
    'Другие профили с этой же папкой игры тоже останутся без мода.': 'Other profiles using the same game folder will also lose the mod.',
    'Настройки': 'Settings',
    'Telegram: обновления': 'Telegram: updates',
    'Личный проект zxckurayami': 'Personal project by zxckurayami',
    'Автор: zxckurayami': 'Author: zxckurayami',
    'Личный релиз': 'Personal release',
    'Сборка на 1.20.1 с исследованием, магией, данжами, технологиями, квестами и готовыми настройками для долгого прохождения.': 'A 1.20.1 modpack with exploration, magic, dungeons, technology, quests, and ready-made settings for a long playthrough.',
    'Фуллскрин': 'Fullscreen',
    'Окно': 'Windowed',
    'Экран: по лаунчеру': 'Display: launcher default',
    'по лаунчеру': 'launcher default',
    'авто': 'auto',
    'Ресурспаки': 'Resource packs',
    'Шейдеры': 'Shaders',
    'Дополнение': 'Addon',
    'Мод': 'Mod',
    'Модпак': 'Modpack',
    'Ресурспак': 'Resource pack',
    'Шейдер': 'Shader',
    'Релиз': 'Release',
    'Бета': 'Beta',
    'Альфа': 'Alpha',
    'Проект': 'Project',
    'версия': 'version',
    'Дата не указана': 'Date not specified',
    'требуется': 'required',
    'опционально': 'optional',
    'не поддерживается': 'unsupported',
    'не указано': 'not specified',
    'Файл не указан': 'File not specified',
    'Описание отсутствует.': 'No description available.',
    'Авто': 'Auto',
    'Актуальный релиз': 'Latest release',
    'Версии NeverCraft': 'NeverCraft versions',
    'Активна': 'Active',
    'Профиль': 'Profile',
    'Тонкая настройка запуска': 'Fine launch tuning',
    'Для модпаков можно поднять память, указать отдельную Java и переопределить режим экрана без изменения глобальных настроек лаунчера.': 'For modpacks, you can increase RAM, set a separate Java path, and override display mode without changing global launcher settings.',
    'Имя профиля': 'Profile name',
    'Введите имя профиля': 'Enter profile name',
    'Версия': 'Version',
    'Выберите версию': 'Select version',
    'Загрузчик': 'Loader',
    'Версия загрузчика': 'Loader version',
    'Доступно только для MC 1.20.1 и новее': 'Available only for MC 1.20.1 and newer',
    'Автовыбор при запуске': 'Auto-select on launch',
    'Версии не найдены для выбранной MC версии': 'No versions found for the selected MC version',
    'Загрузка...': 'Loading...',
    'Выберите память': 'Select memory',
    'Java путь': 'Java path',
    'Путь к Java': 'Java path',
    'Как в настройках лаунчера': 'Use launcher settings',
    'Всегда полный экран': 'Always fullscreen',
    'Всегда оконный режим': 'Always windowed',
    'Выберите режим': 'Select mode',
    'Сохранить изменения': 'Save changes',
    'Сохранить профиль': 'Save profile',
    'Выйти к созданию': 'Back to creation',
    'Авто (рекомендуется)': 'Auto (recommended)',
    'KuroLauncher 0.5.1 вышел': 'KuroLauncher 0.5.1 is out',
    '4 декабря 2026 г.': 'December 4, 2026',
    'Поиск Modrinth...': 'Searching Modrinth...',
    'Обновление': 'Update',
    'Сборки': 'Projects',
    'Новый логотип в стиле iOS, единые чёткие иконки в Windows и лаунчере, обновлённый установщик и английский README.': 'A new iOS-style logo, consistent sharp icons across Windows and the launcher, an updated installer, and an English README.',
    'Уведомления о вылетах': 'Crash notifications',
    'Один вылет — одна запись. Плавные анимации, непрозрачное окно в цветах темы, открытие последнего лога и полная очистка истории.': 'One crash, one entry. Smooth animations, an opaque themed panel, quick access to the latest log, and full history cleanup.',
    'Скины и профили под контролем': 'Manage your skins and profiles',
    'Интерфейс': 'Interface',
    'Удаление скина убирает CustomSkinLoader без повторной установки. Исправлены ник и UUID локального аккаунта, выровнены настройки и добавлено открытие папки профиля.': 'Removing a skin also removes CustomSkinLoader without reinstalling it. Local usernames and UUIDs are fixed, settings are aligned, and profile folders are one click away.',
    'Готово': 'Ready',
    'Выберите модпак': 'Select modpack',
    'Загрузка релиза': 'Loading release',
    'Игра запущена': 'Game is running',
    'Играть': 'Play',
    'Создать профиль': 'Create profile',
    'Установка...': 'Installing...',
    'Установить релиз': 'Install release',
    'Версия установлена, профиль ещё не создан': 'Version installed, profile not created yet',
    'Официальный актуальный релиз': 'Official latest release',
    'Релиз загружается': 'Release is loading',
    'Рекомендуемо': 'Recommended',
    'Выбрать версию': 'Choose version',
    'Мастерская': 'Workshop',
    'Новости мастерской': 'Workshop news',
    'Моды, шейдеры, ресурспаки': 'Mods, shaders, resource packs',
    'Собирайте модпаки, ставьте дополнения под выбранный профиль и держите контент разложенным по категориям.': 'Build modpacks, install add-ons for the selected profile, and keep content sorted by category.',
    'Модпаки': 'Modpacks',
    'Открыть мастерскую': 'Open workshop',
    'Версии Minecraft': 'Minecraft versions',
    'Профили и скины': 'Profiles and skins',
    'Своя сборка под каждый запуск': 'Your own setup for every launch',
    'Отдельные настройки RAM, Java, загрузчика, fullscreen и скинов помогают быстро переключаться между сборками.': 'Separate RAM, Java, loader, fullscreen, and skin settings help you switch between setups quickly.',
    'Локальные скины': 'Local skins',
    'Настройки запуска': 'Launch settings',
    'Мои профили': 'My profiles',
    'Умная оптимизация профилей': 'Smart profile optimization',
    'KuroBoost подбирает RAM, JVM, игровые параметры и проверяет моды перед запуском под конкретный ПК.': 'KuroBoost tunes RAM, JVM, game arguments, and checks mods before launch for this PC.',
    'Сейчас включён': 'Currently enabled',
    'Можно включить': 'Can be enabled',
    'KuroBoost включён': 'KuroBoost enabled',
    'Включить KuroBoost': 'Enable KuroBoost',
    'Пользователь': 'User',
    'Гость': 'Guest',
    'Не вошёл в систему': 'Not signed in',
    'Нет выбранного скина': 'No skin selected',
    'Главная навигация': 'Main navigation',
    'Открыть настройки профиля': 'Open profile settings',
    'Выйти': 'Sign out',
    'Войти': 'Sign in',
    'KuroBoost оптимизирует параметры Minecraft и Java перед запуском профиля.': 'KuroBoost optimizes Minecraft and Java parameters before launching a profile.',
    'AI-профиль запуска': 'AI launch profile',
    'Вкл': 'On',
    'Выкл': 'Off',
    'Поиск версии...': 'Search versions...',
    'Модель': 'Model',
    'Обычный': 'Default',
    'Слим': 'Slim',
    'Загрузить скин (PNG)': 'Upload skin (PNG)',
    'Выбрать файл': 'Choose file',
    'Предпросмотр': 'Preview',
    'Сохранение...': 'Saving...',
    'Сохранить скин': 'Save skin',
    'Отменить': 'Cancel',
    'Скины применяются в игре через CustomSkinLoader. Для работы нужен профиль с модлоадером: Forge, Fabric, Quilt или NeoForge; на Vanilla скин останется только в предпросмотре.': 'Skins are applied in-game through CustomSkinLoader. You need a Forge, Fabric, Quilt, or NeoForge profile; on Vanilla, the skin stays in preview only.',
    'Предыдущая новость': 'Previous news',
    'Следующая новость': 'Next news',
    'Новости на главном экране': 'News on the home screen',
    'Новости и обновления': 'News and updates',
    'Обновить версии': 'Refresh versions',
    'Быстрый доступ': 'Quick access',
    'Локальные профили': 'Local profiles',
    'Быстрая загрузка профилей': 'Quick profile loading',
    'Модпаки, ресурсы и шейдеры': 'Modpacks, resources, and shaders',
    'Библиотека скинов и плащей': 'Skin and cape library',
    'Java, RAM и запуск': 'Java, RAM, and launch',
    'Ваш профиль': 'Your profile',
    'Войти в аккаунт': 'Sign in to account',
    'Друзья': 'Friends',
    '0 онлайн': '0 online',
    'Войдите, чтобы видеть статус друзей и играть вместе.': 'Sign in to see friends status and play together.',
    'Статистика': 'Stats',
    'Версий установлено': 'Versions installed',
    'Профилей': 'Profiles',
    'RAM выделено': 'RAM allocated',
    'Поиск версии:': 'Version search:',
    'Введите ID версии...': 'Enter version ID...',
    'Тип версии:': 'Version type:',
    'Все': 'All',
    'Релизы': 'Releases',
    'Снапшоты': 'Snapshots',
    'Установить': 'Install',
    '‹ Предыдущая': '‹ Previous',
    'Следующая ›': 'Next ›',
    'Установленные': 'Installed',
    'Нет установленных версий': 'No installed versions',
    'Удалить': 'Delete',
    'Включить': 'Enable',
    'Отключить': 'Disable',
    'Включен': 'Enabled',
    'Отключен': 'Disabled',
    'Пусто': 'Empty',
    'Запустить': 'Launch',
    'Настроить': 'Configure',
    'Создайте профиль для запуска': 'Create a profile to launch',
    'Назад к созданию': 'Back to creation',
    'Сохранить настройки профиля': 'Save profile settings',
    'Цель установки': 'Install target',
    'Центр модпака': 'Modpack Center',
    'Управление сборкой': 'Pack management',
    'Профиль, запуск и файлы выбранного модпака в одном месте.': 'Profile, launch, and files for the selected modpack in one place.',
    'файлов': 'files',
    'Выберите сборку': 'Choose pack',
    'Перед установкой модов, ресурспаков или шейдеров выберите модпак.': 'Select a modpack before installing mods, resource packs, or shaders.',
    'Путь не указан': 'Path not specified',
    'Всего': 'Total',
    'Включено': 'Enabled',
    'Отключено': 'Disabled',
    'Активен': 'Active',
    'Только файлы': 'Files only',
    'Запустить сборку': 'Launch pack',
    'Найти дополнения': 'Find add-ons',
    'Удалить сборку': 'Delete pack',
    'Найти скачанное дополнение': 'Find downloaded add-on',
    'Поиск внутри сборки': 'Search inside pack',
    'Очистить поиск': 'Clear search',
    'Найдено в сборке': 'Found in pack',
    'Ничего не найдено в сборке.': 'Nothing found in this pack.',
    'Попробуйте изменить запрос или выбрать другую категорию.': 'Try changing the query or selecting another category.',
    'Разделы центра модпака': 'Modpack Center sections',
    'Сводка': 'Summary',
    'В этой сборке пока нет модов.': 'This pack has no mods yet.',
    'В этой сборке пока нет ресурспаков.': 'This pack has no resource packs yet.',
    'В этой сборке пока нет шейдеров.': 'This pack has no shaders yet.',
    'Найдите дополнения в Modrinth и установите их в выбранную сборку.': 'Find add-ons in Modrinth and install them into the selected pack.',
    'Нет выбранного модпака': 'No modpack selected',
    'Выберите модпак выше или создайте новый, чтобы управлять файлами сборки.': 'Choose a modpack above or create a new one to manage pack files.',
    'Браузер Modrinth готов к поиску дополнений': 'Modrinth browser is ready to search add-ons',
    'Создать свой модпак': 'Create your modpack',
    'Название': 'Name',
    'Например Kuro Survival': 'For example Kuro Survival',
    'Версия Minecraft': 'Minecraft version',
    'Модлоадер': 'Mod loader',
    'Версия модлоадера': 'Mod loader version',
    'Выберите версию Minecraft для модпака': 'Select a Minecraft version for the modpack',
    'Выберите версию модлоадера': 'Select a mod loader version',
    'Не требуется': 'Not required',
    'Создать модпак': 'Create modpack',
    'Браузер Modrinth': 'Modrinth browser',
    'Поиск': 'Search',
    'Имя мода, текст или ID': 'Mod name, text, or ID',
    'Например 1.20.1': 'For example 1.20.1',
    'Любой': 'Any',
    'Тип контента': 'Content type',
    'Ресурсы': 'Resources',
    'Тип': 'Type',
    'Искать': 'Search',
    'Загрузка результатов...': 'Loading results...',
    'Нет результатов. Попробуйте другой запрос или смените фильтры.': 'No results. Try another query or change filters.',
    'Без категории': 'Uncategorized',
    'Подробнее': 'Details',
    'Скачать модпак': 'Download modpack',
    'Скачать': 'Download',
    '‹ Назад': '‹ Back',
    'Вперёд ›': 'Forward ›',
    '← К поиску': '← Back to search',
    'Обновить': 'Refresh',
    'Загрузка проекта и версий...': 'Loading project and versions...',
    'загрузок': 'downloads',
    'подписчиков': 'followers',
    'версий': 'versions',
    'обновлено': 'updated',
    'Разделы проекта': 'Project sections',
    'Изображения': 'Images',
    'Описание': 'Description',
    'Все версии Minecraft': 'All Minecraft versions',
    'Все загрузчики': 'All loaders',
    'Любой релиз': 'Any release',
    'Нет версий под выбранные фильтры.': 'No versions match the selected filters.',
    'Изображения проекта': 'Project images',
    'нет изображений': 'no images',
    'У этого проекта пока нет изображений на Modrinth.': 'This project has no images on Modrinth yet.',
    'Открыть': 'Open',
    'Описание проекта': 'Project description',
    'Выберите модпак в блоке выше, чтобы установить выбранную версию.': 'Select a modpack above to install the selected version.',
    'Выбрано': 'Selected',
    'нет версии': 'no version',
    'Установить модпак': 'Install modpack',
    'Установить версию': 'Install version',
    'Файл': 'File',
    'Загрузки версии': 'Version downloads',
    'Зависимости': 'Dependencies',
    'Клиент': 'Client',
    'Сервер': 'Server',
    'Лицензия': 'License',
    'Создано': 'Created',
    'Установленные дополнения': 'Installed add-ons',
    'Пока нет установленных модов/шейдеров/ресурсов.': 'No installed mods/shaders/resources yet.',
    'Отдельные дополнения': 'Standalone add-ons',
    'дополнений': 'add-ons',
    'Удалить все': 'Delete all',
    'Версия не указана': 'Version not specified',
    'Рес.': 'Res.',
    'Шейд.': 'Shaders',
    'Витрина авторов и коллабов': 'Author and collab showcase',
    'Здесь будут личные релизы, совместные сборки и гостевые работы от авторов сообщества. Каждая сборка отмечена своим форматом, авторством и готова к установке прямо из лаунчера.': 'Here you will find personal releases, collab modpacks, and guest projects from community authors. Each project is labeled by format and authorship and can be installed directly from the launcher.',
    'Личные проекты': 'Personal projects',
    'Коллабы': 'Collabs',
    'Гостевые релизы': 'Guest releases',
    'Установлено': 'Installed',
    'Доступно': 'Available',
    'Размер ZIP': 'ZIP size',
    'Установить выбранную': 'Install selected',
    'Переустановить': 'Reinstall',
    'Играть в активную': 'Play active',
    'Страница версии': 'Version page',
    'Скоро в разделе': 'Coming soon',
    'Новые релизы и коллабы': 'New releases and collabs',
    'Раздел будет пополняться авторскими сборками, совместными проектами и гостевыми релизами. Следите за обновлениями: новые проекты появятся здесь, когда будут готовы к запуску из KuroLauncher.': 'The section will grow with author modpacks, collaborative projects, and guest releases. Watch for updates: new projects will appear here once they are ready to launch from KuroLauncher.',
    'Акцент': 'Accent',
    'Интерфейс, запуск и поведение лаунчера.': 'Interface, launch, and launcher behavior.',
    'Красный': 'Red',
    'Розовый': 'Pink',
    'Фиолетовый': 'Violet',
    'Белый': 'White',
    'Выберите акцент': 'Select accent',
    'Тема': 'Theme',
    'Тёмная': 'Dark',
    'Светлая': 'Light',
    'Выберите тему': 'Select theme',
    'Язык лаунчера': 'Launcher language',
    'Русский': 'Russian',
    'Английский': 'English',
    'Выберите язык': 'Select language',
    'Шрифт лаунчера': 'Launcher font',
    'Классический': 'Classic',
    'Майнкрафт': 'Minecraft',
    'Выберите шрифт': 'Select font',
    'Память (RAM)': 'Memory (RAM)',
    'RAM системы': 'System RAM',
    'Файлы игры': 'Game files',
    'Файлы профиля': 'Profile files',
    'Открыть папку профиля': 'Open profile folder',
    'Папка профиля открыта': 'Profile folder opened',
    'Не удалось открыть папку профиля': 'Could not open profile folder',
    'Уведомления': 'Notifications',
    'Последние логи': 'Recent logs',
    'Последние ошибки': 'Recent errors',
    'Уведомлений пока нет': 'No notifications yet',
    'Minecraft завершился с ошибкой': 'Minecraft exited with an error',
    'Логов пока нет': 'No logs yet',
    'Открыть последний лог': 'Open latest log',
    'Удалить логи': 'Delete logs',
    'Не удалось удалить все логи. Закройте Minecraft и повторите попытку.': 'Could not delete all logs. Close Minecraft and try again.',
    'Закрыть уведомления': 'Close notifications',
    'Не удалось загрузить логи': 'Could not load logs',
    'Не удалось открыть последний лог': 'Could not open the latest log',
    'Открытие...': 'Opening...',
    'Папка Minecraft с версиями, модами, ресурсами и логами.': 'Minecraft folder with versions, mods, resources, and logs.',
    'Открыть папку игры': 'Open game folder',
    'Папка игры открыта': 'Game folder opened',
    'Запуск': 'Launch',
    'Полноэкранный режим': 'Fullscreen mode',
    'Minecraft будет открываться сразу на весь экран при запуске из лаунчера.': 'Minecraft will open in fullscreen when launched from the launcher.',
    'Сохранить настройки': 'Save settings',
    'Авторизация': 'Authorization',
    'Пароль': 'Password',
    'Регистрация': 'Register',
    'Зарегистрироваться': 'Create account',
    'Локальная авторизация хранится безопасно в хранилище KuroLauncher.': 'Local authorization is stored safely in KuroLauncher storage.',
    'Профиль лаунчера': 'Launcher profile',
    'Java: общая': 'Java: shared',
    'Java: своя': 'Java: custom',
    'Имя, статус и аватар для интерфейса KuroLauncher.': 'Name, status, and avatar for the KuroLauncher interface.',
    'Аккаунт': 'Account',
    'Локальный': 'Local',
    'Выбрать аватар': 'Choose avatar',
    'Сбросить аватар': 'Reset avatar',
    'Имя в лаунчере': 'Launcher name',
    'Статус': 'Status',
    'Готов к запуску': 'Ready to launch',
    'Подтверждение': 'Confirmation',
    'Внимание': 'Notice',
    'Свернуть': 'Minimize',
    'Развернуть': 'Maximize',
    'Закрыть': 'Close'
};
const reverseUiTranslations = Object.entries(uiTranslations).reduce((dictionary, [ru, en]) => {
    if (!dictionary[en])
        dictionary[en] = ru;
    return dictionary;
}, {});
const uiTextSources = new WeakMap();
const uiAttributeSources = new WeakMap();
function applyUiPatternTranslation(value, language) {
    const enPatterns = [
        [/^RAM: по лаунчеру \((.+)\)$/, (_full, ram) => `RAM: launcher default (${translateUiText(ram, 'en')})`],
        [/^Профилей: (\d+)$/, (_full, count) => `Profiles: ${count}`],
        [/^Профилей: (.+)$/, (_full, count) => `Profiles: ${count}`],
        [/^Релиз (.+)$/, (_full, date) => `Release ${date}`],
        [/^Самый актуальный официальный релиз Minecraft: (.+)\.$/, (_full, id) => `Latest official Minecraft release: ${id}.`],
        [/^Открыть новость: (.+)$/, (_full, title) => `Open news: ${translateUiText(title, 'en')}`],
        [/^Доступные версии \((.+)\)$/, (_full, count) => `Available versions (${count})`],
        [/^Страница (.+) из (.+)$/, (_full, page, total) => `Page ${page} of ${total}`],
        [/^Удалить (.+)$/, (_full, name) => `Delete ${name}`],
        [/^Настройка: (.+)$/, (_full, name) => `Configure: ${name}`],
        [/^Результаты поиска \((.+) найдено\)$/, (_full, count) => `Search results (${count} found)`],
        [/^Найдено (.+) результатов \((.+) всего\)$/, (_full, shown, total) => `Found ${shown} results (${total} total)`],
        [/^Найдено (.+) результатов для (.+) \((.+) всего\)$/, (_full, shown, target, total) => `Found ${shown} results for ${target} (${total} total)`],
        [/^Загрузки: (.+)$/, (_full, count) => `Downloads: ${count}`],
        [/^\s*Версий: (.+)$/, (_full, count) => `Versions: ${count}`],
        [/^(.+) из (.+)$/, (_full, shown, total) => `${shown} of ${total}`],
        [/^Версии (.+)$/, (_full, count) => `Versions ${count}`],
        [/^Моды (.+)$/, (_full, count) => `Mods ${count}`],
        [/^Рес\. (.+)$/, (_full, count) => `Res. ${count}`],
        [/^Шейд\. (.+)$/, (_full, count) => `Shaders ${count}`],
        [/^(.+) дополнений$/, (_full, count) => `${count} add-ons`],
        [/^Активна (.+)$/, (_full, version) => `Active ${version}`]
    ];
    const ruPatterns = [
        [/^RAM: launcher default \((.+)\)$/, (_full, ram) => `RAM: по лаунчеру (${translateUiText(ram, 'ru')})`],
        [/^Profiles: (\d+)$/, (_full, count) => `Профилей: ${count}`],
        [/^Profiles: (.+)$/, (_full, count) => `Профилей: ${count}`],
        [/^Release (.+)$/, (_full, date) => `Релиз ${date}`],
        [/^Latest official Minecraft release: (.+)\.$/, (_full, id) => `Самый актуальный официальный релиз Minecraft: ${id}.`],
        [/^Open news: (.+)$/, (_full, title) => `Открыть новость: ${translateUiText(title, 'ru')}`],
        [/^Available versions \((.+)\)$/, (_full, count) => `Доступные версии (${count})`],
        [/^Page (.+) of (.+)$/, (_full, page, total) => `Страница ${page} из ${total}`],
        [/^Delete (.+)$/, (_full, name) => `Удалить ${name}`],
        [/^Configure: (.+)$/, (_full, name) => `Настройка: ${name}`],
        [/^Search results \((.+) found\)$/, (_full, count) => `Результаты поиска (${count} найдено)`],
        [/^Found (.+) results \((.+) total\)$/, (_full, shown, total) => `Найдено ${shown} результатов (${total} всего)`],
        [/^Found (.+) results for (.+) \((.+) total\)$/, (_full, shown, target, total) => `Найдено ${shown} результатов для ${target} (${total} всего)`],
        [/^Downloads: (.+)$/, (_full, count) => `Загрузки: ${count}`],
        [/^Versions: (.+)$/, (_full, count) => `Версий: ${count}`],
        [/^(.+) of (.+)$/, (_full, shown, total) => `${shown} из ${total}`],
        [/^Versions (.+)$/, (_full, count) => `Версии ${count}`],
        [/^Mods (.+)$/, (_full, count) => `Моды ${count}`],
        [/^Res\. (.+)$/, (_full, count) => `Рес. ${count}`],
        [/^Shaders (.+)$/, (_full, count) => `Шейд. ${count}`],
        [/^(.+) add-ons$/, (_full, count) => `${count} дополнений`],
        [/^Active (.+)$/, (_full, version) => `Активна ${version}`]
    ];
    for (const [pattern, replacer] of language === 'en' ? enPatterns : ruPatterns) {
        const match = value.match(pattern);
        if (match)
            return replacer(...match);
    }
    return value;
}
function translateUiText(value, language) {
    const trimmed = value.replace(/\s+/g, ' ').trim();
    if (!trimmed)
        return value;
    const dictionary = language === 'en' ? uiTranslations : reverseUiTranslations;
    const translated = dictionary[trimmed] || applyUiPatternTranslation(trimmed, language);
    if (translated === trimmed)
        return value;
    const leading = value.match(/^\s*/)?.[0] || '';
    const trailing = value.match(/\s*$/)?.[0] || '';
    return `${leading}${translated}${trailing}`;
}
function normalizeUiSourceText(value) {
    return translateUiText(value, 'ru');
}
function getTranslatedUiText(sourceText, language) {
    return language === 'en' ? translateUiText(sourceText, 'en') : sourceText;
}
function resolveUiSourceText(currentText, savedSource) {
    if (!savedSource)
        return normalizeUiSourceText(currentText);
    const sourceRu = savedSource;
    const sourceEn = translateUiText(sourceRu, 'en');
    if (currentText === sourceRu || currentText === sourceEn)
        return sourceRu;
    return normalizeUiSourceText(currentText);
}
function translateLauncherDom(root, language) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) {
        const node = walker.currentNode;
        const parent = node.parentElement;
        if (!parent || ['SCRIPT', 'STYLE', 'TEXTAREA'].includes(parent.tagName) || parent.closest('[data-no-translate]'))
            continue;
        textNodes.push(node);
    }
    textNodes.forEach((node) => {
        const current = node.nodeValue || '';
        const source = resolveUiSourceText(current, uiTextSources.get(node));
        uiTextSources.set(node, source);
        const next = getTranslatedUiText(source, language);
        if (next !== node.nodeValue)
            node.nodeValue = next;
    });
    root.querySelectorAll('[placeholder], [title], [aria-label]').forEach((element) => {
        ;
        ['placeholder', 'title', 'aria-label'].forEach((attribute) => {
            const value = element.getAttribute(attribute);
            if (!value)
                return;
            const sources = uiAttributeSources.get(element) || {};
            const source = resolveUiSourceText(value, sources[attribute]);
            sources[attribute] = source;
            uiAttributeSources.set(element, sources);
            const next = getTranslatedUiText(source, language);
            if (next !== value)
                element.setAttribute(attribute, next);
        });
    });
}
function formatRamStat(value) {
    if (!value || value === 'auto')
        return 'Авто';
    const match = value.match(/^(\d+)G$/i);
    return match ? `${match[1]} GB` : value;
}
function getRamStatWidth(value) {
    if (!value || value === 'auto')
        return '42%';
    const match = value.match(/^(\d+)G$/i);
    if (!match)
        return '42%';
    return `${Math.min(100, Math.max(18, Math.round(Number(match[1]) / 16 * 100)))}%`;
}
function formatCompactDate(value, language = 'ru') {
    if (!value)
        return language === 'en' ? 'Latest release' : 'Актуальный релиз';
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return language === 'en' ? 'Latest release' : 'Актуальный релиз';
    return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'ru-RU', {
        day: 'numeric',
        month: 'short'
    }).format(date);
}
function openExternalLink(event, targetUrl) {
    event.preventDefault();
    const openExternal = window.launcher?.openExternal;
    if (typeof openExternal === 'function') {
        void openExternal(targetUrl);
        return;
    }
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
}
// Custom select component to replace native <select> for better styling
function CustomSelect({ options, value, onChange, placeholder, disabled = false }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        function onDoc(e) {
            if (!ref.current)
                return;
            if (!ref.current.contains(e.target))
                setOpen(false);
        }
        document.addEventListener('mousedown', onDoc);
        return () => document.removeEventListener('mousedown', onDoc);
    }, []);
    const selected = options.find((o) => o.value === value);
    return (_jsxs("div", { className: "custom-select", ref: ref, children: [_jsxs("button", { type: "button", className: `custom-select-trigger ${!value ? 'placeholder' : ''} ${open ? 'open' : ''} ${disabled ? 'disabled' : ''}`, onClick: () => !disabled && setOpen((s) => !s), "aria-haspopup": "listbox", "aria-expanded": open, disabled: disabled, children: [_jsx("span", { className: "trigger-label", children: selected ? selected.label : placeholder }), _jsx("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", xmlns: "http://www.w3.org/2000/svg", children: _jsx("path", { d: "M7 10l5 5 5-5", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" }) })] }), open && (_jsx("div", { className: "custom-options", role: "listbox", children: options.map((opt) => (_jsx("div", { role: "option", tabIndex: 0, className: `custom-option ${opt.value === value ? 'selected' : ''}`, onMouseDown: (e) => {
                        e.preventDefault();
                        onChange(opt.value);
                        setOpen(false);
                    }, onKeyDown: (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onChange(opt.value);
                            setOpen(false);
                        }
                    }, children: opt.label }, opt.value))) }))] }));
}
function AuthorVersionDropdown({ pack, selectedVersion, projectProfile, onChange }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        function onDoc(e) {
            if (!ref.current)
                return;
            if (!ref.current.contains(e.target))
                setOpen(false);
        }
        document.addEventListener('mousedown', onDoc);
        return () => document.removeEventListener('mousedown', onDoc);
    }, []);
    return (_jsxs("div", { className: "author-version-dropdown", ref: ref, children: [_jsxs("button", { type: "button", className: `author-version-trigger ${open ? 'open' : ''}`, onClick: () => setOpen((value) => !value), onKeyDown: (event) => {
                    if (event.key === 'Escape')
                        setOpen(false);
                }, "aria-haspopup": "listbox", "aria-expanded": open, children: [_jsx("span", { className: `author-version-type ${selectedVersion.releaseType}`, "aria-hidden": "true", children: selectedVersion.releaseType === 'beta' ? 'B' : 'R' }), _jsx("span", { className: "author-version-trigger-text", children: selectedVersion.version }), _jsx("svg", { className: "author-version-arrow", width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", "aria-hidden": "true", children: _jsx("path", { d: "M7 10l5 5 5-5", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round" }) })] }), open && (_jsx("div", { className: "author-version-menu", role: "listbox", "aria-label": "\u0412\u0435\u0440\u0441\u0438\u0438 NeverCraft", children: pack.versions.map((version) => {
                    const selected = version.fileId === selectedVersion.fileId;
                    const active = projectProfile && getProfileModpackKey(projectProfile) === getAuthorModpackKey(pack, version);
                    const releaseLabel = version.releaseType === 'beta' ? 'Бета' : 'Релиз';
                    return (_jsxs("button", { type: "button", className: `author-version-option ${selected ? 'selected' : ''}`, role: "option", "aria-selected": selected, onMouseDown: (event) => {
                            event.preventDefault();
                            onChange(version.fileId);
                            setOpen(false);
                        }, onKeyDown: (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                onChange(version.fileId);
                                setOpen(false);
                            }
                        }, children: [_jsx("span", { className: `author-version-type ${version.releaseType}`, "aria-hidden": "true", children: version.releaseType === 'beta' ? 'B' : 'R' }), _jsxs("span", { className: "author-version-option-main", children: [_jsx("span", { className: "author-version-option-title", children: version.version }), _jsxs("span", { className: "author-version-option-sub", children: [releaseLabel, " \u2022 ", formatFileSize(version.fileSize)] })] }), active && _jsx("span", { className: "author-version-option-active", children: "\u0410\u043A\u0442\u0438\u0432\u043D\u0430" })] }, version.fileId));
                }) }))] }));
}
// Profile Form Component
function ProfileForm({ onSave, settings, installed, availableLoaderVersions, loaderVersionLoading, ramOptions, resetTrigger, onLoaderVersionChange, showAlert, initialProfile, mode = 'create', submitLabel, onCancel, onOpenFolder }) {
    const [formData, setFormData] = useState(() => createProfileDraft(settings, initialProfile || undefined));
    const isEditMode = mode === 'edit';
    useEffect(() => {
        setFormData(createProfileDraft(settings, initialProfile || undefined));
    }, [resetTrigger, initialProfile?.id, mode, settings.javaPath]);
    const handleSubmit = () => {
        if (!formData.name || !formData.versionId) {
            showAlert('Введите имя и выберите версию профиля');
            return;
        }
        if (!isEditMode && formData.loader !== 'vanilla' && !loaderVersionLoading && availableLoaderVersions.length === 0) {
            showAlert(`Для Minecraft ${formData.versionId} нет доступных версий ${formatLoaderName(formData.loader)}`);
            return;
        }
        onSave(formData);
    };
    const updateFormData = (updates) => {
        const newData = { ...formData, ...updates };
        setFormData(newData);
        if (isEditMode)
            return;
        if (updates.versionId || updates.loader) {
            if (newData.versionId && newData.loader !== 'vanilla') {
                onLoaderVersionChange(newData.versionId, newData.loader);
            }
        }
    };
    return (_jsxs("div", { className: `form-grid profile-form-grid ${isEditMode ? 'is-editing' : ''}`, children: [isEditMode && (_jsxs("div", { className: "profile-form-intro", children: [_jsx("div", { className: "profile-form-eyebrow", children: "\u041F\u0440\u043E\u0444\u0438\u043B\u044C" }), _jsx("div", { className: "profile-form-title", children: "\u0422\u043E\u043D\u043A\u0430\u044F \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430 \u0437\u0430\u043F\u0443\u0441\u043A\u0430" }), _jsx("div", { className: "profile-form-text", children: "\u0414\u043B\u044F \u043C\u043E\u0434\u043F\u0430\u043A\u043E\u0432 \u043C\u043E\u0436\u043D\u043E \u043F\u043E\u0434\u043D\u044F\u0442\u044C \u043F\u0430\u043C\u044F\u0442\u044C, \u0443\u043A\u0430\u0437\u0430\u0442\u044C \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u0443\u044E Java \u0438 \u043F\u0435\u0440\u0435\u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0438\u0442\u044C \u0440\u0435\u0436\u0438\u043C \u044D\u043A\u0440\u0430\u043D\u0430 \u0431\u0435\u0437 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u0433\u043B\u043E\u0431\u0430\u043B\u044C\u043D\u044B\u0445 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043A \u043B\u0430\u0443\u043D\u0447\u0435\u0440\u0430." })] })), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "\u0418\u043C\u044F \u043F\u0440\u043E\u0444\u0438\u043B\u044F" }), _jsx("input", { className: "form-input", value: formData.name, onChange: (e) => updateFormData({ name: e.target.value }), placeholder: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0438\u043C\u044F \u043F\u0440\u043E\u0444\u0438\u043B\u044F" })] }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "\u0412\u0435\u0440\u0441\u0438\u044F" }), _jsx(CustomSelect, { options: [{ value: '', label: 'Выберите версию' }, ...installed.map((it) => ({ value: it.id, label: it.id }))], value: formData.versionId, onChange: (val) => updateFormData({ versionId: val }), placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0432\u0435\u0440\u0441\u0438\u044E", disabled: isEditMode })] }), _jsxs("div", { className: `form-group ${formData.loader === 'vanilla' ? 'profile-field-wide' : ''}`, children: [_jsx("label", { className: "form-label", children: "\u0417\u0430\u0433\u0440\u0443\u0437\u0447\u0438\u043A" }), _jsx(CustomSelect, { options: [
                            { value: 'vanilla', label: 'Vanilla' },
                            { value: 'forge', label: 'Forge' },
                            { value: 'fabric', label: 'Fabric' },
                            { value: 'quilt', label: 'Quilt' },
                            { value: 'neoforge', label: 'NeoForge' }
                        ], value: formData.loader, onChange: (val) => updateFormData({ loader: val, loaderVersion: '' }), placeholder: "\u0417\u0430\u0433\u0440\u0443\u0437\u0447\u0438\u043A", disabled: isEditMode })] }), formData.loader !== 'vanilla' && (_jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "\u0412\u0435\u0440\u0441\u0438\u044F \u0437\u0430\u0433\u0440\u0443\u0437\u0447\u0438\u043A\u0430" }), (() => {
                        const neoforgeUnsupported = formData.loader === 'neoforge' && formData.versionId &&
                            !isNeoForgeMinecraftVersionPotentiallySupported(formData.versionId);
                        if (neoforgeUnsupported) {
                            return (_jsxs("div", { className: "loader-version-warning warning", children: [_jsx("span", { className: "warning-icon", children: "\u26A0" }), "\u0414\u043E\u0441\u0442\u0443\u043F\u043D\u043E \u0442\u043E\u043B\u044C\u043A\u043E \u0434\u043B\u044F MC 1.20.1 \u0438 \u043D\u043E\u0432\u0435\u0435"] }));
                        }
                        if (isEditMode) {
                            return (_jsx(CustomSelect, { options: [{ value: formData.loaderVersion || '', label: formData.loaderVersion || 'Автовыбор при запуске' }], value: formData.loaderVersion || '', onChange: () => { }, placeholder: "\u0412\u0435\u0440\u0441\u0438\u044F \u0437\u0430\u0433\u0440\u0443\u0437\u0447\u0438\u043A\u0430", disabled: true }));
                        }
                        if (!loaderVersionLoading && formData.versionId && availableLoaderVersions.length === 0) {
                            return (_jsx("div", { className: "loader-version-warning", children: "\u0412\u0435\u0440\u0441\u0438\u0438 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u044B \u0434\u043B\u044F \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u043E\u0439 MC \u0432\u0435\u0440\u0441\u0438\u0438" }));
                        }
                        return (_jsx(CustomSelect, { options: loaderVersionLoading
                                ? [{ value: '', label: 'Загрузка...' }]
                                : [{ value: '', label: 'Выберите версию' }, ...availableLoaderVersions], value: formData.loaderVersion || '', onChange: (val) => updateFormData({ loaderVersion: val }), placeholder: loaderVersionLoading ? 'Загрузка...' : 'Выберите версию', disabled: isEditMode }));
                    })()] })), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "RAM" }), _jsx(CustomSelect, { options: ramOptions, value: formData.ram, onChange: (val) => updateFormData({ ram: val }), placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043F\u0430\u043C\u044F\u0442\u044C" })] }), _jsxs("div", { className: "form-group", children: [_jsx("label", { className: "form-label", children: "Java \u043F\u0443\u0442\u044C" }), _jsx("input", { className: "form-input", value: formData.javaPath, onChange: (e) => updateFormData({ javaPath: e.target.value }), placeholder: "\u041F\u0443\u0442\u044C \u043A Java" })] }), _jsxs("div", { className: `form-group profile-screen-field ${isEditMode ? '' : 'profile-field-wide'}`, children: [_jsx("label", { className: "form-label", children: "\u0420\u0435\u0436\u0438\u043C \u044D\u043A\u0440\u0430\u043D\u0430" }), _jsx(CustomSelect, { options: [
                            { value: 'global', label: 'Как в настройках лаунчера' },
                            { value: 'on', label: 'Всегда полный экран' },
                            { value: 'off', label: 'Всегда оконный режим' }
                        ], value: formData.fullscreenMode, onChange: (val) => updateFormData({ fullscreenMode: val }), placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0440\u0435\u0436\u0438\u043C" })] }), isEditMode && onOpenFolder && (_jsxs("div", { className: "form-group profile-folder-field", children: [_jsx("label", { className: "form-label", children: "\u0424\u0430\u0439\u043B\u044B \u043F\u0440\u043E\u0444\u0438\u043B\u044F" }), _jsxs("button", { type: "button", className: "outline-button profile-folder-button", onClick: onOpenFolder, children: [_jsx(Icon, { name: "folder" }), _jsx("span", { children: "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u043F\u0430\u043F\u043A\u0443 \u043F\u0440\u043E\u0444\u0438\u043B\u044F" })] })] })), _jsxs("div", { className: "profile-form-actions", children: [_jsx("button", { className: "btn btn-primary", onClick: handleSubmit, children: submitLabel || (isEditMode ? 'Сохранить изменения' : 'Сохранить профиль') }), isEditMode && onCancel && (_jsx("button", { className: "btn btn-ghost", type: "button", onClick: onCancel, children: "\u0412\u044B\u0439\u0442\u0438 \u043A \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044E" }))] })] }));
}
function Notifications({ language, onError }) {
    const reduceMotion = useReducedMotion();
    const ease = [0.22, 1, 0.36, 1];
    const transition = { duration: reduceMotion ? 0 : 0.22, ease };
    const [open, setOpen] = useState(false);
    const [logs, setLogs] = useState({ entries: [], hasLog: false, updatedAt: null });
    const [loadError, setLoadError] = useState(false);
    const [openingLog, setOpeningLog] = useState(false);
    const [clearingLogs, setClearingLogs] = useState(false);
    const [viewedAt, setViewedAt] = useState(0);
    const container = useRef(null);
    const trigger = useRef(null);
    const clearing = useRef(false);
    const logGeneration = useRef(0);
    const t = (value) => translateUiText(value, language);
    useEffect(() => {
        let alive = true;
        let refreshTimer = 0;
        let pending = false;
        const refresh = async () => {
            if (pending || clearing.current)
                return;
            pending = true;
            const generation = logGeneration.current;
            try {
                const next = await window.launcher.getRecentLogs();
                if (!alive || generation !== logGeneration.current)
                    return;
                setLogs(next);
                setLoadError(false);
                if (open)
                    setViewedAt(next.updatedAt || 0);
            }
            catch {
                if (alive && generation === logGeneration.current)
                    setLoadError(true);
            }
            finally {
                pending = false;
            }
        };
        const scheduleRefresh = () => {
            if (refreshTimer)
                return;
            refreshTimer = window.setTimeout(() => { refreshTimer = 0; void refresh(); }, 300);
        };
        void refresh();
        window.launcher.onLaunchProgress(scheduleRefresh);
        window.launcher.onInstallProgress(scheduleRefresh);
        const interval = open ? window.setInterval(() => { void refresh(); }, 2000) : 0;
        return () => {
            alive = false;
            window.clearTimeout(refreshTimer);
            window.clearInterval(interval);
            window.launcher.removeLaunchProgress(scheduleRefresh);
            window.launcher.removeInstallProgress(scheduleRefresh);
        };
    }, [open]);
    useEffect(() => {
        const panel = container.current?.querySelector('.notifications-panel');
        if (panel) {
            // AnimatePresence retains the closing dialog briefly. It must no longer
            // intercept clicks, focus or screen-reader navigation during its exit.
            panel.inert = !open;
            panel.setAttribute('aria-hidden', String(!open));
        }
        if (!open)
            return;
        const outside = (event) => {
            if (!container.current?.contains(event.target))
                setOpen(false);
        };
        const keyboard = (event) => {
            if (event.key === 'Escape') {
                setOpen(false);
                trigger.current?.focus();
            }
        };
        document.addEventListener('mousedown', outside);
        document.addEventListener('keydown', keyboard);
        container.current?.querySelector('.notifications-close')?.focus();
        return () => {
            document.removeEventListener('mousedown', outside);
            document.removeEventListener('keydown', keyboard);
        };
    }, [open]);
    const openLatestLog = async () => {
        if (openingLog || clearing.current)
            return;
        setOpeningLog(true);
        try {
            const result = await window.launcher.openLatestLog();
            if (!result?.ok)
                onError('Не удалось открыть последний лог');
        }
        catch {
            onError('Не удалось открыть последний лог');
        }
        finally {
            setOpeningLog(false);
        }
    };
    const clearLogs = async () => {
        if (clearing.current || openingLog)
            return;
        clearing.current = true;
        logGeneration.current++;
        setClearingLogs(true);
        try {
            const result = await window.launcher.clearLogs();
            if (result.ok) {
                setLogs({ entries: [], hasLog: false, updatedAt: null });
                setViewedAt(0);
                setLoadError(false);
            }
            else
                onError('Не удалось удалить все логи. Закройте Minecraft и повторите попытку.');
            const next = await window.launcher.getRecentLogs();
            setLogs(next);
            setViewedAt(next.updatedAt || 0);
        }
        catch {
            onError('Не удалось удалить все логи. Закройте Minecraft и повторите попытку.');
        }
        finally {
            clearing.current = false;
            setClearingLogs(false);
        }
    };
    return (_jsxs("div", { className: "notifications", ref: container, children: [_jsxs(motion.button, { ref: trigger, type: "button", className: `icon-button notifications-trigger ${open ? 'active' : ''}`, whileHover: reduceMotion ? undefined : { scale: 1.035 }, whileTap: reduceMotion ? undefined : { scale: 0.96 }, transition: transition, "aria-label": t('Уведомления'), title: t('Уведомления'), "aria-expanded": open, "aria-haspopup": "dialog", "aria-controls": "notifications-panel", onClick: () => { setViewedAt(logs.updatedAt || 0); setOpen(value => !value); }, children: [_jsx(Icon, { name: "bell" }), _jsx(AnimatePresence, { initial: false, children: logs.entries.length > 0 && (logs.updatedAt || 0) > viewedAt && _jsx(motion.span, { className: "notifications-dot", "aria-hidden": true, initial: { scale: 0 }, animate: { scale: 1 }, exit: { scale: 0 }, transition: transition }, "unread") })] }), _jsx(AnimatePresence, { children: open && (_jsxs(motion.section, { id: "notifications-panel", className: "notifications-panel", role: "dialog", "aria-label": t('Уведомления'), layout: "size", initial: reduceMotion ? false : { y: -8, scale: 0.985, clipPath: 'inset(0 0 100% 0 round 14px)' }, animate: { y: 0, scale: 1, clipPath: 'inset(0 0 0% 0 round 14px)' }, exit: reduceMotion ? {} : { y: -6, scale: 0.985, clipPath: 'inset(0 0 100% 0 round 14px)' }, transition: { ...transition, layout: transition }, style: { transformOrigin: 'top right' }, children: [_jsxs(motion.div, { layout: "position", transition: transition, className: "notifications-heading", children: [_jsxs("div", { className: "notifications-title", children: [_jsx("span", { className: "notifications-heading-icon", children: _jsx(Icon, { name: "bell" }) }), _jsxs("div", { children: [_jsx("strong", { children: t('Уведомления') }), _jsx("span", { children: t('Последние ошибки') })] })] }), _jsx("button", { type: "button", className: "icon-button notifications-close", "aria-label": t('Закрыть уведомления'), onClick: () => { setOpen(false); trigger.current?.focus(); }, children: "\u00D7" })] }), _jsx(motion.div, { layout: "size", transition: transition, className: "notifications-body", children: _jsx(AnimatePresence, { initial: false, mode: "popLayout", children: loadError ? _jsx(motion.p, { layout: "position", className: "notifications-empty", initial: reduceMotion ? false : { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -6 }, transition: transition, children: t('Не удалось загрузить логи') }, "load-error")
                                    : logs.entries.length === 0 ? _jsxs(motion.div, { layout: "position", className: "notifications-empty-state", initial: reduceMotion ? false : { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -6 }, transition: transition, children: [_jsx("span", { className: "notifications-empty-icon", children: _jsx(Icon, { name: "bell" }) }), _jsx("p", { children: t('Уведомлений пока нет') })] }, "empty")
                                        : _jsx(motion.ol, { layout: "position", layoutScroll: true, className: "notification-log-list", initial: reduceMotion ? false : { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -6 }, transition: transition, children: _jsx(AnimatePresence, { initial: false, mode: "popLayout", children: logs.entries.map(entry => (_jsxs(motion.li, { layout: "position", className: `notification-log tone-${entry.tone}`, initial: reduceMotion ? false : { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -6, scale: 0.98 }, transition: { ...transition, layout: transition }, children: [_jsxs("div", { className: "notification-log-header", children: [_jsx("span", { className: "notification-error-icon", children: _jsx(Icon, { name: "alert" }) }), _jsx("strong", { children: t('Minecraft завершился с ошибкой') })] }), _jsxs("div", { className: "notification-log-meta", children: [_jsxs("span", { className: "notification-profile-name", "data-no-translate": true, children: [entry.profileName || 'Minecraft', entry.version ? ` · ${entry.version}` : ''] }), _jsx("time", { dateTime: entry.timestamp, "data-no-translate": true, children: new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(entry.timestamp)) })] }), _jsx("p", { className: "notification-log-message", "data-no-translate": true, children: entry.message })] }, entry.id))) }) }, "records") }) }), _jsxs(motion.div, { layout: "position", transition: transition, className: "notifications-footer", children: [_jsx(AnimatePresence, { initial: false, mode: "popLayout", children: logs.hasLog && _jsxs(motion.button, { layout: "position", type: "button", className: "outline-button", onClick: openLatestLog, disabled: openingLog || clearingLogs, initial: reduceMotion ? false : { opacity: 0, y: 4 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -4 }, transition: transition, children: [_jsx(Icon, { name: "folder" }), _jsx("span", { children: t(openingLog ? 'Открытие...' : 'Открыть последний лог') })] }, "open-log") }), _jsxs(motion.button, { layout: "position", transition: transition, type: "button", className: "outline-button notifications-delete", onClick: clearLogs, disabled: clearingLogs || openingLog, children: [_jsx(Icon, { name: "trash" }), _jsx("span", { children: t(clearingLogs ? 'Удаление...' : 'Удалить логи') })] })] })] }, "notifications-panel")) })] }));
}
function buildRamOptions(totalGB, savedValues = []) {
    const commonValues = [2, 3, 4, 6, 8, 10, 12, 16, 24, 32, 48, 64];
    const detectedTotal = totalGB && Number.isFinite(totalGB) ? Math.max(1, Math.round(totalGB)) : null;
    const values = new Set();
    for (const value of commonValues) {
        if (detectedTotal === null || value <= detectedTotal)
            values.add(value);
    }
    if (detectedTotal !== null)
        values.add(detectedTotal);
    for (const savedValue of savedValues) {
        const match = String(savedValue || '').trim().match(/^(\d+)G$/i);
        if (match)
            values.add(Math.max(1, Number(match[1])));
    }
    return [
        { value: 'auto', label: 'Авто (рекомендуется)' },
        ...Array.from(values)
            .sort((a, b) => a - b)
            .map((value) => ({
            value: `${value}G`,
            label: detectedTotal === value ? `${value} GB (всего в системе)` : `${value} GB`
        }))
    ];
}
const getSystemTheme = () => {
    if (typeof window !== 'undefined' && window.matchMedia) {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
};
const defaultSettings = {
    theme: getSystemTheme(),
    language: 'ru',
    fontStyle: 'classic',
    javaPath: 'java',
    ram: 'auto',
    accent: 'red',
    fullscreen: false,
    offlineLanCompatibility: 'auto',
    kuroBoost: true,
    kuroBoostPreset: 'ai',
    profileName: '',
    profileStatus: '',
    avatarDataUrl: ''
};
function normalizeSettings(settings) {
    const next = { ...defaultSettings, ...(settings || {}) };
    return {
        ...next,
        theme: next.theme === 'light' || next.theme === 'dark' ? next.theme : defaultSettings.theme,
        language: next.language === 'en' || next.language === 'ru' ? next.language : defaultSettings.language,
        fontStyle: next.fontStyle === 'minecraft' || next.fontStyle === 'classic' ? next.fontStyle : defaultSettings.fontStyle,
        javaPath: next.javaPath || defaultSettings.javaPath,
        ram: next.ram || defaultSettings.ram,
        accent: normalizeAccent(next.accent),
        fullscreen: Boolean(next.fullscreen),
        offlineLanCompatibility: ['auto', 'enabled', 'disabled'].includes(next.offlineLanCompatibility || '') ? next.offlineLanCompatibility : 'auto',
        kuroBoost: next.kuroBoost !== false,
        kuroBoostPreset: 'ai',
        profileName: normalizeProfileText(next.profileName, 32),
        profileStatus: normalizeProfileText(next.profileStatus, 80),
        avatarDataUrl: normalizeAvatarDataUrl(next.avatarDataUrl)
    };
}
const newsItems = [
    {
        title: 'KuroLauncher 0.5.1 вышел',
        tag: 'Обновление',
        date: '2026-12-04',
        icon: 'spark',
        image: newsUpdateArtwork,
        body: 'Новый логотип в стиле iOS, единые чёткие иконки в Windows и лаунчере, обновлённый установщик и английский README.'
    },
    {
        title: 'Уведомления о вылетах',
        tag: 'Обновление',
        date: '2026-12-04',
        icon: 'bell',
        image: newsReleaseArtwork,
        body: 'Один вылет — одна запись. Плавные анимации, непрозрачное окно в цветах темы, открытие последнего лога и полная очистка истории.'
    },
    {
        title: 'Скины и профили под контролем',
        tag: 'Интерфейс',
        date: '2026-12-04',
        icon: 'refresh',
        image: newsBoostArtwork,
        body: 'Удаление скина убирает CustomSkinLoader без повторной установки. Исправлены ник и UUID локального аккаунта, выровнены настройки и добавлено открытие папки профиля.'
    }
];
function App() {
    const [activeTab, setActiveTab] = useState('Dashboard');
    const [isMaximized, setIsMaximized] = useState(false);
    const [versions, setVersions] = useState([]);
    const [installed, setInstalled] = useState([]);
    const [profiles, setProfiles] = useState([]);
    const [settings, setSettings] = useState(defaultSettings);
    const [systemMemory, setSystemMemory] = useState(null);
    const [settingsLoaded, setSettingsLoaded] = useState(false);
    const { status, tone: statusTone, isBusy, progressInfo, setStatus, setIsBusy, setProgressInfo, reportProgress } = useLauncherActivity();
    const [auth, setAuth] = useState({ email: '', loggedIn: false });
    const [loginState, setLoginState] = useState({ email: '', password: '' });
    const [registerMode, setRegisterMode] = useState(false);
    const [authBusy, setAuthBusy] = useState(false);
    const [activeHeroIndex, setActiveHeroIndex] = useState(0);
    const [heroAutoplayResetKey, setHeroAutoplayResetKey] = useState(0);
    const [installingVersion, setInstallingVersion] = useState(null);
    const [selectedProfile, setSelectedProfile] = useState(null);
    const [editingProfileId, setEditingProfileId] = useState(null);
    const [profileFormResetTrigger, setProfileFormResetTrigger] = useState(0); // Trigger for form reset
    const [availableLoaderVersions, setAvailableLoaderVersions] = useState([]);
    const [loaderVersionLoading, setLoaderVersionLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [versionsPerPage] = useState(20);
    const [versionFilter, setVersionFilter] = useState('all');
    const [versionSearch, setVersionSearch] = useState('');
    const [gameRunning, setGameRunning] = useState(false);
    const launchLifecycleRef = useRef('idle');
    const hasLaunchExited = () => launchLifecycleRef.current === 'exited';
    const [modrinthQuery, setModrinthQuery] = useState('');
    const [modrinthSearchVersion, setModrinthSearchVersion] = useState('');
    const [modrinthSearchLoader, setModrinthSearchLoader] = useState('');
    const [modrinthSearchType, setModrinthSearchType] = useState('mod');
    const [modrinthSearchResults, setModrinthSearchResults] = useState([]);
    const [modrinthPage, setModrinthPage] = useState(1);
    const [modrinthTotalHits, setModrinthTotalHits] = useState(0);
    const [modrinthLoading, setModrinthLoading] = useState(false);
    const [modrinthInstalledAddons, setModrinthInstalledAddons] = useState([]);
    const [modrinthBrowserView, setModrinthBrowserView] = useState('search');
    const [selectedModrinthProject, setSelectedModrinthProject] = useState(null);
    const [selectedModrinthVersions, setSelectedModrinthVersions] = useState([]);
    const [selectedModrinthVersionId, setSelectedModrinthVersionId] = useState('');
    const [modrinthProjectTab, setModrinthProjectTab] = useState('versions');
    const [selectedModrinthImageIndex, setSelectedModrinthImageIndex] = useState(0);
    const [modrinthDetailLoading, setModrinthDetailLoading] = useState(false);
    const [modrinthVersionGameFilter, setModrinthVersionGameFilter] = useState('');
    const [modrinthVersionLoaderFilter, setModrinthVersionLoaderFilter] = useState('');
    const [modrinthVersionReleaseFilter, setModrinthVersionReleaseFilter] = useState('');
    const [selectedModpackTarget, setSelectedModpackTarget] = useState('');
    const [authorSelectedVersions, setAuthorSelectedVersions] = useState(() => (Object.fromEntries(authorModpacks.map((pack) => [pack.id, pack.versions[0]?.fileId || 0]))));
    const [modpackCreateForm, setModpackCreateForm] = useState({
        name: '',
        versionId: '',
        loader: 'forge',
        loaderVersion: ''
    });
    const [modpackCreateLoaderVersions, setModpackCreateLoaderVersions] = useState([]);
    const [modpackCreateLoading, setModpackCreateLoading] = useState(false);
    const [modpackCreateLoaderLoading, setModpackCreateLoaderLoading] = useState(false);
    const [modpackCenterCategory, setModpackCenterCategory] = useState('overview');
    const [modpackCenterSearch, setModpackCenterSearch] = useState('');
    const [expandedModpacks, setExpandedModpacks] = useState(new Set());
    const [standaloneExpanded, setStandaloneExpanded] = useState(true);
    const [openAddonCategories, setOpenAddonCategories] = useState({});
    const [skinFile, setSkinFile] = useState(null);
    const [skinDataUrl, setSkinDataUrl] = useState(null);
    const [skinModel, setSkinModel] = useState('classic');
    const [profileSkinUrl, setProfileSkinUrl] = useState(defaultSteveSkinUrl);
    const [skinUploading, setSkinUploading] = useState(false);
    const [skinDeleting, setSkinDeleting] = useState(false);
    const [confirmDialog, setConfirmDialog] = useState(null);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const appRootRef = useRef(null);
    const themeReadyRef = useRef(false);
    const modrinthBrowserRef = useRef(null);
    const modrinthSearchInputRef = useRef(null);
    const fileInputRef = useRef(null);
    const skinReadRequestRef = useRef(0);
    const skinViewerContainerRef = useRef(null);
    const viewerRef = useRef(null);
    const viewerIdRef = useRef(0);
    const launcherLanguage = settings.language || 'ru';
    const launcherFontStyle = settings.fontStyle || 'classic';
    const ramOptions = useMemo(() => buildRamOptions(systemMemory?.totalGB || null, [settings.ram, ...profiles.map((profile) => profile.ram)]), [systemMemory?.totalGB, settings.ram, profiles]);
    const profileRamOptions = useMemo(() => [{ value: 'global', label: 'Как в настройках лаунчера' }, ...ramOptions], [ramOptions]);
    // Custom confirm dialog - doesn't steal focus like window.confirm
    const showConfirm = (message) => {
        return new Promise((resolve) => {
            setConfirmDialog({
                message,
                onConfirm: () => {
                    setConfirmDialog(null);
                    resolve(true);
                },
                onCancel: () => {
                    setConfirmDialog(null);
                    resolve(false);
                }
            });
        });
    };
    // Custom alert dialog - doesn't steal focus like window.alert
    const showAlert = (message) => {
        setConfirmDialog({
            message,
            onConfirm: () => setConfirmDialog(null)
        });
    };
    const activeProfile = useMemo(() => profiles.find((profile) => profile.id === selectedProfile), [profiles, selectedProfile]);
    const editingProfile = useMemo(() => profiles.find((profile) => profile.id === editingProfileId), [profiles, editingProfileId]);
    const modpackProfiles = useMemo(() => profiles.filter((profile) => Boolean(profile.modpackPath)), [profiles]);
    const selectedModpackProfile = useMemo(() => modpackProfiles.find((profile) => profile.id === selectedModpackTarget) || null, [modpackProfiles, selectedModpackTarget]);
    const versionSelectOptions = useMemo(() => versions
        .filter((version) => version.type === 'release')
        .slice(0, 160)
        .map((version) => ({ value: version.id, label: version.id })), [versions]);
    const modpackTargetOptions = useMemo(() => [
        { value: '', label: 'Выберите модпак' },
        ...modpackProfiles.map((profile) => ({
            value: profile.id,
            label: `${profile.name} • ${profile.versionId} • ${formatLoaderName(profile.loader, profile.loaderVersion)}`
        }))
    ], [modpackProfiles]);
    const isTargetedModrinthType = modrinthSearchType !== 'modpack';
    const effectiveModrinthVersion = isTargetedModrinthType && selectedModpackProfile
        ? selectedModpackProfile.versionId
        : modrinthSearchVersion;
    const effectiveModrinthLoader = isTargetedModrinthType && selectedModpackProfile
        ? (modrinthSearchType === 'mod'
            ? (selectedModpackProfile.loader === 'vanilla' ? '' : selectedModpackProfile.loader)
            : '')
        : modrinthSearchLoader;
    const selectedModrinthProjectType = selectedModrinthProject?.project_type || '';
    const modrinthVersionGameOptions = useMemo(() => {
        const values = new Set();
        selectedModrinthVersions.forEach((version) => {
            if (Array.isArray(version.game_versions)) {
                version.game_versions.forEach((item) => values.add(item));
            }
        });
        return Array.from(values).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    }, [selectedModrinthVersions]);
    const modrinthVersionLoaderOptions = useMemo(() => {
        const values = new Set();
        selectedModrinthVersions.forEach((version) => {
            if (Array.isArray(version.loaders)) {
                version.loaders.forEach((item) => values.add(item));
            }
        });
        return Array.from(values).sort((a, b) => a.localeCompare(b));
    }, [selectedModrinthVersions]);
    const filteredModrinthVersions = useMemo(() => {
        return selectedModrinthVersions.filter((version) => {
            const matchesGame = !modrinthVersionGameFilter || version.game_versions?.includes(modrinthVersionGameFilter);
            const matchesLoader = !modrinthVersionLoaderFilter || version.loaders?.includes(modrinthVersionLoaderFilter);
            const matchesRelease = !modrinthVersionReleaseFilter || version.version_type === modrinthVersionReleaseFilter;
            return matchesGame && matchesLoader && matchesRelease;
        });
    }, [selectedModrinthVersions, modrinthVersionGameFilter, modrinthVersionLoaderFilter, modrinthVersionReleaseFilter]);
    const selectedModrinthVersion = useMemo(() => selectedModrinthVersions.find((version) => version.id === selectedModrinthVersionId) || filteredModrinthVersions[0] || null, [selectedModrinthVersions, filteredModrinthVersions, selectedModrinthVersionId]);
    const selectedModrinthProjectImages = useMemo(() => getProjectGalleryImages(selectedModrinthProject), [selectedModrinthProject]);
    const selectedModrinthImage = selectedModrinthProjectImages[selectedModrinthImageIndex] || selectedModrinthProjectImages[0] || null;
    const latestRelease = useMemo(() => versions.find((version) => version.type === 'release') || null, [versions]);
    const dashboardNewsItems = newsItems;
    const launchCandidate = activeProfile || profiles[0] || null;
    const featuredVersionId = latestRelease?.id || installed[0]?.id || launchCandidate?.versionId || 'Загрузка релиза';
    const featuredProfile = useMemo(() => profiles.find((profile) => profile.versionId === featuredVersionId) || null, [profiles, featuredVersionId]);
    const featuredInstalled = installed.some((item) => item.id === featuredVersionId);
    const ramLabel = systemMemory ? `${systemMemory.totalGB} GB` : formatRamStat(settings.ram);
    const ramBarWidth = systemMemory ? '100%' : getRamStatWidth(settings.ram);
    const kuroBoostEnabled = settings.kuroBoost !== false;
    const setKuroBoost = (enabled) => {
        setSettings((current) => ({
            ...current,
            kuroBoost: enabled,
            kuroBoostPreset: 'ai'
        }));
        setStatus(enabled ? 'KuroBoost включён: профиль будет оптимизирован при запуске' : 'KuroBoost выключен');
    };
    const heroPrimaryDisabled = featuredVersionId === 'Загрузка релиза' || installingVersion === featuredVersionId || Boolean(featuredProfile && gameRunning);
    const heroPrimaryLabel = featuredProfile
        ? (gameRunning ? 'Игра запущена' : 'Играть')
        : featuredInstalled
            ? 'Создать профиль'
            : installingVersion === featuredVersionId
                ? 'Установка...'
                : 'Установить релиз';
    const profileSubtitle = featuredProfile
        ? `${featuredProfile.name} • ${formatLoaderName(featuredProfile.loader, featuredProfile.loaderVersion)}`
        : featuredInstalled
            ? 'Версия установлена, профиль ещё не создан'
            : 'Официальный актуальный релиз';
    const releaseDateLabel = latestRelease?.releaseTime ? `Релиз ${formatCompactDate(latestRelease.releaseTime, launcherLanguage)}` : 'Релиз загружается';
    const heroSlides = [
        {
            id: 'release',
            kicker: 'Рекомендуемо',
            title: featuredVersionId,
            body: latestRelease
                ? `Самый актуальный официальный релиз Minecraft: ${latestRelease.id}.`
                : 'Загружаем актуальный релиз Minecraft из списка версий.',
            image: heroReleaseArtwork,
            meta: [featuredInstalled ? 'Установлено' : 'Можно установить', profileSubtitle, releaseDateLabel],
            actions: [
                {
                    id: 'release-primary',
                    label: heroPrimaryLabel,
                    icon: featuredProfile ? 'play' : featuredInstalled ? 'profiles' : 'download',
                    variant: 'primary',
                    disabled: heroPrimaryDisabled,
                    onClick: () => {
                        if (featuredProfile) {
                            void launchProfile(featuredProfile);
                        }
                        else if (featuredInstalled) {
                            setActiveTab('Profiles');
                        }
                        else {
                            void installVersion(featuredVersionId);
                        }
                    }
                },
                {
                    id: 'release-versions',
                    label: 'Выбрать версию',
                    icon: 'versions',
                    variant: 'secondary',
                    onClick: () => {
                        setVersionSearch(featuredVersionId === 'Загрузка релиза' ? '' : featuredVersionId);
                        setActiveTab('Versions');
                    }
                },
                {
                    id: 'release-workshop',
                    label: 'Мастерская',
                    icon: 'mods',
                    variant: 'ghost',
                    onClick: () => setActiveTab('Mods')
                }
            ]
        },
        {
            id: 'workshop',
            kicker: 'Новости мастерской',
            title: 'Моды, шейдеры, ресурспаки',
            body: 'Собирайте модпаки, ставьте дополнения под выбранный профиль и держите контент разложенным по категориям.',
            image: heroWorkshopArtwork,
            meta: ['Модпаки', 'Шейдеры', 'Ресурспаки'],
            actions: [
                { id: 'workshop-open', label: 'Открыть мастерскую', icon: 'mods', variant: 'primary', onClick: () => setActiveTab('Mods') },
                { id: 'workshop-versions', label: 'Версии Minecraft', icon: 'versions', variant: 'secondary', onClick: () => setActiveTab('Versions') }
            ]
        },
        {
            id: 'profiles',
            kicker: 'Профили и скины',
            title: 'Своя сборка под каждый запуск',
            body: 'Отдельные настройки RAM, Java, загрузчика, fullscreen и скинов помогают быстро переключаться между сборками.',
            image: heroProfilesArtwork,
            meta: [`Профилей: ${profiles.length}`, 'Локальные скины', 'Настройки запуска'],
            actions: [
                { id: 'profiles-open', label: 'Мои профили', icon: 'profiles', variant: 'primary', onClick: () => setActiveTab('Profiles') },
                { id: 'profiles-skins', label: 'Скины', icon: 'skins', variant: 'secondary', onClick: () => setActiveTab('Skins') },
                { id: 'profiles-settings', label: 'Настройки', icon: 'settings', variant: 'ghost', onClick: () => setActiveTab('Settings') }
            ]
        },
        {
            id: 'boost',
            kicker: 'KuroBoost',
            title: 'Умная оптимизация профилей',
            body: 'KuroBoost подбирает RAM, JVM, игровые параметры и проверяет моды перед запуском под конкретный ПК.',
            image: heroBoostArtwork,
            meta: [kuroBoostEnabled ? 'Сейчас включён' : 'Можно включить', 'AI Optimized', 'Mod Check'],
            actions: [
                {
                    id: 'boost-toggle',
                    label: kuroBoostEnabled ? 'KuroBoost включён' : 'Включить KuroBoost',
                    icon: 'shield',
                    variant: 'primary',
                    onClick: () => {
                        setKuroBoost(true);
                    }
                },
                { id: 'boost-settings', label: 'Профили', icon: 'profiles', variant: 'secondary', onClick: () => setActiveTab('Profiles') }
            ]
        }
    ];
    const activeHeroSlide = heroSlides[activeHeroIndex] || heroSlides[0];
    const renderHeroContent = (slide, measurement = false) => (_jsxs(_Fragment, { children: [_jsx("span", { className: "hero-kicker", children: slide.kicker }), _jsx("h1", { children: slide.title }), _jsx("p", { children: slide.body }), _jsx("div", { className: "hero-meta-row", children: slide.meta.map((item) => _jsx("span", { children: item }, item)) }), _jsx("div", { className: "hero-actions", children: slide.actions.map((action) => (_jsxs("button", { className: `btn btn-${action.variant}`, disabled: measurement || action.disabled, tabIndex: measurement ? -1 : undefined, onClick: measurement ? undefined : action.onClick, children: [_jsx(Icon, { name: action.icon }), action.label] }, action.id))) })] }));
    const changeHeroSlide = (nextIndex) => {
        if (heroSlides.length < 1)
            return;
        setHeroAutoplayResetKey((key) => key + 1);
        setActiveHeroIndex((currentIndex) => {
            const resolvedIndex = typeof nextIndex === 'function' ? nextIndex(currentIndex) : nextIndex;
            return (resolvedIndex + heroSlides.length) % heroSlides.length;
        });
    };
    const launcherAvatar = normalizeAvatarDataUrl(settings.avatarDataUrl);
    const launcherProfileName = (settings.profileName || '').trim()
        || auth.name
        || (auth.loggedIn ? 'Пользователь' : 'Гость');
    const launcherProfileSubtitle = (settings.profileStatus || '').trim()
        || (auth.loggedIn ? auth.email : 'Не вошёл в систему');
    const userInitials = useMemo(() => {
        const source = launcherProfileName || auth.email || 'Гость';
        const normalized = source.replace(/@.*$/, '').split(/[^a-zA-Z0-9а-яА-Я]+/).filter(Boolean);
        const initials = normalized.slice(0, 2).map((part) => part[0].toUpperCase()).join('');
        return initials ? initials.slice(0, 2) : 'GU';
    }, [auth.email, launcherProfileName]);
    useEffect(() => {
        let alive = true;
        async function syncProfileSkin() {
            skinReadRequestRef.current++;
            setSkinFile(null);
            setSkinDataUrl(null);
            if (fileInputRef.current)
                fileInputRef.current.value = '';
            if (!activeProfile) {
                setSkinModel('classic');
                setProfileSkinUrl(defaultSteveSkinUrl);
                return;
            }
            setSkinModel(activeProfile.skin?.model === 'slim' ? 'slim' : 'classic');
            try {
                const url = await window.launcher.getSkinUrl(activeProfile.id);
                if (!alive)
                    return;
                if (url) {
                    setProfileSkinUrl(url);
                }
                else if (activeProfile.skin?.url) {
                    setProfileSkinUrl(activeProfile.skin.url);
                }
                else {
                    setProfileSkinUrl(defaultSteveSkinUrl);
                }
            }
            catch (e) {
                if (!alive)
                    return;
                if (activeProfile.skin?.url) {
                    setProfileSkinUrl(activeProfile.skin.url);
                }
                else {
                    setProfileSkinUrl(defaultSteveSkinUrl);
                }
            }
        }
        syncProfileSkin();
        return () => { alive = false; };
    }, [activeProfile, defaultSteveSkinUrl]);
    // Close user menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            const target = event.target;
            if (!target.closest('.user-section')) {
                setUserMenuOpen(false);
            }
        };
        if (userMenuOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }
    }, [userMenuOpen]);
    useEffect(() => {
        const currentId = ++viewerIdRef.current;
        let resizeObserver = null;
        if (activeTab === 'Skins' && skinViewerContainerRef.current) {
            const container = skinViewerContainerRef.current;
            const skinUrl = skinDataUrl || profileSkinUrl || defaultSteveSkinUrl;
            container.innerHTML = '';
            if (!skinUrl) {
                const hint = document.createElement('div');
                hint.className = 'hint';
                hint.textContent = 'Нет выбранного скина';
                container.appendChild(hint);
                return;
            }
            const initViewer = async () => {
                if (currentId !== viewerIdRef.current)
                    return;
                let viewer = null;
                try {
                    const mod = await import('skinview3d');
                    const SkinViewer = mod.SkinViewer || mod.default?.SkinViewer || mod.default;
                    if (!SkinViewer)
                        throw new Error('SkinViewer not found');
                    if (currentId !== viewerIdRef.current)
                        return;
                    const canvas = document.createElement('canvas');
                    canvas.className = 'skin-viewer-surface';
                    container.appendChild(canvas);
                    const getViewerSize = () => ({
                        width: Math.max(176, Math.round(container.clientWidth || 176)),
                        height: Math.max(240, Math.round(container.clientHeight || 300))
                    });
                    const initialSize = getViewerSize();
                    viewer = new SkinViewer({
                        canvas,
                        width: initialSize.width,
                        height: initialSize.height,
                        zoom: 0.9,
                        enableControls: true
                    });
                    viewer.controls.enableZoom = true;
                    viewer.controls.enablePan = false;
                    viewer.controls.minDistance = 28;
                    viewer.controls.maxDistance = 80;
                    await viewer.loadSkin(skinUrl, {
                        model: skinModel === 'slim' ? 'slim' : 'default'
                    });
                    viewer.resetCameraPose();
                    if (currentId !== viewerIdRef.current) {
                        viewer.dispose();
                        return;
                    }
                    viewerRef.current = viewer;
                    if (typeof ResizeObserver !== 'undefined') {
                        resizeObserver = new ResizeObserver(() => {
                            if (currentId !== viewerIdRef.current || !viewer || viewer.disposed)
                                return;
                            const nextSize = getViewerSize();
                            if (viewer.width !== nextSize.width || viewer.height !== nextSize.height) {
                                viewer.setSize(nextSize.width, nextSize.height);
                            }
                        });
                        resizeObserver.observe(container);
                    }
                }
                catch (e) {
                    if (currentId !== viewerIdRef.current)
                        return;
                    try {
                        if (viewer && typeof viewer.dispose === 'function')
                            viewer.dispose();
                    }
                    catch { }
                    container.innerHTML = '';
                    const img = document.createElement('img');
                    img.src = skinDataUrl || profileSkinUrl || defaultSteveSkinUrl;
                    img.style.width = '160px';
                    img.style.height = '320px';
                    img.style.objectFit = 'cover';
                    img.style.imageRendering = 'pixelated';
                    container.appendChild(img);
                }
            };
            initViewer();
        }
        return () => {
            resizeObserver?.disconnect();
            if (currentId === viewerIdRef.current) {
                if (skinViewerContainerRef.current) {
                    skinViewerContainerRef.current.innerHTML = '';
                }
                try {
                    if (viewerRef.current && typeof viewerRef.current.dispose === 'function') {
                        viewerRef.current.dispose();
                    }
                    else if (viewerRef.current && typeof viewerRef.current.destroy === 'function') {
                        viewerRef.current.destroy();
                    }
                }
                catch { }
                viewerRef.current = null;
            }
        };
    }, [activeTab, skinModel, skinDataUrl, profileSkinUrl, defaultSteveSkinUrl]);
    // Pagination logic with filtering and search
    const filteredVersions = versions.filter(v => {
        const matchesFilter = versionFilter === 'all' || v.type === versionFilter;
        const matchesSearch = versionSearch === '' || v.id.toLowerCase().includes(versionSearch.toLowerCase());
        return matchesFilter && matchesSearch;
    });
    const totalPages = Math.ceil(filteredVersions.length / versionsPerPage);
    const startIndex = (currentPage - 1) * versionsPerPage;
    const endIndex = startIndex + versionsPerPage;
    const currentVersions = filteredVersions.slice(startIndex, endIndex);
    async function loadMeta() {
        setStatus('Загрузка списка версий...');
        const manifest = await window.launcher.fetchVersionManifest();
        // Sort by release time, newest first
        const sortedVersions = manifest.sort((a, b) => new Date(b.releaseTime).getTime() - new Date(a.releaseTime).getTime());
        setVersions(sortedVersions);
        setStatus('Готово');
    }
    useEffect(() => {
        const wc = window.windowControls;
        if (!wc)
            return;
        wc.isMaximized().then((v) => setIsMaximized(Boolean(v))).catch(() => { });
        const listener = (_event, value) => setIsMaximized(Boolean(value));
        wc.onMaximizeChange(listener);
        return () => wc.removeMaximizeChange(listener);
    }, []);
    const handleMinimize = () => {
        ;
        window.windowControls?.minimize();
    };
    const handleToggleMax = async () => {
        try {
            const res = await window.windowControls?.toggleMaximize();
            setIsMaximized(Boolean(res));
        }
        catch { }
    };
    const handleClose = () => {
        ;
        window.windowControls?.close();
    };
    const createTitlebarMouseHandler = (action) => (event) => {
        if (event.button !== 0)
            return;
        action();
    };
    async function loadState() {
        const installedVersions = await window.launcher.getInstalledVersions();
        setInstalled(installedVersions);
        const storedProfiles = await window.launcher.getProfiles();
        const updatedProfiles = storedProfiles.map((p) => ({
            ...p,
            loader: p.loader || 'vanilla',
            loaderVersion: p.loaderVersion || '',
            ram: p.ram || 'global',
            javaPath: p.javaPath || defaultSettings.javaPath,
            username: p.username || '',
            fullscreenMode: p.fullscreenMode || 'global'
        }));
        setProfiles(updatedProfiles);
        const storedSettings = await window.launcher.getSettings();
        setSettings(normalizeSettings(storedSettings));
        try {
            const detectedMemory = await window.launcher.getSystemMemory();
            if (detectedMemory?.totalGB)
                setSystemMemory(detectedMemory);
        }
        catch (error) {
            console.warn('Не удалось определить системную память', error);
        }
        setSettingsLoaded(true);
        const authState = await window.launcher.getAuthState();
        setAuth(authState);
    }
    useEffect(() => {
        if (selectedProfile && !profiles.some((profile) => profile.id === selectedProfile)) {
            setSelectedProfile(null);
        }
        if (editingProfileId && !profiles.some((profile) => profile.id === editingProfileId)) {
            setEditingProfileId(null);
        }
        if (selectedModpackTarget && !profiles.some((profile) => profile.id === selectedModpackTarget && profile.modpackPath)) {
            setSelectedModpackTarget('');
        }
    }, [profiles, selectedProfile, editingProfileId, selectedModpackTarget]);
    useEffect(() => {
        let cancelled = false;
        async function loadCreateLoaderVersions() {
            setModpackCreateLoaderVersions([]);
            if (!modpackCreateForm.versionId || modpackCreateForm.loader === 'vanilla') {
                if (modpackCreateForm.loaderVersion) {
                    setModpackCreateForm((prev) => ({ ...prev, loaderVersion: '' }));
                }
                return;
            }
            setModpackCreateLoaderLoading(true);
            try {
                const versions = await window.launcher.getLoaderVersions(modpackCreateForm.versionId, modpackCreateForm.loader);
                if (cancelled)
                    return;
                const items = Array.isArray(versions)
                    ? versions
                        .map((item) => {
                        if (typeof item === 'string')
                            return { value: item, label: item };
                        if (item && typeof item === 'object') {
                            return { value: item.version || item.id || String(item), label: item.label || item.version || item.id || String(item) };
                        }
                        return null;
                    })
                        .filter((item) => Boolean(item))
                    : [];
                setModpackCreateLoaderVersions(items);
                setModpackCreateForm((prev) => {
                    if (prev.loaderVersion && items.some((item) => item.value === prev.loaderVersion))
                        return prev;
                    return { ...prev, loaderVersion: items[0]?.value || '' };
                });
            }
            catch (error) {
                if (!cancelled) {
                    setModpackCreateLoaderVersions([]);
                    setStatus(`Не удалось загрузить версии модлоадера: ${error?.message || 'проверьте соединение'}`);
                }
            }
            finally {
                if (!cancelled)
                    setModpackCreateLoaderLoading(false);
            }
        }
        loadCreateLoaderVersions();
        return () => {
            cancelled = true;
        };
    }, [modpackCreateForm.versionId, modpackCreateForm.loader]);
    async function fetchLoaderVersions(versionId, loader) {
        setAvailableLoaderVersions([]);
        if (!versionId || loader === 'vanilla') {
            return;
        }
        setLoaderVersionLoading(true);
        try {
            const versions = await window.launcher.getLoaderVersions(versionId, loader);
            const items = Array.isArray(versions)
                ? versions
                    .map((item) => {
                    if (typeof item === 'string') {
                        return { value: item, label: item };
                    }
                    if (item && typeof item === 'object') {
                        return { value: item.version || item.id || String(item), label: item.label || item.version || item.id || String(item) };
                    }
                    return null;
                })
                    .filter((item) => Boolean(item))
                : [];
            setAvailableLoaderVersions(items);
        }
        catch (error) {
            console.error('Ошибка загрузки версий загрузчика', error);
            setStatus(`Ошибка загрузки версий загрузчика: ${error?.message || 'проверьте соединение'}`);
            setAvailableLoaderVersions([]);
        }
        finally {
            setLoaderVersionLoading(false);
        }
    }
    useEffect(() => {
        loadMeta();
        loadState();
        loadInstalledAddons();
    }, []);
    async function loadModrinthState() {
        setModrinthLoading(true);
        try {
            const addons = await window.launcher.getInstalledModrinthAddons();
            setModrinthInstalledAddons(addons || []);
        }
        catch (error) {
            console.error('Modrinth addon load error', error);
        }
        finally {
            setModrinthLoading(false);
        }
    }
    async function searchModrinth(page = 1) {
        setModrinthLoading(true);
        setStatus('Поиск Modrinth...');
        setModrinthPage(page);
        try {
            const data = await window.launcher.searchModrinth(modrinthQuery, {
                version: effectiveModrinthVersion,
                loader: effectiveModrinthLoader,
                projectType: modrinthSearchType,
                page,
                pageSize: 20
            });
            setModrinthSearchResults(data.hits || []);
            setModrinthTotalHits(data.total_hits || 0);
            const targetText = selectedModpackProfile && isTargetedModrinthType ? ` для "${selectedModpackProfile.name}"` : '';
            setStatus(`Найдено ${data.hits?.length ?? 0} результатов${targetText} (${data.total_hits ?? 0} всего)`);
        }
        catch (error) {
            console.error('Modrinth search error', error);
            setStatus(`Ошибка поиска Modrinth: ${error?.message || 'проверьте соединение'}`);
            setModrinthSearchResults([]);
            setModrinthTotalHits(0);
        }
        finally {
            setModrinthLoading(false);
        }
    }
    function pickPreferredModrinthVersion(versionList, gameVersion = '', loader = '', releaseType = '') {
        return versionList.find((version) => {
            const matchesGame = !gameVersion || version.game_versions?.includes(gameVersion);
            const matchesLoader = !loader || version.loaders?.includes(loader);
            const matchesRelease = !releaseType || version.version_type === releaseType;
            return matchesGame && matchesLoader && matchesRelease;
        }) || versionList[0] || null;
    }
    async function openModrinthProject(item, refresh = true) {
        const projectId = getModrinthProjectId(item);
        if (!projectId)
            return;
        const sameProject = modrinthBrowserView === 'project' && getModrinthProjectId(selectedModrinthProject) === projectId;
        setModrinthBrowserView('project');
        setSelectedModrinthProject(item);
        setSelectedModrinthVersions([]);
        setSelectedModrinthVersionId('');
        if (!sameProject) {
            setModrinthProjectTab('versions');
            setSelectedModrinthImageIndex(0);
        }
        setModrinthDetailLoading(true);
        setStatus('Загрузка проекта Modrinth...');
        try {
            const [project, rawVersions] = await Promise.all([
                window.launcher.getModrinthProject(projectId, { refresh }),
                window.launcher.getModrinthVersions(projectId, { refresh })
            ]);
            const versionList = Array.isArray(rawVersions)
                ? [...rawVersions].sort((a, b) => new Date(b.date_published || 0).getTime() - new Date(a.date_published || 0).getTime())
                : [];
            const projectType = project?.project_type || item?.project_type || modrinthSearchType;
            const targetGame = projectType !== 'modpack' && selectedModpackProfile
                ? selectedModpackProfile.versionId
                : effectiveModrinthVersion;
            const targetLoader = projectType === 'mod' && selectedModpackProfile
                ? (selectedModpackProfile.loader === 'vanilla' ? '' : selectedModpackProfile.loader)
                : effectiveModrinthLoader;
            const safeGameFilter = targetGame && versionList.some((version) => version.game_versions?.includes(targetGame)) ? targetGame : '';
            const safeLoaderFilter = targetLoader && versionList.some((version) => version.loaders?.includes(targetLoader)) ? targetLoader : '';
            const preferred = pickPreferredModrinthVersion(versionList, safeGameFilter, safeLoaderFilter);
            setSelectedModrinthProject(project);
            setSelectedModrinthVersions(versionList);
            setModrinthVersionGameFilter(safeGameFilter);
            setModrinthVersionLoaderFilter(safeLoaderFilter);
            setModrinthVersionReleaseFilter('');
            setSelectedModrinthVersionId(preferred?.id || '');
            setStatus(`Открыт проект: ${project?.title || item?.title || projectId}`);
        }
        catch (error) {
            console.error('Modrinth project load error', error);
            setStatus(`Ошибка загрузки проекта Modrinth: ${error?.message || 'проверьте соединение'}`);
        }
        finally {
            setModrinthDetailLoading(false);
        }
    }
    function closeModrinthProject() {
        setModrinthBrowserView('search');
        setSelectedModrinthProject(null);
        setSelectedModrinthVersions([]);
        setSelectedModrinthVersionId('');
        setModrinthProjectTab('versions');
        setSelectedModrinthImageIndex(0);
        setModrinthVersionGameFilter('');
        setModrinthVersionLoaderFilter('');
        setModrinthVersionReleaseFilter('');
    }
    async function createCustomModpack() {
        if (!modpackCreateForm.name.trim()) {
            showAlert('Введите название модпака');
            return;
        }
        if (!modpackCreateForm.versionId) {
            showAlert('Выберите версию Minecraft для модпака');
            return;
        }
        if (modpackCreateForm.loader !== 'vanilla' && !modpackCreateForm.loaderVersion) {
            showAlert('Выберите версию модлоадера');
            return;
        }
        setModpackCreateLoading(true);
        setIsBusy(true);
        setStatus('Создание модпака...');
        try {
            const result = await window.launcher.createCustomModpack(modpackCreateForm);
            if (result?.profile) {
                setSelectedModpackTarget(result.profile.id);
                setSelectedProfile(result.profile.id);
                setStandaloneExpanded(false);
                setExpandedModpacks(new Set([getProfileModpackKey(result.profile)]));
                setModpackCreateForm({ name: '', versionId: '', loader: 'forge', loaderVersion: '' });
                await loadState();
                await loadInstalledAddons();
                setStatus(`Модпак "${result.profile.name}" создан`);
            }
        }
        catch (error) {
            console.error('Create modpack error', error);
            setStatus(`Ошибка создания модпака: ${error?.message || 'проверьте параметры'}`);
        }
        finally {
            setModpackCreateLoading(false);
            setIsBusy(false);
        }
    }
    async function installModrinthProject(item) {
        const projectId = item?.slug || item?.project_id || item?.id;
        const projectType = item?.project_type || modrinthSearchType;
        if (!projectId)
            return;
        if (projectType !== 'modpack' && !selectedModpackProfile) {
            showAlert('Выберите модпак, куда установить моды, ресурспаки или шейдеры');
            return;
        }
        setIsBusy(true);
        setStatus('Установка Modrinth проекта...');
        try {
            const installOptions = projectType === 'modpack'
                ? {
                    gameVersion: modrinthSearchVersion || undefined,
                    loader: modrinthSearchLoader || undefined
                }
                : {
                    targetProfileId: selectedModpackProfile?.id,
                    gameVersion: selectedModpackProfile?.versionId,
                    loader: selectedModpackProfile?.loader === 'vanilla' ? undefined : selectedModpackProfile?.loader
                };
            const result = await window.launcher.installModrinthProject(projectId, installOptions);
            if (result?.profile) {
                setStatus(`Модпак установлен. Профиль "${result.profile.name}" создан.`);
                await loadState();
                setSelectedModpackTarget(result.profile.id);
                setStandaloneExpanded(false);
                setExpandedModpacks(new Set([getProfileModpackKey(result.profile)]));
            }
            else {
                setStatus(`Установлено в "${selectedModpackProfile?.name || result?.targetProfile?.name || 'модпак'}"`);
            }
            await loadInstalledAddons();
        }
        catch (error) {
            console.error('Modrinth install error', error);
            setStatus(`Ошибка установки Modrinth: ${error?.message || 'проверьте лог'}`);
        }
        finally {
            setIsBusy(false);
        }
    }
    async function installSelectedModrinthVersion() {
        if (!selectedModrinthProject || !selectedModrinthVersion) {
            showAlert('Выберите версию для установки');
            return;
        }
        const projectId = getModrinthProjectId(selectedModrinthProject);
        const projectType = selectedModrinthProject.project_type || 'mod';
        if (!projectId)
            return;
        if (projectType !== 'modpack' && !selectedModpackProfile) {
            showAlert('Выберите модпак, куда установить мод, ресурспак или шейдер');
            return;
        }
        setIsBusy(true);
        setStatus(`Установка ${selectedModrinthVersion.version_number || selectedModrinthVersion.name}...`);
        try {
            const installOptions = projectType === 'modpack'
                ? {
                    versionId: selectedModrinthVersion.id,
                    gameVersion: modrinthVersionGameFilter || selectedModrinthVersion.game_versions?.[0],
                    loader: modrinthVersionLoaderFilter || selectedModrinthVersion.loaders?.[0]
                }
                : {
                    versionId: selectedModrinthVersion.id,
                    targetProfileId: selectedModpackProfile?.id,
                    gameVersion: selectedModpackProfile?.versionId,
                    loader: projectType === 'mod' && selectedModpackProfile?.loader !== 'vanilla' ? selectedModpackProfile?.loader : undefined
                };
            const result = await window.launcher.installModrinthProject(projectId, installOptions);
            if (result?.profile) {
                setStatus(`Модпак установлен. Профиль "${result.profile.name}" создан.`);
                await loadState();
                setSelectedModpackTarget(result.profile.id);
                setStandaloneExpanded(false);
                setExpandedModpacks(new Set([getProfileModpackKey(result.profile)]));
            }
            else {
                setStatus(`Установлено: ${selectedModrinthProject.title || projectId} ${selectedModrinthVersion.version_number || ''}`);
            }
            await loadInstalledAddons();
        }
        catch (error) {
            console.error('Modrinth version install error', error);
            setStatus(`Ошибка установки версии Modrinth: ${error?.message || 'проверьте лог'}`);
        }
        finally {
            setIsBusy(false);
        }
    }
    function getSelectedAuthorVersion(pack) {
        const selectedFileId = authorSelectedVersions[pack.id];
        return pack.versions.find((version) => version.fileId === selectedFileId) || pack.versions[0];
    }
    async function installAuthorModpack(pack, selectedVersion = getSelectedAuthorVersion(pack)) {
        if (!selectedVersion) {
            showAlert('Выберите версию NeverCraft для установки');
            return;
        }
        const versionLabel = getAuthorVersionShortLabel(selectedVersion);
        setIsBusy(true);
        setProgressInfo({ label: `Установка ${pack.title} ${versionLabel}...` });
        setStatus(`Установка ${pack.title} ${versionLabel}...`);
        try {
            const result = await window.launcher.installCurseForgeModpack(pack.projectId, {
                fileId: selectedVersion.fileId,
                title: `${pack.title} ${versionLabel}`.trim(),
                gameVersion: selectedVersion.gameVersion || pack.gameVersion,
                loader: pack.loader,
                sourceUrl: pack.url
            });
            if (result?.profile) {
                await loadState();
                await loadInstalledAddons();
                setSelectedProfile(result.profile.id);
                setSelectedModpackTarget(result.profile.id);
                setStandaloneExpanded(false);
                setExpandedModpacks(new Set([getProfileModpackKey(result.profile)]));
                setStatus(`Модпак "${result.profile.name}" установлен и готов к запуску`);
            }
        }
        catch (error) {
            console.error('Author modpack install error', error);
            setStatus(`Ошибка установки авторского модпака: ${error?.message || 'проверьте соединение'}`);
        }
        finally {
            setIsBusy(false);
            setProgressInfo(null);
        }
    }
    useEffect(() => {
        if (activeTab === 'Mods') {
            searchModrinth(1);
            loadInstalledAddons();
        }
    }, [activeTab, modrinthSearchType, effectiveModrinthLoader, effectiveModrinthVersion]);
    useEffect(() => {
        if (modrinthBrowserView !== 'project')
            return;
        if (filteredModrinthVersions.length === 0) {
            setSelectedModrinthVersionId('');
            return;
        }
        if (!filteredModrinthVersions.some((version) => version.id === selectedModrinthVersionId)) {
            setSelectedModrinthVersionId(filteredModrinthVersions[0].id);
        }
    }, [modrinthBrowserView, filteredModrinthVersions, selectedModrinthVersionId]);
    useEffect(() => {
        if (selectedModrinthImageIndex >= selectedModrinthProjectImages.length && selectedModrinthImageIndex !== 0) {
            setSelectedModrinthImageIndex(0);
        }
    }, [selectedModrinthProjectImages.length, selectedModrinthImageIndex]);
    useEffect(() => {
        if (modrinthBrowserView !== 'project' || !selectedModrinthProject || selectedModrinthProject.project_type === 'modpack' || !selectedModpackProfile)
            return;
        const nextGameFilter = selectedModpackProfile.versionId && modrinthVersionGameOptions.includes(selectedModpackProfile.versionId)
            ? selectedModpackProfile.versionId
            : '';
        const nextLoaderFilter = selectedModrinthProject.project_type === 'mod' && selectedModpackProfile.loader !== 'vanilla' && modrinthVersionLoaderOptions.includes(selectedModpackProfile.loader)
            ? selectedModpackProfile.loader
            : '';
        setModrinthVersionGameFilter(nextGameFilter);
        setModrinthVersionLoaderFilter(nextLoaderFilter);
    }, [modrinthBrowserView, selectedModrinthProject, selectedModpackProfile, modrinthVersionGameOptions, modrinthVersionLoaderOptions]);
    async function loadInstalledAddons() {
        try {
            const addons = await window.launcher.getInstalledModrinthAddons();
            setModrinthInstalledAddons(addons);
        }
        catch (error) {
            console.error('Failed to load installed addons:', error);
        }
    }
    function toggleModpackExpansion(modpackId) {
        if (expandedModpacks.has(modpackId)) {
            setExpandedModpacks(new Set());
        }
        else {
            setStandaloneExpanded(false);
            setExpandedModpacks(new Set([modpackId]));
        }
    }
    const organizedAddons = useMemo(() => {
        const modpacks = {};
        const standalone = createAddonBuckets();
        modpackProfiles.forEach((profile) => {
            const key = getProfileModpackKey(profile);
            if (!key)
                return;
            modpacks[key] = {
                key,
                title: profile.name,
                gameVersion: profile.versionId,
                loader: profile.loader,
                loaderVersion: profile.loaderVersion || '',
                categories: createAddonBuckets(),
                total: 0,
                profile
            };
        });
        modrinthInstalledAddons.forEach(addon => {
            const type = addon.type;
            if (!['mods', 'resourcepacks', 'shaderpacks'].includes(type))
                return;
            if (addon.origin?.modpackKey || addon.origin?.modpackId) {
                const key = addon.origin.modpackKey || `${addon.origin.modpackId}-${addon.origin.modpackVersion || 'latest'}`;
                if (!modpacks[key]) {
                    modpacks[key] = {
                        key,
                        title: addon.origin.projectTitle || addon.origin.modpackId || 'Modpack',
                        gameVersion: addon.origin.gameVersion || '',
                        loader: addon.origin.detectedLoader || 'vanilla',
                        loaderVersion: addon.origin.loaderVersion || '',
                        categories: createAddonBuckets(),
                        total: 0,
                        profile: null
                    };
                }
                modpacks[key].categories[type].push(addon);
                modpacks[key].total += 1;
            }
            else {
                standalone[type].push(addon);
            }
        });
        const standaloneTotal = Object.values(standalone).reduce((sum, items) => sum + items.length, 0);
        return { modpacks, standalone, standaloneTotal };
    }, [modrinthInstalledAddons, modpackProfiles]);
    const selectedModpackKey = useMemo(() => getProfileModpackKey(selectedModpackProfile), [selectedModpackProfile]);
    const selectedModpackCenter = useMemo(() => {
        if (!selectedModpackProfile)
            return null;
        const existingPack = selectedModpackKey ? organizedAddons.modpacks[selectedModpackKey] : null;
        if (existingPack)
            return existingPack;
        return {
            key: selectedModpackKey || selectedModpackProfile.id,
            title: selectedModpackProfile.name,
            gameVersion: selectedModpackProfile.versionId,
            loader: selectedModpackProfile.loader,
            loaderVersion: selectedModpackProfile.loaderVersion || '',
            categories: createAddonBuckets(),
            total: 0,
            profile: selectedModpackProfile
        };
    }, [organizedAddons.modpacks, selectedModpackKey, selectedModpackProfile]);
    const selectedModpackStats = useMemo(() => {
        const categories = selectedModpackCenter?.categories || createAddonBuckets();
        const addons = Object.values(categories).flat();
        const enabled = addons.filter((addon) => addon.enabled).length;
        return {
            total: addons.length,
            enabled,
            disabled: addons.length - enabled,
            mods: categories.mods.length,
            resourcepacks: categories.resourcepacks.length,
            shaderpacks: categories.shaderpacks.length
        };
    }, [selectedModpackCenter]);
    const selectedModpackSearchResults = useMemo(() => {
        const query = modpackCenterSearch.trim().toLowerCase();
        if (!query || !selectedModpackCenter)
            return [];
        const categories = selectedModpackCenter.categories || createAddonBuckets();
        return Object.values(categories)
            .flat()
            .filter((addon) => {
            const searchable = [
                addon.name,
                addon.path,
                addon.type,
                formatAddonType(addon.type),
                addon.origin?.projectTitle,
                addon.origin?.modpackId
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return searchable.includes(query);
        });
    }, [modpackCenterSearch, selectedModpackCenter]);
    async function deleteModpack(modpackKey, modpackTitle) {
        if (await showConfirm(`Удалить модпак "${modpackTitle}" и все его дополнения?`)) {
            try {
                await window.launcher.deleteModpackDirectory(modpackKey);
                await loadInstalledAddons();
                await loadState();
            }
            catch (error) {
                console.error('Failed to delete modpack:', error);
            }
        }
    }
    async function deleteAllStandalone() {
        if (await showConfirm('Удалить все отдельные дополнения?')) {
            try {
                // Delete all standalone addons
                for (const addon of Object.values(organizedAddons.standalone).flat()) {
                    await window.launcher.deleteInstalledAddon(addon.type, addon.name, addon.path);
                }
                await loadInstalledAddons(); // Reload to get updated state
            }
            catch (error) {
                console.error('Failed to delete standalone addons:', error);
            }
        }
    }
    async function toggleAddon(addon) {
        setStatus(`${addon.enabled ? 'Отключение' : 'Включение'} ${addon.name}...`);
        try {
            await window.launcher.toggleInstalledAddon(addon.type, addon.name, !addon.enabled, addon.path);
            await loadInstalledAddons(); // Reload to get updated state
            setStatus(`${addon.name}: ${addon.enabled ? 'отключено' : 'включено'}`);
        }
        catch (error) {
            console.error('Failed to toggle addon:', error);
            setStatus(`Ошибка изменения дополнения: ${error?.message || 'проверьте доступ'}`);
        }
    }
    async function deleteAddon(addon) {
        if (await showConfirm(`Удалить ${addon.name}?`)) {
            setStatus(`Удаление ${addon.name}...`);
            try {
                await window.launcher.deleteInstalledAddon(addon.type, addon.name, addon.path);
                await loadInstalledAddons(); // Reload to get updated state
                setStatus(`Дополнение ${addon.name} удалено`);
            }
            catch (error) {
                console.error('Failed to delete addon:', error);
                setStatus(`Ошибка удаления дополнения: ${error?.message || 'проверьте доступ'}`);
            }
        }
    }
    function openSelectedModpackProfile() {
        if (!selectedModpackProfile)
            return;
        setSelectedProfile(selectedModpackProfile.id);
        setEditingProfileId(selectedModpackProfile.id);
        setActiveTab('Profiles');
    }
    function focusModpackAddonSearch() {
        const targetType = modpackCenterCategory === 'resourcepacks'
            ? 'resourcepack'
            : modpackCenterCategory === 'shaderpacks'
                ? 'shader'
                : 'mod';
        setModrinthBrowserView('search');
        setModrinthSearchType(targetType);
        setStatus('Браузер Modrinth готов к поиску дополнений');
        window.setTimeout(() => {
            modrinthBrowserRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            window.setTimeout(() => {
                modrinthSearchInputRef.current?.focus();
            }, 220);
        }, 40);
    }
    function renderModpackCenterAddonList(categoryKey, addons, emptyTitle, emptyHint = 'Найдите дополнения в Modrinth и установите их в выбранную сборку.') {
        const categoryIcon = categoryKey === 'all' ? 'search' : getAddonCategoryIcon(categoryKey);
        return (_jsxs("div", { className: "modpack-center-addon-list", role: "list", children: [addons.length === 0 && (_jsxs("div", { className: "modpack-center-empty-state compact", children: [_jsx(Icon, { name: categoryIcon }), _jsx("strong", { children: emptyTitle || (categoryKey === 'all' ? 'Ничего не найдено в сборке.' : addonCategoryEmptyMessages[categoryKey]) }), _jsx("span", { children: emptyHint })] })), addons.map((addon) => (_jsxs("div", { className: "modpack-center-addon-row", role: "listitem", children: [_jsx("div", { className: "modpack-center-addon-icon", children: _jsx(Icon, { name: getAddonCategoryIcon(addon.type) }) }), _jsxs("div", { className: "modpack-center-addon-main", children: [_jsx("strong", { children: addon.name }), _jsxs("span", { children: [_jsx("span", { children: formatAddonType(addon.type) }), _jsx("span", { "aria-hidden": "true", children: " \u2022 " }), _jsx("span", { className: addon.enabled ? 'modpack-center-addon-state enabled' : 'modpack-center-addon-state disabled', children: addon.enabled ? 'Включено' : 'Отключено' })] })] }), _jsxs("div", { className: "modpack-center-addon-actions", children: [_jsx("button", { className: "outline-button", onClick: () => toggleAddon(addon), disabled: isBusy, children: addon.enabled ? 'Отключить' : 'Включить' }), _jsx("button", { className: "outline-button delete-button", onClick: () => deleteAddon(addon), disabled: isBusy, children: "\u0423\u0434\u0430\u043B\u0438\u0442\u044C" })] })] }, addon.id || addon.path || addon.name)))] }));
    }
    function renderAddonCategory(scopeKey, categoryKey, addons, defaultCategory) {
        const hasStoredCategory = Object.prototype.hasOwnProperty.call(openAddonCategories, scopeKey);
        const openCategory = hasStoredCategory ? openAddonCategories[scopeKey] : defaultCategory;
        const isOpen = openCategory === categoryKey;
        return (_jsxs("div", { className: `addon-category ${isOpen ? 'open' : ''}`, children: [_jsxs("button", { type: "button", className: "addon-category-header", onClick: () => {
                        setOpenAddonCategories((prev) => ({
                            ...prev,
                            [scopeKey]: isOpen ? '' : categoryKey
                        }));
                    }, children: [_jsxs("span", { className: "addon-category-title", children: [_jsx("span", { className: "addon-category-chevron", children: isOpen ? '▾' : '▸' }), addonCategoryLabels[categoryKey]] }), _jsx("span", { className: "addon-category-count", children: addons.length })] }), isOpen && (_jsxs("div", { className: "addon-category-list", children: [addons.length === 0 && _jsx("div", { className: "addon-empty", children: "\u041F\u0443\u0441\u0442\u043E" }), addons.map((addon) => (_jsxs("div", { className: "installed-item addon-row", children: [_jsxs("div", { className: "addon-row-main", children: [_jsx("span", { children: addon.name }), _jsxs("span", { children: [formatAddonType(addon.type), " \u2022 ", addon.enabled ? 'Включен' : 'Отключен'] })] }), _jsxs("div", { className: "addon-row-actions", children: [_jsx("button", { className: "outline-button", onClick: () => toggleAddon(addon), children: addon.enabled ? 'Отключить' : 'Включить' }), _jsx("button", { className: "outline-button delete-button", onClick: () => deleteAddon(addon), children: "\u0423\u0434\u0430\u043B\u0438\u0442\u044C" })] })] }, addon.id)))] }))] }, categoryKey));
    }
    useEffect(() => {
        if (activeTab === 'Versions') {
            setCurrentPage(1);
        }
    }, [activeTab, versionFilter, versionSearch]);
    useEffect(() => {
        const installProgressListener = (_event, data) => reportProgress(data);
        window.launcher.onInstallProgress(installProgressListener);
        return () => window.launcher.removeInstallProgress(installProgressListener);
    }, [reportProgress]);
    useEffect(() => {
        const launchProgressListener = (_event, data) => {
            reportProgress(data);
            if (data.gameExited || data.phase === 'error' || data.tone === 'error') {
                launchLifecycleRef.current = 'exited';
                setGameRunning(false);
            }
            else if (data.gameStarted) {
                launchLifecycleRef.current = 'running';
                setGameRunning(true);
            }
        };
        window.launcher.onLaunchProgress(launchProgressListener);
        return () => window.launcher.removeLaunchProgress(launchProgressListener);
    }, [reportProgress]);
    async function installVersion(versionId) {
        setInstallingVersion(versionId);
        setIsBusy(true);
        setProgressInfo({ label: `Установка версии ${versionId}...` });
        setStatus(`Установка версии ${versionId}...`);
        try {
            await window.launcher.installVersion(versionId);
            await loadState();
            setStatus(`Версия ${versionId} установлена`);
            setProgressInfo(null);
        }
        catch (error) {
            console.error('Install error', error);
            setStatus(`Ошибка установки: ${error?.message || 'проверьте соединение и путь'}`);
            setProgressInfo(null);
        }
        finally {
            setInstallingVersion(null);
            setIsBusy(false);
        }
    }
    async function deleteInstalledVersion(versionId) {
        const confirmed = await showConfirm(`Удалить установленную версию ${versionId}?`);
        if (!confirmed)
            return;
        try {
            setIsBusy(true);
            setProgressInfo({ label: `Удаление версии ${versionId}...` });
            await window.launcher.deleteInstalledVersion(versionId);
            await loadState();
            setStatus(`Версия ${versionId} удалена`);
            setProgressInfo(null);
        }
        catch (error) {
            console.error('Delete installed version error', error);
            setStatus(`Ошибка удаления версии: ${error?.message || 'проверьте доступ'}`);
            setProgressInfo(null);
        }
        finally {
            setIsBusy(false);
        }
    }
    async function saveNewProfile(profileData) {
        if (!profileData.name || !profileData.versionId) {
            setStatus('Введите имя и выберите версию профиля');
            return;
        }
        await window.launcher.saveProfile({ ...profileData, username: '', id: `${Date.now()}` });
        setStatus('Профиль сохранён');
        setProfileFormResetTrigger((k) => k + 1);
        await loadState();
    }
    async function saveProfileSettings(profileData) {
        if (!editingProfile)
            return;
        const nextProfile = {
            ...editingProfile,
            ...profileData,
            id: editingProfile.id,
            username: '',
            modpackPath: editingProfile.modpackPath,
            skin: editingProfile.skin
        };
        await window.launcher.saveProfile(nextProfile);
        setStatus(`Настройки профиля "${nextProfile.name}" сохранены`);
        await loadState();
    }
    async function launchProfile(profile) {
        launchLifecycleRef.current = 'preparing';
        setIsBusy(true);
        setProgressInfo({ label: `Запуск ${profile.name}...` });
        setStatus(`Запуск ${profile.name}...`);
        try {
            await window.launcher.launchProfile(profile.id, launcherProfileName);
            if (!hasLaunchExited()) {
                setGameRunning(true);
                setStatus(`Игра запущена: ${profile.name}`);
                setProgressInfo(null);
            }
        }
        catch (error) {
            console.error('Launch error', error);
            launchLifecycleRef.current = 'exited';
            setGameRunning(false);
            setStatus(`Ошибка запуска: ${error?.message || 'проверьте Java и установку версии'}`);
            setProgressInfo(null);
        }
        finally {
            setIsBusy(false);
        }
    }
    async function deleteProfile(profileId) {
        const confirmed = await showConfirm('Удалить профиль? Это действие необратимо.');
        if (!confirmed)
            return;
        try {
            await window.launcher.deleteProfile(profileId);
            setStatus('Профиль удалён');
            // Clear selected profile if it was deleted
            if (selectedProfile === profileId) {
                setSelectedProfile(null);
            }
            if (editingProfileId === profileId) {
                setEditingProfileId(null);
            }
            // Trigger form reset
            setProfileFormResetTrigger(k => k + 1);
            // Reload state after form reset
            await loadState();
        }
        catch (error) {
            console.error('Delete profile error', error);
            setStatus(`Ошибка удаления профиля: ${error?.message || 'проверьте доступ'}`);
        }
    }
    async function handleDeleteSkin() {
        if (!selectedProfile || skinUploading || skinDeleting)
            return;
        const profileId = selectedProfile;
        const profile = profiles.find(item => item.id === profileId);
        if (!profile)
            return;
        const sharedFolder = profiles.some(other => other.id !== profileId && (other.modpackPath || '') === (profile.modpackPath || ''));
        const message = translateUiText('Удалить скин и CustomSkinLoader из папки этого профиля? Мод больше не будет устанавливаться автоматически.', launcherLanguage)
            + (sharedFolder ? ` ${translateUiText('Другие профили с этой же папкой игры тоже останутся без мода.', launcherLanguage)}` : '');
        if (!await showConfirm(message))
            return;
        setSkinDeleting(true);
        try {
            const result = await window.launcher.deleteSkin(profileId);
            if (!result.ok) {
                showAlert(result.error === 'game_running' ? 'Закройте Minecraft перед удалением скина.' : 'Не удалось удалить скин. Закройте Minecraft и попробуйте снова.');
            }
            else {
                setStatus('Скин и мод удалены. Автоустановка CustomSkinLoader отключена.');
            }
            await loadState();
            if (result.ok) {
                setSkinFile(null);
                setSkinDataUrl(null);
                setSkinModel('classic');
                setProfileSkinUrl(defaultSteveSkinUrl);
                if (fileInputRef.current)
                    fileInputRef.current.value = '';
            }
        }
        catch (error) {
            console.error('Delete skin error', error);
            showAlert('Не удалось удалить скин. Закройте Minecraft и попробуйте снова.');
        }
        finally {
            setSkinDeleting(false);
        }
    }
    async function handleLogin() {
        if (authBusy)
            return;
        setAuthBusy(true);
        try {
            const result = registerMode
                ? await window.launcher.registerUser(loginState.email, loginState.password)
                : await window.launcher.loginUser(loginState.email, loginState.password);
            if (result.ok) {
                setAuth(await window.launcher.getAuthState());
                setLoginState((current) => ({ ...current, password: '' }));
                setRegisterMode(false);
            }
            setStatus(result.message, result.ok ? 'success' : 'error');
        }
        catch {
            setStatus('Ошибка входа', 'error');
        }
        finally {
            setAuthBusy(false);
        }
    }
    async function handleLogout() {
        if (authBusy)
            return;
        setAuthBusy(true);
        try {
            await window.launcher.logoutUser();
            setAuth(await window.launcher.getAuthState());
            setLoginState((current) => ({ ...current, password: '' }));
            setStatus('Вы вышли из аккаунта');
        }
        catch {
            setStatus('Ошибка выхода из аккаунта', 'error');
        }
        finally {
            setAuthBusy(false);
        }
    }
    function handleAvatarUpload(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file)
            return;
        if (!file.type.startsWith('image/')) {
            showAlert('Выберите изображение для аватарки.');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            showAlert('Аватарка должна быть меньше 2 МБ.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const result = typeof reader.result === 'string' ? reader.result : '';
            if (!result.startsWith('data:image/')) {
                showAlert('Не удалось прочитать изображение.');
                return;
            }
            setSettings((current) => ({ ...current, avatarDataUrl: result }));
            setStatus('Аватар профиля обновлён');
        };
        reader.onerror = () => {
            showAlert('Не удалось загрузить аватарку.');
        };
        reader.readAsDataURL(file);
    }
    async function handleSaveSettings() {
        const normalizedSettings = normalizeSettings(settings);
        setSettings(normalizedSettings);
        await window.launcher.saveSettings(normalizedSettings);
        setStatus('Настройки сохранены');
    }
    async function handleOpenGameFolder() {
        try {
            const result = await window.launcher.openGameFolder();
            if (!result?.ok) {
                showAlert(`Не удалось открыть папку игры: ${result?.error || 'проверьте доступ'}`);
                return;
            }
            setStatus('Папка игры открыта');
        }
        catch (error) {
            showAlert(`Не удалось открыть папку игры: ${error?.message || 'проверьте доступ'}`);
        }
    }
    useEffect(() => {
        if (!settingsLoaded)
            return;
        void window.launcher.saveSettings(normalizeSettings(settings)).catch((error) => {
            console.error('Ошибка автосохранения настроек', error);
        });
    }, [settings, settingsLoaded]);
    async function handleOpenProfileFolder(profileId) {
        try {
            const result = await window.launcher.openProfileFolder(profileId);
            if (!result?.ok) {
                showAlert('Не удалось открыть папку профиля');
                return;
            }
            setStatus('Папка профиля открыта');
        }
        catch {
            showAlert('Не удалось открыть папку профиля');
        }
    }
    const themeClass = settings.theme === 'light' ? 'theme-light' : 'theme-dark';
    const accentColor = normalizeAccent(settings.accent);
    useEffect(() => {
        let transitionTimer = 0;
        try {
            const { body } = document;
            const shouldAnimateTheme = themeReadyRef.current;
            if (shouldAnimateTheme) {
                body.classList.add('theme-soft-switch');
            }
            body.classList.remove('theme-light', 'theme-dark');
            body.classList.add(themeClass);
            body.setAttribute('data-accent', accentColor);
            body.setAttribute('data-font', launcherFontStyle);
            document.documentElement.lang = launcherLanguage;
            themeReadyRef.current = true;
            if (shouldAnimateTheme) {
                transitionTimer = window.setTimeout(() => {
                    body.classList.remove('theme-soft-switch');
                }, 1040);
            }
        }
        catch (e) { }
        return () => {
            if (transitionTimer)
                window.clearTimeout(transitionTimer);
            try {
                document.body.classList.remove('theme-soft-switch');
                document.body.classList.remove(themeClass);
                document.body.removeAttribute('data-font');
            }
            catch (e) { }
        };
    }, [themeClass, accentColor, launcherFontStyle, launcherLanguage]);
    useEffect(() => {
        const root = appRootRef.current;
        if (!root)
            return;
        let frame = window.requestAnimationFrame(() => translateLauncherDom(root, launcherLanguage));
        const observer = new MutationObserver(() => {
            window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(() => translateLauncherDom(root, launcherLanguage));
        });
        observer.observe(root, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['placeholder', 'title', 'aria-label']
        });
        return () => {
            window.cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [launcherLanguage, activeTab, status, progressInfo, confirmDialog]);
    useEffect(() => {
        try {
            window.localStorage.setItem('kuroBoost', kuroBoostEnabled ? 'on' : 'off');
        }
        catch (e) { }
    }, [kuroBoostEnabled]);
    useEffect(() => {
        if (activeHeroIndex >= heroSlides.length) {
            setActiveHeroIndex(0);
        }
    }, [activeHeroIndex, heroSlides.length]);
    useEffect(() => {
        if (activeTab !== 'Dashboard' || heroSlides.length < 2)
            return;
        const timer = window.setTimeout(() => {
            setActiveHeroIndex((index) => (index + 1) % heroSlides.length);
        }, 6500);
        return () => window.clearTimeout(timer);
    }, [activeTab, activeHeroIndex, heroAutoplayResetKey, heroSlides.length]);
    return (_jsxs("div", { className: "app-shell", ref: appRootRef, children: [_jsx("div", { className: "live-bg" }), _jsx("div", { className: "noise-overlay" }), _jsxs("div", { className: "titlebar", children: [_jsx("div", { className: "titlebar-title", children: "KuroLauncher" }), _jsxs("div", { className: "titlebar-controls", children: [_jsx("button", { type: "button", className: "titlebar-btn", onMouseUp: createTitlebarMouseHandler(handleMinimize), "aria-label": "Minimize", children: _jsx("svg", { viewBox: "0 0 12 2", xmlns: "http://www.w3.org/2000/svg", fill: "none", children: _jsx("rect", { x: "0", y: "0", width: "12", height: "2", rx: "1", fill: "currentColor" }) }) }), _jsx("button", { type: "button", className: "titlebar-btn", onMouseUp: createTitlebarMouseHandler(() => {
                                    void handleToggleMax();
                                }), "aria-label": "Maximize", children: isMaximized ? (_jsxs("svg", { viewBox: "0 0 24 24", xmlns: "http://www.w3.org/2000/svg", fill: "none", children: [_jsx("rect", { x: "3", y: "6", width: "14", height: "12", stroke: "currentColor", strokeWidth: "1.6", rx: "1" }), _jsx("path", { d: "M7 6V4h10v10h-2", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" })] })) : (_jsx("svg", { viewBox: "0 0 24 24", xmlns: "http://www.w3.org/2000/svg", fill: "none", children: _jsx("rect", { x: "4", y: "4", width: "16", height: "16", stroke: "currentColor", strokeWidth: "1.6", rx: "1" }) })) }), _jsx("button", { type: "button", className: "titlebar-btn", onMouseUp: createTitlebarMouseHandler(handleClose), "aria-label": "Close", children: _jsx("svg", { viewBox: "0 0 24 24", xmlns: "http://www.w3.org/2000/svg", fill: "none", children: _jsx("path", { d: "M4 4l16 16M20 4L4 20", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }) }) })] })] }), _jsxs("aside", { className: "launcher-sidebar glass-panel", children: [_jsxs("div", { className: "sidebar-brand", children: [_jsx("img", { src: logoIcon, alt: "KuroLauncher", className: "sidebar-logo", width: "52", height: "52" }), _jsxs("div", { className: "sidebar-brand-copy", children: [_jsx("div", { className: "sidebar-title", children: "KuroLauncher" }), _jsxs("div", { className: "sidebar-version", children: ["v", APP_VERSION] })] })] }), _jsx("nav", { className: "nav-bar", "aria-label": "\u0413\u043B\u0430\u0432\u043D\u0430\u044F \u043D\u0430\u0432\u0438\u0433\u0430\u0446\u0438\u044F", children: tabs.map((tab) => (_jsxs("button", { className: `nav-button ${activeTab === tab.id ? 'active' : ''}`, onClick: () => setActiveTab(tab.id), "aria-label": tab.label, children: [_jsx(Icon, { name: tab.icon }), _jsx("span", { children: tab.label })] }, tab.id))) }), _jsx("div", { className: "sidebar-spacer" }), _jsxs("div", { className: "sidebar-profile-card", children: [_jsxs("div", { className: "sidebar-profile-main", children: [_jsx("button", { className: `user-avatar ${launcherAvatar ? 'has-image' : ''}`, onClick: () => setActiveTab('Settings'), "aria-label": "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u043F\u0440\u043E\u0444\u0438\u043B\u044F", children: launcherAvatar ? _jsx("img", { src: launcherAvatar, alt: "" }) : userInitials }), _jsxs("div", { className: "user-info", children: [_jsx("div", { className: "user-name", children: launcherProfileName }), _jsx("div", { className: "user-email", children: launcherProfileSubtitle })] })] }), auth.loggedIn ? (_jsx("button", { className: "outline-button sidebar-wide-button", onClick: handleLogout, children: "\u0412\u044B\u0439\u0442\u0438" })) : (_jsxs("button", { className: "outline-button sidebar-wide-button", onClick: () => setActiveTab('Settings'), children: [_jsx(Icon, { name: "user" }), "\u0412\u043E\u0439\u0442\u0438"] }))] }), _jsxs("button", { type: "button", className: `boost-card ${kuroBoostEnabled ? 'active' : ''}`, onClick: () => setKuroBoost(!kuroBoostEnabled), "aria-pressed": kuroBoostEnabled, title: "KuroBoost \u043E\u043F\u0442\u0438\u043C\u0438\u0437\u0438\u0440\u0443\u0435\u0442 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u044B Minecraft \u0438 Java \u043F\u0435\u0440\u0435\u0434 \u0437\u0430\u043F\u0443\u0441\u043A\u043E\u043C \u043F\u0440\u043E\u0444\u0438\u043B\u044F.", children: [_jsxs("div", { className: "boost-head", children: [_jsx(Icon, { name: "shield" }), _jsxs("div", { children: [_jsx("div", { className: "boost-title", children: "KuroBoost" }), _jsx("div", { className: "boost-text", children: "AI-\u043F\u0440\u043E\u0444\u0438\u043B\u044C \u0437\u0430\u043F\u0443\u0441\u043A\u0430" })] })] }), _jsxs("div", { className: "boost-toggle", children: [_jsx("span", { children: kuroBoostEnabled ? 'Вкл' : 'Выкл' }), _jsx("span", { className: `toggle-pill ${kuroBoostEnabled ? 'active' : ''}`, children: _jsx("span", { className: "toggle-thumb" }) })] })] })] }), _jsxs("div", { className: "workspace-shell", children: [_jsxs("div", { className: "header glass-panel", children: [_jsx("div", { className: "header-left", children: _jsxs("div", { className: `header-status tone-${statusTone} ${isBusy ? 'loading' : ''}`, title: status, role: "status", children: [_jsx("span", { className: "status-dot" }), _jsx("span", { className: "header-status-text", children: status })] }) }), _jsxs("label", { className: "top-search", children: [_jsx(Icon, { name: "search" }), _jsx("input", { value: versionSearch, onChange: (e) => {
                                            setVersionSearch(e.target.value);
                                            setCurrentPage(1);
                                            setActiveTab('Versions');
                                        }, placeholder: "\u041F\u043E\u0438\u0441\u043A \u0432\u0435\u0440\u0441\u0438\u0438..." })] }), _jsx(Notifications, { language: launcherLanguage, onError: showAlert })] }), progressInfo && (isBusy || statusTone === 'error') && (_jsxs("div", { className: `progress-panel tone-${statusTone}`, role: statusTone === 'error' ? 'alert' : 'status', children: [_jsx("div", { className: "progress-label", children: progressInfo.label }), isBusy && _jsx("div", { className: "progress-bar", children: _jsx("div", { className: "progress-bar-fill", style: { width: progressInfo.total ? `${Math.min(100, Math.round((progressInfo.current ?? 0) / progressInfo.total * 100))}%` : '100%' } }) })] })), _jsxs("main", { className: `content ${activeTab === 'Settings' ? 'settings-content' : ''}`, children: [activeTab === 'Skins' && (_jsx("section", { className: "skins-grid", children: _jsxs("div", { className: "panel large skins-panel", children: [_jsx("div", { className: "panel-title", children: "\u0421\u043A\u0438\u043D\u044B" }), _jsxs("div", { className: "form-grid skins-form-grid", children: [_jsxs("label", { className: "skin-profile-field", children: ["\u041F\u0440\u043E\u0444\u0438\u043B\u044C", _jsx("div", { children: _jsx(CustomSelect, { options: [{ value: '', label: 'Выберите профиль' }, ...profiles.map(p => ({ value: p.id, label: p.name || p.id }))], value: selectedProfile || '', disabled: skinUploading || skinDeleting, onChange: (val) => setSelectedProfile(val), placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043F\u0440\u043E\u0444\u0438\u043B\u044C" }) })] }), _jsxs("fieldset", { className: "skin-model-field", children: [_jsx("legend", { children: "\u041C\u043E\u0434\u0435\u043B\u044C" }), _jsxs("div", { className: "skin-model-options", children: [_jsxs("label", { className: skinModel === 'classic' ? 'selected' : '', children: [_jsx("input", { type: "radio", name: "skinModel", checked: skinModel === 'classic', disabled: skinUploading || skinDeleting, onChange: () => setSkinModel('classic') }), _jsx("span", { children: "\u041E\u0431\u044B\u0447\u043D\u044B\u0439" })] }), _jsxs("label", { className: skinModel === 'slim' ? 'selected' : '', children: [_jsx("input", { type: "radio", name: "skinModel", checked: skinModel === 'slim', disabled: skinUploading || skinDeleting, onChange: () => setSkinModel('slim') }), _jsx("span", { children: "\u0421\u043B\u0438\u043C" })] })] })] }), _jsxs("label", { className: "skin-upload-field", children: ["\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0441\u043A\u0438\u043D (PNG)", _jsxs("div", { className: "skin-file-row", children: [_jsx("input", { ref: fileInputRef, type: "file", accept: "image/png", disabled: skinUploading || skinDeleting, style: { display: 'none' }, onChange: (e) => {
                                                                        const f = e.target.files && e.target.files[0];
                                                                        if (!f)
                                                                            return;
                                                                        setSkinFile(f);
                                                                        setSkinDataUrl(null);
                                                                        const requestId = ++skinReadRequestRef.current;
                                                                        const reader = new FileReader();
                                                                        reader.onload = () => {
                                                                            if (requestId === skinReadRequestRef.current)
                                                                                setSkinDataUrl(String(reader.result));
                                                                        };
                                                                        reader.readAsDataURL(f);
                                                                    } }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: !selectedProfile || skinUploading || skinDeleting, "aria-label": "\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u0444\u0430\u0439\u043B", onClick: () => fileInputRef.current?.click(), children: "\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u0444\u0430\u0439\u043B" }), skinFile && _jsx("span", { className: "small-text", title: skinFile.name, "data-no-translate": true, children: skinFile.name })] })] }), _jsxs("div", { className: "skin-preview-section", children: [_jsx("div", { className: "panel-subtitle", children: "\u041F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440" }), _jsxs("div", { className: "skin-preview-row", children: [_jsx("div", { className: "skin-preview-box", children: _jsx("div", { ref: skinViewerContainerRef, className: "skin-preview-canvas", role: "img", "aria-label": "\u041F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440" }) }), _jsxs("div", { className: "skin-preview-controls", children: [_jsxs("div", { className: "skin-preview-actions", children: [_jsx("button", { className: "button", disabled: !selectedProfile || (!!skinFile && !skinDataUrl) || (!skinDataUrl && profileSkinUrl === defaultSteveSkinUrl) || skinUploading || skinDeleting, onClick: async () => {
                                                                                        if (!selectedProfile)
                                                                                            return;
                                                                                        setSkinUploading(true);
                                                                                        try {
                                                                                            const prof = profiles.find(p => p.id === selectedProfile);
                                                                                            if (!prof) {
                                                                                                showAlert('Профиль не найден');
                                                                                                return;
                                                                                            }
                                                                                            const updatedSkin = {
                                                                                                ...(prof.skin || {}),
                                                                                                model: skinModel
                                                                                            };
                                                                                            const updatedProfile = { ...prof, skin: updatedSkin };
                                                                                            const res = await window.launcher.saveSkin(selectedProfile, skinDataUrl, {
                                                                                                model: skinModel,
                                                                                                username: launcherProfileName
                                                                                            });
                                                                                            if (!res || !res.ok) {
                                                                                                showAlert('Не удалось сохранить скин');
                                                                                                return;
                                                                                            }
                                                                                            if (res.url) {
                                                                                                updatedProfile.skin.url = res.url;
                                                                                            }
                                                                                            await window.launcher.saveProfile(updatedProfile);
                                                                                            await loadState();
                                                                                            setProfileSkinUrl(updatedProfile.skin.url || defaultSteveSkinUrl);
                                                                                            setSkinFile(null);
                                                                                            setSkinDataUrl(null);
                                                                                            if (fileInputRef.current)
                                                                                                fileInputRef.current.value = '';
                                                                                            if (res.customSkinLoader?.ok === false) {
                                                                                                showAlert(`Скин сохранён, но CustomSkinLoader не подключился: ${res.customSkinLoader.error || 'проверьте соединение'}`);
                                                                                            }
                                                                                            else if (res.customSkinLoader?.mod?.reason === 'vanilla') {
                                                                                                setStatus('Скин сохранён. CustomSkinLoader подключается для профилей Forge/Fabric/Quilt/NeoForge.');
                                                                                            }
                                                                                            else {
                                                                                                setStatus('Скин сохранён и подключён через CustomSkinLoader');
                                                                                            }
                                                                                        }
                                                                                        catch (e) {
                                                                                            console.error(e);
                                                                                            showAlert('Ошибка при сохранении скина');
                                                                                        }
                                                                                        finally {
                                                                                            setSkinUploading(false);
                                                                                        }
                                                                                    }, children: skinUploading ? 'Сохранение...' : 'Сохранить скин' }), _jsxs("div", { className: "skin-secondary-actions", children: [_jsx("button", { className: "btn btn-secondary", disabled: skinUploading || skinDeleting || !skinDataUrl, onClick: () => {
                                                                                                skinReadRequestRef.current++;
                                                                                                setSkinFile(null);
                                                                                                setSkinDataUrl(null);
                                                                                                if (fileInputRef.current)
                                                                                                    fileInputRef.current.value = '';
                                                                                            }, children: "\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C" }), _jsxs("button", { className: "outline-button skin-delete-button", disabled: !selectedProfile || skinUploading || skinDeleting, onClick: handleDeleteSkin, children: [_jsx(Icon, { name: "trash" }), _jsx("span", { children: skinDeleting ? 'Удаление...' : 'Удалить скин' })] })] })] }), _jsx("div", { className: "hint", children: "\u0412 \u0438\u0433\u0440\u0435: CustomSkinLoader + Forge/Fabric/Quilt/NeoForge. Vanilla \u2014 \u0442\u043E\u043B\u044C\u043A\u043E \u043F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440." })] })] })] })] })] }) })), activeTab === 'Dashboard' && (_jsxs("section", { className: "dashboard-grid dashboard-modern", children: [_jsxs("div", { className: "dashboard-main-column", children: [_jsxs(motion.section, { className: "hero-card hero-carousel-card", initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45 }, children: [_jsx(AnimatePresence, { initial: false, children: _jsx(motion.div, { className: "hero-slide-bg", style: { '--hero-image': `url(${activeHeroSlide.image})` }, initial: { opacity: 0, scale: 1.045, x: 18 }, animate: { opacity: 1, scale: 1, x: 0 }, exit: { opacity: 0, scale: 1.025, x: -16 }, transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] }, "aria-hidden": "true" }, `${activeHeroSlide.id}-background`) }), _jsx("button", { type: "button", className: "hero-nav hero-nav-prev", onClick: () => changeHeroSlide((index) => index - 1), "aria-label": "\u041F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0430\u044F \u043D\u043E\u0432\u043E\u0441\u0442\u044C", title: "\u041F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0430\u044F \u043D\u043E\u0432\u043E\u0441\u0442\u044C", children: _jsx(Icon, { name: "chevron" }) }), _jsx("button", { type: "button", className: "hero-nav hero-nav-next", onClick: () => changeHeroSlide((index) => index + 1), "aria-label": "\u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0430\u044F \u043D\u043E\u0432\u043E\u0441\u0442\u044C", title: "\u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0430\u044F \u043D\u043E\u0432\u043E\u0441\u0442\u044C", children: _jsx(Icon, { name: "chevron" }) }), _jsxs("div", { className: "hero-content-stack", children: [_jsx("div", { className: "hero-height-reference", "aria-hidden": "true", children: heroSlides.map((slide) => (_jsx("div", { className: "hero-copy", children: renderHeroContent(slide, true) }, slide.id))) }), _jsx(AnimatePresence, { mode: "wait", initial: false, children: _jsx(motion.div, { className: "hero-copy", initial: { opacity: 0, x: 24, filter: 'blur(8px)' }, animate: { opacity: 1, x: 0, filter: 'blur(0px)' }, exit: { opacity: 0, x: -18, filter: 'blur(8px)' }, transition: { duration: 0.46, ease: [0.22, 1, 0.36, 1] }, children: renderHeroContent(activeHeroSlide) }, activeHeroSlide.id) })] }), _jsx("div", { className: "hero-progress", "aria-hidden": "true", children: _jsx("span", {}) }, `${activeHeroSlide.id}-${heroAutoplayResetKey}`), _jsxs("div", { className: "hero-dots", "aria-label": "\u041D\u043E\u0432\u043E\u0441\u0442\u0438 \u043D\u0430 \u0433\u043B\u0430\u0432\u043D\u043E\u043C \u044D\u043A\u0440\u0430\u043D\u0435", style: { '--dot-offset': `${activeHeroIndex * 38}px` }, children: [_jsx("span", { className: "hero-dot-glider", "aria-hidden": "true" }), heroSlides.map((slide, index) => (_jsx("button", { type: "button", className: index === activeHeroIndex ? 'active' : '', onClick: () => changeHeroSlide(index), "aria-label": `Открыть новость: ${slide.title}`, "aria-current": index === activeHeroIndex ? 'true' : undefined }, slide.id)))] })] }), _jsxs("div", { className: "section-heading", children: [_jsxs("div", { children: [_jsx("span", { className: "section-marker" }), _jsx("h2", { children: "\u041D\u043E\u0432\u043E\u0441\u0442\u0438 \u0438 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F" })] }), _jsx("button", { className: "icon-button", onClick: loadMeta, title: "\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C \u0432\u0435\u0440\u0441\u0438\u0438", children: _jsx(Icon, { name: "refresh" }) })] }), _jsx("div", { className: "news-grid", children: dashboardNewsItems.map((item, index) => (_jsxs(motion.article, { className: `news-card rich-news-card news-card-${index + 1}`, style: { '--news-image': `url(${item.image})` }, initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, delay: index * 0.08 }, children: [_jsxs("div", { className: "news-media", children: [_jsx(Icon, { name: item.icon }), _jsx("span", { children: item.tag })] }), _jsxs("div", { className: "news-content", children: [_jsx("h3", { children: item.title }), _jsx("p", { children: item.body }), _jsx("span", { children: formatModrinthDate(item.date, launcherLanguage, 'long') })] })] }, item.title))) }), _jsx("div", { className: "section-heading quick-heading", children: _jsxs("div", { children: [_jsx("span", { className: "section-marker" }), _jsx("h2", { children: "\u0411\u044B\u0441\u0442\u0440\u044B\u0439 \u0434\u043E\u0441\u0442\u0443\u043F" })] }) }), _jsxs("div", { className: "quick-grid", children: [_jsxs("button", { className: "quick-card", onClick: () => setActiveTab('Profiles'), children: [_jsx("span", { className: "quick-icon red", children: _jsx(Icon, { name: "folder" }) }), _jsxs("span", { children: [_jsx("strong", { children: "\u041B\u043E\u043A\u0430\u043B\u044C\u043D\u044B\u0435 \u043F\u0440\u043E\u0444\u0438\u043B\u0438" }), _jsx("small", { children: "\u0411\u044B\u0441\u0442\u0440\u0430\u044F \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u043F\u0440\u043E\u0444\u0438\u043B\u0435\u0439" })] })] }), _jsxs("button", { className: "quick-card", onClick: () => setActiveTab('Mods'), children: [_jsx("span", { className: "quick-icon dark-red", children: _jsx(Icon, { name: "mods" }) }), _jsxs("span", { children: [_jsx("strong", { children: "\u041C\u043E\u0434\u044B" }), _jsx("small", { children: "\u041C\u043E\u0434\u043F\u0430\u043A\u0438, \u0440\u0435\u0441\u0443\u0440\u0441\u044B \u0438 \u0448\u0435\u0439\u0434\u0435\u0440\u044B" })] })] }), _jsxs("button", { className: "quick-card", onClick: () => setActiveTab('Skins'), children: [_jsx("span", { className: "quick-icon wine", children: _jsx(Icon, { name: "shirt" }) }), _jsxs("span", { children: [_jsx("strong", { children: "\u0421\u043A\u0438\u043D\u044B" }), _jsx("small", { children: "\u0411\u0438\u0431\u043B\u0438\u043E\u0442\u0435\u043A\u0430 \u0441\u043A\u0438\u043D\u043E\u0432 \u0438 \u043F\u043B\u0430\u0449\u0435\u0439" })] })] }), _jsxs("button", { className: "quick-card", onClick: () => setActiveTab('Settings'), children: [_jsx("span", { className: "quick-icon ember", children: _jsx(Icon, { name: "settings" }) }), _jsxs("span", { children: [_jsx("strong", { children: "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438" }), _jsx("small", { children: "Java, RAM \u0438 \u0437\u0430\u043F\u0443\u0441\u043A" })] })] })] })] }), _jsxs("aside", { className: "dashboard-side-column", children: [_jsxs("section", { className: "side-widget profile-widget", children: [_jsxs("div", { className: "widget-title-row", children: [_jsx("span", { className: "section-marker" }), _jsx("h2", { children: "\u0412\u0430\u0448 \u043F\u0440\u043E\u0444\u0438\u043B\u044C" }), _jsx("button", { className: "icon-button", onClick: () => setActiveTab('Settings'), title: "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438", children: _jsx(Icon, { name: "settings" }) })] }), _jsxs("div", { className: "profile-widget-body", children: [_jsx("button", { className: `user-avatar big-avatar ${launcherAvatar ? 'has-image' : ''}`, onClick: () => setActiveTab('Settings'), "aria-label": "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u043F\u0440\u043E\u0444\u0438\u043B\u044F", children: launcherAvatar ? _jsx("img", { src: launcherAvatar, alt: "" }) : userInitials }), _jsxs("div", { children: [_jsx("div", { className: "user-name", children: launcherProfileName }), _jsx("div", { className: "user-email", children: launcherProfileSubtitle })] })] }), _jsxs("button", { className: "outline-button sidebar-wide-button", onClick: () => setActiveTab(auth.loggedIn ? 'Profiles' : 'Settings'), children: [_jsx(Icon, { name: auth.loggedIn ? 'profiles' : 'user' }), auth.loggedIn ? 'Мои профили' : 'Войти в аккаунт'] })] }), _jsxs("section", { className: "side-widget friends-widget", children: [_jsxs("div", { className: "widget-title-row", children: [_jsx("h2", { children: "\u0414\u0440\u0443\u0437\u044C\u044F" }), _jsx("span", { className: "online-label", children: "0 \u043E\u043D\u043B\u0430\u0439\u043D" })] }), _jsxs("div", { className: "empty-friends", children: [_jsx(Icon, { name: "friends" }), _jsx("p", { children: "\u0412\u043E\u0439\u0434\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u0432\u0438\u0434\u0435\u0442\u044C \u0441\u0442\u0430\u0442\u0443\u0441 \u0434\u0440\u0443\u0437\u0435\u0439 \u0438 \u0438\u0433\u0440\u0430\u0442\u044C \u0432\u043C\u0435\u0441\u0442\u0435." })] })] }), _jsxs("section", { className: "side-widget stats-widget", children: [_jsx("div", { className: "widget-title-row", children: _jsx("h2", { children: "\u0421\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430" }) }), _jsxs("div", { className: "stats-grid compact-stats", children: [_jsxs("div", { className: "stat-card", children: [_jsxs("div", { className: "stat-header", children: [_jsx("span", { className: "stat-label", children: "\u0412\u0435\u0440\u0441\u0438\u0439 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043E" }), _jsx("span", { className: "stat-value", children: installed.length })] }), _jsx("div", { className: "stat-bar", children: _jsx(motion.div, { className: "stat-bar-fill", initial: { width: 0 }, animate: { width: `${Math.min(100, installed.length * 10)}%` }, transition: { duration: 1, delay: 0.2 } }) })] }), _jsxs("div", { className: "stat-card", children: [_jsxs("div", { className: "stat-header", children: [_jsx("span", { className: "stat-label", children: "\u041F\u0440\u043E\u0444\u0438\u043B\u0435\u0439" }), _jsx("span", { className: "stat-value", children: profiles.length })] }), _jsx("div", { className: "stat-bar", children: _jsx(motion.div, { className: "stat-bar-fill", initial: { width: 0 }, animate: { width: `${Math.min(100, profiles.length * 20)}%` }, transition: { duration: 1, delay: 0.4 } }) })] }), _jsxs("div", { className: "stat-card", children: [_jsxs("div", { className: "stat-header", children: [_jsx("span", { className: "stat-label", children: "RAM \u0441\u0438\u0441\u0442\u0435\u043C\u044B" }), _jsx("span", { className: "stat-value", children: ramLabel })] }), _jsx("div", { className: "stat-bar", children: _jsx(motion.div, { className: "stat-bar-fill", initial: { width: 0 }, animate: { width: ramBarWidth }, transition: { duration: 1, delay: 0.6 } }) })] })] })] }), _jsx("div", { className: "social-row", children: socialLinks.map((link) => (_jsx("a", { className: "social-button", href: link.url, target: "_blank", rel: "noreferrer", title: link.title, "aria-label": link.title, onClick: (event) => openExternalLink(event, link.url), children: _jsx(Icon, { name: link.icon }) }, link.id))) }), _jsxs("div", { className: "launcher-footnote", children: ["KuroLauncher ", APP_VERSION, " \u2022 2026"] })] })] })), activeTab === 'Versions' && (_jsxs("section", { className: "versions-grid scrollable-content", children: [_jsxs("div", { className: "panel panel large", children: [_jsxs("div", { className: "panel-title", children: ["\u0414\u043E\u0441\u0442\u0443\u043F\u043D\u044B\u0435 \u0432\u0435\u0440\u0441\u0438\u0438 (", filteredVersions.length, ")"] }), _jsxs("div", { className: "version-filters", children: [_jsxs("div", { className: "filter-group", children: [_jsx("label", { children: "\u041F\u043E\u0438\u0441\u043A \u0432\u0435\u0440\u0441\u0438\u0438:" }), _jsx("input", { type: "text", placeholder: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 ID \u0432\u0435\u0440\u0441\u0438\u0438...", value: versionSearch, onChange: (e) => setVersionSearch(e.target.value), className: "search-input" })] }), _jsxs("div", { className: "filter-group", children: [_jsx("label", { children: "\u0422\u0438\u043F \u0432\u0435\u0440\u0441\u0438\u0438:" }), _jsx("div", { className: "filter-buttons", children: [
                                                                    { value: 'all', label: 'Все' },
                                                                    { value: 'release', label: 'Релизы' },
                                                                    { value: 'snapshot', label: 'Снапшоты' },
                                                                    { value: 'old_beta', label: 'Бета' },
                                                                    { value: 'old_alpha', label: 'Альфа' }
                                                                ].map(filter => (_jsx("button", { className: `filter-btn ${versionFilter === filter.value ? 'active' : ''}`, onClick: () => setVersionFilter(filter.value), children: filter.label }, filter.value))) })] })] }), _jsx("div", { className: "version-list", children: currentVersions.map((version) => (_jsxs("article", { className: "version-card", children: [_jsxs("div", { children: [_jsx("div", { className: "version-id", children: version.id }), _jsxs("div", { className: "version-meta", children: [version.type, " \u2022 ", new Date(version.releaseTime).toLocaleDateString()] })] }), _jsx("button", { className: "outline-button", disabled: installingVersion === version.id, onClick: () => installVersion(version.id), children: installingVersion === version.id ? 'Установка...' : 'Установить' })] }, version.id))) }), totalPages > 1 && (_jsxs("div", { className: "pagination", children: [_jsx("button", { className: "pagination-btn", disabled: currentPage === 1, onClick: () => setCurrentPage(currentPage - 1), children: "\u2039 \u041F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0430\u044F" }), _jsxs("div", { className: "pagination-info", children: ["\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 ", currentPage, " \u0438\u0437 ", totalPages] }), _jsx("button", { className: "pagination-btn", disabled: currentPage === totalPages, onClick: () => setCurrentPage(currentPage + 1), children: "\u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0430\u044F \u203A" })] }))] }), _jsxs("div", { className: "panel panel small installed-versions-panel", children: [_jsx("div", { className: "panel-title", children: "\u0423\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u044B\u0435" }), _jsxs("div", { className: "installed-list installed-version-list", children: [installed.length === 0 && _jsx("div", { className: "hint", children: "\u041D\u0435\u0442 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u044B\u0445 \u0432\u0435\u0440\u0441\u0438\u0439" }), installed.map((item) => (_jsxs("div", { className: "installed-item installed-version-item", children: [_jsxs("div", { className: "installed-version-main", children: [_jsx("span", { className: "installed-version-id", title: item.id, children: item.id }), _jsx("span", { className: "installed-version-status", children: item.status })] }), _jsx("div", { className: "installed-version-actions", children: _jsx("button", { className: "outline-button delete-button installed-version-delete", onClick: () => deleteInstalledVersion(item.id), disabled: isBusy, title: `Удалить ${item.id}`, children: "\u0423\u0434\u0430\u043B\u0438\u0442\u044C" }) })] }, item.id)))] })] })] })), activeTab === 'Profiles' && (_jsxs("section", { className: "profiles-grid scrollable-content", children: [_jsxs("div", { className: "panel panel small", children: [_jsx("div", { className: "panel-title", children: "\u041F\u0440\u043E\u0444\u0438\u043B\u0438" }), _jsxs("div", { className: "profiles-list", children: [profiles.map((profile) => (_jsxs(motion.article, { className: `profile-card ${selectedProfile === profile.id ? 'selected' : ''}`, onClick: () => setSelectedProfile(profile.id), children: [_jsxs("div", { className: "profile-details", children: [_jsxs("div", { className: "profile-card-top", children: [_jsx("div", { className: "profile-name", children: profile.name }), profile.modpackPath && _jsx("span", { className: "profile-badge", children: "\u041C\u043E\u0434\u043F\u0430\u043A" })] }), _jsxs("div", { className: "profile-meta", children: [profile.versionId, profile.loader !== 'vanilla' ? ` • ${profile.loader.charAt(0).toUpperCase() + profile.loader.slice(1)}` : '', profile.loaderVersion ? ` ${profile.loaderVersion}` : ''] }), _jsxs("div", { className: "profile-chip-row", children: [_jsx("span", { className: "profile-chip", children: formatProfileRam(profile, settings) }), _jsx("span", { className: "profile-chip", children: profile.javaPath && profile.javaPath !== settings.javaPath ? 'Java: своя' : 'Java: общая' }), _jsx("span", { className: "profile-chip", children: formatProfileFullscreen(profile.fullscreenMode) })] })] }), _jsxs("div", { className: "profile-actions", children: [_jsx("button", { className: "button launch-button", onClick: (e) => {
                                                                            e.stopPropagation();
                                                                            launchProfile(profile);
                                                                        }, disabled: gameRunning, children: gameRunning ? 'Игра запущена' : 'Запустить' }), _jsx("button", { className: "outline-button", onClick: (e) => {
                                                                            e.stopPropagation();
                                                                            setSelectedProfile(profile.id);
                                                                            setEditingProfileId(profile.id);
                                                                        }, children: "\u041D\u0430\u0441\u0442\u0440\u043E\u0438\u0442\u044C" }), _jsx("button", { className: "btn btn-ghost delete-button", onClick: (e) => {
                                                                            e.stopPropagation();
                                                                            deleteProfile(profile.id);
                                                                        }, children: "\u0423\u0434\u0430\u043B\u0438\u0442\u044C" })] })] }, profile.id))), profiles.length === 0 && _jsx("div", { className: "hint", children: "\u0421\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u043F\u0440\u043E\u0444\u0438\u043B\u044C \u0434\u043B\u044F \u0437\u0430\u043F\u0443\u0441\u043A\u0430" })] })] }), _jsx("div", { className: "panel panel large", children: _jsxs("div", { className: `profile-config-panel ${editingProfile ? '' : 'profile-config-panel-muted'}`, children: [_jsxs("div", { className: "profile-panel-header", children: [_jsx("div", { className: "panel-title", children: editingProfile ? `Настройка: ${editingProfile.name}` : 'Новый профиль' }), editingProfile && (_jsx("button", { type: "button", className: "btn btn-ghost", onClick: () => setEditingProfileId(null), children: "\u041D\u0430\u0437\u0430\u0434 \u043A \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044E" }))] }), editingProfile ? (_jsx(ProfileForm, { onSave: saveProfileSettings, settings: settings, installed: installed, availableLoaderVersions: availableLoaderVersions, loaderVersionLoading: loaderVersionLoading, ramOptions: profileRamOptions, resetTrigger: profileFormResetTrigger, onLoaderVersionChange: (versionId, loader) => fetchLoaderVersions(versionId, loader), showAlert: showAlert, initialProfile: editingProfile, mode: "edit", submitLabel: "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u043F\u0440\u043E\u0444\u0438\u043B\u044F", onCancel: () => setEditingProfileId(null), onOpenFolder: () => handleOpenProfileFolder(editingProfile.id) }, `edit-${editingProfile.id}`)) : (_jsx(ProfileForm, { onSave: saveNewProfile, settings: settings, installed: installed, availableLoaderVersions: availableLoaderVersions, loaderVersionLoading: loaderVersionLoading, ramOptions: profileRamOptions, resetTrigger: profileFormResetTrigger, onLoaderVersionChange: (versionId, loader) => fetchLoaderVersions(versionId, loader), showAlert: showAlert, mode: "create", submitLabel: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043F\u0440\u043E\u0444\u0438\u043B\u044C" }))] }) })] })), activeTab === 'Mods' && (_jsxs("section", { className: `modrinth-grid scrollable-content ${modrinthBrowserView === 'project' ? 'modrinth-project-mode' : ''}`, children: [_jsxs("div", { className: "panel panel large", children: [modrinthBrowserView === 'search' && (_jsxs(_Fragment, { children: [_jsx("div", { className: "panel-title", children: "\u041C\u043E\u0434\u043F\u0430\u043A\u0438" }), _jsxs("div", { className: "modpack-center", children: [_jsxs("div", { className: "modpack-center-main", children: [_jsxs("div", { className: "modpack-center-header", children: [_jsxs("div", { children: [_jsx("div", { className: "modpack-center-kicker", children: "\u0426\u0435\u043D\u0442\u0440 \u043C\u043E\u0434\u043F\u0430\u043A\u0430" }), _jsx("h2", { children: "\u0423\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u0441\u0431\u043E\u0440\u043A\u043E\u0439" }), _jsx("p", { children: "\u041F\u0440\u043E\u0444\u0438\u043B\u044C, \u0437\u0430\u043F\u0443\u0441\u043A \u0438 \u0444\u0430\u0439\u043B\u044B \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u043E\u0433\u043E \u043C\u043E\u0434\u043F\u0430\u043A\u0430 \u0432 \u043E\u0434\u043D\u043E\u043C \u043C\u0435\u0441\u0442\u0435." })] }), _jsxs("span", { className: "modpack-center-badge", children: [_jsx("span", { children: selectedModpackStats.total }), _jsx("span", { children: "\u0444\u0430\u0439\u043B\u043E\u0432" })] })] }), _jsxs("div", { className: "modpack-center-selector", children: [_jsx("span", { children: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0441\u0431\u043E\u0440\u043A\u0443" }), _jsx(CustomSelect, { options: modpackTargetOptions, value: selectedModpackTarget, onChange: (val) => {
                                                                                    setSelectedModpackTarget(val);
                                                                                    setModpackCenterCategory('overview');
                                                                                    setModpackCenterSearch('');
                                                                                }, placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043C\u043E\u0434\u043F\u0430\u043A" })] }), selectedModpackProfile && selectedModpackCenter ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "modpack-center-hero", children: [_jsx("div", { className: "modpack-center-avatar", "aria-hidden": "true", children: selectedModpackProfile.name.slice(0, 1).toUpperCase() || 'K' }), _jsxs("div", { className: "modpack-center-info", children: [_jsx("div", { className: "modpack-center-title", children: selectedModpackProfile.name }), _jsxs("div", { className: "modpack-center-meta", children: [_jsx("span", { children: selectedModpackProfile.versionId }), _jsx("span", { children: formatLoaderName(selectedModpackProfile.loader, selectedModpackProfile.loaderVersion) }), _jsx("span", { children: formatProfileRam(selectedModpackProfile, settings) }), _jsx("span", { children: formatProfileFullscreen(selectedModpackProfile.fullscreenMode) })] }), _jsx("div", { className: "modpack-center-path", children: selectedModpackProfile.modpackPath || 'Путь не указан' })] })] }), _jsxs("div", { className: "modpack-center-stats", children: [_jsxs("div", { children: [_jsx("span", { children: "\u0412\u0441\u0435\u0433\u043E" }), _jsx("strong", { children: selectedModpackStats.total })] }), _jsxs("div", { children: [_jsx("span", { children: "\u0412\u043A\u043B\u044E\u0447\u0435\u043D\u043E" }), _jsx("strong", { children: selectedModpackStats.enabled })] }), _jsxs("div", { children: [_jsx("span", { children: "\u041E\u0442\u043A\u043B\u044E\u0447\u0435\u043D\u043E" }), _jsx("strong", { children: selectedModpackStats.disabled })] }), _jsxs("div", { children: [_jsx("span", { children: "\u041F\u0440\u043E\u0444\u0438\u043B\u044C" }), _jsx("strong", { children: selectedModpackCenter.profile ? 'Активен' : 'Только файлы' })] })] }), _jsxs("div", { className: "modpack-center-actions", children: [_jsxs("button", { className: "button", onClick: () => launchProfile(selectedModpackProfile), disabled: gameRunning || isBusy, children: [_jsx(Icon, { name: "play" }), _jsx("span", { children: "\u0417\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u044C \u0441\u0431\u043E\u0440\u043A\u0443" })] }), _jsxs("button", { className: "outline-button", onClick: openSelectedModpackProfile, children: [_jsx(Icon, { name: "settings" }), _jsx("span", { children: "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u043F\u0440\u043E\u0444\u0438\u043B\u044C" })] }), _jsxs("button", { className: "outline-button", onClick: focusModpackAddonSearch, children: [_jsx(Icon, { name: "search" }), _jsx("span", { children: "\u041D\u0430\u0439\u0442\u0438 \u0434\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F" })] }), _jsx("button", { className: "outline-button delete-button", onClick: () => deleteModpack(selectedModpackCenter.key, selectedModpackCenter.title), disabled: isBusy, children: _jsx("span", { children: "\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0441\u0431\u043E\u0440\u043A\u0443" }) })] }), _jsxs("div", { className: "modpack-center-tools", children: [_jsxs("label", { className: "modpack-center-installed-search", children: [_jsx(Icon, { name: "search" }), _jsx("input", { value: modpackCenterSearch, onChange: (event) => setModpackCenterSearch(event.target.value), placeholder: "\u041D\u0430\u0439\u0442\u0438 \u0441\u043A\u0430\u0447\u0430\u043D\u043D\u043E\u0435 \u0434\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0435", "aria-label": "\u041F\u043E\u0438\u0441\u043A \u0432\u043D\u0443\u0442\u0440\u0438 \u0441\u0431\u043E\u0440\u043A\u0438" }), modpackCenterSearch && (_jsx("button", { type: "button", onClick: () => setModpackCenterSearch(''), "aria-label": "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u044C \u043F\u043E\u0438\u0441\u043A", title: "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u044C \u043F\u043E\u0438\u0441\u043A", children: "\u00D7" }))] }), modpackCenterSearch.trim() && (_jsxs("span", { className: "modpack-center-search-count", children: [_jsx("span", { children: "\u041D\u0430\u0439\u0434\u0435\u043D\u043E \u0432 \u0441\u0431\u043E\u0440\u043A\u0435" }), _jsx("strong", { children: selectedModpackSearchResults.length })] }))] }), _jsx("div", { className: "modpack-center-tabs", role: "tablist", "aria-label": "\u0420\u0430\u0437\u0434\u0435\u043B\u044B \u0446\u0435\u043D\u0442\u0440\u0430 \u043C\u043E\u0434\u043F\u0430\u043A\u0430", children: [
                                                                                    { id: 'overview', label: 'Сводка', count: selectedModpackStats.total },
                                                                                    { id: 'mods', label: 'Моды', count: selectedModpackStats.mods },
                                                                                    { id: 'resourcepacks', label: 'Ресурспаки', count: selectedModpackStats.resourcepacks },
                                                                                    { id: 'shaderpacks', label: 'Шейдеры', count: selectedModpackStats.shaderpacks }
                                                                                ].map((tab) => (_jsxs("button", { type: "button", role: "tab", "aria-selected": modpackCenterCategory === tab.id, className: modpackCenterCategory === tab.id ? 'active' : '', onClick: () => setModpackCenterCategory(tab.id), children: [_jsx("span", { children: tab.label }), _jsx("strong", { children: tab.count })] }, tab.id))) }), modpackCenterSearch.trim() ? (renderModpackCenterAddonList('all', selectedModpackSearchResults, 'Ничего не найдено в сборке.', 'Попробуйте изменить запрос или выбрать другую категорию.')) : modpackCenterCategory === 'overview' ? (_jsxs("div", { className: "modpack-center-overview", children: [_jsxs("button", { className: "modpack-center-category-card", type: "button", onClick: () => setModpackCenterCategory('mods'), children: [_jsx(Icon, { name: "mods" }), _jsxs("span", { children: [_jsx("strong", { children: "\u041C\u043E\u0434\u044B" }), _jsxs("small", { children: [_jsx("span", { children: selectedModpackStats.mods }), " ", _jsx("span", { children: "\u0444\u0430\u0439\u043B\u043E\u0432" })] })] })] }), _jsxs("button", { className: "modpack-center-category-card", type: "button", onClick: () => setModpackCenterCategory('resourcepacks'), children: [_jsx(Icon, { name: "folder" }), _jsxs("span", { children: [_jsx("strong", { children: "\u0420\u0435\u0441\u0443\u0440\u0441\u043F\u0430\u043A\u0438" }), _jsxs("small", { children: [_jsx("span", { children: selectedModpackStats.resourcepacks }), " ", _jsx("span", { children: "\u0444\u0430\u0439\u043B\u043E\u0432" })] })] })] }), _jsxs("button", { className: "modpack-center-category-card", type: "button", onClick: () => setModpackCenterCategory('shaderpacks'), children: [_jsx(Icon, { name: "spark" }), _jsxs("span", { children: [_jsx("strong", { children: "\u0428\u0435\u0439\u0434\u0435\u0440\u044B" }), _jsxs("small", { children: [_jsx("span", { children: selectedModpackStats.shaderpacks }), " ", _jsx("span", { children: "\u0444\u0430\u0439\u043B\u043E\u0432" })] })] })] })] })) : (renderModpackCenterAddonList(modpackCenterCategory, selectedModpackCenter.categories[modpackCenterCategory]))] })) : (_jsxs("div", { className: "modpack-center-empty-state", children: [_jsx(Icon, { name: "mods" }), _jsx("strong", { children: "\u041D\u0435\u0442 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u043E\u0433\u043E \u043C\u043E\u0434\u043F\u0430\u043A\u0430" }), _jsx("span", { children: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043C\u043E\u0434\u043F\u0430\u043A \u0432\u044B\u0448\u0435 \u0438\u043B\u0438 \u0441\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u043D\u043E\u0432\u044B\u0439, \u0447\u0442\u043E\u0431\u044B \u0443\u043F\u0440\u0430\u0432\u043B\u044F\u0442\u044C \u0444\u0430\u0439\u043B\u0430\u043C\u0438 \u0441\u0431\u043E\u0440\u043A\u0438." })] }))] }), _jsxs("div", { className: "modpack-center-create", children: [_jsx("div", { className: "workbench-title", children: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u0441\u0432\u043E\u0439 \u043C\u043E\u0434\u043F\u0430\u043A" }), _jsxs("div", { className: "modpack-create-grid", children: [_jsxs("label", { children: ["\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435", _jsx("input", { value: modpackCreateForm.name, onChange: (e) => setModpackCreateForm((prev) => ({ ...prev, name: e.target.value })), placeholder: "\u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 Kuro Survival" })] }), _jsxs("label", { children: ["\u0412\u0435\u0440\u0441\u0438\u044F Minecraft", _jsx(CustomSelect, { options: [{ value: '', label: 'Выберите версию' }, ...versionSelectOptions], value: modpackCreateForm.versionId, onChange: (val) => setModpackCreateForm((prev) => ({ ...prev, versionId: val, loaderVersion: '' })), placeholder: "\u0412\u0435\u0440\u0441\u0438\u044F" })] }), _jsxs("label", { children: ["\u041C\u043E\u0434\u043B\u043E\u0430\u0434\u0435\u0440", _jsx(CustomSelect, { options: [
                                                                                            { value: 'forge', label: 'Forge' },
                                                                                            { value: 'fabric', label: 'Fabric' },
                                                                                            { value: 'quilt', label: 'Quilt' },
                                                                                            { value: 'neoforge', label: 'NeoForge' },
                                                                                            { value: 'vanilla', label: 'Vanilla' }
                                                                                        ], value: modpackCreateForm.loader, onChange: (val) => setModpackCreateForm((prev) => ({ ...prev, loader: val, loaderVersion: '' })), placeholder: "\u041C\u043E\u0434\u043B\u043E\u0430\u0434\u0435\u0440" })] }), _jsxs("label", { children: ["\u0412\u0435\u0440\u0441\u0438\u044F \u043C\u043E\u0434\u043B\u043E\u0430\u0434\u0435\u0440\u0430", _jsx(CustomSelect, { options: [
                                                                                            { value: '', label: modpackCreateForm.loader === 'vanilla' ? 'Не требуется' : modpackCreateLoaderLoading ? 'Загрузка...' : 'Выберите версию' },
                                                                                            ...modpackCreateLoaderVersions
                                                                                        ], value: modpackCreateForm.loaderVersion, onChange: (val) => setModpackCreateForm((prev) => ({ ...prev, loaderVersion: val })), placeholder: "\u0412\u0435\u0440\u0441\u0438\u044F \u043C\u043E\u0434\u043B\u043E\u0430\u0434\u0435\u0440\u0430", disabled: modpackCreateForm.loader === 'vanilla' || modpackCreateLoaderLoading })] }), _jsx("button", { className: "button", onClick: createCustomModpack, disabled: modpackCreateLoading || modpackCreateLoaderLoading, children: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u043C\u043E\u0434\u043F\u0430\u043A" })] })] })] })] })), modrinthBrowserView === 'search' && _jsx("div", { ref: modrinthBrowserRef, className: "panel-title", style: { marginTop: 18 }, children: "\u0411\u0440\u0430\u0443\u0437\u0435\u0440 Modrinth" }), modrinthBrowserView === 'search' ? (_jsxs(_Fragment, { children: [selectedModpackProfile && isTargetedModrinthType && (_jsxs("div", { className: "modrinth-filter-note", children: ["\u041F\u043E\u0438\u0441\u043A \u0434\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0439 \u0438\u0434\u0451\u0442 \u043F\u043E\u0434 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u043C\u043E\u0434\u043F\u0430\u043A: ", selectedModpackProfile.versionId, " \u2022 ", formatLoaderName(selectedModpackProfile.loader, selectedModpackProfile.loaderVersion)] })), _jsxs("div", { className: "form-grid", children: [_jsxs("label", { children: ["\u041F\u043E\u0438\u0441\u043A", _jsx("input", { ref: modrinthSearchInputRef, value: modrinthQuery, onChange: (e) => setModrinthQuery(e.target.value), placeholder: "\u0418\u043C\u044F \u043C\u043E\u0434\u0430, \u0442\u0435\u043A\u0441\u0442 \u0438\u043B\u0438 ID" })] }), _jsxs("label", { children: ["\u0412\u0435\u0440\u0441\u0438\u044F Minecraft", _jsx("input", { value: effectiveModrinthVersion, onChange: (e) => setModrinthSearchVersion(e.target.value), placeholder: "\u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 1.20.1", disabled: Boolean(selectedModpackProfile && isTargetedModrinthType) })] }), _jsxs("label", { children: ["\u0417\u0430\u0433\u0440\u0443\u0437\u0447\u0438\u043A", _jsx(CustomSelect, { options: [
                                                                            { value: '', label: 'Любой' },
                                                                            { value: 'fabric', label: 'Fabric' },
                                                                            { value: 'forge', label: 'Forge' },
                                                                            { value: 'quilt', label: 'Quilt' },
                                                                            { value: 'neoforge', label: 'NeoForge' }
                                                                        ], value: effectiveModrinthLoader, onChange: (val) => setModrinthSearchLoader(val), placeholder: "\u0417\u0430\u0433\u0440\u0443\u0437\u0447\u0438\u043A", disabled: Boolean(selectedModpackProfile && isTargetedModrinthType) })] }), _jsxs("label", { children: ["\u0422\u0438\u043F \u043A\u043E\u043D\u0442\u0435\u043D\u0442\u0430", _jsx(CustomSelect, { options: [
                                                                            { value: 'all', label: 'Все' },
                                                                            { value: 'mod', label: 'Моды' },
                                                                            { value: 'modpack', label: 'Модпаки' },
                                                                            { value: 'resourcepack', label: 'Ресурсы' },
                                                                            { value: 'shader', label: 'Шейдеры' }
                                                                        ], value: modrinthSearchType, onChange: (val) => setModrinthSearchType(val), placeholder: "\u0422\u0438\u043F" })] }), _jsx("button", { className: "button", onClick: () => searchModrinth(1), disabled: modrinthLoading, children: "\u0418\u0441\u043A\u0430\u0442\u044C" })] }), _jsxs("div", { className: "panel-title", style: { marginTop: 18 }, children: ["\u0420\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u044B \u043F\u043E\u0438\u0441\u043A\u0430 ", modrinthTotalHits ? `(${modrinthTotalHits} найдено)` : ''] }), _jsxs("div", { className: "search-results grid", children: [modrinthLoading && _jsx("div", { className: "hint", children: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u043E\u0432..." }), !modrinthLoading && modrinthSearchResults.length === 0 && _jsx("div", { className: "hint", children: "\u041D\u0435\u0442 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u043E\u0432. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0434\u0440\u0443\u0433\u043E\u0439 \u0437\u0430\u043F\u0440\u043E\u0441 \u0438\u043B\u0438 \u0441\u043C\u0435\u043D\u0438\u0442\u0435 \u0444\u0438\u043B\u044C\u0442\u0440\u044B." }), modrinthSearchResults.map((item) => (_jsxs("article", { className: "search-card modrinth-card", tabIndex: 0, onClick: () => openModrinthProject(item), onKeyDown: (event) => {
                                                                    if (event.key === 'Enter' || event.key === ' ') {
                                                                        event.preventDefault();
                                                                        openModrinthProject(item);
                                                                    }
                                                                }, children: [_jsxs("div", { className: "search-card-header", children: [_jsx("img", { src: item.icon_url || '', alt: item.title || item.name, className: "search-card-icon" }), _jsxs("div", { children: [_jsx("div", { className: "search-title", children: item.title || item.name }), _jsxs("div", { className: "search-meta", children: [formatModrinthProjectType(item.project_type, launcherLanguage), " \u2022 ", formatModrinthProjectCategory(item, launcherLanguage)] })] })] }), _jsxs("div", { className: "search-body", children: [_jsx("p", { children: item.description ? item.description.slice(0, 160) : 'Описание отсутствует.' }), _jsx("div", { className: "search-tags", children: getModrinthCategoryList(item).slice(0, 4).map((category) => (_jsx("span", { className: "tag", children: formatModrinthCategory(category, launcherLanguage) }, category))) })] }), _jsxs("div", { className: "search-footer", children: [_jsxs("div", { className: "search-card-stats", children: [_jsxs("span", { className: "small-text", children: ["\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0438: ", formatCompactNumber(item.downloads)] }), _jsxs("span", { className: "small-text", children: ["\u0412\u0435\u0440\u0441\u0438\u0439: ", item.versions?.length ?? 0] })] }), _jsxs("div", { className: "search-footer-actions", children: [_jsx("button", { className: "outline-button search-detail-button", onClick: (event) => {
                                                                                            event.stopPropagation();
                                                                                            openModrinthProject(item);
                                                                                        }, disabled: modrinthLoading, children: "\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u0435\u0435" }), _jsx("button", { className: "outline-button search-download-button", onClick: (event) => {
                                                                                            event.stopPropagation();
                                                                                            installModrinthProject(item);
                                                                                        }, disabled: modrinthLoading || isBusy, children: item.project_type === 'modpack' ? 'Скачать модпак' : 'Скачать' })] })] })] }, item.id)))] }), modrinthTotalHits > 20 && (_jsxs("div", { className: "pagination", style: { marginTop: 16 }, children: [_jsx("button", { className: "pagination-btn", disabled: modrinthPage <= 1 || modrinthLoading, onClick: () => searchModrinth(modrinthPage - 1), children: "\u2039 \u041D\u0430\u0437\u0430\u0434" }), _jsxs("div", { className: "pagination-info", children: ["\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 ", modrinthPage, " \u0438\u0437 ", Math.ceil(modrinthTotalHits / 20)] }), _jsx("button", { className: "pagination-btn", disabled: modrinthPage >= Math.ceil(modrinthTotalHits / 20) || modrinthLoading, onClick: () => searchModrinth(modrinthPage + 1), children: "\u0412\u043F\u0435\u0440\u0451\u0434 \u203A" })] }))] })) : (_jsxs("div", { className: "modrinth-project-view", children: [_jsxs("div", { className: "modrinth-project-toolbar", children: [_jsx("button", { className: "outline-button", onClick: closeModrinthProject, children: "\u2190 \u041A \u043F\u043E\u0438\u0441\u043A\u0443" }), _jsxs("div", { className: "modrinth-project-toolbar-actions", children: [_jsx("button", { className: "outline-button", onClick: () => selectedModrinthProject && openModrinthProject(selectedModrinthProject, true), disabled: modrinthDetailLoading, children: "\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C" }), _jsx("button", { className: "outline-button", onClick: () => selectedModrinthProject && window.launcher.openExternal(getModrinthProjectUrl(selectedModrinthProject)), children: "Modrinth" })] })] }), modrinthDetailLoading && _jsx("div", { className: "hint", children: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u0438 \u0432\u0435\u0440\u0441\u0438\u0439..." }), selectedModrinthProject && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "modrinth-project-hero", children: [_jsx("img", { src: selectedModrinthProject.icon_url || '', alt: selectedModrinthProject.title || selectedModrinthProject.name, className: "modrinth-project-icon" }), _jsxs("div", { className: "modrinth-project-copy", children: [_jsxs("div", { className: "modrinth-project-kicker", children: [formatModrinthProjectType(selectedModrinthProject.project_type, launcherLanguage), " \u2022 ", formatModrinthProjectCategory(selectedModrinthProject, launcherLanguage)] }), _jsx("h2", { children: selectedModrinthProject.title || selectedModrinthProject.name }), _jsx("p", { children: selectedModrinthProject.description || 'Описание отсутствует.' }), _jsx("div", { className: "search-tags", children: getModrinthCategoryList(selectedModrinthProject).slice(0, 8).map((category) => (_jsx("span", { className: "tag", children: formatModrinthCategory(category, launcherLanguage) }, category))) })] }), _jsxs("div", { className: "modrinth-project-metrics", children: [_jsxs("span", { children: [_jsx("strong", { children: formatCompactNumber(selectedModrinthProject.downloads) }), " \u0437\u0430\u0433\u0440\u0443\u0437\u043E\u043A"] }), _jsxs("span", { children: [_jsx("strong", { children: formatCompactNumber(selectedModrinthProject.followers) }), " \u043F\u043E\u0434\u043F\u0438\u0441\u0447\u0438\u043A\u043E\u0432"] }), _jsxs("span", { children: [_jsx("strong", { children: selectedModrinthVersions.length }), " \u0432\u0435\u0440\u0441\u0438\u0439"] }), _jsxs("span", { children: ["\u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E ", _jsx("strong", { children: formatModrinthDate(selectedModrinthProject.updated || selectedModrinthProject.date_modified, launcherLanguage) })] })] })] }), _jsxs("div", { className: "modrinth-project-tabs", role: "tablist", "aria-label": "\u0420\u0430\u0437\u0434\u0435\u043B\u044B \u043F\u0440\u043E\u0435\u043A\u0442\u0430", children: [_jsxs("button", { type: "button", className: modrinthProjectTab === 'versions' ? 'active' : '', onClick: () => setModrinthProjectTab('versions'), children: ["\u0412\u0435\u0440\u0441\u0438\u0438 ", _jsx("span", { children: selectedModrinthVersions.length })] }), _jsxs("button", { type: "button", className: modrinthProjectTab === 'images' ? 'active' : '', onClick: () => setModrinthProjectTab('images'), children: ["\u0418\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F ", _jsx("span", { children: selectedModrinthProjectImages.length })] }), _jsx("button", { type: "button", className: modrinthProjectTab === 'description' ? 'active' : '', onClick: () => setModrinthProjectTab('description'), children: "\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435" })] }), _jsxs("div", { className: "modrinth-project-layout", children: [_jsxs("div", { className: `modrinth-project-content-panel modrinth-project-content-${modrinthProjectTab}`, children: [modrinthProjectTab === 'versions' && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "modrinth-section-row", children: [_jsx("div", { className: "modrinth-section-title", children: "\u0412\u0435\u0440\u0441\u0438\u0438" }), _jsxs("span", { children: [filteredModrinthVersions.length, " \u0438\u0437 ", selectedModrinthVersions.length] })] }), _jsxs("div", { className: "modrinth-version-controls", children: [_jsx(CustomSelect, { options: [{ value: '', label: 'Все версии Minecraft' }, ...modrinthVersionGameOptions.map((item) => ({ value: item, label: item }))], value: modrinthVersionGameFilter, onChange: (val) => setModrinthVersionGameFilter(val), placeholder: "Minecraft" }), _jsx(CustomSelect, { options: [{ value: '', label: 'Все загрузчики' }, ...modrinthVersionLoaderOptions.map((item) => ({ value: item, label: item }))], value: modrinthVersionLoaderFilter, onChange: (val) => setModrinthVersionLoaderFilter(val), placeholder: "\u0417\u0430\u0433\u0440\u0443\u0437\u0447\u0438\u043A" }), _jsx(CustomSelect, { options: [
                                                                                                    { value: '', label: 'Любой релиз' },
                                                                                                    { value: 'release', label: 'Релиз' },
                                                                                                    { value: 'beta', label: 'Бета' },
                                                                                                    { value: 'alpha', label: 'Альфа' }
                                                                                                ], value: modrinthVersionReleaseFilter, onChange: (val) => setModrinthVersionReleaseFilter(val), placeholder: "\u0422\u0438\u043F" })] }), _jsxs("div", { className: "modrinth-version-list", children: [filteredModrinthVersions.length === 0 && _jsx("div", { className: "hint", children: "\u041D\u0435\u0442 \u0432\u0435\u0440\u0441\u0438\u0439 \u043F\u043E\u0434 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0435 \u0444\u0438\u043B\u044C\u0442\u0440\u044B." }), filteredModrinthVersions.map((version) => {
                                                                                                const selected = selectedModrinthVersion?.id === version.id;
                                                                                                return (_jsxs("button", { type: "button", className: `modrinth-version-row ${selected ? 'selected' : ''}`, onClick: () => setSelectedModrinthVersionId(version.id), children: [_jsxs("span", { className: "modrinth-version-main", children: [_jsx("strong", { children: version.name || version.version_number }), _jsxs("span", { children: [version.version_number, " \u2022 ", modrinthVersionTypeLabels[version.version_type] || version.version_type || 'версия', " \u2022 ", formatModrinthDate(version.date_published, launcherLanguage)] })] }), _jsxs("span", { className: "modrinth-version-tags", children: [Array.isArray(version.game_versions) && version.game_versions.slice(0, 2).map((gameVersion) => (_jsx("span", { children: gameVersion }, gameVersion))), Array.isArray(version.loaders) && version.loaders.slice(0, 1).map((loaderName) => (_jsx("span", { children: loaderName }, loaderName)))] })] }, version.id));
                                                                                            })] })] })), modrinthProjectTab === 'images' && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "modrinth-section-row", children: [_jsx("div", { className: "modrinth-section-title", children: "\u0418\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F \u043F\u0440\u043E\u0435\u043A\u0442\u0430" }), _jsx("span", { children: selectedModrinthProjectImages.length || 'нет изображений' })] }), selectedModrinthProjectImages.length === 0 ? (_jsx("div", { className: "hint", children: "\u0423 \u044D\u0442\u043E\u0433\u043E \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0439 \u043D\u0430 Modrinth." })) : (_jsxs("div", { className: "modrinth-gallery", children: [selectedModrinthImage && (_jsxs("div", { className: "modrinth-gallery-stage", children: [_jsx("img", { src: selectedModrinthImage.url, alt: selectedModrinthImage.title }), _jsxs("div", { className: "modrinth-gallery-caption", children: [_jsxs("div", { children: [_jsx("strong", { children: selectedModrinthImage.title }), selectedModrinthImage.description && _jsx("span", { children: selectedModrinthImage.description })] }), _jsx("button", { className: "outline-button", onClick: () => window.launcher.openExternal(selectedModrinthImage.raw_url || selectedModrinthImage.url), children: "\u041E\u0442\u043A\u0440\u044B\u0442\u044C" })] })] })), _jsx("div", { className: "modrinth-gallery-thumbs", children: selectedModrinthProjectImages.map((image, index) => (_jsxs("button", { type: "button", className: index === selectedModrinthImageIndex ? 'active' : '', onClick: () => setSelectedModrinthImageIndex(index), children: [_jsx("img", { src: image.url, alt: image.title }), _jsx("span", { children: image.title })] }, `${image.url}-${index}`))) })] }))] })), modrinthProjectTab === 'description' && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "modrinth-section-row", children: [_jsx("div", { className: "modrinth-section-title", children: "\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u043F\u0440\u043E\u0435\u043A\u0442\u0430" }), _jsx("span", { children: "Modrinth" })] }), _jsx("div", { className: "modrinth-markdown-text modrinth-description-panel-text", children: getProjectBodySummary(selectedModrinthProject).split('\n').filter(Boolean).map((line, index) => (_jsx("p", { children: line }, `${line.slice(0, 18)}-${index}`))) })] }))] }), _jsxs("aside", { className: "modrinth-install-panel", children: [selectedModrinthProjectType !== 'modpack' && (_jsxs("div", { className: "modrinth-install-target", children: [_jsx("span", { children: "\u0426\u0435\u043B\u044C \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0438" }), _jsx(CustomSelect, { options: modpackTargetOptions, value: selectedModpackTarget, onChange: (val) => setSelectedModpackTarget(val), placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043C\u043E\u0434\u043F\u0430\u043A" })] })), selectedModrinthProjectType !== 'modpack' && !selectedModpackProfile && (_jsx("div", { className: "target-warning", children: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043C\u043E\u0434\u043F\u0430\u043A \u0432 \u0431\u043B\u043E\u043A\u0435 \u0432\u044B\u0448\u0435, \u0447\u0442\u043E\u0431\u044B \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u0443\u044E \u0432\u0435\u0440\u0441\u0438\u044E." })), _jsxs("div", { className: "modrinth-install-bar", children: [_jsxs("div", { children: [_jsx("span", { children: "\u0412\u044B\u0431\u0440\u0430\u043D\u043E" }), _jsx("strong", { children: selectedModrinthVersion ? selectedModrinthVersion.version_number || selectedModrinthVersion.name : 'нет версии' })] }), _jsx("button", { className: "button", onClick: installSelectedModrinthVersion, disabled: !selectedModrinthVersion || isBusy || modrinthDetailLoading, children: selectedModrinthProjectType === 'modpack' ? 'Установить модпак' : 'Установить версию' })] }), selectedModrinthVersion && (_jsxs("div", { className: "modrinth-version-detail", children: [_jsxs("div", { children: [_jsx("span", { children: "\u0424\u0430\u0439\u043B" }), _jsx("strong", { children: summarizeVersionFile(selectedModrinthVersion) })] }), _jsxs("div", { children: [_jsx("span", { children: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0432\u0435\u0440\u0441\u0438\u0438" }), _jsx("strong", { children: formatCompactNumber(selectedModrinthVersion.downloads) })] }), _jsxs("div", { children: [_jsx("span", { children: "\u0417\u0430\u0432\u0438\u0441\u0438\u043C\u043E\u0441\u0442\u0438" }), _jsx("strong", { children: selectedModrinthVersion.dependencies?.length || 0 })] }), selectedModrinthVersion.changelog && (_jsx("p", { children: normalizeMarkdownText(selectedModrinthVersion.changelog).slice(0, 520) }))] })), _jsxs("div", { className: "modrinth-project-facts", children: [_jsxs("div", { children: [_jsx("span", { children: "\u041A\u043B\u0438\u0435\u043D\u0442" }), _jsx("strong", { children: formatSideSupport(selectedModrinthProject.client_side) })] }), _jsxs("div", { children: [_jsx("span", { children: "\u0421\u0435\u0440\u0432\u0435\u0440" }), _jsx("strong", { children: formatSideSupport(selectedModrinthProject.server_side) })] }), _jsxs("div", { children: [_jsx("span", { children: "\u041B\u0438\u0446\u0435\u043D\u0437\u0438\u044F" }), _jsx("strong", { children: selectedModrinthProject.license?.name || selectedModrinthProject.license?.id || 'не указана' })] }), _jsxs("div", { children: [_jsx("span", { children: "\u0421\u043E\u0437\u0434\u0430\u043D\u043E" }), _jsx("strong", { children: formatModrinthDate(selectedModrinthProject.published || selectedModrinthProject.date_created, launcherLanguage) })] })] }), _jsxs("div", { className: "modrinth-link-row", children: [selectedModrinthProject.source_url && _jsx("button", { className: "outline-button", onClick: () => window.launcher.openExternal(selectedModrinthProject.source_url), children: "Source" }), selectedModrinthProject.issues_url && _jsx("button", { className: "outline-button", onClick: () => window.launcher.openExternal(selectedModrinthProject.issues_url), children: "Issues" }), selectedModrinthProject.wiki_url && _jsx("button", { className: "outline-button", onClick: () => window.launcher.openExternal(selectedModrinthProject.wiki_url), children: "Wiki" }), selectedModrinthProject.discord_url && _jsx("button", { className: "outline-button", onClick: () => window.launcher.openExternal(selectedModrinthProject.discord_url), children: "Discord" })] })] })] })] }))] }))] }), modrinthBrowserView === 'search' && (_jsxs("div", { className: "panel panel small", children: [_jsx("div", { className: "panel-title", children: "\u0423\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u044B\u0435 \u0434\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F" }), _jsxs("div", { className: "installed-list", children: [modrinthInstalledAddons.length === 0 && Object.keys(organizedAddons.modpacks).length === 0 && (_jsx("div", { className: "hint", children: "\u041F\u043E\u043A\u0430 \u043D\u0435\u0442 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u044B\u0445 \u043C\u043E\u0434\u043E\u0432/\u0448\u0435\u0439\u0434\u0435\u0440\u043E\u0432/\u0440\u0435\u0441\u0443\u0440\u0441\u043E\u0432." })), organizedAddons.standaloneTotal > 0 && (_jsxs("div", { className: "modpack-section", children: [_jsxs("div", { className: "modpack-header", onClick: () => {
                                                                    setStandaloneExpanded(!standaloneExpanded);
                                                                    if (!standaloneExpanded)
                                                                        setExpandedModpacks(new Set());
                                                                }, style: { cursor: 'pointer' }, children: [_jsxs("div", { className: "modpack-title", children: [_jsx("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", xmlns: "http://www.w3.org/2000/svg", style: {
                                                                                    marginRight: 8,
                                                                                    transform: standaloneExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                                                                                    transition: 'transform 0.2s'
                                                                                }, children: _jsx("path", { d: "M9 18l6-6-6-6", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" }) }), _jsxs("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", xmlns: "http://www.w3.org/2000/svg", style: { marginRight: 8 }, children: [_jsx("path", { d: "M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2Z", stroke: "currentColor", strokeWidth: "1.6" }), _jsx("path", { d: "m8 5 4-3 4 3", stroke: "currentColor", strokeWidth: "1.6" })] }), "\u041E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0435 \u0434\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F", _jsxs("span", { className: "modpack-subtitle", children: [organizedAddons.standaloneTotal, " \u0434\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0439"] })] }), _jsx("div", { style: { display: 'flex', alignItems: 'center', gap: 8 }, children: _jsx("button", { className: "outline-button delete-button", onClick: (e) => {
                                                                                e.stopPropagation();
                                                                                deleteAllStandalone();
                                                                            }, style: { fontSize: 12, padding: '4px 8px' }, children: "\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0432\u0441\u0435" }) })] }), standaloneExpanded && (_jsx(motion.div, { className: "modpack-content", initial: { height: 0, opacity: 0 }, animate: { height: 'auto', opacity: 1 }, exit: { height: 0, opacity: 0 }, transition: { duration: 0.2 }, children: _jsxs("div", { className: "addon-category-grid", children: [renderAddonCategory('standalone', 'mods', organizedAddons.standalone.mods, getDefaultAddonCategory(organizedAddons.standalone)), renderAddonCategory('standalone', 'resourcepacks', organizedAddons.standalone.resourcepacks, getDefaultAddonCategory(organizedAddons.standalone)), renderAddonCategory('standalone', 'shaderpacks', organizedAddons.standalone.shaderpacks, getDefaultAddonCategory(organizedAddons.standalone))] }) }))] })), Object.values(organizedAddons.modpacks).map((pack) => {
                                                        const isExpanded = expandedModpacks.has(pack.key);
                                                        const categoryCounts = {
                                                            mods: pack.categories.mods.length,
                                                            resourcepacks: pack.categories.resourcepacks.length,
                                                            shaderpacks: pack.categories.shaderpacks.length
                                                        };
                                                        const defaultCategory = getDefaultAddonCategory(pack.categories);
                                                        return (_jsxs("div", { className: "modpack-section", children: [_jsxs("div", { className: "modpack-header", onClick: () => toggleModpackExpansion(pack.key), style: { cursor: 'pointer' }, children: [_jsxs("div", { className: "modpack-title", children: [_jsx("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", xmlns: "http://www.w3.org/2000/svg", style: {
                                                                                        marginRight: 8,
                                                                                        transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                                                                                        transition: 'transform 0.2s'
                                                                                    }, children: _jsx("path", { d: "M9 18l6-6-6-6", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" }) }), _jsxs("div", { className: "modpack-title-stack", children: [_jsx("span", { children: pack.title }), _jsxs("span", { className: "modpack-subtitle", children: [pack.gameVersion || 'Версия не указана', " \u2022 ", formatLoaderName(pack.loader, pack.loaderVersion), " \u2022 ", pack.total, " \u0434\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0439"] }), _jsxs("span", { className: "modpack-category-pills", children: [_jsxs("span", { children: ["\u041C\u043E\u0434\u044B ", categoryCounts.mods] }), _jsxs("span", { children: ["\u0420\u0435\u0441. ", categoryCounts.resourcepacks] }), _jsxs("span", { children: ["\u0428\u0435\u0439\u0434. ", categoryCounts.shaderpacks] })] })] })] }), _jsx("div", { style: { display: 'flex', alignItems: 'center', gap: 8 }, children: _jsx("button", { className: "outline-button delete-button", onClick: (e) => {
                                                                                    e.stopPropagation();
                                                                                    deleteModpack(pack.key, pack.title);
                                                                                }, style: { fontSize: 12, padding: '4px 8px' }, "aria-label": `Удалить модпак ${pack.title}`, title: "\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u043C\u043E\u0434\u043F\u0430\u043A", children: "\u00D7" }) })] }), isExpanded && (_jsx(motion.div, { className: "modpack-content", initial: { height: 0, opacity: 0 }, animate: { height: 'auto', opacity: 1 }, exit: { height: 0, opacity: 0 }, transition: { duration: 0.2 }, children: _jsxs("div", { className: "addon-category-grid", children: [renderAddonCategory(pack.key, 'mods', pack.categories.mods, defaultCategory), renderAddonCategory(pack.key, 'resourcepacks', pack.categories.resourcepacks, defaultCategory), renderAddonCategory(pack.key, 'shaderpacks', pack.categories.shaderpacks, defaultCategory)] }) }))] }, pack.key));
                                                    })] })] }))] })), activeTab === 'Author' && (_jsxs(motion.section, { className: "author-grid", initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] }, children: [_jsxs("div", { className: "author-hero", children: [_jsx("img", { src: authorModpacks[0]?.heroImage || heroWorkshopArtwork, alt: "", className: "author-hero-image" }), _jsx("div", { className: "author-hero-shade" }), _jsxs("div", { className: "author-hero-content", children: [_jsx("div", { className: "author-kicker", children: "\u0412\u0438\u0442\u0440\u0438\u043D\u0430 \u0430\u0432\u0442\u043E\u0440\u043E\u0432 \u0438 \u043A\u043E\u043B\u043B\u0430\u0431\u043E\u0432" }), _jsx("h1", { children: "\u0410\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u0435 \u043F\u0440\u043E\u0435\u043A\u0442\u044B" }), _jsx("p", { children: "\u0417\u0434\u0435\u0441\u044C \u0431\u0443\u0434\u0443\u0442 \u043B\u0438\u0447\u043D\u044B\u0435 \u0440\u0435\u043B\u0438\u0437\u044B, \u0441\u043E\u0432\u043C\u0435\u0441\u0442\u043D\u044B\u0435 \u0441\u0431\u043E\u0440\u043A\u0438 \u0438 \u0433\u043E\u0441\u0442\u0435\u0432\u044B\u0435 \u0440\u0430\u0431\u043E\u0442\u044B \u043E\u0442 \u0430\u0432\u0442\u043E\u0440\u043E\u0432 \u0441\u043E\u043E\u0431\u0449\u0435\u0441\u0442\u0432\u0430. \u041A\u0430\u0436\u0434\u0430\u044F \u0441\u0431\u043E\u0440\u043A\u0430 \u043E\u0442\u043C\u0435\u0447\u0435\u043D\u0430 \u0441\u0432\u043E\u0438\u043C \u0444\u043E\u0440\u043C\u0430\u0442\u043E\u043C, \u0430\u0432\u0442\u043E\u0440\u0441\u0442\u0432\u043E\u043C \u0438 \u0433\u043E\u0442\u043E\u0432\u0430 \u043A \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0435 \u043F\u0440\u044F\u043C\u043E \u0438\u0437 \u043B\u0430\u0443\u043D\u0447\u0435\u0440\u0430." }), _jsxs("div", { className: "author-hero-pills", "aria-label": "\u0424\u043E\u0440\u043C\u0430\u0442\u044B \u0430\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u0445 \u0441\u0431\u043E\u0440\u043E\u043A", children: [_jsx("span", { children: "\u041B\u0438\u0447\u043D\u044B\u0435 \u043F\u0440\u043E\u0435\u043A\u0442\u044B" }), _jsx("span", { children: "\u041A\u043E\u043B\u043B\u0430\u0431\u044B" }), _jsx("span", { children: "\u0413\u043E\u0441\u0442\u0435\u0432\u044B\u0435 \u0440\u0435\u043B\u0438\u0437\u044B" })] })] })] }), _jsx("div", { className: "author-pack-list", children: authorModpacks.map((pack, idx) => {
                                            const selectedVersion = getSelectedAuthorVersion(pack);
                                            const selectedModpackKey = getAuthorModpackKey(pack, selectedVersion);
                                            const projectProfile = profiles.find((profile) => profile.id === getAuthorProfileId(pack));
                                            const selectedInstalledProfile = projectProfile && getProfileModpackKey(projectProfile) === selectedModpackKey
                                                ? projectProfile
                                                : null;
                                            const activeInstalledVersion = projectProfile
                                                ? pack.versions.find((version) => getProfileModpackKey(projectProfile) === getAuthorModpackKey(pack, version))
                                                : null;
                                            const installed = Boolean(selectedInstalledProfile);
                                            return (_jsxs(motion.article, { className: "author-pack-card", initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, delay: idx * 0.08 }, children: [_jsxs("div", { className: "author-pack-art", children: [_jsx("img", { src: pack.image, alt: "" }), _jsx("div", { className: "author-pack-badge", children: "CurseForge" })] }), _jsxs("div", { className: "author-pack-main", children: [_jsxs("div", { className: "author-pack-heading", children: [_jsxs("div", { children: [_jsx("div", { className: "author-pack-eyebrow", children: pack.subtitle }), _jsx("h2", { children: pack.title }), _jsxs("div", { className: "author-pack-meta", children: [_jsx("span", { children: pack.projectType }), _jsx("span", { children: pack.credit })] })] }), _jsx("span", { className: `author-install-state ${installed ? 'installed' : ''}`, children: installed
                                                                            ? 'Установлено'
                                                                            : activeInstalledVersion
                                                                                ? `Активна ${getAuthorVersionShortLabel(activeInstalledVersion)}`
                                                                                : 'Доступно' })] }), _jsx("p", { children: pack.description }), _jsx("div", { className: "author-pack-tags", children: pack.tags.map((tag) => _jsx("span", { children: tag }, tag)) }), _jsxs("div", { className: "author-pack-facts", children: [_jsxs("div", { className: "author-version-fact", children: [_jsx("span", { children: "\u0412\u0435\u0440\u0441\u0438\u044F" }), _jsx(AuthorVersionDropdown, { pack: pack, selectedVersion: selectedVersion, projectProfile: projectProfile, onChange: (fileId) => setAuthorSelectedVersions((prev) => ({ ...prev, [pack.id]: fileId })) })] }), _jsxs("div", { children: [_jsx("span", { children: "Minecraft" }), _jsx("strong", { children: selectedVersion.gameVersion })] }), _jsxs("div", { children: [_jsx("span", { children: "\u0417\u0430\u0433\u0440\u0443\u0437\u0447\u0438\u043A" }), _jsx("strong", { children: selectedVersion.loaderLabel })] }), _jsxs("div", { children: [_jsx("span", { children: "\u0420\u0430\u0437\u043C\u0435\u0440 ZIP" }), _jsx("strong", { children: formatFileSize(selectedVersion.fileSize) })] }), _jsxs("div", { children: [_jsx("span", { children: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0432\u0435\u0440\u0441\u0438\u0438" }), _jsx("strong", { children: formatCompactNumber(selectedVersion.downloads) })] }), _jsxs("div", { children: [_jsx("span", { children: "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E" }), _jsx("strong", { children: formatModrinthDate(selectedVersion.updatedAt, launcherLanguage) })] })] }), _jsxs("div", { className: "author-pack-actions", children: [selectedInstalledProfile ? (_jsx("button", { className: "button", onClick: () => launchProfile(selectedInstalledProfile), disabled: isBusy || gameRunning, children: gameRunning ? 'Игра запущена' : 'Играть' })) : (_jsx("button", { className: "button", onClick: () => installAuthorModpack(pack, selectedVersion), disabled: isBusy, children: "\u0423\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u0443\u044E" })), selectedInstalledProfile && (_jsx("button", { className: "outline-button", onClick: () => installAuthorModpack(pack, selectedVersion), disabled: isBusy, children: "\u041F\u0435\u0440\u0435\u0443\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C" })), projectProfile && !selectedInstalledProfile && (_jsx("button", { className: "outline-button", onClick: () => launchProfile(projectProfile), disabled: isBusy || gameRunning, children: "\u0418\u0433\u0440\u0430\u0442\u044C \u0432 \u0430\u043A\u0442\u0438\u0432\u043D\u0443\u044E" })), _jsx("button", { className: "outline-button", onClick: () => window.launcher.openExternal(pack.url), children: "CurseForge" }), _jsx("button", { className: "outline-button", onClick: () => window.launcher.openExternal(`${pack.url}/files/${selectedVersion.fileId}`), children: "\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u0432\u0435\u0440\u0441\u0438\u0438" })] })] })] }, pack.id));
                                        }) }), _jsxs(motion.div, { className: "author-roadmap-note", initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, delay: 0.12 }, children: [_jsxs("div", { children: [_jsx("span", { className: "author-roadmap-kicker", children: "\u0421\u043A\u043E\u0440\u043E \u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0435" }), _jsx("strong", { children: "\u041D\u043E\u0432\u044B\u0435 \u0440\u0435\u043B\u0438\u0437\u044B \u0438 \u043A\u043E\u043B\u043B\u0430\u0431\u044B" })] }), _jsx("p", { children: "\u0420\u0430\u0437\u0434\u0435\u043B \u0431\u0443\u0434\u0435\u0442 \u043F\u043E\u043F\u043E\u043B\u043D\u044F\u0442\u044C\u0441\u044F \u0430\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u043C\u0438 \u0441\u0431\u043E\u0440\u043A\u0430\u043C\u0438, \u0441\u043E\u0432\u043C\u0435\u0441\u0442\u043D\u044B\u043C\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430\u043C\u0438 \u0438 \u0433\u043E\u0441\u0442\u0435\u0432\u044B\u043C\u0438 \u0440\u0435\u043B\u0438\u0437\u0430\u043C\u0438. \u0421\u043B\u0435\u0434\u0438\u0442\u0435 \u0437\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F\u043C\u0438: \u043D\u043E\u0432\u044B\u0435 \u043F\u0440\u043E\u0435\u043A\u0442\u044B \u043F\u043E\u044F\u0432\u044F\u0442\u0441\u044F \u0437\u0434\u0435\u0441\u044C, \u043A\u043E\u0433\u0434\u0430 \u0431\u0443\u0434\u0443\u0442 \u0433\u043E\u0442\u043E\u0432\u044B \u043A \u0437\u0430\u043F\u0443\u0441\u043A\u0443 \u0438\u0437 KuroLauncher." })] })] })), activeTab === 'Settings' && (_jsxs("section", { className: "settings-grid settings-page-grid", children: [_jsxs("div", { className: "panel large settings-main-panel", children: [_jsxs("div", { className: "settings-panel-header", children: [_jsxs("div", { children: [_jsx("div", { className: "panel-title", children: "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438" }), _jsx("p", { className: "settings-panel-caption", children: "\u0418\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441, \u0437\u0430\u043F\u0443\u0441\u043A \u0438 \u043F\u043E\u0432\u0435\u0434\u0435\u043D\u0438\u0435 \u043B\u0430\u0443\u043D\u0447\u0435\u0440\u0430." })] }), _jsxs("span", { className: "settings-panel-badge", children: ["KuroLauncher ", APP_VERSION] })] }), _jsxs("div", { className: "form-grid settings-form-grid", children: [_jsxs("label", { children: ["\u0410\u043A\u0446\u0435\u043D\u0442", _jsx("div", { style: { marginTop: 8 }, children: _jsx(CustomSelect, { options: [
                                                                        { value: 'red', label: 'Красный' },
                                                                        { value: 'pink', label: 'Розовый' },
                                                                        { value: 'violet', label: 'Фиолетовый' },
                                                                        { value: 'white', label: 'Белый' }
                                                                    ], value: settings.accent || 'red', onChange: (val) => setSettings({ ...settings, accent: val }), placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0430\u043A\u0446\u0435\u043D\u0442" }) })] }), _jsxs("label", { children: ["\u0422\u0435\u043C\u0430", _jsx("div", { style: { marginTop: 8 }, children: _jsx(CustomSelect, { options: [{ value: 'dark', label: 'Тёмная' }, { value: 'light', label: 'Светлая' }], value: settings.theme, onChange: (val) => setSettings({ ...settings, theme: val }), placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0442\u0435\u043C\u0443" }) })] }), _jsxs("label", { children: ["\u042F\u0437\u044B\u043A \u043B\u0430\u0443\u043D\u0447\u0435\u0440\u0430", _jsx("div", { style: { marginTop: 8 }, children: _jsx(CustomSelect, { options: [
                                                                        { value: 'ru', label: 'Русский' },
                                                                        { value: 'en', label: 'Английский' }
                                                                    ], value: launcherLanguage, onChange: (val) => setSettings({ ...settings, language: val }), placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u044F\u0437\u044B\u043A" }) })] }), _jsxs("label", { className: "settings-font-field", children: ["\u0428\u0440\u0438\u0444\u0442 \u043B\u0430\u0443\u043D\u0447\u0435\u0440\u0430", _jsx("div", { style: { marginTop: 8 }, children: _jsx(CustomSelect, { options: [
                                                                        { value: 'classic', label: 'Классический' },
                                                                        { value: 'minecraft', label: 'Майнкрафт' }
                                                                    ], value: launcherFontStyle, onChange: (val) => setSettings({ ...settings, fontStyle: val }), placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0448\u0440\u0438\u0444\u0442" }) })] }), _jsxs("label", { children: ["\u041F\u0443\u0442\u044C \u043A Java", _jsx("input", { value: settings.javaPath, onChange: (e) => setSettings({ ...settings, javaPath: e.target.value }) })] }), _jsxs("label", { children: ["\u041F\u0430\u043C\u044F\u0442\u044C (RAM)", _jsx("div", { style: { marginTop: 8 }, children: _jsx(CustomSelect, { options: ramOptions, value: settings.ram || 'auto', onChange: (val) => setSettings({ ...settings, ram: val }), placeholder: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043F\u0430\u043C\u044F\u0442\u044C" }) })] }), _jsxs("label", { children: ["Offline LAN Compatibility", _jsx("div", { style: { marginTop: 8 }, children: _jsx(CustomSelect, { options: [
                                                                        { value: 'auto', label: 'Auto' },
                                                                        { value: 'enabled', label: 'Enabled' },
                                                                        { value: 'disabled', label: 'Disabled' }
                                                                    ], value: settings.offlineLanCompatibility || 'auto', onChange: (val) => setSettings({ ...settings, offlineLanCompatibility: val }) }) })] }), _jsxs("label", { className: "settings-game-folder-field", children: ["\u0424\u0430\u0439\u043B\u044B \u0438\u0433\u0440\u044B", _jsx("div", { children: _jsxs("button", { type: "button", className: "outline-button settings-folder-button", "aria-label": "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u043F\u0430\u043F\u043A\u0443 \u0438\u0433\u0440\u044B", onClick: handleOpenGameFolder, children: [_jsx(Icon, { name: "folder" }), _jsx("span", { children: "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u043F\u0430\u043F\u043A\u0443 \u0438\u0433\u0440\u044B" })] }) })] }), _jsxs("button", { type: "button", className: `settings-toggle-card ${settings.fullscreen ? 'active' : ''}`, onClick: () => setSettings({ ...settings, fullscreen: !settings.fullscreen }), "aria-pressed": settings.fullscreen, children: [_jsxs("div", { className: "settings-toggle-copy", children: [_jsx("span", { className: "settings-toggle-eyebrow", children: "\u0417\u0430\u043F\u0443\u0441\u043A" }), _jsx("span", { className: "settings-toggle-title", children: "\u041F\u043E\u043B\u043D\u043E\u044D\u043A\u0440\u0430\u043D\u043D\u044B\u0439 \u0440\u0435\u0436\u0438\u043C" }), _jsx("span", { className: "settings-toggle-text", children: "Minecraft \u0431\u0443\u0434\u0435\u0442 \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0442\u044C\u0441\u044F \u0441\u0440\u0430\u0437\u0443 \u043D\u0430 \u0432\u0435\u0441\u044C \u044D\u043A\u0440\u0430\u043D \u043F\u0440\u0438 \u0437\u0430\u043F\u0443\u0441\u043A\u0435 \u0438\u0437 \u043B\u0430\u0443\u043D\u0447\u0435\u0440\u0430." })] }), _jsx("span", { className: `settings-toggle-pill ${settings.fullscreen ? 'active' : ''}`, children: _jsx("span", { className: "settings-toggle-thumb" }) })] }), _jsx("button", { className: "button", onClick: handleSaveSettings, children: "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438" })] })] }), _jsxs("div", { className: "settings-side-stack", children: [_jsxs("div", { className: "panel small auth-panel settings-side-panel", children: [_jsx("div", { className: "panel-title", children: "\u0410\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F" }), _jsxs("label", { children: ["Email", _jsx("input", { value: loginState.email, onChange: (e) => setLoginState({ ...loginState, email: e.target.value }) })] }), _jsxs("label", { children: ["\u041F\u0430\u0440\u043E\u043B\u044C", _jsx("input", { type: "password", value: loginState.password, onChange: (e) => setLoginState({ ...loginState, password: e.target.value }) })] }), _jsxs("div", { className: "button-row", children: [_jsx("button", { className: "outline-button", onClick: () => setRegisterMode(!registerMode), children: registerMode ? 'Войти' : 'Регистрация' }), _jsx("button", { className: "button", onClick: handleLogin, children: registerMode ? 'Зарегистрироваться' : 'Войти' })] }), _jsx("p", { className: "hint", children: "\u041B\u043E\u043A\u0430\u043B\u044C\u043D\u0430\u044F \u0430\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F \u0445\u0440\u0430\u043D\u0438\u0442\u0441\u044F \u0431\u0435\u0437\u043E\u043F\u0430\u0441\u043D\u043E \u0432 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435 KuroLauncher." })] }), _jsxs("div", { className: "panel profile-settings-panel settings-profile-panel", children: [_jsxs("div", { className: "profile-settings-heading", children: [_jsxs("div", { children: [_jsx("div", { className: "panel-title", children: "\u041F\u0440\u043E\u0444\u0438\u043B\u044C \u043B\u0430\u0443\u043D\u0447\u0435\u0440\u0430" }), _jsx("p", { className: "profile-settings-caption", children: "\u0418\u043C\u044F, \u0441\u0442\u0430\u0442\u0443\u0441 \u0438 \u0430\u0432\u0430\u0442\u0430\u0440 \u0434\u043B\u044F \u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441\u0430 KuroLauncher." })] }), _jsx("span", { className: "profile-settings-badge", children: auth.loggedIn ? 'Аккаунт' : 'Локальный' })] }), _jsxs("div", { className: "profile-settings-layout", children: [_jsxs("div", { className: "profile-settings-preview", children: [_jsxs("div", { className: "profile-settings-avatar-stack", children: [_jsxs("label", { className: `profile-settings-avatar ${launcherAvatar ? 'has-image' : ''}`, children: [_jsx("input", { type: "file", accept: "image/png,image/jpeg,image/webp", onChange: handleAvatarUpload, "aria-label": "\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u0430\u0432\u0430\u0442\u0430\u0440 \u043F\u0440\u043E\u0444\u0438\u043B\u044F" }), launcherAvatar ? _jsx("img", { src: launcherAvatar, alt: "" }) : _jsx("span", { children: userInitials })] }), _jsxs("div", { className: "profile-settings-avatar-actions", children: [_jsxs("label", { className: "outline-button profile-avatar-upload", children: ["\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u0430\u0432\u0430\u0442\u0430\u0440", _jsx("input", { type: "file", accept: "image/png,image/jpeg,image/webp", onChange: handleAvatarUpload, "aria-label": "\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u0430\u0432\u0430\u0442\u0430\u0440 \u043F\u0440\u043E\u0444\u0438\u043B\u044F" })] }), _jsx("button", { className: "outline-button", onClick: () => setSettings({ ...settings, avatarDataUrl: '' }), children: "\u0421\u0431\u0440\u043E\u0441\u0438\u0442\u044C \u0430\u0432\u0430\u0442\u0430\u0440" })] })] }), _jsxs("div", { className: "profile-settings-preview-copy", children: [_jsx("strong", { children: launcherProfileName }), _jsx("span", { children: launcherProfileSubtitle })] })] }), _jsxs("div", { className: "profile-settings-form", children: [_jsxs("label", { children: ["\u0418\u043C\u044F \u0432 \u043B\u0430\u0443\u043D\u0447\u0435\u0440\u0435", _jsx("input", { value: settings.profileName || '', maxLength: 32, placeholder: auth.loggedIn ? 'Пользователь' : 'Гость', onChange: (e) => setSettings({ ...settings, profileName: e.target.value.slice(0, 32) }) })] }), _jsxs("label", { className: "profile-settings-wide", children: ["\u0421\u0442\u0430\u0442\u0443\u0441", _jsx("textarea", { value: settings.profileStatus || '', maxLength: 80, rows: 2, placeholder: "\u0413\u043E\u0442\u043E\u0432 \u043A \u0437\u0430\u043F\u0443\u0441\u043A\u0443", onChange: (e) => setSettings({ ...settings, profileStatus: e.target.value.slice(0, 80) }) })] }), _jsx("button", { className: "button profile-settings-save", onClick: handleSaveSettings, children: "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043F\u0440\u043E\u0444\u0438\u043B\u044C" })] })] })] })] })] }))] })] }), confirmDialog && (_jsx("div", { className: "modal-overlay", onClick: () => confirmDialog.onCancel?.(), children: _jsxs("div", { className: "modal-content", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { children: confirmDialog.onCancel ? 'Подтверждение' : 'Внимание' }), _jsx("p", { children: confirmDialog.message }), _jsxs("div", { className: "modal-actions", children: [confirmDialog.onCancel && (_jsx("button", { className: "outline-button", onClick: () => confirmDialog.onCancel?.(), children: "\u041E\u0442\u043C\u0435\u043D\u0430" })), _jsx("button", { className: "btn btn-primary", onClick: () => confirmDialog.onConfirm(), children: "OK" })] })] }) }))] }));
}
export default App;
