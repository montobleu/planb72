// Passkeys (WebAuthn) nagaan met WebCrypto. Alleen wat PlanB72 nodig heeft: attestatie "none"
// (we willen niet weten welk toestel iemand heeft), en ES256, EdDSA en RS256.
// Volgt https://www.w3.org/TR/webauthn-3/ § 7.1 (registreren) en § 7.2 (aanmelden).

export class WebAuthnFout extends Error {}
const eis = (ok, reden) => { if (!ok) throw new WebAuthnFout(reden); };

export function b64url(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function vanB64url(s) {
  eis(typeof s === 'string' && s.length < 100_000 && /^[A-Za-z0-9_-]*$/.test(s), 'geen base64url');
  return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}

/* ---------- CBOR ---------- */

/** Kleine CBOR-lezer (RFC 8949) voor attestationObject en COSE-sleutels: vaste lengtes, geen tags of kommagetallen. */
export function leesCbor(bytes, begin = 0) {
  const zicht = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = begin;
  const nodig = (n) => eis(p + n <= bytes.length, 'cbor: te kort');
  const waarde = (diep) => {
    eis(diep < 8, 'cbor: te diep');
    nodig(1);
    const kop = bytes[p++], soort = kop >> 5, klein = kop & 31;
    let n = klein;
    if (klein === 24) { nodig(1); n = zicht.getUint8(p); p += 1; }
    else if (klein === 25) { nodig(2); n = zicht.getUint16(p); p += 2; }
    else if (klein === 26) { nodig(4); n = zicht.getUint32(p); p += 4; }
    else eis(klein < 24, 'cbor: niet ondersteund');
    if (soort === 0) return n;
    if (soort === 1) return -1 - n;
    if (soort === 2 || soort === 3) {
      nodig(n);
      const deel = bytes.slice(p, p + n);
      p += n;
      return soort === 2 ? deel : new TextDecoder('utf-8', { fatal: true }).decode(deel);
    }
    if (soort === 4) { eis(n < 1000, 'cbor: te groot'); return Array.from({ length: n }, () => waarde(diep + 1)); }
    if (soort === 5) {
      eis(n < 1000, 'cbor: te groot');
      const m = new Map();
      for (let i = 0; i < n; i++) { const k = waarde(diep + 1); eis(!m.has(k), 'cbor: dubbele sleutel'); m.set(k, waarde(diep + 1)); }
      return m;
    }
    if (soort === 7 && klein >= 20 && klein <= 22) return [false, true, null][klein - 20];
    throw new WebAuthnFout('cbor: niet ondersteund');
  };
  return { waarde: waarde(0), einde: p };
}

/* ---------- Sleutels ---------- */

/** Aangeboden algoritmes, in volgorde van voorkeur. Alleen wat hieronder ook nagegaan wordt. */
export const ALGORITMES = [-8, -7, -257];

/** COSE-sleutel naar JWK, met strikte controle van soort, kromme en lengte. */
export function coseNaarJwk(cose) {
  eis(cose instanceof Map, 'geen COSE-sleutel');
  const kty = cose.get(1), alg = cose.get(3);
  const bytes = (k, n) => { const v = cose.get(k); eis(v instanceof Uint8Array && (n === undefined || v.length === n), 'COSE-sleutel ongeldig'); return b64url(v); };
  if (alg === -7) { eis(kty === 2 && cose.get(-1) === 1, 'COSE-sleutel ongeldig'); return { alg, jwk: { kty: 'EC', crv: 'P-256', x: bytes(-2, 32), y: bytes(-3, 32) } }; }
  if (alg === -8) { eis(kty === 1 && cose.get(-1) === 6, 'COSE-sleutel ongeldig'); return { alg, jwk: { kty: 'OKP', crv: 'Ed25519', x: bytes(-2, 32) } }; }
  if (alg === -257) { eis(kty === 3 && cose.get(-1)?.length >= 256, 'COSE-sleutel ongeldig'); return { alg, jwk: { kty: 'RSA', n: bytes(-1), e: bytes(-2) } }; }
  throw new WebAuthnFout('algoritme niet ondersteund');
}

const IMPORT = { [-7]: { name: 'ECDSA', namedCurve: 'P-256' }, [-8]: { name: 'Ed25519' }, [-257]: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } };
const NAGAAN = { [-7]: { name: 'ECDSA', hash: 'SHA-256' }, [-8]: { name: 'Ed25519' }, [-257]: { name: 'RSASSA-PKCS1-v1_5' } };

/** ECDSA-handtekening van DER naar r||s (64 bytes), zoals WebCrypto ze wil. */
export function derNaarRuw(der) {
  let p = 0;
  const lees = (soort) => { eis(der[p++] === soort, 'handtekening ongeldig'); const n = der[p++]; eis(n < 128 && p + n <= der.length, 'handtekening ongeldig'); return n; };
  lees(0x30);
  const uit = new Uint8Array(64);
  for (const plaats of [0, 32]) {
    const n = lees(0x02);
    let deel = der.slice(p, p + n);
    p += n;
    while (deel.length > 1 && deel[0] === 0) deel = deel.slice(1);
    eis(deel.length <= 32, 'handtekening ongeldig');
    uit.set(deel, plaats + 32 - deel.length);
  }
  eis(p === der.length, 'handtekening ongeldig');
  return uit;
}

/* ---------- Gegevens van de authenticator ---------- */

export function leesAuthData(b) {
  eis(b.length >= 37, 'authData te kort');
  const vlaggen = b[32];
  const uit = {
    rpHash: b.slice(0, 32), aanwezig: Boolean(vlaggen & 1), geverifieerd: Boolean(vlaggen & 4),
    teller: new DataView(b.buffer, b.byteOffset + 33, 4).getUint32(0),
  };
  if (vlaggen & 0x40) {
    eis(b.length >= 55, 'authData te kort');
    const n = (b[53] << 8) | b[54];
    eis(n > 0 && n <= 1023 && b.length > 55 + n, 'authData te kort');
    uit.id = b.slice(55, 55 + n);
    uit.sleutel = leesCbor(b, 55 + n).waarde;
  }
  return uit;
}

const sha = async (bytes) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const gelijk = (a, b) => { if (a.length !== b.length) return false; let v = 0; for (let i = 0; i < a.length; i++) v |= a[i] ^ b[i]; return v === 0; };

function leesClient(json, { soort, uitdaging, origin }) {
  let c;
  try { c = JSON.parse(new TextDecoder().decode(json)); } catch { throw new WebAuthnFout('clientData ongeldig'); }
  eis(c.type === soort, 'verkeerd soort aanvraag');
  eis(typeof c.challenge === 'string' && c.challenge === uitdaging, 'uitdaging klopt niet');
  eis(c.origin === origin, 'andere herkomst');
  eis(c.crossOrigin !== true, 'andere herkomst');
}

/**
 * Nieuwe passkey. `antwoord` is credential.toJSON() uit de browser.
 * @returns {Promise<{ id: string, alg: number, jwk: object, teller: number, transport: string[] }>}
 */
export async function controleerRegistratie(antwoord, { uitdaging, origin, rpId }) {
  eis(antwoord?.type === 'public-key' && antwoord.response, 'ongeldig antwoord');
  leesClient(vanB64url(antwoord.response.clientDataJSON), { soort: 'webauthn.create', uitdaging, origin });
  const obj = leesCbor(vanB64url(antwoord.response.attestationObject)).waarde;
  eis(obj instanceof Map && obj.get('authData') instanceof Uint8Array, 'attestatie ongeldig');
  const a = leesAuthData(obj.get('authData'));
  eis(gelijk(a.rpHash, await sha(new TextEncoder().encode(rpId))), 'andere site');
  eis(a.aanwezig && a.geverifieerd, 'niet bevestigd op het toestel');
  eis(a.id && b64url(a.id) === antwoord.id, 'sleutel klopt niet');
  const { alg, jwk } = coseNaarJwk(a.sleutel);
  await crypto.subtle.importKey('jwk', jwk, IMPORT[alg], false, ['verify']); // faalt bij een onbestaand punt
  const transport = Array.isArray(antwoord.response.transports) ? antwoord.response.transports.filter((t) => /^[a-z-]{1,20}$/.test(t)).slice(0, 8) : [];
  return { id: antwoord.id, alg, jwk, teller: a.teller, transport };
}

/** Aanmelden met een bekende passkey. Geeft de nieuwe teller. */
export async function controleerAanmelding(antwoord, { uitdaging, origin, rpId, passkey, gebruiker }) {
  eis(antwoord?.type === 'public-key' && antwoord.response && antwoord.id === passkey.id, 'ongeldig antwoord');
  const client = vanB64url(antwoord.response.clientDataJSON);
  leesClient(client, { soort: 'webauthn.get', uitdaging, origin });
  const auth = vanB64url(antwoord.response.authenticatorData);
  const a = leesAuthData(auth);
  eis(gelijk(a.rpHash, await sha(new TextEncoder().encode(rpId))), 'andere site');
  eis(a.aanwezig && a.geverifieerd, 'niet bevestigd op het toestel');
  if (antwoord.response.userHandle) eis(antwoord.response.userHandle === gebruiker, 'andere gebruiker');
  const alg = Number(passkey.alg);
  eis(IMPORT[alg], 'algoritme niet ondersteund');
  const sleutel = await crypto.subtle.importKey('jwk', JSON.parse(passkey.sleutel), IMPORT[alg], false, ['verify']);
  const client32 = await sha(client);
  const data = new Uint8Array(auth.length + 32);
  data.set(auth);
  data.set(client32, auth.length);
  const ruw = vanB64url(antwoord.response.signature);
  const goed = await crypto.subtle.verify(NAGAAN[alg], sleutel, alg === -7 ? derNaarRuw(ruw) : ruw, data);
  eis(goed, 'handtekening klopt niet');
  // Een teller die niet stijgt, wijst op een gekopieerde sleutel. Gesynchroniseerde passkeys tellen niet (altijd 0).
  if (a.teller || passkey.teller) eis(a.teller > passkey.teller, 'teller klopt niet');
  return { teller: a.teller };
}
