// @ts-check
// Wat er in een tekst van PlanB72 kan staan: alinea's, koppen, lijsten, tabellen, citaten, vet, links en tekeningen.
// De bewerker kan niets anders maken; plakken uit Word of een website valt dus vanzelf terug op deze opmaak.
import { Schema } from 'prosemirror-model';
import { tableNodes } from 'prosemirror-tables';

/** Dezelfde bestemmingen als de controle in public/bijdragen/tekst.js (LINK_OK). */
export const LINK_OK = /^(https:\/\/[^\s<>"`()]+|\/(?:fr\/|de\/|en\/)?app\/[\w\-/#?=&.]*|#[\w\-À-ɏ]+|tel:\+?[\d]+)$/;

const tabel = tableNodes({
  tableGroup: 'blok', cellContent: 'alinea',
  cellAttributes: { lijn: { default: null, getFromDOM: (d) => d.style.textAlign || null, setDOMAttr: (v, a) => { if (v) a.style = `text-align:${v}`; } } },
});
// Markdown kent geen samengevoegde cellen: bij het plakken telt elke cel dus één keer.
const uitlijning = (/** @type {any} */ d) => ({ lijn: /^(left|right|center)$/.exec(d.style.textAlign)?.[0] ?? null });
tabel.table_cell.parseDOM = [{ tag: 'td', getAttrs: uitlijning }];
tabel.table_header.parseDOM = [{ tag: 'th', getAttrs: uitlijning }];

export const schema = new Schema({
  nodes: {
    doc: { content: 'blok+' },
    alinea: { group: 'blok', content: 'inline*', parseDOM: [{ tag: 'p' }], toDOM: () => ['p', 0] },
    kop: {
      group: 'blok', content: 'inline*', defining: true, attrs: { niveau: { default: 2 } },
      parseDOM: [1, 2, 3, 4, 5, 6].map((n) => ({ tag: `h${n}`, attrs: { niveau: n < 3 ? 2 : 3 } })),
      toDOM: (n) => [`h${n.attrs.niveau}`, 0],
    },
    lijst: { group: 'blok', content: 'punt+', attrs: { los: { default: false } }, parseDOM: [{ tag: 'ul' }], toDOM: () => ['ul', 0] },
    nummers: {
      group: 'blok', content: 'punt+', attrs: { los: { default: false }, begin: { default: 1 } },
      parseDOM: [{ tag: 'ol', getAttrs: (d) => ({ begin: Number(/** @type {HTMLElement} */ (d).getAttribute('start') ?? 1) || 1 }) }],
      toDOM: (n) => (n.attrs.begin === 1 ? ['ol', 0] : ['ol', { start: n.attrs.begin }, 0]),
    },
    /** `vink`: null voor een gewoon punt, anders een afvinkpunt (- [ ] of - [x]). */
    punt: {
      content: 'alinea blok*', defining: true, attrs: { vink: { default: null } },
      parseDOM: [{ tag: 'li', getAttrs: (d) => ({ vink: { ja: true, nee: false }[/** @type {HTMLElement} */ (d).dataset.vink ?? ''] ?? null }) }],
      toDOM: (n) => (n.attrs.vink === null ? ['li', 0] : ['li', { 'data-vink': n.attrs.vink ? 'ja' : 'nee' }, 0]),
    },
    citaat: { group: 'blok', content: 'blok+', defining: true, parseDOM: [{ tag: 'blockquote' }], toDOM: () => ['blockquote', 0] },
    ...tabel,
    /** Een tekening uit de tekst; de Worker zet de echte tekening terug (tekst.js). */
    tekening: { group: 'blok', atom: true, draggable: true, attrs: { nr: {} }, toDOM: (n) => ['figure', { 'data-tekening': n.attrs.nr }, `[[tekening ${n.attrs.nr}]]`], parseDOM: [{ tag: 'figure[data-tekening]', getAttrs: (d) => ({ nr: Number(/** @type {HTMLElement} */ (d).dataset.tekening) }) }] },
    /** Iets wat de bewerker niet kent: blijft letterlijk staan. */
    ruw: { group: 'blok', atom: true, attrs: { bron: {} }, toDOM: (n) => ['pre', { 'data-ruw': '' }, n.attrs.bron], parseDOM: [] },
    text: { group: 'inline' },
  },
  marks: {
    link: {
      attrs: { href: {} }, inclusive: false,
      parseDOM: [{ tag: 'a[href]', getAttrs: (d) => { const href = /** @type {HTMLElement} */ (d).getAttribute('href') ?? ''; return LINK_OK.test(href) ? { href } : false; } }],
      toDOM: (m) => ['a', { href: m.attrs.href, title: m.attrs.href, rel: 'noopener noreferrer nofollow' }, 0],
    },
    vet: { parseDOM: [{ tag: 'strong' }, { tag: 'b', getAttrs: (d) => (/normal|400/.test(/** @type {HTMLElement} */ (d).style.fontWeight) ? false : null) }, { style: 'font-weight', getAttrs: (v) => (/^(bold(er)?|[6-9]\d\d)$/.test(String(v)) ? null : false) }], toDOM: () => ['strong', 0] },
    cursief: { parseDOM: [{ tag: 'em' }, { tag: 'i' }], toDOM: () => ['em', 0] },
    code: { code: true, parseDOM: [{ tag: 'code' }], toDOM: () => ['code', 0] },
  },
});

/** Een veld met losse punten (eerste stappen, niet doen): elk punt is één regel tekst zonder opmaak. */
export const puntenSchema = new Schema({
  nodes: {
    doc: { content: 'regel+' },
    regel: { content: 'text*', parseDOM: [{ tag: 'li' }, { tag: 'p' }], toDOM: () => ['li', 0] },
    text: {},
  },
});
