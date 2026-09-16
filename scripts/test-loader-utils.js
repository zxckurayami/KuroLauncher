const test = require('node:test')
const assert = require('node:assert/strict')
const {
  parseMavenMetadataVersions,
  buildForgeVersionsFromMaven,
  normalizeForgeSiteVersions,
  resolveNeoForgeMavenTarget,
  buildNeoForgeVersionsFromMaven,
  isNeoForgeMinecraftVersionPotentiallySupported
} = require('../electron/loader-utils')

const metadata = (versions) => `<metadata><versioning><versions>${versions.map((version) => `<version>${version}</version>`).join('')}</versions></versioning></metadata>`

test('Maven metadata parser returns published versions', () => {
  assert.deepEqual(parseMavenMetadataVersions(metadata(['1.0.0', '2.0.0-beta'])), ['1.0.0', '2.0.0-beta'])
})

test('Forge Maven fallback supports modern and legacy client packages', () => {
  const xml = metadata([
    '1.2.5-3.4.9.171',
    '1.2.5-3.4.9.170',
    '1.7.10-10.13.4.1614-1.7.10'
  ])
  const legacy = buildForgeVersionsFromMaven(xml, '1.2.5')
  assert.equal(legacy[0].version, '3.4.9.171')
  assert.match(legacy[0].legacyClient.path, /-client\.zip$/)

  const modern = buildForgeVersionsFromMaven(xml, '1.7.10')
  assert.equal(modern[0].version, '10.13.4.1614')
  assert.match(modern[0].installer.path, /-installer\.jar$/)
})

test('Forge site results expose latest and recommended builds as stable choices', () => {
  const versions = normalizeForgeSiteVersions({ versions: [
    { version: '47.4.23', mcversion: '1.20.1', type: 'latest' },
    { version: '47.4.10', mcversion: '1.20.1', type: 'common' }
  ] }, '1.20.1')
  assert.equal(versions[0].stable, true)
  assert.equal(versions[1].stable, false)
})

test('NeoForge maps 1.20.1, old 1.x numbering and Minecraft CalVer correctly', () => {
  assert.deepEqual(resolveNeoForgeMavenTarget('1.20.1'), {
    project: 'forge',
    metadataUrl: 'https://maven.neoforged.net/releases/net/neoforged/forge/maven-metadata.xml',
    prefix: '1.20.1-'
  })
  assert.equal(resolveNeoForgeMavenTarget('1.20.4').prefix, '20.4.')
  assert.equal(resolveNeoForgeMavenTarget('1.21.11').prefix, '21.11.')
  assert.equal(resolveNeoForgeMavenTarget('26.3').prefix, '26.3.0.')
  assert.equal(resolveNeoForgeMavenTarget('26.1.2').prefix, '26.1.2.')
  assert.equal(resolveNeoForgeMavenTarget('1.19.4'), null)
})

test('NeoForge 26.3 beta builds are returned and retain their project coordinate', () => {
  const versions = buildNeoForgeVersionsFromMaven(metadata([
    '26.2.0.88',
    '26.3.0.0-beta',
    '26.3.0.1-beta'
  ]), '26.3')
  assert.deepEqual(versions.map((item) => item.version), ['26.3.0.1-beta', '26.3.0.0-beta'])
  assert.equal(versions[0].project, 'neoforge')
  assert.equal(versions[0].stable, false)
})

test('NeoForge support check accepts 1.20.1+ and 26.x but rejects older releases', () => {
  assert.equal(isNeoForgeMinecraftVersionPotentiallySupported('1.20.1'), true)
  assert.equal(isNeoForgeMinecraftVersionPotentiallySupported('1.21.11'), true)
  assert.equal(isNeoForgeMinecraftVersionPotentiallySupported('26.3'), true)
  assert.equal(isNeoForgeMinecraftVersionPotentiallySupported('1.19.4'), false)
  assert.equal(isNeoForgeMinecraftVersionPotentiallySupported('b1.7.3'), false)
})
