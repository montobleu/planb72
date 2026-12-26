// Stand van zon, maan, planeten en sterren, zonder netwerk en zonder bibliotheek.
// Zon en maan: Jean Meeus, Astronomical Algorithms (2de druk), hoofdstukken 12, 13, 22, 25, 47 en 48.
// Planeten: E.M. Standish (JPL), Keplerian elements for approximate positions of the major planets, 1800-2050.
// Nauwkeurigheid: zon 0,01 graad, maan 0,01 graad, planeten beter dan 0,2 graad. Zie tests/astronomie.test.ts.
import { dagGrenzen } from './tijd.ts';

const RAD = Math.PI / 180;
const sin = (g: number) => Math.sin(g * RAD);
const cos = (g: number) => Math.cos(g * RAD);
const tan = (g: number) => Math.tan(g * RAD);
const atan2 = (y: number, x: number) => Math.atan2(y, x) / RAD;
const asin = (x: number) => Math.asin(Math.max(-1, Math.min(1, x))) / RAD;
/** Hoek in [0, 360). */
export const rond = (g: number) => ((g % 360) + 360) % 360;
/** Hoek in [-180, 180). */
export const verschil = (g: number) => rond(g + 180) - 180;

export const JD = (ms: number) => ms / 86400000 + 2440587.5;
/** Juliaanse eeuwen sinds J2000 in dynamische tijd (delta T, in deze jaren ongeveer 69 seconden). */
const eeuw = (ms: number) => (JD(ms + 69000) - 2451545) / 36525;

type Stand = { ra: number; dec: number };
export type Horizon = { azimut: number; hoogte: number };

const helling0 = (T: number) => 23.4392911 - 0.0130041667 * T;
const omega = (T: number) => 125.04452 - 1934.136261 * T;
/** Nutatie in lengte en in helling van de ecliptica, in graden. */
function nutatie(T: number) {
  const o = omega(T), L = 280.4665 + 36000.7698 * T, M = 218.3165 + 481267.8813 * T;
  return {
    psi: (-17.2 * sin(o) - 1.32 * sin(2 * L) - 0.23 * sin(2 * M) + 0.21 * sin(2 * o)) / 3600,
    eps: (9.2 * cos(o) + 0.57 * cos(2 * L) + 0.1 * cos(2 * M) - 0.09 * cos(2 * o)) / 3600,
  };
}

function naarEquator(lengte: number, breedte: number, eps: number): Stand {
  return {
    ra: rond(atan2(sin(lengte) * cos(eps) - tan(breedte) * sin(eps), cos(lengte))),
    dec: asin(sin(breedte) * cos(eps) + cos(breedte) * sin(eps) * sin(lengte)),
  };
}

// ---------- Zon (Meeus 25) ----------

export function zon(ms: number): Stand & { lengte: number; afstand: number } {
  const T = eeuw(ms);
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const e = 0.016708634 - 0.000042037 * T;
  const C = (1.914602 - 0.004817 * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  const n = nutatie(T);
  const lengte = rond(L0 + C - 0.00569 + n.psi);
  const afstand = (1.000001018 * (1 - e * e)) / (1 + e * cos(M + C));
  return { ...naarEquator(lengte, 0, helling0(T) + n.eps), lengte, afstand };
}

// ---------- Maan (Meeus 47): D, M, M', F, coëfficiënt lengte, coëfficiënt afstand ----------

const MAAN_L = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968], [0, 0, 2, 0, 213618, -569925],
  [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149], [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138],
  [2, 0, 1, 0, 53322, -170733], [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0], [0, 0, 1, -2, 10980, 79661],
  [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210], [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208],
  [2, 1, 0, 0, -6766, 30824], [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403], [0, 1, -2, 0, -2689, -7003],
  [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056], [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884],
  [0, 1, 2, 0, -2120, 5751], [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0], [3, 0, -1, 0, -892, 3258],
];
const MAAN_B = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271],
  [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211], [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870],
  [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794], [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
  [0, 1, 1, -1, -1410], [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107], [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833],
];

export function maan(ms: number): Stand & { lengte: number; breedte: number; afstandKm: number; parallax: number } {
  const T = eeuw(ms);
  const Lm = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T;
  const Mm = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T;
  const F = 93.272095 + 483202.0175233 * T - 0.0036539 * T * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const gewicht = (m: number) => (m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E);
  let l = 0, r = 0, b = 0;
  for (const [d, m, mm, f, cl, cr] of MAAN_L) {
    const arg = d * D + m * M + mm * Mm + f * F;
    l += cl * gewicht(m) * sin(arg);
    r += cr * gewicht(m) * cos(arg);
  }
  for (const [d, m, mm, f, cb] of MAAN_B) b += cb * gewicht(m) * sin(d * D + m * M + mm * Mm + f * F);
  const A1 = 119.75 + 131.849 * T, A2 = 53.09 + 479264.29 * T, A3 = 313.45 + 481266.484 * T;
  l += 3958 * sin(A1) + 1962 * sin(Lm - F) + 318 * sin(A2);
  b += -2235 * sin(Lm) + 382 * sin(A3) + 175 * sin(A1 - F) + 175 * sin(A1 + F) + 127 * sin(Lm - Mm) - 115 * sin(Lm + Mm);
  const n = nutatie(T);
  const lengte = rond(Lm + l / 1e6 + n.psi), breedte = b / 1e6, afstandKm = 385000.56 + r / 1000;
  return { ...naarEquator(lengte, breedte, helling0(T) + n.eps), lengte, breedte, afstandKm, parallax: asin(6378.14 / afstandKm) };
}

/** Fasehoek van de maan: 0 nieuwe maan, 90 eerste kwartier, 180 volle maan, 270 laatste kwartier. */
export const maanfase = (ms: number) => rond(maan(ms).lengte - zon(ms).lengte);

/** Verlicht deel van de maanschijf, 0 tot 1 (Meeus 48). */
export function maanVerlicht(ms: number): number {
  const m = maan(ms), z = zon(ms);
  const psi = Math.acos(cos(m.breedte) * cos(m.lengte - z.lengte));
  const R = z.afstand * 149597870.7;
  const i = Math.atan2(R * Math.sin(psi), m.afstandKm - R * Math.cos(psi));
  return (1 + Math.cos(i)) / 2;
}

/** De volgende hoofdfasen vanaf een tijdstip: kwartier 0 nieuw, 1 eerste kwartier, 2 vol, 3 laatste kwartier. */
export function volgendeFasen(vanaf: number, aantal = 4): { kwartier: 0 | 1 | 2 | 3; ms: number }[] {
  const uit: { kwartier: 0 | 1 | 2 | 3; ms: number }[] = [];
  let k = Math.floor(maanfase(vanaf) / 90) + 1;
  let t = vanaf;
  while (uit.length < aantal) {
    const doel = (k % 4) * 90;
    // Gemiddeld 12,19 graden per dag; enkele stappen volstaan (de afwijking wordt telkens kleiner).
    let stap = rond(doel - maanfase(t));
    for (let i = 0; i < 12; i++) {
      t += (stap / 12.19) * 86400000;
      stap = verschil(doel - maanfase(t));
      if (Math.abs(stap) < 1e-5) break;
    }
    uit.push({ kwartier: (k % 4) as 0 | 1 | 2 | 3, ms: t });
    k++;
    t += 3600000;
  }
  return uit;
}

// ---------- Planeten ----------

export type Planeet = 'mercurius' | 'venus' | 'mars' | 'jupiter' | 'saturnus';
export const PLANETEN: Planeet[] = ['mercurius', 'venus', 'mars', 'jupiter', 'saturnus'];
// a, e, I, L, lengte perihelium, lengte klimmende knoop; daaronder de verandering per eeuw.
const ELEMENTEN: Record<Planeet | 'aarde', [number[], number[]]> = {
  mercurius: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venus: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  aarde: [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
  mars: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturnus: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
};

type Vector = [number, number, number];
/** Plaats ten opzichte van de zon, ecliptica J2000, in astronomische eenheden. */
function baan(p: Planeet | 'aarde', T: number): Vector {
  const [basis, per] = ELEMENTEN[p];
  const [a, e, I, L, w, O] = basis.map((x, i) => x + per[i] * T);
  const M = verschil(L - w);
  let E = M + (e / RAD) * sin(M);
  for (let i = 0; i < 8; i++) E += (M - (E - (e / RAD) * sin(E))) / (1 - e * cos(E));
  const x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sin(E), o = w - O;
  return [
    (cos(o) * cos(O) - sin(o) * sin(O) * cos(I)) * x + (-sin(o) * cos(O) - cos(o) * sin(O) * cos(I)) * y,
    (cos(o) * sin(O) + sin(o) * cos(O) * cos(I)) * x + (-sin(o) * sin(O) + cos(o) * cos(O) * cos(I)) * y,
    sin(o) * sin(I) * x + cos(o) * sin(I) * y,
  ];
}

export function planeet(p: Planeet, ms: number): Stand & { magnitude: number } {
  const T = eeuw(ms);
  const aarde = baan('aarde', T);
  let v = baan(p, T);
  const min = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const lang = (a: Vector) => Math.hypot(a[0], a[1], a[2]);
  // Licht heeft ongeveer 499 seconden per astronomische eenheid nodig.
  const dist = lang(min(v, aarde));
  v = baan(p, T - (dist * 499) / 86400 / 36525);
  const g = min(v, aarde), d = lang(g), r = lang(v), R = lang(aarde);
  const eps = 23.4392911;
  const [ra, dec] = vanVector(roteer(precessie(ms), [g[0], g[1] * cos(eps) - g[2] * sin(eps), g[1] * sin(eps) + g[2] * cos(eps)]));
  const i = Math.acos(Math.max(-1, Math.min(1, (r * r + d * d - R * R) / (2 * r * d)))) / RAD;
  // Schijnbare helderheid (Meeus 41); voor Saturnus zonder de ringen.
  const V: Record<Planeet, number> = {
    mercurius: -0.42 + 0.038 * i - 0.000273 * i * i + 0.000002 * i ** 3, venus: -4.4 + 0.0009 * i + 0.000239 * i * i - 0.00000065 * i ** 3,
    mars: -1.52 + 0.016 * i, jupiter: -9.4 + 0.005 * i, saturnus: -8.88 + 0.044 * i,
  };
  return { ra, dec, magnitude: V[p] + 5 * Math.log10(r * d) };
}

// ---------- Precessie van J2000 naar nu ----------

type Matrix = [Vector, Vector, Vector];
export function precessie(ms: number): Matrix {
  const T = eeuw(ms);
  const z1 = (2306.2181 * T + 0.30188 * T * T) / 3600, z2 = (2306.2181 * T + 1.09468 * T * T) / 3600, th = (2004.3109 * T - 0.42665 * T * T) / 3600;
  return [
    [cos(z1) * cos(th) * cos(z2) - sin(z1) * sin(z2), -sin(z1) * cos(th) * cos(z2) - cos(z1) * sin(z2), -sin(th) * cos(z2)],
    [cos(z1) * cos(th) * sin(z2) + sin(z1) * cos(z2), -sin(z1) * cos(th) * sin(z2) + cos(z1) * cos(z2), -sin(th) * sin(z2)],
    [cos(z1) * sin(th), -sin(z1) * sin(th), cos(th)],
  ];
}
const roteer = (m: Matrix, v: Vector): Vector => [0, 1, 2].map((i) => m[i][0] * v[0] + m[i][1] * v[1] + m[i][2] * v[2]) as Vector;
const vanVector = (v: Vector): [number, number] => [rond(atan2(v[1], v[0])), asin(v[2] / Math.hypot(v[0], v[1], v[2]))];
/** Een J2000-plaats (ster) omgezet naar de stand op dit moment. */
export function precesseer(m: Matrix, ra: number, dec: number): Stand {
  const [a, d] = vanVector(roteer(m, [cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec)]));
  return { ra: a, dec: d };
}

// ---------- Horizon ----------

/** Plaatselijke sterrentijd in graden. */
export function sterrentijd(ms: number, lon: number): number {
  const d = JD(ms) - 2451545, T = d / 36525;
  return rond(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T + nutatie(T).psi * cos(helling0(T)) + lon);
}

/** Azimut (0 noord, 90 oost) en hoogte, zonder straalbreking. */
export function horizon(s: Stand, lat: number, sterrentijdLokaal: number): Horizon {
  const H = sterrentijdLokaal - s.ra;
  return {
    azimut: rond(atan2(sin(H), cos(H) * sin(lat) - tan(s.dec) * cos(lat)) + 180),
    hoogte: asin(sin(lat) * sin(s.dec) + cos(lat) * cos(s.dec) * cos(H)),
  };
}

/** Straalbreking in graden bij een ware hoogte (Saemundsson). */
export const breking = (h: number) => (h < -1 ? 0 : 1.02 / tan(h + 10.3 / (h + 5.11)) / 60);

export const zonHorizon = (ms: number, lat: number, lon: number) => horizon(zon(ms), lat, sterrentijd(ms, lon));
/** Maan zoals ze vanaf het aardoppervlak te zien is (met parallax). */
export function maanHorizon(ms: number, lat: number, lon: number): Horizon {
  const m = maan(ms), h = horizon(m, lat, sterrentijd(ms, lon));
  return { azimut: h.azimut, hoogte: h.hoogte - asin(sin(m.parallax) * cos(h.hoogte)) };
}

// ---------- Opkomst en ondergang ----------

export type Overgang = { ms: number; soort: 'op' | 'onder'; azimut: number };
export type Drempel = { overgangen: Overgang[]; altijd: 'boven' | 'onder' | null };
export type Dag = {
  begin: number; eind: number;
  zon: Drempel; burgerlijk: Drempel; nautisch: Drempel; astronomisch: Drempel; maan: Drempel;
  /** Hoogste stand van de zon (middag). */
  middag: { ms: number; hoogte: number; azimut: number };
  /** Tijd dat de zon boven de horizon staat, in ms. */
  daglengte: number;
};

const STAP = 5 * 60000;

/** Zoekt waar een hoogte door nul gaat. Aftasten in stappen werkt ook in poolgebied, waar formules met uurhoeken falen. */
function overgangen(f: (ms: number) => number, begin: number, eind: number, waarden: number[], azimut: (ms: number) => number): Drempel {
  const uit: Overgang[] = [];
  for (let i = 1; i < waarden.length; i++) {
    if (waarden[i - 1] < 0 === waarden[i] < 0) continue;
    let a = begin + (i - 1) * STAP, b = Math.min(eind, begin + i * STAP);
    const stijgt = waarden[i] >= 0;
    while (b - a > 500) {
      const m = (a + b) / 2;
      if (f(m) >= 0 === stijgt) b = m; else a = m;
    }
    uit.push({ ms: b, soort: stijgt ? 'op' : 'onder', azimut: azimut(b) });
  }
  return { overgangen: uit, altijd: uit.length ? null : waarden[0] >= 0 ? 'boven' : 'onder' };
}

/** Alle tijden van één plaatselijke dag (23, 24 of 25 uur lang bij het wisselen van de zomertijd). */
export function dag(jaar: number, maand: number, dagnr: number, tz: string, lat: number, lon: number): Dag {
  const [begin, eind] = dagGrenzen(jaar, maand, dagnr, tz);
  const tijden: number[] = [];
  for (let t = begin; t < eind; t += STAP) tijden.push(t);
  tijden.push(eind);
  const zonH = (t: number) => zonHorizon(t, lat, lon).hoogte;
  const zonAz = (t: number) => zonHorizon(t, lat, lon).azimut;
  const hoogtes = tijden.map(zonH);
  const drempel = (h0: number) => overgangen((t) => zonH(t) - h0, begin, eind, hoogtes.map((h) => h - h0), zonAz);
  // Bovenrand op de zichtbare horizon: 34' breking en 16' straal, zoals de almanakken van USNO en NOAA.
  const opOnder = drempel(-0.8333);
  const maanH = (t: number) => {
    const m = maan(t);
    return horizon(m, lat, sterrentijd(t, lon)).hoogte - (0.7275 * m.parallax - 0.5667);
  };
  let daglengte = 0, vorige = begin, boven = hoogtes[0] >= -0.8333;
  for (const o of opOnder.overgangen) {
    if (boven) daglengte += o.ms - vorige;
    vorige = o.ms; boven = o.soort === 'op';
  }
  if (boven) daglengte += eind - vorige;
  // Middag: hoogste punt, verfijnd rond de hoogste stap.
  let t = tijden[hoogtes.indexOf(Math.max(...hoogtes))];
  for (let i = 0; i < 6; i++) t += (verschil(zon(t).ra - sterrentijd(t, lon)) / 360.9856) * 86400000;
  const top = zonHorizon(t, lat, lon);
  return {
    begin, eind, zon: opOnder, burgerlijk: drempel(-6), nautisch: drempel(-12), astronomisch: drempel(-18),
    maan: overgangen(maanH, begin, eind, tijden.map(maanH), (x) => maanHorizon(x, lat, lon).azimut),
    middag: { ms: t, ...top }, daglengte,
  };
}
