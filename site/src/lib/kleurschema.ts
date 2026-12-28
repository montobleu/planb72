// Kleurschema: 'dark' (standaard) of 'light'. Er is bewust geen "zoals het toestel":
// PlanB72 start donker, zuinig op de batterij; wie licht wil, kiest dat zelf.
// De keuze staat in localStorage en wordt weerspiegeld in <meta name="color-scheme">.

export type Keuze = 'light' | 'dark';
const SLEUTEL = 'pb72-kleurschema';

const meta = () => document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');

export function huidigeKeuze(): Keuze {
  try {
    return localStorage.getItem(SLEUTEL) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

/** Het schema dat nu getekend wordt. */
export function getekendSchema(): Keuze {
  return meta()?.content === 'light' ? 'light' : 'dark';
}

export function zetKeuze(keuze: Keuze) {
  try {
    if (keuze === 'dark') localStorage.removeItem(SLEUTEL);
    else localStorage.setItem(SLEUTEL, 'light');
  } catch {}
  pasToe(keuze);
}

export function wissel() {
  zetKeuze(getekendSchema() === 'light' ? 'dark' : 'light');
}

function pasToe(keuze: Keuze) {
  const m = meta();
  if (m) m.content = keuze;
  document.dispatchEvent(new CustomEvent('pb72-kleurschema', { detail: keuze }));
}

/**
 * Bijdragen en beheer staan op beheer.planb72.org, waar de opslag van planb72.org niet leesbaar is (en omgekeerd).
 * Een link daarheen neemt de keuze mee; Thema.astro en public/beheer/thema.js lezen ze.
 */
const APART = /^\/(?:[a-z]{2}\/)?(?:bijdragen|beheer)(?:\/|$)/;
export function metSchema(href: string, hier: Location | URL = location, keuze: Keuze = getekendSchema()): string {
  const u = new URL(href, hier.href);
  const eigen = u.hostname === 'planb72.org' || u.hostname.endsWith('.planb72.org');
  if (u.hostname === hier.hostname ? !APART.test(u.pathname) || APART.test(hier.pathname) : !eigen) return href;
  u.searchParams.set('schema', keuze);
  return u.href;
}
const neemMee = (e: Event) => {
  const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
  if (a && /^https?:$/.test(a.protocol)) { const naar = metSchema(a.href); if (naar !== a.href) a.href = naar; }
};

/** Blijf synchroon met andere tabbladen, en met de andere hostnaam. */
export function volgWijzigingen() {
  // Bij de klik zelf, zodat de laatste keuze telt; ook voor een nieuw tabblad via het contextmenu of de middelste knop.
  for (const s of ['click', 'auxclick', 'contextmenu']) document.addEventListener(s, neemMee, true);
  addEventListener('storage', (e) => {
    if (e.key === SLEUTEL) pasToe(huidigeKeuze());
  });
}
