// Kleine hulpjes voor de hulpmiddelen: elementen maken, scherm wakker houden, geluid en tijden.
// Alles in de browser, niets van buiten.
import { paginaTaal, locale } from '../i18n/klant';
import type { Taal } from '../i18n/talen';

/** De teksten van een hulpmiddel in de taal van de pagina. */
export const teksten = <T>(alle: Record<Taal, T>): T => alle[paginaTaal()];

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

type Eigenschappen = Record<string, unknown>;

/** Maakt een element. `on…` is een luisteraar, `class`, `data-…` en `aria-…` worden attributen, de rest eigenschappen. */
export function el<K extends keyof HTMLElementTagNameMap>(naam: K, eig: Eigenschappen = {}, ...kinderen: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(naam);
  for (const [k, v] of Object.entries(eig)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v as EventListener);
    else if (k in e && !k.includes('-') && k !== 'list') (e as unknown as Eigenschappen)[k] = v;
    else e.setAttribute(k === 'class' ? 'class' : k, v === true ? '' : String(v));
  }
  e.append(...kinderen.filter((k): k is Node | string => k !== null && k !== undefined && k !== false));
  return e;
}

export const uur = (ms: number) => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hour12: false });
export const dagUur = (ms: number) => new Date(ms).toLocaleString(locale(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

/** Duur als m:ss of u:mm:ss. */
export function duur(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const u = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return u ? `${u}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}

export const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Houdt het scherm aan zolang `aan` geldt; vraagt het slot opnieuw als de pagina weer zichtbaar wordt. */
export class SchermWakker {
  private slot: WakeLockSentinel | null = null;
  private gewenst = false;
  private melden?: (actief: boolean) => void;
  constructor(melden?: (actief: boolean) => void) {
    this.melden = melden;
    document.addEventListener('visibilitychange', () => {
      if (this.gewenst && document.visibilityState === 'visible') void this.vraag();
    });
  }
  static kan = () => 'wakeLock' in navigator;
  private async vraag() {
    if (this.slot && !this.slot.released) return;
    try {
      const slot = await navigator.wakeLock.request('screen');
      if (!this.gewenst) return void slot.release();
      this.slot = slot;
      slot.addEventListener('release', () => this.melden?.(false));
      this.melden?.(true);
    } catch {
      this.melden?.(false);
    }
  }
  async aan() {
    this.gewenst = true;
    if (SchermWakker.kan()) await this.vraag();
    else this.melden?.(false);
  }
  uit() {
    this.gewenst = false;
    void this.slot?.release().catch(() => {});
    this.slot = null;
  }
}

/** Open een <dialog> over het hele scherm; Escape en de sluitknop sluiten het. */
export function toonVenster(d: HTMLDialogElement, wakker?: SchermWakker) {
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  void wakker?.aan();
  d.addEventListener('close', () => wakker?.uit(), { once: true });
}

/** Stil uitgesteld bewaren: niet bij elke toetsaanslag, wel zeker bij het verlaten van de pagina. */
export function uitgesteld(doe: () => void, ms = 300) {
  let t: ReturnType<typeof setTimeout> | undefined;
  const nu = () => { if (t !== undefined) { clearTimeout(t); t = undefined; doe(); } };
  addEventListener('pagehide', nu);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') nu(); });
  return () => { clearTimeout(t); t = setTimeout(nu, ms); };
}
