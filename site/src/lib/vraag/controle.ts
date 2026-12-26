// Laag 2 van /app/vraag/: wanneer mag een taalmodel samenvatten, en wanneer mag de samenvatting op het scherm?
// Zonder DOM en zonder model, zodat het te testen is. Bij twijfel: geen samenvatting, wel de passages.
import type { Taal } from '../../i18n/talen.ts';
import { acutePaginas, isGevoelig, type Uitslag } from './index.ts';
import { STOP, stam, woorden } from './taal.ts';

/** Een passage zoals het model ze krijgt. */
export interface Stuk { titel: string; kop: string; tekst: string }

/**
 * De passages waarmee een model mag werken, of null als er alleen letterlijke passages komen.
 * Nooit bij een acuut of gevoelig onderwerp (vraag, pagina of passage), en nooit als de beste passage afvalt:
 * dan zou het antwoord net het belangrijkste missen.
 */
export function magSamenvatten(vraag: string, taal: Taal, u: Uitslag, stukken: Stuk[]): number[] | null {
  if (!u.sterk || acutePaginas(vraag, taal).length || isGevoelig(vraag, taal)) return null;
  const mag = stukken.map((s, i) => (u.treffers[i].pagina.vrij && !isGevoelig(`${s.titel} ${s.kop} ${s.tekst}`, taal) ? i : -1)).filter((i) => i >= 0).slice(0, 3);
  return mag[0] === 0 ? mag : null;
}

const TELWOORD: Record<Taal, string[]> = {
  nl: 'nul - twee drie vier vijf zes zeven acht negen tien elf twaalf'.split(' '),
  fr: 'zero - deux trois quatre cinq six sept huit neuf dix onze douze'.split(' '),
  de: 'null - zwei drei vier funf sechs sieben acht neun zehn elf zwolf'.split(' '),
  en: 'zero - two three four five six seven eight nine ten eleven twelve'.split(' '),
};
/** Eenheden met hun schrijfwijzen; de eerste is de naam waarmee vergeleken wordt. */
const EENHEID = ['l liter liters litre litres', 'ml milliliter millilitre millilitres', 'cl centiliter centilitre', 'g gram grammes gramm grams', 'kg kilo kilogram kilogramm', 'm meter metre metres metern meters', 'cm centimeter centimetre centimetres', 'km kilometer kilometre kilometres kilometern',
  'min minuut minuten minute minutes', 's seconde seconden secondes sekunde sekunden second seconds', 'u uur uren heure heures h stunde stunden hour hours', 'dag dagen jour jours tag tage tagen day days', 'week weken semaine semaines woche wochen weeks', 'maand maanden mois monat monate monaten month months', 'jaar jaren an ans annee annees jahr jahre jahren year years',
  'graden °c c degres grad degrees', '% procent percent prozent pourcent', 'w watt watts', 'v volt volts', 'euro euros €', 'mhz megahertz', 'keer fois mal times'].map((r) => r.split(' '));
const eenheidVan = (w: string | undefined) => (w && EENHEID.find((e) => e.includes(w))?.[0]) || '';

/** Getallen met hun eenheid: '1.500 watt' wordt '1500 w'. Telwoorden tellen mee, 'een' niet. */
export function getallen(tekst: string, taal: Taal): { getal: string; eenheid: string }[] {
  const plat = tekst.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/(\d)[.\u00a0\u202f ](?=\d{3}(?!\d))/g, '$1').replace(/(\d)\.(?=\d)/g, '$1,');
  const delen = plat.match(/\d+(?:,\d+)?|°c|[%€]|\p{L}+/gu) ?? [];
  return delen.flatMap((d, i) => {
    const telwoord = TELWOORD[taal].indexOf(d);
    if (!/^\d/.test(d) && telwoord < 0) return [];
    return [{ getal: telwoord >= 0 ? String(telwoord) : d.replace(/,0+$/, ''), eenheid: eenheidVan(delen[i + 1]) }];
  });
}

export interface Zin { tekst: string; bronnen: number[] }
export type Oordeel = { goed: true; zinnen: Zin[] } | { goed: false; reden: string };

/**
 * Keur een samenvatting. Elke zin moet naar een bestaande passage verwijzen, en elk getal (met zijn eenheid)
 * en de meeste woorden moeten in die passage staan. Wat dit NIET ziet: een omgekeerd verband of een verkeerde
 * ontkenning met de juiste woorden. Zie docs/vraag.md.
 */
export function keur(antwoord: string, stukken: Stuk[], taal: Taal): Oordeel {
  const fout = (reden: string): Oordeel => ({ goed: false, reden });
  const schoon = antwoord.replace(/^\s*<think>\s*<\/think>\s*/, '').trim();
  if (!schoon || /<\/?think>/.test(schoon)) return fout('leeg');
  if (/NIET GEVONDEN|NON TROUV|NICHT GEFUNDEN|NOT FOUND/i.test(schoon)) return fout('niet gevonden');
  if (isGevoelig(schoon, taal)) return fout('gevoelig onderwerp');
  const zinnen: Zin[] = [];
  // Een zin loopt tot en met haar verwijzingen; wat na de laatste verwijzing komt, is niet onderbouwd of afgebroken.
  const rest = schoon.replace(/([^[\]]+)((?:\s*\[\d+(?:\s*,\s*\d+)*\][.,]?)+)/g, (_, t: string, v: string) => {
    zinnen.push({ tekst: t.trim().replace(/^[.\s]+/, ''), bronnen: [...new Set((v.match(/\d+/g) ?? []).map(Number))] });
    return '';
  });
  if (!zinnen.length || /[\p{L}\d]/u.test(rest)) return fout('zin zonder verwijzing');
  if (zinnen.length > 6) return fout('te lang');
  if (new Set(zinnen.map((z) => z.tekst.toLowerCase())).size < zinnen.length) return fout('herhaling');
  for (const z of zinnen) {
    if (z.bronnen.some((n) => n < 1 || n > stukken.length)) return fout('verwijzing bestaat niet');
    if ((z.tekst.match(/[.!?](?=\s+\p{Lu})/gu) ?? []).length) return fout('zin zonder verwijzing');
    const bron = z.bronnen.map((n) => `${stukken[n - 1].titel}. ${stukken[n - 1].kop}. ${stukken[n - 1].tekst}`).join('\n');
    const inBron = getallen(bron, taal);
    for (const g of getallen(z.tekst.replace(/^\d+[.)]\s+/, ''), taal)) {
      if (!inBron.some((b) => b.getal === g.getal && (!g.eenheid || b.eenheid === g.eenheid))) return fout(`getal niet in de passage: ${g.getal} ${g.eenheid}`.trim());
    }
    const bekend = new Set(woorden(bron).map((w) => stam(w, taal)));
    const inhoud = woorden(z.tekst).filter((w) => w.length > 3 && !/\d/.test(w) && !STOP[taal].has(w));
    const vreemd = inhoud.filter((w) => !bekend.has(stam(w, taal)));
    if (vreemd.length > inhoud.length * 0.35) return fout(`woorden niet in de passage: ${vreemd.join(', ')}`);
  }
  return { goed: true, zinnen };
}
