// Groepschat en prikbord via het baken: het startprogramma met --hotspot (launcher/nabij.go).
// De pagina en de dienst staan op hetzelfde adres, http://192.168.x.x:7272. Dat is geen beveiligd adres:
// geen service worker, camera, gps, klembord of crypto.subtle. Deze module gebruikt ze niet.
import { bewaar, lees } from './app';
import { nieuwId } from './nabij-berichten';

const API = '/api/nabij/';
export const RUBRIEKEN = ['gevraagd', 'aangeboden', 'mededeling', 'vermist'] as const;
export type Rubriek = (typeof RUBRIEKEN)[number];

export interface Groepsbericht { id: number; t: number; naam: string; tekst: string; rubriek?: Rubriek; plaats?: string; beheer?: boolean }
export interface Status { aan: boolean; beheerder?: boolean; bewaard?: boolean; adressen?: string[] }
type Gebeurtenis =
  | { soort: 'begin'; sessie: string; reeks: string; chat: Groepsbericht[]; bord: Groepsbericht[] }
  | { soort: 'bericht'; bericht: Groepsbericht }
  | { soort: 'weg'; id: number }
  | { soort: 'leeg' }
  | { soort: 'aanwezig'; namen: string[]; aantal: number };

/** Draait deze pagina op een startprogramma? null: nee (gewone website of app). */
export async function status(): Promise<Status | null> {
  // Het startprogramma gebruikt altijd http; op de website hoeft er dus niets gevraagd te worden.
  if (location.protocol !== 'http:') return null;
  try {
    const r = await fetch(API + 'status', { cache: 'no-store' });
    if (!r.ok || !r.headers.get('Content-Type')?.includes('json')) return null;
    const s = await r.json();
    return s?.dienst === 'planb72-nabij' ? s : null;
  } catch {
    return null;
  }
}

export class Groep {
  chat: Groepsbericht[] = [];
  bord: Groepsbericht[] = [];
  namen: string[] = [];
  aantal = 0;
  verbonden = false;
  private bron: EventSource | null = null;
  private sessie = '';
  private reeks = '';
  private wacht: ReturnType<typeof setTimeout> | undefined;
  /** Geheime sleutel van dit toestel, om eigen berichten te kunnen wissen. */
  private sleutel: string;

  constructor(private naam: string, private wijzig: (wat: 'stand' | 'aanwezig' | 'verbinding', nieuw?: Groepsbericht) => void) {
    this.sleutel = lees('nabij-sleutel', '');
    if (this.sleutel.length < 32) { this.sleutel = nieuwId(16); bewaar('nabij-sleutel', this.sleutel); }
    // Een telefoon bevriest pagina's op de achtergrond: bij terugkeer opnieuw verbinden.
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.bron?.readyState !== EventSource.OPEN) this.open(); });
    addEventListener('pagehide', () => this.bron?.close());
    addEventListener('pageshow', (e) => { if (e.persisted) this.open(); });
  }

  open() {
    clearTimeout(this.wacht);
    this.bron?.close();
    const bron = (this.bron = new EventSource(API + 'stroom'));
    bron.onmessage = (e) => { if (bron === this.bron) this.verwerk(JSON.parse(e.data)); };
    bron.onerror = () => {
      if (bron !== this.bron) return;
      if (this.verbonden) { this.verbonden = false; this.wijzig('verbinding'); }
      // Bij een geweigerde verbinding probeert de browser het zelf niet opnieuw.
      if (bron.readyState === EventSource.CLOSED) this.wacht = setTimeout(() => this.open(), 8000);
    };
  }

  private verwerk(g: Gebeurtenis) {
    switch (g.soort) {
      case 'begin':
        this.sessie = g.sessie; this.reeks = g.reeks; this.chat = g.chat; this.bord = g.bord; this.verbonden = true;
        void this.meldNaam();
        this.wijzig('verbinding');
        return this.wijzig('stand');
      case 'bericht': {
        const [lijst, max] = g.bericht.rubriek ? [this.bord, 200] as const : [this.chat, 300] as const;
        lijst.push(g.bericht);
        if (lijst.length > max) lijst.shift();
        return this.wijzig('stand', g.bericht);
      }
      case 'weg':
        this.chat = this.chat.filter((b) => b.id !== g.id);
        this.bord = this.bord.filter((b) => b.id !== g.id);
        return this.wijzig('stand');
      case 'leeg':
        this.chat = []; this.bord = [];
        return this.wijzig('stand');
      case 'aanwezig':
        this.namen = g.namen; this.aantal = g.aantal;
        return this.wijzig('aanwezig');
    }
  }

  private async post(actie: string, lichaam: object): Promise<{ ok: true; id?: number } | { ok: false; reden: string }> {
    try {
      const r = await fetch(API + actie, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lichaam) });
      const uit = await r.json().catch(() => ({}));
      return r.ok ? { ok: true, id: uit.id } : { ok: false, reden: String(uit.fout ?? r.status) };
    } catch {
      return { ok: false, reden: 'verbinding' };
    }
  }

  zetNaam(naam: string) { this.naam = naam; void this.meldNaam(); }
  private async meldNaam() { if (this.sessie) await this.post('naam', { sessie: this.sessie, naam: this.naam }); }

  /** Plaatst een bericht; geeft null of de reden waarom het niet lukte. */
  async plaats(tekst: string, rubriek?: Rubriek, plaats?: string): Promise<string | null> {
    const r = await this.post('bericht', { naam: this.naam, tekst, rubriek: rubriek ?? '', plaats: plaats ?? '', sleutel: this.sleutel });
    if (!r.ok) return r.reden;
    bewaar('nabij-eigen', { reeks: this.reeks, ids: [...this.eigen(), r.id].slice(-600) });
    this.wijzig('stand');
    return null;
  }

  /** Nummers van de berichten die op dit toestel geschreven zijn. */
  eigen(): Set<number> {
    const e = lees<{ reeks: string; ids: number[] }>('nabij-eigen', { reeks: '', ids: [] });
    return new Set(e.reeks === this.reeks && Array.isArray(e.ids) ? e.ids : []);
  }

  async wis(id: number) { return (await this.post('wis', { id, sleutel: this.sleutel })).ok; }
  async leeg() { return (await this.post('leeg', {})).ok; }
}
