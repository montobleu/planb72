// Beslishulp water zuiveren. Zelfde bronnen en waarden als de gids over drinkwater (content/gidsen/water.md):
// CDC (How to Make Water Safe in an Emergency), EPA, Ready.gov, WHO/WEDC.

export const SOORTEN = ['helder', 'troebel', 'rivier', 'regen', 'zwembad', 'zout', 'overstroming', 'chemisch', 'straling'] as const;
export type Soort = (typeof SOORTEN)[number];
export const MIDDELEN = ['vuur', 'bleek', 'dioxide', 'tablet', 'filter', 'zon', 'uv'] as const;
export type Middel = (typeof MIDDELEN)[number];
export type Methode = 'koken' | 'filterEnOntsmetten' | 'dioxide' | 'bleek' | 'tablet' | 'zon' | 'uv' | 'filterAlleen' | 'distilleren';

export type Advies = {
  /** drinkbaar na behandelen, alleen voor wassen en doorspoelen, of helemaal niet bruikbaar */
  oordeel: 'behandelen' | 'distilleren' | 'sanitair' | 'niet';
  /** Eerst helder maken (bezinken, zeven). */
  helderMaken: boolean;
  /** Methodes in volgorde van voorkeur. */
  methodes: Methode[];
  /** Dubbele hoeveelheid bleekmiddel als het water troebel of gekleurd blijft. */
  dubbel: boolean;
};

export function advies(soort: Soort, middelen: readonly Middel[]): Advies {
  const heeft = (m: Middel) => middelen.includes(m);
  const niets = { helderMaken: false, methodes: [], dubbel: false };
  if (soort === 'regen' || soort === 'zwembad') return { oordeel: 'sanitair', ...niets };
  if (soort === 'chemisch' || soort === 'straling' || soort === 'overstroming') return { oordeel: 'niet', ...niets };
  if (soort === 'zout') return { oordeel: 'distilleren', ...niets, methodes: heeft('vuur') ? ['distilleren'] : [] };
  const chemie = heeft('bleek') || heeft('dioxide') || heeft('tablet');
  const methodes: Methode[] = [];
  if (heeft('vuur')) methodes.push('koken');
  if (heeft('filter') && chemie) methodes.push('filterEnOntsmetten');
  if (heeft('dioxide')) methodes.push('dioxide');
  if (heeft('bleek')) methodes.push('bleek');
  if (heeft('tablet')) methodes.push('tablet');
  if (heeft('zon')) methodes.push('zon');
  if (heeft('uv')) methodes.push('uv');
  if (heeft('filter') && !chemie) methodes.push('filterAlleen');
  return { oordeel: 'behandelen', helderMaken: soort !== 'helder', methodes, dubbel: soort === 'troebel' };
}

/** Sterktes waarvoor de bron een hoeveelheid geeft: 1 procent, en 5 tot 9 procent. Daartussen en daarbuiten: geen antwoord. */
export function druppelsPerLiter(procent: number): number | null {
  if (procent === 1) return 10;
  if (procent >= 5 && procent <= 9) return 2;
  return null;
}
/** De tabel van de bron loopt tot 5 gallon (19 liter); grotere hoeveelheden behandel je in delen. */
export const MAX_LITER = 20;
const ML_PER_DRUPPEL = 0.05;

export type Dosis = { druppels: number; ml: number; wacht: 30; herhaal: 15 };

/** Hoeveelheid bleekmiddel, of de reden waarom er geen is. */
export function bleekmiddel(liter: number, procent: number, dubbel: boolean): Dosis | 'sterkte' | 'volume' {
  const per = druppelsPerLiter(procent);
  if (per === null) return 'sterkte';
  if (!(liter > 0) || liter > MAX_LITER) return 'volume';
  // Marge voor afronding van kommagetallen, dan naar boven op een hele druppel.
  const druppels = Math.ceil(liter * per * (dubbel ? 2 : 1) - 1e-9);
  return { druppels, ml: Math.round(druppels * ML_PER_DRUPPEL * 100) / 100, wacht: 30, herhaal: 15 };
}

/** Kooktijd in minuten. De gids houdt 5 minuten aan; met weinig brandstof geldt het minimum van de CDC. */
export const kooktijd = (hoogte: number, zuinig: boolean) => (zuinig ? (hoogte > 2000 ? 3 : 1) : 5);
