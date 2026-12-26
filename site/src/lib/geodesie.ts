// Coördinaten omzetten: WGS84 (graden), UTM, MGRS, Belgische Lambert 72 en 2008, Rijksdriehoek (Nederland).
// Formules en parameters:
// - UTM/MGRS: NGA.SIG.0012 en NGA TM 8358.1; Krüger-reeks tot de zesde orde.
// - Lambert 72 en 2008: NGI; Helmert-transformatie BD72 naar ETRS89 (EPSG:15928), 20 cm.
// - RD: RDNAPTRANS2018 (NSGI) zonder het correctierooster, 25 cm.
// WGS84 en ETRS89 worden gelijkgesteld: in Europa schelen ze minder dan 1 meter.

const RAD = Math.PI / 180;
export type Punt = { lat: number; lon: number };
export type Vlak = { x: number; y: number };
type Ellips = { a: number; f: number };
const WGS84: Ellips = { a: 6378137, f: 1 / 298.257223563 };
const GRS80: Ellips = { a: 6378137, f: 1 / 298.257222101 };
const INTL: Ellips = { a: 6378388, f: 1 / 297 };
const BESSEL: Ellips = { a: 6377397.155, f: 1 / 299.1528128 };

// ---------- Datumtransformatie ----------

type XYZ = [number, number, number];
function naarXYZ({ lat, lon }: Punt, { a, f }: Ellips, h = 0): XYZ {
  const e2 = f * (2 - f), s = Math.sin(lat * RAD), c = Math.cos(lat * RAD), N = a / Math.sqrt(1 - e2 * s * s);
  return [(N + h) * c * Math.cos(lon * RAD), (N + h) * c * Math.sin(lon * RAD), (N * (1 - e2) + h) * s];
}
function vanXYZ([x, y, z]: XYZ, { a, f }: Ellips): Punt {
  const e2 = f * (2 - f), p = Math.hypot(x, y);
  let lat = Math.atan2(z, p * (1 - e2));
  for (let i = 0; i < 6; i++) lat = Math.atan2(z + (e2 * a * Math.sin(lat)) / Math.sqrt(1 - e2 * Math.sin(lat) ** 2), p);
  return { lat: lat / RAD, lon: Math.atan2(y, x) / RAD };
}
/** Zeven parameters volgens de conventie "coordinate frame rotation": meters, boogseconden, schaal in ppm. */
type Helmert = { t: XYZ; r: XYZ; s: number };
function matrix({ r }: Helmert): XYZ[] {
  const [a, b, c] = r.map((x) => (x / 3600) * RAD);
  const [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
  return [
    [cc * cb, cc * sb * sa + sc * ca, -cc * sb * ca + sc * sa],
    [-sc * cb, -sc * sb * sa + cc * ca, sc * sb * ca + cc * sa],
    [sb, -cb * sa, cb * ca],
  ];
}
function helmert(p: Helmert, v: XYZ): XYZ {
  const R = matrix(p), k = 1 + p.s * 1e-6;
  return R.map((rij, i) => p.t[i] + k * (rij[0] * v[0] + rij[1] * v[1] + rij[2] * v[2])) as XYZ;
}
function helmertTerug(p: Helmert, v: XYZ): XYZ {
  const R = matrix(p), k = 1 + p.s * 1e-6, d = v.map((x, i) => (x - p.t[i]) / k);
  return [0, 1, 2].map((j) => R[0][j] * d[0] + R[1][j] * d[1] + R[2][j] * d[2]) as XYZ;
}
// BD72 naar ETRS89 (NGI, EPSG:15928) en ETRS89 naar RD Bessel (RDNAPTRANS2018).
const BD72: Helmert = { t: [-106.8686, 52.2978, -103.7239], r: [-0.3366, 0.457, -1.8422], s: -1.2747 };
const RD: Helmert = { t: [-565.7346, -50.4058, -465.2895], r: [-0.395023, 0.330776, -1.876073], s: -4.07242 };

// ---------- Lambert, kegelprojectie met twee standaardparallellen (EPSG 9802) ----------

type Lambert = { el: Ellips; lat0: number; lon0: number; lat1: number; lat2: number; x0: number; y0: number };
const L72: Lambert = { el: INTL, lat0: 90, lon0: 4.367486666666666, lat1: 49.8333339, lat2: 51.16666723333333, x0: 150000.013, y0: 5400088.438 };
const L08: Lambert = { el: GRS80, lat0: 50.797815, lon0: 4.359215833333333, lat1: 49.833333333333336, lat2: 51.166666666666664, x0: 649328, y0: 665262 };

const isometrisch = (lat: number, e: number) => {
  const s = Math.sin(lat);
  return Math.tan(Math.PI / 4 - lat / 2) / ((1 - e * s) / (1 + e * s)) ** (e / 2);
};
function kegel({ el, lat0, lat1, lat2 }: Lambert) {
  const e = Math.sqrt(el.f * (2 - el.f));
  const m = (g: number) => Math.cos(g * RAD) / Math.sqrt(1 - e * e * Math.sin(g * RAD) ** 2);
  const t1 = isometrisch(lat1 * RAD, e), t2 = isometrisch(lat2 * RAD, e);
  const n = Math.log(m(lat1) / m(lat2)) / Math.log(t1 / t2);
  const F = m(lat1) / (n * t1 ** n);
  const r0 = lat0 === 90 ? 0 : el.a * F * isometrisch(lat0 * RAD, e) ** n;
  return { e, n, F, r0 };
}
function lambert(p: Lambert, g: Punt): Vlak {
  const { e, n, F, r0 } = kegel(p);
  const r = p.el.a * F * isometrisch(g.lat * RAD, e) ** n, hoek = n * (g.lon - p.lon0) * RAD;
  return { x: p.x0 + r * Math.sin(hoek), y: p.y0 + r0 - r * Math.cos(hoek) };
}
function lambertTerug(p: Lambert, { x, y }: Vlak): Punt {
  const { e, n, F, r0 } = kegel(p);
  const dx = x - p.x0, dy = r0 - (y - p.y0);
  const t = (Math.hypot(dx, dy) / (p.el.a * F)) ** (1 / n);
  let lat = Math.PI / 2 - 2 * Math.atan(t);
  for (let i = 0; i < 8; i++) lat = Math.PI / 2 - 2 * Math.atan(t * ((1 - e * Math.sin(lat)) / (1 + e * Math.sin(lat))) ** (e / 2));
  return { lat: lat / RAD, lon: p.lon0 + Math.atan2(dx, dy) / n / RAD };
}

export const naarLambert2008 = (g: Punt): Vlak => lambert(L08, g);
export const vanLambert2008 = (v: Vlak): Punt => lambertTerug(L08, v);
export const naarLambert72 = (g: Punt): Vlak => lambert(L72, vanXYZ(helmertTerug(BD72, naarXYZ(g, GRS80, 43 + 50)), INTL));
export const vanLambert72 = (v: Vlak): Punt => vanXYZ(helmert(BD72, naarXYZ(lambertTerug(L72, v), INTL)), GRS80);

// ---------- Rijksdriehoek: dubbele stereografische projectie (RDNAPTRANS2018, 2.4) ----------

const RDP = { lat0: 52.156160556, lon0: 5.387638889, k: 0.9999079, x0: 155000, y0: 463000 };
const rd = (() => {
  const { a, f } = BESSEL, e = Math.sqrt(f * (2 - f)), p0 = RDP.lat0 * RAD, e2 = e * e;
  const RN = a / Math.sqrt(1 - e2 * Math.sin(p0) ** 2), RM = (a * (1 - e2)) / (1 - e2 * Math.sin(p0) ** 2) ** 1.5, R = Math.sqrt(RM * RN);
  const PHI0 = Math.atan((Math.sqrt(RM) / Math.sqrt(RN)) * Math.tan(p0));
  const n = Math.sqrt(1 + (e2 * Math.cos(p0) ** 4) / (1 - e2));
  const q = (p: number) => Math.log(Math.tan(p / 2 + Math.PI / 4)) - (e / 2) * Math.log((1 + e * Math.sin(p)) / (1 - e * Math.sin(p)));
  const w = (p: number) => Math.log(Math.tan(p / 2 + Math.PI / 4));
  return { e, R, PHI0, n, q, w, m: w(PHI0) - n * q(p0) };
})();
export function naarRD(g: Punt): Vlak {
  const b = vanXYZ(helmert(RD, naarXYZ(g, GRS80, 43)), BESSEL);
  const { R, PHI0, n, q, m } = rd;
  const PHI = 2 * Math.atan(Math.exp(n * q(b.lat * RAD) + m)) - Math.PI / 2, dL = n * (b.lon - RDP.lon0) * RAD;
  const noemer = 1 + Math.sin(PHI0) * Math.sin(PHI) + Math.cos(PHI0) * Math.cos(PHI) * Math.cos(dL);
  const k = (2 * RDP.k * R) / noemer;
  return { x: RDP.x0 + k * Math.cos(PHI) * Math.sin(dL), y: RDP.y0 + k * (Math.cos(PHI0) * Math.sin(PHI) - Math.sin(PHI0) * Math.cos(PHI) * Math.cos(dL)) };
}
export function vanRD({ x, y }: Vlak): Punt {
  const { e, R, PHI0, n, w, m } = rd;
  const dx = x - RDP.x0, dy = y - RDP.y0, r = Math.hypot(dx, dy);
  const c = 2 * Math.atan(r / (2 * RDP.k * R));
  const PHI = r < 1e-6 ? PHI0 : Math.asin(Math.cos(c) * Math.sin(PHI0) + (dy * Math.sin(c) * Math.cos(PHI0)) / r);
  const dL = r < 1e-6 ? 0 : Math.atan2(dx * Math.sin(c), r * Math.cos(PHI0) * Math.cos(c) - dy * Math.sin(PHI0) * Math.sin(c));
  const doel = (w(PHI) - m) / n;
  let p = PHI;
  for (let i = 0; i < 10; i++) p = 2 * Math.atan(Math.exp(doel + (e / 2) * Math.log((1 + e * Math.sin(p)) / (1 - e * Math.sin(p))))) - Math.PI / 2;
  return vanXYZ(helmertTerug(RD, naarXYZ({ lat: p / RAD, lon: RDP.lon0 + dL / n / RAD }, BESSEL)), GRS80);
}

// ---------- UTM ----------

export type Utm = { zone: number; band: string; x: number; y: number };
const BANDEN = 'CDEFGHJKLMNPQRSTUVWX';
export const bandVan = (lat: number) => BANDEN[Math.min(19, Math.floor((lat + 80) / 8))];
export function zoneVan({ lat, lon }: Punt): number {
  const l = ((lon + 180) % 360 + 360) % 360 - 180;
  if (lat >= 56 && lat < 64 && l >= 3 && l < 12) return 32; // zuidwest-Noorwegen
  if (lat >= 72 && l >= 0 && l < 42) return l < 9 ? 31 : l < 21 ? 33 : l < 33 ? 35 : 37; // Spitsbergen
  return Math.min(60, Math.floor((l + 180) / 6) + 1);
}
const K0 = 0.9996;
const kruger = (() => {
  const { a, f } = WGS84, n = f / (2 - f), n2 = n * n, n3 = n2 * n, n4 = n3 * n, n5 = n4 * n, n6 = n5 * n;
  return {
    A: (a / (1 + n)) * (1 + n2 / 4 + n4 / 64 + n6 / 256),
    al: [n / 2 - (2 * n2) / 3 + (5 * n3) / 16 + (41 * n4) / 180 - (127 * n5) / 288 + (7891 * n6) / 37800, (13 * n2) / 48 - (3 * n3) / 5 + (557 * n4) / 1440 + (281 * n5) / 630 - (1983433 * n6) / 1935360,
      (61 * n3) / 240 - (103 * n4) / 140 + (15061 * n5) / 26880 + (167603 * n6) / 181440, (49561 * n4) / 161280 - (179 * n5) / 168 + (6601661 * n6) / 7257600, (34729 * n5) / 80640 - (3418889 * n6) / 1995840, (212378941 * n6) / 319334400],
    be: [n / 2 - (2 * n2) / 3 + (37 * n3) / 96 - n4 / 360 - (81 * n5) / 512 + (96199 * n6) / 604800, n2 / 48 + n3 / 15 - (437 * n4) / 1440 + (46 * n5) / 105 - (1118711 * n6) / 3870720,
      (17 * n3) / 480 - (37 * n4) / 840 - (209 * n5) / 4480 + (5569 * n6) / 90720, (4397 * n4) / 161280 - (11 * n5) / 504 - (830251 * n6) / 7257600, (4583 * n5) / 161280 - (108847 * n6) / 3991680, (20648693 * n6) / 638668800],
    e: Math.sqrt(f * (2 - f)),
  };
})();

/** UTM; geldig tussen 80 graden zuid en 84 graden noord. */
export function naarUTM(g: Punt, zone = zoneVan(g)): Utm {
  const { A, al, e } = kruger, lat = g.lat * RAD, dl = (g.lon - (zone * 6 - 183)) * RAD;
  const s = Math.sin(lat), t = Math.sinh(Math.atanh(s) - e * Math.atanh(e * s));
  const xi = Math.atan2(t, Math.cos(dl)), eta = Math.asinh(Math.sin(dl) / Math.hypot(t, Math.cos(dl)));
  let x = eta, y = xi;
  al.forEach((c, i) => { const j = 2 * (i + 1); y += c * Math.sin(j * xi) * Math.cosh(j * eta); x += c * Math.cos(j * xi) * Math.sinh(j * eta); });
  return { zone, band: bandVan(g.lat), x: 500000 + K0 * A * x, y: K0 * A * y + (g.lat < 0 ? 1e7 : 0) };
}
export function vanUTM({ zone, band, x, y }: Utm): Punt {
  const { A, be, e } = kruger;
  const xi = (y - (band < 'N' ? 1e7 : 0)) / (K0 * A), eta = (x - 500000) / (K0 * A);
  let a = xi, b = eta;
  be.forEach((c, i) => { const j = 2 * (i + 1); a -= c * Math.sin(j * xi) * Math.cosh(j * eta); b -= c * Math.cos(j * xi) * Math.sinh(j * eta); });
  const tt = Math.sin(a) / Math.hypot(Math.sinh(b), Math.cos(a));
  // Omkeren van de conforme breedte met Newton.
  let t = tt;
  for (let i = 0; i < 6; i++) {
    const s = Math.sinh(e * Math.atanh((e * t) / Math.hypot(1, t)));
    const ti = t * Math.hypot(1, s) - s * Math.hypot(1, t);
    t += ((tt - ti) / Math.hypot(1, ti)) * ((1 + (1 - e * e) * t * t) / ((1 - e * e) * Math.hypot(1, t)));
  }
  return { lat: Math.atan(t) / RAD, lon: zone * 6 - 183 + Math.atan2(Math.sinh(b), Math.cos(a)) / RAD };
}

// ---------- MGRS ----------

const RIJEN = 'ABCDEFGHJKLMNPQRSTUV';
const KOLOMMEN = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'];
/** MGRS met n cijfers per as (5 = 1 m, 4 = 10 m). Afkappen, niet afronden, zoals de norm voorschrijft. */
export function naarMGRS(g: Punt, n = 5): string {
  const u = naarUTM(g), x = Math.floor(u.x + 1e-6), y = Math.floor(u.y + 1e-6);
  const kolom = KOLOMMEN[(u.zone - 1) % 3][Math.floor(x / 1e5) - 1];
  const rij = RIJEN[(Math.floor(y / 1e5) + (u.zone % 2 === 0 ? 5 : 0)) % 20];
  const c = (v: number) => String(v % 1e5).padStart(5, '0').slice(0, n);
  return `${String(u.zone).padStart(2, '0')}${u.band} ${kolom}${rij} ${c(x)} ${c(y)}`;
}
/** Het punt van een MGRS-verwijzing: het midden van het vak. Null als ze niet bestaat. */
export function vanMGRS(tekst: string): Punt | null {
  const m = /^(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z])([A-HJ-NP-V])(\d*)$/.exec(tekst.toUpperCase().replace(/[\s-]/g, ''));
  if (!m || m[5].length % 2 || m[5].length > 10) return null;
  const zone = Number(m[1]), band = m[2], n = m[5].length / 2;
  if (zone < 1 || zone > 60 || (band === 'X' && [32, 34, 36].includes(zone))) return null; // Spitsbergen: die zones bestaan niet
  const kolom = KOLOMMEN[(zone - 1) % 3].indexOf(m[3]);
  if (kolom < 0) return null;
  const vak = 10 ** (5 - n);
  const x = (kolom + 1) * 1e5 + (n ? Number(m[5].slice(0, n)) * vak : 0) + vak / 2;
  const y0 = ((RIJEN.indexOf(m[4]) - (zone % 2 === 0 ? 5 : 0) + 20) % 20) * 1e5 + (n ? Number(m[5].slice(n)) * vak : 0) + vak / 2;
  // De rijletters herhalen elke 2000 km: neem de rij die in de breedteband valt.
  const laag = BANDEN.indexOf(band) * 8 - 80, hoog = band === 'X' ? 84 : laag + 8;
  let beste: Punt | null = null, fout = Infinity;
  for (let y = y0; y < 1e7; y += 2e6) {
    const p = vanUTM({ zone, band, x, y });
    const f = p.lat < laag ? laag - p.lat : p.lat > hoog ? p.lat - hoog : 0;
    if (f < fout) { fout = f; beste = p; }
  }
  return fout < 1 ? beste : null; // een vak van 100 km mag net over de rand van de band liggen
}

// ---------- Graden ----------

const komma = (x: number, n: number, teken: string) => x.toFixed(n).replace('.', teken);
/** Halfrondletters: noord, zuid, oost, west in de taal van de gebruiker. */
export type Letters = { n: string; z: string; o: string; w: string };
export const LETTERS_EN: Letters = { n: 'N', z: 'S', o: 'E', w: 'W' };
export const decimaal = ({ lat, lon }: Punt, n = 5) => `${lat.toFixed(n)}, ${lon.toFixed(n)}`;
export function gradenMinutenSeconden({ lat, lon }: Punt, l: Letters = LETTERS_EN, teken = '.'): string {
  const een = (v: number, pos: string, neg: string) => {
    const t = Math.round(Math.abs(v) * 36000); // tienden van een seconde: 3 meter
    return `${Math.floor(t / 36000)}° ${String(Math.floor(t / 600) % 60).padStart(2, '0')}′ ${komma((t % 600) / 10, 1, teken).padStart(4, '0')}″ ${v < 0 ? neg : pos}`;
  };
  return `${een(lat, l.n, l.z)}, ${een(lon, l.o, l.w)}`;
}
export function gradenMinuten({ lat, lon }: Punt, l: Letters = LETTERS_EN, teken = '.'): string {
  const een = (v: number, pos: string, neg: string) => {
    const t = Math.round(Math.abs(v) * 60000);
    return `${Math.floor(t / 60000)}° ${komma((t % 60000) / 1000, 3, teken).padStart(6, '0')}′ ${v < 0 ? neg : pos}`;
  };
  return `${een(lat, l.n, l.z)}, ${een(lon, l.o, l.w)}`;
}

// ---------- Herkennen van geplakte tekst ----------

export type Formaat = 'graden' | 'dms' | 'utm' | 'mgrs' | 'lambert72' | 'lambert2008' | 'rd';
export type Herkend = { punt: Punt; formaat: Formaat };

const inBelgie = (p: Punt) => p.lat > 49.3 && p.lat < 51.7 && p.lon > 2.3 && p.lon < 6.6;
const inNederland = (p: Punt) => p.lat > 50.6 && p.lat < 53.8 && p.lon > 3 && p.lon < 7.4;
export { inBelgie, inNederland };
const geldig = (p: Punt | null): p is Punt => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

/** Getal uit "150 000,5", "150.000,5", "150000.5" of "50,85". */
function getal(s: string): number {
  let t = s.replace(/[\s'’  ]/g, '');
  if (/,.*\./.test(t)) t = t.replace(/,/g, '');
  else if (/\..*,/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^[+-]?\d{1,3}([.,])\d{3}(\1\d{3})+$/.test(t)) t = t.replace(/[.,]/g, '');
  else t = t.replace(',', '.');
  return Number(t);
}

const NOORD = /^(N|NB|NL|NORD|NOORD|NORTH)$/, ZUID = /^(S|Z|ZB|ZUID|SUD|SÜD|SOUTH)$/, OOST = /^(E|O|OL|OOST|EST|OST|EAST)$/, WEST = /^(W|WL|WEST|OUEST)$/;

/** Graden in alle gangbare schrijfwijzen: 50.85, 4.35 / 50° 51' 0" N 4° 21' 0" E / N 50 51.000 E 4 21.000. */
function leesGraden(tekst: string, frans: boolean): Herkend | null {
  let s = tekst.toUpperCase().replace(/[−–]/g, '-').replace(/''|[″”“"]/g, '"').replace(/[′’‘´`]/g, "'").replace(/[º˚]/g, '°');
  // Breedte en lengte als woord horen er niet bij.
  s = s.replace(/\b(LATITUDE|LONGITUDE|LAT|LON|LONG|LNG|BREEDTE|LENGTE|BREITE|LÄNGE)\b\.?\s*[:=]?/g, ' ');
  const letters = s.match(/[A-ZÜ]+/g) ?? [];
  // Decimale komma: "50,85 4,35" of "50,85, 4,35" of "50,85; 4,35".
  const dec = /^\s*([+-]?\d{1,3}(?:[.,]\d+)?)\s*°?\s*([;,\s])\s*([+-]?\d{1,3}(?:[.,]\d+)?)\s*°?\s*$/.exec(s.replace(/,\s+/g, ' '));
  if (!letters.length && dec) {
    if (dec[2] === ',' && /,/.test(dec[1] + dec[3])) return null;
    return { punt: { lat: getal(dec[1]), lon: getal(dec[3]) }, formaat: 'graden' };
  }
  if (!letters.length && !/[°'"]/.test(s)) return null;
  // Tokens: getallen en halfrondletters.
  const tokens = [...s.matchAll(/([+-]?\d+(?:[.,]\d+)?)|([A-ZÜ]+)/g)].map((m) => ({ g: m[1], l: m[2] }));
  const as = (l: string): 'n' | 'z' | 'o' | 'w' | null => (NOORD.test(l) ? 'n' : ZUID.test(l) ? 'z' : l === 'O' && frans ? 'w' : OOST.test(l) ? 'o' : WEST.test(l) ? 'w' : null);
  const groepen: { n: number[]; as: ReturnType<typeof as> }[] = [];
  if (letters.length) {
    if (letters.length !== 2 || letters.some((l) => !as(l))) return null;
    const vooraan = !!tokens[0].l;
    let nu: { n: number[]; as: ReturnType<typeof as> } = { n: [], as: null };
    for (const t of tokens) {
      if (t.l) {
        if (vooraan) { nu = { n: [], as: as(t.l) }; groepen.push(nu); } else { nu.as = as(t.l); groepen.push(nu); nu = { n: [], as: null }; }
      } else nu.n.push(getal(t.g));
    }
  } else {
    const n = tokens.map((t) => getal(t.g));
    if (n.length % 2) return null;
    groepen.push({ n: n.slice(0, n.length / 2), as: null }, { n: n.slice(n.length / 2), as: null });
  }
  if (groepen.length !== 2 || groepen.some((g) => !g.n.length || g.n.length > 3 || g.n.slice(1).some((x) => x < 0 || x >= 60))) return null;
  const waarde = (g: (typeof groepen)[0]) => {
    const v = Math.abs(g.n[0]) + (g.n[1] ?? 0) / 60 + (g.n[2] ?? 0) / 3600;
    return g.n[0] < 0 || Object.is(g.n[0], -0) || g.as === 'z' || g.as === 'w' ? -v : v;
  };
  const isBreedte = (g: (typeof groepen)[0]) => g.as === 'n' || g.as === 'z';
  let [a, b] = groepen;
  if (a.as && isBreedte(b) && !isBreedte(a)) [a, b] = [b, a];
  if (a.as && (!isBreedte(a) || isBreedte(b))) return null;
  return { punt: { lat: waarde(a), lon: waarde(b) }, formaat: groepen[0].n.length > 1 ? 'dms' : 'graden' };
}

/** Herkent één positie in vrije tekst. Geen herkenning: null. `frans`: de letter O betekent Ouest. */
export function herken(tekst: string, frans = false): Herkend | null {
  const ruw = tekst.trim();
  if (!ruw || ruw.length > 200) return null;
  // geo:50.85,4.35 en kaartlinks met @50.85,4.35 of =50.85,4.35 of #15/50.85/4.35
  const link = /(?:geo:|@|[=/#])(-?\d{1,2}\.\d+)(?:,|%2C|\/)(-?\d{1,3}\.\d+)/i.exec(ruw);
  if (link && /^(geo:|https?:)/i.test(ruw)) {
    const punt = { lat: Number(link[1]), lon: Number(link[2]) };
    return geldig(punt) ? { punt, formaat: 'graden' } : null;
  }
  if (/^(MGRS\s*:?\s*)?\d{1,2}\s*[C-HJ-NP-X]\s*[A-HJ-NP-Z]\s*[A-HJ-NP-V][\d\s]*$/i.test(ruw)) {
    const punt = vanMGRS(ruw.replace(/^MGRS\s*:?/i, ''));
    return geldig(punt) ? { punt, formaat: 'mgrs' } : null;
  }
  const u = /^(?:UTM\s*:?\s*)?(?:ZONE\s*)?(\d{1,2})\s*([C-HJ-NP-X])\s*[,;]?\s*(?:E\s*[:=]?\s*)?(\d{6}(?:[.,]\d+)?)\s*(?:M?\s*E)?\s*[,;]?\s*(?:N\s*[:=]?\s*)?(\d{1,8}(?:[.,]\d+)?)\s*(?:M?\s*N)?$/i.exec(ruw);
  if (u) {
    const zone = Number(u[1]), punt = zone >= 1 && zone <= 60 ? vanUTM({ zone, band: u[2].toUpperCase(), x: getal(u[3]), y: getal(u[4]) }) : null;
    return geldig(punt) ? { punt, formaat: 'utm' } : null;
  }
  // Meters: Lambert 72, Lambert 2008 of RD, te onderscheiden aan de grootte.
  const xy = ruw.replace(/(lambert|L|EPSG:?|RD)\s*-?\s*(20)?(72|08|1972|31370|3812|28992)?\s*:?/gi, ' ').replace(/[xyXY]\s*[:=]?/g, ' ').replace(/(?<=\d)\s*m\b/g, ' ').trim();
  const delen = /^(\d{1,3}(?:[ . ']\d{3}|\d{2,3})(?:[.,]\d+)?)\s*[,;/\s]\s*(\d{1,3}(?:[ . ']\d{3}|\d{2,3})(?:[.,]\d+)?)$/.exec(xy);
  if (delen) {
    const m = (s: string) => (/^\d{1,3}[ . ']\d{3}/.test(s) ? Number(s.replace(/^(\d{1,3})[ . '](\d{3})/, '$1$2').replace(',', '.')) : getal(s));
    const x = m(delen[1]), y = m(delen[2]);
    if (x > 490000 && x < 800000 && y > 500000 && y < 780000) {
      const punt = vanLambert2008({ x, y });
      if (inBelgie(punt)) return { punt, formaat: 'lambert2008' };
    }
    // RD: y is altijd groter dan 289.000; Lambert 72: y is altijd kleiner dan 280.000.
    if (x > 0 && x < 300000 && y >= 289000 && y < 640000) return { punt: vanRD({ x, y }), formaat: 'rd' };
    if (x > 0 && x < 310000 && y > 10000 && y < 280000) {
      const punt = vanLambert72({ x, y });
      if (inBelgie(punt)) return { punt, formaat: 'lambert72' };
    }
    return null;
  }
  const g = leesGraden(ruw, frans);
  return g && geldig(g.punt) ? g : null;
}

// ---------- Afstand en peiling (Vincenty, WGS84) ----------

/** Afstand in meter en beginpeiling in graden ten opzichte van het ware noorden. */
export function afstandPeiling(p: Punt, q: Punt): { afstand: number; peiling: number; terug: number } {
  const { a, f } = WGS84, b = a * (1 - f), L = (q.lon - p.lon) * RAD;
  if (Math.abs(p.lat - q.lat) < 1e-10 && Math.abs(L) < 1e-12) return { afstand: 0, peiling: 0, terug: 0 };
  const U1 = Math.atan((1 - f) * Math.tan(p.lat * RAD)), U2 = Math.atan((1 - f) * Math.tan(q.lat * RAD));
  const [s1, c1, s2, c2] = [Math.sin(U1), Math.cos(U1), Math.sin(U2), Math.cos(U2)];
  let l = L, sS = 0, cS = 0, S = 0, cA2 = 0, c2M = 0, goed = false;
  for (let i = 0; i < 200; i++) {
    const sl = Math.sin(l), cl = Math.cos(l);
    sS = Math.hypot(c2 * sl, c1 * s2 - s1 * c2 * cl);
    cS = s1 * s2 + c1 * c2 * cl;
    S = Math.atan2(sS, cS);
    const sA = sS ? (c1 * c2 * sl) / sS : 0;
    cA2 = 1 - sA * sA;
    c2M = cA2 ? cS - (2 * s1 * s2) / cA2 : 0;
    const C = (f / 16) * cA2 * (4 + f * (4 - 3 * cA2)), vorig = l;
    l = L + (1 - C) * f * sA * (S + C * sS * (c2M + C * cS * (-1 + 2 * c2M * c2M)));
    if (Math.abs(l - vorig) < 1e-12) { goed = true; break; }
  }
  const peil = (y: number, x: number) => ((Math.atan2(y, x) / RAD) + 360) % 360;
  const heen = peil(c2 * Math.sin(l), c1 * s2 - s1 * c2 * Math.cos(l)), terug = (peil(c1 * Math.sin(l), -s1 * c2 + c1 * s2 * Math.cos(l)) + 180) % 360;
  if (!goed) return { afstand: 6371008.8 * S, peiling: heen, terug }; // bijna tegenvoeters
  const u2 = (cA2 * (a * a - b * b)) / (b * b);
  const A = 1 + (u2 / 16384) * (4096 + u2 * (-768 + u2 * (320 - 175 * u2))), B = (u2 / 1024) * (256 + u2 * (-128 + u2 * (74 - 47 * u2)));
  const dS = B * sS * (c2M + (B / 4) * (cS * (-1 + 2 * c2M * c2M) - (B / 6) * c2M * (-3 + 4 * sS * sS) * (-3 + 4 * c2M * c2M)));
  return { afstand: b * A * (S - dS), peiling: heen, terug };
}

// ---------- Voorlezen ----------

export const SPELLING: Record<string, string> = {
  A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike',
  N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
};
