const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const crypto = require('node:crypto')
const { execFileSync } = require('node:child_process')
const AdmZip = require('adm-zip')

async function buildOfflineLan() {
  const root = path.resolve(__dirname, '..')
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'kuro-lan-build-'))
  try {
    const classes = path.join(temporary, 'classes')
    await fs.mkdir(classes)
    execFileSync(process.env.KURO_JAVAC || 'javac', ['--release', '8', '-encoding', 'UTF-8', '-d', classes,
      path.join(root, 'compatibility/offline-lan/src/link/kuro/lan/OfflineLanAgent.java')], { stdio: 'inherit', windowsHide: true })
    const archive = new AdmZip()
    archive.addFile('META-INF/MANIFEST.MF', Buffer.from('Manifest-Version: 1.0\r\nPremain-Class: link.kuro.lan.OfflineLanAgent\r\nImplementation-Version: 1.0.0\r\n\r\n'))
    const packageDir = path.join(classes, 'link/kuro/lan')
    for (const name of (await fs.readdir(packageDir)).sort()) {
      archive.addFile(`link/kuro/lan/${name}`, await fs.readFile(path.join(packageDir, name)))
    }
    // Deterministic timestamps, so the bundled artifact can be reproduced.
    for (const entry of archive.getEntries()) entry.header.time = new Date(1980, 0, 1)
    const output = archive.toBuffer()
    const directory = path.join(root, 'compatibility/offline-lan')
    await fs.mkdir(directory, { recursive: true })
    await fs.writeFile(path.join(directory, 'kuro-offline-lan-1.0.0.jar'), output)
    console.log(`Offline LAN module 1.0.0: ${output.length} bytes, SHA-256 ${crypto.createHash('sha256').update(output).digest('hex')}`)
  } finally {
    // The sole recursive target is the unique directory we just created.
    await fs.rm(temporary, { recursive: true, force: true })
  }
}

if (require.main === module) buildOfflineLan().catch(error => { console.error(error); process.exitCode = 1 })
module.exports = { buildOfflineLan }
