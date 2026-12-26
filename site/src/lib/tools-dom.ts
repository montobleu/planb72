// Kleine hulpfuncties voor de pagina's met hulpmiddelen (alleen in de browser).
import { locale, paginaTaal } from '../i18n/klant';

export const id = <T extends HTMLElement = HTMLElement>(naam: string) => document.getElementById(naam) as T;
export const taal = paginaTaal;

/** Getal uit een invoerveld; komma of punt. NaN als het leeg of geen getal is. */
export function getal(veld: HTMLInputElement | string): number {
  const t = (typeof veld === 'string' ? veld : veld.value).trim().replace(/[\s  ]/g, '').replace('−', '-').replace(',', '.');
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}

/** Getal in de schrijfwijze van de taal. */
export const fmt = (x: number, decimalen = 0, min = 0) => x.toLocaleString(locale(), { maximumFractionDigits: decimalen, minimumFractionDigits: min });
/** Getal met een beperkt aantal beduidende cijfers. */
export const fmtB = (x: number, cijfers = 4) => x.toLocaleString(locale(), { maximumSignificantDigits: cijfers });

/** Zet een foutmelding bij een veld, of haalt ze weg. */
export function meldFout(veld: HTMLInputElement | HTMLTextAreaElement, doel: HTMLElement, tekst: string) {
  doel.textContent = tekst;
  if (tekst) veld.setAttribute('aria-invalid', 'true'); else veld.removeAttribute('aria-invalid');
}

/** Element met tekst en klasse. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, tekst = '', klasse = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (tekst) e.textContent = tekst;
  if (klasse) e.className = klasse;
  return e;
}

/** Waarde van de gekozen optie in een keuzerij. */
export const gekozen = (naam: string) => document.querySelector<HTMLInputElement>(`input[name="${naam}"]:checked`)?.value ?? '';
export function kies(naam: string, waarde: string) {
  const v = [...document.querySelectorAll<HTMLInputElement>(`input[name="${naam}"]`)].find((x) => x.value === waarde);
  if (v) v.checked = true;
}

/** Formulieren die alleen rekenen: Enter mag de pagina niet herladen. */
export const nietVerzenden = () => document.querySelectorAll('form:not([method="dialog"])').forEach((f) => f.addEventListener('submit', (e) => e.preventDefault()));

/** Kopieert tekst; geeft terug of het lukte. */
export async function kopieer(tekst: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(tekst);
    return true;
  } catch {
    // Zonder https (hotspot van het startprogramma) bestaat het klembord niet: terugval met een selectie.
    const v = el('textarea');
    v.value = tekst;
    v.style.cssText = 'position:fixed;opacity:0';
    document.body.append(v);
    v.select();
    let goed = false;
    try { goed = document.execCommand('copy'); } catch {}
    v.remove();
    return goed;
  }
}

/** Vraagt toestemming voor de bewegingssensor (nodig op iPhone; moet na een tik). */
export async function sensorToestemming(): Promise<boolean> {
  const D = (window as any).DeviceOrientationEvent;
  if (!D) return false;
  if (typeof D.requestPermission !== 'function') return true;
  try { return (await D.requestPermission()) === 'granted'; } catch { return false; }
}

/** Luistert naar het kompas; geeft graden ten opzichte van het magnetische noorden. */
export function volgKompas(zet: (graden: number) => void): () => void {
  const h = (e: any) => {
    let g: number | null = null;
    if (typeof e.webkitCompassHeading === 'number') g = e.webkitCompassHeading;
    else if (e.absolute && typeof e.alpha === 'number') g = (360 - e.alpha) % 360;
    // Schermstand (liggend) meerekenen.
    if (g !== null) zet((g + (screen.orientation?.angle ?? 0)) % 360);
  };
  addEventListener('deviceorientationabsolute', h);
  addEventListener('deviceorientation', h);
  return () => { removeEventListener('deviceorientationabsolute', h); removeEventListener('deviceorientation', h); };
}

/** Houdt het scherm wakker zolang nodig, ook na het terugkeren naar de pagina. */
export class Wakker {
  private slot: any = null;
  private gewenst = false;
  constructor() {
    document.addEventListener('visibilitychange', () => { if (this.gewenst && document.visibilityState === 'visible') this.vraag(); });
  }
  private async vraag() {
    try { this.slot = await (navigator as any).wakeLock?.request('screen'); if (!this.gewenst) this.los(); } catch { this.slot = null; }
  }
  async aan() { this.gewenst = true; await this.vraag(); return !!this.slot; }
  uit() { this.gewenst = false; this.los(); }
  private los() { this.slot?.release?.().catch(() => {}); this.slot = null; }
}
