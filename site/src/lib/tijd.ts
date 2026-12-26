// Plaatselijke tijd in een tijdzone, met zomertijd, via de tijdzonetabel van de browser (werkt offline).

const opmaak = new Map<string, Intl.DateTimeFormat>();
function formaat(tz: string) {
  let f = opmaak.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    opmaak.set(tz, f);
  }
  return f;
}

export type Klok = { jaar: number; maand: number; dag: number; uur: number; minuut: number };

/** De klok en kalender in een tijdzone op een tijdstip. */
export function klok(ms: number, tz: string): Klok {
  const d: Record<string, number> = {};
  for (const p of formaat(tz).formatToParts(ms)) if (p.type !== 'literal') d[p.type] = Number(p.value);
  return { jaar: d.year, maand: d.month, dag: d.day, uur: d.hour, minuut: d.minute };
}

/** Verschil met UTC in ms (zomer: +2 uur in België). */
export function verschuiving(ms: number, tz: string): number {
  const k = klok(ms, tz);
  return Date.UTC(k.jaar, k.maand - 1, k.dag, k.uur, k.minuut) - Math.floor(ms / 60000) * 60000;
}

/** Tijdstip van een plaatselijke klokstand. Bestaat die niet (overgang naar zomertijd), dan het eerste moment erna. */
export function tijdstip(jaar: number, maand: number, dag: number, uur: number, minuut: number, tz: string): number {
  const alsUtc = Date.UTC(jaar, maand - 1, dag, uur, minuut);
  const voor = verschuiving(alsUtc - 86400000, tz), na = verschuiving(alsUtc + 86400000, tz);
  for (const o of [voor, na]) if (verschuiving(alsUtc - o, tz) === o) return alsUtc - o;
  return alsUtc - voor;
}

/** Begin en einde van een plaatselijke kalenderdag. */
export function dagGrenzen(jaar: number, maand: number, dag: number, tz: string): [number, number] {
  const volgende = new Date(Date.UTC(jaar, maand - 1, dag + 1));
  return [tijdstip(jaar, maand, dag, 0, 0, tz), tijdstip(volgende.getUTCFullYear(), volgende.getUTCMonth() + 1, volgende.getUTCDate(), 0, 0, tz)];
}

/** Kalenderdag n dagen verder. */
export function dagErbij(jaar: number, maand: number, dag: number, n: number): [number, number, number] {
  const d = new Date(Date.UTC(jaar, maand - 1, dag + n));
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
}

const twee = (n: number) => String(n).padStart(2, '0');
/** Uur en minuut, afgerond op de dichtstbijzijnde minuut. */
export function uurMinuut(ms: number, tz: string): string {
  const k = klok(ms + 30000, tz);
  return `${twee(k.uur)}:${twee(k.minuut)}`;
}
export const datumWaarde = (k: Pick<Klok, 'jaar' | 'maand' | 'dag'>) => `${k.jaar}-${twee(k.maand)}-${twee(k.dag)}`;
