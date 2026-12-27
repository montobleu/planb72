// Maakt een eenmalige uitnodigingslink, 24 uur geldig. In de databank komt alleen de SHA-256.
// Zo krijgt PlanB72 zijn eerste beheerder; later kan het ook in het beheer (rang wijzigen).
//
//   node scripts/beheerder-uitnodigen.mjs --remote --adres https://planb72-beheer.bram-664.workers.dev
//   met --rang moderator of --rang nakijker voor een andere rang (standaard beheerder)
//
// De link staat alleen op dit scherm. Wie hem heeft, krijgt de rang: stuur hem niet door via een
// kanaal dat anderen lezen. De code staat achter # en komt dus nooit in een serverlog.
import { randomBytes } from 'node:crypto';
import { Databank, hoofd, opties, voegIn } from './bijdragen/d1.mjs';
import { sha256 } from '../public/bijdragen/keten.js';

const RANGEN = ['beheerder', 'moderator', 'nakijker'];

/** De link, en de rij voor de databank (zonder de code zelf). */
export async function maakUitnodiging(adres, rang = 'beheerder', nu = Date.now()) {
  if (!RANGEN.includes(rang)) throw new Error(`Rang moet een van deze zijn: ${RANGEN.join(', ')}`);
  const u = new URL(adres);
  if (u.protocol !== 'https:' && u.hostname !== 'localhost') throw new Error('Gebruik een https-adres.');
  const code = randomBytes(32).toString('base64url');
  return { link: `${u.origin}/bijdragen/aanmelden/#uitnodiging=${code}`, rij: { hash: await sha256(code), rang, verloopt: new Date(nu + 24 * 3600_000).toISOString() } };
}

async function main() {
  const o = opties();
  if (!o.adres) throw new Error('Geef het adres van de beheer-Worker: --adres https://…');
  const { link, rij } = await maakUitnodiging(o.adres, o.rang);
  await new Databank(o).schrijf([voegIn('uitnodigingen', rij)], [{ handeling: 'uitgenodigd', soort: 'systeem', doel: 'uitnodiging', gegevens: { rang: rij.rang, verloopt: rij.verloopt } }]);
  console.log(`Uitnodiging voor een ${rij.rang}, geldig tot ${new Date(rij.verloopt).toLocaleString('nl-BE')}, één keer te gebruiken:\n\n${link}\n`);
}
hoofd(import.meta.url, main);
