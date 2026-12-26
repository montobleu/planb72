// De situaties ("Wat nu?") in hun groepen. Bouwt niet als een situatie nergens of twee keer staat.
import { inhoud, type Item } from './inhoud';
import { SITUATIEGROEPEN } from '../i18n/menu';
import type { Taal } from '../i18n/talen';

export type Groep = keyof typeof SITUATIEGROEPEN;

export async function situatieGroepen(taal: Taal): Promise<{ groep: Groep; items: Item[] }[]> {
  const alle = await inhoud('scenarios', taal);
  const ids = Object.values(SITUATIEGROEPEN).flat() as string[];
  const fout = [...alle.filter((s) => ids.filter((x) => x === s.id).length !== 1).map((s) => s.id), ...ids.filter((x) => !alle.some((s) => s.id === x))];
  if (fout.length) throw new Error(`Situaties niet (of dubbel) ingedeeld in i18n/menu.ts: ${fout.join(', ')}`);
  return Object.entries(SITUATIEGROEPEN).map(([groep, lijst]) => ({ groep: groep as Groep, items: lijst.map((id) => alle.find((s) => s.id === id)!) }));
}
