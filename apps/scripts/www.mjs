// Maakt www/ (de inhoud van de apps) uit de gebouwde site in ../site/dist.
//
// De apps krijgen precies wat de service worker van de webapp offline bewaart: de lijst KERNBESTANDEN in dist/sw.js,
// plus de catalogus met downloads. Dus geen website, geen beheer, geen bijdragen. Kaarten, lagen, routes en
// naslagwerken komen er pas bij als iemand ze downloadt.
//
// Aan de pagina's verandert dit script vier dingen:
//  - het statistiekscript gaat eruit: in de apps wordt niets gemeten;
//  - de schil (www/_app/schil.js) wordt als eerste script geladen;
//  - links naar de website openen op het openbare adres, in de browser van het toestel;
//  - het logo leidt naar het begin van de app.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const APPS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(APPS, '../site/dist');
const WWW = path.join(APPS, 'www');

export const TALEN = ['nl', 'fr', 'de', 'en'];
const HUIS = /^\/(?:(?:fr|de|en)\/)?$/;

/** De kernlijst uit sw.js, als paden onder dist/. */
export function kernlijst(sw) {
  const m = /const KERNBESTANDEN = (\[.*?\]);/s.exec(sw);
  if (!m) throw new Error('KERNBESTANDEN niet gevonden in sw.js');
  return JSON.parse(m[1])
    // De homepages en hun beeld horen bij de website.
    .filter((p) => !HUIS.test(p) && !p.startsWith('/beelden/') && !p.endsWith('.webmanifest'))
    .map((p) => decodeURIComponent(p.endsWith('/') ? `${p}index.html` : p).slice(1));
}

/** Een pagina geschikt maken voor de apps. `inApp` zegt of een pad (zonder ? en #) in de bundel zit. */
export function pagina(html, web, inApp) {
  let uit = html
    .replace(/<script>\s*\(function \(\) \{\s*var echt = window\.fetch;[\s\S]*?<\/script>/g, '')
    .replace(/<script[^>]*src="https:\/\/nviv\.io\/[^"]*"[^>]*><\/script>/g, '')
    .replace(/<!--[^>]*Nvivio[^>]*-->/g, '')
    .replace(/<link rel="manifest"[^>]*>/g, '')
    .replace(/<link rel="alternate"[^>]*>/g, '')
    .replace(/(<a class="logo"[^>]*href=")\/((?:fr|de|en)\/)?"/g, '$1/$2app/"');
  uit = uit.replace(/(<a\b[^>]*?\shref=")(\/[^"]*)"/g, (heel, voor, href) => (inApp(href.replace(/[?#].*$/, '')) ? heel : `${voor}${web}${href}"`));
  if (/nviv\.io/.test(uit)) throw new Error('Het statistiekscript staat er nog in');
  // Landinfo is een stuk van een pagina, dat de app zelf inlaadt: daar hoort geen script in.
  if (!/<html/i.test(uit)) return uit;
  const eerste = uit.replace(/<meta charset="utf-8"\s*\/?>/i, (m) => `${m}<script src="/_app/schil.js"></script>`);
  if (eerste === uit) throw new Error('Geen <meta charset> gevonden om de schil na te laden');
  return eerste;
}

/**
 * Het beleid van de website (public/_headers), zonder de statistiekserver: de apps laden niets van buiten.
 * De schil leest wel bestanden die de pagina zelf maakt (blob:), om ze te bewaren.
 */
export function beleid(headers) {
  const csp = /Content-Security-Policy: (.*)/.exec(headers)?.[1];
  if (!csp) throw new Error('Geen Content-Security-Policy in _headers');
  if (!csp.includes("connect-src 'self'")) throw new Error('Geen connect-src in het beleid');
  return csp.replaceAll(' https://nviv.io', '').replace("connect-src 'self'", "connect-src 'self' blob: data:").trim();
}

const START = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="color-scheme" content="dark"><title>PlanB72</title>
<style>html{background:#131415}</style>
<script>
  // De gekozen taal, anders de taal van het toestel, anders Engels.
  var talen = ${JSON.stringify(TALEN)}, k = null;
  try { k = localStorage.getItem('pb72-taal'); } catch (e) {}
  if (talen.indexOf(k) < 0) k = (navigator.languages || [navigator.language]).map(function (t) { return t.slice(0, 2).toLowerCase(); }).filter(function (t) { return talen.indexOf(t) >= 0; })[0] || 'en';
  location.replace((k === 'nl' ? '' : '/' + k) + '/app/');
</script></head><body></body></html>
`;

export async function maak({ web } = {}) {
  if (!existsSync(path.join(DIST, 'sw.js'))) throw new Error('site/dist ontbreekt: draai eerst "npm run build" in site/');
  const catalogus = JSON.parse(await readFile(path.join(DIST, 'data/catalogus.json'), 'utf8'));
  // Hier haalt de app haar downloads en verwijzen links naar de website.
  web ??= process.env.PB72_WEB || catalogus.bron;
  if (!/^https:\/\/[^/]+$/.test(web)) throw new Error(`Ongeldig adres van de website: ${web}`);

  const lijst = [...kernlijst(await readFile(path.join(DIST, 'sw.js'), 'utf8')), 'data/catalogus.json'];
  const erin = new Set(lijst.map((p) => `/${p}`));
  const inApp = (p) => erin.has(p) || erin.has(p.endsWith('/') ? `${p}index.html` : `${p}/index.html`);

  await rm(WWW, { recursive: true, force: true });
  let bytes = 0;
  for (const rel of lijst) {
    const doel = path.join(WWW, rel);
    await mkdir(path.dirname(doel), { recursive: true });
    if (rel.endsWith('.html')) {
      const html = pagina(await readFile(path.join(DIST, rel), 'utf8'), web, inApp);
      await writeFile(doel, html);
      bytes += Buffer.byteLength(html);
    } else {
      await cp(path.join(DIST, rel), doel);
      bytes += (await readFile(doel)).length;
    }
  }
  await writeFile(path.join(WWW, 'index.html'), START);
  await build({
    entryPoints: [path.join(APPS, 'schil/schil.ts')], outfile: path.join(WWW, '_app/schil.js'),
    bundle: true, format: 'iife', target: ['safari16', 'chrome100'], minify: true, legalComments: 'inline',
    define: { WEB: JSON.stringify(web) },
  });
  // Leest de native kant: waar downloads vandaan komen en welk beleid bij elke pagina hoort.
  await writeFile(path.join(WWW, '_app/schil.json'), JSON.stringify({ web, csp: beleid(await readFile(path.join(DIST, '_headers'), 'utf8')) }, null, 2));
  return { web, aantal: lijst.length, bytes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await maak();
  console.log(`www/: ${r.aantal} bestanden, ${(r.bytes / 1e6).toFixed(1)} MB; downloads van ${r.web}`);
}
