const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { isSkinLoaderFile, getSkinIntegrationSkipReason, removeProfileSkin } = require('../electron/skin-management-utils')

test('Deleted/disabled skin mods are never silently restored; explicit skin saving opts in again', () => {
  assert.equal(getSkinIntegrationSkipReason({ marker: { disabled: true } }), 'user_disabled')
  for (const managedBy of ['KuroLauncher', 'external']) {
    assert.equal(getSkinIntegrationSkipReason({ marker: { customSkinLoader: { managedBy, fileName: 'CustomSkinLoader.jar' } }, managedModPresent: false }), 'mod_removed')
  }
  assert.equal(getSkinIntegrationSkipReason({ hasDisabledMod: true }), 'mod_removed')
  assert.equal(getSkinIntegrationSkipReason({ marker: { disabled: true }, managedModPresent: false, hasDisabledMod: true, explicitSave: true }), null)
  assert.equal(getSkinIntegrationSkipReason({}), null)
})

test('Skin mod names are narrowly scoped, including disabled copies', () => {
  for (const name of ['CustomSkinLoader_Forge.jar', 'customskinloader-fabric.jar.disabled']) assert.equal(isSkinLoaderFile(name), true)
  for (const name of ['other.jar', 'CustomSkinLoader.txt', '../CustomSkinLoader.jar', 'mods\\CustomSkinLoader.jar']) assert.equal(isSkinLoaderFile(name), false)
})

async function withFixture(run) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-skin-test-'))
  const gameDirectory = path.join(root, 'game')
  const skinFile = path.join(root, 'skins', 'selected.png')
  const data = path.join(gameDirectory, 'CustomSkinLoader')
  const mods = path.join(gameDirectory, 'mods')
  const write = async (name, value) => { await fs.mkdir(path.dirname(name), { recursive: true }); await fs.writeFile(name, value) }
  await write(skinFile, 'skin')
  await write(path.join(mods, 'CustomSkinLoader-Forge.jar'), 'skin mod')
  await write(path.join(mods, 'CustomSkinLoader-old.jar.disabled'), 'disabled skin mod')
  await write(path.join(mods, 'unrelated.jar'), 'keep')
  await write(path.join(data, 'LocalSkin/skins/Current.png'), 'current skin')
  await write(path.join(data, 'LocalSkin/skins/Previous.png'), 'old nickname skin')
  await write(path.join(data, 'LocalSkin/skins/Other.png'), 'keep skin')
  await write(path.join(data, 'kuro-launcher.json'), JSON.stringify({
    customSkinLoader: { managedBy: 'KuroLauncher', projectId: 'customskinloader', fileName: 'CustomSkinLoader-Forge.jar' },
    profileSkins: { selected: { localSkin: 'LocalSkin/skins/Current.png', localSkins: ['LocalSkin/skins/Previous.png'] } }
  }))
  await write(path.join(data, 'CustomSkinLoader.json'), JSON.stringify({ enableCape: true,
    loadlist: [{ name: 'KuroLauncher LocalSkin' }, { name: 'Other provider' }] }))
  try { await run({ root, gameDirectory, skinFile, data, mods, write }) }
  finally { await fs.rm(root, { recursive: true, force: true }) }
}

test('Deleting a skin removes its images and skin mods, preserves unrelated files/config, and keeps opt-out on disk', async () => {
  await withFixture(async ({ gameDirectory, skinFile, data, mods }) => {
    let disabled = false
    const removed = []
    await removeProfileSkin({ profileId: 'selected', gameDirectory, skinFile,
      onDisabled: async () => { disabled = true }, removeFile: async filename => {
        assert.equal(disabled, true)
        assert.equal(JSON.parse(await fs.readFile(path.join(data, 'kuro-launcher.json'))).disabled, true)
        removed.push(filename); await fs.unlink(filename)
      } })
    assert.equal(removed.length, 5)
    await assert.rejects(fs.stat(skinFile), { code: 'ENOENT' })
    assert.deepEqual(await fs.readdir(mods), ['unrelated.jar'])
    assert.equal(await fs.readFile(path.join(data, 'LocalSkin/skins/Other.png'), 'utf8'), 'keep skin')
    const config = JSON.parse(await fs.readFile(path.join(data, 'CustomSkinLoader.json')))
    assert.equal(config.enableCape, true)
    assert.deepEqual(config.loadlist, [{ name: 'Other provider' }])
    const marker = JSON.parse(await fs.readFile(path.join(data, 'kuro-launcher.json')))
    assert.equal(getSkinIntegrationSkipReason({ marker }), 'user_disabled')
    assert.deepEqual(marker.profileSkins, {})
    assert.deepEqual((await removeProfileSkin({ profileId: 'selected', gameDirectory, skinFile })).removedFiles, [])
  })
})

test('Shared profile images/config survive deletion; malicious marker paths cannot delete outside the profile', async () => {
  await withFixture(async ({ root, gameDirectory, skinFile, data, write }) => {
    const outside = path.join(root, 'outside.png')
    await write(outside, 'keep outside')
    await write(path.join(data, 'kuro-launcher.json'), JSON.stringify({
      customSkinLoader: { managedBy: 'KuroLauncher', projectId: 'customskinloader', fileName: '../../outside.jar' },
      profileSkins: {
        selected: { localSkin: 'LocalSkin/skins/Current.png', localSkins: ['../../outside.png'] },
        other: { localSkin: 'LocalSkin/skins/Current.png' }
      }
    }))
    await removeProfileSkin({ profileId: 'selected', gameDirectory, skinFile })
    assert.equal(await fs.readFile(outside, 'utf8'), 'keep outside')
    assert.equal(await fs.readFile(path.join(data, 'LocalSkin/skins/Current.png'), 'utf8'), 'current skin')
    assert.equal(JSON.parse(await fs.readFile(path.join(data, 'CustomSkinLoader.json'))).loadlist.length, 2)
    assert.ok(JSON.parse(await fs.readFile(path.join(data, 'kuro-launcher.json'))).profileSkins.other)
  })
})

test('A locked file reports failure but cannot undo the persisted opt-out', async () => {
  await withFixture(async ({ gameDirectory, skinFile, data }) => {
    await assert.rejects(removeProfileSkin({ profileId: 'selected', gameDirectory, skinFile,
      removeFile: async () => { throw new Error('File is locked') } }), /locked/)
    const marker = JSON.parse(await fs.readFile(path.join(data, 'kuro-launcher.json')))
    assert.equal(getSkinIntegrationSkipReason({ marker }), 'user_disabled')
    await fs.stat(skinFile)
  })
})
