const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const sharp = require('sharp')

const root = path.resolve(__dirname, '..')
const sizes = [16, 24, 32, 48, 64, 128, 256, 512, 1024, 2048]

async function writeIfChanged(filename, bytes) {
  const target = path.join(root, filename)
  const current = await fs.readFile(target).catch(() => null)
  if (current?.equals(bytes)) return
  await fs.mkdir(path.dirname(target), { recursive: true })
  await fs.writeFile(target, bytes)
}

function encodeIco(images) {
  const header = Buffer.alloc(6 + images.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(({ size, bytes }, index) => {
    const position = 6 + index * 16
    header[position] = header[position + 1] = size === 256 ? 0 : size
    header.writeUInt16LE(1, position + 4)
    header.writeUInt16LE(32, position + 6)
    header.writeUInt32LE(bytes.length, position + 8)
    header.writeUInt32LE(offset, position + 12)
    offset += bytes.length
  })
  return Buffer.concat([header, ...images.map(image => image.bytes)])
}

async function buildBranding() {
  const source = await fs.readFile(path.join(root, 'logo/KuroLauncher.svg'))
  const images = []
  for (const size of sizes) {
    const bytes = await sharp(source).resize(size, size).png({ compressionLevel: 9 }).toBuffer()
    images.push({ size, bytes })
    await writeIfChanged(`logo/icons/KuroLauncher-${size}.png`, bytes)
  }
  const master = images.at(-1).bytes
  await writeIfChanged('logo/KuroLauncher.png', master)
  await writeIfChanged('logo/KuroLauncher-master.png', master)
  const ico = encodeIco(images.filter(image => image.size <= 256))
  await writeIfChanged('logo/KuroLauncher.ico', ico)
  console.log(`Branding: 2048px PNG master, ${sizes.length} PNG sizes, 7-size ICO; SHA-256 ${crypto.createHash('sha256').update(master).digest('hex')}`)
}

buildBranding().catch(error => { console.error(error); process.exitCode = 1 })
