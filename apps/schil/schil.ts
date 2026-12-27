// De schil: het eerste script van elke pagina in de iOS- en Android-app (zie ../scripts/www.mjs).
// Ze geeft de webapp toegang tot de opslag en de downloads van de app (`pb72Schil`, de afspraken staan in
// site/src/lib/schil.ts) en vult aan wat een WebView mist: afdrukken, delen, bestanden bewaren, locatie
// en het scherm aanhouden. De webapp zelf weet verder niet dat ze in een app draait.
import { registerPlugin, SystemBars, SystemBarsStyle, type PluginListenerHandle } from '@capacitor/core';
import type { Schil, SchilBestand, SchilFout } from '../../site/src/lib/schil';
import { TEKSTEN, type Taal } from './teksten';

declare const WEB: string;

type Gebeurtenis = { pad: string; soort: 'voortgang' | 'klaar' | 'gestopt' | 'fout'; binnen: number; code?: SchilFout['code']; detail?: string };
type Plaats = { lat: number; lon: number; nauwkeurig: number; hoogte: number | null; hoogteNauwkeurig: number | null; richting: number | null; snelheid: number | null; tijd: number };

type Recht = 'locatie' | 'camera' | 'netwerk';

interface PlanB72Plugin {
  lijst(): Promise<{ bestanden: Record<string, { bytes: number; binnen: number }> }>;
  haal(o: { bestanden: SchilBestand[] }): Promise<void>;
  pauzeer(o: { paden?: string[] }): Promise<void>;
  lopend(): Promise<{ paden: string[] }>;
  weg(o: { pad: string }): Promise<void>;
  ruimte(): Promise<{ vrij: number; mobiel: boolean; spaarstand: boolean }>;
  vernieuw(): Promise<void>;
  positie(o: { nauwkeurig: boolean; maxLeeftijd: number; wachttijd: number }): Promise<Plaats>;
  /** Alleen Android: moet het systeem nog toestemming vragen? */
  moetVragen(o: { wat: Recht }): Promise<{ vragen: boolean }>;
  /** Alleen Android 17 en later: toegang vragen tot toestellen op hetzelfde netwerk. */
  netwerk(): Promise<void>;
  /** Alleen Android: een bestand bewaren op een plaats die iemand zelf kiest. */
  bewaar(o: { naam: string; mime: string; base64: string }): Promise<{ bewaard: boolean }>;
  deel(o: { titel?: string; tekst?: string; url?: string; bestanden?: { naam: string; mime: string; base64: string }[] }): Promise<{ gedeeld: boolean }>;
  drukaf(o: { naam: string }): Promise<void>;
  wakker(o: { aan: boolean }): Promise<void>;
  addListener(naam: 'download', doe: (g: Gebeurtenis) => void): Promise<PluginListenerHandle>;
}

const app = registerPlugin<PlanB72Plugin>('PlanB72');
const ios = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
document.documentElement.classList.add('in-app');

// ---------- Opslag en downloads ----------

type Wachter = { voortgang: (n: number) => void; klaar: () => void; mis: (e: Error) => void };
const wachters = new Map<string, Set<Wachter>>();
const maakFout = (code: SchilFout['code'], detail = ''): SchilFout => Object.assign(new Error(detail || code), { code });

const luistert = app.addListener('download', (g) => {
  for (const w of [...(wachters.get(g.pad) ?? [])]) {
    if (g.soort === 'voortgang') w.voortgang(g.binnen);
    else if (g.soort === 'klaar') w.klaar();
    else if (g.soort === 'gestopt') w.mis(new DOMException('gestopt', 'AbortError'));
    else w.mis(maakFout(g.code ?? 'verbinding', g.detail));
  }
});

const schil: Schil = {
  web: WEB,
  lijst: async () => new Map(Object.entries((await app.lijst()).bestanden)),
  async klaarzetten(bestanden) {
    await luistert;
    if (bestanden.length) await app.haal({ bestanden });
  },
  haal(b, voortgang, signaal) {
    return new Promise<void>((klaar, mis) => {
      if (signaal?.aborted) return mis(new DOMException('gestopt', 'AbortError'));
      const stop = () => { void app.pauzeer({ paden: [b.pad] }); w.mis(new DOMException('gestopt', 'AbortError')); };
      const af = () => {
        wachters.get(b.pad)?.delete(w);
        signaal?.removeEventListener('abort', stop);
      };
      const w: Wachter = {
        voortgang,
        klaar: () => { af(); voortgang(b.bytes); klaar(); },
        mis: (e) => { af(); mis(e); },
      };
      if (!wachters.has(b.pad)) wachters.set(b.pad, new Set());
      wachters.get(b.pad)!.add(w);
      signaal?.addEventListener('abort', stop);
      luistert.then(() => app.haal({ bestanden: [b] })).catch((e) => w.mis(maakFout('opslag', String(e?.message ?? e))));
    });
  },
  pauzeer: (paden) => app.pauzeer({ paden }),
  lopend: async () => (await app.lopend()).paden,
  weg: (pad) => app.weg({ pad }),
  ruimte: () => app.ruimte(),
  vernieuw: () => app.vernieuw().catch(() => {}),
};
(globalThis as { pb72Schil?: Schil }).pb72Schil = schil;

// ---------- Uitleg vóór een vraag om toestemming (Android) ----------

const taal = (): Taal => { const l = document.documentElement.lang; return l in TEKSTEN ? (l as Taal) : 'nl'; };

/** Eén knop: na de uitleg volgt altijd de vraag van het systeem zelf, waar iemand vrij kiest. */
async function legUit(wat: Recht) {
  if (ios || !(await app.moetVragen({ wat }).catch(() => ({ vragen: false }))).vragen) return;
  const t = TEKSTEN[taal()];
  await new Promise<void>((verder) => {
    const d = document.createElement('dialog');
    const [kop, uitleg] = t[wat];
    const h = document.createElement('h2');
    h.textContent = kop;
    h.id = 'schil-kop';
    h.style.marginBlock = '0 8px';
    const p = document.createElement('p');
    p.textContent = uitleg;
    const form = document.createElement('form');
    form.method = 'dialog';
    const k = document.createElement('button');
    k.className = 'knop hoofd';
    k.textContent = t.verder;
    form.append(k);
    d.setAttribute('aria-labelledby', h.id);
    d.style.cssText = 'max-inline-size:min(26rem,calc(100vw - 32px));border:1px solid var(--rand);border-radius:8px;padding:20px;background:var(--bg);color:inherit';
    d.append(h, p, form);
    d.addEventListener('close', () => { d.remove(); verder(); });
    document.body.append(d);
    d.showModal();
  });
}

// ---------- Locatie ----------

// Via de app, met de gps van het toestel. De WebView van Android steunt op plaatsbepaling via het netwerk, en die geeft
// zonder internet niets; die van iOS zou na het systeem ook zelf nog eens toestemming vragen, voor "localhost".
const nietGelukt = (code: number, message: string) => ({ code, message, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }) as GeolocationPositionError;

async function vraagPositie(ok: PositionCallback, mis?: PositionErrorCallback | null, o: PositionOptions = {}) {
  await legUit('locatie');
  // Infinity overleeft de brug niet; ruim honderd jaar is genoeg.
  const eindig = (n: number | undefined, anders: number) => (n === undefined ? anders : Math.min(n, 4e12));
  try {
    const p = await app.positie({ nauwkeurig: !!o.enableHighAccuracy, maxLeeftijd: eindig(o.maximumAge, 0), wachttijd: Math.min(eindig(o.timeout, 60_000), 120_000) });
    const coords = { latitude: p.lat, longitude: p.lon, accuracy: p.nauwkeurig, altitude: p.hoogte, altitudeAccuracy: p.hoogteNauwkeurig, heading: p.richting, speed: p.snelheid };
    ok({ coords: { ...coords, toJSON: () => coords }, timestamp: p.tijd, toJSON: () => ({ coords, timestamp: p.tijd }) } as GeolocationPosition);
  } catch (e) {
    const code = Number((e as { code?: string }).code) || 2;
    mis?.(nietGelukt(code, String((e as Error).message ?? e)));
  }
}

let volgnr = 0;
const volgers = new Map<number, ReturnType<typeof setTimeout>>();
Object.defineProperty(navigator, 'geolocation', {
  configurable: true,
  value: {
    getCurrentPosition: (ok, mis, o) => void vraagPositie(ok, mis, o),
    watchPosition(ok, mis, o) {
      const nr = ++volgnr;
      const ronde = () => vraagPositie((p) => { if (volgers.has(nr)) { ok(p); volgende(); } }, (e) => { if (volgers.has(nr)) { mis?.(e); if (e.code !== 1) volgende(); } }, o);
      const volgende = () => volgers.set(nr, setTimeout(ronde, 3000));
      volgers.set(nr, setTimeout(ronde, 0));
      return nr;
    },
    clearWatch(nr) { clearTimeout(volgers.get(nr)); volgers.delete(nr); },
  } satisfies Geolocation,
});

// ---------- Camera ----------

const media = navigator.mediaDevices as MediaDevices | undefined;
if (media?.getUserMedia && !ios) {
  const echt = media.getUserMedia.bind(media);
  media.getUserMedia = async (o) => { await legUit('camera'); return echt(o); };
}

// ---------- Lokaal netwerk (Nabij) ----------

// iOS vraagt dit zelf bij de eerste verbinding. Android 17 vraagt niets, maar blokkeert tot de app het vraagt.
if (!ios && 'RTCPeerConnection' in globalThis) {
  const Echt = RTCPeerConnection;
  let gevraagd = false;
  globalThis.RTCPeerConnection = class extends Echt {
    constructor(c?: RTCConfiguration) {
      super(c);
      if (gevraagd) return;
      gevraagd = true;
      void legUit('netwerk').then(() => app.netwerk()).catch(() => {});
    }
  };
}

// ---------- Afdrukken, delen en bestanden bewaren ----------

window.print = () => { void app.drukaf({ naam: document.title }); };
if (!ios) {
  // Android drukt anders tot aan de rand van het blad.
  const s = document.createElement('style');
  s.textContent = '@page { margin: 13mm }';
  document.documentElement.append(s);
}

const base64 = (b: Blob) => new Promise<string>((ok, mis) => {
  const l = new FileReader();
  l.onload = () => ok(String(l.result).replace(/^[^,]*,/, ''));
  l.onerror = () => mis(l.error);
  l.readAsDataURL(b);
});
const alsBestand = async (naam: string, b: Blob) => ({ naam, mime: b.type || 'application/octet-stream', base64: await base64(b) });

Object.defineProperty(navigator, 'share', {
  configurable: true,
  value: async (d: ShareData = {}) => {
    const bestanden = await Promise.all((d.files ?? []).map((f) => alsBestand(f.name, f)));
    const { gedeeld } = await app.deel({ titel: d.title, tekst: d.text, url: d.url, bestanden });
    if (!gedeeld) throw new DOMException('Niet gedeeld', 'AbortError');
  },
});
Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });

// Een WebView slaat <a download> niet op. Op iOS biedt het deelvenster "Bewaar in Bestanden"; Android vraagt waar.
const zelfGemaakt = (a: HTMLAnchorElement) => /^(blob|data):/.test(a.href);
async function bewaarLink(a: HTMLAnchorElement) {
  const b = await (await fetch(a.href)).blob();
  const bestand = await alsBestand(a.download || `planb72.${b.type.split('/')[1] ?? 'bin'}`, b);
  if (ios) await app.deel({ bestanden: [bestand] });
  else await app.bewaar(bestand);
}
addEventListener('click', (e) => {
  const a = (e.composedPath() as Element[]).find((x) => x instanceof HTMLAnchorElement) as HTMLAnchorElement | undefined;
  if (!a || !zelfGemaakt(a)) return;
  e.preventDefault();
  void bewaarLink(a);
}, true);
// Een link die niet in de pagina staat, geeft zijn klik niet door aan het venster.
const klik = HTMLElement.prototype.click;
HTMLAnchorElement.prototype.click = function () {
  if (!this.isConnected && zelfGemaakt(this)) void bewaarLink(this);
  else klik.call(this);
};

// ---------- Scherm aanhouden ----------

if (!('wakeLock' in navigator)) {
  let aantal = 0;
  const zet = (n: number) => { aantal += n; void app.wakker({ aan: aantal > 0 }); };
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: {
      async request() {
        const slot = Object.assign(new EventTarget(), {
          released: false, type: 'screen',
          async release() { if (slot.released) return; slot.released = true; zet(-1); slot.dispatchEvent(new Event('release')); },
        });
        zet(1);
        // Zoals in een browser: het slot vervalt als de pagina naar de achtergrond gaat.
        document.addEventListener('visibilitychange', () => { if (document.hidden) void slot.release(); }, { once: true });
        return slot;
      },
    },
  });
  addEventListener('pagehide', () => { if (aantal) void app.wakker({ aan: false }); });
}

// ---------- Statusbalk volgt het kleurschema ----------

const balk = () => {
  const licht = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content === 'light';
  void SystemBars.setStyle({ style: licht ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => {});
};
document.addEventListener('DOMContentLoaded', balk);
document.addEventListener('pb72-kleurschema', balk);
