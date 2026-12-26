// De pagina /app/vraag/: index laden, zoeken en de passages letterlijk uit de bewaarde pagina's tonen.
import { VRAAG } from '../../i18n/tools/vraag';
import { isTaal, pad, type Taal } from '../../i18n/talen';
import { acutePaginas, leesIndex, zoek, type Treffer, type Uitslag, type VraagIndex } from './index.ts';
import { magSamenvatten } from './controle.ts';
import { blokkenVan } from './blokken.ts';
import { stam, woorden } from './taal.ts';

/** Samenvatten door een taalmodel. Uit: de kwaliteit is niet goed genoeg om te tonen (metingen in docs/vraag.md). */
const LAAG2 = false;

const l = document.documentElement.lang;
const taal: Taal = isTaal(l) ? l : 'nl';
const t = VRAAG[taal];

let index: Promise<VraagIndex> | null = null;
/** De index van deze taal; staat met de app op het toestel. Mislukt het laden, dan probeert de volgende vraag opnieuw. */
function laadIndex() {
  index ??= fetch(pad(taal, '/app/vraag/index.bin'))
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((b) => leesIndex(new Uint8Array(b)))
    .catch((e) => { index = null; throw e; });
  return index;
}

const paginas = new Map<string, Promise<Element[]>>();
/** De blokken van een inhoudspagina, uit de pagina zelf (offline uit de cache van de service worker). */
function laadBlokken(p: string) {
  if (!paginas.has(p)) {
    paginas.set(p, fetch(pad(taal, `/app/${p}/`))
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((html) => blokkenVan(new DOMParser().parseFromString(html, 'text/html')))
      .catch((e) => { paginas.delete(p); throw e; }));
  }
  return paginas.get(p)!;
}

const el = <K extends keyof HTMLElementTagNameMap>(naam: K, eig: Partial<HTMLElementTagNameMap[K]> = {}, ...kinderen: (Node | string)[]) => {
  const e = Object.assign(document.createElement(naam), eig);
  e.append(...kinderen);
  return e;
};

/** Woorden uit de vraag licht markeren; de tekst zelf verandert niet. */
function markeer(wortel: Element, termen: Set<string>) {
  const loper = document.createTreeWalker(wortel, NodeFilter.SHOW_TEXT);
  const knopen: Text[] = [];
  while (loper.nextNode()) knopen.push(loper.currentNode as Text);
  for (const k of knopen) {
    const stukken = k.data.split(/([\p{L}\p{M}]{3,})/u);
    if (!stukken.some((s, i) => i % 2 && termen.has(stam(woorden(s)[0] ?? '', taal)))) continue;
    k.replaceWith(...stukken.map((s, i) => (i % 2 && termen.has(stam(woorden(s)[0] ?? '', taal)) ? el('mark', {}, s) : s)));
  }
}

/** Twee stukken onder dezelfde kop worden één passage, in de volgorde van de gids. */
function voegSamen(treffers: Treffer[]): Treffer[] {
  const uit: Treffer[] = [];
  for (const x of treffers) {
    const al = uit.find((y) => y.pagina === x.pagina && y.passage.anker === x.passage.anker && y.passage.kop === x.passage.kop);
    if (!al) { uit.push({ ...x }); continue; }
    const begin = Math.min(al.passage.begin, x.passage.begin);
    al.passage = { ...al.passage, begin, aantal: Math.max(al.passage.begin + al.passage.aantal, x.passage.begin + x.passage.aantal) - begin };
  }
  return uit;
}

const adres = (x: Treffer) => pad(taal, `/app/${x.pagina.pad}/`) + (x.passage.anker ? `#${x.passage.anker}` : '');

/** Eén passage: soort, titel met link naar de kop, de tekst en een link naar het vervolg. */
async function toonPassage(x: Treffer, termen: Set<string>, dringend: boolean) {
  const kop = el('h3', {},
    el('span', { className: 'soort' }, t.soort[x.pagina.pad.split('/')[0]] ?? ''),
    el('a', { href: adres(x) }, x.passage.kop ? `${x.pagina.titel} › ${x.passage.kop}` : x.pagina.titel));
  const tekst = el('div', { className: 'tekst' });
  try {
    const blokken = (await laadBlokken(x.pagina.pad)).slice(x.passage.begin, x.passage.begin + x.passage.aantal);
    for (const b of blokken) {
      const kopie = document.importNode(b, true);
      kopie.removeAttribute('id');
      kopie.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
      // Een sprong binnen de pagina wordt een link naar die pagina.
      kopie.querySelectorAll('a[href^="#"]').forEach((a) => a.setAttribute('href', pad(taal, `/app/${x.pagina.pad}/`) + a.getAttribute('href')));
      if (kopie.matches('table')) tekst.append(el('div', { className: 'tabel-wrap', tabIndex: 0 }, kopie));
      else tekst.append(kopie);
    }
    markeer(tekst, termen);
  } catch {
    tekst.append(el('p', { className: 'dempen' }, t.tekstOntbreekt));
  }
  return el('article', { className: `passage${dringend ? ' dringend' : ''}` }, kop, tekst,
    el('p', { className: 'verder' }, el('a', { href: adres(x) }, `${t.verder}: ${x.pagina.titel}`)));
}

/** Lange passages inkorten, met een knop om alles te tonen. Pas na het invoegen: de hoogte moet gekend zijn. */
function kortIn(wortel: ParentNode) {
  wortel.querySelectorAll<HTMLElement>('.passage .tekst').forEach((tekst) => {
    if (tekst.scrollHeight < 560) return;
    tekst.classList.add('ingekort');
    // Een link in het verborgen deel krijgt anders focus zonder zichtbaar te zijn.
    const open = () => { tekst.classList.remove('ingekort'); knop.remove(); };
    const knop = el('button', { type: 'button', className: 'knop meer niet-afdrukken', onclick: open }, t.helePassage);
    tekst.addEventListener('focusin', open, { once: true });
    tekst.after(knop);
  });
}

async function samenvatting(vraag: string, u: Uitslag, passages: HTMLElement[], nogDezeVraag: () => boolean) {
  const treffers = voegSamen(u.treffers.slice(0, 5));
  const stukken = treffers.map((x, i) => ({ titel: x.pagina.titel, kop: x.passage.kop, tekst: (passages[i].querySelector('.tekst')?.textContent ?? '').replace(/\s+/g, ' ').trim() }));
  const mag = magSamenvatten(vraag, taal, { ...u, treffers }, stukken);
  if (!mag) return;
  passages.forEach((p, i) => { p.id = `passage-${i + 1}`; });
  const { maakPaneel } = await import('./paneel.ts');
  const paneel = await maakPaneel(vraag, mag.map((i) => stukken[i]), mag.map((i) => `passage-${i + 1}`), taal);
  if (paneel && nogDezeVraag()) document.querySelector('#antwoord > h2')?.before(paneel);
}

let beurt = 0;
async function beantwoord(vraag: string) {
  const deze = ++beurt;
  const status = document.getElementById('vraagstatus')!;
  const doel = document.getElementById('antwoord')!;
  if (!vraag) { status.textContent = t.leeg; return; }
  let ix: VraagIndex;
  try { ix = await laadIndex(); } catch { status.textContent = t.fout; return; }
  const u = zoek(ix, vraag);
  const acuut = acutePaginas(vraag, taal).filter((p) => ix.paginas.some((x) => x.pad === p));
  const nieuw = document.createDocumentFragment();

  if (acuut.length) {
    const links = acuut.map((p) => el('a', { className: 'knop hoofd', href: pad(taal, `/app/${p}/`) }, ix.paginas.find((x) => x.pad === p)!.titel));
    nieuw.append(el('section', { className: 'melding gevaar' },
      el('p', {}, el('strong', {}, t.eerst)), el('p', {}, t.eerstUitleg), el('div', { className: 'knoppen' }, ...links)));
  }
  const passages = await Promise.all(voegSamen(u.treffers.slice(0, u.sterk ? 5 : 3)).map((x) => toonPassage(x, u.termen, acuut.includes(x.pagina.pad))));
  if (deze !== beurt) return; // intussen een nieuwe vraag
  if (u.sterk) {
    nieuw.append(el('h2', {}, t.passages), ...passages);
    status.textContent = t.aantal(passages.length);
  } else {
    nieuw.append((document.getElementById('nietgevonden') as HTMLTemplateElement).content.cloneNode(true));
    if (passages.length) {
      const verwant = el('details', { id: 'verwant' }, el('summary', {}, t.verwant), ...passages);
      verwant.addEventListener('toggle', () => kortIn(verwant), { once: true });
      nieuw.append(verwant);
    }
    status.textContent = t.nietGevonden;
  }
  // De voorbeelden zijn niet meer nodig en duwen op een telefoon het antwoord uit beeld.
  document.getElementById('voorbeelden')!.hidden = true;
  doel.replaceChildren(nieuw);
  if (u.sterk) kortIn(doel);
  if (LAAG2) void samenvatting(vraag, u, passages, () => deze === beurt);
  // Op een aanraakscherm het toetsenbord sluiten, anders bedekt het het antwoord.
  if (matchMedia('(pointer: coarse)').matches) document.getElementById('vraag')!.blur();
  status.scrollIntoView({ block: 'nearest' });
  const eerste = doel.firstElementChild!;
  if (eerste.getBoundingClientRect().top > innerHeight * 0.6) status.scrollIntoView({ block: 'start' });
}

export function startVraag() {
  const formulier = document.getElementById('vraagformulier') as HTMLFormElement;
  const veld = document.getElementById('vraag') as HTMLInputElement;
  formulier.addEventListener('submit', (e) => {
    e.preventDefault();
    void beantwoord(veld.value.trim());
  });
  document.querySelectorAll<HTMLButtonElement>('[data-voorbeeld]').forEach((b) =>
    b.addEventListener('click', () => { veld.value = b.textContent ?? ''; void beantwoord(veld.value); }));
  // De index alvast klaarzetten zodra iemand begint te typen.
  veld.addEventListener('focus', () => void laadIndex().catch(() => {}), { once: true });
}
