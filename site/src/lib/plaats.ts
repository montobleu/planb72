// Gedeelde plaatskeuze voor de hulpmiddelen: positie van het toestel, een stad uit een korte lijst of met de hand.
// De laatste plaats blijft op dit toestel bewaard en geldt voor alle hulpmiddelen. Het invoerveld staat in
// components/PlaatsKeuze.astro.
import { bewaar, bewaardePositie, lees, positie } from './app';
import { PLAATSEN, TIJDZONES, type PlaatsRij } from './plaatsen-data';
import type { Taal } from '../i18n/talen';

export type Plaats = { lat: number; lon: number; soort: 'gps' | 'stad' | 'hand'; /** volgnummer als sleutel "land|Engelse naam" */ stad?: string; tz: string };
const NAAMVELD: Record<Taal, 1 | 2 | 3 | 4> = { nl: 1, fr: 2, de: 3, en: 4 };

export const stadSleutel = (r: PlaatsRij) => `${r[0]}|${r[4]}`;
export const stadNaam = (r: PlaatsRij, taal: Taal) => r[NAAMVELD[taal]];
export const toestelTijdzone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Brussels';

export function vanStad(sleutel: string): Plaats | null {
  const r = PLAATSEN.find((x) => stadSleutel(x) === sleutel);
  return r ? { lat: r[5], lon: r[6], soort: 'stad', stad: sleutel, tz: r[7] ?? TIJDZONES[r[0]] } : null;
}
/** Buiten de lijst kennen we de tijdzone van een plaats niet: dan geldt de klok van het toestel. */
export const vanCoordinaten = (lat: number, lon: number, soort: 'gps' | 'hand'): Plaats => ({ lat, lon, soort, tz: toestelTijdzone() });

/** De laatst gekozen plaats; anders de positie die elders in de app bewaard is; anders Brussel. */
export function laatstePlaats(): Plaats {
  const p = lees<Plaats | null>('plaats', null);
  if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180) {
    if (p.soort === 'stad') { const s = p.stad && vanStad(p.stad); if (s) return s; }
    return { ...vanCoordinaten(p.lat, p.lon, p.soort === 'gps' ? 'gps' : 'hand') };
  }
  const oud = bewaardePositie();
  return oud ? vanCoordinaten(oud.lat, oud.lon, 'gps') : vanStad('BE|Brussels')!;
}
export const bewaarPlaats = (p: Plaats) => bewaar('plaats', p);

/** Positie van het toestel, of null. */
export async function toestelPlaats(): Promise<(Plaats & { nauwkeurig: number }) | null> {
  const p = await positie();
  return p && { ...vanCoordinaten(p.coords.latitude, p.coords.longitude, 'gps'), nauwkeurig: p.coords.accuracy };
}

export const PLAATS_EVENT = 'pb72-plaats';
/** Roept op bij de eerste plaats en bij elke wijziging in het keuzeveld. */
export function volgPlaats(f: (p: Plaats) => void) {
  document.addEventListener(PLAATS_EVENT, (e) => f((e as CustomEvent<Plaats>).detail));
  f(laatstePlaats());
}
