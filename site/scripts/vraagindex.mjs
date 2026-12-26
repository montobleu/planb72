// Na astro build: per taal één passage-index voor /app/vraag/ (zie src/lib/vraag/ en docs/vraag.md).
//   dist/app/vraag/index.bin, dist/fr/app/vraag/index.bin, ...
// Omdat het bestand onder de app-map van zijn taal staat, rekenen sw-manifest.mjs en sw-template.js het vanzelf
// bij die taal: op het toestel komt alleen de index van de gekozen taal.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fromHtml } from 'hast-util-from-html';
import { BRONKOP } from '../src/lib/vraag/blokken.ts';
import { MODULES_VRIJ, SCENARIOS_VRIJ, isGevoelig, maakIndex } from '../src/lib/vraag/index.ts';

const DIST = path.resolve('dist');
const TALEN = ['nl', 'fr', 'de', 'en'];
const MAPPEN = [['eerste-hulp', 'eerstehulp'], ['wat-nu', 'scenarios'], ['gids', 'gidsen']];
/** Budget per taal: de kern moet klein blijven terwijl de inhoud groeit. */
const BUDGET_KB = 1024;
/** Langere stukken onder één kop worden gesplitst, op de grens van een blok. */
const WOORDEN_PER_PASSAGE = 130;

const klassen = (n) => [].concat(n.properties?.className ?? []);
const isEl = (n, ...tags) => n.type === 'element' && (!tags.length || tags.includes(n.tagName));
const zoek = (n, test) => { if (test(n)) return n; for (const k of n.children ?? []) { const r = zoek(k, test); if (r) return r; } return null; };
const BLOK = new Set(['p', 'li', 'tr', 'td', 'th', 'h2', 'h3', 'h4', 'div', 'section', 'br']);
const tekstVan = (n) => (n.type === 'text' ? n.value : (n.children ?? []).map(tekstVan).join('') + (BLOK.has(n.tagName) ? ' ' : ''));
const net = (s) => s.replace(/\s+/g, ' ').trim();

/** Zelfde afspraak als blokkenVan in src/lib/vraag/blokken.ts. */
function blokkenVan(boom) {
  const tekst = zoek(boom, (n) => n.properties?.id === 'tekst');
  const uit = [];
  for (const kind of tekst?.children.filter((n) => isEl(n)) ?? []) {
    if ((isEl(kind, 'p') && klassen(kind).includes('lead')) || klassen(kind).includes('eerste-stappen')) uit.push(kind);
    else if (isEl(kind, 'article') && klassen(kind).includes('inhoud')) {
      for (const blok of kind.children.filter((n) => isEl(n))) {
        if (zoek(blok, (n) => n.properties?.id === BRONKOP)) break;
        uit.push(blok);
      }
    }
  }
  return uit;
}

function passagesVan(blokken, pagina) {
  const uit = [];
  let h2 = '', kop = '', anker = '', nu = null;
  const sluit = () => { if (nu?.tekst) uit.push(nu); nu = null; };
  blokken.forEach((b, i) => {
    if (isEl(b, 'h2', 'h3', 'h4')) {
      sluit();
      const t = net(tekstVan(b));
      if (b.tagName === 'h2') h2 = kop = t;
      else kop = h2 && h2 !== t ? `${h2} › ${t}` : t;
      anker = b.properties?.id ?? '';
      return;
    }
    const tekst = net(tekstVan(b));
    if (!tekst) return;
    const n = tekst.split(' ').length;
    // Een inleidend zinnetje ("Zo doe je het:") blijft bij de lijst die erop volgt.
    // Een tabel blijft bij de tekst die haar kolommen uitlegt.
    const tabel = !!zoek(b, (x) => isEl(x, 'table'));
    if (nu && nu.woorden + n > WOORDEN_PER_PASSAGE && !/:$/.test(nu.tekst) && (!tabel || nu.tabel)) sluit();
    if (!nu) nu = { pagina, anker, kop, begin: i, aantal: 0, tekst: '', woorden: 0 };
    nu.aantal = i - nu.begin + 1;
    nu.tekst = net(`${nu.tekst} ${tekst}`);
    nu.woorden += n;
    nu.tabel ||= tabel;
    // De eerste stappen van een scenario zijn een passage op zich.
    if (klassen(b).includes('eerste-stappen')) sluit();
  });
  sluit();
  return uit;
}

/** Module en soort van de Nederlandse bron: bepaalt of een samenvatting door een model ooit mag. */
async function magSamenvatten(collectie, id) {
  if (collectie === 'eerstehulp') return false;
  const kop = (await readFile(path.resolve('src/content', collectie, `${id}.md`), 'utf8')).split('\n---')[0];
  if (/^gevoelig:\s*true/m.test(kop)) return false;
  return collectie === 'scenarios' ? SCENARIOS_VRIJ.has(id) : MODULES_VRIJ.has(/^module:\s*["']?([a-z]+)/m.exec(kop)?.[1] ?? '');
}

/** Alle pagina's en passages van een taal, uit de gebouwde site. */
export async function leesInhoud(taal) {
  const paginas = [], bronnen = [];
  let zonder = 0;
  for (const [map, collectie] of MAPPEN) {
    const basis = path.join(DIST, taal === 'nl' ? '' : taal, 'app', map);
    for (const item of (await readdir(basis, { withFileTypes: true })).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
      const boom = fromHtml(await readFile(path.join(basis, item.name, 'index.html'), 'utf8'));
      const blokken = blokkenVan(boom);
      if (!blokken.length) { zonder++; continue; } // nog niet vertaald: de pagina haalt de Nederlandse tekst op
      const titel = net(tekstVan(zoek(boom, (n) => isEl(n, 'h1'))));
      const stukken = passagesVan(blokken, paginas.length);
      const vrij = (await magSamenvatten(collectie, item.name)) && !isGevoelig(titel, taal);
      paginas.push({ pad: `${map}/${item.name}`, titel, vrij });
      bronnen.push(...stukken);
    }
  }
  return { paginas, bronnen, zonder };
}

if (import.meta.main ?? process.argv[1]?.endsWith('vraagindex.mjs')) {
  for (const taal of TALEN) {
    const { paginas, bronnen, zonder } = await leesInhoud(taal);
    const index = maakIndex(taal, paginas, bronnen);
    const doel = path.join(DIST, taal === 'nl' ? '' : taal, 'app/vraag/index.bin');
    await writeFile(doel, index);
    const kb = index.length / 1024;
    console.log(`vraagindex ${taal}: ${paginas.length} pagina's, ${bronnen.length} passages, ${kb.toFixed(0)} kB${zonder ? `, ${zonder} nog niet vertaald` : ''}`);
    if (kb > BUDGET_KB) {
      console.error(`De vraagindex van ${taal} is groter dan ${BUDGET_KB} kB.`);
      process.exit(1);
    }
  }
}
