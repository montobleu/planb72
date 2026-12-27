// Accounts: passkeys, sessies, herstelcodes, uitnodigingen en wissen. Geen wachtwoord, geen e-mail.
import { Fout, eis, nu, over, willekeurig, leesbareCode, codeSleutel, alle, een, stap, poort, voegIn, doe, begrens, rem, instellingen } from './db.js';
import { sha256 } from './keten.js';
import { ALGORITMES, WebAuthnFout, controleerAanmelding, controleerRegistratie } from './webauthn.js';
import { isGeblokkeerd, niveau } from './rechten.js';

export const SESSIE = '__Host-pb72-bijdragen';
export const UITDAGING = '__Host-pb72-uitdaging';
const DUUR = 14 * 24 * 3600;          // sessie van een bijdrager
const DUUR_HOOG = 12 * 3600;          // moderator en beheerder
export const VERS = 10 * 60;          // zo lang na het tonen van de passkey mag je gevoelige zaken doen
const AANTAL_CODES = 8;

const koekje = (naam, waarde, duur) => `${naam}=${waarde}; Path=/; Max-Age=${duur}; HttpOnly; Secure; SameSite=Strict`;
export const wisKoekje = (naam) => koekje(naam, '', 0);
function leesKoekje(request, naam) {
  for (const deel of (request.headers.get('cookie') || '').split(';')) {
    const i = deel.indexOf('=');
    if (deel.slice(0, i).trim() === naam) return deel.slice(i + 1).trim();
  }
  return '';
}

export const rpId = (env, url) => env.BIJDRAGEN_RP_ID || url.hostname;

/* ---------- Schuilnaam ---------- */

export function controleerNaam(ruw) {
  const naam = String(ruw ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  eis(/^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,28}[\p{L}\p{N}]$/u.test(naam), 400, 'naam_ongeldig');
  const sleutel = naam.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[ ._-]/g, '');
  eis(sleutel.length >= 3, 400, 'naam_ongeldig');
  // Namen die een rol of dienst voorwenden.
  eis(!/planb72|beheerder|moderator|^admin|administrat|crisiscentrum|rodekruis|croixrouge|roteskreuz|claude|anthropic|verwijderd/.test(sleutel), 400, 'naam_bezet');
  return { naam, sleutel };
}
const taalOf = (t) => (['nl', 'fr', 'de', 'en'].includes(t) ? t : 'nl');
export const kort = (s, n) => String(s ?? '').replace(/\r\n?/g, '\n').trim().slice(0, n);

/* ---------- Uitdagingen: eenmalig en gebonden aan deze browser ---------- */

async function maakUitdaging(env, doel, gegevens = {}) {
  const cookie = willekeurig(), uitdaging = willekeurig();
  await voegIn(env, 'uitdagingen', { hash: await sha256(cookie), uitdaging, doel, gegevens: JSON.stringify(gegevens), verloopt: over(300) }).run();
  return { uitdaging, cookie: koekje(UITDAGING, cookie, 300) };
}

/** Haalt de uitdaging op en wist ze meteen: een tweede poging met hetzelfde antwoord mislukt altijd. */
async function neemUitdaging(request, env, doel) {
  const cookie = leesKoekje(request, UITDAGING);
  eis(cookie, 400, 'uitdaging_verlopen');
  const r = await een(env, 'DELETE FROM uitdagingen WHERE hash = ? RETURNING uitdaging, doel, gegevens, verloopt', await sha256(cookie));
  eis(r && r.doel === doel && r.verloopt > nu(), 400, 'uitdaging_verlopen');
  return { uitdaging: r.uitdaging, gegevens: JSON.parse(r.gegevens) };
}

async function metWebAuthn(fn) {
  try { return await fn(); } catch (e) {
    if (e instanceof Fout) throw e;
    // Ook fouten van WebCrypto bij een onzinnige sleutel zijn een geweigerd antwoord, geen storing.
    throw new Fout(400, 'passkey_geweigerd', { reden: e instanceof WebAuthnFout ? e.message : 'sleutel ongeldig' });
  }
}

/* ---------- Sessies ---------- */

async function nieuweSessie(env, gebruiker) {
  const token = willekeurig();
  const rij = { hash: await sha256(token), gebruiker, gemaakt: nu(), verloopt: over(DUUR), bevestigd: nu() };
  return { stap: voegIn(env, 'sessies', rij), cookie: koekje(SESSIE, token, DUUR) };
}

/**
 * De aangemelde gebruiker, of null. Rang en blokkade komen bij elke aanvraag uit de databank,
 * dus een ingetrokken recht geldt meteen.
 */
export async function wieIsHet(request, env) {
  const token = leesKoekje(request, SESSIE);
  if (!token) return null;
  const r = await een(env, `SELECT g.*, s.hash AS sessie, s.gemaakt AS sessie_gemaakt, s.bevestigd FROM sessies s JOIN gebruikers g ON g.id = s.gebruiker
    WHERE s.hash = ? AND s.verloopt > ? AND g.verwijderd IS NULL`, await sha256(token), nu());
  if (!r) return null;
  if (niveau(r.rang) >= niveau('moderator') && Date.parse(r.sessie_gemaakt) < Date.now() - DUUR_HOOG * 1000) return null;
  r.vers = Date.parse(r.bevestigd) > Date.now() - VERS * 1000;
  r.vakgebieden = (await alle(env, 'SELECT gebied FROM vakgebieden WHERE gebruiker = ?', r.id)).map((v) => v.gebied);
  return r;
}

/** Voor gevoelige handelingen: de passkey moet kort geleden getoond zijn. */
export const eisVers = (ik) => eis(ik.vers, 403, 'bevestig_opnieuw', { bevestigen: true });

/* ---------- Account maken ---------- */

const maakOpties = (env, url, { uitdaging, id, naam, bestaande = [] }) => ({
  challenge: uitdaging,
  rp: { id: rpId(env, url), name: 'PlanB72' },
  user: { id, name: naam, displayName: naam },
  pubKeyCredParams: ALGORITMES.map((alg) => ({ type: 'public-key', alg })),
  excludeCredentials: bestaande.map((p) => ({ type: 'public-key', id: p.id, transports: JSON.parse(p.transport) })),
  authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
  attestation: 'none',
  timeout: 300_000,
});

export async function accountBegin(request, env, url, body) {
  await rem(request, env, 'account');
  eis((await instellingen(env)).registratie_open || body.uitnodiging, 403, 'registratie_dicht');
  const { naam, sleutel } = controleerNaam(body.naam);
  eis(!(await een(env, 'SELECT 1 AS x FROM gebruikers WHERE naam_sleutel = ?', sleutel)), 409, 'naam_bezet');
  await begrens(request, env, 'account', 20);
  const id = willekeurig(24);
  const { uitdaging, cookie } = await maakUitdaging(env, 'account', { id, naam, sleutel, taal: taalOf(body.taal), achtergrond: kort(body.achtergrond, 200) });
  return { data: { publicKey: maakOpties(env, url, { uitdaging, id, naam }) }, cookies: [cookie] };
}

async function maakCodes(env, gebruiker) {
  const codes = Array.from({ length: AANTAL_CODES }, leesbareCode);
  const stappen = [stap(env, 'DELETE FROM herstelcodes WHERE gebruiker = ?', gebruiker)];
  for (const c of codes) stappen.push(voegIn(env, 'herstelcodes', { hash: await sha256(codeSleutel(c)), gebruiker }));
  return { codes, stappen };
}

const passkeyRij = (p, gebruiker, naam) => ({
  id: p.id, gebruiker, sleutel: JSON.stringify(p.jwk), alg: p.alg, teller: p.teller, naam: kort(naam, 60), transport: JSON.stringify(p.transport), gemaakt: nu(), gebruikt: nu(),
});

export async function accountKlaar(request, env, url, body) {
  const { uitdaging, gegevens: g } = await neemUitdaging(request, env, 'account');
  const inst = await instellingen(env);
  // Een uitnodiging opent de registratie ook als ze dicht staat, maar alleen als ze echt geldig is.
  if (!inst.registratie_open) eis(await geldigeUitnodiging(env, body.uitnodiging), 403, 'registratie_dicht');
  const p = await metWebAuthn(() => controleerRegistratie(body.antwoord, { uitdaging, origin: url.origin, rpId: rpId(env, url) }));
  const sessie = await nieuweSessie(env, g.id);
  const { codes, stappen } = await maakCodes(env, g.id);
  await doe(env, async () => {
    eis(!(await een(env, 'SELECT 1 AS x FROM gebruikers WHERE naam_sleutel = ?', g.sleutel)), 409, 'naam_bezet');
    eis(!(await een(env, 'SELECT 1 AS x FROM passkeys WHERE id = ?', p.id)), 409, 'passkey_bestaat');
    return {
      stappen: [
        voegIn(env, 'gebruikers', { id: g.id, naam: g.naam, naam_sleutel: g.sleutel, taal: g.taal, achtergrond: g.achtergrond, in_dank: body.dank ? 1 : 0, gemaakt: nu() }),
        voegIn(env, 'passkeys', passkeyRij(p, g.id, body.toestel)),
        ...stappen, sessie.stap,
      ],
      log: [{ wie: g.id, handeling: 'account_gemaakt', soort: 'gebruiker', doel: g.id }],
    };
  });
  let rang = 'bijdrager';
  if (body.uitnodiging) rang = (await neemUitnodiging(env, g.id, body.uitnodiging)).rang;
  return { data: { ok: true, codes, rang }, cookies: [sessie.cookie, wisKoekje(UITDAGING)] };
}

/* ---------- Aanmelden ---------- */

export async function aanmeldBegin(request, env, url, body, ik) {
  await rem(request, env, 'aanmelden');
  const bevestigen = Boolean(body.bevestigen && ik);
  const { uitdaging, cookie } = await maakUitdaging(env, bevestigen ? 'bevestigen' : 'aanmelden', bevestigen ? { gebruiker: ik.id } : {});
  const eigen = bevestigen ? await alle(env, 'SELECT id, transport FROM passkeys WHERE gebruiker = ?', ik.id) : [];
  return {
    data: { publicKey: { challenge: uitdaging, rpId: rpId(env, url), userVerification: 'required', timeout: 300_000, allowCredentials: eigen.map((p) => ({ type: 'public-key', id: p.id, transports: JSON.parse(p.transport) })) } },
    cookies: [cookie],
  };
}

export async function aanmeldKlaar(request, env, url, body, ik) {
  const doel = body.bevestigen ? 'bevestigen' : 'aanmelden';
  const { uitdaging, gegevens } = await neemUitdaging(request, env, doel);
  const passkey = await een(env, 'SELECT p.* FROM passkeys p JOIN gebruikers g ON g.id = p.gebruiker WHERE p.id = ? AND g.verwijderd IS NULL', String(body.antwoord?.id ?? ''));
  eis(passkey, 404, 'passkey_onbekend');
  if (doel === 'bevestigen') eis(ik && gegevens.gebruiker === ik.id && passkey.gebruiker === ik.id, 403, 'andere_gebruiker');
  const { teller } = await metWebAuthn(() => controleerAanmelding(body.antwoord, { uitdaging, origin: url.origin, rpId: rpId(env, url), passkey, gebruiker: passkey.gebruiker }));
  const stappen = [stap(env, 'UPDATE passkeys SET teller = ?, gebruikt = ? WHERE id = ?', teller, nu(), passkey.id)];
  if (doel === 'bevestigen') {
    await env.BIJDRAGEN.batch([...stappen, stap(env, 'UPDATE sessies SET bevestigd = ? WHERE hash = ?', nu(), ik.sessie)]);
    return { data: { ok: true }, cookies: [wisKoekje(UITDAGING)] };
  }
  const sessie = await nieuweSessie(env, passkey.gebruiker);
  await env.BIJDRAGEN.batch([...stappen, sessie.stap]);
  return { data: { ok: true }, cookies: [sessie.cookie, wisKoekje(UITDAGING)] };
}

/** Aanmelden met een herstelcode. De code is daarna op. */
export async function herstel(request, env, body) {
  await rem(request, env, 'herstel');
  await begrens(request, env, 'herstel', 15);
  const code = codeSleutel(body.code);
  eis(code.length === 20, 400, 'code_ongeldig');
  const hash = await sha256(code);
  const sessie = { nu: null };
  const over_ = await doe(env, async () => {
    const r = await een(env, 'SELECT h.gebruiker FROM herstelcodes h JOIN gebruikers g ON g.id = h.gebruiker WHERE h.hash = ? AND g.verwijderd IS NULL', hash);
    eis(r, 400, 'code_ongeldig');
    sessie.nu = await nieuweSessie(env, r.gebruiker);
    const n = await een(env, 'SELECT COUNT(*) AS n FROM herstelcodes WHERE gebruiker = ?', r.gebruiker);
    return {
      stappen: [poort(env, 'EXISTS (SELECT 1 FROM herstelcodes WHERE hash = ?)', hash), stap(env, 'DELETE FROM herstelcodes WHERE hash = ?', hash), sessie.nu.stap],
      log: [{ wie: r.gebruiker, handeling: 'herstelcode_gebruikt', soort: 'gebruiker', doel: r.gebruiker }],
      uit: n.n - 1,
    };
  });
  return { data: { ok: true, codesOver: over_ }, cookies: [sessie.nu.cookie] };
}

export async function afmelden(env, ik, overal) {
  if (ik) await (overal ? stap(env, 'DELETE FROM sessies WHERE gebruiker = ?', ik.id) : stap(env, 'DELETE FROM sessies WHERE hash = ?', ik.sessie)).run();
  return { data: { ok: true }, cookies: [wisKoekje(SESSIE)] };
}

/* ---------- Uitnodiging (eerste beheerder) ---------- */

const uitnodiging = async (env, token) => een(env, 'SELECT * FROM uitnodigingen WHERE hash = ? AND gebruikt IS NULL AND verloopt > ?', await sha256(String(token ?? '')), nu());
const geldigeUitnodiging = async (env, token) => Boolean(token && (await uitnodiging(env, token)));

export async function neemUitnodiging(env, gebruiker, token) {
  return doe(env, async () => {
    const u = await uitnodiging(env, token);
    eis(u, 400, 'uitnodiging_ongeldig');
    const g = await een(env, 'SELECT * FROM gebruikers WHERE id = ?', gebruiker);
    eis(!isGeblokkeerd(g), 403, 'geblokkeerd');
    const rang = niveau(u.rang) > niveau(g.rang) ? u.rang : g.rang;
    return {
      stappen: [
        poort(env, 'EXISTS (SELECT 1 FROM uitnodigingen WHERE hash = ? AND gebruikt IS NULL)', u.hash),
        stap(env, 'UPDATE uitnodigingen SET gebruikt = ?, gebruikt_door = ? WHERE hash = ?', nu(), gebruiker, u.hash),
        stap(env, 'UPDATE gebruikers SET rang = ? WHERE id = ?', rang, gebruiker),
      ],
      log: [{ wie: gebruiker, handeling: 'rang', soort: 'gebruiker', doel: gebruiker, gegevens: { van: g.rang, naar: rang, reden: 'uitnodiging' } }],
      uit: { rang },
    };
  });
}

/* ---------- Eigen account beheren ---------- */

export async function passkeyBegin(request, env, url, ik) {
  eisVers(ik);
  const bestaande = await alle(env, 'SELECT id, transport FROM passkeys WHERE gebruiker = ?', ik.id);
  eis(bestaande.length < 10, 400, 'te_veel_passkeys');
  const { uitdaging, cookie } = await maakUitdaging(env, 'passkey', { gebruiker: ik.id });
  return { data: { publicKey: maakOpties(env, url, { uitdaging, id: ik.id, naam: ik.naam, bestaande }) }, cookies: [cookie] };
}

export async function passkeyKlaar(request, env, url, body, ik) {
  eisVers(ik);
  const { uitdaging, gegevens } = await neemUitdaging(request, env, 'passkey');
  eis(gegevens.gebruiker === ik.id, 403, 'andere_gebruiker');
  const p = await metWebAuthn(() => controleerRegistratie(body.antwoord, { uitdaging, origin: url.origin, rpId: rpId(env, url) }));
  await doe(env, async () => {
    eis(!(await een(env, 'SELECT 1 AS x FROM passkeys WHERE id = ?', p.id)), 409, 'passkey_bestaat');
    return { stappen: [voegIn(env, 'passkeys', passkeyRij(p, ik.id, body.toestel))], log: [{ wie: ik.id, handeling: 'passkey_bij', soort: 'gebruiker', doel: ik.id }] };
  });
  return { data: { ok: true }, cookies: [wisKoekje(UITDAGING)] };
}

export async function passkeyWis(env, body, ik) {
  eisVers(ik);
  await doe(env, async () => {
    const eigen = await alle(env, 'SELECT id FROM passkeys WHERE gebruiker = ?', ik.id);
    eis(eigen.some((p) => p.id === body.id), 404, 'niet_gevonden');
    eis(eigen.length > 1, 400, 'laatste_passkey');
    return {
      stappen: [poort(env, '(SELECT COUNT(*) FROM passkeys WHERE gebruiker = ?) > 1', ik.id), stap(env, 'DELETE FROM passkeys WHERE id = ? AND gebruiker = ?', body.id, ik.id)],
      log: [{ wie: ik.id, handeling: 'passkey_weg', soort: 'gebruiker', doel: ik.id }],
    };
  });
  return { data: { ok: true } };
}

export async function nieuweCodes(env, ik) {
  eisVers(ik);
  const { codes, stappen } = await maakCodes(env, ik.id);
  await doe(env, async () => ({ stappen, log: [{ wie: ik.id, handeling: 'herstelcodes_nieuw', soort: 'gebruiker', doel: ik.id }] }));
  return { data: { ok: true, codes } };
}

export async function wijzigProfiel(env, body, ik) {
  await stap(env, 'UPDATE gebruikers SET taal = ?, achtergrond = ?, in_dank = ? WHERE id = ?', taalOf(body.taal), kort(body.achtergrond, 200), body.dank ? 1 : 0, ik.id).run();
  return { data: { ok: true } };
}

/** Account wissen: alles wat naar de persoon verwijst gaat weg, de geschiedenis blijft met "verwijderde gebruiker". */
export async function wisAccount(env, ik) {
  eisVers(ik);
  await doe(env, async () => {
    const stappen = [];
    if (ik.rang === 'beheerder') {
      const ander = "EXISTS (SELECT 1 FROM gebruikers WHERE rang = 'beheerder' AND verwijderd IS NULL AND id <> ?)";
      eis((await een(env, `SELECT ${ander} AS x`, ik.id)).x, 409, 'laatste_beheerder');
      stappen.push(poort(env, ander, ik.id));
    }
    for (const t of ['sessies', 'passkeys', 'herstelcodes', 'berichten', 'onderscheidingen', 'vakgebieden']) stappen.push(stap(env, `DELETE FROM ${t} WHERE gebruiker = ?`, ik.id));
    stappen.push(
      stap(env, "UPDATE aanvragen SET status = 'ingetrokken' WHERE gebruiker = ? AND status = 'open'", ik.id),
      stap(env, "UPDATE gebruikers SET naam = NULL, naam_sleutel = NULL, achtergrond = '', in_dank = 0, rang = 'bijdrager', verwijderd = ? WHERE id = ?", nu(), ik.id),
    );
    return { stappen, log: [{ wie: ik.id, handeling: 'account_gewist', soort: 'gebruiker', doel: ik.id }] };
  });
  return { data: { ok: true }, cookies: [wisKoekje(SESSIE)] };
}

/** Alles over het eigen account, voor het profiel. */
export async function mijnAccount(env, ik) {
  const [passkeys, codes, berichten] = await Promise.all([
    alle(env, 'SELECT id, naam, gemaakt, gebruikt FROM passkeys WHERE gebruiker = ? ORDER BY gemaakt', ik.id),
    een(env, 'SELECT COUNT(*) AS n FROM herstelcodes WHERE gebruiker = ?', ik.id),
    alle(env, 'SELECT id, soort, gegevens, tijd, gelezen FROM berichten WHERE gebruiker = ? ORDER BY id DESC LIMIT 50', ik.id),
  ]);
  return { passkeys, codesOver: codes.n, berichten: berichten.map((b) => ({ ...b, gegevens: JSON.parse(b.gegevens) })) };
}
