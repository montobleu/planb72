// De zoeklaag van /app/vraag/: een eigen index over scenario's, gidsen en eerste hulp, met BM25 per passage.
// Losstaand van de DOM en van het netwerk; de bouwstap (scripts/vraagindex.mjs) maakt de index met `maakIndex`,
// de browser leest hem met `leesIndex` en zoekt met `zoek`. Zie docs/vraag.md.
//
// De index bevat geen tekst, alleen waar een passage staat: pagina, kop en welke blokken. De pagina zelf staat al
// op het toestel, dus de getoonde passage is altijd letterlijk die van de gids en de tekst staat er maar één keer.
import type { Taal } from '../../i18n/talen.ts';
import { SAMENGESTELD, STOP, afstand, splits, stam, vouw, woorden } from './taal.ts';
import { ACUUT, GEVOELIG, SPREEKTAAL, ZWAK } from './woordenlijst.ts';

// ---------- Vorm ----------

/** Stuk van een pagina: `begin` en `aantal` tellen de blokken zoals `blokkenVan` ze oplevert. */
export type Passage = { pagina: number; anker: string; kop: string; begin: number; aantal: number };
/** `pad` zonder /app/, bv. 'gids/water'. `vrij`: een samenvatting door een model mag (zie MODULES_VRIJ). */
export type Pagina = { pad: string; titel: string; vrij: boolean };
export type VraagIndex = {
  taal: Taal;
  paginas: Pagina[];
  passages: Passage[];
  termen: Map<string, { n: number; begin: number }>;
  /** Per term: verschil in passagenummer en gewicht (1-255), als varints. */
  postings: Uint8Array;
};

/** Invoer van de bouwstap: de tekst van een passage, met zijn plaats. */
export type Bron = Passage & { tekst: string };

/**
 * Onderwerpen waarvoor een samenvatting door een model mag. Alles wat hier niet staat, krijgt alleen de letterlijke
 * passages: eerste hulp, gezondheid, nucleair, buiten (eetbare planten) en elke nieuwe rubriek tot iemand ze toevoegt.
 */
export const MODULES_VRIJ = new Set(['schuilen', 'water', 'voedsel', 'warmte', 'energie', 'hygiene', 'evacuatie', 'communicatie', 'dieren', 'voorbereiding', 'kinderen', 'vaardigheden', 'techniek', 'samenleven']);
export const SCENARIOS_VRIJ = new Set(['overstroming', 'storm', 'stroomuitval', 'telecom', 'drinkwater', 'aardbeving', 'hitte', 'kou', 'bosbrand']);

// ---------- Bouwen ----------

// BM25F: hoe zwaar een woord in de titel, de kop of de tekst telt. Afgesteld op tests/vraag/vragen.mjs.
export const VELD = { titel: 2.2, kop: 1.7, tekst: 1 };
export const A = {
  k1: 1.4, b: 0.7,
  /** Deel van een samenstelling (water in drinkwater). */
  deel: 0.5,
  /** Vakwoord uit de lijst met spreektaal, als vervanger van het woord uit de vraag en als extra zoekterm. */
  synoniem: 0.85, extra: 1,
  /** Hoeveel de beste passages van een pagina elkaar steunen, en hoe zwaar de dekking van de vraag telt. */
  pagina: 0.2, dek: 0.6,
  /** Pagina's die alleen in een bijzondere situatie gelden, en de pagina van een acuut woord. */
  bijzonder: 0.7, acuut: 1.5,
  /** Vraagwoorden als "hoe lang" en "gebruiken". */
  zwak: 0.35,
  inleiding: 0.7,
};

export function maakIndex(taal: Taal, paginas: Pagina[], bronnen: Bron[]): Uint8Array {
  // Welke woorden staan er op zichzelf, en hoe vaak: nodig om samenstellingen te splitsen.
  const vaak = new Map<string, number>();
  const tel = (s: string) => { for (const w of woorden(s)) vaak.set(w, (vaak.get(w) ?? 0) + 1); };
  bronnen.forEach((b) => { tel(b.kop); tel(b.tekst); });
  paginas.forEach((p) => tel(p.titel));
  const bekend = (w: string) => !STOP[taal].has(w) && (vaak.get(w) ?? 0) >= (w.length < 4 ? 4 : 2);
  const delen = new Map<string, string[]>();
  const termenVan = (s: string): [string, number][] => {
    const uit: [string, number][] = [];
    for (const w of woorden(s)) {
      if (STOP[taal].has(w)) continue;
      uit.push([stam(w, taal), 1]);
      if (!SAMENGESTELD[taal]) continue;
      if (!delen.has(w)) delen.set(w, (splits(w, bekend) ?? []).map((d) => stam(d, taal)));
      for (const d of delen.get(w)!) uit.push([d, A.deel]);
    }
    return uit;
  };

  const zak = bronnen.map((b) => {
    const tf = new Map<string, number>();
    let lengte = 0;
    for (const [veld, tekst] of [['titel', paginas[b.pagina].titel], ['kop', b.kop], ['tekst', b.tekst]] as const) {
      for (const [t, g] of termenVan(tekst)) {
        tf.set(t, (tf.get(t) ?? 0) + g * VELD[veld]);
        lengte += g;
      }
    }
    return { tf, lengte };
  });
  const gemiddeld = zak.reduce((s, z) => s + z.lengte, 0) / Math.max(1, zak.length);

  const per = new Map<string, [number, number][]>();
  zak.forEach(({ tf, lengte }, i) => {
    const norm = A.k1 * (1 - A.b + (A.b * lengte) / gemiddeld);
    for (const [t, f] of tf) {
      const gewicht = Math.max(1, Math.round((f / (f + norm)) * 255));
      if (!per.has(t)) per.set(t, []);
      per.get(t)!.push([i, gewicht]);
    }
  });

  const termen = [...per.keys()].sort();
  const bytes: number[] = [];
  const varint = (n: number) => { while (n > 127) { bytes.push((n & 127) | 128); n >>>= 7; } bytes.push(n); };
  for (const t of termen) {
    const l = per.get(t)!;
    varint(l.length);
    let vorige = -1;
    for (const [i, g] of l) { varint(i - vorige - 1); bytes.push(g); vorige = i; }
  }
  // Passages per pagina, koppen maar één keer.
  const kop = JSON.stringify({
    v: 1, taal,
    paginas: paginas.map((p, i) => {
      const koppen: [string, string, number[]][] = [];
      for (const b of bronnen) {
        if (b.pagina !== i) continue;
        const laatste = koppen.at(-1);
        if (laatste && laatste[0] === b.anker && laatste[1] === b.kop) laatste[2].push(b.begin, b.aantal);
        else koppen.push([b.anker, b.kop, [b.begin, b.aantal]]);
      }
      return [p.pad, p.titel, p.vrij ? 1 : 0, koppen];
    }),
    termen: termen.join(' '),
  });
  const tekst = new TextEncoder().encode(kop);
  const uit = new Uint8Array(4 + tekst.length + bytes.length);
  new DataView(uit.buffer).setUint32(0, tekst.length, true);
  uit.set(tekst, 4);
  uit.set(bytes, 4 + tekst.length);
  return uit;
}

// ---------- Lezen ----------

export function leesIndex(ruw: Uint8Array): VraagIndex {
  const n = new DataView(ruw.buffer, ruw.byteOffset).getUint32(0, true);
  const kop = JSON.parse(new TextDecoder().decode(ruw.subarray(4, 4 + n)));
  if (kop.v !== 1) throw new Error('Onbekende versie van de vraagindex');
  const postings = ruw.subarray(4 + n);
  const paginas: Pagina[] = [];
  const passages: Passage[] = [];
  for (const [pad, titel, vrij, koppen] of kop.paginas) {
    for (const [anker, k, stukken] of koppen)
      for (let i = 0; i < stukken.length; i += 2) passages.push({ pagina: paginas.length, anker, kop: k, begin: stukken[i], aantal: stukken[i + 1] });
    paginas.push({ pad, titel, vrij: !!vrij });
  }
  const termen: VraagIndex['termen'] = new Map();
  let p = 0;
  const varint = () => { let r = 0, s = 0, b; do { b = postings[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r; };
  for (const t of kop.termen.split(' ')) {
    const aantal = varint();
    termen.set(t, { n: aantal, begin: p });
    for (let i = 0; i < aantal; i++) { varint(); p++; }
  }
  return { taal: kop.taal, paginas, passages, termen, postings };
}

// ---------- Uitdrukkingen herkennen ----------

type Patroon = { stam: string; ruw: string; begin: boolean };
type Regel = { woorden: Patroon[]; doel: string };
const regelsVan = (taal: Taal, links: string, doel: string): Regel[] =>
  links.split(',').map((u) => ({ woorden: vouw(u).trim().split(/[\s-]+/).filter(Boolean).map((w) => ({ begin: w.endsWith('*'), ruw: w.replace('*', ''), stam: stam(w.replace('*', ''), taal) })), doel }));

const spreektaal = new Map<Taal, Regel[]>();
const acuut = new Map<Taal, Regel[]>();
function regels(taal: Taal) {
  if (!spreektaal.has(taal)) {
    spreektaal.set(taal, SPREEKTAAL[taal].split('\n').filter((r) => r.includes('>')).flatMap((r) => {
      const [links, rechts] = r.split('>');
      return regelsVan(taal, links, rechts.trim());
    }));
    acuut.set(taal, ACUUT[taal].flatMap(([links, pad]) => regelsVan(taal, links, pad)));
  }
  return { spreektaal: spreektaal.get(taal)!, acuut: acuut.get(taal)! };
}

/**
 * Eén woord uit een uitdrukking tegen een woord uit de vraag: dezelfde stam, een voorvoegsel (*), het einde van een
 * samenstelling (bloeddrukpillen) of één tikfout vanaf 6 letters.
 */
const past = (p: Patroon, w: Woord, taal: Taal) =>
  p.begin ? w.ruw.startsWith(p.ruw)
    : p.stam === w.stam
      || (SAMENGESTELD[taal] && p.ruw.length >= 5 && w.ruw.length >= p.ruw.length + 3 && w.ruw.endsWith(p.ruw))
      // Een tikfout, maar geen gewoon woord dat er toevallig op lijkt (zonder is geen zender).
      || (p.stam.length >= 6 && !STOP[taal].has(w.ruw) && p.stam[0] === w.stam[0] && afstand(p.stam, w.stam, 1) <= 1);

type Woord = { ruw: string; stam: string };
const ontleed = (vraag: string, taal: Taal): Woord[] => woorden(vraag).map((ruw) => ({ ruw, stam: stam(ruw, taal) }));
const raakt = (r: Regel, ws: Woord[], taal: Taal) => r.woorden.every((p) => ws.some((w) => past(p, w, taal)));

/** De pagina's die bij acute woorden meteen bovenaan komen (hoogstens twee), in volgorde van voorrang. */
export function acutePaginas(vraag: string, taal: Taal): string[] {
  const ws = ontleed(vraag, taal);
  return [...new Set(regels(taal).acuut.filter((r) => raakt(r, ws, taal)).map((r) => r.doel))].slice(0, 2);
}

const gevoelig = new Map<Taal, RegExp>();
/** Gaat deze tekst over een onderwerp waarvoor nooit een samenvatting door een model getoond wordt? */
export function isGevoelig(tekst: string, taal: Taal): boolean {
  if (!gevoelig.has(taal)) {
    // Een uitdrukking van twee woorden is hier gewoon twee woordbeginnen (op LOS na): strenger, nooit losser.
    const w = [...new Set(vouw(GEVOELIG[taal]).trim().split(/\s+/))].filter((x) => x.length > 2 && !LOS.has(x));
    // In een samenstelling (schotwond, Rauchvergiftung) staat het woord niet vooraan; korte woorden wel, anders treft "gif" alles.
    const overal = SAMENGESTELD[taal] ? w.filter((x) => x.length > 4 || x === 'wond' || x === 'gift' || x === 'pilz') : [];
    gevoelig.set(taal, new RegExp(`(^|[^\\p{L}])(${w.join('|')}|co[- ₂]?(melder|alarm|vergift|poison|detect))${overal.length ? `|${overal.join('|')}` : ''}`, 'u'));
  }
  return gevoelig.get(taal)!.test(vouw(tekst));
}
/** Gewone woorden uit de uitdrukkingen in GEVOELIG die op zichzelf niets zeggen. */
const LOS = new Set(['gevaarlijke', 'stof', 'wilde', 'eerste', 'hulp', 'substance', 'dangereuse', 'plante', 'sauvage', 'premiers', 'premier', 'secours', 'erste', 'ersten', 'hilfe', 'wild', 'plant', 'first', 'aid', 'heart', 'co-']);

// ---------- Zoeken ----------

export type Treffer = { passage: Passage; pagina: Pagina; score: number };
export type Uitslag = {
  /** Beste passages eerst, hoogstens twee per pagina. */
  treffers: Treffer[];
  /** Deel van de vraag (0-1, gewogen naar zeldzaamheid) dat de beste passage dekt. */
  dekking: number;
  /** Hoe zwaar de woorden van de vraag in de beste passage staan (titel, kop, herhaald); boven 0,5 is goed. */
  kracht: number;
  /** Sterk genoeg om te tonen als antwoord; anders staat het niet in de gidsen. */
  sterk: boolean;
  /** Onderdelen van de beste treffers voor markering: de gestemde zoektermen. */
  termen: Set<string>;
};

/** Onder deze dekking x kracht zegt de pagina dat het niet in de gidsen staat; de helft volstaat als de spreektaallijst het onderwerp kent. */
const DREMPEL = 0.2;
/** Zoektermen die de vraag zelf niet noemt maar de lijst met spreektaal wel. */
const TIKFOUT = 0.7;

/** De kop met de handelingen op elke pagina Eerste hulp. */
const WAT_DOEN: Record<Taal, string> = { nl: 'Wat doen', fr: 'Que faire', de: 'Was tun', en: 'What to do' };
const BIJZONDER = new Set(['wat-nu/nucleair', 'wat-nu/chemisch', 'gids/nucleair-schuilen-en-straling', 'gids/kernwapen-en-radiologisch', 'gids/na-de-wolk', 'gids/jodium']);

const zwakken = new Map<Taal, Set<string>>();
const zwak = (taal: Taal) => zwakken.get(taal) ?? zwakken.set(taal, new Set(ZWAK[taal].split(' '))).get(taal)!;

/** Eén begrip uit de vraag: de woorden die het in de gidsen kunnen dekken, met hun gewicht. */
type Begrip = { opties: Map<string, number>; gewicht: number };

function kandidaten(ix: VraagIndex, w: Woord): Map<string, number> {
  const uit = new Map<string, number>();
  const zet = (t: string, g: number) => { if (ix.termen.has(t) && g > (uit.get(t) ?? 0)) uit.set(t, g); };
  zet(w.stam, 1);
  if (SAMENGESTELD[ix.taal]) {
    const d = splits(w.ruw, (x) => !STOP[ix.taal].has(x) && (ix.termen.get(stam(x, ix.taal))?.n ?? 0) > 1);
    if (d) { const g = uit.has(w.stam) ? 0.4 : 0.6; d.forEach((x) => zet(stam(x, ix.taal), g)); };
  }
  if (!uit.size && !/^\d/.test(w.ruw) && w.stam.length >= 4) {
    const max = w.stam.length >= 8 ? 2 : 1;
    for (const t of ix.termen.keys()) {
      if (t.length < 4 || Math.abs(t.length - w.stam.length) > max) continue;
      const a = afstand(w.stam, t, max);
      if (a <= max && (t[0] === w.stam[0] || a === 1)) zet(t, a === 1 ? TIKFOUT : TIKFOUT / 3);
    }
    // Hoogstens de vijf beste gissingen.
    if (uit.size > 5) for (const [t] of [...uit].sort((a, b) => b[1] - a[1] || ix.termen.get(b[0])!.n - ix.termen.get(a[0])!.n).slice(5)) uit.delete(t);
  }
  return uit;
}

export function zoek(ix: VraagIndex, vraag: string, aantal = 6): Uitslag {
  const N = ix.passages.length;
  const idf = (n: number) => Math.log(1 + (N - n + 0.5) / (n + 0.5));
  const ws = ontleed(vraag, ix.taal);
  const begrippen: Begrip[] = [];
  const perWoord = new Map<string, Begrip>();
  for (const w of ws) {
    if (STOP[ix.taal].has(w.ruw) || perWoord.has(w.stam) || (w.ruw.length < 2 && !/\d/.test(w.ruw))) continue;
    const opties = kandidaten(ix, w);
    const b = { opties, gewicht: opties.size ? Math.max(...[...opties.keys()].map((t) => idf(ix.termen.get(t)!.n))) : idf(0) };
    // Een los getal ("voor 4 personen") of een vraagwoord ("hoe lang") zegt weinig over het onderwerp.
    if (/^\d/.test(w.ruw)) b.gewicht *= 0.2;
    else if (zwak(ix.taal).has(w.ruw)) b.gewicht *= A.zwak;
    begrippen.push(b);
    perWoord.set(w.stam, b);
  }
  // Spreektaal: de vakwoorden vervangen wat iemand typte, dus ze tellen mee als dekking van diezelfde woorden.
  const extra: string[][] = [];
  for (const r of regels(ix.taal).spreektaal) {
    if (!raakt(r, ws, ix.taal)) continue;
    const doelen = woorden(r.doel).filter((d) => !STOP[ix.taal].has(d)).map((d) => stam(d, ix.taal)).filter((d) => ix.termen.has(d));
    const geraakt = ws.filter((w) => r.woorden.some((p) => past(p, w, ix.taal))).map((w) => perWoord.get(w.stam)).filter((b) => b !== undefined);
    for (const d of doelen) for (const b of geraakt) if (!b.opties.has(d)) b.opties.set(d, A.synoniem * 0.8);
    const nieuw = doelen.filter((d) => !perWoord.has(d) && !extra.some((e) => e.includes(d)));
    if (nieuw.length) extra.push(nieuw);
  }

  const acuut = acutePaginas(vraag, ix.taal);
  const score = new Float64Array(N);
  const gedekt = new Float64Array(N);
  const inhoud = (t: string, fn: (i: number, g: number) => void) => {
    const { n, begin } = ix.termen.get(t)!;
    let p = begin, i = -1;
    for (let k = 0; k < n; k++) {
      let r = 0, s = 0, b;
      do { b = ix.postings[p++]; r |= (b & 127) << s; s += 7; } while (b & 128);
      i += r + 1;
      fn(i, ix.postings[p++] / 255);
    }
  };
  let totaal = 0;
  for (const b of begrippen) {
    totaal += b.gewicht;
    const beste = new Map<number, [number, number]>();
    for (const [t, g] of b.opties) {
      const w = Math.min(idf(ix.termen.get(t)!.n), b.gewicht) * g;
      inhoud(t, (i, tf) => { const v = beste.get(i); if (!v || w * tf > v[0]) beste.set(i, [w * tf, g]); });
    }
    for (const [i, [s, g]] of beste) { score[i] += s; gedekt[i] += b.gewicht * Math.min(1, g > 0.5 ? g + 0.2 : g); }
  }
  // Per regel telt vooral het best passende vakwoord: een lange lijst dieren mag "gebeten" niet overstemmen.
  for (const groep of extra) {
    const som = new Map<number, [hoogste: number, alles: number]>();
    for (const t of groep) {
      const w = idf(ix.termen.get(t)!.n) * A.synoniem * A.extra;
      inhoud(t, (i, tf) => { const v = som.get(i) ?? [0, 0]; som.set(i, [Math.max(v[0], w * tf), v[1] + w * tf]); });
    }
    for (const [i, [hoogste, alles]] of som) score[i] += hoogste + 0.3 * (alles - hoogste);
  }
  if (!totaal) return { treffers: [], dekking: 0, kracht: 0, sterk: false, termen: new Set() };

  // Een passage die meer van de vraag dekt, wint van een die één woord vaak herhaalt. De pagina telt mee als geheel.
  // Advies voor een nucleair of chemisch ongeval geldt niet zomaar elders: zonder zo'n woord in de vraag zakt het.
  const gevraagd = new Set(begrippen.flatMap((b) => [...b.opties.keys()]).concat(extra.flat()));
  const elders = new Set(ix.paginas.flatMap((p, i) => (BIJZONDER.has(p.pad) && !woorden(`${p.titel}`).some((w) => !STOP[ix.taal].has(w) && gevraagd.has(stam(w, ix.taal))) ? [i] : [])));
  for (let i = 0; i < N; i++) {
    if (!score[i]) continue;
    score[i] *= 1 - A.dek + A.dek * Math.min(1, gedekt[i] / totaal);
    const p = ix.passages[i].pagina;
    if (elders.has(p)) score[i] *= A.bijzonder;
    // De inleiding van een gids noemt alles en legt niets uit.
    if (!ix.passages[i].anker && ix.paginas[p].pad.startsWith('gids/')) score[i] *= A.inleiding;
    if (acuut.includes(ix.paginas[p].pad)) score[i] *= A.acuut;
  }
  const som = new Float64Array(ix.paginas.length);
  const rang = [...score.keys()].filter((i) => score[i] > 0).sort((a, b) => score[b] - score[a]);
  const geteld = new Uint8Array(ix.paginas.length);
  for (const i of rang) { const p = ix.passages[i].pagina; if (geteld[p] < 3) { som[p] += score[i]; geteld[p]++; } }
  for (const i of rang) score[i] += A.pagina * som[ix.passages[i].pagina];
  rang.sort((a, b) => score[b] - score[a]);

  // Hoe goed de beste passage past, los van de lengte van de vraag: 1 = elk woord staat er zwaar in (titel, kop).
  const kracht = rang.length ? score[rang[0]] / totaal : 0;
  // Bij een acuut woord staat eerst wat je moet doen op de juiste pagina, ook als de vraag er weinig woorden mee deelt.
  if (acuut.length) {
    const p = ix.paginas.findIndex((x) => x.pad === acuut[0]);
    const soort = acuut[0].split('/')[0];
    // Een gids begint met wat je meteen doet: het eerste deel met een kop.
    const doen = (i: number) => ix.passages[i].pagina === p && (soort === 'wat-nu' ? !ix.passages[i].anker : soort === 'gids' ? !!ix.passages[i].anker : ix.passages[i].kop.startsWith(WAT_DOEN[ix.taal]));
    const alle = ix.passages.map((_, i) => i).filter(doen);
    // Altijd het begin van de handelingen, ook als een later stuk beter scoort: eerst druk zetten, dan pas een knelverband.
    // Bij Wat nu de laatste zonder kop: na de inleiding komen de eerste stappen.
    const i = acuut[0].startsWith('wat-nu/') ? alle.at(-1) : alle[0];
    if (i !== undefined) {
      score[i] = Math.max(score[i], (score[rang[0]] ?? 0) + 0.01);
      rang.splice(0, rang.length, i, ...rang.filter((r) => r !== i));
    }
  }
  const treffers: Treffer[] = [];
  const perP = new Map<number, number>();
  for (const i of rang) {
    const passage = ix.passages[i];
    const al = perP.get(passage.pagina) ?? 0;
    if (al >= 2 || score[i] < score[rang[0]] * 0.45) continue;
    perP.set(passage.pagina, al + 1);
    treffers.push({ passage, pagina: ix.paginas[passage.pagina], score: score[i] });
    if (treffers.length === aantal) break;
  }
  const dekking = rang.length ? Math.max(...rang.slice(0, 3).map((i) => gedekt[i] / totaal)) : 0;
  return { treffers, dekking, kracht, sterk: acuut.length > 0 || dekking * kracht >= (extra.length ? DREMPEL / 2 : DREMPEL), termen: new Set([...begrippen.flatMap((b) => [...b.opties.keys()]), ...extra.flat()]) };
}
