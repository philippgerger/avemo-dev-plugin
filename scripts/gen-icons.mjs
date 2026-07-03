// Rasterize assets/icon.svg → public/icons/icon-{16,32,48,128}.png (MV3 needs PNG).
import sharp from 'sharp'
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const svg = readFileSync(resolve(root, 'assets/icon.svg'))
const outDir = resolve(root, 'public/icons')
mkdirSync(outDir, { recursive: true })

const sizes = [16, 32, 48, 128]
for (const size of sizes) {
  await sharp(svg, { density: 384 })
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(resolve(outDir, `icon-${size}.png`))
  console.log(`wrote public/icons/icon-${size}.png`)
}
