// @ts-check
// Plekken op de kaart: lezen, vergelijken, samenvoegen, controleren en omzetten naar data/eigen/.
// Zuivere functies zonder DOM: de Worker, de browser, de scripts en de tests gebruiken dezelfde code.
// Een plek is in de databank een tekst met id plekken/<land>/<laag>/<sleutel>; de inhoud is JSON in vaste volgorde.

/**
 * @typedef {{ land: string, laag: string, id: string, status: 'nieuw' | 'open' | 'gesloten', naam: string, soort: string, adres: string,
 *   lat: number | null, lon: number | null, openingsuren: string, telefoon: string, toegang: string, binnen: string, emergency: string, herkomst: string }} Plek
 * @typedef {{ code: string, [k: string]: any }} Bevinding
 */

/** Per laag: de soorten, en de velden die er naast naam, soort, adres en punt bij horen. */
export const LAGEN = /** @type {Record<string, { soorten: string[], velden: string[], zonderNaam?: boolean }>} */ ({
  ziekenhuizen: { soorten: ['ziekenhuis', 'psychiatrisch ziekenhuis'], velden: ['openingsuren', 'telefoon', 'emergency'] },
  medisch: { soorten: ['huisarts of praktijk', 'kliniek', 'gezondheidscentrum'], velden: ['openingsuren', 'telefoon'] },
  apotheken: { soorten: ['apotheek'], velden: ['openingsuren', 'telefoon'] },
  aed: { soorten: ['AED'], velden: ['openingsuren', 'toegang', 'binnen'], zonderNaam: true },
  dierenarts: { soorten: ['dierenarts', 'dierenkliniek'], velden: ['openingsuren', 'telefoon'] },
  politie: { soorten: ['politie'], velden: ['openingsuren', 'telefoon'] },
  brandweer: { soorten: ['brandweer'], velden: ['openingsuren', 'telefoon'] },
  overheid: { soorten: ['gemeentehuis', 'stadhuis', 'districtshuis'], velden: ['openingsuren', 'telefoon'] },
  drinkwater: { soorten: ['drinkwaterpunt', 'waterkraan', 'drinkwater binnen'], velden: ['openingsuren', 'toegang', 'binnen'], zonderNaam: true },
  schuilplekken: { soorten: ['ondergrondse parking', 'metrostation', 'ondergronds station', 'voetgangerstunnel', 'wegtunnel', 'spoortunnel', 'gebouw met ondergrondse verdiepingen', 'historische bunker'], velden: ['openingsuren', 'toegang'], zonderNaam: true },
});

const TEKST = /** @type {const} */ (['naam', 'soort', 'adres', 'openingsuren', 'telefoon', 'toegang', 'binnen', 'emergency']);
const GRENS = /** @type {Record<string, number>} */ ({ naam: 120, soort: 60, adres: 200, openingsuren: 200, telefoon: 30, toegang: 30, binnen: 10, emergency: 30 });
export const KEUZES = { toegang: ['yes', 'customers', 'permit', 'private', 'no'], binnen: ['ja', 'nee'], emergency: ['ja', 'nee'] };
export const BRONSOORTEN = ['website', 'ter plaatse', 'foto', 'telefoon', 'gemeentelijke lijst', 'officiële lijst', 'andere'];

/* ---------- Id's ---------- */

const ID = /^plekken\/([a-z]{2})\/([a-z]+)\/([\w:/.\- ]{1,90})$/;
/** plekken/be/apotheken/node/123 → land, laag en de id van het punt op de kaart. "nieuw" staat voor een plek die nog geen id heeft. */
export function ontleedPlekId(/** @type {string} */ id) {
  const m = ID.exec(id || '');
  return m && Object.hasOwn(LAGEN, m[2]) ? { land: m[1], laag: m[2], sleutel: m[3] } : null;
}
export const plekId = (/** @type {{ land: string, laag: string, id: string }} */ p) => `plekken/${p.land}/${p.laag}/${p.id}`;
export const isPlek = (/** @type {string} */ id) => id.startsWith('plekken/');

/* ---------- Lezen en schrijven ---------- */

/** @returns {Plek} */
export const leesPlek = (/** @type {string} */ inhoud) => JSON.parse(inhoud);
const rond = (/** @type {any} */ n) => (n === null || n === '' || n === undefined || !Number.isFinite(Number(n)) ? null : Math.round(Number(n) * 1e5) / 1e5);

/** Altijd dezelfde velden in dezelfde volgorde, zodat gelijke plekken gelijke tekst (en dus dezelfde hash) hebben. */
export function schrijfPlek(/** @type {any} */ p) {
  return JSON.stringify({
    land: p.land, laag: p.laag, id: p.id, status: p.status, naam: p.naam ?? '', soort: p.soort ?? '', adres: p.adres ?? '', lat: rond(p.lat), lon: rond(p.lon),
    openingsuren: p.openingsuren ?? '', telefoon: p.telefoon ?? '', toegang: p.toegang ?? '', binnen: p.binnen ?? '', emergency: p.emergency ?? '', herkomst: p.herkomst ?? '',
  }, null, 2) + '\n';
}

/** Een punt uit een kaartlaag (GeoJSON). @returns {Plek} */
export function vanPunt(/** @type {string} */ land, /** @type {string} */ laag, /** @type {any} */ f) {
  const p = f.properties, tekst = (/** @type {string} */ k) => String(p[k] ?? '');
  return JSON.parse(schrijfPlek({
    land, laag, id: String(p.id), status: 'open', ...Object.fromEntries(TEKST.map((k) => [k, tekst(k)])), adres: tekst('adres') || tekst('plaats'),
    lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], herkomst: tekst('betrouwbaarheid') || 'osm',
  }));
}
/** Het vertrekpunt van een plek die nog niet op de kaart staat. @returns {Plek} */
export const leegPlek = (/** @type {string} */ land, /** @type {string} */ laag, /** @type {string} */ id) => JSON.parse(schrijfPlek({ land, laag, id, status: 'nieuw' }));

// eslint-disable-next-line no-control-regex
const VERBORGEN = /[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/;
const regel = (/** @type {any} */ s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** De ingestuurde velden bovenop de basis. Land, laag, id en herkomst liggen vast. @returns {Plek} */
export function pasToe(/** @type {Plek} */ basis, /** @type {any} */ v) {
  if (v?.status === 'gesloten') return { ...basis, status: 'gesloten' };
  const uit = /** @type {any} */ ({ ...basis, status: 'open' });
  for (const k of TEKST) if (v && k in v) uit[k] = regel(v[k]);
  if (v && 'lat' in v && 'lon' in v) { uit.lat = rond(v.lat); uit.lon = rond(v.lon); }
  return uit;
}

export const titelVan = (/** @type {Plek} */ p) => [p.naam || p.soort, p.adres].filter(Boolean).join(', ').slice(0, 160) || p.laag;

/* ---------- Openingsuren ---------- */

const DAGEN = /** @type {Record<string, string[]>} */ ({
  nl: ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'], fr: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], de: ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'], en: ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'],
});
const OSM = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const DAG = '(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)';
const UREN = new RegExp(`^(?:24/7|(?:(?:${DAG}(?:-${DAG})?)(?:,${DAG}(?:-${DAG})?)* )?(?:off|\\d\\d:\\d\\d-\\d\\d:\\d\\d(?:,\\d\\d:\\d\\d-\\d\\d:\\d\\d)*)(?:; (?:(?:${DAG}(?:-${DAG})?)(?:,${DAG}(?:-${DAG})?)* )?(?:off|\\d\\d:\\d\\d-\\d\\d:\\d\\d(?:,\\d\\d:\\d\\d-\\d\\d:\\d\\d)*))*)$`);
export const urenInVorm = (/** @type {string} */ s) => !s || UREN.test(s);

/**
 * "ma-vr 9u-12u30, 13u-18u; za 9-12" → "Mo-Fr 09:00-12:30,13:00-18:00; Sa 09:00-12:00", de schrijfwijze van de kaart.
 * Lukt het niet zeker, dan blijft staan wat er stond.
 */
export function schrijfUren(/** @type {string} */ tekst, /** @type {string} */ taal) {
  const ruw = regel(tekst);
  if (!ruw || UREN.test(ruw)) return ruw;
  if (/^(24 ?(u|h|uur|std)?\/7 ?(d|j)?)$/i.test(ruw)) return '24/7';
  const lijst = DAGEN[taal] ?? DAGEN.nl;
  let s = ruw.toLowerCase().replace(/[–—]/g, '-')
    .replace(/(?<!\p{L})(gesloten|fermée?|geschlossen|closed)(?!\p{L})/gu, 'off')
    .replace(/\p{L}+\.?/gu, (w) => {
      const kaal = w.replace('.', '');
      if (['off', 'u', 'h', 'uhr', 'uur'].includes(kaal)) return kaal === 'off' ? 'off' : 'u';
      if (['en', 'et', 'und', 'and'].includes(kaal)) return ',';
      if (['tot', 'à', 'bis', 'to', 'au'].includes(kaal)) return '-';
      const i = lijst.indexOf(kaal.slice(0, 2));
      return i >= 0 ? OSM[i] : w;
    });
  s = s.replace(/\s*-\s*/g, '-').replace(/\s*,\s*/g, ',')
    .replace(/(\d{1,2})(?:\s*[u:.]\s*(\d{2})|\s*u)?(?!\d)/g, (_, u, m) => `${u.padStart(2, '0')}:${m ?? '00'}`)
    .replace(/\s*;\s*/g, '; ').replace(/(\d),([A-Z])/g, '$1; $2').replace(/([a-z]):? +(?=\d|off)/g, '$1 ').replace(/(?<=\d) *u\b/g, '');
  return UREN.test(s) && ![...s.matchAll(/(\d\d):(\d\d)/g)].some((m) => Number(m[1]) > 24 || Number(m[2]) > 59) ? s : ruw;
}

/* ---------- Verschil en samenvoegen ---------- */

const VELDEN = ['status', 'naam', 'soort', 'adres', 'punt', 'openingsuren', 'telefoon', 'toegang', 'binnen', 'emergency'];
export const punt = (/** @type {Plek} */ p) => (p.lat === null || p.lon === null ? '' : `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`);
const waarde = (/** @type {any} */ p, /** @type {string} */ k) => (k === 'punt' ? punt(p) : String(p[k] ?? ''));

/** Alle velden met oud en nieuw. @returns {{ veld: string, oud: string, nieuw: string, anders: boolean }[]} */
export const veldenVan = (/** @type {Plek} */ oud, /** @type {Plek} */ nieuw) =>
  VELDEN.map((veld) => ({ veld, oud: waarde(oud, veld), nieuw: waarde(nieuw, veld) })).map((r) => ({ ...r, anders: r.oud !== r.nieuw }));

/** Afstand in meter. */
export function meters(/** @type {{ lat: number | null, lon: number | null }} */ a, /** @type {{ lat: number | null, lon: number | null }} */ b) {
  if (a.lat === null || a.lon === null || b.lat === null || b.lon === null) return 0;
  const r = Math.PI / 180, dx = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), dy = (b.lat - a.lat) * r;
  return Math.round(Math.hypot(dx, dy) * 6371000);
}

/**
 * Een voorstel op een nieuwere toestand van dezelfde plek zetten, veld per veld. Wijzigden beide hetzelfde
 * veld anders, dan is dat een conflict en houdt `plek` de waarde van het voorstel.
 * @returns {{ plek: Plek, conflicten: { veld: string, basis: string, a: string, b: string }[] }}
 */
export function voegSamen(/** @type {Plek} */ basis, /** @type {Plek} */ voorstel, /** @type {Plek} */ huidig) {
  const plek = /** @type {any} */ ({ ...huidig }), conflicten = [];
  for (const veld of VELDEN) {
    const o = waarde(basis, veld), a = waarde(voorstel, veld), b = waarde(huidig, veld);
    if (a === o || a === b) continue;
    if (b !== o) conflicten.push({ veld, basis: o, a, b });
    if (veld === 'punt') { plek.lat = voorstel.lat; plek.lon = voorstel.lon; } else plek[veld] = /** @type {any} */ (voorstel)[veld];
  }
  return { plek, conflicten };
}

/* ---------- Bron ---------- */

/** De bron staat als één regel bij het voorstel: "website: https://…". */
export const schrijfBron = (/** @type {string} */ soort, /** @type {string} */ tekst) => (regel(tekst) ? `${BRONSOORTEN.includes(soort) ? soort : 'andere'}: ${regel(tekst)}` : '');
export function leesBron(/** @type {string} */ bron) {
  const soort = BRONSOORTEN.find((s) => bron.startsWith(s + ': '));
  return soort ? { soort, tekst: bron.slice(soort.length + 2) } : { soort: 'andere', tekst: bron };
}

/* ---------- Automatische controle ---------- */

/**
 * `fouten` houden het voorstel tegen; `opmerkingen` ziet de nakijker. Houd gelijk met pipeline/eigen.py.
 * @param {{ oud: Plek, nieuw: Plek, bron: string, bbox?: number[], terug?: boolean }} p
 * @returns {{ fouten: Bevinding[], opmerkingen: Bevinding[] }}
 */
export function controleerPlek({ oud, nieuw, bron, bbox, terug = false }) {
  /** @type {Bevinding[]} */ const fouten = [];
  /** @type {Bevinding[]} */ const opmerkingen = [];
  const laag = LAGEN[nieuw.laag], b = leesBron(bron), anders = veldenVan(oud, nieuw).filter((r) => r.anders).map((r) => r.veld);
  const toont = (/** @type {string} */ k) => anders.includes(k);
  if (!anders.length || (oud.status === 'nieuw' && nieuw.status === 'gesloten')) fouten.push({ code: 'geen_wijziging' });
  if (!terug) {
    if (!b.tekst) fouten.push({ code: 'geen_bron' });
    else if (b.soort === 'website' && !/^https?:\/\/[^\s/]+\.[^\s]+$/.test(b.tekst)) fouten.push({ code: 'bron_adres' });
    else if (b.tekst.length < 5) fouten.push({ code: 'geen_bron' });
  }
  const tekst = TEKST.filter(toont).map((k) => nieuw[k]).join('\n') + '\n' + bron;
  if (/[<>]/.test(tekst)) fouten.push({ code: 'html' });
  if (VERBORGEN.test(tekst.replace(/\n/g, ''))) fouten.push({ code: 'verborgen_tekens' });
  if (TEKST.some((k) => toont(k) && nieuw[k].length > GRENS[k])) fouten.push({ code: 'te_lang' });
  if (nieuw.status === 'gesloten') {
    opmerkingen.push({ code: 'plek_gesloten', ernst: 'middel' });
  } else {
    const nieuwePlek = oud.status === 'nieuw';
    if ((nieuwePlek || toont('naam')) && !nieuw.naam && !laag.zonderNaam) fouten.push({ code: 'naam_nodig' });
    if ((nieuwePlek || toont('adres')) && !nieuw.adres && !laag.zonderNaam) fouten.push({ code: 'adres_nodig' });
    if ((nieuwePlek || toont('soort')) && !laag.soorten.includes(nieuw.soort)) fouten.push({ code: 'soort_nodig' });
    if (nieuw.lat === null || nieuw.lon === null) fouten.push({ code: 'punt_nodig' });
    else if (bbox && !(bbox[0] <= nieuw.lon && nieuw.lon <= bbox[2] && bbox[1] <= nieuw.lat && nieuw.lat <= bbox[3])) fouten.push({ code: 'punt_buiten' });
    if (toont('telefoon') && nieuw.telefoon && !/^\+?\d[\d ()./-]{1,28}$/.test(nieuw.telefoon)) fouten.push({ code: 'telefoon_fout' });
    if (nieuwePlek) opmerkingen.push({ code: 'plek_nieuw', ernst: 'middel' });
    const ver = meters(oud, nieuw);
    if (ver > 0) opmerkingen.push({ code: 'punt_verplaatst', ernst: ver > 500 ? 'hoog' : 'middel', nr: ver });
    if (toont('telefoon')) opmerkingen.push({ code: 'telefoon', ernst: 'hoog', weg: [oud.telefoon].filter(Boolean), bij: [nieuw.telefoon].filter(Boolean) });
    if (toont('openingsuren') && !urenInVorm(nieuw.openingsuren)) opmerkingen.push({ code: 'uren_vorm', ernst: 'laag' });
    if (toont('emergency') || nieuw.laag === 'ziekenhuizen') opmerkingen.push({ code: 'spoed_nakijken', ernst: 'hoog' });
  }
  if (oud.herkomst === 'officieel') opmerkingen.push({ code: 'plek_officieel', ernst: 'hoog' });
  if (oud.status === 'gesloten' && nieuw.status === 'open') opmerkingen.push({ code: 'plek_terug', ernst: 'middel' });
  return { fouten, opmerkingen };
}

/* ---------- Naar data/eigen/ ---------- */

const isNieuw = (/** @type {Plek} */ p) => p.id.startsWith('eigen:');

/**
 * Het item voor data/eigen/<land>/<laag>.json (zie pipeline/eigen.py), of null als er niets meer afwijkt van de kaart.
 * @param {Plek} kaart de plek zoals ze op de kaart stond vóór de eerste aanvaarde wijziging
 * @param {Plek} plek de aanvaarde toestand
 * @param {{ sleutel: string, bron: string, datum: string, ingediend_door: string, nagekeken_door: string }} m
 */
export function maakItem(kaart, plek, m) {
  const b = leesBron(m.bron);
  const url = /https?:\/\/[^\s<>"]+/.exec(b.tekst)?.[0];
  const wie = {
    bron: { soort: b.soort, ...(url ? { url } : {}), ...(b.tekst && b.tekst !== url ? { omschrijving: b.tekst } : {}), ...(!b.tekst ? { omschrijving: 'Terug naar een eerdere versie' } : {}) },
    datum: m.datum, ingediend_door: m.ingediend_door, nagekeken_door: m.nagekeken_door,
  };
  const id = isNieuw(plek) ? plek.id.slice(6) : `${plek.land}-${plek.laag}-${m.sleutel}`;
  const doel = plek.id;
  if (plek.status !== 'open') return { actie: 'gesloten', id, doel, naam: plek.naam || undefined, ...wie };
  const vul = (/** @type {string[]} */ l) => Object.fromEntries(l.map((k) => [k, /** @type {any} */ (plek)[k]]).filter(([, w]) => w !== ''));
  if (isNieuw(plek)) {
    const velden = vul(['openingsuren', 'telefoon', 'toegang', 'binnen', 'emergency']);
    return { actie: 'toevoegen', id, ...vul(['naam', 'adres']), lat: plek.lat, lon: plek.lon, soort: plek.soort, ...(Object.keys(velden).length ? { velden } : {}), ...wie };
  }
  const anders = veldenVan(kaart, plek).filter((r) => r.anders && r.veld !== 'status').map((r) => r.veld);
  if (!anders.length) return null;
  const tekst = anders.filter((k) => k !== 'punt');
  return {
    actie: 'corrigeren', id, doel,
    ...(anders.includes('punt') ? { lat: plek.lat, lon: plek.lon } : {}),
    ...(tekst.length ? { velden: Object.fromEntries(tekst.map((k) => [k, /** @type {any} */ (plek)[k]])) } : {}),
    // Wat er stond: verandert een officiële bron dat later zelf, dan gaat die weer voor.
    was: Object.fromEntries(anders.map((k) => [k, waarde(kaart, k)])),
    ...wie,
  };
}

/** Eén item in een bestand van data/eigen/ zetten, vervangen of weghalen; de volgorde blijft. */
export function zetItem(/** @type {any} */ bestand, /** @type {any} */ item, /** @type {string} */ id) {
  const items = [...(bestand?.items ?? [])], i = items.findIndex((x) => x.id === id);
  if (!item) { if (i >= 0) items.splice(i, 1); } else if (i >= 0) items[i] = item; else items.push(item);
  return { ...bestand, items };
}
