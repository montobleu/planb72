// Berichten tussen rechtstreeks verbonden toestellen: opbouw en strenge controle van wat binnenkomt.
// Alles wat ontvangen wordt, is tekst van een onbekende: begrensd, opgeschoond en nooit HTML.

export const MAX_TEKST = 1000;
export const MAX_NOTITIE = 20000;
export const MAX_NAAM = 40;
export const MAX_BESTAND = 10 * 1024 * 1024;
export const STUK = 16 * 1024;

interface Basis { id: string; naam: string }
export type Deelbaar =
  | (Basis & { s: 'tekst'; tekst: string })
  | (Basis & { s: 'positie'; lat: number; lon: number; straal: number | null })
  | (Basis & { s: 'notitie'; titel: string; tekst: string });
export type Bestand = Basis & { s: 'bestand'; bestand: string; grootte: number };
export type Bericht =
  | Deelbaar
  | Bestand
  | { s: 'hallo'; naam: string }
  /** wil: ontvanger aanvaardt; nee: weigert; begin/einde: rond de stukken; stop: afgebroken. */
  | { s: 'wil' | 'nee' | 'begin' | 'einde' | 'stop'; id: string };

/** Zonder stuurtekens en tekens die de leesrichting omkeren; hoogstens max tekens. Zelfde regels als launcher/nabij.go. */
export function schoon(x: unknown, max: number, regels = false): string {
  if (typeof x !== 'string') return '';
  let t = x.slice(0, max * 4).replace(/\r\n/g, '\n');
  t = regels ? t.replace(/[\t\r]/g, ' ') : t.replace(/[\t\r\n]/g, ' ');
  // eslint-disable-next-line no-control-regex
  t = t.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '').trim();
  const tekens = Array.from(t);
  return tekens.length > max ? tekens.slice(0, max).join('').trim() : t;
}

/** Een veilige bestandsnaam: geen mappen, geen vreemde tekens, wel de extensie. */
export function schoneBestandsnaam(x: unknown): string {
  const t = schoon(x, 200).replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+/, '');
  if (t.length <= 80) return t || 'bestand';
  const punt = t.lastIndexOf('.');
  const ext = punt > 0 && t.length - punt <= 10 ? t.slice(punt) : '';
  return t.slice(0, 80 - ext.length) + ext;
}

const isId = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f]{8,32}$/.test(x);

/** Zet ontvangen JSON om naar een bericht, of null als het niet klopt. */
export function leesBericht(ruw: string): Bericht | null {
  if (ruw.length > MAX_NOTITIE * 6) return null;
  let o: Record<string, unknown>;
  try { o = JSON.parse(ruw); } catch { return null; }
  if (!o || typeof o !== 'object') return null;
  const naam = schoon(o.naam, MAX_NAAM);
  if (o.s === 'hallo') return { s: 'hallo', naam };
  if (!isId(o.id)) return null;
  const id = o.id;
  switch (o.s) {
    case 'tekst': {
      const tekst = schoon(o.tekst, MAX_TEKST, true);
      return tekst ? { s: 'tekst', id, naam, tekst } : null;
    }
    case 'notitie': {
      const tekst = schoon(o.tekst, MAX_NOTITIE, true);
      return tekst ? { s: 'notitie', id, naam, titel: schoon(o.titel, 100), tekst } : null;
    }
    case 'positie': {
      const { lat, lon, straal } = o;
      if (typeof lat !== 'number' || typeof lon !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return null;
      return { s: 'positie', id, naam, lat, lon, straal: typeof straal === 'number' && straal >= 0 && straal < 1e7 ? Math.round(straal) : null };
    }
    case 'bestand': {
      const g = o.grootte;
      if (typeof g !== 'number' || !Number.isInteger(g) || g < 1 || g > MAX_BESTAND) return null;
      return { s: 'bestand', id, naam, bestand: schoneBestandsnaam(o.bestand), grootte: g };
    }
    case 'wil': case 'nee': case 'begin': case 'einde': case 'stop':
      return { s: o.s, id };
  }
  return null;
}

/** Willekeurig nummer; crypto.getRandomValues werkt ook zonder beveiligd adres, randomUUID niet. */
export function nieuwId(bytes = 8): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** "51.05432, 3.72101 (nauwkeurig tot 12 m)" zonder de tekst tussen haakjes: vijf cijfers is ongeveer een meter. */
export const coordinaten = (lat: number, lon: number) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
