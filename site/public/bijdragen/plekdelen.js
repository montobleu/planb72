// @ts-check
// Onderdelen voor schermen over plekken op de kaart: de ingesloten kaart en de vergelijking veld per veld.
import { h, label, t, taal, toestand } from './gemeen.js';
import { KEUZES, LAGEN, isPlek, leesPlek, ontleedPlekId, veldenVan } from './plek.js';

export { isPlek };

const locale = { nl: 'nl-BE', fr: 'fr-BE', de: 'de-BE', en: 'en-GB' }[taal] ?? 'nl-BE';
const regio = new Intl.DisplayNames([locale], { type: 'region' });
export const landNaam = (/** @type {string} */ c) => { try { return regio.of(c.toUpperCase()) ?? c; } catch { return c.toUpperCase(); } };
export const laagNaam = (/** @type {string} */ l) => t('laag_' + l);
export const soortNaam = (/** @type {string} */ s) => { const x = t('ps_' + s); return x.startsWith('ps_') ? s : x; };

/** Waar een tekst of plek bewerkt wordt. */
export const bewerkPad = (/** @type {string} */ id) => (isPlek(id) ? 'plek/' : 'bewerken/') + '?tekst=' + encodeURIComponent(id);
/** Kort kenmerk in een lijst: de taal van een tekst, of soort en land van een plek. */
export function kenmerk(/** @type {string} */ id, /** @type {string} */ taalVan) {
  const p = ontleedPlekId(id);
  return p ? `${laagNaam(p.laag)} · ${landNaam(p.land)}` : taalVan.toUpperCase();
}
/** Titels van teksten staan in hun eigen taal; een plek heeft er geen. */
export const taalVan = (/** @type {string} */ id, /** @type {string} */ x) => (isPlek(id) ? null : x);

/* ---------- Ingesloten kaart ---------- */

/** Volledige herkomst vergelijken, nooit een deel ervan. */
function vanKaart(/** @type {MessageEvent} */ e, /** @type {string} */ herkomst) {
  if ('Origin' in globalThis) {
    const O = /** @type {any} */ (globalThis).Origin;
    try { return O.from(e).isSameOrigin(O.from(herkomst)); } catch { return false; }
  }
  try { const o = new URL(e.origin).origin; return o !== 'null' && o === new URL(herkomst).origin; } catch { return false; }
}

/**
 * De kaart staat op de publieke site (pagina /punt/) en stuurt alleen coördinaten en gegevens van plekken door.
 * @param {any} start @param {(b: any) => void} [bij] @param {{ laag?: boolean }} [opties]
 */
export function kaartkader(start, bij = () => {}, { laag = false } = {}) {
  const herkomst = new URL(toestand?.site || location.origin).origin;
  const schema = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name="color-scheme"]'))?.content;
  const kader = /** @type {HTMLIFrameElement} */ (h('iframe', {
    src: `${herkomst}${taal === 'nl' ? '' : '/' + taal}/punt/`, title: t('plk_kaart'), allow: 'geolocation', referrerpolicy: 'no-referrer',
    sandbox: 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox',
  }));
  const mis = h('p', { class: 'kaart-weg', hidden: true }, t('plk_kaart_weg'));
  const el = h('div', { class: 'kaartkader' + (laag ? ' laag' : '') }, kader, mis);
  const stuur = (/** @type {any} */ b) => kader.contentWindow?.postMessage({ pb72: 1, ...b }, herkomst);
  // Antwoordt de kaart niet (geen verbinding met de site), dan zeggen we dat; de coördinaten kunnen altijd met de hand.
  const klok = setTimeout(() => { mis.hidden = false; }, 15000);
  addEventListener('message', function luister(e) {
    if (el.dataset.weg) return removeEventListener('message', luister);
    if (e.source !== kader.contentWindow || !vanKaart(e, herkomst) || e.data?.pb72 !== 1) return;
    clearTimeout(klok);
    mis.hidden = true;
    if (e.data.klaar) stuur({ start: { ...start, schema: schema === 'light' ? 'light' : 'dark' } });
    else bij(e.data);
  });
  return { el, zet: (/** @type {[number, number]} */ punt) => stuur({ zet: punt }), weg: () => { el.dataset.weg = '1'; clearTimeout(klok); el.remove(); } };
}

/* ---------- Vergelijking ---------- */

/** Een waarde zoals een mens ze leest. */
export function waardeTekst(/** @type {string} */ veld, /** @type {string} */ w) {
  if (!w) return '–';
  if (veld === 'status') return t('pls_' + w);
  if (veld === 'soort') return soortNaam(w);
  if (veld in KEUZES) { const x = t('plw_' + w); return x.startsWith('plw_') ? w : x; }
  return w;
}

/** Tabel met wat verandert, wat gelijk blijft en, als het punt verandert, een kaart met oud en nieuw. */
export function plekVergelijking(/** @type {string} */ oudTekst, /** @type {string} */ nieuwTekst) {
  const oud = leesPlek(oudTekst), nieuw = leesPlek(nieuwTekst);
  const rijen = veldenVan(oud, nieuw).filter((r) => (r.oud || r.nieuw) && (r.anders || r.veld !== 'status'));
  const anders = rijen.filter((r) => r.anders), gelijk = rijen.filter((r) => !r.anders);
  const cel = (/** @type {any} */ r, /** @type {'oud' | 'nieuw'} */ k) => h('td', { 'data-kop': t(k === 'oud' ? 'ver_oud_kop' : 'ver_nieuw_kop') },
    r[k] ? h(k === 'oud' ? 'del' : 'ins', null, waardeTekst(r.veld, r[k])) : '–');
  const tonen = (/** @type {typeof oud} */ p) => (p.lon === null || p.lat === null ? null : [p.lon, p.lat]);
  const verplaatst = anders.some((r) => r.veld === 'punt');
  const plaats = tonen(nieuw) ?? tonen(oud);
  return h('div', { class: 'plekverschil' },
    h('p', { class: 'meta' }, kenmerk(`plekken/${nieuw.land}/${nieuw.laag}/${nieuw.id}`, ''), oud.herkomst === 'officieel' && [' · ', label(t('plk_officieel'))]),
    anders.length ? h('table', null,
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, t('plk_veld')), h('th', { scope: 'col' }, t('ver_oud_kop')), h('th', { scope: 'col' }, t('ver_nieuw_kop')))),
      h('tbody', null, anders.map((r) => h('tr', null, h('th', { scope: 'row' }, t('plv_' + r.veld)), cel(r, 'oud'), cel(r, 'nieuw'))))) : h('p', null, t('ver_geen')),
    gelijk.length > 0 && h('details', null, h('summary', null, t('plk_gelijk')), h('dl', { class: 'feiten' }, gelijk.map((r) => [h('dt', null, t('plv_' + r.veld)), h('dd', null, waardeTekst(r.veld, r.nieuw))]))),
    plaats && [
      kaartkader({ modus: 'toon', land: nieuw.land, laag: nieuw.laag, id: nieuw.id, punt: plaats, oud: verplaatst && tonen(oud) ? tonen(oud) : null }, undefined, { laag: true }).el,
      h('p', { class: 'klein' }, t(verplaatst && tonen(oud) ? 'plk_kaart_vergelijk' : 'plk_kaart_punt')),
    ]);
}
export { LAGEN };
