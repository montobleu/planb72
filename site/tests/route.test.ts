// @ts-nocheck: draait met node --test; de types van node zitten niet in dit project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bereken, maakGeheugen, maakRaster } from '../src/lib/route.ts';
import { K, AUTO, FIETS, VOET, ROTONDE } from '../src/lib/routegraaf.ts';
import { AANWIJZINGEN } from '../src/i18n/tools/route-aanwijzingen.ts';
import { ROUTE } from '../src/i18n/tools/route.ts';

const ALLES = VOET | FIETS | AUTO;
const TALEN = ['nl', 'fr', 'de', 'en'] as const;

/** Klein netwerk in de vorm die voegSamen() oplevert. Knopen in 1e-5 graad vanaf 4,4 O 51,2 N. */
function netwerk(knopen: [number, number][], randen: { a: number; b: number; klasse: number; naam?: string; vlag?: number }[]) {
  const n = knopen.length, e = randen.length;
  const namen = ['', ...new Set(randen.map((r) => r.naam).filter(Boolean))] as string[];
  const g = {
    regios: ['t'], n, e, namen,
    x: Int32Array.from(knopen, (k) => 440000 + k[0]), y: Int32Array.from(knopen, (k) => 5120000 + k[1]),
    a: Uint32Array.from(randen, (r) => r.a), b: Uint32Array.from(randen, (r) => r.b),
    lengte: Float32Array.from(randen, (r) => Math.hypot((knopen[r.a][0] - knopen[r.b][0]) * 0.627, knopen[r.a][1] - knopen[r.b][1]) * 1.113),
    klasse: Uint8Array.from(randen, (r) => r.klasse), vlag: Uint8Array.from(randen, (r) => r.vlag ?? ALLES),
    snelheid: new Uint8Array(e), naam: Uint32Array.from(randen, (r) => (r.naam ? namen.indexOf(r.naam) : 0)),
    vormStart: new Uint32Array(e + 1), vormX: new Int32Array(0), vormY: new Int32Array(0), blok: new Uint8Array(n),
    buurStart: new Uint32Array(n + 1), buur: new Uint32Array(2 * e),
  };
  const buren = knopen.map((_, i) => randen.flatMap((r, k) => (r.a === i || r.b === i ? [k] : [])));
  let v = 0;
  buren.forEach((b, i) => { g.buurStart[i] = v; for (const k of b) g.buur[v++] = k; });
  g.buurStart[n] = v;
  return g;
}
const punt = (x: number, y: number) => ({ lon: 4.4 + x / 1e5, lat: 51.2 + y / 1e5 });

// Naar het noorden over de Kerkstraat, rechtsaf een fietspad op, een rotonde, dan een weg met richtingbord.
const g = netwerk(
  [[0, 0], [0, 500], [600, 500], [640, 540], [680, 500], [1400, 500], [640, 900]],
  [
    { a: 0, b: 1, klasse: K.residential, naam: 'Kerkstraat' },
    { a: 1, b: 2, klasse: K.cycleway },
    { a: 2, b: 3, klasse: K.tertiary, vlag: ALLES | ROTONDE },
    { a: 3, b: 4, klasse: K.tertiary, vlag: ALLES | ROTONDE },
    { a: 4, b: 5, klasse: K.tertiary, naam: 'richting Gent|Gent/Brugge' },
    { a: 3, b: 6, klasse: K.residential, naam: 'Zijstraat' },
  ],
);
const reken = (van: ReturnType<typeof punt>, naar: ReturnType<typeof punt>, taal: (typeof TALEN)[number]) =>
  bereken(g as any, maakRaster(g as any), maakGeheugen(g as any), van, naar, 'fiets', AANWIJZINGEN[taal]);

test('aanwijzingen per taal: straatnaam, weg zonder naam, rotonde en richtingbord', () => {
  const stappen = Object.fromEntries(TALEN.map((l) => [l, (reken(punt(0, 10), punt(1390, 500), l) as any).stappen.map((s: any) => s.tekst)]));
  assert.deepEqual(stappen, {
    nl: ['Vertrek via Kerkstraat richting het noorden', 'Sla rechtsaf naar het fietspad', 'Neem op de rotonde de 2e afslag richting Gent, Brugge', 'Aankomst bij B'],
    fr: ['Partez par Kerkstraat vers le nord', 'Tournez à droite sur la piste cyclable', 'Au rond-point, prenez la 2e sortie direction Gent, Brugge', 'Arrivée au point B'],
    de: ['Start über Kerkstraat in Richtung Norden', 'Rechts abbiegen auf den Radweg', 'Im Kreisverkehr die 2. Ausfahrt in Richtung Gent, Brugge nehmen', 'Ankunft bei B'],
    en: ['Start on Kerkstraat heading north', 'Turn right onto the cycle path', 'At the roundabout, take the 2nd exit towards Gent, Brugge', 'Arrive at B'],
  });
});

test('foutmelding in de taal van de pagina', () => {
  for (const l of TALEN) assert.deepEqual(reken(punt(0, 10), punt(90000, 90000), l), { fout: AANWIJZINGEN[l].fout.geenWeg('B') });
});

test('geen Nederlandse resten: elke tekst verschilt van de brontaal of is bewust gelijk', () => {
  // Woorden die in beide talen hetzelfde zijn.
  const gelijk = new Set(['Route', 'Auto', 'AED', 'Dorf', 'Start', 'west']);
  const loop = (bron: any, doel: any, pad: string) => {
    if (typeof bron === 'function') return;
    if (typeof bron === 'object') { for (const k of Object.keys(bron)) loop(bron[k], doel[k], `${pad}.${k}`); return; }
    assert.equal(typeof doel, 'string', `${pad} ontbreekt`);
    if (!gelijk.has(bron)) assert.notEqual(doel, bron, pad);
  };
  for (const l of ['fr', 'de', 'en'] as const) { loop(ROUTE.nl, ROUTE[l], `ROUTE.${l}`); loop(AANWIJZINGEN.nl, AANWIJZINGEN[l], `AANWIJZINGEN.${l}`); }
});
