// Het paneel van laag 2 op /app/vraag/, boven de passages. Alleen geladen als LAAG2 in pagina.ts aanstaat.
import { VRAAGMODEL } from '../../i18n/tools/vraagmodel';
import { LOCALE, type Taal } from '../../i18n/talen';
import type { Stuk } from './controle.ts';
import { MODEL, download, kanModel, ontbreekt, vatSamen, verwijder } from './laag2.ts';

const el = <K extends keyof HTMLElementTagNameMap>(naam: K, eig: Partial<HTMLElementTagNameMap[K]> = {}, ...kinderen: (Node | string)[]) => {
  const e = Object.assign(document.createElement(naam), eig);
  e.append(...kinderen);
  return e;
};

/** Het paneel voor één vraag, of null als dit toestel geen model kan draaien. `ids[i]` is het id van passage i op de pagina. */
export async function maakPaneel(vraag: string, stukken: Stuk[], ids: string[], taal: Taal): Promise<HTMLElement | null> {
  if (!(await kanModel())) return null;
  const t = VRAAGMODEL[taal];
  const gb = (b: number) => new Intl.NumberFormat(LOCALE[taal], { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(b / 1e9);
  const inhoud = el('div');
  const status = el('p', { className: 'klein' });
  status.setAttribute('role', 'status');
  const paneel = el('section', { className: 'kaart-blok niet-afdrukken', id: 'samenvatting' }, el('h2', {}, t.titel), inhoud, status);

  const toonDownload = (nog: number) => {
    const balk = el('progress', { max: MODEL.bytes, value: MODEL.bytes - nog, hidden: nog === MODEL.bytes });
    balk.setAttribute('aria-label', t.balk);
    const stand = el('span', { className: 'klein' });
    let stop: AbortController | null = null;
    const knop = el('button', { type: 'button', className: 'knop' }, nog === MODEL.bytes ? t.downloaden : t.verder);
    knop.onclick = async () => {
      if (stop) { stop.abort(); return; }
      stop = new AbortController();
      knop.textContent = t.pauze;
      balk.hidden = false;
      status.textContent = '';
      try {
        await download((b) => { balk.value = b; stand.textContent = ` ${t.voortgang(gb(b), gb(MODEL.bytes))}`; }, stop.signal);
        toonKlaar();
      } catch {
        status.textContent = t.mislukt;
        knop.textContent = t.verder;
      }
      stop = null;
    };
    inhoud.replaceChildren(el('p', {}, t.uitleg(MODEL.naam, gb(MODEL.bytes))), el('p', {}, balk, stand), el('div', { className: 'knoppen' }, knop));
  };

  const toonKlaar = () => {
    const vat = el('button', { type: 'button', className: 'knop hoofd' }, t.vatSamen);
    const weg = el('button', { type: 'button', className: 'knop' }, t.verwijderen);
    vat.onclick = async () => {
      vat.disabled = true;
      status.textContent = t.bezig;
      const o = await vatSamen(vraag, stukken, taal).catch((e) => { console.error(e); return null; });
      if (o && !o.goed) console.info(`Samenvatting geweigerd: ${o.reden}`);
      status.textContent = '';
      if (!o?.goed) { inhoud.replaceChildren(el('p', {}, t.geen)); return; }
      const zinnen = o.zinnen.flatMap((z) => [z.tekst, ...z.bronnen.flatMap((n) => [' ', el('a', { href: `#${ids[n - 1]}` }, `(${t.bron(n)})`)]), ' ']);
      inhoud.replaceChildren(el('p', { className: 'melding waarschuwing' }, t.label), el('p', {}, ...zinnen));
    };
    weg.onclick = async () => { if (confirm(t.verwijderVraag)) { await verwijder(); toonDownload(MODEL.bytes); } };
    inhoud.replaceChildren(el('div', { className: 'knoppen' }, vat, weg));
  };

  const nog = (await ontbreekt()).reduce((s, b) => s + b.bytes, 0);
  if (nog) toonDownload(nog); else toonKlaar();
  return paneel;
}
