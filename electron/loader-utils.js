function parseMavenMetadataVersions(xml) {
  if (typeof xml !== 'string') return []
  return Array.from(xml.matchAll(/<version>([^<]+)<\/version>/g), (match) => match[1].trim())
    .filter(Boolean)
}

function compareVersionStringsDesc(a, b) {
  return String(b).localeCompare(String(a), undefined, { numeric: true, sensitivity: 'base' })
}

function getMinecraftReleaseParts(versionId) {
  const match = String(versionId || '').match(/^(\d+)\.(\d+)(?:\.(\d+))?$/)
  if (!match) return null
  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
    patch: Number.parseInt(match[3] || '0', 10),
    hasPatch: match[3] !== undefined
  }
}

function isLegacyForgeClientVersion(versionId) {
  const parts = getMinecraftReleaseParts(versionId)
  return Boolean(parts && parts.major === 1 && parts.minor < 4)
}

function normalizeForgeVersionFromArtifact(artifactVersion, minecraftVersion) {
  const prefix = `${minecraftVersion}-`
  if (!String(artifactVersion).startsWith(prefix)) return null

  let forgeVersion = String(artifactVersion).slice(prefix.length)
  const duplicatedMinecraftSuffix = `-${minecraftVersion}`
  if (forgeVersion.endsWith(duplicatedMinecraftSuffix)) {
    forgeVersion = forgeVersion.slice(0, -duplicatedMinecraftSuffix.length)
  }
  return forgeVersion || null
}

function buildForgeVersionsFromMaven(xml, minecraftVersion) {
  const matchingArtifacts = parseMavenMetadataVersions(xml)
    .filter((version) => version.startsWith(`${minecraftVersion}-`))
    .sort(compareVersionStringsDesc)

  const legacyClient = isLegacyForgeClientVersion(minecraftVersion)
  const legacyUniversal = /^1\.4(?:\.|$)/.test(minecraftVersion)

  return matchingArtifacts.map((artifactVersion, index) => {
    const version = normalizeForgeVersionFromArtifact(artifactVersion, minecraftVersion)
    const baseUrl = `https://maven.minecraftforge.net/net/minecraftforge/forge/${artifactVersion}/forge-${artifactVersion}`
    const result = {
      version,
      mcversion: minecraftVersion,
      type: index === 0 ? 'latest' : 'common',
      stable: index === 0,
      artifactVersion
    }

    if (legacyClient) {
      result.legacyClient = { path: `${baseUrl}-client.zip` }
    } else if (legacyUniversal) {
      result.universal = { path: `${baseUrl}-universal.zip`, sha1: '', md5: '' }
    } else {
      result.installer = { path: `${baseUrl}-installer.jar`, sha1: '', md5: '' }
    }
    return result
  }).filter((item) => item.version)
}

function normalizeForgeSiteVersions(result, minecraftVersion) {
  const versions = Array.isArray(result) ? result : result?.versions || []
  return versions
    .filter((item) => item && item.version)
    .map((item) => ({
      ...item,
      mcversion: item.mcversion || minecraftVersion,
      stable: item.stable === true || item.type === 'recommended' || item.type === 'latest'
    }))
}

function resolveNeoForgeMavenTarget(minecraftVersion) {
  const value = String(minecraftVersion || '').trim()
  const parts = getMinecraftReleaseParts(value)
  if (!parts) return null

  if (value === '1.20.1') {
    return {
      project: 'forge',
      metadataUrl: 'https://maven.neoforged.net/releases/net/neoforged/forge/maven-metadata.xml',
      prefix: '1.20.1-'
    }
  }

  if (parts.major === 1) {
    if (parts.minor < 20 || (parts.minor === 20 && parts.patch < 2)) return null
    return {
      project: 'neoforge',
      metadataUrl: 'https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml',
      prefix: `${parts.minor}.${parts.patch}.`
    }
  }

  // Starting with Minecraft 26.1, NeoForge keeps the complete CalVer game
  // version and inserts an explicit zero patch when Minecraft omits it.
  if (parts.major >= 26) {
    return {
      project: 'neoforge',
      metadataUrl: 'https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml',
      prefix: `${parts.major}.${parts.minor}.${parts.hasPatch ? parts.patch : 0}.`
    }
  }

  return null
}

function buildNeoForgeVersionsFromMaven(xml, minecraftVersion) {
  const target = resolveNeoForgeMavenTarget(minecraftVersion)
  if (!target) return []

  return parseMavenMetadataVersions(xml)
    .filter((version) => version.startsWith(target.prefix))
    .sort(compareVersionStringsDesc)
    .map((version) => ({
      version,
      mcversion: minecraftVersion,
      project: target.project,
      stable: !/(?:alpha|beta)/i.test(version)
    }))
}

function isNeoForgeMinecraftVersionPotentiallySupported(versionId) {
  return resolveNeoForgeMavenTarget(versionId) !== null
}

module.exports = {
  parseMavenMetadataVersions,
  compareVersionStringsDesc,
  getMinecraftReleaseParts,
  isLegacyForgeClientVersion,
  normalizeForgeVersionFromArtifact,
  buildForgeVersionsFromMaven,
  normalizeForgeSiteVersions,
  resolveNeoForgeMavenTarget,
  buildNeoForgeVersionsFromMaven,
  isNeoForgeMinecraftVersionPotentiallySupported
}
