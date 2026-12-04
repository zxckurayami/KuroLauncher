const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const { hasOnlineCredentials } = require('./auth-utils')

const OFFLINE_LAN_VERSION = '1.0.0'

function normalizeOfflineLanMode(value) {
  return ['auto', 'enabled', 'disabled'].includes(value) ? value : 'auto'
}

function shouldEnableOfflineLan({ mode, auth, authorization, loader }) {
  // An expired Microsoft session must NEVER accidentally enable this module.
  const officialAccount = auth?.provider === 'microsoft' || auth?.meta?.type === 'msa'
    || hasOnlineCredentials(auth)
  return normalizeOfflineLanMode(mode) !== 'disabled' && !officialAccount
    && authorization?.meta?.offline === true && authorization.access_token === '0'
    && ['forge', 'fabric', 'quilt', 'neoforge'].includes(String(loader || '').toLowerCase())
}

function parseOfflineLanMappings(text) {
  if (typeof text !== 'string') throw new Error('Minecraft client mappings unavailable')
  let scope = '', integratedClass = '', init = '', setter = ''
  for (const line of text.split(/\r?\n/)) {
    const definition = /^([^\s]+) -> ([^\s]+):$/.exec(line)
    if (definition) {
      scope = definition[1]
      if (scope === 'net.minecraft.client.server.IntegratedServer') integratedClass = definition[2].replace(/\./g, '/')
    } else if (scope === 'net.minecraft.client.server.IntegratedServer') {
      const match = /\bboolean initServer\(\) -> ([\w$]+)$/.exec(line)
      if (match) init = match[1]
    } else if (scope === 'net.minecraft.server.MinecraftServer') {
      const match = /\bvoid setUsesAuthentication\(boolean\) -> ([\w$]+)$/.exec(line)
      if (match) setter = match[1]
    }
  }
  if (![integratedClass, init, setter].every(Boolean)) throw new Error('Unsupported Minecraft integrated-server mappings')
  return { integratedClass, init, setter }
}

function validateMappingsMetadata(download) {
  if (!download?.url || !/^https:\/\/(piston-data\.mojang\.com|launcher\.mojang\.com)\//.test(download.url)
      || !/^[a-f0-9]{40}$/i.test(download.sha1 || '')) throw new Error('Invalid official Minecraft mappings metadata')
}

function verifyMappingsDownload(buffer, download) {
  validateMappingsMetadata(download)
  if ((download.size && buffer.length !== download.size)
      || crypto.createHash('sha1').update(buffer).digest('hex') !== download.sha1.toLowerCase()) {
    throw new Error('Minecraft client mappings checksum mismatch')
  }
  return parseOfflineLanMappings(buffer.toString('utf8'))
}

async function prepareOfflineLanAgent({ directory, mappings }) {
  const filename = `kuro-offline-lan-${OFFLINE_LAN_VERSION}.jar`
  const bundled = await fs.readFile(path.join(__dirname, 'offline-lan', filename))
  // Java cannot read Electron's ASAR virtual filesystem. Use a content-addressed
  // private cache, not the persistent mods directory shared with online launches.
  const digest = crypto.createHash('sha256').update(bundled).digest('hex')
  const target = path.join(directory, `${digest}-${filename}`)
  await fs.mkdir(directory, { recursive: true })
  const existing = await fs.readFile(target).catch(() => null)
  if (!existing || !existing.equals(bundled)) await fs.writeFile(target, bundled)
  const values = [mappings.integratedClass, mappings.init, mappings.setter]
  if (!values.every(value => typeof value === 'string' && /^[\w/$]+$/.test(value))) throw new Error('Invalid offline LAN agent mappings')
  return `-javaagent:${target}=${values.join(',')}`
}

function getOfflineLanLogLines({ enabled, loader, minecraft, reason }) {
  const label = { forge: 'Forge', fabric: 'Fabric', quilt: 'Quilt', neoforge: 'NeoForge' }[loader] || 'Vanilla'
  return [
    `[LAN] Offline LAN compatibility: ${enabled ? 'enabled' : 'disabled'}`,
    `[LAN] Loader: ${label}`,
    `[LAN] Minecraft: ${minecraft}`,
    `[LAN] e4mc compatibility module: ${OFFLINE_LAN_VERSION}${enabled ? '' : ' (not loaded)'}`,
    ...(reason ? [`[LAN] ${reason}`] : [])
  ]
}

module.exports = { OFFLINE_LAN_VERSION, normalizeOfflineLanMode, shouldEnableOfflineLan,
  parseOfflineLanMappings, validateMappingsMetadata, verifyMappingsDownload, prepareOfflineLanAgent, getOfflineLanLogLines }
