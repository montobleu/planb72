// Gevoelstemperatuur (wind en kou), hitte-index en afstand van onweer.

// ---------- Wind en kou: JAG/TI (KNMI TR-309; dezelfde formule als Environment Canada) ----------

/** Grenzen waarvoor de methode ontwikkeld is (KNMI): temperatuur in °C, wind op 10 m hoogte in km/h. */
export const KOU = { minT: -46, maxT: 10, minWind: 1.3 * 3.6, maxWind: 49 * 3.6 };

/** Gevoelstemperatuur in °C, of null buiten de geldigheidsgrenzen. */
export function windkou(t: number, wind: number): number | null {
  if (!(t >= KOU.minT && t <= KOU.maxT && wind >= KOU.minWind - 1e-9 && wind <= KOU.maxWind)) return null;
  const v = wind ** 0.16;
  return 13.12 + 0.6215 * t - 11.37 * v + 0.3965 * t * v;
}

/** Risicoklassen van Environment Canada: ondergrens van de gevoelstemperatuur en tijd tot bevriezing van blote huid in minuten. */
export type Kouklasse = { id: 'geen' | 'laag' | 'matig' | 'hoog' | 'zeerhoog' | 'ernstig' | 'extreem'; minuten: [number, number] | null };
export function kouklasse(gevoel: number): Kouklasse {
  const g = Math.round(gevoel);
  if (g > 0) return { id: 'geen', minuten: null };
  if (g > -10) return { id: 'laag', minuten: null };
  if (g > -28) return { id: 'matig', minuten: null };
  if (g > -40) return { id: 'hoog', minuten: [10, 30] };
  if (g > -48) return { id: 'zeerhoog', minuten: [5, 10] };
  if (g > -55) return { id: 'ernstig', minuten: [2, 5] };
  return { id: 'extreem', minuten: [0, 2] };
}

// ---------- Hitte: heat index van de National Weather Service (Rothfusz, met de correcties) ----------

const F = (c: number) => (c * 9) / 5 + 32;
const C = (f: number) => ((f - 32) * 5) / 9;

/** Hitte-index in °C bij temperatuur (°C) en luchtvochtigheid (%). Null als de index niet van toepassing is. */
export function hitteIndex(t: number, rv: number): number | null {
  if (!(rv >= 0 && rv <= 100) || !(t >= 20 && t <= 50)) return null;
  const T = F(t);
  const eenvoudig = 0.5 * (T + 61 + (T - 68) * 1.2 + rv * 0.094);
  let hi = (eenvoudig + T) / 2;
  if (hi >= 80) {
    hi = -42.379 + 2.04901523 * T + 10.14333127 * rv - 0.22475541 * T * rv - 0.00683783 * T * T - 0.05481717 * rv * rv + 0.00122874 * T * T * rv + 0.00085282 * T * rv * rv - 0.00000199 * T * T * rv * rv;
    if (rv < 13 && T >= 80 && T <= 112) hi -= ((13 - rv) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    if (rv > 85 && T >= 80 && T <= 87) hi += ((rv - 85) / 10) * ((87 - T) / 5);
  }
  return C(hi);
}

/** Klassen van de National Weather Service: 80, 90, 103 en 125 °F. */
export type Hitteklasse = 'geen' | 'voorzichtig' | 'zeervoorzichtig' | 'gevaar' | 'extreem';
export function hitteklasse(index: number): Hitteklasse {
  const f = Math.round(F(index));
  return f < 80 ? 'geen' : f < 90 ? 'voorzichtig' : f < 103 ? 'zeervoorzichtig' : f < 125 ? 'gevaar' : 'extreem';
}
/** De NWS-tabel stopt waar Steadmans gegevens ophouden; daarboven is de uitkomst alleen nog "extreem gevaar". */
export const HITTE_MAX = C(137);

/** Beaufort naar km/h, midden van de klasse (KMI). */
export const BEAUFORT: [number, number][] = [[0, 0], [1, 5], [6, 11], [12, 19], [20, 28], [29, 38], [39, 49], [50, 61], [62, 74], [75, 88], [89, 102], [103, 117], [118, 130]];
export const beaufortWind = (b: number) => (BEAUFORT[b][0] + BEAUFORT[b][1]) / 2;

// ---------- Onweer ----------

/** Afstand in km: seconden tussen bliksem en donder, gedeeld door drie (KMI). */
export const onweerAfstand = (seconden: number) => seconden / 3;

export type Meting = { ms: number; s: number };
/** Nadert of verwijdert het onweer? Rechte lijn door de laatste metingen (hoogstens 5, hoogstens 30 minuten oud ten opzichte van de laatste). */
export function onweerTrend(metingen: Meting[]): 'nadert' | 'verwijdert' | 'gelijk' | null {
  const laatste = metingen.at(-1);
  if (!laatste) return null;
  const m = metingen.filter((x) => laatste.ms - x.ms <= 30 * 60000).slice(-5);
  if (m.length < 2) return null;
  const n = m.length, t = m.map((x) => (x.ms - m[0].ms) / 60000), d = m.map((x) => onweerAfstand(x.s));
  const gt = t.reduce((a, b) => a + b, 0) / n, gd = d.reduce((a, b) => a + b, 0) / n;
  const noemer = t.reduce((a, x) => a + (x - gt) ** 2, 0);
  if (!noemer) return null;
  const helling = t.reduce((a, x, i) => a + (x - gt) * (d[i] - gd), 0) / noemer;
  // De tel wijkt snel een seconde af: pas vanaf een verschil van 0,7 km over de hele reeks spreken we van een richting.
  const verschil = helling * t[n - 1];
  return verschil <= -0.7 ? 'nadert' : verschil >= 0.7 ? 'verwijdert' : 'gelijk';
}
/** Binnen blijven tot 30 minuten na de laatste donder. */
export const BINNEN_MS = 30 * 60000;
