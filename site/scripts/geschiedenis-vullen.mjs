// Zet de versies van elke tekst uit git in de databank van de bijdragen, van de eerste commit tot nu.
// Zo begint de geschiedenis bij het begin van het project. Opnieuw draaien mag: alleen wat nieuw is
// komt erbij (bv. teksten die de redactie rechtstreeks in git wijzigde).
//
//   node scripts/geschiedenis-vullen.mjs --remote          (of --local --config tests/bijdragen/wrangler.lokaal.jsonc)
//   met --proef: alleen tonen wat er zou gebeuren
//
// Er komen geen namen of e-mailadressen uit git mee, alleen de commit, de datum en de titel ervan.
import { Databank, git, hoofd, opties, q, voegIn } from './bijdragen/d1.mjs';
import { maakVersie, sha256, VERSIE_KOLOMMEN } from '../public/bijdragen/keten.js';
import { leesVeld, ontleed } from '../public/bijdragen/tekst.js';
import { ontleedId } from '../worker/bijdragen/rechten.js';

const MAP = 'site/src/content/';

/**
 * Alle versies van elk bestand, oud naar nieuw, met hernoemingen. Zoals `git log --follow` per
 * bestand, maar in één doorloop: --follow zoekt per bestand opnieuw in de hele boom en duurt minuten.
 * @returns {Map<string, { commit: string, tijd: string, titel: string, pad: string }[]>}
 */
export function versiesUitGit(paden, uitvoeren = git) {
  const uit = uitvoeren(['log', '--topo-order', '-M', '-l0', '--name-status', '--format=%x01%H%x02%cI%x02%s', 'HEAD']);
  const rijen = new Map(paden.map((p) => [p, []]));
  const wacht = new Map(paden.map((p) => [p, p])); // pad op dit punt in de geschiedenis -> pad nu
  for (const blok of uit.split('\u0001').slice(1)) {
    const [kop, ...regels] = blok.split('\n');
    const [commit, tijd, titel] = kop.split('\u0002');
    const eerder = [];
    for (const r of regels) {
      const [status, ...p] = r.split('\t');
      const pad = p.at(-1);
      const nu = pad && status !== 'D' && wacht.get(pad);
      if (!nu) continue;
      rijen.get(nu).push({ commit, tijd: new Date(tijd).toISOString(), titel, pad });
      if (status[0] === 'R') { wacht.delete(pad); eerder.push([p[0], nu]); }
    }
    for (const [pad, nu] of eerder) wacht.set(pad, nu);
  }
  for (const l of rijen.values()) l.reverse();
  return rijen;
}

/** Blobs in één keer ophalen: veel sneller dan een proces per versie. */
function inhouden(verzoeken) {
  const uit = new Map();
  if (!verzoeken.length) return uit;
  const buf = Buffer.from(git(['cat-file', '--batch'], verzoeken.join('\n') + '\n'), 'utf8');
  let i = 0;
  for (const v of verzoeken) {
    const eind = buf.indexOf(10, i);
    const [, soort, n] = buf.toString('utf8', i, eind).split(' ');
    if (soort !== 'blob') throw new Error(`Niet gevonden in git: ${v}`);
    uit.set(v, buf.toString('utf8', eind + 1, eind + 1 + Number(n)));
    i = eind + 1 + Number(n) + 1;
  }
  return uit;
}

/** Vertaling na te kijken als ze gemaakt is naar een oudere datum dan die van het Nederlands. */
const naTeKijken = (nl, vertaling, tijd) => {
  const a = leesVeld(nl, 'datum'), b = leesVeld(vertaling, 'origineel_datum');
  return a && b && a > b ? tijd : null;
};

async function main() {
  const o = opties(['proef']);
  const db = new Databank(o);
  const ids = git(['ls-tree', '-r', '--name-only', 'HEAD', '--', MAP]).split('\n').filter((p) => p.endsWith('.md'))
    .map((p) => p.slice(MAP.length, -3)).filter(ontleedId);
  const bestaand = new Map(db.lees(`SELECT t.id, v.nr, v.hash, v.inhoud_hash, v.herkomst, p.versie AS gepubliceerd FROM teksten t
    JOIN versies v ON v.id = t.versie LEFT JOIN publicaties p ON p.versie = v.id WHERE t.soort <> 'plekken'`).map((r) => [r.id, r]));

  const log = versiesUitGit(ids.map((id) => `${MAP}${id}.md`));
  const perTekst = ids.map((id) => ({ id, versies: log.get(`${MAP}${id}.md`) }));
  const blobs = inhouden(perTekst.flatMap((t) => t.versies.map((v) => `${v.commit}:${v.pad}`)));
  const nieuwste = new Map(perTekst.map((t) => [t.id, blobs.get(`${t.versies.at(-1).commit}:${t.versies.at(-1).pad}`)]));

  const opdrachten = [], overgeslagen = [];
  let aantal = 0, teksten = 0;
  for (const { id, versies } of perTekst) {
    const heeft = bestaand.get(id);
    if (heeft && heeft.herkomst !== 'git' && !heeft.gepubliceerd) { overgeslagen.push(id); continue; }
    // Opeenvolgende commits met dezelfde inhoud (bv. een verplaatsing) zijn geen nieuwe versie.
    let reeks = [];
    for (const v of versies) {
      const inhoud = blobs.get(`${v.commit}:${v.pad}`);
      if (reeks.at(-1)?.inhoud !== inhoud) reeks.push({ ...v, inhoud });
    }
    if (heeft) {
      let laatst = -1;
      for (const [i, v] of reeks.entries()) if ((await sha256(v.inhoud)) === heeft.inhoud_hash) laatst = i;
      // Kennen we de laatste versie niet uit git (samengevoegd bij het publiceren), dan alleen de huidige tekst.
      reeks = laatst >= 0 ? reeks.slice(laatst + 1) : reeks.slice(-1);
    }
    if (!reeks.length) continue;
    teksten++;
    let vorige_hash = heeft?.hash ?? '', nr = heeft?.nr ?? 0;
    for (const v of reeks) {
      const rij = await maakVersie({ tekst: id, nr: ++nr, inhoud: v.inhoud, herkomst: 'git', git: v.commit, toelichting: v.titel, tijd: v.tijd, vorige_hash });
      opdrachten.push(voegIn('versies', Object.fromEntries(VERSIE_KOLOMMEN.map((k) => [k, rij[k]]))));
      vorige_hash = rij.hash;
      aantal++;
    }
    const { soort, taal, origineel } = ontleedId(id);
    const inhoud = reeks.at(-1).inhoud;
    const na = taal === 'nl' ? null : naTeKijken(nieuwste.get(origineel) ?? '', inhoud, reeks.at(-1).tijd);
    opdrachten.push(`INSERT INTO teksten (id, origineel, soort, taal, titel, versie, na_te_kijken) VALUES (${[id, origineel, soort, taal, ontleed(inhoud).titel].map(q).join(', ')}, (SELECT id FROM versies WHERE hash = ${q(vorige_hash)}), ${q(na)})
      ON CONFLICT (id) DO UPDATE SET titel = excluded.titel, versie = excluded.versie, na_te_kijken = excluded.na_te_kijken;`);
    // Wijzigde de redactie het Nederlands, dan moeten vertalingen die niet mee gewijzigd zijn nagekeken worden.
    if (taal === 'nl' && heeft) for (const x of ['fr', 'de', 'en']) {
      const vid = `${soort}/${x}/${id.split('/')[1]}`;
      const n = nieuwste.has(vid) && naTeKijken(inhoud, nieuwste.get(vid), reeks.at(-1).tijd);
      if (n) opdrachten.push(`UPDATE teksten SET na_te_kijken = COALESCE(na_te_kijken, ${q(n)}) WHERE id = ${q(vid)};`);
    }
  }
  const weg = [...bestaand.keys()].filter((id) => !ids.includes(id));
  console.log(`${ids.length} teksten in git; ${aantal} nieuwe versies van ${teksten} teksten.`);
  if (overgeslagen.length) console.log(`Overgeslagen, want er is een aanvaarde versie die nog niet gepubliceerd is: ${overgeslagen.join(', ')}`);
  if (weg.length) console.log(`Staan wel in de databank maar niet meer in git (geschiedenis blijft): ${weg.join(', ')}`);
  if (o.proef || !aantal) return;
  await db.schrijf(opdrachten, [{ handeling: 'ingelezen', soort: 'systeem', doel: 'git', gegevens: { commit: git(['rev-parse', 'HEAD']).trim(), teksten, versies: aantal } }]);
  console.log('Klaar.');
}
hoofd(import.meta.url, main);
