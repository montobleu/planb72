// @ts-check
// Passkeys in de browser. De server bepaalt rpId en uitdaging; hier wordt niets afgeleid van het adres.
import { api, ApiFout, h, t, toestand, venster } from './gemeen.js';

const PKC = /** @type {any} */ (globalThis.PublicKeyCredential);
export const kan = () => Boolean(PKC && navigator.credentials);

const van = (/** @type {string} */ s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const naar = (/** @type {ArrayBuffer} */ b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// parse...FromJSON en toJSON zijn er sinds 2025 in alle browsers; voor oudere een kleine eigen versie.
const leesOpties = (/** @type {any} */ o, /** @type {string} */ methode) => PKC[methode]?.(o) ?? {
  ...o, challenge: van(o.challenge), ...(o.user && { user: { ...o.user, id: van(o.user.id) } }),
  ...Object.fromEntries(['allowCredentials', 'excludeCredentials'].filter((k) => o[k]).map((k) => [k, o[k].map((/** @type {any} */ c) => ({ ...c, id: van(c.id) }))])),
};
function alsJson(/** @type {any} */ c) {
  if (c.toJSON) try { return c.toJSON(); } catch { /* sommige wachtwoordbeheerders vervangen dit object */ }
  const r = c.response;
  return {
    id: c.id, rawId: c.id, type: c.type,
    response: {
      clientDataJSON: naar(r.clientDataJSON),
      ...(r.attestationObject ? { attestationObject: naar(r.attestationObject), transports: r.getTransports?.() ?? [] }
        : { authenticatorData: naar(r.authenticatorData), signature: naar(r.signature), userHandle: r.userHandle ? naar(r.userHandle) : null }),
    },
  };
}

/** Geannuleerd of te lang gewacht is geen storing: gewoon opnieuw kunnen proberen. */
class Afgebroken extends ApiFout { constructor(/** @type {string} */ sleutel) { super('', {}, 0); this.message = t(sleutel); } }
function vertaal(/** @type {any} */ e) {
  if (e?.name === 'InvalidStateError') return new Afgebroken('pk_bestaat');
  if (e?.name === 'NotAllowedError' || e?.name === 'AbortError') return new Afgebroken('pk_afgebroken');
  return e;
}

async function signaal(/** @type {string} */ naam, /** @type {any} */ gegevens) {
  try { await PKC?.[naam]?.(gegevens); } catch (e) { console.warn(naam, e); }
}
/** Laat de wachtwoordbeheerder weten welke passkeys nog gelden. */
export const meldGeldige = (/** @type {string[]} */ ids) => signaal('signalAllAcceptedCredentials', { rpId: toestand.rpId, userId: toestand.ik.id, allAcceptedCredentialIds: ids });

async function maak(/** @type {any} */ publicKey) {
  if (!kan()) throw new Afgebroken('geen_passkeys');
  try { return alsJson(await navigator.credentials.create({ publicKey: leesOpties(publicKey, 'parseCreationOptionsFromJSON') })); } catch (e) { throw vertaal(e); }
}
async function toon(/** @type {any} */ publicKey) {
  if (!kan()) throw new Afgebroken('geen_passkeys');
  try { return alsJson(await navigator.credentials.get({ publicKey: leesOpties(publicKey, 'parseRequestOptionsFromJSON') })); } catch (e) { throw vertaal(e); }
}

/** Account maken; geeft { codes, rang }. */
export async function registreer(/** @type {any} */ gegevens) {
  const { publicKey } = await api('account/begin', gegevens);
  const antwoord = await maak(publicKey);
  try { return await api('account/klaar', { ...gegevens, antwoord }); } catch (e) {
    // De server aanvaardde de passkey niet: laat het toestel hem weer vergeten.
    await signaal('signalUnknownCredential', { rpId: publicKey.rp.id, credentialId: antwoord.id });
    throw e;
  }
}

export async function meldAan(bevestigen = false) {
  const { publicKey } = await api('aanmelden/begin', { bevestigen });
  const antwoord = await toon(publicKey);
  try { return await api('aanmelden/klaar', { antwoord, bevestigen }); } catch (e) {
    if (e instanceof ApiFout && e.status === 404 && !toestand?.ik) await signaal('signalUnknownCredential', { rpId: publicKey.rpId, credentialId: antwoord.id });
    throw e;
  }
}

export async function voegToe(/** @type {string} */ toestel) {
  const { publicKey } = await api('passkey/begin', {});
  return api('passkey/klaar', { antwoord: await maak(publicKey), toestel });
}

/** Een gevoelige handeling vraagt de passkey opnieuw. Staat er al een venster open, dan meteen. */
export async function bevestigMetPasskey() {
  if (/** @type {HTMLDialogElement} */ (document.getElementById('venster')).open) { await meldAan(true); return true; }
  return venster({ titel: t('opnieuw_titel'), inhoud: h('p', null, t('opnieuw_uit')), actie: () => meldAan(true) });
}
