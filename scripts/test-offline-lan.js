const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const crypto = require('node:crypto')
const { execFileSync } = require('node:child_process')
const { createOfflineUUID, buildMinecraftAuthorization } = require('../electron/auth-utils')
const { OFFLINE_LAN_VERSION, normalizeOfflineLanMode, shouldEnableOfflineLan, parseOfflineLanMappings,
  validateMappingsMetadata, verifyMappingsDownload, prepareOfflineLanAgent, getOfflineLanLogLines } = require('../electron/offline-lan-utils')

const root = path.resolve(__dirname, '..')
const bundledJar = path.join(root, `electron/offline-lan/kuro-offline-lan-${OFFLINE_LAN_VERSION}.jar`)
const mappingsText = `net.minecraft.client.server.IntegratedServer -> fyp:
    61:75:boolean initServer() -> e
net.minecraft.server.MinecraftServer -> net.minecraft.server.MinecraftServer:
    1120:1121:void setUsesAuthentication(boolean) -> d
`
const offline = buildMinecraftAuthorization({ settings: { profileName: 'Steve' } })

test('Auto and Enabled apply only to offline modded profiles', () => {
  for (const mode of ['auto', 'enabled']) {
    for (const loader of ['forge', 'fabric', 'quilt', 'neoforge']) {
      assert.equal(shouldEnableOfflineLan({ mode, auth: { provider: 'local' }, authorization: offline, loader }), true)
    }
  }
  assert.equal(shouldEnableOfflineLan({ mode: 'disabled', authorization: offline, loader: 'forge' }), false)
  assert.equal(shouldEnableOfflineLan({ mode: 'auto', authorization: offline, loader: 'vanilla' }), false)
  assert.equal(normalizeOfflineLanMode('unexpected'), 'auto')
})

test('Microsoft accounts including expired/logged-out sessions never receive the agent', () => {
  const official = { provider: 'microsoft', loggedIn: true, name: 'LicensedPlayer',
    uuid: '069a79f444e94726a5befca90e38aaf5', access_token: 'genuine-test-token', client_token: 'original', meta: { type: 'msa' } }
  const authorization = buildMinecraftAuthorization({ auth: official })
  for (const mode of ['auto', 'enabled', 'disabled']) {
    for (const auth of [official, { provider: 'microsoft', loggedIn: false }, { meta: { type: 'msa' } }]) {
      assert.equal(shouldEnableOfflineLan({ mode, auth, authorization: offline, loader: 'forge' }), false)
      assert.equal(shouldEnableOfflineLan({ mode, auth, authorization, loader: 'fabric' }), false)
    }
  }
  assert.equal(authorization.access_token, official.access_token)
  assert.equal(authorization.uuid, official.uuid)
  assert.equal(authorization.meta.offline, false)
})

test('Mappings are exact, scoped to integrated server, and reject unsupported versions', () => {
  assert.deepEqual(parseOfflineLanMappings(mappingsText), { integratedClass: 'fyp', init: 'e', setter: 'd' })
  assert.throws(() => parseOfflineLanMappings(mappingsText.replace('initServer', 'unrelated')))
  assert.throws(() => parseOfflineLanMappings(null))
})

test('Only verified official mappings may be downloaded or cached', () => {
  const bytes = Buffer.from(mappingsText)
  const metadata = { url: 'https://piston-data.mojang.com/v1/objects/example/client.txt', size: bytes.length,
    sha1: crypto.createHash('sha1').update(bytes).digest('hex') }
  assert.equal(verifyMappingsDownload(bytes, metadata).integratedClass, 'fyp')
  assert.throws(() => verifyMappingsDownload(Buffer.from('damaged'), metadata))
  assert.throws(() => validateMappingsMetadata({ ...metadata, sha1: '../../outside' }))
  assert.throws(() => validateMappingsMetadata({ ...metadata, url: 'https://untrusted.example/client.txt' }))
})

test('Agent cache works with spaces/Unicode, repairs corruption and never touches mods/config', async () => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-lan-test-'))
  try {
    const directory = path.join(temporary, 'Русский путь с пробелами')
    const mappings = parseOfflineLanMappings(mappingsText)
    const argument = await prepareOfflineLanAgent({ directory, mappings })
    const filename = argument.slice('-javaagent:'.length).split('=')[0]
    assert.deepEqual(await fs.readFile(filename), await fs.readFile(bundledJar))
    await fs.writeFile(filename, 'damaged')
    assert.equal(await prepareOfflineLanAgent({ directory, mappings }), argument)
    assert.deepEqual(await fs.readFile(filename), await fs.readFile(bundledJar))
    assert.deepEqual(await fs.readdir(temporary), ['Русский путь с пробелами'])
    assert.match(argument, /=fyp,e,d$/)
  } finally { await fs.rm(temporary, { recursive: true, force: true }) }
})

test('Required LAN log lines are emitted for both enabled and disabled launches', () => {
  for (const enabled of [true, false]) {
    const lines = getOfflineLanLogLines({ enabled, loader: 'neoforge', minecraft: '1.20.1' })
    assert.equal(lines[0], `[LAN] Offline LAN compatibility: ${enabled ? 'enabled' : 'disabled'}`)
    assert.equal(lines[1], '[LAN] Loader: NeoForge')
    assert.equal(lines[2], '[LAN] Minecraft: 1.20.1')
    assert.ok(lines[3].startsWith(`[LAN] e4mc compatibility module: ${OFFLINE_LAN_VERSION}`))
  }
})

test('Actual JVM: host-only change, Forge/Fabric names, isolated classloader, unchanged dedicated server and correct UUID', async () => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-lan-jvm-'))
  try {
    const source = path.join(root, 'compatibility/offline-lan/test')
    execFileSync(process.env.KURO_JAVAC || 'javac', ['--release', '8', '-encoding', 'UTF-8', '-cp', bundledJar, '-d', temporary,
      path.join(source, 'net/minecraft/server/MinecraftServer.java'),
      path.join(source, 'net/minecraft/client/server/IntegratedServer.java'),
      path.join(source, 'net/minecraft/class_1132.java'), path.join(source, 'LanProbe.java'), path.join(source, 'BytecodeProbe.java')], { windowsHide: true })
    const agent = await prepareOfflineLanAgent({ directory: path.join(temporary, 'Русский путь с пробелами'), mappings: parseOfflineLanMappings(mappingsText) })
    for (const enabled of [false, true]) {
      const output = execFileSync(process.env.KURO_JAVA || 'java', [...(enabled ? [agent] : []), '-Xverify:all', '-cp', temporary,
        'LanProbe', String(enabled), temporary], { windowsHide: true, encoding: 'utf8' })
      assert.match(output, new RegExp(`LAN_PROBE_OK=${enabled}`))
      assert.ok(output.includes(`HOST_UUID=${createOfflineUUID('Steve')}`))
      if (enabled) assert.ok(output.includes('[LAN] Integrated LAN server: offline mode configured'))
    }
    if (process.env.KURO_LAN_CLIENT_JAR && process.env.KURO_LAN_CLIENT_MAPPINGS) {
      const mappings = parseOfflineLanMappings(await fs.readFile(process.env.KURO_LAN_CLIENT_MAPPINGS, 'utf8'))
      const output = execFileSync(process.env.KURO_JAVA || 'java', ['-cp', `${temporary}${path.delimiter}${bundledJar}`, 'BytecodeProbe',
        process.env.KURO_LAN_CLIENT_JAR, mappings.integratedClass, mappings.init, mappings.setter, path.join(temporary, `${mappings.integratedClass}.class`)], { windowsHide: true, encoding: 'utf8' })
      assert.match(output, /REAL_MINECRAFT_BYTECODE_OK/)
      const disassembly = execFileSync('javap', ['-c', '-p', path.join(temporary, `${mappings.integratedClass}.class`)], { windowsHide: true, encoding: 'utf8' })
      assert.ok(disassembly.includes('iconst_0'))
    }
    if (process.env.KURO_LAN_FORGE_JAR) {
      const output = execFileSync(process.env.KURO_JAVA || 'java', ['-cp', `${temporary}${path.delimiter}${bundledJar}`, 'BytecodeProbe',
        process.env.KURO_LAN_FORGE_JAR, 'net/minecraft/client/server/IntegratedServer', 'm_7038_', 'm_129985_',
        path.join(temporary, 'forge/IntegratedServer.class')], { windowsHide: true, encoding: 'utf8' })
      assert.match(output, /REAL_MINECRAFT_BYTECODE_OK/)
    }
  } finally { await fs.rm(temporary, { recursive: true, force: true }) }
})
