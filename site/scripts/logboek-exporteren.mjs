// Kopie van alles wat onveranderlijk is (logboek, versies, voorstellen, nazicht, publicaties) als
// JSON Lines, om buiten Cloudflare te bewaren. Rekent daarna de hashketens na.
//
//   node scripts/logboek-exporteren.mjs --remote --naar ~/planb72-kopie
//   node scripts/logboek-exporteren.mjs --remote --controleer kopie.jsonl     (een oude kopie narekenen en
//                                      vergelijken met de databank: is er sindsdien niets veranderd?)
//
// Er staan geen namen in: gebruikers zijn willekeurige sleutels.
import { createReadStream, createWriteStream, mkdirSync } from 'node:fs';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { join, resolve } from 'node:path';
import { Databank, hoofd, opties } from './bijdragen/d1.mjs';
import { controleerLogboek, controleerVersies } from '../public/bijdragen/keten.js';
import { UITVOER } from '../worker/bijdragen/beheer.js';

export async function leesKopie(bestand) {
  const t = {};
  let volledig = false;
  for await (const r of createInterface({ input: createReadStream(bestand), crlfDelay: Infinity })) {
    if (!r) continue;
    const { tabel, ...rij } = JSON.parse(r);
    if (tabel === 'einde') volledig = true; else (t[tabel] ??= []).push(rij);
  }
  return { logboek: t.logboek ?? [], versies: t.versies ?? [], volledig };
}
export async function rekenNa({ logboek, versies, volledig }) {
  const perTekst = [...versies].sort((a, b) => (a.tekst < b.tekst ? -1 : a.tekst > b.tekst ? 1 : a.nr - b.nr));
  return [...(volledig ? [] : ['de kopie is niet volledig (laatste regel ontbreekt)']), ...await controleerLogboek(logboek), ...await controleerVersies(perTekst)];
}

async function main() {
  const o = opties();
  const db = new Databank(o);
  if (o.controleer) {
    const k = await leesKopie(resolve(o.controleer));
    const fouten = await rekenNa(k);
    // Dezelfde kop op dezelfde plaats betekent: alles ervoor is ongewijzigd.
    const kop = k.logboek.at(-1);
    if (kop && db.lees(`SELECT hash FROM logboek WHERE id = ${Number(kop.id)}`)[0]?.hash !== kop.hash) fouten.push(`logboek ${kop.id}: de databank wijkt af van deze kopie`);
    const nu = new Map(db.lees('SELECT tekst, nr, hash FROM versies').map((v) => [`${v.tekst} ${v.nr}`, v.hash]));
    for (const v of k.versies) if (nu.get(`${v.tekst} ${v.nr}`) !== v.hash) fouten.push(`${v.tekst} versie ${v.nr}: de databank wijkt af van deze kopie`);
    return verslag(fouten, `${k.logboek.length} logregels en ${k.versies.length} versies in de kopie`);
  }
  if (!o.naar) throw new Error('Geef een map: --naar <map>');
  const map = resolve(o.naar.replace(/^~(?=\/|$)/, process.env.HOME ?? '~'));
  mkdirSync(map, { recursive: true });
  const bestand = join(map, `planb72-logboek-${new Date().toISOString().slice(0, 19).replace(/:/g, '')}.jsonl`);
  const uit = createWriteStream(bestand, { flags: 'wx', mode: 0o600 });
  for (const [tabel] of UITVOER) for (const rij of db.alles(tabel, 300)) if (!uit.write(JSON.stringify({ tabel, ...rij }) + '\n')) await once(uit, 'drain');
  uit.end(JSON.stringify({ tabel: 'einde', tijd: new Date().toISOString() }) + '\n');
  await once(uit, 'finish');
  const k = await leesKopie(bestand);
  console.log(bestand);
  verslag(await rekenNa(k), `${k.logboek.length} logregels en ${k.versies.length} versies`);
}
function verslag(fouten, wat) {
  if (!fouten.length) return console.log(`${wat}: de keten klopt.`);
  for (const f of fouten.slice(0, 50)) console.error(`FOUT  ${f}`);
  process.exitCode = 1;
}
hoofd(import.meta.url, main);
