// Haalt aanvaarde, nog niet gepubliceerde teksten uit de databank, schrijft ze naar site/src/content/,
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
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfm } from 'micromark-extension-gfm';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { Databank, git, hoofd, opties, q, REPO, voegIn } from './bijdragen/d1.mjs';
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
  if (git(['status', '--porcelain', '--', 'site/src/content']).trim()) throw new Error('Er staan niet-vastgelegde wijzigingen in site/src/content. Leg die eerst vast.');
  if (git(['diff', '--cached', '--name-only']).trim()) throw new Error('Er staan al bestanden klaar voor een commit. Leg die eerst vast.');

  const rijen = db.lees(`SELECT v.*, b.inhoud AS basis, a.naam AS auteur_naam, d.naam AS aanvaard_naam,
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
  const groepen = Map.groupBy(rijen, (v) => ontleedId(v.tekst).origineel);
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
  for (const [groep, fouten] of nietKlaar) console.error(`\nNog niet gepubliceerd: ${groep} en haar vertalingen\n${fouten.map((f) => `  ${f}`).join('\n')}`);
  console.log(`\n${klaar} versies ${o.proef ? 'klaar om te publiceren' : 'vastgelegd'}, ${nietKlaar.length} groepen niet.${klaar && !o.proef ? ' Bekijk de commits en push ze zelf.' : ''}`);
  if (nietKlaar.length) process.exitCode = 2;
}
hoofd(import.meta.url, main);
