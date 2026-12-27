// @ts-check
// Onderscheidingen: eigen tekens in lijnstijl, met naam en betekenis.
import { h, t } from './gemeen.js';

/** Paden in een vak van 40 op 40. Hogere aantallen krijgen meer lijnen, geen andere kleur. */
const CIRKEL = 'M20 3a17 17 0 1 0 0 34 17 17 0 0 0 0-34Z';
const SCHILD = 'M20 3 34 8v11c0 9-6 15-14 18C12 34 6 28 6 19V8Z';
const PEN = 'M13 27l1-5L25 11l4 4-11 11ZM22 14l4 4';
const VINK = 'M13 20l5 5 9-10';
const BALLON = 'M5 8h30v20H18l-7 7v-7H5Z';
const streep = (/** @type {number} */ n) => Array.from({ length: n }, (_, i) => `M${20 - (n - 1) * 3 + i * 6 - 1.5} 31h3`).join('');
/** @type {Record<string, string>} */
const TEKEN = {
  eerste: CIRKEL + PEN,
  'verbeteraar-10': CIRKEL + PEN + streep(1), 'verbeteraar-50': CIRKEL + PEN + streep(2),
  'verbeteraar-100': CIRKEL + PEN + streep(3), 'verbeteraar-500': CIRKEL + PEN + streep(4),
  'nakijker-10': SCHILD + VINK, 'nakijker-100': SCHILD + VINK + 'M20 8l11 4v7c0 7-5 11-11 14-6-3-11-7-11-14v-7Z',
  bron: 'M7 8c5-2 9-1 13 2 4-3 8-4 13-2v23c-5-2-9-1-13 2-4-3-8-4-13-2ZM20 10v23M11 14l5 1M11 19l5 1M24 15l5-1M24 20l5-1',
  noodnummer: 'M10 6l6-1 3 8-4 3c2 4 5 7 9 9l3-4 8 3-1 6c-1 3-4 4-7 3C17 30 10 23 7 13c-1-3 0-6 3-7Z',
  'vertaler-fr': BALLON, 'vertaler-de': BALLON, 'vertaler-en': BALLON,
  jaar: 'M6 9h28v25H6ZM6 16h28M13 5v7M27 5v7M14 25l4 4 8-8',
  verdienste: 'M20 4a11 11 0 1 0 0 22 11 11 0 0 0 0-22ZM20 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM13 24l-3 12 10-5 10 5-3-12',
};
const SVG = 'http://www.w3.org/2000/svg';

export function teken(/** @type {string} */ code) {
  const s = document.createElementNS(SVG, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 40 40', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-hidden': 'true', focusable: 'false' })) s.setAttribute(k, v);
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', TEKEN[code] ?? CIRKEL);
  s.append(p);
  const taal = /^vertaler-(..)$/.exec(code);
  if (taal) {
    const x = document.createElementNS(SVG, 'text');
    for (const [k, v] of Object.entries({ x: '20', y: '22.5', 'text-anchor': 'middle', 'font-size': '11', 'font-weight': '600', fill: 'currentColor', stroke: 'none' })) x.setAttribute(k, v);
    x.textContent = taal[1].toUpperCase();
    s.append(x);
  }
  return s;
}

export const CODES = Object.keys(TEKEN);
export const badges = (/** @type {{ code: string, motivatie?: string }[]} */ lijst) => h('ul', { class: 'badges' }, lijst.map((b) =>
  h('li', null, teken(b.code), h('strong', null, t('ond_' + b.code)), h('span', null, t('ondu_' + b.code)), b.motivatie && h('span', null, `“${b.motivatie}”`))));
/** Kleine rij tekens met een leesbare naam voor schermlezers. */
export const badgerij = (/** @type {string[]} */ codes) => codes.length ? h('span', { class: 'badgerij' }, h('span', { class: 'sr-only' }, codes.map((c) => t('ond_' + c)).join(', ')), codes.map(teken)) : null;
