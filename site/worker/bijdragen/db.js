// Toegang tot D1 voor de bijdragen: één plaats waar geschreven wordt, altijd met een regel in het logboek.
import { logHash, sha256 } from './keten.js';
import { leesInstellingen } from './rechten.js';

/** Een fout met een vaste code; de schermen vertalen die (public/bijdragen/woorden.js). */
export class Fout extends Error {
  constructor(status, code, extra = {}) { super(code); this.status = status; this.code = code; this.extra = extra; }
}
export const eis = (ok, status, code, extra) => { if (!ok) throw new Fout(status, code, extra); };

export const nu = () => new Date().toISOString();
export const over = (seconden) => new Date(Date.now() + seconden * 1000).toISOString();

const TEKENS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // zonder tekens die op elkaar lijken
export function willekeurig(bytes = 32) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** Leesbare code, bv. "K7MP-…": 20 tekens uit 30, dus 98 bits. */
export function leesbareCode() {
  let s = '';
  while (s.length < 20) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 240 && s.length < 20) s += TEKENS[b % 30];
  return s.match(/.{5}/g).join('-');
}
export const codeSleutel = (code) => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export const alle = async (env, sql, ...args) => (await env.BIJDRAGEN.prepare(sql).bind(...args).all()).results;
export const een = (env, sql, ...args) => env.BIJDRAGEN.prepare(sql).bind(...args).first();
export const stap = (env, sql, ...args) => env.BIJDRAGEN.prepare(sql).bind(...args);
/** Voorwaarde die in dezelfde transactie waar moet zijn; anders gaat de hele batch niet door. */
export const poort = (env, sql, ...args) => stap(env, `INSERT INTO poort (ok) SELECT CASE WHEN (${sql}) THEN 1 ELSE 0 END`, ...args);

/** Rij invoegen vanuit een object; kolomnamen komen altijd uit onze eigen code. */
export const voegIn = (env, tabel, rij) => {
  const k = Object.keys(rij);
  return stap(env, `INSERT INTO ${tabel} (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`, ...Object.values(rij));
};

export const instellingen = async (env) => leesInstellingen(await alle(env, 'SELECT sleutel, waarde FROM instellingen'));

/**
 * Voer een wijziging uit. `maak` leest de toestand, controleert de rechten en geeft
 * { stappen, log, uit }. Alles gebeurt in één D1-batch (een transactie), met de logregels in de
 * hashketen erbij. Was iemand anders net eerder (keten bezet, poort dicht), dan begint `maak`
 * opnieuw op de nieuwe toestand en geeft die zo nodig de juiste fout.
 */
export async function doe(env, maak) {
  for (let poging = 0; ; poging++) {
    // Eerst de kop van het logboek, dan pas de toestand: elke gelogde handeling die er intussen
    // tussenkomt, verschuift de kop en laat deze batch mislukken. Zo zijn alle handelingen serieel.
    const laatste = await een(env, 'SELECT id, hash FROM logboek ORDER BY id DESC LIMIT 1');
    const plan = await maak();
    let id = laatste?.id ?? 0, vorige_hash = laatste?.hash ?? '';
    const tijd = plan.tijd ?? nu();
    const regels = [];
    for (const l of plan.log) {
      const r = { id: ++id, tijd, wie: l.wie ?? null, handeling: l.handeling, soort: l.soort, doel: String(l.doel), gegevens: JSON.stringify(l.gegevens ?? {}), vorige_hash };
      r.hash = vorige_hash = await logHash(r);
      regels.push(voegIn(env, 'logboek', r));
    }
    try {
      await env.BIJDRAGEN.batch([...plan.stappen, ...regels, stap(env, 'DELETE FROM poort')]);
      return plan.uit;
    } catch (e) {
      const bericht = String(e?.message ?? e);
      if (!/keten_bezet|poort_dicht|UNIQUE constraint failed/.test(bericht)) throw e;
      if (poging >= 5) throw new Fout(409, 'bezet');
      await new Promise((r) => setTimeout(r, 15 * (poging + 1) * Math.random()));
    }
  }
}

/* ---------- Snelheidslimieten zonder IP-adres in de databank ---------- */

/** IPv6: het netwerk (/64), want één aansluiting heeft er miljarden adressen. */
function netwerk(ip) {
  if (!ip.includes(':')) return ip;
  const [voor, na = ''] = ip.split('::');
  const a = voor ? voor.split(':') : [], b = na ? na.split(':') : [];
  return [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b].slice(0, 4).join(':');
}

/** Een sleutel voor deze bezoeker die alleen vandaag bestaat: hash van een willekeurig dagzout en het netwerk. */
async function bezoeker(request, env) {
  const dag = nu().slice(0, 10);
  let rij = await een(env, 'SELECT zout FROM dagzout WHERE dag = ?', dag);
  if (!rij) {
    await env.BIJDRAGEN.batch([
      stap(env, 'DELETE FROM dagzout WHERE dag < ?', dag),
      stap(env, 'DELETE FROM limieten WHERE dag < ?', dag),
      stap(env, 'DELETE FROM uitdagingen WHERE verloopt < ?', nu()),
      stap(env, 'DELETE FROM sessies WHERE verloopt < ?', nu()),
      stap(env, 'INSERT INTO dagzout (dag, zout) VALUES (?, ?) ON CONFLICT DO NOTHING', dag, willekeurig()),
    ]);
    rij = await een(env, 'SELECT zout FROM dagzout WHERE dag = ?', dag);
  }
  return { dag, sleutel: (await sha256(`${rij.zout}|${netwerk(request.headers.get('cf-connecting-ip') || 'onbekend')}`)).slice(0, 32) };
}

/** Telt één keer mee en weigert boven de grens. `wie` null: per bezoeker; anders per sleutel (gebruiker of "allen"). */
export async function begrens(request, env, wat, grens, wie = null) {
  const b = await bezoeker(request, env);
  const sleutel = `${wat}:${wie ?? b.sleutel}`;
  const r = await een(env, 'INSERT INTO limieten (dag, sleutel, aantal) VALUES (?, ?, 1) ON CONFLICT (dag, sleutel) DO UPDATE SET aantal = aantal + 1 RETURNING aantal', b.dag, sleutel);
  eis(r.aantal <= grens, 429, 'te_vaak');
}

/** Snelle rem per minuut met de Rate Limiting-binding; die bewaart niets in onze databank. */
export async function rem(request, env, wat) {
  if (!env.BIJDRAGEN_REM) return;
  const { success } = await env.BIJDRAGEN_REM.limit({ key: `${wat}:${netwerk(request.headers.get('cf-connecting-ip') || 'onbekend')}` });
  eis(success, 429, 'te_vaak');
}

/** Namen bij gebruikers-id's. Een gewist account heeft naam null: het scherm toont "verwijderde gebruiker". */
export async function namen(env, ids) {
  const uniek = [...new Set(ids.filter(Boolean))];
  if (!uniek.length) return () => null;
  const m = new Map((await alle(env, 'SELECT id, naam, rang FROM gebruikers WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(uniek))).map((g) => [g.id, g]));
  return (id) => (id ? m.get(id) ?? { id, naam: null, rang: 'bijdrager' } : null);
}

/** Bericht in de inbox van een gebruiker. */
export const bericht = (env, gebruiker, soort, gegevens = {}) => voegIn(env, 'berichten', { gebruiker, soort, gegevens: JSON.stringify(gegevens), tijd: nu() });
