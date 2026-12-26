// Meetkunde van de sterrenkaart, los van het canvas (te testen).
// Kaart met het zenit in het midden en de horizon als rand, op gelijke hoogteafstand. De richting waarin je
// kijkt staat onderaan, zoals wanneer je de kaart voor je uit houdt en omhoog kantelt: oost ligt dan links als je naar het zuiden kijkt.
import { horizon, planeet, precesseer, precessie, sterrentijd, PLANETEN, zonHorizon, maanHorizon, type Horizon, type Planeet } from './astronomie.ts';
import { LIJNEN, STERNAMEN, STERREN } from './sterren-data.ts';

const RAD = Math.PI / 180;
export type Plek = { x: number; y: number };

/** Plaats op de kaart: straal 1 is de horizon, x naar rechts en y naar beneden. */
export function projecteer(h: Horizon, kijk: number): Plek {
  const r = (90 - h.hoogte) / 90, a = (h.azimut - kijk) * RAD;
  return { x: r * Math.sin(a), y: r * Math.cos(a) };
}
/** Windstreek op de rand van de kaart. */
export const opRand = (azimut: number, kijk: number, r = 1): Plek => ({ x: r * Math.sin((azimut - kijk) * RAD), y: r * Math.cos((azimut - kijk) * RAD) });

export type Hemel = { sterren: Horizon[]; planeten: { id: Planeet; plek: Horizon; magnitude: number }[]; zon: Horizon; maan: Horizon };
export function hemel(ms: number, lat: number, lon: number): Hemel {
  const m = precessie(ms), lst = sterrentijd(ms, lon), sterren: Horizon[] = [];
  for (let i = 0; i < STERREN.length; i += 3) sterren.push(horizon(precesseer(m, STERREN[i], STERREN[i + 1]), lat, lst));
  return {
    sterren,
    planeten: PLANETEN.map((id) => { const p = planeet(id, ms); return { id, plek: horizon(p, lat, lst), magnitude: p.magnitude }; }),
    zon: zonHorizon(ms, lat, lon),
    maan: maanHorizon(ms, lat, lon),
  };
}

export const STER = Object.fromEntries(Object.entries(STERNAMEN).map(([i, n]) => [n, Number(i)])) as Record<string, number>;
export const magnitude = (i: number) => STERREN[i * 3 + 2];

/** Middelpunt van een sterrenbeeld op de kaart, of null als minder dan de helft boven de horizon staat. */
export function midden(beeld: string, h: Hemel, kijk: number): Plek | null {
  const punten = [...new Set(LIJNEN[beeld].flat())], boven = punten.filter((i) => h.sterren[i].hoogte > 0);
  if (boven.length * 2 < punten.length) return null;
  const p = boven.map((i) => projecteer(h.sterren[i], kijk));
  return { x: p.reduce((a, b) => a + b.x, 0) / p.length, y: p.reduce((a, b) => a + b.y, 0) / p.length };
}
/** Volgorde waarin namen een plaats krijgen: eerst de beelden waarmee je de weg vindt. */
export const VOORRANG = ['UMa', 'Cas', 'Cru', 'Ori', 'UMi', 'Cyg', 'Leo', 'Lyr', 'Sco', 'Gem', 'Tau', 'Boo', 'Peg', 'Aql', 'Cen', 'CMa', 'Aur', 'And', 'Per', 'Vir'];
export { LIJNEN, STERNAMEN, STERREN };
