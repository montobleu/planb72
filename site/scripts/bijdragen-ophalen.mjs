// Haalt aanvaarde, nog niet gepubliceerde teksten en kaartpunten uit de databank, schrijft ze naar
// site/src/content/ en data/eigen/,
// controleert ze en maakt per voorstel een commit. Pusht en deployt nooit: dat doe je zelf na nazicht
// van de commits. Zonder dit script komt een aanvaarde tekst dus niet online.
//
//   node scripts/bijdragen-ophalen.mjs --remote            (of --local --config …)
//   met --proef: alleen tonen wat er zou gebeuren
//   met --tak <naam>: weigeren tenzij je op deze branch staat (voor automatisch gebruik)
//
// Per groep (een Nederlandse tekst met haar vertalingen) gaat alles samen of niets: zo kan een getal
// in het Nederlands niet online komen terwijl de vertaling nog het oude getal heeft.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfm } from 'micromark-extension-gfm';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { Databank, git, hoofd, opties, q, REPO, voegIn } from './bijdragen/d1.mjs';
import { controleerPlek, isPlek, leesPlek, maakItem, ontleedPlekId, zetItem } from '../public/bijdragen/plek.js';
import { ontleed, zetOver } from '../public/bijdragen/tekst.js';
import { ontleedId, padVan } from '../worker/bijdragen/rechten.js';

/* ---------- Laatste controle met een echte Markdown-lezer ---------- */

const VEILIG = /^(https?:\/\/|tel:|#|\/)/i;
function knopen(markdown) {
  const html = [], links = [];
  const loop = (k) => {
    if (k.type === 'html') html.push(k.value);
    if (['link', 'image', 'definition'].includes(k.type)) links.push(k.url);
    for (const x of k.children ?? []) loop(x);
  };
  loop(fromMarkdown(markdown, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] }));
  return { html, links };
}
/**
 * De Worker weigert HTML en vreemde links al met eigen regels. Hier nog eens met de lezer waarmee ook de
 * site gebouwd wordt: alle HTML moet letterlijk in een versie uit git gestaan hebben.
 * @param {string} nieuw @param {string[]} vertrouwd inhoud van versies die uit git komen
 */
export function gevaarlijk(nieuw, vertrouwd) {
  const n = knopen(ontleed(nieuw).tekst);
  const bekend = new Set(vertrouwd.flatMap((v) => knopen(ontleed(v).tekst).html));
  return [
    ...n.html.filter((x) => !bekend.has(x)).map((x) => `HTML: ${x.slice(0, 80)}`),
    ...n.links.filter((x) => !VEILIG.test(x) || x.startsWith('//')).map((x) => `link: ${x.slice(0, 80)}`),
  ];
}

/* ---------- Plan ---------- */

/**
 * Wat er moet gebeuren voor één groep, zonder iets te schrijven.
 * @param {any[]} versies niet-gepubliceerde versies op volgorde van id, met `basis` (inhoud van de vorige versie)
 * @param {(id: string) => string | null} opSchijf
 * @param {(id: string) => string[]} vertrouwd
 */
export function maakPlan(versies, opSchijf, vertrouwd) {
  const nu = new Map(), stappen = [], fouten = [];
  for (const v of versies) {
    const huidig = nu.has(v.tekst) ? nu.get(v.tekst) : opSchijf(v.tekst);
    if (huidig === null) { fouten.push(`${v.tekst}: het bestand bestaat niet meer`); continue; }
    let inhoud = v.inhoud;
    if (huidig !== v.basis && huidig !== v.inhoud) {
      // De redactie wijzigde het bestand intussen in git: samenvoegen als het zonder keuze kan.
      const r = zetOver(v.basis, v.inhoud, huidig);
      if (r.conflicten.length) { fouten.push(`${v.tekst} versie ${v.nr}: botst met een wijziging in git`); continue; }
      inhoud = r.bestand;
    }
    const mis = gevaarlijk(inhoud, vertrouwd(v.tekst));
    if (mis.length) { fouten.push(`${v.tekst} versie ${v.nr}: niet toegelaten (${mis.join('; ')})`); continue; }
    nu.set(v.tekst, inhoud);
    stappen.push({ versie: v, inhoud, leeg: inhoud === huidig });
  }
  return { stappen, fouten };
}

/* ---------- Plekken op de kaart ---------- */

export const padEigen = (id) => { const d = ontleedPlekId(id); return `data/eigen/${d.land}/${d.laag}.json`; };

/** Wie de plek indiende en wie ze nakeek; twee verschillende namen, zoals pipeline/eigen.py vraagt. */
function mensen(v) {
  const indiener = !v.auteur ? 'iemand zonder account' : v.auteur_naam ?? 'verwijderde gebruiker';
  const nakijkers = v.nakijkers.map((n) => (n === 'verwijderde gebruiker' ? 'verwijderde nakijker' : n)).filter((n) => n !== indiener);
  // Een beheerder die rechtstreeks terugdraait, zet een versie terug die al eerder gold.
  return { ingediend_door: indiener, nagekeken_door: nakijkers.join(', ') || 'beheer PlanB72 (teruggedraaid naar een eerdere versie)' };
}

/**
 * Eén aanvaarde versie van een plek in het bestand van haar laag zetten.
 * @param {any} bestand inhoud van data/eigen/<land>/<laag>.json, of null als het nog niet bestaat
 * @param {any} v de versie, met `basis` (inhoud ervoor) en `kaart` (de plek vóór de eerste aanvaarde wijziging)
 * @returns {{ bestand: any, fouten: string[] }}
 */
export function plekInBestand(bestand, v) {
  const d = ontleedPlekId(v.tekst), plek = leesPlek(v.inhoud);
  const fouten = controleerPlek({ oud: leesPlek(v.basis), nieuw: plek, bron: v.bron ?? '', terug: true }).fouten.filter((f) => f.code !== 'geen_wijziging').map((f) => `${v.tekst} versie ${v.nr}: ${f.code}`);
  if (plek.land !== d.land || plek.laag !== d.laag || plek.id !== d.sleutel) fouten.push(`${v.tekst} versie ${v.nr}: de inhoud hoort bij een andere plek`);
  const sleutel = createHash('sha256').update(v.tekst).digest('hex').slice(0, 12);
  const id = d.sleutel.startsWith('eigen:') ? d.sleutel.slice(6) : `${d.land}-${d.laag}-${sleutel}`;
  const item = maakItem(leesPlek(v.kaart), plek, { sleutel, bron: v.bron ?? '', datum: v.tijd.slice(0, 10), ...mensen(v) });
  const begin = bestand ?? { _uitleg: `Eigen aanvullingen en correcties voor de laag ${d.laag} (${d.land.toUpperCase()}). Elk item vraagt een bron, een datum, wie het indient en een tweede persoon die het nakeek. Zie docs/kaartdata.md.`, items: [] };
  return { bestand: zetItem(begin, item, id), fouten };
}

const wie = (id, naam) => (!id ? 'iemand zonder account' : naam ?? 'verwijderde gebruiker');
/** Alleen vaste woorden, nummers en schuilnamen; de motivatie van een indiener komt niet in git. */
export function commitBericht(v) {
  const kop = v.herkomst === 'terugdraaien' && !v.voorstel ? `${v.tekst}: teruggedraaid door ${wie(v.auteur, v.auteur_naam)}`
    : `${v.tekst}: verbetering van ${wie(v.auteur, v.auteur_naam)} (voorstel ${v.voorstel})`;
  return [kop, '', `Versie ${v.nr}, aanvaard door ${wie(v.aanvaard_door, v.aanvaard_naam)}${v.nakijkers.length ? `, nagekeken door ${v.nakijkers.join(', ')}` : ''}.`, `Controlegetal: ${v.hash}`].join('\n');
}

function controleer() {
  const r = spawnSync('python3', ['pipeline/controleer_inhoud.py'], { cwd: REPO, encoding: 'utf8' });
  if (r.error) throw r.error;
  return r.status === 0 ? [] : r.stdout.split('\n').filter((x) => x.startsWith('FOUT')).concat(r.stderr.trim() || []);
}

async function main() {
  const o = opties(['proef']);
  const db = new Databank(o);
  const tak = git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  if (o.tak && o.tak !== tak) throw new Error(`Je staat op ${tak}, niet op ${o.tak}.`);
  if (git(['status', '--porcelain', '--', 'site/src/content', 'data/eigen']).trim()) throw new Error('Er staan niet-vastgelegde wijzigingen in site/src/content of data/eigen. Leg die eerst vast.');
  if (git(['diff', '--cached', '--name-only']).trim()) throw new Error('Er staan al bestanden klaar voor een commit. Leg die eerst vast.');

  const rijen = db.lees(`SELECT v.*, b.inhoud AS basis,
      (SELECT w.bron FROM voorstel_versies w WHERE w.voorstel = v.voorstel ORDER BY w.nr DESC LIMIT 1) AS bron, a.naam AS auteur_naam, d.naam AS aanvaard_naam,
      (SELECT json_group_array(COALESCE(g.naam, 'verwijderde gebruiker')) FROM json_each(v.nakijkers) j JOIN gebruikers g ON g.id = j.value) AS nakijknamen
    FROM versies v JOIN versies b ON b.tekst = v.tekst AND b.nr = v.nr - 1
    LEFT JOIN gebruikers a ON a.id = v.auteur LEFT JOIN gebruikers d ON d.id = v.aanvaard_door
    WHERE v.herkomst <> 'git' AND NOT EXISTS (SELECT 1 FROM publicaties p WHERE p.versie = v.id) ORDER BY v.id`)
    .map((v) => ({ ...v, nakijkers: JSON.parse(v.nakijknamen) }));
  if (!rijen.length) return console.log('Niets te publiceren.');
  const vooraf = controleer();
  if (vooraf.length) throw new Error(`De teksten in git hebben al fouten; los die eerst op:\n${vooraf.join('\n')}`);

  const opSchijf = (id) => { const p = join(REPO, padVan(id)); return ontleedId(id) && existsSync(p) ? readFileSync(p, 'utf8') : null; };
  const eigen = new Map();
  const vertrouwd = (id) => {
    if (!eigen.has(id)) eigen.set(id, db.lees(`SELECT inhoud FROM versies WHERE tekst = ${q(id)} AND herkomst = 'git'`).map((r) => r.inhoud));
    return eigen.get(id);
  };
  const groepen = Map.groupBy(rijen.filter((v) => !isPlek(v.tekst)), (v) => ontleedId(v.tekst).origineel);
  let klaar = 0;
  const nietKlaar = [];
  for (const [groep, versies] of groepen) {
    const { stappen, fouten } = maakPlan(versies, opSchijf, vertrouwd);
    const oud = new Map(stappen.map((s) => [s.versie.tekst, opSchijf(s.versie.tekst)]));
    const schrijf = (id, inhoud) => writeFileSync(join(REPO, padVan(id)), inhoud);
    const zetTerug = () => { for (const [id, inhoud] of oud) schrijf(id, inhoud); };
    if (!fouten.length) {
      try {
        for (const s of stappen) schrijf(s.versie.tekst, s.inhoud);
        fouten.push(...controleer());
      } finally { zetTerug(); }
    }
    if (fouten.length) { nietKlaar.push([groep, fouten]); continue; }
    for (const { versie } of stappen) console.log(`${o.proef ? 'Zou publiceren' : 'Publiceer'}: ${commitBericht(versie).split('\n')[0]}`);
    klaar += stappen.length;
    if (o.proef) continue;
    const opdrachten = [], log = [];
    for (const { versie, inhoud, leeg } of stappen) {
      const pad = padVan(versie.tekst);
      if (!leeg) {
        schrijf(versie.tekst, inhoud);
        git(['commit', '--quiet', '-F', '-', '--', pad], commitBericht(versie));
      }
      // Stond de tekst er al (een vorige keer onderbroken), dan hoort de laatste commit van dat bestand erbij.
      const commit = git(['log', '-1', '--format=%H', '--', pad]).trim();
      opdrachten.push(voegIn('publicaties', { versie: versie.id, git: commit, tijd: new Date().toISOString() }));
      log.push({ handeling: 'gepubliceerd', soort: 'tekst', doel: versie.tekst, gegevens: { versie: versie.nr, git: commit } });
    }
    await db.schrijf(opdrachten, log);
  }
  // Kaartpunten: elke plek staat op zichzelf. Een plek met een fout houdt haar latere versies tegen, niet de andere plekken.
  const vast = new Set();
  for (const v of rijen.filter((x) => isPlek(x.tekst))) {
    if (vast.has(v.tekst)) continue;
    v.kaart = db.lees(`SELECT inhoud FROM versies WHERE tekst = ${q(v.tekst)} AND herkomst = 'git'
      AND nr < (SELECT MIN(nr) FROM versies WHERE tekst = ${q(v.tekst)} AND herkomst <> 'git') ORDER BY nr DESC LIMIT 1`)[0].inhoud;
    const pad = padEigen(v.tekst), vol = join(REPO, pad), oud = existsSync(vol) ? readFileSync(vol, 'utf8') : null;
    const { bestand, fouten } = plekInBestand(oud && JSON.parse(oud), v);
    const nieuw = JSON.stringify(bestand, null, 2) + '\n', leeg = oud !== null ? JSON.stringify(JSON.parse(oud)) === JSON.stringify(bestand) : !bestand.items.length;
    const zetTerug = () => (oud === null ? rmSync(vol, { force: true }) : writeFileSync(vol, oud));
    if (!fouten.length && !leeg) {
      mkdirSync(dirname(vol), { recursive: true });
      try { writeFileSync(vol, nieuw); fouten.push(...controleer()); } finally { if (fouten.length || o.proef) zetTerug(); }
    }
    if (fouten.length) { vast.add(v.tekst); nietKlaar.push([v.tekst, fouten]); continue; }
    console.log(`${o.proef ? 'Zou publiceren' : 'Publiceer'}: ${commitBericht(v).split('\n')[0]}`);
    klaar++;
    // Bij een proef telt een volgende versie van dezelfde plek niet mee op wat hier nog niet geschreven is.
    if (o.proef) continue;
    if (!leeg) { git(['add', '--', pad]); git(['commit', '--quiet', '-F', '-', '--', pad], commitBericht(v)); }
    const commit = git(['log', '-1', '--format=%H', '--', pad]).trim() || git(['rev-parse', 'HEAD']).trim();
    await db.schrijf([voegIn('publicaties', { versie: v.id, git: commit, tijd: new Date().toISOString() })],
      [{ handeling: 'gepubliceerd', soort: 'tekst', doel: v.tekst, gegevens: { versie: v.nr, git: commit } }]);
  }
  for (const [groep, fouten] of nietKlaar) console.error(`\nNog niet gepubliceerd: ${groep}${isPlek(groep) ? '' : ' en haar vertalingen'}\n${fouten.map((f) => `  ${f}`).join('\n')}`);
  console.log(`\n${klaar} versies ${o.proef ? 'klaar om te publiceren' : 'vastgelegd'}, ${nietKlaar.length} groepen niet.${klaar && !o.proef ? ' Bekijk de commits en push ze zelf.' : ''}`);
  if (nietKlaar.length) process.exitCode = 2;
}
hoofd(import.meta.url, main);
