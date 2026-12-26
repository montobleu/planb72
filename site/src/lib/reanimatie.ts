// Het ritme van een reanimatie als reeks tijdstippen, los van geluid en scherm.
// Tempo en verhoudingen: ERC Guidelines 2025 (100 tot 120 per minuut; 30:2; kinderen eerst 5 beademingen;
// 15:2 voor wie daarin opgeleid is); beademing 1 seconde, onderbreking korter dan 10 seconden.

export const TEMPO = { min: 100, max: 120, standaard: 110 } as const;
/** Wissel van hulpverlener (seconden). */
export const WISSEL = 120;
/** Duur van één beademing en de tijd tussen het begin van twee beademingen (seconden). */
export const ADEM = { duur: 1, stap: 2, aanloop: 1 } as const;

export type Stand = '30:2' | '15:2' | 'alleen';
export type Instelling = { tempo: number; stand: Stand; kind: boolean };
export type Slag = {
  /** Seconden sinds de start. */
  t: number;
  soort: 'druk' | 'adem';
  /** Volgnummer binnen de reeks, vanaf 1. */
  nr: number;
  /** Aantal in deze reeks (0 = doorlopend). */
  van: number;
};

export const tempoVan = (t: number) => Math.min(TEMPO.max, Math.max(TEMPO.min, Math.round(t) || TEMPO.standaard));

/** Duur van een blok van n beademingen, tot de eerste compressie erna. */
export const ademBlok = (n: number) => ADEM.aanloop + n * ADEM.stap;

/**
 * Oneindige reeks slagen vanaf t = begin. Elke tijd wordt uit het blokbegin berekend, zodat afrondingen niet optellen.
 * `vanaf` telt verder in de lopende reeks compressies (na een ander tempo).
 */
export function* slagen(inst: Instelling, begin = 0, metStart = true, vanaf = 1): Generator<Slag> {
  const stap = 60 / tempoVan(inst.tempo);
  let t = begin;
  if (metStart && inst.kind && inst.stand !== 'alleen') {
    for (let i = 0; i < 5; i++) yield { t: t + i * ADEM.stap, soort: 'adem', nr: i + 1, van: 5 };
    t += 5 * ADEM.stap;
  }
  if (inst.stand === 'alleen') {
    for (let i = 0; ; i++) yield { t: t + i * stap, soort: 'druk', nr: vanaf + i, van: 0 };
  }
  const n = inst.stand === '15:2' ? 15 : 30;
  for (let eerste = vanaf <= n ? vanaf : 1; ; eerste = 1) {
    for (let nr = eerste; nr <= n; nr++) yield { t: t + (nr - eerste) * stap, soort: 'druk', nr, van: n };
    t += (n - eerste) * stap;
    for (let i = 0; i < 2; i++) yield { t: t + ADEM.aanloop + i * ADEM.stap, soort: 'adem', nr: i + 1, van: 2 };
    t += ademBlok(2);
  }
}

/** Hoeveelste wissel geldt op dit moment (0 = nog geen). */
export const wisselNr = (sec: number) => Math.floor(sec / WISSEL);

/**
 * Zet één slag klaar op de klok van de Web Audio API. `t` is de tijd van de context (AudioContext of OfflineAudioContext).
 * Compressie: korte harde tik, de eerste van een reeks hoger. Beademing: aanzwellende toon van 1 seconde.
 */
export function planGeluid(ctx: BaseAudioContext, uit: AudioNode, slag: Slag, t: number): AudioScheduledSourceNode {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.connect(g).connect(uit);
  if (slag.soort === 'druk') {
    o.type = 'square';
    o.frequency.setValueAtTime(slag.nr === 1 ? 1320 : 880, t);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    o.start(t);
    o.stop(t + 0.08);
  } else {
    o.type = 'sine';
    o.frequency.setValueAtTime(330, t);
    o.frequency.linearRampToValueAtTime(495, t + ADEM.duur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.7, t + 0.25);
    g.gain.setValueAtTime(0.7, t + ADEM.duur - 0.15);
    g.gain.linearRampToValueAtTime(0.0001, t + ADEM.duur);
    o.start(t);
    o.stop(t + ADEM.duur + 0.02);
  }
  return o;
}
