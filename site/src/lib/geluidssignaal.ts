// Noodsignalen met geluid: eerst een schema (los van het toestel te testen), dan de klank in een buffer.
// Eén volledige cyclus, pauze inbegrepen, komt in één buffer die de browser zelf herhaalt. Zo blijft het ritme
// juist, ook als het scherm dooft en timers vertraagd worden.

export type Klank = 'fluit' | 'sirene';
export type Ritme = 'drie' | 'alpen' | 'sos' | 'antwoord';
export type Stuk = { begin: number; duur: number };
export type Cyclus = { stukken: Stuk[]; lengte: number };

/** Tijden in seconden. */
export function cyclus(ritme: Ritme): Cyclus {
  const reeks = (n: number, om: number, duur: number): Stuk[] => Array.from({ length: n }, (_, i) => ({ begin: i * om, duur }));
  // Drie signalen, pauze, opnieuw.
  if (ritme === 'drie') return { stukken: reeks(3, 3, 2), lengte: 30 };
  // Alpien noodsignaal: elke tien seconden, een minuut lang; dan een minuut stilte.
  if (ritme === 'alpen') return { stukken: reeks(6, 10, 2), lengte: 120 };
  // Antwoord: elke twintig seconden, een minuut lang; dan een minuut stilte.
  if (ritme === 'antwoord') return { stukken: reeks(3, 20, 2), lengte: 120 };
  // SOS als één teken (ITU-R M.1677): punt 1, streep 3, tussenruimte 1, tussen letters 3 eenheden.
  const E = 0.2, stukken: Stuk[] = [];
  let t = 0;
  ['...', '---', '...'].forEach((letter, i) => {
    if (i) t += 2 * E;
    for (const c of letter) { const duur = (c === '.' ? 1 : 3) * E; stukken.push({ begin: t, duur }); t += duur + E; }
  });
  return { stukken, lengte: 10 };
}

/** Is er geluid op tijdstip t (seconden sinds de start)? En hoelang duurt dit stuk of deze stilte nog? */
export function stand(c: Cyclus, t: number): { aan: boolean; rest: number; nummer: number } {
  const p = ((t % c.lengte) + c.lengte) % c.lengte;
  for (let i = 0; i < c.stukken.length; i++) {
    const s = c.stukken[i];
    if (p < s.begin) return { aan: false, rest: s.begin - p, nummer: i };
    if (p < s.begin + s.duur) return { aan: true, rest: s.begin + s.duur - p, nummer: i + 1 };
  }
  return { aan: false, rest: c.lengte - p, nummer: c.stukken.length };
}

const FLUIT = 3000;
/** Vult een buffer met één cyclus. De boventonen maken de toon beter hoorbaar op kleine luidsprekers. */
export function vul(data: Float32Array, frequentie: number, c: Cyclus, klank: Klank): void {
  data.fill(0);
  const rand = 0.008 * frequentie; // zacht begin en einde, tegen het klikken
  for (const s of c.stukken) {
    const n0 = Math.round(s.begin * frequentie), n = Math.round(s.duur * frequentie);
    let fase = 0;
    for (let i = 0; i < n && n0 + i < data.length; i++) {
      const t = i / frequentie;
      // Sirene: één keer per seconde op en neer tussen 1,2 en 3,2 kHz. Fluit: 3 kHz met lichte trilling, zoals een fluitje met erwt.
      const f = klank === 'sirene' ? 2200 - 1000 * Math.cos(2 * Math.PI * t) : FLUIT + 60 * Math.sin(2 * Math.PI * 30 * t);
      fase += (2 * Math.PI * f) / frequentie;
      const omhullende = Math.min(1, i / rand, (n - 1 - i) / rand);
      data[n0 + i] = Math.max(0, omhullende) * (0.82 * Math.sin(fase) + 0.18 * Math.sin(2 * fase));
    }
  }
}
