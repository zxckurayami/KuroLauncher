const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { execFileSync } = require('node:child_process')

const root = path.resolve(__dirname, '..')
const bundledJar = path.join(root, 'compatibility/offline-lan/kuro-offline-lan-1.0.0.jar')

// Optional local-bytecode fixtures use Mojang's text mappings. This only extracts
// probe names; launcher policy, downloads and cache integrity belong to Rust.
function parseFixtureMappings(text) {
  let scope = '', integratedClass = '', init = '', setter = ''
  for (const line of text.split(/\r?\n/)) {
    const definition = /^(\S+) -> (\S+):$/.exec(line)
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
  assert(integratedClass && init && setter, 'Local client fixture has unsupported integrated-server mappings')
  assert.match(integratedClass, /^(?:[\w$]+\/)*[\w$]+$/, 'Local fixture class name must stay inside the probe directory')
  return { integratedClass, init, setter }
}

test('Actual JVM: host-only change, Forge/Fabric names, isolated classloader, unchanged dedicated server and correct UUID', async () => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-lan-jvm-'))
  try {
    const source = path.join(root, 'compatibility/offline-lan/test')
    execFileSync(process.env.KURO_JAVAC || 'javac', ['--release', '8', '-encoding', 'UTF-8', '-cp', bundledJar, '-d', temporary,
      path.join(source, 'net/minecraft/server/MinecraftServer.java'),
      path.join(source, 'net/minecraft/client/server/IntegratedServer.java'),
      path.join(source, 'net/minecraft/class_1132.java'), path.join(source, 'LanProbe.java'), path.join(source, 'BytecodeProbe.java')], { windowsHide: true })
    const directory = path.join(temporary, 'Русский путь с пробелами')
    await fs.mkdir(directory)
    const copiedJar = path.join(directory, path.basename(bundledJar))
    await fs.copyFile(bundledJar, copiedJar)
    const agent = `-javaagent:${copiedJar}=fyp,e,d`
    for (const enabled of [false, true]) {
      const output = execFileSync(process.env.KURO_JAVA || 'java', [...(enabled ? [agent] : []), '-Xverify:all', '-cp', temporary,
        'LanProbe', String(enabled), temporary], { windowsHide: true, encoding: 'utf8' })
      assert.match(output, new RegExp(`LAN_PROBE_OK=${enabled}`))
      assert.ok(output.includes('HOST_UUID=5627dd98-e6be-3c21-b8a8-e92344183641'))
      if (enabled) assert.ok(output.includes('[LAN] Integrated LAN server: offline mode configured'))
    }
    if (process.env.KURO_LAN_CLIENT_JAR && process.env.KURO_LAN_CLIENT_MAPPINGS) {
      const mappings = parseFixtureMappings(await fs.readFile(process.env.KURO_LAN_CLIENT_MAPPINGS, 'utf8'))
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
