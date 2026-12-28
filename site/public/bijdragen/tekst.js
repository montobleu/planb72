// @ts-check
// Teksten van PlanB72 lezen, samenstellen, vergelijken en automatisch controleren.
// Zuivere functies zonder DOM: de Worker, de browser, de scripts en de tests gebruiken dezelfde code.
import { regelVerschil, bronnenVerschil, doseringenUit, getallenVerschil, urlSleutel } from '../beheer/verschil.js';

/**
 * @typedef {{ titel: string, kort: string, stappen: string[] | null, niet: string[] | null, tekst: string }} Velden
 * @typedef {{ code: string, [k: string]: any }} Bevinding
 */

/* ---------- Bestand lezen en samenstellen ---------- */

const FM = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/;

/** Een waarde uit de frontmatter: "tussen aanhalingstekens", 'zo' of gewoon. */
function leesWaarde(/** @type {string} */ ruw) {
  const s = ruw.trim();
  if (s.startsWith('"')) { try { return JSON.parse(s); } catch { return s.replace(/^"|"$/g, ''); } }
  if (s.startsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
  return s;
}

/** JSON is geldige YAML: aanhalingstekens en backslashes kunnen de frontmatter zo nooit openbreken. */
const schrijfWaarde = (/** @type {string} */ s) => JSON.stringify(s);

const veldRe = (/** @type {string} */ k) => new RegExp(`^${k}:[ \\t]*(.*)$`, 'm');
const lijstRe = (/** @type {string} */ k) => new RegExp(`^${k}:[ \\t]*\\n((?:[ \\t]+- .*(?:\\n|$))+)`, 'm');

function leesLijst(/** @type {string} */ fm, /** @type {string} */ k) {
  const m = lijstRe(k).exec(fm);
  return m ? m[1].trimEnd().split('\n').map((r) => leesWaarde(r.replace(/^[ \t]+- /, ''))) : null;
}

/** Eén los veld uit de frontmatter (module, datum, vertaling...). */
export function leesVeld(/** @type {string} */ bestand, /** @type {string} */ k) {
  const fm = FM.exec(bestand)?.[1] ?? '';
  const m = veldRe(k).exec(fm);
  return m ? leesWaarde(m[1]) : undefined;
}

/** @returns {Velden} */
export function ontleed(/** @type {string} */ bestand) {
  const m = FM.exec(bestand.replace(/\r\n/g, '\n'));
  if (!m) throw new Error('Geen frontmatter');
  return {
    titel: leesWaarde(veldRe('titel').exec(m[1])?.[1] ?? ''),
    kort: leesWaarde(veldRe('kort').exec(m[1])?.[1] ?? ''),
    stappen: leesLijst(m[1], 'stappen'),
    niet: leesLijst(m[1], 'niet'),
    tekst: m[2],
  };
}

/** Eén veld in de frontmatter vervangen; de rest blijft letterlijk staan. */
export function zetVeld(/** @type {string} */ bestand, /** @type {string} */ k, /** @type {string} */ waarde) {
  const m = FM.exec(bestand);
  if (!m || !veldRe(k).test(m[1])) return bestand;
  return `---\n${m[1].replace(veldRe(k), () => `${k}: ${schrijfWaarde(waarde)}`)}\n---\n${m[2]}`;
}

/**
 * Zet nieuwe velden in een bestaand bestand. Alleen wat verandert, wordt herschreven; alle andere
 * frontmatter (status, bronnen, datum...) komt van de basis en kan een voorstel dus nooit wijzigen.
 */
export function samenstel(/** @type {string} */ basis, /** @type {Velden} */ nieuw) {
  const bestand = basis.replace(/\r\n/g, '\n');
  const oud = ontleed(bestand);
  let fm = /** @type {RegExpExecArray} */ (FM.exec(bestand))[1];
  for (const k of /** @type {const} */ (['titel', 'kort'])) {
    if (nieuw[k] !== oud[k]) fm = fm.replace(veldRe(k), () => `${k}: ${schrijfWaarde(nieuw[k])}`);
  }
  for (const k of /** @type {const} */ (['stappen', 'niet'])) {
    const o = oud[k], n = nieuw[k];
    if (!o || !n?.length || JSON.stringify(o) === JSON.stringify(n)) continue;
    const blok = `${k}:\n${n.map((s) => `  - ${schrijfWaarde(s)}`).join('\n')}\n`;
    fm = (fm + '\n').replace(lijstRe(k), () => blok).replace(/\n$/, '');
  }
  return `---\n${fm}\n---\n${nieuw.tekst}`;
}

/* ---------- Tekeningen ----------
   In de teksten staan eigen tekeningen als <svg>. Een voorstel mag geen HTML bevatten, dus de
   bewerker toont elke tekening als [[tekening 1]]. De Worker zet ze terug uit de basisversie. */

const SVG = /<svg\b[\s\S]*?<\/svg>/g;
const PLAATS = /\[\[tekening (\d+)\]\]/g;

/**
 * Met `basis` (de tekeningen van de basisversie) krijgt elke tekening haar nummer uit die versie. Zo blijft
 * het nummer juist als een voorstel een tekening weghaalt of verplaatst.
 * @param {string} tekst @param {{ svg: string, label: string }[]} [basis]
 */
export function verbergTekeningen(tekst, basis = []) {
  const tekeningen = [...basis];
  const over = basis.map(() => true);
  const uit = tekst.replace(SVG, (svg) => {
    const i = basis.findIndex((x, n) => over[n] && x.svg === svg);
    if (i >= 0) { over[i] = false; return `[[tekening ${i + 1}]]`; }
    tekeningen.push({ svg, label: /aria-label="([^"]*)"/.exec(svg)?.[1] ?? '' });
    return `[[tekening ${tekeningen.length}]]`;
  });
  return { tekst: uit, tekeningen };
}

/** @param {{ svg: string }[]} tekeningen @returns {{ tekst: string, onbekend: string[], weg: number[] }} */
export function toonTekeningen(/** @type {string} */ tekst, tekeningen) {
  const gebruikt = new Set();
  /** @type {string[]} */ const onbekend = [];
  const uit = tekst.replace(PLAATS, (alles, nr) => {
    const t = tekeningen[Number(nr) - 1];
    if (!t || gebruikt.has(nr)) { onbekend.push(alles); return alles; }
    gebruikt.add(nr);
    return t.svg;
  });
  return { tekst: uit, onbekend, weg: tekeningen.map((_, i) => i + 1).filter((n) => !gebruikt.has(String(n))) };
}

/* ---------- Secties voor de bewerker ---------- */

/** Splits op "## "-koppen. Aan elkaar gezet geeft dat weer precies dezelfde tekst. */
export function secties(/** @type {string} */ tekst) {
  return tekst.split(/^(?=## )/m).map((s) => ({ kop: /^## (.*)/.exec(s)?.[1].trim() ?? '', tekst: s }));
}

export function voegSecties(/** @type {string[]} */ delen) {
  const vol = delen.map((d) => d.replace(/\r\n/g, '\n').trim()).filter(Boolean);
  return vol.length ? '\n' + vol.join('\n\n') + '\n' : '';
}

/** Witruimte gelijk trekken, zodat alleen echte wijzigingen als verschil tellen. */
export function netjes(/** @type {string} */ tekst) {
  return voegSecties(secties(tekst.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n')).map((s) => s.tekst));
}

/* ---------- Leesbare vorm en verschil ---------- */

/** Het bestand als doorlopende tekst om te vergelijken: titel, samenvatting, lijsten, tekst en bronnen. */
export function leestekst(/** @type {string} */ bestand) {
  const v = ontleed(bestand);
  const fm = FM.exec(bestand.replace(/\r\n/g, '\n'))?.[1] ?? '';
  const bronnen = [...fm.matchAll(/^\s+- naam:\s*(.*)\n\s+url:\s*(.*)$/gm)].map((m) => `${leesWaarde(m[1])}: ${leesWaarde(m[2])}`);
  const lijst = (/** @type {string[] | null} */ l, /** @type {string} */ teken) => (l ? l.map((s, i) => `${teken === '1' ? `${i + 1}.` : teken} ${s}`) : []);
  return {
    titel: v.titel,
    kort: v.kort,
    stappen: lijst(v.stappen, '1').join('\n'),
    niet: lijst(v.niet, '-').join('\n'),
    tekst: v.tekst.replace(SVG, (svg) => `[[${/aria-label="([^"]*)"/.exec(svg)?.[1] ?? 'svg'}]]`).trim(),
    bronnen: bronnen.join('\n'),
  };
}

/**
 * Verschil binnen één regel als één doorlopende reeks: gelijk, weg, bij.
 * Een spatie tussen twee gewijzigde woorden hoort bij de wijziging, anders verspringt de markering per woord.
 * @returns {{ soort: 'gelijk' | 'weg' | 'bij', tekst: string }[]}
 */
export function samenVerschil(/** @type {string} */ oud, /** @type {string} */ nieuw) {
  const splits = (/** @type {string} */ s) => s.match(/\s+|[\p{L}\p{N}]+(?:['’.,:][\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu) ?? [];
  const a = splits(oud), b = splits(nieuw);
  if (a.length * b.length > 1_000_000) return [{ soort: 'weg', tekst: oud }, { soort: 'bij', tekst: nieuw }];
  const ops = regelVerschil(a.join('\n'), b.join('\n'));
  /** @type {{ soort: 'gelijk' | 'weg' | 'bij', tekst: string }[]} */ const uit = [];
  const voeg = (/** @type {'gelijk' | 'weg' | 'bij'} */ soort, /** @type {string} */ tekst) => {
    if (!tekst) return;
    const v = uit.at(-1);
    if (v?.soort === soort) v.tekst += tekst; else uit.push({ soort, tekst });
  };
  let weg = '', bij = '';
  const leeg = () => { voeg('weg', weg); voeg('bij', bij); weg = bij = ''; };
  ops.forEach((op, i) => {
    if (op.soort === 'weg') weg += op.oud;
    else if (op.soort === 'bij') bij += op.nieuw;
    else {
      const t = op.nieuw ?? '';
      const volgende = ops[i + 1];
      if (weg && bij && /^\s+$/.test(t) && volgende && volgende.soort !== 'gelijk') { weg += t; bij += t; } else { leeg(); voeg('gelijk', t); }
    }
  });
  leeg();
  return uit;
}

/** Hoe sterk twee regels op elkaar lijken (0 tot 1), op woorden. */
function lijktOp(/** @type {string} */ a, /** @type {string} */ b) {
  const w = (/** @type {string} */ s) => new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
  const x = w(a), y = w(b);
  if (!x.size || !y.size) return 0;
  let n = 0;
  for (const s of x) if (y.has(s)) n++;
  return (2 * n) / (x.size + y.size);
}

/**
 * Verschil per alinea. Een gewijzigde alinea staat als één rij met oud en nieuw; lijken ze te weinig
 * op elkaar, dan als aparte rijen "weg" en "bij". Lege regels laten we weg.
 * @returns {{ soort: 'gelijk' | 'anders' | 'weg' | 'bij', oud?: string, nieuw?: string }[]}
 */
export function alineaVerschil(/** @type {string} */ oud, /** @type {string} */ nieuw) {
  const zonderLeeg = (/** @type {string} */ s) => s.split('\n').filter((r) => r.trim()).join('\n');
  const ops = regelVerschil(zonderLeeg(oud), zonderLeeg(nieuw));
  /** @type {{ soort: 'gelijk' | 'anders' | 'weg' | 'bij', oud?: string, nieuw?: string }[]} */ const uit = [];
  let k = 0;
  while (k < ops.length) {
    if (ops[k].soort === 'gelijk') { uit.push({ soort: 'gelijk', oud: ops[k].oud, nieuw: ops[k].nieuw }); k++; continue; }
    /** @type {string[]} */ const weg = [];
    /** @type {string[]} */ const bij = [];
    while (k < ops.length && ops[k].soort !== 'gelijk') { if (ops[k].soort === 'weg') weg.push(ops[k].oud ?? ''); else bij.push(ops[k].nieuw ?? ''); k++; }
    // Elke oude regel bij de eerstvolgende nieuwe regel die erop lijkt; de volgorde blijft kloppen.
    let j = 0;
    for (const w of weg) {
      const p = bij.findIndex((b, x) => x >= j && lijktOp(w, b) >= 0.4);
      if (p < 0) { uit.push({ soort: 'weg', oud: w }); continue; }
      for (; j < p; j++) uit.push({ soort: 'bij', nieuw: bij[j] });
      uit.push({ soort: 'anders', oud: w, nieuw: bij[p] });
      j = p + 1;
    }
    for (; j < bij.length; j++) uit.push({ soort: 'bij', nieuw: bij[j] });
  }
  return uit;
}

/* ---------- Drieweg-samenvoeging ---------- */

/** @returns {{ van: number, tot: number, regels: string[] }[]} */
function stukken(/** @type {string} */ basis, /** @type {string} */ x) {
  /** @type {{ van: number, tot: number, regels: string[] }[]} */ const uit = [];
  let i = 0;
  /** @type {{ van: number, tot: number, regels: string[] } | null} */ let open = null;
  for (const op of regelVerschil(basis, x)) {
    if (op.soort === 'gelijk') { if (open) uit.push(open); open = null; i++; continue; }
    open ??= { van: i, tot: i, regels: [] };
    if (op.soort === 'weg') open.tot = ++i; else open.regels.push(op.nieuw ?? '');
  }
  if (open) uit.push(open);
  return uit;
}

/**
 * Voeg de wijzigingen van `a` en van `b` (allebei tegenover `basis`) samen, per regel. Raken twee
 * wijzigingen dezelfde of aangrenzende regels, dan is dat een conflict, behalve als ze gelijk zijn.
 * Bij een conflict staat in `tekst` de versie van `a`; de aanroeper toont de lijst en laat een mens kiezen.
 * @returns {{ tekst: string, conflicten: { basis: string, a: string, b: string }[] }}
 */
export function drieweg(/** @type {string} */ basis, /** @type {string} */ a, /** @type {string} */ b) {
  if (a === b || b === basis) return { tekst: a, conflicten: [] };
  if (a === basis) return { tekst: b, conflicten: [] };
  const regels = basis.split('\n');
  const A = stukken(basis, a), B = stukken(basis, b);
  /** @type {string[]} */ const uit = [];
  /** @type {{ basis: string, a: string, b: string }[]} */ const conflicten = [];
  let i = 0, x = 0, y = 0;
  while (x < A.length || y < B.length) {
    const p = A[x], q = B[y];
    const raakt = p && q && p.van <= q.tot && q.van <= p.tot;
    const s = !q || (p && p.van <= q.van) ? p : q;
    if (raakt) {
      // Neem alle stukken die elkaar raken samen en bouw voor beide kanten de volledige regels op.
      let van = Math.min(p.van, q.van), tot = Math.max(p.tot, q.tot);
      const x0 = x++, y0 = y++;
      for (let groeit = true; groeit;) {
        groeit = false;
        while (x < A.length && A[x].van <= tot) { tot = Math.max(tot, A[x++].tot); groeit = true; }
        while (y < B.length && B[y].van <= tot) { tot = Math.max(tot, B[y++].tot); groeit = true; }
      }
      const kant = (/** @type {{ van: number, tot: number, regels: string[] }[]} */ stuk) => {
        /** @type {string[]} */ const r = [];
        let k = van;
        for (const t of stuk) { r.push(...regels.slice(k, t.van), ...t.regels); k = t.tot; }
        return [...r, ...regels.slice(k, tot)].join('\n');
      };
      const ka = kant(A.slice(x0, x)), kb = kant(B.slice(y0, y));
      if (ka !== kb) conflicten.push({ basis: regels.slice(van, tot).join('\n'), a: ka, b: kb });
      uit.push(...regels.slice(i, van));
      if (ka || van < tot) uit.push(...ka.split('\n'));
      i = tot;
      continue;
    }
    uit.push(...regels.slice(i, s.van), ...s.regels);
    i = s.tot;
    if (s === p) x++; else y++;
  }
  uit.push(...regels.slice(i));
  return { tekst: uit.join('\n'), conflicten };
}

/**
 * Zet een voorstel op een nieuwere tekst. Per veld, zodat de datum en de andere frontmatter van de
 * nieuwste tekst altijd blijven staan.
 * @returns {{ bestand: string, conflicten: { basis: string, a: string, b: string }[] }}
 */
export function zetOver(/** @type {string} */ basis, /** @type {string} */ voorstel, /** @type {string} */ huidig) {
  const o = ontleed(basis), a = ontleed(voorstel), b = ontleed(huidig);
  /** @type {{ basis: string, a: string, b: string }[]} */ const conflicten = [];
  const veld = (/** @type {string} */ x, /** @type {string} */ y, /** @type {string} */ z) => {
    const r = drieweg(x, y, z);
    conflicten.push(...r.conflicten);
    return r.tekst;
  };
  const lijst = (/** @type {string[] | null} */ x, /** @type {string[] | null} */ y, /** @type {string[] | null} */ z) =>
    (x && y && z ? veld(x.join('\n'), y.join('\n'), z.join('\n')).split('\n') : z);
  const nieuw = {
    titel: veld(o.titel, a.titel, b.titel), kort: veld(o.kort, a.kort, b.kort),
    stappen: lijst(o.stappen, a.stappen, b.stappen), niet: lijst(o.niet, a.niet, b.niet), tekst: veld(o.tekst, a.tekst, b.tekst),
  };
  return { bestand: samenstel(huidig, nieuw), conflicten };
}

/**
 * Frontmatter bijwerken na een aanvaarde wijziging: datum van vandaag, en een gewijzigde tekst is niet
 * langer "nagekeken" of "officieel" tot iemand dat opnieuw bevestigt (docs/nazicht.md).
 */
export function naWijziging(/** @type {string} */ bestand, /** @type {{ datum: string, origineelDatum?: string }} */ { datum, origineelDatum }) {
  let uit = zetVeld(bestand, 'datum', datum);
  if (origineelDatum) uit = zetVeld(uit, 'origineel_datum', origineelDatum);
  if (leesVeld(uit, 'status') !== 'concept') uit = zonderVeld(zetVeld(uit, 'status', 'concept'), 'nagekeken_door');
  // Een nagekeken vertaling die wijzigt, is niet meer door die persoon nagekeken.
  if (leesVeld(uit, 'vertaling') === 'nagekeken') uit = zonderVeld(zetVeld(uit, 'vertaling', 'na te lezen'), 'vertaling_nagekeken_door');
  return uit;
}

/** Een los veld uit de frontmatter weghalen. */
export function zonderVeld(/** @type {string} */ bestand, /** @type {string} */ k) {
  const m = FM.exec(bestand);
  return m ? `---\n${(m[1] + '\n').replace(new RegExp(`^${k}:.*\\n`, 'm'), '').replace(/\n$/, '')}\n---\n${m[2]}` : bestand;
}

/* ---------- Automatische controle ---------- */

/** Begin van een HTML-element, commentaar of <https://...>. "< 5 km" mag wel. */
const HTML = /<[a-zA-Z/!?]/;
/** Alleen deze bestemmingen, letterlijk: zo helpt verhullen met &#106; of \j niet. */
const LINK_OK = /^(https:\/\/[^\s<>"`]+|\/(?:fr\/|de\/|en\/)?app\/[\w\-/#?=&.]*|#[\w\-À-ɏ]+|tel:\+?[\d]+)$/;

export function onveiligeLinks(/** @type {string} */ tekst) {
  const uit = [];
  // Links en beelden: [tekst](doel). Een titel achter het doel gebruiken we niet, dus die weigeren we ook.
  for (const m of tekst.matchAll(/\]\(\s*([^)]*)\)?/g)) if (!LINK_OK.test(m[1])) uit.push(m[1].slice(0, 120));
  // Beelden van elders en verwijzingen onderaan ([1]: doel) komen in de teksten niet voor.
  for (const m of tekst.matchAll(/!\[[^\]]*\]/g)) uit.push(m[0].slice(0, 120));
  for (const m of tekst.matchAll(/^[ >\t*+-]*\[[^\]]+\]:.*$/gm)) uit.push(m[0].slice(0, 120));
  // Een los adres wordt vanzelf een link (GFM): alleen https.
  for (const m of tekst.matchAll(/(?<![\w/(.])(?:http:\/\/|www\.)[^\s)]*/gi)) uit.push(m[0].slice(0, 120));
  return uit;
}

const KORTE_NUMMERS = '100|101|103|105|107|108|110|112|114|115|116|117|118|119|1207|1712|1722|1733|1771|1813';
const TELEFOON = new RegExp(`(?<![\\d.,])(?:\\+\\d{2}[ ./]?\\d(?:[ ./]?\\d){6,11}|0\\d{1,3}(?:[ ./-]?\\d{2,3}){2,4}|116[ ]?\\d{3}|(?:${KORTE_NUMMERS})(?![ ]?(?:km|m|cm|l|g|kg|%|°|liter|dagen|uur|minuten)\\b))(?![\\d])`, 'g');

export function telefoonnummersUit(/** @type {string} */ tekst) {
  const schoon = tekst.replace(/\]\([^)]*\)/g, ']').replace(/https?:\/\/\S+/g, ' ');
  return [...new Set([...schoon.matchAll(TELEFOON)].map((m) => m[0].replace(/[ ./-]/g, '')))];
}

const domein = (/** @type {string} */ url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const telVan = (/** @type {string} */ t, /** @type {RegExp} */ re) => (t.match(re) ?? []).length;

export const GRENZEN = { titel: 160, kort: 600, stap: 400, stappen: [3, 8], tekst: 90_000, motivatie: 2000, bron: 500 };

/**
 * Controle zonder AI, vóór het nazicht. `fouten` houden het voorstel tegen; `opmerkingen` ziet de nakijker.
 * Volgt pipeline/controleer_inhoud.py en docs/schrijfwijzer.md.
 * @param {{ oud: string, nieuw: string, taal: string, soort: string, bron: string, domeinen?: Set<string> }} p
 * @returns {{ fouten: Bevinding[], opmerkingen: Bevinding[] }}
 */
export function controleer({ oud, nieuw, taal, soort, bron, domeinen }) {
  /** @type {Bevinding[]} */ const fouten = [];
  /** @type {Bevinding[]} */ const opmerkingen = [];
  const o = ontleed(oud), n = ontleed(nieuw);
  const lopend = [n.titel, n.kort, ...(n.stappen ?? []), ...(n.niet ?? []), n.tekst.replace(SVG, '')].join('\n');
  const lopendOud = [o.titel, o.kort, ...(o.stappen ?? []), ...(o.niet ?? []), o.tekst.replace(SVG, '')].join('\n');

  if (oud === nieuw) fouten.push({ code: 'geen_wijziging' });
  if (!n.titel.trim() || !n.kort.trim() || !n.tekst.trim()) fouten.push({ code: 'leeg' });
  if (/[\n\r]/.test(n.titel + n.kort + (n.stappen ?? []).join('') + (n.niet ?? []).join(''))) fouten.push({ code: 'regeleinde' });
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/.test(lopend)) fouten.push({ code: 'verborgen_tekens' });
  if (n.titel.length > GRENZEN.titel || n.kort.length > GRENZEN.kort || [...(n.stappen ?? []), ...(n.niet ?? [])].some((s) => s.length > GRENZEN.stap) || nieuw.length > GRENZEN.tekst) fouten.push({ code: 'te_lang' });
  if (n.stappen && (n.stappen.length < GRENZEN.stappen[0] || n.stappen.length > GRENZEN.stappen[1])) fouten.push({ code: 'stappen_aantal' });

  // HTML mag alleen als het een tekening uit de vorige versie is.
  const bekend = new Set(o.tekst.match(SVG) ?? []);
  if (HTML.test(lopend) || (n.tekst.match(SVG) ?? []).some((s) => !bekend.has(s))) fouten.push({ code: 'html' });
  const links = onveiligeLinks(lopend);
  if (links.length) fouten.push({ code: 'link', wat: links.slice(0, 5) });
  const dosisOud = new Set(doseringenUit(lopendOud).map((d) => d.tekst));
  const dosis = doseringenUit(lopend).map((d) => d.tekst).filter((d) => !dosisOud.has(d));
  if (dosis.length) fouten.push({ code: 'dosering', wat: [...new Set(dosis)] });
  if (soort === 'inhoud' && !bron.trim()) fouten.push({ code: 'geen_bron' });

  const tel = [new Set(telefoonnummersUit(lopendOud)), new Set(telefoonnummersUit(lopend))];
  const telWeg = [...tel[0]].filter((x) => !tel[1].has(x)), telBij = [...tel[1]].filter((x) => !tel[0].has(x));
  if (telWeg.length || telBij.length) opmerkingen.push({ code: 'telefoon', ernst: 'hoog', weg: telWeg, bij: telBij });
  const get = getallenVerschil(lopendOud, lopend);
  if (get.weg.length || get.bij.length) opmerkingen.push({ code: 'getallen', ernst: soort === 'taal' ? 'hoog' : 'middel', weg: get.weg.slice(0, 40), bij: get.bij.slice(0, 40) });
  const br = bronnenVerschil(o.tekst, n.tekst);
  if (br.bij.length) opmerkingen.push({ code: 'bronnen_bij', ernst: 'laag', wat: br.bij.map((b) => b.url) });
  if (br.weg.length) opmerkingen.push({ code: 'bronnen_weg', ernst: 'middel', wat: br.weg.map((b) => b.url) });
  if (domeinen) {
    const vreemd = [...new Set([...br.bij.map((b) => b.url), ...(bron.match(/https?:\/\/[^\s)]+/g) ?? [])].map(domein).filter((d) => d && !domeinen.has(d)))];
    if (vreemd.length) opmerkingen.push({ code: 'niet_in_register', ernst: 'middel', wat: vreemd });
  }
  const zonderBron = (/** @type {string} */ t) => new Set(secties(t).filter((s) => s.kop && !/^\s*(Bron(nen)?|Sources?|Quellen?)\s*:/m.test(s.tekst)).map((s) => s.kop));
  const zbOud = zonderBron(o.tekst);
  const zb = [...zonderBron(n.tekst)].filter((k) => !zbOud.has(k));
  if (zb.length) opmerkingen.push({ code: 'sectie_zonder_bron', ernst: 'middel', wat: zb });
  const lengte = (lopend.length - lopendOud.length) / Math.max(1, lopendOud.length);
  if (Math.abs(lengte) > 0.3) opmerkingen.push({ code: 'lengte', ernst: 'middel', procent: Math.round(lengte * 100) });
  const tekWeg = [...bekend].filter((s) => !n.tekst.includes(s)).length;
  if (tekWeg) opmerkingen.push({ code: 'tekening_weg', ernst: 'middel', aantal: tekWeg });
  // Stijl: alleen melden als het er meer zijn dan voordien.
  for (const [code, re] of /** @type {[string, RegExp][]} */ ([
    ['emoji', /\p{Extended_Pictographic}/gu], ['uitroepteken', /!(?!\[)/g], ['gedachtestreep', / [–—] /g],
  ])) if (telVan(lopend, re) > telVan(lopendOud, re)) opmerkingen.push({ code, ernst: 'laag' });
  if (taal === 'nl') opmerkingen.push({ code: 'vertalingen', ernst: 'laag' });
  return { fouten, opmerkingen };
}

/** Kenmerken van een aanvaarde wijziging, voor de onderscheidingen. */
export function kenmerken(/** @type {string} */ oud, /** @type {string} */ nieuw) {
  return { bron: bronnenVerschil(ontleed(oud).tekst, ontleed(nieuw).tekst).bij.length > 0 };
}
export { urlSleutel };
