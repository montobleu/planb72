// Alles uit data/eigen/ in één klein bestand voor de kaart (lib/eigen.ts). Zonder namen van bijdragers.
import type { EigenLijst } from '../../lib/eigen';

const bestanden = import.meta.glob('../../../../data/eigen/*/*.json', { eager: true, import: 'default' }) as Record<string, { items: any[] }>;

export function GET() {
  const uit: EigenLijst = {};
  for (const [pad, { items }] of Object.entries(bestanden)) {
    const [land, laag] = pad.replace(/\.json$/, '').split('/').slice(-2);
    if (!items.length) continue;
    (uit[land] ??= {})[laag] = items.map(({ actie, id, doel, naam, adres, soort, lat, lon, velden, was, datum, bron }) => ({
      actie, id, doel, naam, adres, soort, lat, lon, velden, was, datum, bewijs: bron?.url,
    }));
  }
  return new Response(JSON.stringify(uit), { headers: { 'Content-Type': 'application/json' } });
}
