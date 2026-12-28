// @ts-check
// Markdown lezen in de bewerker en weer wegschrijven. Belangrijkste eis: wat je niet aanraakt, blijft letter
// voor letter gelijk, anders staat er in het verschil meer dan je wijzigde. Daarom onthouden we van elk blok de
// oorspronkelijke tekst; de knopen van ProseMirror zijn onveranderlijk, dus een ongewijzigd blok is hetzelfde object.
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { gfm } from 'micromark-extension-gfm';
import { schema } from './schema.js';

/** @typedef {import('prosemirror-model').Node} Knoop */
/** @typedef {{ bron: WeakMap<Knoop, string>, streep: WeakMap<Knoop, string>, voor: WeakMap<Knoop, { na: Knoop, wit: string }> }} Herkomst */

const { nodes: N, marks: M } = schema;
const boom = (/** @type {string} */ md) => fromMarkdown(md, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });
class Onbekend extends Error {}

/** @param {any[]} lijst @param {readonly import('prosemirror-model').Mark[]} merken @returns {Knoop[]} */
function inline(lijst, merken = []) {
  return lijst.flatMap((x) => {
    switch (x.type) {
      case 'text': return x.value ? [schema.text(x.value.replace(/\n/g, ' '), merken)] : [];
      case 'strong': return inline(x.children, M.vet.create().addToSet(merken));
      case 'emphasis': return inline(x.children, M.cursief.create().addToSet(merken));
      case 'inlineCode': return [schema.text(x.value, M.code.create().addToSet(merken))];
      case 'link': if (x.title) throw new Onbekend(); return inline(x.children, M.link.create({ href: x.url }).addToSet(merken));
      default: throw new Onbekend();
    }
  });
}

/** @param {any} x @param {string} md @param {Herkomst} h @returns {Knoop} */
function blok(x, md, h) {
  const kinderen = (/** @type {any} */ y) => y.children.map((/** @type {any} */ k) => blok(k, md, h));
  switch (x.type) {
    case 'paragraph': {
      const nr = x.children.length === 1 && x.children[0].type === 'text' && /^\[\[tekening (\d+)\]\]$/.exec(x.children[0].value);
      return nr ? N.tekening.create({ nr: Number(nr[1]) }) : N.alinea.create(null, inline(x.children));
    }
    case 'heading': return N.kop.create({ niveau: x.depth }, inline(x.children));
    case 'blockquote': return N.citaat.createChecked(null, kinderen(x));
    case 'list': {
      // Lege regels tussen en binnen de punten onthouden we, want in één lijst komen beide vormen voor.
      const wit = (/** @type {any[]} */ l, /** @type {Knoop[]} */ k) => l.slice(1).map((y, i) => {
        const w = /\n[ \t>]*\n/.test(md.slice(l[i].position.end.offset, y.position.start.offset)) ? '\n\n' : '\n';
        h.voor.set(k[i + 1], { na: k[i], wit: w });
        return w;
      });
      const punten = x.children.map((/** @type {any} */ p) => {
        const delen = kinderen(p);
        wit(p.children, delen);
        return N.punt.createChecked({ vink: p.checked ?? null }, p.children[0]?.type === 'paragraph' ? delen : [N.alinea.create(), ...delen]);
      });
      const w = wit(x.children, punten), los = w.length > 0 && w.every((y) => y === '\n\n');
      return x.ordered ? N.nummers.create({ los, begin: x.start ?? 1 }, punten) : N.lijst.create({ los }, punten);
    }
    case 'table': {
      const breed = x.children[0].children.length;
      return N.table.createChecked(null, x.children.map((/** @type {any} */ r, /** @type {number} */ i) => {
        const rij = N.table_row.createChecked(null, Array.from({ length: breed }, (_, k) =>
          (i ? N.table_cell : N.table_header).createChecked({ lijn: x.align?.[k] ?? null }, N.alinea.create(null, inline(r.children[k]?.children ?? [])))));
        h.bron.set(rij, md.slice(r.position.start.offset, r.position.end.offset));
        // De streep onder de kop staat niet in de boom: die onthouden we bij de koprij.
        if (!i) h.streep.set(rij, md.slice(r.position.end.offset + 1).split('\n', 1)[0].trim());
        return rij;
      }));
    }
    default: throw new Onbekend();
  }
}

/** @returns {{ doc: Knoop, herkomst: Herkomst }} */
export function lees(/** @type {string} */ tekst) {
  const md = tekst.replace(/\r\n?/g, '\n');
  /** @type {Herkomst} */ const herkomst = { bron: new WeakMap(), streep: new WeakMap(), voor: new WeakMap() };
  /** @type {Knoop[]} */ const uit = [];
  let einde = 0;
  for (const x of boom(md).children) {
    const van = /** @type {number} */ (x.position?.start.offset), tot = /** @type {number} */ (x.position?.end.offset);
    const bron = md.slice(van, tot);
    let k;
    try { k = blok(x, md, herkomst); } catch { k = N.ruw.create({ bron }); }
    herkomst.bron.set(k, bron);
    const na = uit.at(-1);
    if (na) herkomst.voor.set(k, { na, wit: md.slice(einde, van) });
    uit.push(k);
    einde = tot;
  }
  return { doc: N.doc.create(null, uit.length ? uit : [N.alinea.create()]), herkomst };
}

/* ---------- Schrijven ---------- */

const RANG = ['link', 'vet', 'cursief', 'code'];
const TEKEN = /** @type {Record<string, string>} */ ({ vet: '**', cursief: '*' });

/** Stukken tekst met hun merken; spaties aan de rand van vet of een link horen erbuiten, anders is het geen Markdown. */
function stukken(/** @type {Knoop} */ knoop) {
  /** @type {{ t: string, m: any[] }[]} */ const uit = [];
  knoop.forEach((k) => { uit.push({ t: k.text ?? '', m: RANG.flatMap((r) => k.marks.filter((x) => x.type.name === r)) }); });
  const samen = (/** @type {any[]} */ a, /** @type {any[]} */ b) => a.filter((x) => b.some((y) => y.eq(x)));
  return uit.flatMap((s, i) => {
    if (!s.m.length || s.m.some((x) => x.type.name === 'code')) return [s];
    const [, l, k, r] = /** @type {RegExpExecArray} */ (/^(\s*)([\s\S]*?)(\s*)$/.exec(s.t));
    const vorig = samen(s.m, uit[i - 1]?.m ?? []), volgend = samen(s.m, uit[i + 1]?.m ?? []);
    return [{ t: l, m: vorig }, { t: k, m: s.m }, { t: r, m: volgend }].filter((x) => x.t);
  });
}

/** @param {Knoop} knoop @param {{ vlucht: boolean, cel?: boolean }} o */
function schrijfInline(knoop, o) {
  let uit = '';
  /** @type {any[]} */ let open = [];
  const sluit = (/** @type {number} */ tot) => { while (open.length > tot) { const m = open.pop(); uit += m.type.name === 'link' ? `](${m.attrs.href})` : TEKEN[m.type.name]; } };
  for (const { t, m } of stukken(knoop)) {
    const code = m.some((x) => x.type.name === 'code'), rest = m.filter((x) => x.type.name !== 'code');
    let gelijk = 0;
    while (gelijk < open.length && rest[gelijk]?.eq(open[gelijk])) gelijk++;
    sluit(gelijk);
    // Een adres dat zelf de linktekst is, blijft een kaal adres.
    if (rest.length === 1 && gelijk === 0 && rest[0].type.name === 'link' && rest[0].attrs.href === t && /^https:/.test(t)) { uit += t; continue; }
    for (const x of rest.slice(gelijk)) { uit += x.type.name === 'link' ? '[' : TEKEN[x.type.name]; open.push(x); }
    let s = t.replace(/[\n\u00a0]/g, ' ');
    if (code) { const heg = s.includes('`') ? '``' : '`'; s = heg + s + heg; }
    else if (o.vlucht) s = s.replace(/[\\`*_[\]~]/g, '\\$&');
    uit += o.cel ? s.replace(/\|/g, '\\|') : s;
  }
  sluit(0);
  uit = uit.trim();
  return o.vlucht && !o.cel ? uit.replace(/^([#>+-])/, '\\$1').replace(/^(\d+)([.)])(?=\s|$)/, '$1\\$2') : uit;
}

/** @param {Knoop} x @param {{ vlucht: boolean, h?: Herkomst }} o @returns {string} */
function schrijfBlok(x, o) {
  const kinderen = () => /** @type {Knoop[]} */ (Array.from({ length: x.childCount }, (_, i) => x.child(i)));
  switch (x.type.name) {
    case 'alinea': return schrijfInline(x, o);
    case 'kop': { const s = schrijfInline(x, o); return s && `${'#'.repeat(x.attrs.niveau)} ${s}`; }
    case 'tekening': return `[[tekening ${x.attrs.nr}]]`;
    case 'ruw': return x.attrs.bron;
    case 'citaat': return kinderen().map((k) => schrijfBlok(k, o)).filter(Boolean).join('\n\n').split('\n').map((r) => (r ? `> ${r}` : '>')).join('\n');
    case 'lijst': case 'nummers': {
      let nr = x.attrs.begin ?? 1;
      /** Aan elkaar zetten met de witregels die er stonden, of anders met `gewoon`. @param {{ k: Knoop, s: string }[]} l @param {(k: Knoop) => string} gewoon */
      const samen = (l, gewoon) => l.map((d, i) => { const v = i ? o.h?.voor.get(d.k) : null; return (i ? (v?.na === l[i - 1].k ? v.wit : gewoon(d.k)) : '') + d.s; }).join('');
      return samen(kinderen().map((p) => {
        const delen = Array.from({ length: p.childCount }, (_, i) => p.child(i)).map((k) => ({ k, s: schrijfBlok(k, o) })).filter((d) => d.s);
        if (!delen.length) return { k: p, s: '' };
        const merk = x.type.name === 'lijst' ? '- ' : `${nr++}. `, vink = p.attrs.vink === null ? '' : p.attrs.vink ? '[x] ' : '[ ] ';
        const tekst = samen(delen, (k) => (/^(lijst|nummers)$/.test(k.type.name) ? '\n' : '\n\n'));
        return { k: p, s: merk + vink + tekst.replace(/\n(?=[^\n])/g, '\n' + ' '.repeat(merk.length)) };
      }).filter((d) => d.s), () => (x.attrs.los ? '\n\n' : '\n'));
    }
    case 'table': {
      const rijen = kinderen().map((r) => Array.from({ length: r.childCount }, (_, i) => r.child(i)));
      const regel = (/** @type {string[]} */ c) => '|' + c.map((s) => (s ? ` ${s} |` : ' |')).join('');
      const lijn = /** @type {Record<string, string>} */ ({ left: ':---', right: '---:', center: ':---:' });
      const [kop, ...rest] = rijen.map((r, i) => o.h?.bron.get(x.child(i)) ?? regel(r.map((c) => schrijfInline(c.child(0), { ...o, cel: true }))));
      const strepen = rijen[0].map((c) => lijn[c.attrs.lijn] ?? '---'), oud = o.h?.streep.get(x.child(0));
      return [kop, oud ?? regel(strepen), ...rest].join('\n');
    }
    default: return x.textContent;
  }
}

/** De betekenis van een blok, zonder verschil in witruimte: om na te gaan of wat we schrijven ook zo gelezen wordt. */
function kern(/** @type {Knoop} */ x) {
  if (x.isTextblock) {
    const s = stukken(x).map(({ t, m }) => [t.replace(/\s+/g, ' '), m.map((y) => y.type.name + (y.attrs.href ?? '')).join()]);
    /** @type {string[][]} */ const uit = [];
    for (const [t, m] of s) { const v = uit.at(-1); if (v && v[1] === m) v[0] += t; else uit.push([t, m]); }
    if (uit.length) { uit[0][0] = uit[0][0].trimStart(); /** @type {any} */ (uit.at(-1))[0] = /** @type {any} */ (uit.at(-1))[0].trimEnd(); }
    return [x.type.name, x.attrs.niveau, uit.filter((y) => y[0])];
  }
  /** @type {any[]} */ const k = [];
  x.forEach((y) => { k.push(kern(y)); });
  // De eerste rij van een tabel is altijd de koprij, wat voor cellen er ook in staan.
  return [x.type.name.replace('table_header', 'table_cell'), k.length ? k : x.attrs, x.attrs.begin, x.attrs.vink];
}

/** Eén blok als Markdown; tekens als * of [ krijgen alleen een \ als de tekst anders verkeerd gelezen wordt. */
export function blokTekst(/** @type {Knoop} */ x, /** @type {Herkomst | undefined} */ h = undefined) {
  const kaal = schrijfBlok(x, { vlucht: false, h });
  if (!kaal || x.type.name === 'ruw') return kaal;
  const goed = (/** @type {string} */ s) => { const d = lees(s).doc; return d.childCount === 1 && JSON.stringify(kern(d.child(0))) === JSON.stringify(kern(x)); };
  if (goed(kaal)) return kaal;
  const vlucht = schrijfBlok(x, { vlucht: true, h });
  return goed(vlucht) || lees(kaal).doc.textContent !== x.textContent ? vlucht : kaal;
}

/** Het hele stuk als Markdown, in dezelfde vorm als voegSecties() in public/bijdragen/tekst.js. */
export function schrijf(/** @type {Knoop} */ doc, /** @type {Herkomst} */ herkomst) {
  let uit = '';
  /** @type {Knoop | null} */ let vorige = null;
  doc.forEach((k) => {
    const s = herkomst.bron.get(k) ?? blokTekst(k, herkomst);
    if (!s) return;
    const v = herkomst.voor.get(k);
    if (vorige) uit += v && v.na === vorige ? v.wit : '\n\n';
    uit += s;
    vorige = k;
  });
  return uit ? `\n${uit}\n` : '';
}
