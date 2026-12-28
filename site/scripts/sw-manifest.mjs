// Na de build: maak dist/sw.js met de lijst van kernbestanden en controleer het opslagbudget.
import { readdir, stat, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const DIST = path.resolve('dist');
// Uit het plan: "Kern (app en hulpmiddelen) minder dan 15 MB". Dat is wat één toestel bewaart: alles wat niet
// aan een taal hangt plus één taal. Andere talen komen er alleen bij als iemand ze kiest of opent.
const BUDGET_KERN_MB = 15;
const taalVan = (rel) => /^(fr|de|en)\/(?:app\/|index\.html$)/.exec(rel)?.[1]
  ?? (rel.startsWith('app/') || rel === 'index.html' ? 'nl' : null)
  ?? /^pagefind\/(?:(?:fragment|index)\/|pagefind\.|wasm\.)(nl|fr|de|en)[_.]/.exec(rel)?.[1]
  ?? 'algemeen';

async function* wandel(map) {
  for (const item of await readdir(map, { withFileTypes: true })) {
    const p = path.join(map, item.name);
    if (item.isDirectory()) yield* wandel(p);
    else yield p;
  }
}

// Wat bij de kern hoort: de app, de gedeelde middelen, de zoekindex, lettertypes en iconen.
// Grote data (kaart en lagen) zit in het pakket en komt pas na een bewuste download.
const hoortBijKern = (rel) =>
  // De app in alle talen: /app/, /fr/app/, /de/app/, /en/app/.
  /^((fr|de|en)\/)?app\//.test(rel) ||
  // De homepage: het logo in de app leidt ernaartoe, ook zonder verbinding.
  /^((fr|de|en)\/)?index\.html$/.test(rel) ||
  /^beelden\/app-start-(donker|licht)\.jpg$/.test(rel) ||
  rel.startsWith('_astro/') ||
  // Zoekindex zonder de kant-en-klare zoekschermen van Pagefind: de app gebruikt alleen pagefind.js.
  (rel.startsWith('pagefind/') && !/^pagefind\/(pagefind-(component-ui|modular-ui|ui|highlight)\.|wasm\.unknown\.)/.test(rel)) ||
  rel.startsWith('kaart/') ||
  rel.startsWith('icons/') ||
  rel === 'favicon.svg' ||
  rel === 'data/kaarten.json' ||
  rel === 'data/routes.json' ||
  // Eigen, nagekeken aanvullingen en correcties op de kaartlagen (lib/eigen.ts).
  rel === 'data/eigen.json' ||
  // Licentieteksten van de open bronnen in de kaartlagen (CDLA, Apache, NOTICE van Foursquare): gaan mee met de data.
  rel.startsWith('data/licenties/') ||
  // Per land de metadata en de nucleaire zones (klein); de andere lagen zitten in het basispakket.
  /^data\/[a-z]{2}\/(meta\.json|nucleair\.geojson)$/.test(rel);

const bestanden = [];
let totaal = 0;
const perTaal = {};
const hash = createHash('sha256');

for await (const p of wandel(DIST)) {
  const rel = path.relative(DIST, p).split(path.sep).join('/');
  if (!hoortBijKern(rel)) continue;
  const inhoud = await readFile(p);
  hash.update(rel).update(inhoud);
  const grootte = (await stat(p)).size;
  totaal += grootte;
  perTaal[taalVan(rel)] = (perTaal[taalVan(rel)] ?? 0) + grootte;
  // Mappen-URL's in plaats van index.html, zodat links zonder bestandsnaam werken.
  bestanden.push('/' + (rel.endsWith('index.html') ? rel.slice(0, -'index.html'.length) : rel));
}

bestanden.sort();
const versie = hash.digest('hex').slice(0, 12);
const sjabloon = await readFile(path.resolve('scripts/sw-template.js'), 'utf8');
await writeFile(
  path.join(DIST, 'sw.js'),
  sjabloon.replace('__VERSIE__', versie).replace('__KERNBESTANDEN__', JSON.stringify(bestanden, null, 0))
);

const inMb = (n) => n / 1024 / 1024;
const { algemeen = 0, ...talen } = perTaal;
const zwaarste = Math.max(0, ...Object.values(talen));
const mb = inMb(algemeen + zwaarste);
console.log(`sw.js: ${bestanden.length} kernbestanden, versie ${versie}`);
console.log(`  gemeenschappelijk ${inMb(algemeen).toFixed(2)} MB; ${Object.entries(talen).map(([t, n]) => `${t} ${inMb(n).toFixed(2)} MB`).join(', ')}; alle talen ${inMb(totaal).toFixed(2)} MB`);
console.log(`  per toestel met één taal: hoogstens ${mb.toFixed(2)} MB van ${BUDGET_KERN_MB} MB`);
if (mb > BUDGET_KERN_MB) {
  console.error(`Kern overschrijdt het budget van ${BUDGET_KERN_MB} MB per taal.`);
  process.exit(1);
}
