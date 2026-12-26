// Rekenen met hoogtegegevens, zonder DOM en zonder kaart: tegelcoördinaten, hoogte op een punt,
// hoger terrein in de buurt, en de keuze van hoogtelijnen en kleuren voor wat in beeld is.
// Test: site/tests/hoogte.test.ts.

export type Hoogtetegel = { width: number; height: number; data: ArrayLike<number> };

/** Tegel (x, y) en plaats binnen de tegel (0..1) voor een punt op zoom z. */
export function tegelVan(lon: number, lat: number, z: number) {
  const n = 2 ** z;
  const fx = ((lon + 180) / 360) * n;
  const s = Math.sin((lat * Math.PI) / 180);
  const fy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
  const x = Math.min(n - 1, Math.max(0, Math.floor(fx)));
  const y = Math.min(n - 1, Math.max(0, Math.floor(fy)));
  return { x, y, u: fx - x, v: fy - y };
}

/** Hoogte uit een terrarium-pixel. */
export const uitTerrarium = (r: number, g: number, b: number) => r * 256 + g + b / 256 - 32768;

/** Bilineair tussen de vier dichtste pixels; aan de rand van de tegel de randpixel. */
export function hoogteIn(t: Hoogtetegel, u: number, v: number): number {
  const px = Math.min(t.width - 1, Math.max(0, u * t.width - 0.5));
  const py = Math.min(t.height - 1, Math.max(0, v * t.height - 0.5));
  const x0 = Math.floor(px), y0 = Math.floor(py);
  const x1 = Math.min(t.width - 1, x0 + 1), y1 = Math.min(t.height - 1, y0 + 1);
  const dx = px - x0, dy = py - y0;
  const h = (x: number, y: number) => Number(t.data[y * t.width + x]);
  return (h(x0, y0) * (1 - dx) + h(x1, y0) * dx) * (1 - dy) + (h(x0, y1) * (1 - dx) + h(x1, y1) * dx) * dy;
}

/** Een punt op dx meter oost en dy meter noord van een ander punt (korte afstanden). */
export function verplaats(lon: number, lat: number, dx: number, dy: number): [number, number] {
  return [lon + dx / (111320 * Math.cos((lat * Math.PI) / 180)), lat + dy / 111320];
}

export type Hoger = { hoogte: number; lon: number; lat: number; afstand: number };

/**
 * Hoger terrein rond een punt: de dichtstbijzijnde plek die minstens `winst` meter hoger ligt, en de
 * hoogste plek binnen de straal. Elke waarde is het gemiddelde van vijf punten, zodat één boom of
 * dak niet als heuvel telt. `hoogteOp` geeft null waar geen gegevens zijn.
 */
export function zoekHoger(
  lon: number, lat: number, hoogteOp: (lon: number, lat: number) => number | null,
  { straal = 3000, stap = 50, winst = 5 } = {},
): { hier: number; dichtst: Hoger | null; hoogste: Hoger | null } | null {
  const hier = hoogteOp(lon, lat);
  if (hier === null) return null;
  const n = Math.floor(straal / stap);
  let dichtst: Hoger | null = null;
  let hoogste: Hoger | null = null;
  for (let j = -n; j <= n; j++) {
    for (let i = -n; i <= n; i++) {
      const dx = i * stap, dy = j * stap;
      const afstand = Math.hypot(dx, dy);
      if (afstand > straal || afstand === 0) continue;
      const [plon, plat] = verplaats(lon, lat, dx, dy);
      let som = 0, geldig = true;
      for (const [ox, oy] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]) {
        const h = hoogteOp(...verplaats(plon, plat, ox, oy));
        if (h === null) { geldig = false; break; }
        som += h;
      }
      if (!geldig) continue;
      const plek = { hoogte: som / 5, lon: plon, lat: plat, afstand };
      if (!hoogste || plek.hoogte > hoogste.hoogte) hoogste = plek;
      if (plek.hoogte >= hier + winst && (!dichtst || afstand < dichtst.afstand)) dichtst = plek;
    }
  }
  if (hoogste && hoogste.hoogte <= hier) hoogste = null;
  return { hier, dichtst, hoogste };
}

/** Laagste en hoogste waarde in beeld, zonder de uiterste 2 procent (kranen, putten, ruis). */
export function bereik(waarden: number[]): [number, number] | null {
  const w = waarden.filter(Number.isFinite).sort((a, b) => a - b);
  if (w.length < 5) return null;
  const op = (f: number) => w[Math.round(f * (w.length - 1))];
  return [op(0.02), op(0.98)];
}

const STAPPEN = [1, 2, 5, 10, 20, 50, 100, 200];
/** Afstand tussen hoogtelijnen: zo klein mogelijk, met hoogstens ongeveer 25 lijnen in beeld. */
export function kiesInterval(verschil: number, zoom: number): number {
  // Ver uitgezoomd zijn lijnen om de meter één waas, ook in vlak land.
  const minst = zoom >= 13.5 ? 1 : zoom >= 12 ? 2 : zoom >= 10.5 ? 5 : zoom >= 9 ? 10 : 50;
  return STAPPEN.find((s) => s >= minst && verschil / s <= 25) ?? 200;
}

/** Kleuren van laag naar hoog; ook in de legende. Ook bij kleurenblindheid van laag naar hoog te volgen. */
export const HOOGTEKLEUREN = ['#24508f', '#2f8f9d', '#8dbb6b', '#e8cf6a', '#c8713a'];

/** Stops (hoogte, kleur) over het bereik in beeld; minstens 4 m breed, zodat vlak land geen ruis toont. */
export function kleurstops([laag, hoog]: [number, number]): [number, string][] {
  const breed = Math.max(4, hoog - laag);
  const begin = laag - (breed - (hoog - laag)) / 2;
  return HOOGTEKLEUREN.map((k, i) => [Math.round((begin + (breed * i) / (HOOGTEKLEUREN.length - 1)) * 10) / 10, k]);
}
