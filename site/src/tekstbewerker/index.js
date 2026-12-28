// @ts-check
// De visuele tekstbewerker van /bijdragen/bewerken/: je ziet de tekst zoals ze op de site staat.
// Gebouwd met ProseMirror; scripts/tekstbewerker-bouwen.mjs maakt er public/bijdragen/editor.js van.
// `h`, `t` en `venster` komen van de pagina, zodat dit bestand geen tweede kopie van gemeen.js bevat.
import { baseKeymap, chainCommands, exitCode, setBlockType, toggleMark } from 'prosemirror-commands';
import { history, redo, undo } from 'prosemirror-history';
import { InputRule, inputRules, textblockTypeInputRule, wrappingInputRule } from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import { liftListItem, sinkListItem, splitListItem, wrapInList } from 'prosemirror-schema-list';
import { EditorState, Plugin, TextSelection } from 'prosemirror-state';
import { addColumnAfter, addRowAfter, deleteColumn, deleteRow, deleteTable, goToNextCell, isInTable, tableEditing } from 'prosemirror-tables';
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view';
import { blokTekst, lees, schrijf } from './markdown.js';
import { LINK_OK, puntenSchema, schema } from './schema.js';

/** @typedef {import('prosemirror-state').Command} Opdracht */
/** @typedef {import('prosemirror-model').Node} Knoop */
/** @typedef {{ h: any, t: (k: string, ...a: any[]) => string, venster: (p: any) => Promise<boolean> }} Pagina */

const { nodes: N, marks: M } = schema;
const SVG = 'http://www.w3.org/2000/svg';
const ICOON = /** @type {Record<string, string>} */ ({
  terug: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', vooruit: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  lijst: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', nummers: 'M10 6h10M10 12h10M10 18h10M4 4.5l1.5-1V9M3.7 15.2c.3-1.5 2.8-1.4 2.6.2-.1 1-1.4 1.6-2.6 3.1h2.7',
  dieper: 'M11 6h9M11 12h9M11 18h9M4 9l3 3-3 3', hoger: 'M11 6h9M11 12h9M11 18h9M7 9l-3 3 3 3',
  link: 'M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.6l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3A4.5 4.5 0 0 0 11 19.4l1-1', tabel: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14',
});
function icoon(/** @type {string} */ naam) {
  const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v);
  p.setAttribute('d', ICOON[naam]);
  s.append(p);
  return s;
}

/* ---------- Opdrachten ---------- */

/** Dichtstbijzijnde ouder van een van deze soorten, met zijn plaats. */
function ouder(/** @type {EditorState} */ state, /** @type {any[]} */ soorten) {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) if (soorten.includes($from.node(d).type)) return { knoop: $from.node(d), plaats: $from.before(d) };
  return null;
}
const kopNu = (/** @type {EditorState} */ s, /** @type {number} */ n) => { const p = s.selection.$from.parent; return p.type === N.kop && p.attrs.niveau === n; };
/** @returns {Opdracht} */
const kop = (/** @type {number} */ niveau) => (state, dispatch) => (kopNu(state, niveau) ? setBlockType(N.alinea) : setBlockType(N.kop, { niveau }))(state, dispatch);
/** Lijst aan, uit, of van soort wisselen. @returns {Opdracht} */
const lijst = (/** @type {any} */ soort) => (state, dispatch) => {
  const l = ouder(state, [N.lijst, N.nummers]);
  if (!l) return wrapInList(soort)(state, dispatch);
  if (l.knoop.type === soort) return liftListItem(N.punt)(state, dispatch);
  dispatch?.(state.tr.setNodeMarkup(l.plaats, soort, { los: l.knoop.attrs.los }));
  return true;
};
/** @type {Opdracht} */
const nieuwPunt = (state, dispatch) => {
  const p = ouder(state, [N.punt]);
  return splitListItem(N.punt, p && p.knoop.attrs.vink !== null ? { vink: false } : undefined)(state, dispatch);
};
/** @type {Opdracht} Enter in een tabel gaat naar de cel eronder; een cel is altijd één regel. */
const celOnder = (state, dispatch, view) => {
  if (!isInTable(state)) return false;
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type !== N.table_row) continue;
    const tabel = $from.node(d - 1), rij = $from.index(d - 1), kolom = $from.index(d);
    if (!dispatch) return true;
    if (rij + 1 >= tabel.childCount) {
      // Onderaan ga je uit de tabel, naar de alinea eronder.
      const na = $from.after(d - 1), tr = state.tr;
      if (tr.doc.nodeAt(na)?.type !== N.alinea) tr.insert(na, N.alinea.create());
      dispatch(tr.setSelection(TextSelection.create(tr.doc, na + 1)).scrollIntoView());
      return true;
    }
    let plaats = $from.start(d - 1);
    for (let i = 0; i <= rij; i++) plaats += tabel.child(i).nodeSize;
    plaats += 1;
    for (let k = 0; k < kolom; k++) plaats += tabel.child(rij + 1).child(k).nodeSize;
    dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(plaats + 2))).scrollIntoView());
    view?.focus();
    return true;
  }
  return false;
};
/** @type {Opdracht} */
const tabelErbij = (state, dispatch) => {
  if (isInTable(state) || state.selection.$from.depth !== 1) return false;
  if (dispatch) {
    const rij = (/** @type {any} */ cel) => N.table_row.create(null, [0, 1].map(() => cel.createAndFill()));
    const na = state.selection.$from.after(1), leeg = !state.selection.$from.parent.content.size;
    const tr = state.tr;
    const van = leeg ? state.selection.$from.before(1) : na;
    tr.replaceWith(van, na, N.table.create(null, [rij(N.table_header), rij(N.table_cell), rij(N.table_cell)]));
    dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(van + 4))).scrollIntoView());
  }
  return true;
};

/* ---------- Werkbalk ---------- */

/**
 * @param {EditorView} view @param {Pagina} pagina @param {string} gebied id van het tekstvlak
 * @returns {{ el: HTMLElement, werkBij: () => void, link: () => void }}
 */
function werkbalk(view, { h, t, venster }, gebied) {
  /** @type {{ el: HTMLElement, kan?: Opdracht, aan?: (s: EditorState) => boolean }[]} */ const knoppen = [];
  const doe = (/** @type {Opdracht} */ c) => { c(view.state, view.dispatch, view); view.focus(); };
  const knop = (/** @type {string} */ sleutel, /** @type {any} */ inhoud, /** @type {Opdracht | (() => void)} */ actie, /** @type {{ kan?: Opdracht, aan?: (s: EditorState) => boolean, toets?: string, klasse?: string }} */ { kan, aan, toets, klasse } = {}) => {
    const naam = t(sleutel), titel = toets ? `${naam} (${toets.replace('Mod', /Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl').replace('-', '+')})` : naam;
    const el = h('button', { type: 'button', class: klasse ?? 'icoonknop', title: titel, 'aria-label': typeof inhoud === 'string' && inhoud === naam ? undefined : naam, 'aria-pressed': aan ? 'false' : undefined,
      onmousedown: (/** @type {Event} */ e) => e.preventDefault(), // de selectie in de tekst blijft staan
      onclick: () => { if (el.getAttribute('aria-disabled') !== 'true') { if (actie.length) doe(/** @type {Opdracht} */ (actie)); else /** @type {() => void} */ (actie)(); } } }, inhoud);
    knoppen.push({ el, kan, aan });
    return el;
  };
  const groep = (/** @type {string} */ naam, /** @type {any[]} */ ...k) => h('div', { role: 'group', 'aria-label': t(naam) }, k);
  const streep = () => h('span', { role: 'separator', 'aria-orientation': 'vertical', class: 'streep' });

  const linkAan = (/** @type {EditorState} */ s) => { const { from, to, empty, $from } = s.selection; return empty ? !!M.link.isInSet(s.storedMarks ?? $from.marks()) : s.doc.rangeHasMark(from, to, M.link); };
  const link = () => {
    const { state } = view;
    let { from, to } = state.selection;
    const { $from, $to, empty } = state.selection;
    const meerdere = !$from.sameParent($to);
    let oud = '';
    // Staat de cursor in een link, dan bewerken we de hele link.
    if (empty) $from.parent.forEach((k, plaats) => {
      const m = M.link.isInSet(k.marks), van = $from.start() + plaats;
      if (m && van <= from && from <= van + k.nodeSize) { oud = m.attrs.href; from = van; to = van + k.nodeSize; }
    });
    else state.doc.nodesBetween(from, to, (k) => { oud ||= M.link.isInSet(k.marks)?.attrs.href ?? ''; });
    // Spaties aan de rand van de selectie horen niet bij de link.
    const gekozen = state.doc.textBetween(from, to, ' ');
    if (!meerdere && gekozen.trim()) { from += gekozen.length - gekozen.trimStart().length; to -= gekozen.length - gekozen.trimEnd().length; }
    const tekst = h('input', { type: 'text', id: 'link-tekst', required: true, value: gekozen.trim() });
    const adres = h('input', { type: 'text', id: 'link-adres', inputmode: 'url', required: true, value: oud, placeholder: 'https://', autocomplete: 'off', 'aria-describedby': 'link-hulp' });
    const keur = () => { const w = adres.value.trim(); adres.setCustomValidity(!w || LINK_OK.test(w) ? '' : t('link_fout')); };
    adres.addEventListener('input', keur);
    adres.addEventListener('change', () => { if (/^(www\.|[\w-]+(\.[\w-]+)+(\/|$))/.test(adres.value.trim())) adres.value = `https://${adres.value.trim()}`; keur(); });
    let weg = false;
    void venster({
      titel: t('knop_link'), knop: t('link_opslaan'),
      inhoud: [!meerdere && [h('label', { for: 'link-tekst' }, t('link_tekst')), tekst], h('label', { for: 'link-adres' }, t('link_adres')), h('p', { class: 'hulptekst', id: 'link-hulp' }, t('link_hulp')), adres,
        oud ? h('p', null, h('button', { type: 'button', class: 'linkknop gevaar', onclick: () => { weg = true; adres.closest('dialog').close(); } }, t('link_weg'))) : null],
      actie: async () => {
        const tr = view.state.tr, merk = M.link.create({ href: adres.value.trim() });
        if (meerdere) { view.dispatch(tr.removeMark(from, to, M.link).addMark(from, to, merk)); return; }
        const nieuw = tekst.value.trim();
        const merken = (/** @type {any} */ (view.state.doc.resolve(Math.min(from + 1, view.state.doc.content.size)).marks())).filter((/** @type {any} */ m) => m.type !== M.link);
        if (nieuw !== view.state.doc.textBetween(from, to, ' ')) tr.replaceWith(from, to, schema.text(nieuw, merken));
        tr.removeMark(from, from + nieuw.length, M.link).addMark(from, from + nieuw.length, merk);
        view.dispatch(tr.setSelection(TextSelection.create(tr.doc, from + nieuw.length)));
      },
    }).then(() => { if (weg) view.dispatch(view.state.tr.removeMark(from, to, M.link)); view.focus(); });
  };

  // De tabelknop opent een menu: invoegen, of rijen en kolommen als de cursor in een tabel staat.
  /** @type {[string, Opdracht][]} */ const tabelZaken = [['tabel_erbij', tabelErbij], ['rij_erbij', addRowAfter], ['kolom_erbij', addColumnAfter], ['rij_weg', deleteRow], ['kolom_weg', deleteColumn], ['tabel_weg', deleteTable]];
  const menu = h('div', { popover: 'auto', id: 'tabelmenu', class: 'menu', role: 'menu', 'aria-label': t('knop_tabel') },
    tabelZaken.map(([sleutel, c]) => { const b = knop(sleutel, t(sleutel), () => { menu.hidePopover(); doe(c); }, { kan: c, klasse: 'menupunt' }); b.setAttribute('role', 'menuitem'); b.tabIndex = -1; return b; }));
  const tabelKnop = h('button', { type: 'button', class: 'icoonknop', title: t('knop_tabel'), 'aria-label': t('knop_tabel'), 'aria-haspopup': 'menu', 'aria-expanded': 'false', popovertarget: 'tabelmenu' }, icoon('tabel'));
  const punten = () => /** @type {HTMLElement[]} */ ([...menu.children]);
  menu.addEventListener('beforetoggle', (/** @type {any} */ e) => {
    if (e.newState !== 'open') return;
    const r = tabelKnop.getBoundingClientRect();
    menu.style.top = `${r.bottom + 4}px`;
    menu.style.left = `${Math.max(8, Math.min(r.left, innerWidth - 248))}px`;
  });
  menu.addEventListener('toggle', (/** @type {any} */ e) => {
    tabelKnop.setAttribute('aria-expanded', String(e.newState === 'open'));
    if (e.newState === 'open') (punten().find((b) => b.getAttribute('aria-disabled') !== 'true') ?? punten()[0]).focus();
  });
  menu.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    const l = punten(), i = l.indexOf(/** @type {any} */ (document.activeElement));
    const naar = { ArrowDown: (i + 1) % l.length, ArrowUp: (i - 1 + l.length) % l.length, Home: 0, End: l.length - 1 }[e.key];
    if (naar !== undefined) { e.preventDefault(); l[naar].focus(); }
    if (e.key === 'Tab') menu.hidePopover();
  });

  const vet = h('span', { class: 'vet', 'aria-hidden': 'true' }, 'B');
  const balk = h('div', { role: 'toolbar', focusgroup: 'toolbar wrap', class: 'werkbalk', 'aria-label': t('werkbalk'), 'aria-controls': gebied },
    groep('groep_ongedaan', knop('ongedaan', icoon('terug'), undo, { kan: undo, toets: 'Mod-Z' }), knop('opnieuw', icoon('vooruit'), redo, { kan: redo, toets: 'Mod-Shift-Z' })), streep(),
    groep('groep_koppen', knop('knop_kop', t('knop_kop'), kop(2), { kan: kop(2), aan: (s) => kopNu(s, 2), klasse: 'icoonknop woord' }), knop('knop_tussenkop', t('knop_tussenkop'), kop(3), { kan: kop(3), aan: (s) => kopNu(s, 3), klasse: 'icoonknop woord' })), streep(),
    groep('groep_letters', knop('knop_vet', vet, toggleMark(M.vet), { kan: toggleMark(M.vet), toets: 'Mod-B', aan: (s) => { const { from, to, empty, $from } = s.selection; return empty ? !!M.vet.isInSet(s.storedMarks ?? $from.marks()) : s.doc.rangeHasMark(from, to, M.vet); } }),
        knop('knop_link', icoon('link'), () => link(), { aan: linkAan, toets: 'Mod-K' })), streep(),
    groep('groep_lijsten', knop('knop_lijst', icoon('lijst'), lijst(N.lijst), { kan: lijst(N.lijst), aan: (s) => ouder(s, [N.lijst, N.nummers])?.knoop.type === N.lijst }), knop('knop_nummers', icoon('nummers'), lijst(N.nummers), { kan: lijst(N.nummers), aan: (s) => ouder(s, [N.lijst, N.nummers])?.knoop.type === N.nummers }),
        knop('knop_dieper', icoon('dieper'), sinkListItem(N.punt), { kan: sinkListItem(N.punt) }), knop('knop_hoger', icoon('hoger'), liftListItem(N.punt), { kan: liftListItem(N.punt) })), streep(),
    tabelKnop);
  // Eén tabstop voor de hele balk; browsers zonder focusgroup krijgen dezelfde toetsen met een script.
  if (!('focusGroup' in HTMLElement.prototype)) {
    const l = /** @type {HTMLElement[]} */ ([...balk.querySelectorAll('button')]);
    l.forEach((b, i) => { b.tabIndex = i ? -1 : 0; });
    balk.addEventListener('focusin', (/** @type {any} */ { target }) => { for (const b of l) b.tabIndex = b === target ? 0 : -1; });
    balk.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
      const i = l.indexOf(/** @type {any} */ (e.target));
      const naar = { ArrowRight: (i + 1) % l.length, ArrowLeft: (i - 1 + l.length) % l.length, Home: 0, End: l.length - 1 }[e.key];
      if (i < 0 || naar === undefined) return;
      e.preventDefault();
      l[naar].focus();
    });
  }
  const werkBij = () => {
    for (const { el, kan, aan } of knoppen) {
      if (kan) el.setAttribute('aria-disabled', String(!kan(view.state)));
      if (aan) el.setAttribute('aria-pressed', String(aan(view.state)));
    }
  };
  return { el: h('div', { class: 'balk-links' }, balk, menu), werkBij, link };
}

/* ---------- De tekst ---------- */

const gewoneToetsen = { 'Mod-z': undo, 'Shift-Mod-z': redo, 'Mod-y': redo };

/**
 * @param {Pagina} pagina
 * @param {{ waarde: string, oud: string, taal: string, naam: string, tekeningen: { svg: string, label: string }[], bijWijziging: () => void }} o
 *   `waarde` is de tekst om te bewerken, `oud` de tekst die nu online staat (voor de streep naast gewijzigde delen).
 */
export function maakEditor(pagina, { waarde, oud, taal, naam, tekeningen, bijWijziging }) {
  const { h, t } = pagina;
  let { doc, herkomst } = lees(waarde);
  const stond = new Set(); // elk blok van de huidige tekst
  { const o = lees(oud); o.doc.forEach((k) => { stond.add(o.herkomst.bron.get(k)); }); }
  /** @type {WeakMap<Knoop, boolean>} */ let geweten = new WeakMap();
  const anders = (/** @type {Knoop} */ k) => {
    let a = geweten.get(k);
    if (a === undefined) { const s = herkomst.bron.get(k) ?? blokTekst(k, herkomst); a = Boolean(s) && !stond.has(s); geweten.set(k, a); }
    return a;
  };

  const strepen = new Plugin({
    state: { init: (_, s) => strepenVan(s.doc), apply: (tr, v) => (tr.docChanged ? strepenVan(tr.doc) : v) },
    props: { decorations(s) { return this.getState(s); } },
  });
  function strepenVan(/** @type {Knoop} */ d) {
    /** @type {Decoration[]} */ const l = [];
    d.forEach((k, plaats) => { if (anders(k)) l.push(Decoration.node(plaats, plaats + k.nodeSize, { class: 'is-gewijzigd' })); });
    return DecorationSet.create(d, l);
  }

  const maakState = (/** @type {Knoop} */ d) => EditorState.create({ doc: d, plugins: [
    inputRules({ rules: [
      textblockTypeInputRule(/^##\s$/, N.kop, { niveau: 2 }), textblockTypeInputRule(/^###\s$/, N.kop, { niveau: 3 }),
      wrappingInputRule(/^\s*[-*]\s$/, N.lijst), wrappingInputRule(/^\s*1[.)]\s$/, N.nummers),
      // [tekst](https://...) uittypen geeft een link, voor wie dat gewend is.
      new InputRule(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/, (s, m, van, tot) => (LINK_OK.test(m[2]) ? s.tr.replaceWith(van, tot, schema.text(m[1], [M.link.create({ href: m[2] })])) : null)),
    ] }),
    keymap({ ...gewoneToetsen, 'Mod-b': toggleMark(M.vet), 'Mod-k': () => { balk.link(); return true; }, 'Mod-]': sinkListItem(N.punt), 'Mod-[': liftListItem(N.punt),
      Enter: chainCommands(celOnder, nieuwPunt), 'Shift-Enter': chainCommands(celOnder, nieuwPunt, baseKeymap.Enter), 'Mod-Enter': exitCode, Tab: goToNextCell(1), 'Shift-Tab': goToNextCell(-1) }),
    keymap(baseKeymap), history(), tableEditing(), strepen,
  ] });

  const id = 'tekst-gebied';
  const vlak = h('div', { class: 'vlak' });
  const view = new EditorView({ mount: vlak }, {
    state: maakState(doc),
    // De cursor blijft vrij van de vaste balken boven en onder.
    scrollThreshold: { top: 130, bottom: 100, left: 0, right: 0 }, scrollMargin: { top: 140, bottom: 110, left: 5, right: 5 },
    attributes: { id, role: 'textbox', 'aria-multiline': 'true', 'aria-label': naam, lang: taal, spellcheck: 'true', class: 'vlak inhoud' },
    nodeViews: {
      tekening: (k) => {
        const x = tekeningen[k.attrs.nr - 1];
        const svg = x?.svg.replace(/^<svg(?![^>]*\sxmlns=)/, `<svg xmlns="${SVG}"`);
        return { dom: h('figure', { class: 'tekening', contenteditable: 'false' }, svg ? h('img', { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, alt: x.label }) : null, h('figcaption', null, t('tekening_uit'))) };
      },
      ruw: (k) => ({ dom: h('pre', { class: 'ruw', contenteditable: 'false', title: t('ruw_uit') }, k.attrs.bron) }),
    },
    dispatchTransaction(tr) {
      view.updateState(view.state.apply(tr));
      balk.werkBij();
      if (tr.docChanged) { koppen(); bijWijziging(); }
    },
  });

  // Naar een onderdeel springen: handig in lange teksten.
  const ganaar = h('select', { class: 'ganaar', 'aria-label': t('ga_naar'), onchange: () => {
    const n = Number(ganaar.value);
    ganaar.selectedIndex = 0;
    let i = 0;
    view.state.doc.forEach((k, plaats) => {
      if (k.type !== N.kop || k.attrs.niveau !== 2 || i++ !== n) return;
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, plaats + 1 + k.content.size)));
      view.focus();
      /** @type {HTMLElement} */ (view.nodeDOM(plaats)).scrollIntoView({ block: 'start' });
    });
  } });
  let koppenNu = '';
  function koppen() {
    /** @type {string[]} */ const l = [];
    view.state.doc.forEach((k) => { if (k.type === N.kop && k.attrs.niveau === 2) l.push(k.textContent || '…'); });
    if (l.join('\n') === koppenNu) return;
    koppenNu = l.join('\n');
    ganaar.replaceChildren(h('option', { value: '' }, t('ga_naar')), ...l.map((x, i) => h('option', { value: i }, x)));
  }

  // Wie liever Markdown schrijft, of iets wil plakken uit een ander bestand, kan wisselen.
  const bron = h('textarea', { class: 'bronvlak', lang: taal, 'aria-label': `${naam}: ${t('bronweergave')}`, spellcheck: 'true', hidden: true, oninput: () => bijWijziging() });
  const bronKnop = h('button', { type: 'button', class: 'icoonknop woord bronknop', 'aria-pressed': 'false', title: t('bronweergave_uit'), onclick: () => {
    const naarBron = bron.hidden;
    if (naarBron) bron.value = waardeNu().trim();
    else { ({ doc, herkomst } = lees(`\n${bron.value.trim()}\n`)); geweten = new WeakMap(); view.updateState(maakState(doc)); koppen(); }
    bron.hidden = !naarBron;
    vlak.hidden = naarBron;
    bronKnop.setAttribute('aria-pressed', String(naarBron));
    el.classList.toggle('in-bron', naarBron);
    balk.werkBij();
    if (naarBron) bron.focus({ preventScroll: true }); else view.focus();
  } }, t('bronweergave'));
  const waardeNu = () => (bron.hidden ? schrijf(view.state.doc, herkomst) : `\n${bron.value.replace(/\r\n?/g, '\n').trim()}\n`);

  const balk = werkbalk(view, pagina, id);
  const el = h('div', { class: 'tekstbewerker' }, h('div', { class: 'werkbalk-houder' }, balk.el, h('div', { class: 'balk-rechts' }, ganaar, bronKnop)), vlak, bron);
  koppen();
  balk.werkBij();
  return {
    el, lees: waardeNu,
    /** Aantal blokken dat anders is dan de tekst die nu online staat. */
    gewijzigd: () => { if (!bron.hidden) return 1; let n = 0; view.state.doc.forEach((k) => { if (anders(k)) n++; }); return n; },
    focus: () => (bron.hidden ? view.focus() : bron.focus()),
  };
}

/* ---------- Losse punten (eerste stappen, niet doen) ---------- */

/**
 * @param {Pagina} pagina
 * @param {{ waarde: string[], genummerd: boolean, taal: string, id: string, naam: string, bijWijziging: () => void }} o
 */
export function maakPunten({ h }, { waarde, genummerd, taal, id, naam, bijWijziging }) {
  const R = puntenSchema.nodes.regel;
  const lijstEl = h(genummerd ? 'ol' : 'ul', null);
  const doc = puntenSchema.nodes.doc.create(null, (waarde.length ? waarde : ['']).map((s) => R.create(null, s ? puntenSchema.text(s) : null)));
  const view = new EditorView({ mount: lijstEl }, {
    state: EditorState.create({ doc, plugins: [keymap({ ...gewoneToetsen, 'Shift-Enter': baseKeymap.Enter }), keymap(baseKeymap), history()] }),
    attributes: { id, role: 'textbox', 'aria-multiline': 'true', 'aria-label': naam, 'aria-describedby': `${id}-h`, lang: taal, spellcheck: 'true', class: 'punten' },
    dispatchTransaction(tr) { view.updateState(view.state.apply(tr)); if (tr.docChanged) bijWijziging(); },
  });
  return {
    el: lijstEl, focus: () => view.focus(),
    // Een getypt streepje of nummer vooraan hoort bij de lijst, niet bij de tekst.
    lees: () => view.state.doc.children.map((k) => k.textContent.replace(/\s+/g, ' ').replace(/^ ?(?:[-*•]|\d+[.)]) /, '').trim()).filter(Boolean),
  };
}
