// @ts-check
// Verschil tussen twee versies van een tekst: samen, naast elkaar of alleen het nieuwe.
// Zonder kleur blijft het leesbaar: doorgestreept, onderstreept en een label bij elke gewijzigde alinea.
import { alineaVerschil, leestekst, samenVerschil } from './tekst.js';
import { h, t, vervang } from './gemeen.js';

const DELEN = ['titel', 'kort', 'stappen', 'niet', 'tekst', 'bronnen'];
const CONTEXT = 1; // zoveel ongewijzigde alinea's blijven staan rond een wijziging

const kopRegel = (/** @type {string} */ s) => (/^#{1,6} /.test(s) ? ' kop-regel' : '');
const opgemaakt = (/** @type {string} */ s) => s.replace(/^#{1,6} /, '');
/** De streep onder de kop van een tabel zegt de lezer niets. */
const isStreep = (/** @type {string} */ s) => /^\|(\s*:?-{3,}:?\s*\|)+$/.test(s.trim());
/** Een rij van een tabel als cellen, een punt als bolletje, en \* gewoon als *. */
const zonderTekens = (/** @type {string} */ s) => {
  const x = opgemaakt(s);
  return (/^\|.*\|$/.test(x.trim()) ? x.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim()).join('  │  ') : x.replace(/^(\s*)[-*] /, '$1• ')).replace(/\\([\\`*_[\]~|#>+.)-])/g, '$1');
};
/** Voor een gewijzigde alinea: leesbaar, maar met het webadres erbij, want ook een ander adres moet opvallen. */
const metAdres = (/** @type {string} */ s) => zonderTekens(s).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)').replace(/\*\*([^*]+)\*\*/g, '$1');
/** Leesbare weergave van een ongewijzigde alinea: links als naam, vet als vet. Nooit HTML, alleen https-links. */
const leesbaar = (/** @type {string} */ s) => zonderTekens(s).split(/(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*)/).map((x) => {
  const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(x);
  if (link) return link[2].startsWith('https://') ? h('a', { href: link[2], rel: 'noopener noreferrer nofollow', target: '_blank' }, link[1]) : link[1];
  return /^\*\*[^*]+\*\*$/.test(x) ? h('strong', null, x.slice(2, -2)) : x;
});
const regel = (/** @type {string} */ ruw, /** @type {any} */ inhoud) => h('p', { class: 'regel' + kopRegel(ruw) }, inhoud);

const weg = (/** @type {string} */ s) => h('del', null, h('span', { class: 'sr-only' }, `[${t('ver_begin_weg')}] `), s, h('span', { class: 'sr-only' }, ` [${t('ver_einde_weg')}]`));
const bij = (/** @type {string} */ s) => h('ins', null, h('span', { class: 'sr-only' }, `[${t('ver_begin_bij')}] `), s, h('span', { class: 'sr-only' }, ` [${t('ver_einde_bij')}]`));
const merkje = (/** @type {string} */ soort) => h('span', { class: 'merkje' }, t('ver_' + soort));

/** @param {any} r @param {string} modus */
function toonRij(r, modus) {
  const { soort, oud = '', nieuw = '' } = r;
  if ((!oud || isStreep(oud)) && (!nieuw || isStreep(nieuw))) return null;
  if (modus === 'nieuw') return soort === 'weg' ? null : regel(nieuw, leesbaar(nieuw));
  if (soort === 'gelijk') return modus === 'naast' ? h('div', { class: 'twee' }, h('div', { 'data-kant': '' }, regel(nieuw, leesbaar(nieuw))), h('div', null, h('div', { class: 'alleen-breed' }, regel(nieuw, leesbaar(nieuw))))) : regel(nieuw, leesbaar(nieuw));
  // Verandert alleen de opmaak (vet, kop), dan tonen we de tekens zelf; anders leek er niets gewijzigd.
  const zelfde = metAdres(oud) === metAdres(nieuw);
  const delen = soort === 'anders' ? (zelfde ? samenVerschil(oud, nieuw) : samenVerschil(metAdres(oud), metAdres(nieuw))) : [{ soort, tekst: metAdres(soort === 'weg' ? oud : nieuw) }];
  const stuk = (/** @type {any} */ d) => (d.soort === 'weg' ? weg(d.tekst) : d.soort === 'bij' ? bij(d.tekst) : d.tekst);
  if (modus === 'samen') return h('div', { class: 'blok ' + soort }, merkje(soort), regel(oud || nieuw, delen.map(stuk)));
  const links = delen.filter((d) => d.soort !== 'bij'), rechts = delen.filter((d) => d.soort !== 'weg');
  return h('div', { class: 'blok ' + soort }, merkje(soort), h('div', { class: 'twee' },
    h('div', { 'data-kant': t('ver_oud_kop') }, links.length ? regel(oud, links.map(stuk)) : null),
    h('div', { 'data-kant': t('ver_nieuw_kop') }, rechts.length ? regel(nieuw, rechts.map(stuk)) : null)));
}

/** Lange stukken zonder wijziging inklappen. */
function inklappen(/** @type {any[]} */ rijen, /** @type {string} */ modus) {
  if (modus === 'nieuw') return rijen.map((r) => toonRij(r, modus));
  const houd = rijen.map((_, i) => rijen.slice(Math.max(0, i - CONTEXT), i + CONTEXT + 1).some((r) => r.soort !== 'gelijk'));
  const uit = [];
  for (let i = 0; i < rijen.length;) {
    if (houd[i]) { uit.push(toonRij(rijen[i], modus)); i++; continue; }
    let j = i;
    while (j < rijen.length && !houd[j]) j++;
    const stuk = rijen.slice(i, j);
    if (stuk.length < 3) uit.push(...stuk.map((r) => toonRij(r, modus)));
    else {
      const knop = h('button', { type: 'button', class: 'inklap', onclick: () => {
        const nieuw = /** @type {HTMLElement[]} */ (stuk.map((r) => toonRij(r, modus)).filter((x) => x !== null));
        nieuw[0].setAttribute('tabindex', '-1');
        knop.replaceWith(...nieuw);
        nieuw[0].focus();
      } }, t('ver_gelijk', stuk.length));
      uit.push(knop);
    }
    i = j;
  }
  return uit;
}

/**
 * @param {string} oud volledig bestand
 * @param {string} nieuw volledig bestand
 */
export function vergelijking(oud, nieuw) {
  const a = /** @type {any} */ (leestekst(oud)), b = /** @type {any} */ (leestekst(nieuw));
  const delen = DELEN.map((d) => ({ d, rijen: alineaVerschil(a[d], b[d]) }));
  const anders = delen.filter((x) => x.rijen.some((r) => r.soort !== 'gelijk'));
  const doel = h('div', { class: 'vergelijking' });
  const teken = (/** @type {string} */ modus) => {
    const toon = modus === 'nieuw' ? delen.filter((x) => x.rijen.length && x.d !== 'bronnen') : anders;
    vervang(doel,
      modus === 'naast' && anders.length ? h('div', { class: 'twee koppen', 'aria-hidden': 'true' }, h('div', null, t('ver_oud_kop')), h('div', null, t('ver_nieuw_kop'))) : null,
      toon.length ? toon.map(({ d, rijen }) => [h('h3', null, t('veld_' + d)), inklappen(rijen, modus)]) : regel('', t('ver_geen')));
  };
  let modus = 'samen';
  try { modus = localStorage.getItem('pb72-verschil') || 'samen'; } catch { /* standaard */ }
  if (!['samen', 'naast', 'nieuw'].includes(modus)) modus = 'samen';
  teken(modus);
  const naam = 'modus' + Math.random().toString(36).slice(2, 7);
  return h('div', null,
    h('div', { class: 'verschil-kop' },
      h('fieldset', { class: 'modi' }, h('legend', { class: 'sr-only' }, t('ver_weergave')),
        ['samen', 'naast', 'nieuw'].map((m) => h('label', null, h('input', { type: 'radio', name: naam, value: m, checked: m === modus, onchange: () => {
          teken(m);
          try { localStorage.setItem('pb72-verschil', m); } catch { /* niet erg */ }
        } }), h('span', null, t('ver_' + m))))),
      h('p', { class: 'klein' }, t('ver_legende'))),
    doel);
}
