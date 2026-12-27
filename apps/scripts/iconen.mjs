// Maakt de iconen en het startbeeld van beide apps uit het logo van de website. Alleen nodig als het logo verandert.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const apps = join(dirname(fileURLToPath(import.meta.url)), '..')
const sharp = createRequire(join(apps, '../site/package.json'))('sharp')

const teken = `<path d="M16 2 4 6.5v8.2C4 22.4 9.1 28 16 30c6.9-2 12-7.6 12-15.3V6.5L16 2Z" stroke="#e8ecef" stroke-linejoin="round"/><circle cx="16" cy="15.5" r="6.5" stroke="#e6e9ec"/><path d="M16 11.5v4.3l3 1.8" stroke="#e6e9ec" stroke-linecap="round"/>`
/** Vierkant van 512 met het logo in het midden, `deel` van de breedte hoog en breed. */
const svg = (deel, rand) => {
  const s = (512 * deel) / 32, m = (512 - 512 * deel) / 2
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${rand}<g transform="translate(${m} ${m}) scale(${s})" fill="none" stroke-width="2.2">${teken}</g></svg>`)
}
const vlak = '<rect width="512" height="512" fill="#111417"/>'
const png = async (bron, maat, doel, dekkend) => {
  mkdirSync(dirname(doel), { recursive: true })
  let s = sharp(bron, { density: (72 * maat) / 512 }).resize(maat, maat)
  if (dekkend) s = s.flatten({ background: '#111417' }).removeAlpha()
  await s.png({ compressionLevel: 9 }).toFile(doel)
}

// iOS: vierkant en zonder doorzichtigheid, het systeem rondt zelf af.
const beeld = join(apps, 'ios/App/App/Assets.xcassets')
await png(svg(0.72, vlak), 1024, join(beeld, 'AppIcon.appiconset/AppIcon-512@2x.png'), true)
rmSync(join(beeld, 'Splash.imageset'), { recursive: true, force: true })
for (const k of [1, 2, 3]) await png(svg(1, ''), 96 * k, join(beeld, `Logo.imageset/logo@${k}x.png`))
writeFileSync(join(beeld, 'Logo.imageset/Contents.json'), JSON.stringify({
  images: [1, 2, 3].map((k) => ({ idiom: 'universal', filename: `logo@${k}x.png`, scale: `${k}x` })), info: { author: 'xcode', version: 1 }
}, null, 2) + '\n')

// Google Play vraagt een icoon van 512 bij 512; in de app zelf is het een vectortekening (res/drawable).
await png(svg(0.72, vlak), 512, join(apps, 'winkel/icoon-google-play.png'), true)
