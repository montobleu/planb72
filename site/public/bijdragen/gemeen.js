// @ts-check
// Gedeelde hulp voor de schermen onder /bijdragen/: API, taal, meldingen, venster en kleine onderdelen.
// Alles wordt als DOM opgebouwd met h(); de pagina dwingt Trusted Types af, dus geen HTML uit tekst.
import { h, vervang, $ } from '../beheer/gemeen.js';
import { vertaler } from './woorden.js';
export { h, vervang, $ };

export const taal = document.documentElement.lang || 'nl';
export const t = vertaler(taal);
const LOCALE = { nl: 'nl-BE', fr: 'fr-BE', de: 'de-BE', en: 'en-GB' }[taal] ?? 'nl-BE';

/** Pad binnen /bijdragen/ in de taal van de pagina. */
export const pad = (/** @type {string} */ p) => `${taal === 'nl' ? '' : '/' + taal}/bijdragen/${p}`;
export const param = (/** @type {string} */ k) => new URLSearchParams(location.search).get(k) ?? '';
/** Alleen eigen paden als bestemming na het aanmelden. */
export const veiligTerug = (/** @type {string} */ p) => (/^\/(?:(?:fr|de|en)\/)?bijdragen\/(?:[a-z]+\/)?(?:\?[\w=&/.:%-]*)?$/.test(p) ? p : '');

/* ---------- API ---------- */

export class ApiFout extends Error {
  /** @param {string} code @param {any} data @param {number} status */
  constructor(code, data, status) { super(t('fout_' + code)); this.code = code; this.data = data; this.status = status; }
}

/** @type {any} */ export let toestand = null;
export const mag = (/** @type {string} */ recht) => Boolean(toestand?.ik?.mag.includes(recht));

async function ruw(/** @type {string} */ p, /** @type {any} */ body, /** @type {Record<string, string>} */ koppen) {
  try {
    return await fetch('/bijdragen/api/' + p, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'X-PB72-Bijdragen': '1' }), ...koppen },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin', cache: 'no-store',
    });
  } catch { throw new ApiFout('netwerk', {}, 0); }
}

/**
 * API-aanroep; met `body` is het een POST. Vraagt de server een nieuwe bevestiging met de passkey,
 * dan tonen we dat venster en proberen we het daarna één keer opnieuw.
 * @param {string} p @param {any} [body] @param {{ volg?: string }} [opties] @returns {Promise<any>}
 */
export async function api(p, body, { volg } = {}) {
  /** @type {Record<string, string>} */ const koppen = volg ? { 'X-PB72-Volg': volg } : {};
  for (let poging = 0; ; poging++) {
    const r = await ruw(p, body, koppen);
    const data = await r.json().catch(() => ({ fout: 'storing' }));
    if (r.ok) return data;
    if (data.bevestigen && !poging) {
      const { bevestigMetPasskey } = await import('./passkey.js');
      if (await bevestigMetPasskey()) continue;
    }
    throw new ApiFout(data.fout || 'storing', data, r.status);
  }
}

/** NDJSON lezen: voortgang (Claude) of de uitvoer van het logboek. */
export async function stroom(/** @type {string} */ p, /** @type {any} */ body, /** @type {(regel: any) => void} */ bijRegel) {
  const r = await ruw(p, body, {});
  if (!r.ok || !r.body) { const d = await r.json().catch(() => ({})); throw new ApiFout(d.fout || 'storing', d, r.status); }
  const lezer = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await lezer.read();
    buffer += value ?? '';
    const regels = buffer.split('\n');
    buffer = regels.pop() ?? '';
    for (const x of regels) if (x.trim()) bijRegel(JSON.parse(x));
    if (done) return;
  }
}

/* ---------- Meldingen, venster, knoppen ---------- */

export function meld(/** @type {any} */ inhoud, /** @type {'info' | 'ok' | 'gevaar'} */ soort = 'info') {
  const el = $('[data-status]');
  el.className = 'melding' + (soort === 'info' ? '' : ' ' + soort);
  vervang(el, inhoud);
  el.hidden = false;
  if (soort === 'gevaar') el.scrollIntoView({ block: 'nearest' });
}
export const wisMelding = () => { $('[data-status]').hidden = true; };

/** Melding meegeven aan de volgende pagina. */
export function ga(/** @type {string} */ naar, /** @type {string} */ bericht = '') {
  if (bericht) try { sessionStorage.setItem('pb72-melding', bericht); } catch { /* dan zonder melding */ }
  // Dezelfde pagina: opnieuw laden (assign zou bij een # niets doen).
  const u = new URL(naar, location.href);
  if (u.pathname + u.search === location.pathname + location.search) location.reload();
  else location.assign(u.href);
}
export function meldVanVorige() {
  try {
    const m = sessionStorage.getItem('pb72-melding');
    sessionStorage.removeItem('pb72-melding');
    if (m) meld(m, 'ok');
  } catch { /* geen opslag */ }
}

export const toonFout = (/** @type {any} */ e) => meld(e instanceof ApiFout ? [e.message, bevindingen(e.data?.fouten)] : t('fout_storing'), 'gevaar');

/** Knop die tijdens de actie uitstaat. Fouten komen in de statusmelding, of waar `bijFout` ze zet. */
export async function bezig(/** @type {any} */ knop, /** @type {() => Promise<any>} */ actie, bijFout = toonFout) {
  if (knop.getAttribute('aria-disabled') === 'true') return;
  knop.setAttribute('aria-disabled', 'true');
  knop.setAttribute('aria-busy', 'true');
  wisMelding();
  try { await actie(); } catch (e) { bijFout(e); } finally {
    knop.removeAttribute('aria-disabled');
    knop.removeAttribute('aria-busy');
  }
}

/**
 * Venster met een formulier (native dialog, modaal). `actie` krijgt de FormData; een fout blijft in
 * het venster staan. Geeft true als de actie gelukt is.
 * @param {{ titel: string, inhoud: any, knop?: string, gevaar?: boolean, actie?: (d: FormData) => Promise<any> }} p
 * @returns {Promise<boolean>}
 */
export function venster({ titel, inhoud, knop = t('bevestigen'), gevaar = false, actie }) {
  const d = /** @type {HTMLDialogElement} */ ($('#venster'));
  const form = /** @type {HTMLFormElement} */ (d.querySelector('form'));
  const ja = /** @type {HTMLButtonElement} */ (d.querySelector('[data-venster-ja]'));
  const fout = /** @type {HTMLElement} */ (d.querySelector('[data-venster-fout]'));
  vervang(/** @type {any} */ (d.querySelector('#venster-titel')), titel);
  vervang(/** @type {any} */ (d.querySelector('[data-venster]')), inhoud);
  ja.textContent = knop;
  ja.className = 'knop ' + (gevaar ? 'gevaarvlak' : 'hoofd');
  fout.hidden = true;
  return new Promise((klaar) => {
    let gelukt = false;
    const stop = new AbortController();
    form.addEventListener('submit', async (e) => {
      const wie = /** @type {any} */ (e).submitter;
      e.preventDefault();
      if (wie !== ja) return;
      if (!form.reportValidity() || ja.getAttribute('aria-disabled') === 'true') return;
      ja.setAttribute('aria-disabled', 'true');
      fout.hidden = true;
      try { await actie?.(new FormData(form)); gelukt = true; d.close(); } catch (x) {
        fout.textContent = x instanceof ApiFout ? x.message : t('fout_storing');
        fout.hidden = false;
      } finally { ja.removeAttribute('aria-disabled'); }
    }, { signal: stop.signal });
    /** @type {HTMLElement} */ (d.querySelector('[data-venster-nee]')).addEventListener('click', () => d.close(), { signal: stop.signal });
    d.addEventListener('close', () => { stop.abort(); klaar(gelukt); }, { once: true });
    d.showModal();
    const eerste = /** @type {HTMLElement | null} */ (d.querySelector('[data-venster] :is(textarea, input:not([type=hidden]), select)'));
    (gevaar || !eerste ? /** @type {HTMLElement} */ (d.querySelector('[data-venster-nee]')) : eerste).focus();
  });
}

/* ---------- Kleine onderdelen ---------- */

const DATUM = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long', timeZone: 'Europe/Brussels' });
const DATUMTIJD = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Brussels' });
export const datum = (/** @type {string} */ iso) => DATUM.format(new Date(iso));
export const tijd = (/** @type {string} */ iso) => h('time', { datetime: iso }, DATUMTIJD.format(new Date(iso)));

/** Naam van een gebruiker, met link naar het profiel als je aangemeld bent. */
export function wie(/** @type {any} */ g) {
  if (!g) return t('zonder_naam');
  if (!g.naam) return t('gewist_account');
  return toestand?.ik ? h('a', { href: pad('profiel/') + '?id=' + encodeURIComponent(g.id) }, g.naam) : g.naam;
}

export const label = (/** @type {string} */ tekst, soort = '') => h('span', { class: 'status' + (soort ? ' status-' + soort : '') }, tekst);

let teller = 0;
/**
 * Label, hulptekst, veld en foutregel die bij elkaar horen (de fout verschijnt pas na invullen: :user-invalid).
 * @param {string} titel @param {HTMLElement} el @param {{ hulp?: string, fout?: string }} [p]
 */
export function veld(titel, el, { hulp, fout } = {}) {
  const id = el.id || `v${++teller}`;
  el.id = id;
  const hulpId = hulp ? id + '-h' : '', foutId = fout ? id + '-f' : '';
  if (hulpId) el.setAttribute('aria-describedby', hulpId);
  if (fout) {
    const zet = () => {
      const mis = el.matches(':user-invalid');
      el.toggleAttribute('aria-invalid', mis);
      if (mis) el.setAttribute('aria-invalid', 'true');
      el.setAttribute('aria-describedby', [hulpId, mis ? foutId : ''].filter(Boolean).join(' '));
    };
    for (const e of ['blur', 'input', 'invalid']) el.addEventListener(e, () => requestAnimationFrame(zet));
  }
  return h('div', null, h('label', { for: id }, titel), hulp && h('p', { class: 'hulptekst', id: hulpId }, hulp), el, fout && h('p', { class: 'foutregel veld-fout', id: foutId }, fout));
}
export const keuze = (/** @type {string} */ soort, /** @type {string} */ naam, /** @type {string} */ waarde, /** @type {any} */ tekst, /** @type {any} */ extra = {}) =>
  h('label', { class: 'keuze' }, h('input', { type: soort, name: naam, value: waarde, ...extra }), h('span', null, tekst));
export const select = (/** @type {any} */ attrs, /** @type {[string, string][]} */ opties, /** @type {string} */ gekozen) =>
  h('select', attrs, opties.map(([w, n]) => h('option', { value: w, selected: w === gekozen }, n)));

/** Reden of uitleg als enig veld van een venster. */
export const redenVeld = (/** @type {string} */ titel, naam = 'reden') => veld(titel, h('textarea', { name: naam, required: true, minlength: 5, maxlength: 2000, rows: 3 }), { fout: t('uitleg_fout') });

/** Bevindingen van de automatische controle. */
export function bevindingen(/** @type {any[]} */ lijst) {
  if (!lijst?.length) return null;
  return h('ul', { class: 'bevlijst' }, lijst.map((b) => h('li', { class: b.ernst },
    b.ernst && h('span', { class: 'ernst' }, t('ernst_' + b.ernst)),
    h('span', null, t('bev_' + b.code, b.procent ?? b.nr ?? '')),
    b.wat?.length ? h('span', { class: 'wat' }, b.wat.join(' · ')) : null,
    b.weg?.length ? h('span', { class: 'wat' }, h('span', null, t('ver_weg') + ': '), b.weg.join(' · ')) : null,
    b.bij?.length ? h('span', { class: 'wat' }, h('span', null, t('ver_bij') + ': '), b.bij.join(' · ')) : null)));
}

export const vakken = (/** @type {string[]} */ l) => l.map((v) => t('vak_' + v)).join(' / ');

/** Wat er nog nodig is voor een beslissing. */
export function standLijst(/** @type {any} */ telling) {
  const rij = (/** @type {boolean} */ ok, /** @type {string} */ tekst) => h('li', null, h('span', { class: 'teken ' + (ok ? 'ja' : 'nee'), 'aria-hidden': 'true' }, ok ? '✓' : '○'), h('span', null, tekst));
  return h('ul', { class: 'stand' },
    rij(telling.goed >= telling.nodig, t('goed_n', telling.goed, telling.nodig)),
    telling.groepen.map((/** @type {any} */ g) => rij(g.voldaan, g.voldaan ? vakken(g.gebieden) : t('vak_nodig', vakken(g.gebieden)))),
    telling.wijzigen ? rij(false, t('wijziging_gevraagd')) : null);
}

/** Zijpaneel van een voorstel: geeft zijn hoogte door aan de stijl, zodat ook een lang paneel helemaal in beeld komt. */
export function zijpaneel(/** @type {any[]} */ ...inhoud) {
  const el = h('div', { class: 'zij lang' }, inhoud);
  new ResizeObserver(() => el.style.setProperty('--zij-h', `${el.offsetHeight}px`)).observe(el);
  return el;
}

/** Titel van de pagina aanpassen (kop en tabblad). */
export function zetTitel(/** @type {string} */ titel) {
  vervang($('[data-titel]'), titel);
  document.title = `${titel} · ${t('merk')} · PlanB72`;
}

export async function kopieer(/** @type {any} */ knop, /** @type {string} */ tekst) {
  await navigator.clipboard.writeText(tekst);
  const oud = knop.textContent;
  knop.textContent = t('gekopieerd');
  setTimeout(() => { knop.textContent = oud; }, 2000);
}

/** Toestand ophalen en de kop invullen. */
export async function start() {
  toestand = await api('status');
  const ik = toestand.ik, link = $('[data-wie]');
  if (ik) {
    link.textContent = ik.naam + (toestand.ongelezen ? ` (${toestand.ongelezen})` : '');
    link.setAttribute('href', pad('profiel/'));
    link.setAttribute('aria-label', `${t('mijn_profiel')}: ${ik.naam}`);
    $('[data-beheerlink]').hidden = !ik.mag.includes('gebruiker.bekijken');
  } else {
    const terug = veiligTerug(location.pathname + location.search);
    if (!location.pathname.endsWith('/aanmelden/')) link.setAttribute('href', pad('aanmelden/') + (terug ? '?terug=' + encodeURIComponent(terug) : ''));
  }
  const site = document.querySelector('[data-site]');
  if (site && toestand.site) { site.setAttribute('href', toestand.site + (taal === 'nl' ? '/' : `/${taal}/`)); /** @type {any} */ (site).hidden = false; }
  // De andere talen openen dezelfde tekst of hetzelfde voorstel.
  for (const a of document.querySelectorAll('[data-taal]')) a.setAttribute('href', a.getAttribute('href') + location.search);
  return toestand;
}
