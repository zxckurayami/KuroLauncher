const fs = require('node:fs/promises')
const path = require('node:path')

function isSkinLoaderFile(name) {
  return typeof name === 'string' && !/[\\/]/.test(name) && /customskinloader.*\.jar(?:\.disabled)?$/i.test(name)
}

function getSkinIntegrationSkipReason({ marker = {}, managedModPresent = true, hasDisabledMod = false, explicitSave = false }) {
  if (explicitSave) return null
  if (marker.disabled === true) return 'user_disabled'
  if (hasDisabledMod || (marker.customSkinLoader?.fileName && !managedModPresent)) return 'mod_removed'
  return null
}

async function readObject(filename) {
  try {
    const value = JSON.parse(await fs.readFile(filename, 'utf8'))
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch (error) { if (error.code === 'ENOENT') return {}; throw error }
}

async function writeObject(filename, value) {
  await fs.mkdir(path.dirname(filename), { recursive: true })
  await fs.writeFile(filename, JSON.stringify(value, null, 2), 'utf8')
}

async function removeProfileSkin({ profileId, skinFile, gameDirectory, removeFile = filename => fs.unlink(filename), onDisabled = async () => {} }) {
  const dataDir = path.join(path.resolve(gameDirectory), 'CustomSkinLoader')
  const modsDir = path.join(path.resolve(gameDirectory), 'mods')
  const markerPath = path.join(dataDir, 'kuro-launcher.json')
  const configPath = path.join(dataDir, 'CustomSkinLoader.json')
  const marker = await readObject(markerPath)
  const record = marker.profileSkins?.[profileId]
  const remaining = { ...(marker.profileSkins || {}) }
  delete remaining[profileId]
  // Persist the opt-out before touching files, including when a locked file prevents deletion.
  await writeObject(markerPath, { ...marker, managedBy: 'KuroLauncher', disabled: true,
    profileSkins: remaining, updatedAt: new Date().toISOString() })
  await onDisabled()

  const candidates = new Set([path.resolve(skinFile)])
  const localRoot = path.join(dataDir, 'LocalSkin', 'skins')
  for (const relative of [record?.localSkin, ...(Array.isArray(record?.localSkins) ? record.localSkins : [])]) {
    if (typeof relative !== 'string') continue
    const filename = path.resolve(dataDir, relative)
    const inside = path.relative(localRoot, filename)
    const shared = Object.values(remaining).some(other => other?.localSkin === relative || other?.localSkins?.includes(relative))
    if (inside && !inside.startsWith('..') && !path.isAbsolute(inside) && /\.png$/i.test(filename) && !shared) candidates.add(filename)
  }
  let mods = []
  try { mods = await fs.readdir(modsDir, { withFileTypes: true }) }
  catch (error) { if (error.code !== 'ENOENT') throw error }
  for (const entry of mods) if (entry.isFile() && isSkinLoaderFile(entry.name)) candidates.add(path.join(modsDir, entry.name))
  const managed = marker.customSkinLoader
  if (managed?.managedBy === 'KuroLauncher' && managed.projectId === 'customskinloader' &&
      typeof managed.fileName === 'string' && !/[\\/]/.test(managed.fileName) && /\.jar$/i.test(managed.fileName)) {
    candidates.add(path.join(modsDir, managed.fileName))
    candidates.add(path.join(modsDir, `${managed.fileName}.disabled`))
  }

  const removedFiles = []
  for (const filename of candidates) {
    try { if (!(await fs.lstat(filename)).isFile()) continue }
    catch (error) { if (error.code === 'ENOENT') continue; throw error }
    await removeFile(filename)
    removedFiles.push(path.basename(filename))
  }
  if (Object.keys(remaining).length === 0) {
    const config = await readObject(configPath)
    if (Array.isArray(config.loadlist)) {
      config.loadlist = config.loadlist.filter(entry => entry?.name !== 'KuroLauncher LocalSkin')
      await writeObject(configPath, config)
    }
  }
  return { removedFiles }
}

module.exports = { isSkinLoaderFile, getSkinIntegrationSkipReason, removeProfileSkin }
