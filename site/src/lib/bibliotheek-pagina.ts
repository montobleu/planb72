// De pagina /app/bibliotheek/: lijst van naslagwerken, downloads, en de lezer.
import { bewaar, lees, vraagBlijvendeOpslag } from './app';
import {
  bestandVan, bronAdres, naarHash, opslagId, opToestel, PAKKETTEN, pakketVan, uitHash, verwijder, vrijeRuimte,
  type Pakket, type Plek, type Soort, type Staat, type Versie,
} from './bibliotheek';
import type { Bericht, Foutcode, Opdracht } from './bibliotheek-download.worker';
import type { Antwoord, Info, Vragen } from './bibliotheek.worker';
import { Toner } from './bibliotheek-artikel';
import { schil, type SchilFout } from './schil';
import { getekendSchema } from './kleurschema';
import { locale, paginaTaal } from '../i18n/klant';
import { BIBLIOTHEEK, pakketInhoud, pakketNaam } from '../i18n/tools/bibliotheek';

const t = BIBLIOTHEEK[paginaTaal()];
const tl = t.lezer;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function el<K extends keyof HTMLElementTagNameMap>(naam: K, eig: Partial<HTMLElementTagNameMap[K]> = {}, ...kinderen: (Node | string)[]) {
  const e = Object.assign(document.createElement(naam), eig);
  e.append(...kinderen);
  return e;
}
const knop = (tekst: string, doe: () => void, klasse = 'knop', bij = '') => {
  const b = el('button', { type: 'button', className: klasse, textContent: tekst, onclick: doe });
  // Meer dan één knop "Openen" op de pagina: de schermlezer hoort waarvan.
  if (bij) b.setAttribute('aria-label', `${tekst}: ${bij}`);
  return b;
};

const getal = (n: number, d: number) => n.toLocaleString(locale(), { maximumFractionDigits: d });
const grootte = (b: number) => (b >= 1e9 ? `${getal(b / 1e9, 1)} GB` : b >= 1e6 ? `${getal(b / 1e6, b < 1e7 ? 1 : 0)} MB` : `${getal(Math.ceil(b / 1e3), 0)} kB`);
const maand = (d: string) => {
  const m = /^(\d{4})-(\d{2})/.exec(d);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, 1)).toLocaleDateString(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }) : d;
};

// ---------- De leesworker ----------

class Leesfout extends Error { constructor(readonly soort: string, detail: string) { super(detail); } }

let werker: Worker | null = null;
let volgnr = 0;
const wachtend = new Map<number, { ok: (x: any) => void; mis: (e: Error) => void }>();
function vraag<K extends keyof Vragen>(doe: K, v: Vragen[K]['v']): Promise<Vragen[K]['a']> {
  if (!werker) {
    werker = new Worker(new URL('./bibliotheek.worker.ts', import.meta.url), { type: 'module' });
    werker.onmessage = (e: MessageEvent<Antwoord>) => {
      const w = wachtend.get(e.data.nr);
      wachtend.delete(e.data.nr);
      if (e.data.ok) w?.ok(e.data.uit); else w?.mis(new Leesfout(e.data.soort, e.data.detail));
    };
    // De worker zelf viel weg (bv. geheugen vol): alles wat wacht mislukt, en de volgende vraag begint opnieuw.
    werker.onerror = () => {
      for (const w of wachtend.values()) w.mis(new Leesfout('beschadigd', 'worker'));
      wachtend.clear();
      geopend.clear();
      werker?.terminate();
      werker = null;
    };
  }
  return new Promise((ok, mis) => {
    const nr = ++volgnr;
    wachtend.set(nr, { ok, mis });
    werker!.postMessage({ nr, doe, ...v });
  });
}

// ---------- Geopende naslagwerken ----------

type Boek = { pak: string; naam: string; datum: string; info: Info; licentie: { naam: string; url: string } | null };
const geopend = new Map<string, Promise<Boek>>();
/** Rechtstreeks van schijf of USB-stick, zolang deze pagina open is. */
const vanSchijf = new Map<string, { naam: string; delen: File[]; bytes: number }>();

function openBoek(pak: string): Promise<Boek> | null {
  let b = geopend.get(pak);
  if (b) return b;
  const los = vanSchijf.get(pak);
  const staat = los ? undefined : staten.find((s) => s.pakket === pak && s.klaar);
  if (!los && !staat) return null;
  b = (async () => {
    const bestand = staat && (await bestandVan(staat.id));
    const delen = los?.delen ?? (bestand ? [bestand] : null);
    if (!delen) throw new Leesfout('weg', pak);
    const info = await vraag('open', { sleutel: pak, delen });
    const p = pakketVan(pak);
    const m = /^https?:\/\//.test(info.licentie);
    return {
      pak, info,
      naam: p ? pakketNaam(t, p) : info.titel || los?.naam || staat?.eigen?.naam || pak,
      datum: p && staat ? /_(\d{4}-\d{2})[a-z]?\.zim$/.exec(staat.bestand)?.[1] ?? '' : info.datum.slice(0, 7),
      licentie: p ? { naam: p.licentie, url: p.licentie_url } : info.licentie ? { naam: info.licentie, url: m ? info.licentie : '' } : null,
    };
  })();
  geopend.set(pak, b);
  b.catch(() => geopend.delete(pak));
  return b;
}
async function sluitBoek(pak: string) {
  if (!geopend.delete(pak)) return;
  await vraag('sluit', { sleutel: pak }).catch(() => {});
}

// ---------- Downloads ----------

type Taak = { id: string; pakket: string; naam: string; bytes: number; opdracht: Opdracht };
type Toestand = { binnen: number; status: 'wacht' | 'bezig' | 'geen-net' | 'nakijken'; begin: number; tijd: number };

let staten: Staat[] = [];
const rij: Taak[] = [];
const toestand = new Map<string, Toestand>();
const fouten = new Map<string, string>();
let download: { stop(): void } | null = null;
let wakker: { release(): Promise<void> } | null = null;
let hervat: (() => void) | null = null;

async function houdWakker(aan: boolean) {
  try {
    if (aan && !wakker) wakker = await (navigator as any).wakeLock?.request('screen') ?? null;
    else if (!aan && wakker) { await wakker.release(); wakker = null; }
  } catch { wakker = null; }
}

async function plan(taak: Taak) {
  if (rij.some((x) => x.id === taak.id)) return;
  fouten.delete(taak.id);
  const al = staten.find((s) => s.id === taak.id)?.binnen ?? 0;
  const vrij = await vrijeRuimte();
  const nodig = taak.bytes - al;
  // Wat vlak voor of achter in de rij staat, telt mee.
  const bezet = rij.reduce((n, x) => n + x.bytes - (toestand.get(x.id)?.binnen ?? 0), 0);
  if (vrij !== null && nodig * 1.01 + bezet > vrij) {
    fouten.set(taak.id, t.geenRuimte(grootte(nodig), grootte(Math.max(0, vrij - bezet))));
    return teken();
  }
  if (!(await vraagBlijvendeOpslag())) melding(t.nietBlijvend);
  rij.push(taak);
  toestand.set(taak.id, { binnen: al, status: 'wacht', begin: al, tijd: 0 });
  teken();
  if (rij.length === 1) void volgende();
}

async function volgende() {
  const taak = rij[0];
  if (!taak) return houdWakker(false);
  void houdWakker(true);
  let pogingen = 0;
  for (;;) {
    const s = toestand.get(taak.id);
    if (!s) break;
    s.status = 'bezig'; s.begin = s.binnen; s.tijd = performance.now();
    tekenStand(taak.id);
    const voor = s.binnen;
    const uit = await voerUit(taak);
    if (uit.soort === 'klaar') {
      // De vorige versie mag nu weg, en halve downloads van dit pakket ook.
      staten = await opToestel();
      await sluitBoek(taak.pakket);
      for (const oud of staten) if (oud.pakket === taak.pakket && oud.id !== taak.id && !oud.schijf) await verwijder(oud.id).catch(() => {});
      if (vanSchijf.delete(taak.pakket)) { /* de kopie op het toestel neemt het over */ }
      melding(t.klaar(taak.naam));
      break;
    }
    if (uit.soort === 'gestopt') break;
    if (uit.code === 'verbinding' && taak.opdracht.soort === 'haal') {
      // Vanzelf opnieuw: meteen als er weer verbinding is, anders na een steeds langere pauze.
      if (s.binnen > voor) pogingen = 0;
      if (pogingen++ < 6) {
        s.status = 'geen-net';
        tekenStand(taak.id);
        await new Promise<void>((klaar) => { hervat = klaar; setTimeout(klaar, Math.min(60_000, 2000 * 2 ** pogingen)); });
        hervat = null;
        if (toestand.has(taak.id)) continue;
        break;
      }
    }
    fouten.set(taak.id, t.fouten[uit.code]);
    break;
  }
  rij.shift();
  toestand.delete(taak.id);
  await ververs();
  void volgende();
}

function voortgang(taak: Taak, binnen: number) {
  const s = toestand.get(taak.id);
  if (!s) return;
  if (s.binnen > binnen) { s.begin = binnen; s.tijd = performance.now(); }
  s.binnen = binnen;
  s.status = s.binnen >= taak.bytes - 64 ? 'nakijken' : 'bezig';
  tekenStand(taak.id);
}

function voerUit(taak: Taak): Promise<{ soort: 'klaar' } | { soort: 'gestopt' } | { soort: 'fout'; code: Foutcode; detail: string }> {
  const app = schil();
  if (app && taak.opdracht.soort === 'haal') {
    const { bestand, bytes, sha256 } = taak.opdracht.versie;
    const ctrl = new AbortController();
    download = { stop: () => ctrl.abort() };
    return app.haal({ pad: `zim/${bestand}`, bytes, sha256 }, (n) => voortgang(taak, n), ctrl.signal)
      .then(() => ({ soort: 'klaar' as const }), (e: SchilFout) => (ctrl.signal.aborted ? { soort: 'gestopt' as const } : { soort: 'fout' as const, code: e.code ?? 'opslag', detail: e.message }))
      .finally(() => { download = null; });
  }
  return new Promise((klaar) => {
    const w = new Worker(new URL('./bibliotheek-download.worker.ts', import.meta.url), { type: 'module' });
    download = { stop: () => w.postMessage({ soort: 'stop' } satisfies Opdracht) };
    const af = (b: Exclude<Bericht, { soort: 'voortgang' }>) => { w.terminate(); download = null; klaar(b); };
    w.onmessage = (e: MessageEvent<Bericht>) => {
      if (e.data.soort !== 'voortgang') {
        if (e.data.soort === 'fout') console.warn('Bibliotheek:', e.data.code, e.data.detail);
        return af(e.data);
      }
      voortgang(taak, e.data.binnen);
    };
    w.onerror = (e) => af({ soort: 'fout', code: 'opslag', detail: e.message });
    w.postMessage(taak.opdracht);
  });
}

function onderbreek(id: string) {
  if (rij[0]?.id === id) {
    toestand.delete(id);
    download?.stop();
    hervat?.();
  } else {
    const i = rij.findIndex((x) => x.id === id);
    if (i > 0) rij.splice(i, 1);
    toestand.delete(id);
    teken();
  }
}

addEventListener('online', () => hervat?.());
document.addEventListener('visibilitychange', () => { if (!document.hidden && rij.length) { wakker = null; void houdWakker(true); } });

const versieTaak = (p: Pakket, v: Versie): Taak => ({ id: opslagId(v), pakket: p.id, naam: pakketNaam(t, p), bytes: v.bytes, opdracht: { soort: 'haal', pakket: p.id, versie: { bestand: v.bestand, bytes: v.bytes, sha256: v.sha256 } } });

// ---------- De lijst ----------

let meldTijd = 0;
function melding(tekst: string, fout = false) {
  clearTimeout(meldTijd);
  $('bib-melding').replaceChildren(el('p', { className: `melding${fout ? ' gevaar' : ''}`, textContent: tekst }));
  if (!fout) meldTijd = window.setTimeout(() => $('bib-melding').replaceChildren(), 15_000);
}

async function ververs() {
  staten = await opToestel();
  teken();
  const vrij = await vrijeRuimte();
  $('bib-ruimte').textContent = vrij === null ? '' : t.ruimte(grootte(vrij));
}

const standen = new Map<string, HTMLElement>();
function tekenStand(id: string) {
  const s = toestand.get(id), taak = rij.find((x) => x.id === id), vak = standen.get(id);
  if (!s || !taak || !vak) return;
  let balk = vak.querySelector('progress');
  if (!balk) {
    balk = el('progress', { max: 100 });
    balk.setAttribute('aria-label', taak.naam);
    vak.replaceChildren(balk, el('p', { className: 'klein' }));
  }
  const deel = Math.min(1, s.binnen / taak.bytes);
  balk.value = Math.floor(deel * 100);
  const secondes = (performance.now() - s.tijd) / 1000;
  const snelheid = secondes > 3 ? (s.binnen - s.begin) / secondes : 0;
  const rest = snelheid > 0 ? (taak.bytes - s.binnen) / snelheid : 0;
  const tijd = rest > 5400 ? t.uren(Math.round(rest / 3600)) : t.minuten(Math.max(1, Math.round(rest / 60)));
  vak.querySelector('p')!.textContent = s.status === 'wacht' ? t.inWachtrij : s.status === 'geen-net' ? t.opnieuw : s.status === 'nakijken' ? t.nakijken
    : `${t.bezig(grootte(s.binnen), grootte(taak.bytes), `${Math.floor(deel * 100)}%`)}${rest ? `, ${t.rest(tijd)}` : ''}`;
}

/** Eén regel: naam, inhoud, knoppen, en daaronder voortgang of een fout. */
function regel(o: { naam: string; uitleg: string; details: (Node | string)[]; acties: HTMLElement[]; id?: string; stand?: string; aanbevolen?: boolean; taal?: string }) {
  const kop = el('strong', { textContent: o.naam });
  const tekst = el('div', { className: 'tekst' }, el('span', {}, kop, ...(o.aanbevolen ? [' ', el('span', { className: 'label officieel', textContent: t.aanbevolen })] : [])), ...(o.uitleg ? [el('span', { textContent: o.uitleg })] : []), el('span', { className: 'klein' }, ...o.details));
  const li = el('li', { className: o.aanbevolen ? 'aanbevolen' : '' }, tekst, el('div', { className: 'acties' }, ...o.acties));
  const vak = el('div', { className: 'stand' });
  if (o.id) {
    standen.set(o.id, vak);
    const fout = fouten.get(o.id);
    if (fout) vak.append(el('p', { className: 'fout', textContent: fout }));
    else if (o.stand) vak.append(el('p', { className: 'klein', textContent: o.stand }));
  }
  if (toestand.has(o.id ?? '') || vak.childNodes.length) li.append(vak);
  return li;
}

/** Soorten met meer dan één pakket per taal krijgen een eigen kop. */
const GROEPEN = new Set<Soort>(['wikipedia', 'geneeskunde', 'boeken', 'reizen']);

const licentieLink = (p: Pakket) => el('a', { href: p.licentie_url, target: '_blank', rel: 'noopener noreferrer', textContent: p.licentie });

function teken() {
  if ($('bib-lijst').hidden) return;
  // Wat focus had, krijgt die terug: de lijst wordt opnieuw opgebouwd.
  const focus = document.activeElement?.closest('#bib-lijst')?.contains(document.activeElement) ? document.activeElement?.getAttribute('aria-label') : null;
  standen.clear();
  const klaar = staten.filter((s) => s.klaar);

  const toestel: HTMLElement[] = [];
  for (const [pak, b] of vanSchijf) {
    const bezig = toestand.has(pak);
    toestel.push(regel({
      naam: b.naam, uitleg: t.vanSchijf, details: [grootte(b.bytes)], id: pak,
      acties: [knop(t.openen, () => naar(pak), 'knop hoofd', b.naam),
        ...(bezig ? [knop(t.annuleren, () => void annuleer(pak), 'knop', b.naam)] : [
          knop(t.kopieren, () => void plan({ id: pak, pakket: pak, naam: b.naam, bytes: b.bytes, opdracht: { soort: 'kopieer', id: pak, naam: b.naam, delen: b.delen } }), 'knop', b.naam),
          knop(t.sluiten, () => { vanSchijf.delete(pak); void sluitBoek(pak); teken(); }, 'knop', b.naam)])],
    }));
  }
  for (const s of klaar) {
    if (vanSchijf.has(s.id)) continue;
    const p = pakketVan(s.pakket);
    const naam = p ? pakketNaam(t, p) : s.eigen?.naam ?? s.bestand;
    const datum = /_(\d{4}-\d{2})[a-z]?\.zim$/.exec(s.bestand)?.[1];
    const nieuwer = p && !p.extern && p.bestand > s.bestand && !staten.some((x) => x.id === opslagId(p)) && !toestand.has(opslagId(p));
    toestel.push(regel({
      naam, uitleg: p ? pakketInhoud(t, p) : t.gekopieerd, id: s.id,
      details: [[grootte(s.bytes), datum ? t.versie(maand(datum)) : ''].filter(Boolean).join(' · ')],
      acties: [knop(t.openen, () => naar(s.pakket), 'knop hoofd', naam),
        ...(nieuwer ? [knop(t.bijwerken(maand(p.datum)), () => void plan(versieTaak(p, p)), 'knop', naam)] : []),
        ...(s.schijf ? [] : [knop(t.verwijderen, () => void vraagVerwijder(s, naam), 'knop', naam)])],
    }));
  }
  $('bib-toestel').replaceChildren(...toestel);
  $('bib-leeg').hidden = toestel.length > 0;

  const taal = $<HTMLSelectElement>('bib-taal').value;
  const groepen = new Map<Soort | null, HTMLElement[]>();
  for (const p of PAKKETTEN) {
    if (p.taal !== taal) continue;
    // Een halve download van de vorige versie mag nog afgemaakt worden.
    const deel = staten.find((s) => s.pakket === p.id && !s.klaar && [p.bestand, p.vorige?.bestand].includes(s.bestand));
    const versie = deel && deel.bestand === p.vorige?.bestand ? p.vorige : p;
    const id = opslagId(versie);
    const bezig = toestand.has(id);
    if (klaar.some((s) => s.pakket === p.id) && !bezig && !deel) continue;
    const naam = `${pakketNaam(t, p)}, ${pakketInhoud(t, p)}`;
    const acties: HTMLElement[] = [];
    if (p.extern) acties.push(el('a', { className: 'knop', href: bronAdres(p), target: '_blank', rel: 'noopener noreferrer', textContent: t.extern }));
    else if (bezig) acties.push(knop(rij[0]?.id === id ? t.pauzeren : t.annuleren, () => onderbreek(id), 'knop', naam));
    else if (deel) acties.push(knop(t.hervatten, () => void plan(versieTaak(p, versie)), 'knop hoofd', naam));
    else acties.push(knop(t.downloaden, () => void plan(versieTaak(p, versie)), p.aanbevolen ? 'knop hoofd' : 'knop', naam));
    if (deel && (bezig ? rij[0]?.id === id : true)) acties.push(knop(t.annuleren, () => void annuleer(id), 'knop', naam));
    // Onder een eigen kop is de naam al gezegd: dan staat de inhoud vooraan.
    const groep = GROEPEN.has(p.soort) ? p.soort : null;
    const li = regel({
      naam: groep ? pakketInhoud(t, p) : pakketNaam(t, p), uitleg: groep ? '' : pakketInhoud(t, p), id, aanbevolen: p.aanbevolen, acties,
      details: [`${grootte(versie.bytes)} · ${maand(versie === p ? p.datum : /_(\d{4}-\d{2})/.exec(versie.bestand)![1])} · `, licentieLink(p), ...(p.extern ? [el('br'), t.externUitleg] : [])],
      stand: deel && !bezig ? t.onvolledig(grootte(deel.binnen), grootte(deel.bytes)) : undefined,
    });
    groepen.set(groep, [...(groepen.get(groep) ?? []), li]);
  }
  $('bib-catalogus').replaceChildren(...[...groepen].flatMap(([groep, lijst]) => [
    el('h3', { textContent: groep ? t.soort[groep][0] : t.andere }),
    ...(groep ? [el('p', { className: 'dempen', textContent: t.soort[groep][1] })] : []),
    el('ul', { className: 'bib-lijst' }, ...lijst),
  ]));
  for (const x of rij) tekenStand(x.id);
  if (focus) document.querySelector<HTMLElement>(`#bib-lijst [aria-label="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}

async function annuleer(id: string) {
  if (toestand.has(id)) {
    onderbreek(id);
    // Wachten tot de worker het bestand losgelaten heeft.
    for (let i = 0; i < 50 && rij.some((x) => x.id === id); i++) await new Promise((r) => setTimeout(r, 100));
  }
  fouten.delete(id);
  await verwijder(id).catch(() => {});
  await ververs();
}

async function vraagVerwijder(s: Staat, naam: string) {
  const d = $<HTMLDialogElement>('bib-verwijder');
  d.querySelector('h1')!.textContent = t.verwijderVraag(naam);
  d.querySelector('p')!.textContent = [t.komtVrij(grootte(s.bytes)), pakketVan(s.pakket) ? t.alleenOnline : ''].join(' ');
  d.returnValue = '';
  d.addEventListener('close', async () => {
    if (d.returnValue !== 'ja') return;
    await sluitBoek(s.pakket);
    try { await verwijder(s.id); } catch { fouten.set(s.id, t.fouten.bezet); }
    await ververs();
  }, { once: true });
  d.showModal();
}

/** Een eigen bestand rechtstreeks openen, zonder kopiëren. Delen van een geknipt bestand horen bij elkaar. */
async function kiesBestand(lijst: File[]) {
  if (!lijst.length) return;
  const delen = [...lijst].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const naam = delen[0].name.replace(/\.zim[a-z]{0,2}$/i, '');
  const proef = 'proef';
  try {
    const info = await vraag('open', { sleutel: proef, delen });
    await vraag('sluit', { sleutel: proef });
    // Vast kenmerk uit het bestand zelf, zodat bladwijzers blijven werken als je het later opnieuw opent.
    const pak = `eigen-${info.uuid.slice(0, 16)}`;
    await sluitBoek(pak);
    vanSchijf.set(pak, { naam: info.titel || naam, delen, bytes: delen.reduce((n, d) => n + d.size, 0) });
    naar(pak);
  } catch (e) {
    const soort = (e as Leesfout).soort as keyof typeof t.zimFouten;
    melding(`${naam}: ${t.zimFouten[soort] ?? t.zimFouten.beschadigd}`, true);
  }
}

// ---------- De lezer ----------

type Merk = { pak: string; pad: string; titel: string; boek: string };
let toner: Toner | null = null;
let huidig: { plek: Plek; boek: Boek; titel: string } | null = null;
const LETTERS = [0.85, 1, 1.15, 1.3, 1.5, 1.75, 2];
/** Scrolplaats per stap in de geschiedenis van de browser. */
const plaatsen = new Map<number, number>();
let stapNr = 0, hoogsteStap = 0;

function naar(pak: string, pad = '', anker = '') { location.hash = naarHash(pak, pad, anker); }

function letters(stap = 0) {
  const nu = lees('bibliotheek-letters', 1);
  const i = Math.max(0, Math.min(LETTERS.length - 1, LETTERS.indexOf(nu) + stap));
  if (stap) bewaar('bibliotheek-letters', LETTERS[i]);
  $('bib-inhoud').style.zoom = String(LETTERS[i]);
  $<HTMLButtonElement>('bib-kleiner').disabled = i === 0;
  $<HTMLButtonElement>('bib-groter').disabled = i === LETTERS.length - 1;
}

const merken = (soort: 'bladwijzers' | 'geschiedenis') => lees<Merk[]>(`bibliotheek-${soort}`, []);
const zelfde = (a: { pak: string; pad: string }, b: { pak: string; pad: string }) => a.pak === b.pak && a.pad === b.pad;

function bladwijzerknop() {
  const b = $<HTMLButtonElement>('bib-bewaar');
  const aan = !!huidig && merken('bladwijzers').some((m) => zelfde(m, huidig!.plek));
  b.textContent = aan ? tl.bewaard : tl.bewaar;
  b.disabled = !huidig;
}

function tekenMerken() {
  for (const soort of ['bladwijzers', 'geschiedenis'] as const) {
    const lijst = merken(soort);
    $(`bib-${soort}`).replaceChildren(...(lijst.length ? lijst.map((m) => {
      const a = el('a', { href: naarHash(m.pak, m.pad), onclick: () => $<HTMLDialogElement>('bib-merken').close() }, el('span', { textContent: m.titel }), el('span', { className: 'klein', textContent: m.boek }));
      const li = el('li', {}, a);
      if (soort === 'bladwijzers') {
        const b = knop('×', () => { bewaar('bibliotheek-bladwijzers', merken('bladwijzers').filter((x) => !zelfde(x, m))); tekenMerken(); bladwijzerknop(); }, '');
        b.setAttribute('aria-label', tl.wis(m.titel));
        li.append(b);
      }
      return li;
    }) : [el('li', { className: 'dempen', textContent: soort === 'bladwijzers' ? tl.geenBladwijzers : tl.geenGeschiedenis })]));
  }
  $('bib-wis').hidden = !merken('geschiedenis').length;
}

let blobs: string[] = [];
function maakLeeg() {
  toner?.leeg();
  $('bib-anders').replaceChildren();
  $('bib-voet').replaceChildren();
  for (const u of blobs.splice(0)) URL.revokeObjectURL(u);
}

function bericht(kop: string, uitleg: string, ...extra: Node[]) {
  $('bib-anders').replaceChildren(el('h1', { textContent: kop }), el('p', { textContent: uitleg }), ...extra);
}

let beurt = 0;
/** Tijdens het wisselen krimpt de pagina en verspringt ze: die plaats hoort bij geen enkel artikel. */
let wisselt = false;
async function toonPlek(plek: Plek) {
  const ik = ++beurt;
  wisselt = true;
  $('bib-stap').textContent = '';
  const wacht = setTimeout(() => { if (ik === beurt) $('bib-stap').textContent = tl.laden; }, 250);
  try {
    const belofte = openBoek(plek.pak);
    if (!belofte) {
      maakLeeg();
      huidig = null;
      $('bib-naam').textContent = '';
      bericht(tl.nietOpToestel, plek.pak.startsWith('eigen-') ? tl.opnieuwOpenen : t.lead, el('p', {}, el('a', { className: 'knop hoofd', href: '#', textContent: tl.alle })));
      return;
    }
    const boek = await belofte;
    if (ik !== beurt) return;
    $('bib-naam').textContent = boek.naam;
    $<HTMLInputElement>('bib-vraag').setAttribute('aria-label', tl.zoekIn(boek.naam));
    if (toner && huidig?.boek.pak !== plek.pak) toner.leeg(true);

    const { documenten, hoofd } = boek.info;
    if (documenten.length && (!plek.pad || plek.pad === hoofd)) {
      maakLeeg();
      klaarMet(plek, boek, boek.info.titel || boek.naam, null);
      $('bib-anders').replaceChildren(el('h1', { textContent: boek.info.titel || boek.naam }), el('p', { className: 'dempen', textContent: boek.info.uitleg }),
        el('ul', { className: 'bib-lijst' }, ...documenten.flatMap((d) => d.paden.map((pad, i) => el('li', {}, el('div', { className: 'tekst' },
          el('a', { href: naarHash(plek.pak, pad), textContent: d.paden.length > 1 ? `${d.titel} (${i + 1})` : d.titel }), el('span', { className: 'klein', textContent: [d.uitleg, d.auteur].filter(Boolean).join(' · ') })))))));
      return;
    }

    const inhoud = await vraag('lees', { sleutel: plek.pak, pad: plek.pad });
    if (ik !== beurt) return;
    if (!inhoud) {
      maakLeeg();
      huidig = null;
      bericht(tl.nietGevonden, tl.nietGevondenUitleg);
      $<HTMLInputElement>('bib-vraag').value = plek.pad.replaceAll('_', ' ').split('/').pop()!;
      return;
    }
    if (inhoud.mime.startsWith('text/html') || inhoud.mime === 'application/xhtml+xml') {
      for (const u of blobs.splice(0)) URL.revokeObjectURL(u);
      toner ??= new Toner($('bib-artikel'), (pad) => vraag('lees', { sleutel: huidigPak, pad }), (pad, anker) => naarHash(huidigPak, pad, anker), { extern: tl.extern });
      huidigPak = plek.pak;
      toner.gastheer.dataset.schema = getekendSchema();
      const a = await toner.toon(new TextDecoder().decode(inhoud.data), inhoud.pad);
      if (!a || ik !== beurt) return;
      $('bib-anders').replaceChildren();
      klaarMet({ ...plek, pad: inhoud.pad }, boek, a.titel || inhoud.titel, a.origineel);
    } else {
      maakLeeg();
      const u = URL.createObjectURL(new Blob([inhoud.data], { type: inhoud.mime }));
      blobs.push(u);
      const naam = inhoud.pad.split('/').pop() || inhoud.titel;
      const titel = documenten.find((d) => d.paden.includes(inhoud.pad))?.titel ?? naam;
      klaarMet({ ...plek, pad: inhoud.pad }, boek, titel, null);
      if (inhoud.mime === 'application/pdf') {
        bericht(titel, `${tl.pdf}, ${grootte(inhoud.data.byteLength)}`, el('div', { className: 'knoppen' },
          el('a', { className: 'knop hoofd', href: u, target: '_blank', textContent: tl.pdfOpenen }), el('a', { className: 'knop', href: u, download: naam, textContent: tl.pdfBewaren })));
        // Alleen waar de browser zelf een volledige pdf-weergave heeft; elders toont een kader enkel de eerste pagina.
        if (navigator.pdfViewerEnabled && matchMedia('(min-width: 700px)').matches) $('bib-anders').append(el('iframe', { src: u, title: titel }));
      } else if (inhoud.mime.startsWith('image/')) $('bib-anders').replaceChildren(el('h1', { textContent: titel }), el('img', { src: u, alt: titel }));
      else if (inhoud.mime.startsWith('text/plain')) $('bib-anders').replaceChildren(el('h1', { textContent: titel }), el('pre', { textContent: new TextDecoder().decode(inhoud.data) }));
      else bericht(titel, tl.geenWeergave, el('div', { className: 'knoppen' }, el('a', { className: 'knop', href: u, download: naam, textContent: tl.pdfBewaren })));
    }
  } catch (e) {
    if (ik !== beurt) return;
    maakLeeg();
    huidig = null;
    console.warn('Bibliotheek:', e);
    const soort = (e as Leesfout).soort as keyof typeof t.zimFouten;
    if (soort === 'weg') { vanSchijf.delete(plek.pak); void sluitBoek(plek.pak); }
    bericht(t.zimFouten[soort] ?? t.zimFouten.beschadigd, '', el('p', {}, el('a', { className: 'knop hoofd', href: '#', textContent: tl.alle })));
  } finally {
    clearTimeout(wacht);
    if (ik === beurt) {
      $('bib-stap').textContent = '';
      bladwijzerknop();
      naarPlaats(plek);
      wisselt = false;
    }
  }
}
let huidigPak = '';

function naarPlaats(plek: Plek) {
  const oud = plaatsen.get(stapNr);
  if (oud !== undefined) scrollTo(0, oud);
  else if (!(plek.anker && toner?.naarAnker(plek.anker))) scrollTo(0, 0);
  if (!(document.activeElement?.closest('#bib-merken'))) $('bib-inhoud').focus({ preventScroll: true });
}

/** Na het tonen: titel, bronvermelding en geschiedenis. */
function klaarMet(plek: Plek, boek: Boek, titel: string, origineel: string | null) {
  huidig = { plek, boek, titel };
  document.title = `${titel} · ${boek.naam} · PlanB72`;
  bewaar('bibliotheek-geschiedenis', [{ pak: plek.pak, pad: plek.pad, titel, boek: boek.naam }, ...merken('geschiedenis').filter((m) => !zelfde(m, plek))].slice(0, 100));
  const link = (href: string, tekst: string) => el('a', { href, textContent: tekst, target: '_blank', rel: 'noopener noreferrer', title: tl.extern });
  const p = el('p', {}, tl.uit(boek.naam, boek.datum ? maand(boek.datum) : ''), ' ');
  if (boek.licentie) p.append(`${tl.licentieVan}: `, boek.licentie.url ? link(boek.licentie.url, boek.licentie.naam) : boek.licentie.naam, '. ');
  else p.append(tl.licentieOnbekend, ' ');
  if (origineel) p.append(link(origineel, tl.origineel), '. ', tl.beeldlicentie);
  $('bib-voet').replaceChildren(p);
}

// ---------- Zoeken ----------

let zoekTijd = 0;
function zoekNu() {
  const veld = $<HTMLInputElement>('bib-vraag'), vak = $('bib-treffers'), stand = $('bib-stand');
  const tekst = veld.value.trim();
  const boek = plekNu?.pak;
  if (!tekst || !boek) { vak.hidden = true; return; }
  const wacht = setTimeout(() => { stand.textContent = tl.bezig; vak.hidden = false; }, 300);
  return vraag('zoek', { sleutel: boek, tekst, max: 40 }).then((r) => {
    if (!r || veld.value.trim() !== tekst) return;
    stand.textContent = r.length ? tl.aantal(r.length) : tl.geen;
    vak.querySelector('ul')!.replaceChildren(...r.map((x) => el('li', {}, el('a', { href: naarHash(boek, x.pad), onclick: () => sluitZoek() },
      el('span', { textContent: x.titel }), ...(x.doel || x.uitleg ? [el('span', { className: 'klein', textContent: x.doel ? tl.synoniem(x.doel) : x.uitleg! })] : [])))));
    vak.scrollTop = 0;
    vak.hidden = false;
    return r;
  }).catch(() => { vak.hidden = true; }).finally(() => clearTimeout(wacht));
}
function sluitZoek() {
  $('bib-treffers').hidden = true;
  $<HTMLInputElement>('bib-vraag').value = '';
}

// ---------- Route ----------

/**
 * Een link naar een artikel is een gewoon adres (#/pakket/artikel), maar dat blijft niet in de adresbalk staan:
 * de bezoekersstatistiek leest het adres van de pagina, en wat iemand opzoekt gaat niemand aan. De plaats
 * verhuist meteen naar history.state. Bij het laden doet een klein script in de pagina hetzelfde.
 */
type Stap = { bib?: number; plek?: string };
let plekNu: Plek | null = null;
let getoond = '';

async function route() {
  const staat = (history.state ?? {}) as Stap;
  const hash = location.hash;
  if (hash && !hash.startsWith('#/')) {
    // Een gewoon anker, zoals de link naar de inhoud: we blijven waar we zijn.
    if (staat.bib === undefined) history.replaceState({ ...staat, bib: stapNr, plek: plekNu ? naarHash(plekNu.pak, plekNu.pad, plekNu.anker) : '' }, '');
    return;
  }
  const adres = hash || staat.plek || '';
  if (typeof staat.bib === 'number') stapNr = staat.bib;
  else {
    stapNr = hoogsteStap = stapNr + 1;
    for (const k of plaatsen.keys()) if (k >= stapNr) plaatsen.delete(k);
  }
  if (hash || staat.bib === undefined) history.replaceState({ ...staat, bib: stapNr, plek: adres }, '', location.pathname + location.search);
  // Eén stap geeft soms twee gebeurtenissen (popstate en hashchange).
  if (getoond === `${stapNr} ${adres}`) return;
  getoond = `${stapNr} ${adres}`;
  const plek = (plekNu = uitHash(adres));
  hoogsteStap = Math.max(hoogsteStap, stapNr);
  $<HTMLButtonElement>('bib-terug').disabled = stapNr <= 1;
  $<HTMLButtonElement>('bib-vooruit').disabled = stapNr >= hoogsteStap;
  sluitZoek();

  const was = $('bib-lijst').hidden;
  $('bib-lijst').hidden = !!plek;
  $('bib-lezer').hidden = !plek;
  if (plek) return toonPlek(plek);
  beurt++;
  wisselt = false;
  maakLeeg();
  huidig = null;
  document.title = `${t.titel} · PlanB72`;
  teken();
  if (was) scrollTo(0, plaatsen.get(stapNr) ?? 0);
}

export async function startBibliotheek() {
  history.scrollRestoration = 'manual';
  addEventListener('scroll', () => { if (!wisselt) plaatsen.set(stapNr, scrollY); }, { passive: true });
  letters();

  $('bib-taal').addEventListener('change', teken);
  $('bib-kies').addEventListener('click', () => $('bib-bestand').click());
  $<HTMLInputElement>('bib-bestand').addEventListener('change', (e) => {
    const veld = e.target as HTMLInputElement;
    void kiesBestand([...(veld.files ?? [])]);
    veld.value = '';
  });
  $('bib-alle').addEventListener('click', (e) => { e.preventDefault(); location.hash = '#/'; });

  $('bib-terug').addEventListener('click', () => history.back());
  $('bib-vooruit').addEventListener('click', () => history.forward());
  const pak = () => plekNu?.pak;
  $('bib-hoofd').addEventListener('click', () => { const p = pak(); if (p) naar(p); });
  $('bib-toeval').addEventListener('click', async () => {
    const p = pak();
    const pad = p && (await vraag('willekeurig', { sleutel: p }).catch(() => null));
    if (p && pad) naar(p, pad);
  });
  $('bib-kleiner').addEventListener('click', () => letters(-1));
  $('bib-groter').addEventListener('click', () => letters(1));
  $('bib-bewaar').addEventListener('click', () => {
    if (!huidig) return;
    const { plek, boek, titel } = huidig, al = merken('bladwijzers');
    bewaar('bibliotheek-bladwijzers', al.some((m) => zelfde(m, plek)) ? al.filter((m) => !zelfde(m, plek)) : [{ pak: plek.pak, pad: plek.pad, titel, boek: boek.naam }, ...al]);
    bladwijzerknop();
  });
  $('bib-lijsten').addEventListener('click', () => { tekenMerken(); $<HTMLDialogElement>('bib-merken').showModal(); });
  $('bib-wis').addEventListener('click', () => { bewaar('bibliotheek-geschiedenis', []); tekenMerken(); });

  const veld = $<HTMLInputElement>('bib-vraag'), vak = $('bib-treffers');
  veld.addEventListener('input', () => { clearTimeout(zoekTijd); zoekTijd = window.setTimeout(zoekNu, 120); });
  veld.addEventListener('focus', () => { 
    if (veld.value && vak.hidden) void zoekNu();
    // De eerste zoekvraag leest de titellijst in: dat gebeurt al terwijl iemand begint te typen.
    const p = pak();
    if (p && !veld.value) void vraag('zoek', { sleutel: p, tekst: 'a', max: 1 }).catch(() => {});
  });
  $('bib-zoek').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearTimeout(zoekTijd);
    const r = await zoekNu(), p = pak();
    if (r?.length && p) { sluitZoek(); naar(p, r[0].pad); }
  });
  $('bib-zoek').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { vak.hidden = true; veld.focus(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const links = [veld, ...vak.querySelectorAll('a')];
    const i = links.indexOf(document.activeElement as HTMLInputElement) + (e.key === 'ArrowDown' ? 1 : -1);
    if (vak.hidden || i < 0 || i >= links.length) return;
    e.preventDefault();
    links[i].focus();
  });
  document.addEventListener('pointerdown', (e) => { if (!(e.target as Element).closest('#bib-zoek')) vak.hidden = true; });
  document.addEventListener('pb72-kleurschema', () => { $('bib-artikel').dataset.schema = getekendSchema(); });

  if (!schil() && (typeof (globalThis as any).FileSystemFileHandle === 'undefined' || !(await navigator.storage?.getDirectory?.().catch(() => null)))) melding(t.geenOpslag, true);
  await ververs();
  // In de app lopen downloads door als deze pagina dicht is.
  const lopend = new Set(await schil()?.lopend());
  for (const p of PAKKETTEN) for (const v of [p, p.vorige]) if (v && lopend.has(`zim/${v.bestand}`)) void plan(versieTaak(p, v));
  addEventListener('hashchange', () => void route());
  addEventListener('popstate', () => void route());
  // Een klik op het oorspronkelijke artikel hoort evenmin in de statistiek.
  $('bib-voet').addEventListener('click', (e) => e.stopPropagation());
  await route();
}
