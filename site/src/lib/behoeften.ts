// De gidsen per behoefte. Bouwt niet als een gids nergens of twee keer staat, of als een verwijzing niet bestaat.
import { inhoud, type Item } from './inhoud';
import { BEHOEFTEN, BEHOEFTE_IDS, type Behoefte } from '../i18n/behoeften';
import type { Taal } from '../i18n/talen';

export const behoefteVan = (gids: string) => BEHOEFTE_IDS.find((b) => (BEHOEFTEN[b].gidsen as readonly string[]).includes(gids))!;

export async function perBehoefte(taal: Taal): Promise<{ id: Behoefte; gidsen: Item[]; eerstehulp: Item[]; situaties: Item[] }[]> {
  const [g, e, s] = await Promise.all([inhoud('gidsen', taal), inhoud('eerstehulp', taal), inhoud('scenarios', taal)]);
  const ids = BEHOEFTE_IDS.flatMap((b) => [...BEHOEFTEN[b].gidsen]) as string[];
  const fout = g.filter((x) => ids.filter((i) => i === x.id).length !== 1).map((x) => x.id);
  const zoek = (lijst: Item[], paden: readonly string[]) => paden.flatMap((id) => {
    const x = lijst.find((i) => i.id === id);
    if (!x) fout.push(id);
    return x ? [x] : [];
  });
  const uit = BEHOEFTE_IDS.map((id) => ({ id, gidsen: zoek(g, BEHOEFTEN[id].gidsen), eerstehulp: zoek(e, BEHOEFTEN[id].eerstehulp), situaties: zoek(s, BEHOEFTEN[id].situaties) }));
  if (fout.length) throw new Error(`Niet, dubbel of verkeerd ingedeeld in i18n/behoeften.ts: ${fout.join(', ')}`);
  return uit;
}
