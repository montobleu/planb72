// Eenheden omrekenen. Factoren: exacte definities (SI-brochure, NIST SP 811).

export type Eenheid = { id: string; f: number; /** nulpunt, alleen voor temperatuur */ o?: number };
export type Grootheid = 'lengte' | 'oppervlakte' | 'volume' | 'gewicht' | 'temperatuur' | 'druk' | 'energie' | 'snelheid' | 'verbruik';

/** Waarde in de basiseenheid = f * waarde + o. Bij verbruik is dat km per liter, of het omgekeerde (zie reken). */
export const EENHEDEN: Record<Grootheid, Eenheid[]> = {
  lengte: [{ id: 'mm', f: 0.001 }, { id: 'cm', f: 0.01 }, { id: 'm', f: 1 }, { id: 'km', f: 1000 }, { id: 'in', f: 0.0254 }, { id: 'ft', f: 0.3048 }, { id: 'yd', f: 0.9144 }, { id: 'mi', f: 1609.344 }, { id: 'zeemijl', f: 1852 }],
  oppervlakte: [{ id: 'cm²', f: 0.0001 }, { id: 'm²', f: 1 }, { id: 'are', f: 100 }, { id: 'ha', f: 10000 }, { id: 'km²', f: 1e6 }, { id: 'ft²', f: 0.09290304 }, { id: 'acre', f: 4046.8564224 }],
  volume: [{ id: 'ml', f: 0.001 }, { id: 'cl', f: 0.01 }, { id: 'dl', f: 0.1 }, { id: 'l', f: 1 }, { id: 'm³', f: 1000 }, { id: 'pintUK', f: 0.56826125 }, { id: 'galUK', f: 4.54609 }, { id: 'flozUS', f: 0.0295735295625 }, { id: 'galUS', f: 3.785411784 }],
  gewicht: [{ id: 'mg', f: 1e-6 }, { id: 'g', f: 0.001 }, { id: 'kg', f: 1 }, { id: 't', f: 1000 }, { id: 'oz', f: 0.028349523125 }, { id: 'lb', f: 0.45359237 }, { id: 'stone', f: 6.35029318 }],
  temperatuur: [{ id: '°C', f: 1, o: 0 }, { id: '°F', f: 5 / 9, o: -160 / 9 }, { id: 'K', f: 1, o: -273.15 }],
  druk: [{ id: 'Pa', f: 1 }, { id: 'hPa', f: 100 }, { id: 'kPa', f: 1000 }, { id: 'bar', f: 1e5 }, { id: 'atm', f: 101325 }, { id: 'psi', f: 6894.757293168 }, { id: 'mmHg', f: 133.322387415 }, { id: 'mH₂O', f: 9806.65 }],
  energie: [{ id: 'kJ', f: 1000 }, { id: 'MJ', f: 1e6 }, { id: 'Wh', f: 3600 }, { id: 'kWh', f: 3.6e6 }, { id: 'kcal', f: 4184 }, { id: 'BTU', f: 1055.05585262 }],
  snelheid: [{ id: 'km/h', f: 1 / 3.6 }, { id: 'm/s', f: 1 }, { id: 'knoop', f: 1852 / 3600 }, { id: 'mph', f: 0.44704 }],
  verbruik: [{ id: 'l/100 km', f: 100 }, { id: 'km/l', f: 1 }, { id: 'mpgUK', f: 1.609344 / 4.54609 }, { id: 'mpgUS', f: 1.609344 / 3.785411784 }],
};

const vind = (g: Grootheid, id: string) => {
  const e = EENHEDEN[g].find((x) => x.id === id);
  if (!e) throw new Error(`Onbekende eenheid ${id}`);
  return e;
};

/** Rekent een waarde om. Null als het niet kan (0 liter per 100 km, onder het absolute nulpunt). */
export function reken(g: Grootheid, waarde: number, van: string, naar: string): number | null {
  if (!Number.isFinite(waarde)) return null;
  const a = vind(g, van), b = vind(g, naar);
  if (g === 'temperatuur') {
    const c = a.f * waarde + a.o!;
    return c < -273.15 - 1e-9 ? null : (c - b.o!) / b.f;
  }
  if (waarde < 0) return null;
  if (g === 'verbruik') {
    if (waarde === 0) return null;
    const kmPerLiter = van === 'l/100 km' ? 100 / waarde : waarde * a.f;
    return naar === 'l/100 km' ? 100 / kmPerLiter : kmPerLiter / b.f;
  }
  return (waarde * a.f) / b.f;
}

// ---------- Huishoudmaten ----------

/** Inhoud in ml van een afgestreken maat. Kop: 250 ml. */
export const MATEN = { ml: 1, tl: 5, el: 15, kop: 250 } as const;
export type Maat = keyof typeof MATEN | 'g';
/** Gram per ml, uit het gewicht van één Amerikaanse kop (236,6 ml) in USDA FoodData Central. */
const KOP_US = 236.5882365;
export const DICHTHEID = { water: 1, bloem: 125 / KOP_US, rijst: 185 / KOP_US, suiker: 200 / KOP_US, zout: 292 / KOP_US } as const;
export type Ingredient = keyof typeof DICHTHEID;

export function huishoud(ingredient: Ingredient, waarde: number, van: Maat, naar: Maat): number | null {
  if (!(waarde >= 0) || !Number.isFinite(waarde)) return null;
  const d = DICHTHEID[ingredient];
  const ml = van === 'g' ? waarde / d : waarde * MATEN[van];
  return naar === 'g' ? ml * d : ml / MATEN[naar];
}
