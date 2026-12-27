// Landinfo tonen op noodnummers, info, nucleair en schuilen. België staat in de pagina zelf; elk ander
// land is een klein bestand per taal (/app/landinfo/<land>/, in de offline kern van de app).
import { alleLanden, hoofdland } from './landkeuze';
import { appPad } from '../i18n/klant';

export const DELEN = ['nummers-dringend', 'nummers-overig', 'info', 'nucleair-advies', 'nucleair-planning', 'schuilen-advies', 'schuilen-netwerk'] as const;
export type Deel = (typeof DELEN)[number];

const SLEUTEL = 'pb72-toon-land';
const geladen = new Map<string, Promise<Document | null>>();

/** Het land dat de pagina nu toont: tijdelijk gekozen, anders het eigen land. */
export const toonLand = () => document.documentElement.dataset.toonLand ?? hoofdland();

function haal(code: string) {
  if (!geladen.has(code)) {
    geladen.set(code, fetch(appPad(`/app/landinfo/${code}/`))
      .then(async (r) => (r.ok ? new DOMParser().parseFromString(await r.text(), 'text/html') : null))
      .then((d) => (d?.querySelector('template[data-deel]') ? d : null))
      .catch(() => null)
      .then((d) => { if (!d) geladen.delete(code); return d; }));
  }
  return geladen.get(code)!;
}

async function toon(code: string) {
  const html = document.documentElement;
  html.dataset.toonLand = code;
  const plaatsen = [...document.querySelectorAll<HTMLElement>('[data-landdeel]')];
  const lijst = document.querySelector<HTMLElement>('.bronvermelding');
  const mist = document.getElementById('land-mist');
  if (mist) mist.hidden = true;
  const weg = () => document.querySelectorAll('[data-land-extern]').forEach((e) => e.remove());
  if (code === 'be') weg();
  else {
    const doc = await haal(code);
    if (toonLand() !== code) return; // intussen een ander land gekozen
    weg();
    if (!doc) { if (mist) mist.hidden = false; return; }
    const stuk = (deel: string) => [...(doc.querySelector<HTMLTemplateElement>(`template[data-deel="${deel}"]`)?.content.children ?? [])]
      .map((e) => { const k = document.importNode(e, true) as HTMLElement; k.dataset.landExtern = ''; return k; });
    for (const p of plaatsen) p.append(...stuk(p.dataset.landdeel!));
    // Bronnen onderaan: alleen die van de delen op deze pagina, en geen dubbels.
    const ol = lijst?.querySelector('ol');
    if (ol) {
      const er = new Set([...ol.querySelectorAll<HTMLElement>('li')].filter((li) => !li.dataset.landen).map((li) => li.querySelector('a')?.href));
      const soorten = new Set(plaatsen.map((p) => p.dataset.landdeel!.split('-')[0]));
      for (const s of soorten) for (const li of stuk(`bronnen-${s}`)) {
        const href = li.querySelector('a')?.href;
        if (!er.has(href)) { er.add(href); ol.append(li); }
      }
    }
  }
  document.dispatchEvent(new CustomEvent('pb72-landinfo', { detail: code }));
}

export function startLandinfo() {
  const kiezer = document.querySelector<HTMLSelectElement>('#landkiezer');
  const zet = (code: string) => { if (kiezer) kiezer.value = code; return toon(code); };
  kiezer?.addEventListener('change', () => {
    try { sessionStorage.setItem(SLEUTEL, kiezer.value); } catch {}
    toon(kiezer.value);
  });
  document.addEventListener('pb72-landen', () => {
    try { sessionStorage.removeItem(SLEUTEL); } catch {}
    zet(hoofdland());
  });
  const nu = toonLand();
  zet(alleLanden().includes(nu) ? nu : hoofdland());
}
