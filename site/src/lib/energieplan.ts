// Energieplanner: hoelang bronnen volstaan. Alle formules staan ook op de pagina.
//   verbruik per dag (Wh) = watt x uren per dag x aantal
//   bruikbaar (Wh)        = capaciteit x bruikbaar deel x omzetting
//   zon per dag (Wh)      = wattpiek x zonuren per dag x rendement
import ZON from './zonuren.json' with { type: 'json' };

/** Bruikbaar deel van de capaciteit en wat er na de omzetting overblijft. */
export const ACCUS = {
  /** Li-ion in powerbank: van 3,7 V naar 5 V. */
  powerbank: { volt: 3.7, deel: 1, omzetting: 0.85 },
  /** Startbatterij: dieper dan de helft ontladen beschadigt hem. */
  auto: { volt: 12, deel: 0.5, omzetting: 0.85 },
  agm: { volt: 12, deel: 0.5, omzetting: 0.85 },
  lifepo4: { volt: 12.8, deel: 0.9, omzetting: 0.85 },
  /** Draagbaar noodstroomstation, capaciteit in Wh op het etiket. */
  station: { volt: 0, deel: 0.9, omzetting: 0.85 },
  /** Oplaadbare AA (NiMH), gerekend per cel. */
  aa: { volt: 1.2, deel: 1, omzetting: 0.85 },
} as const;
export type AccuSoort = keyof typeof ACCUS;
/** Een bron: capaciteit in mAh (powerbank, AA), Ah (12 V) of Wh (station). */
export type Accu = { soort: AccuSoort; capaciteit: number; aantal: number };

export const EENHEID: Record<AccuSoort, 'mAh' | 'Ah' | 'Wh'> = { powerbank: 'mAh', auto: 'Ah', agm: 'Ah', lifepo4: 'Ah', station: 'Wh', aa: 'mAh' };

/** Capaciteit op het etiket in wattuur. */
export function nominaal(a: Accu): number {
  const { volt } = ACCUS[a.soort];
  const per = EENHEID[a.soort] === 'Wh' ? a.capaciteit : EENHEID[a.soort] === 'mAh' ? (a.capaciteit / 1000) * volt : a.capaciteit * volt;
  return Math.max(0, per * a.aantal);
}
export const bruikbaar = (a: Accu) => nominaal(a) * ACCUS[a.soort].deel * ACCUS[a.soort].omzetting;

export type Toestel = { watt: number; uren: number; aantal: number };
export const perDag = (t: Toestel) => Math.max(0, t.watt * Math.min(24, t.uren) * t.aantal);

/** [sleutel, watt, uren per dag]. Typische waarden; het etiket van het toestel gaat voor. */
export const TOESTELLEN = [
  ['gsm', 5, 3],
  ['radio', 2, 4],
  ['ledlamp', 5, 5],
  ['hoofdlamp', 1, 4],
  ['walkietalkie', 2, 4],
  ['tablet', 10, 3],
  ['laptop', 45, 4],
  ['router', 10, 24],
  ['tv', 80, 3],
  ['ventilator', 40, 8],
  ['koelbox', 45, 10],
  ['koelkast', 100, 8],
  ['cv', 100, 8],
  ['cpap', 40, 8],
  ['zuurstof', 350, 24],
  ['waterkoker', 2000, 0.25],
] as const;
export type ToestelId = (typeof TOESTELLEN)[number][0];

/** Deel van de zonne-instraling op het paneel dat als stroom overblijft (warmte, vuil, regelaar, kabels, laden). */
export const RENDEMENT_ZON = 0.75;
export type Zonneplek = keyof typeof ZON.plekken;
export const ZONNEPLEKKEN = Object.keys(ZON.plekken) as Zonneplek[];
/** Gemiddeld aantal volle zonuren per dag op een goed gericht paneel (kWh/m² per dag), maand 1 tot 12. */
export const zonuren = (plek: Zonneplek, maand: number) => ZON.plekken[plek][maand - 1];
export const zonPerDag = (wattpiek: number, plek: Zonneplek, maand: number) => Math.max(0, wattpiek) * zonuren(plek, maand) * RENDEMENT_ZON;

export function bereken(toestellen: Toestel[], accus: Accu[], zonWh: number) {
  const verbruik = toestellen.reduce((s, t) => s + perDag(t), 0);
  const voorraad = accus.reduce((s, a) => s + bruikbaar(a), 0);
  const netto = verbruik - zonWh;
  // Dekt de zon het verbruik, dan is er geen einde (gemiddeld over de maand).
  const dagen = verbruik <= 0 ? null : netto <= 0 ? Infinity : voorraad / netto;
  return { verbruik, voorraad, zonWh, dagen, piek: Math.max(0, ...toestellen.map((t) => t.watt * t.aantal)) };
}

/** Uren dat een generator draait op de brandstof die er is. */
export const generatorUren = (liter: number, literPerUur: number) => (literPerUur > 0 ? Math.max(0, liter) / literPerUur : 0);
