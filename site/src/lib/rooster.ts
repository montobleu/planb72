// Waakbeurten eerlijk verdelen: ieder evenveel minuten, de nacht gelijk gespreid, rust tussen twee beurten.

export type Vraag = {
  personen: string[];
  /** Minuten sinds middernacht van de eerste dag. */
  start: number;
  /** Totale duur in minuten. */
  duur: number;
  /** Lengte van een beurt in minuten. */
  beurt: number;
  /** Hoeveel personen tegelijk waken. */
  samen: number;
  /** Aantal dagen met hetzelfde venster; de verdeling telt door. */
  dagen?: number;
};
export type Beurt = { van: number; tot: number; wie: number[] };
export type Totaal = { wie: number; minuten: number; nacht: number; beurten: number };

const DAG = 1440;
/** Nacht voor de verdeling: 0 tot 6 uur, de zwaarste uren om wakker te blijven. */
const NACHT: [number, number] = [0, 360];

/** Hoeveel minuten van [van, tot) vallen tussen 0 en 6 uur. */
export function nachtminuten(van: number, tot: number): number {
  let n = 0;
  for (let d = Math.floor(van / DAG) * DAG; d < tot; d += DAG) n += Math.max(0, Math.min(tot, d + NACHT[1]) - Math.max(van, d + NACHT[0]));
  return n;
}

export function maakRooster(v: Vraag): { beurten: Beurt[]; totalen: Totaal[] } {
  const n = v.personen.length;
  const samen = Math.min(Math.max(1, Math.floor(v.samen)), n);
  const lengte = Math.max(5, Math.floor(v.beurt));
  const totalen: Totaal[] = v.personen.map((_, wie) => ({ wie, minuten: 0, nacht: 0, beurten: 0 }));
  if (!n || !(v.duur > 0)) return { beurten: [], totalen };
  const laatst = new Array<number>(n).fill(-Infinity);
  const beurten: Beurt[] = [];
  const aantalDagen = Math.max(1, Math.floor(v.dagen ?? 1));
  for (let dag = 0, van = v.start; dag < aantalDagen; van += lengte) {
    const einde = v.start + dag * DAG + v.duur;
    if (van >= einde) {
      dag++;
      van = v.start + dag * DAG - lengte;
      continue;
    }
    const tot = Math.min(van + lengte, einde);
    const nacht = nachtminuten(van, tot);
    const wie = totalen
      .map((t) => t.wie)
      // Rust: wie net gewaakt heeft, komt niet meteen opnieuw aan de beurt als er genoeg anderen zijn.
      .filter((w) => n < 2 * samen || laatst[w] !== van)
      .sort((a, b) =>
        totalen[a].minuten - totalen[b].minuten
        // Gelijk aantal minuten: in de nacht eerst wie nog het minst nacht had, overdag net omgekeerd.
        || (nacht ? totalen[a].nacht - totalen[b].nacht : totalen[b].nacht - totalen[a].nacht)
        || laatst[a] - laatst[b]
        || a - b)
      .slice(0, samen)
      .sort((a, b) => a - b);
    for (const w of wie) {
      totalen[w].minuten += tot - van;
      totalen[w].nacht += nacht;
      totalen[w].beurten++;
      laatst[w] = tot;
    }
    beurten.push({ van, tot, wie });
  }
  return { beurten, totalen };
}

/** "22:30" naar minuten sinds middernacht. */
export function minuten(tijd: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(tijd);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
}
export const klok = (min: number) => {
  const m = ((min % DAG) + DAG) % DAG;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
/** Duur van start tot einde; gelijk betekent 24 uur. */
export const tussen = (start: number, einde: number) => ((einde - start + DAG - 1) % DAG) + 1;

/** Lengte van een beurt waarbij iedereen even vaak aan de beurt komt, hoogstens drie uur per keer. */
export function gelijkeBeurt(personen: number, duur: number, samen: number): number {
  if (personen <= samen) return Math.min(duur, 180);
  for (let keer = 1; ; keer++) {
    const lengte = (duur * samen) / (personen * keer);
    if (lengte <= 180 && (personen * keer) % samen === 0) return Math.max(15, Math.ceil(lengte));
  }
}
