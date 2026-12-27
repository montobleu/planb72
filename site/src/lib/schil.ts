// De apps voor iOS en Android (apps/) tonen dezelfde pagina's als de website, maar bewaren kaarten, routes,
// lagen en naslagwerken in de opslag van de app in plaats van in de browser. De schil (apps/schil/) zet
// daarvoor `pb72Schil` klaar vóór de pagina start. Op de website en via het startprogramma is die er niet.
// Paden zijn altijd die onder /data/, zoals in de catalogus: 'be-z9.pmtiles', 'route/be-ant.pb72r', 'zim/x.zim'.
// Zie docs/apps.md.

export type SchilBestand = { pad: string; bytes: number; sha256: string | null };
export type SchilFout = Error & { code: 'verbinding' | 'server' | 'weg' | 'vol' | 'som' | 'opslag' };

export type Schil = {
  /** Openbaar adres van de website, voor links die iemand doorgeeft. */
  web: string;
  /** Alles in de opslag van de app; `binnen` is kleiner dan `bytes` zolang een download niet klaar is. */
  lijst(): Promise<Map<string, { bytes: number; binnen: number }>>;
  /** Bestanden in de wachtrij zetten; ze komen binnen, ook als de app op de achtergrond staat. */
  klaarzetten(bestanden: SchilBestand[]): Promise<void>;
  /** Wacht tot een bestand binnen en nagekeken is; zet het klaar als dat nog niet gebeurde. */
  haal(bestand: SchilBestand, voortgang: (bytes: number) => void, signaal?: AbortSignal): Promise<void>;
  /** Alle downloads pauzeren, of alleen deze. Wat binnen is, blijft staan. */
  pauzeer(paden?: string[]): Promise<void>;
  /** Paden die nu binnenkomen of wachten. */
  lopend(): Promise<string[]>;
  weg(pad: string): Promise<void>;
  ruimte(): Promise<{ vrij: number; mobiel: boolean; spaarstand: boolean }>;
  /** De lijsten met downloads verversen (catalogus, kaarten, routes), als er verbinding is. */
  vernieuw(): Promise<void>;
};

export const schil = (): Schil | null => (globalThis as { pb72Schil?: Schil }).pb72Schil ?? null;

/** '/data/be-z9.pmtiles' of een volledig adres → 'be-z9.pmtiles'. */
export const onderData = (pad: string) => pad.replace(/^(?:https?:\/\/[^/]+)?\/data\//, '');

/** Volledige bestanden in de opslag van de app, zoals lib/schijf.ts ze voor het startprogramma geeft; null buiten de apps. */
export async function inSchil(): Promise<Map<string, number> | null> {
  const s = schil();
  if (!s) return null;
  return new Map([...(await s.lijst())].filter(([, x]) => x.binnen === x.bytes).map(([pad, x]) => [pad, x.bytes]));
}

/** Adres van de website: in de apps is location.origin een intern adres dat nergens anders werkt. */
export const webAdres = () => schil()?.web ?? location.origin;
