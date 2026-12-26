// Rechtstreekse verbinding tussen toestellen op hetzelfde netwerk: WebRTC-datakanaal zonder STUN, TURN of
// signaalserver. De koppelcodes (lib/nabij-signaal.ts) gaan van scherm tot scherm of als tekst.
// Zie docs/nabij.md voor wanneer het lukt en wanneer niet.
import { leesBericht, MAX_BESTAND, nieuwId, STUK, type Bericht, type Bestand, type Deelbaar } from './nabij-berichten';
import { naarSdp, pakIn, pakUit, SignaalFout, uitSdp, type Signaal } from './nabij-signaal';

const MAX_BUFFER = 512 * 1024;

/** Het toestel heeft geen enkel netwerkadres: er valt niets te verbinden. */
export class GeenNetwerk extends Error {}

export interface Ontvanger {
  open(k: Koppeling): void;
  dicht(k: Koppeling): void;
  bericht(k: Koppeling, b: Deelbaar): void;
  aanbod(k: Koppeling, b: Bestand): void;
  /** Voortgang van een bestand, 0 tot 1. blob is er als een ontvangen bestand volledig is. */
  voortgang(k: Koppeling, id: string, deel: number, blob?: Blob): void;
  afgebroken(k: Koppeling, id: string, reden: 'nee' | 'stop'): void;
}

export class Koppeling {
  naam = '';
  staat: 'wacht' | 'open' | 'dicht' = 'wacht';
  private kanaal: RTCDataChannel | null = null;
  private binnen: { id: string; grootte: number; ontvangen: number; stukken: ArrayBuffer[] } | null = null;
  private aangeboden = new Map<string, Bestand>();
  private uitgaand = new Map<string, File>();
  private aanvaard = new Set<string>();
  private rij: Promise<void> = Promise.resolve();
  private klok: ReturnType<typeof setInterval>;

  private constructor(private pc: RTCPeerConnection, readonly nummer: number, private eigenNaam: string, private o: Ontvanger) {
    pc.addEventListener('connectionstatechange', () => this.kijk());
    // Browsers sluiten verbindingen soms zonder gebeurtenis, bv. als het toestel in slaapstand gaat.
    this.klok = setInterval(() => this.kijk(), 2000);
  }

  private kijk() {
    const s = this.pc.connectionState;
    // Vóór de eerste verbinding is 'failed' niet definitief: het tweede toestel zoekt al terwijl de ander het
    // antwoord nog moet lezen. Zodra dat gebeurt, komt de verbinding alsnog tot stand.
    if (s === 'closed' || (s === 'failed' && this.staat === 'open')) this.sluit();
  }

  /** Eerste toestel: maakt een uitnodiging. */
  static async nodigUit(naam: string, o: Ontvanger): Promise<{ koppeling: Koppeling; code: string }> {
    const nummer = crypto.getRandomValues(new Uint32Array(1))[0] >>> 8;
    const k = new Koppeling(new RTCPeerConnection({ iceServers: [] }), nummer, naam, o);
    try {
      k.neemKanaal(k.pc.createDataChannel('planb72', { ordered: true }));
      return { koppeling: k, code: await k.beschrijf('aanbod') };
    } catch (e) { k.sluit(); throw e; }
  }

  /** Tweede toestel: beantwoordt een uitnodiging. */
  static async antwoord(aanbod: Signaal, naam: string, o: Ontvanger): Promise<{ koppeling: Koppeling; code: string }> {
    const k = new Koppeling(new RTCPeerConnection({ iceServers: [] }), aanbod.nummer, naam, o);
    try {
      k.pc.addEventListener('datachannel', (e) => k.neemKanaal(e.channel));
      await k.pc.setRemoteDescription({ type: 'offer', sdp: naarSdp(aanbod) });
      return { koppeling: k, code: await k.beschrijf('antwoord') };
    } catch (e) { k.sluit(); throw e; }
  }

  /** Eerste toestel: het antwoord van het andere toestel. */
  async rondAf(antwoord: Signaal) {
    if (antwoord.soort !== 'antwoord' || antwoord.nummer !== this.nummer) throw new SignaalFout('ander-aanbod');
    if (this.pc.signalingState !== 'have-local-offer') throw new SignaalFout('verlopen');
    await this.pc.setRemoteDescription({ type: 'answer', sdp: naarSdp(antwoord) });
  }

  private async beschrijf(soort: 'aanbod' | 'antwoord'): Promise<string> {
    // Adressen uit de gebeurtenissen verzamelen: in Safari staan ze niet altijd al in localDescription
    // op het moment dat het zoeken klaar is.
    const adressen: string[] = [];
    const klaar = new Promise<void>((ok) => {
      const begin = Date.now();
      const klok = setInterval(() => {
        // Liever een code met de adressen tot nu toe dan blijven wachten. Het registreren van een verborgen
        // adres (mDNS) kan op een traag toestel wel enkele seconden duren: zonder adres dus langer wachten.
        const klaarMetZoeken = this.pc.iceGatheringState === 'complete' && (adressen.length > 0 || Date.now() - begin > 3000);
        if (!klaarMetZoeken && Date.now() - begin < (adressen.length ? 4000 : 20000)) return;
        clearInterval(klok);
        ok();
      }, 100);
    });
    this.pc.addEventListener('icecandidate', (e) => { if (e.candidate?.candidate) adressen.push(`a=${e.candidate.candidate}`); });
    await this.pc.setLocalDescription();
    await klaar;
    const s = uitSdp([this.pc.localDescription?.sdp.trimEnd() ?? '', ...adressen, ''].join('\r\n'), soort, this.nummer);
    if (!s.kandidaten.length) throw new GeenNetwerk();
    return pakIn(s);
  }

  private neemKanaal(kanaal: RTCDataChannel) {
    if (this.kanaal) return kanaal.close(); // één kanaal per verbinding
    this.kanaal = kanaal;
    kanaal.binaryType = 'arraybuffer';
    kanaal.bufferedAmountLowThreshold = MAX_BUFFER / 4;
    const open = () => {
      if (this.staat !== 'wacht') return;
      this.staat = 'open';
      this.stuur({ s: 'hallo', naam: this.eigenNaam });
    };
    kanaal.addEventListener('open', open);
    kanaal.addEventListener('close', () => this.sluit());
    kanaal.addEventListener('message', (e) => (typeof e.data === 'string' ? this.ontvang(e.data) : this.ontvangStuk(e.data)));
    if (kanaal.readyState === 'open') open();
  }

  stuur(b: Bericht): boolean {
    if (this.kanaal?.readyState !== 'open') return false;
    try { this.kanaal.send(JSON.stringify(b)); return true; } catch { return false; }
  }

  private ontvang(ruw: string) {
    const b = leesBericht(ruw);
    if (!b) return;
    switch (b.s) {
      case 'hallo': {
        const eerste = !this.naam;
        this.naam = b.naam || '?';
        if (eerste) this.o.open(this);
        return;
      }
      case 'bestand':
        if (this.aangeboden.size >= 20 || this.aangeboden.has(b.id)) return;
        this.aangeboden.set(b.id, b);
        return this.o.aanbod(this, b);
      case 'wil': {
        const f = this.uitgaand.get(b.id);
        this.uitgaand.delete(b.id);
        if (f) this.rij = this.rij.then(() => this.zendBestand(b.id, f)).catch(() => this.o.afgebroken(this, b.id, 'stop'));
        return;
      }
      case 'nee':
        if (this.uitgaand.delete(b.id)) this.o.afgebroken(this, b.id, 'nee');
        return;
      case 'begin': {
        const f = this.aangeboden.get(b.id);
        if (!f || this.binnen || !this.aanvaard.delete(b.id)) return;
        this.aangeboden.delete(b.id);
        this.binnen = { id: b.id, grootte: f.grootte, ontvangen: 0, stukken: [] };
        return;
      }
      case 'einde': {
        const f = this.binnen;
        if (!f || f.id !== b.id) return;
        this.binnen = null;
        if (f.ontvangen !== f.grootte) return this.o.afgebroken(this, f.id, 'stop');
        // Altijd als onbekend type: de browser mag een ontvangen bestand niet zelf openen of uitvoeren.
        return this.o.voortgang(this, f.id, 1, new Blob(f.stukken, { type: 'application/octet-stream' }));
      }
      case 'stop':
        if (this.binnen?.id === b.id) this.binnen = null;
        this.aangeboden.delete(b.id);
        return this.o.afgebroken(this, b.id, 'stop');
      default:
        return this.o.bericht(this, b);
    }
  }

  private ontvangStuk(data: ArrayBuffer) {
    const f = this.binnen;
    if (!f || !(data instanceof ArrayBuffer)) return; // niet gevraagd: negeren
    f.ontvangen += data.byteLength;
    if (f.ontvangen > f.grootte) {
      this.binnen = null;
      return this.o.afgebroken(this, f.id, 'stop');
    }
    f.stukken.push(data);
    this.o.voortgang(this, f.id, Math.min(0.99, f.ontvangen / f.grootte));
  }

  // ---------- Bestanden: eerst aanbieden, pas sturen als de ander aanvaardt ----------

  biedAan(id: string, naam: string, f: File): boolean {
    if (!f.size || f.size > MAX_BESTAND) return false;
    this.uitgaand.set(id, f);
    return this.stuur({ s: 'bestand', id, naam, bestand: f.name, grootte: f.size });
  }

  antwoordOpBestand(id: string, ja: boolean) {
    if (!this.aangeboden.has(id)) return;
    if (ja) this.aanvaard.add(id);
    else this.aangeboden.delete(id);
    this.stuur({ s: ja ? 'wil' : 'nee', id });
  }

  private async zendBestand(id: string, f: File) {
    const kanaal = this.kanaal!;
    let data: ArrayBuffer;
    try { data = await f.arrayBuffer(); } catch (e) { this.stuur({ s: 'stop', id }); throw e; }
    if (!this.stuur({ s: 'begin', id })) throw new Error('dicht');
    for (let p = 0; p < data.byteLength; p += STUK) {
      if (kanaal.readyState !== 'open') throw new Error('dicht');
      if (kanaal.bufferedAmount > MAX_BUFFER) {
        await new Promise<void>((ok, nok) => {
          kanaal.addEventListener('bufferedamountlow', () => ok(), { once: true });
          kanaal.addEventListener('close', () => nok(new Error('dicht')), { once: true });
        });
      }
      kanaal.send(data.slice(p, p + STUK));
      this.o.voortgang(this, id, Math.min(0.99, (p + STUK) / data.byteLength));
    }
    this.stuur({ s: 'einde', id });
    this.o.voortgang(this, id, 1);
  }

  sluit() {
    if (this.staat === 'dicht') return;
    this.staat = 'dicht';
    clearInterval(this.klok);
    this.binnen = null;
    this.uitgaand.clear();
    try { this.kanaal?.close(); this.pc.close(); } catch {}
    this.o.dicht(this);
  }
}

/** Alle open verbindingen samen. Berichten gaan naar iedereen; wat van één toestel komt, gaat door naar de andere. */
export class Kring {
  readonly koppelingen = new Set<Koppeling>();
  private gezien = new Set<string>();

  /** Stuurt een eigen bericht naar alle toestellen; geeft het aantal terug. */
  deel(b: Deelbaar): number {
    this.gezien.add(b.id);
    return [...this.koppelingen].filter((k) => k.stuur(b)).length;
  }

  /** Verwerkt een ontvangen bericht. false: al gezien via een ander toestel. */
  ontvangen(van: Koppeling, b: Deelbaar): boolean {
    if (this.gezien.has(b.id)) return false;
    this.gezien.add(b.id);
    if (this.gezien.size > 5000) this.gezien.delete(this.gezien.values().next().value!);
    for (const k of this.koppelingen) if (k !== van) k.stuur(b);
    return true;
  }
}

export { nieuwId, pakUit, SignaalFout };
