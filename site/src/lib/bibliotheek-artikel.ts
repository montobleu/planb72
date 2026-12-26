// Een artikel uit een ZIM-bestand veilig en leesbaar tonen in een shadow root.
//  - De HTML wordt met DOMParser gelezen (voert niets uit) en knoop voor knoop overgezet: alleen elementen en
//    attributen uit de lijsten hieronder. Scripts, frames, formulieren, objecten en gebeurtenisattributen
//    bestaan in het resultaat niet. Er wordt nooit HTML als tekst opnieuw ingelezen.
//  - Afbeeldingen en stijlen komen uit het ZIM, als blob. Wat naar buiten wijst, wordt niet geladen.
//  - Interne links worden adressen van de app, externe links krijgen een teken en openen apart.
import { kleurCss, kleurWaarde } from './donkerkleur.ts';
import { volgLink } from './zim.ts';

export type Lezer = (pad: string) => Promise<{ data: ArrayBuffer; mime: string } | null>;
export type Artikel = {
  titel: string;
  /** Het oorspronkelijke adres, als het artikel dat vermeldt. */
  origineel: string | null;
  taal: string;
  rtl: boolean;
};

const HTML = new Set(('a abbr acronym address article aside b bdi bdo big blockquote br caption center cite code col colgroup data dd del details dfn div dl dt em figcaption figure font footer '
  + 'h1 h2 h3 h4 h5 h6 header hgroup hr i img ins kbd li main mark nav ol p picture pre q rb rp rt rtc ruby s samp section small span strike strong sub summary sup table tbody td tfoot th thead time tr tt u ul var wbr').split(' '));
/** Verdwijnen met hun inhoud. Andere onbekende elementen verdwijnen, maar hun inhoud blijft. */
const WEG = new Set('script style noscript template iframe frame frameset object embed applet portal form input button select textarea option link meta base title head audio video source track canvas map area dialog slot foreignobject animate animatemotion animatetransform set handler listener'.split(' '));
const SVG = new Set('svg g path rect circle ellipse line polyline polygon text tspan textpath defs clippath lineargradient radialgradient stop marker pattern mask symbol use title desc'.split(' '));
const MATHML = new Set(('math mrow mi mn mo ms mtext mspace mfrac msqrt mroot mstyle merror mpadded mphantom mfenced menclose msub msup msubsup munder mover munderover mmultiscripts mprescripts none '
  + 'mtable mtr mtd semantics').split(' '));
const ALGEMEEN = new Set('class id title lang dir role style align valign width height colspan rowspan scope headers start reversed value type datetime cite alt open span border cellpadding cellspacing nowrap abbr'.split(' '));
const SVG_ATTR = /^(d|x|y|x1|x2|y1|y2|dx|dy|cx|cy|r|rx|ry|fx|fy|width|height|viewbox|points|transform|fill|fill-(rule|opacity)|stroke|stroke-[a-z]+|opacity|offset|stop-(color|opacity)|gradient(units|transform)|clip-(path|rule)|clippathunits|mask|marker-(start|mid|end)|marker(width|height|units)|orient|refx|refy|pattern(units|transform|contentunits)|preserveaspectratio|text-anchor|font-(size|family|weight|style)|dominant-baseline|class|id|style)$/i;
const MATH_ATTR = /^(display|displaystyle|mathvariant|mathsize|scriptlevel|stretchy|symmetric|largeop|movablelimits|accent|accentunder|fence|separator|form|lspace|rspace|minsize|maxsize|linethickness|width|height|depth|voffset|columnalign|rowalign|columnspacing|rowspacing|columnspan|rowspan|open|close|separators|notation|class|id|dir)$/i;

const SVGNS = 'http://www.w3.org/2000/svg', MATHNS = 'http://www.w3.org/1998/Math/MathML', HTMLNS = 'http://www.w3.org/1999/xhtml';

/** Een lege afbeelding die de plaats van een weggelaten foto inneemt (pakketten zonder beelden). */
const plaatshouder = (src: string) => src.startsWith('data:image/svg+xml') && /fill(%3D|=)(%22|["'])transparent/i.test(src) && src.length < 1500;
const veiligeData = (s: string) => /^data:image\/(png|gif|jpeg|webp|avif|svg\+xml)[;,]/i.test(s);

/** Stijltekst zonder iets dat naar buiten gaat. `url` geeft voor een verwijzing een blob-adres of niets. */
export function schoonStijl(css: string, url: (u: string) => string | null): string {
  return kleurCss(css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/@font-face\s*\{[^}]*\}/gi, '')
    .replace(/(^|[;{\s])(color-scheme|behavior|-moz-binding)\s*:[^;}]*/gi, '$1')
    .replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"']*))\s*\)/gi, (_, a, b, c) => {
      const u = (a ?? b ?? c ?? '').trim();
      const naar = veiligeData(u) || u.startsWith('#') ? u : url(u);
      return naar ? `url("${naar.replace(/["\\\n]/g, encodeURIComponent)}")` : 'none';
    })
    .replace(/(?:-webkit-)?image-set\(|\bsrc\(/gi, 'ongeldig('));
}

/** html, body en :root bestaan niet in een shadow root: daar staan twee gewone elementen voor in de plaats. */
export function schoonSelector(s: string): string {
  return s.replace(/:root\b/g, '.zim-html').replace(/(^|[\s>+~,(])(html|body)(?![\w-])/gi, (_, voor: string, naam: string) => `${voor}.zim-${naam.toLowerCase()}`);
}

function bewerkRegels(lijst: CSSStyleSheet | CSSGroupingRule) {
  for (let i = lijst.cssRules.length - 1; i >= 0; i--) {
    const r = lijst.cssRules[i];
    if (r instanceof CSSStyleRule) {
      const s = schoonSelector(r.selectorText);
      if (s !== r.selectorText) r.selectorText = s;
    // Een eigen donkere stijl van het naslagwerk zou onze omzetting nog eens omkeren.
    } else if (r instanceof CSSMediaRule && /prefers-color-scheme/.test(r.conditionText)) lijst.deleteRule(i);
    else if ('cssRules' in r && 'deleteRule' in r) bewerkRegels(r as CSSGroupingRule);
  }
}

/** Eigen stijl, ná die van het naslagwerk: passend in de app, leesbaar op een smal scherm. */
const EIGEN = `
:host { display: block; contain: layout paint style; }
.zim-html { display: block; color: var(--tekst); overflow-wrap: break-word; line-height: 1.6; }
.zim-html, .zim-body { background: transparent !important; min-inline-size: 0 !important; max-inline-size: none !important; block-size: auto !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
.zim-body { color: var(--tekst) !important; font-size: 1rem !important; font-family: var(--font) !important; }
.zim-body :is(h1, h2, h3, h4, h5, h6) { color: var(--tekst); font-family: var(--font); line-height: 1.25; }
.zim-body h1 { font-size: 1.7rem; } .zim-body h2 { font-size: 1.35rem; } .zim-body h3 { font-size: 1.15rem; }
.zim-body a[href] { color: var(--link); }
.zim-body a[href].extern { background-image: none !important; padding-inline-end: 0 !important; }
.zim-body a[href].extern::after { content: "\\2197"; font-size: 0.8em; margin-inline-start: 0.15em; text-decoration: none; display: inline-block; }
.zim-body a:not([href]) { color: inherit; text-decoration: none; background-image: none !important; padding-inline-end: 0 !important; }
.zim-body :focus-visible { outline: 3px solid var(--merk); outline-offset: 2px; }
.zim-body img { max-inline-size: 100%; block-size: auto; background-color: light-dark(transparent, #fff); }
.zim-body img:not([src]) { background-color: var(--bg-3); }
.zim-body img.formule { background-color: transparent; }
:host([data-schema="dark"]) .zim-body img.formule { filter: invert(1); }
.zim-body figure { max-inline-size: 100%; }
.zim-body :is(pre, .tabel) { overflow-x: auto; max-inline-size: 100%; }
.zim-body .tabel { overscroll-behavior-x: contain; }
.zim-body .tabel > table { margin-inline: 0; }
.zim-body.page-list-home #container { display: block; position: static; block-size: auto; background: none; }
.zim-body.page-list-home #content { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); gap: 12px; inline-size: auto; background: none; font-size: 1rem; }
.zim-body.page-list-home #content .item { inline-size: auto; border: 1px solid var(--rand); border-radius: var(--radius); }
.zim-body.page-list-home .item img { inline-size: 100%; block-size: 7rem; object-fit: contain; transition: none; transform: none; }
.zim-body.page-list-home .item figcaption { position: static; inline-size: auto; background: none; color: inherit; transition: none; }
.zim-body [id] { scroll-margin-top: 9rem; }
.zim-body .mw-page-container, .zim-body .mw-content-container, .zim-body .mw-page-container-inner { display: block !important; padding: 0 !important; max-inline-size: none !important; min-block-size: 0 !important; background: transparent !important; }
.zim-body .mw-body, .zim-body .vector-body { padding: 0 !important; margin: 0 !important; font-size: 1rem !important; }
@media (max-width: 640px) {
  .zim-body :is(.infobox, .infobox_v2, .infobox_v3, .toccolours, .thumb, figure, .tright, .tleft, .floatright, .floatleft) { float: none !important; margin-inline: 0 !important; max-inline-size: 100% !important; }
  .zim-body .infobox-vak { float: none !important; margin: 0 0 1rem !important; }
  .zim-body .tabel > .infobox { inline-size: 100% !important; }
}
`;

export class Toner {
  private wortel: ShadowRoot;
  private eigen = new CSSStyleSheet();
  private bladen = new Map<string, Promise<CSSStyleSheet | null>>();
  private vaste: string[] = [];
  private tijdelijk: string[] = [];
  private kijker: IntersectionObserver | null = null;
  private beurt = 0;
  readonly gastheer: HTMLElement;
  private lees: Lezer;
  private adres: (pad: string, anker: string) => string;
  private teksten: { extern: string };

  constructor(gastheer: HTMLElement, lees: Lezer, adres: (pad: string, anker: string) => string, teksten: { extern: string }) {
    this.gastheer = gastheer;
    this.lees = lees;
    this.adres = adres;
    this.teksten = teksten;
    this.wortel = gastheer.shadowRoot ?? gastheer.attachShadow({ mode: 'open' });
    this.eigen.replaceSync(EIGEN);
  }

  /** Alles van het vorige artikel vrijgeven; met `alles` ook de stijlen van dit naslagwerk. */
  leeg(alles = false) {
    this.beurt++;
    this.kijker?.disconnect();
    this.wortel.replaceChildren();
    for (const u of this.tijdelijk.splice(0)) URL.revokeObjectURL(u);
    if (alles) { for (const u of this.vaste.splice(0)) URL.revokeObjectURL(u); this.bladen.clear(); }
  }

  private async blob(pad: string, bewaar: string[]): Promise<string | null> {
    const r = await this.lees(pad).catch(() => null);
    if (!r || !/^(image\/|application\/octet-stream)/.test(r.mime)) return null;
    const u = URL.createObjectURL(new Blob([r.data], { type: r.mime }));
    bewaar.push(u);
    return u;
  }

  /** Verwijzingen in een stijltekst eerst ophalen, dan de tekst zuiveren. */
  private async stijl(css: string, vanPad: string, bewaar: string[]): Promise<string> {
    const urls = new Map<string, string | null>();
    for (const m of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"']*))\s*\)/gi)) {
      const u = (m[1] ?? m[2] ?? m[3] ?? '').trim();
      if (!urls.has(u) && urls.size < 60 && !/^(data:|#)/.test(u) && !/\.(woff2?|ttf|eot|otf)([?#]|$)/i.test(u)) urls.set(u, null);
    }
    await Promise.all([...urls.keys()].map(async (u) => {
      const naar = volgLink(vanPad, u);
      if (naar) urls.set(u, await this.blob(naar.pad, bewaar));
    }));
    return schoonStijl(css, (u) => urls.get(u) ?? null);
  }

  private blad(pad: string) {
    let b = this.bladen.get(pad);
    if (!b) {
      b = (async () => {
        const r = await this.lees(pad).catch(() => null);
        if (!r) return null;
        return this.maakBlad(await this.stijl(new TextDecoder().decode(r.data), pad, this.vaste));
      })();
      this.bladen.set(pad, b);
    }
    return b;
  }
  private maakBlad(css: string) {
    const b = new CSSStyleSheet();
    b.replaceSync(css);
    bewerkRegels(b);
    return b;
  }

  /** Toont een HTML-pagina. Geeft null als er intussen een andere gevraagd werd. */
  async toon(html: string, pad: string): Promise<Artikel | null> {
    this.leeg();
    const beurt = this.beurt;
    const doc = new DOMParser().parseFromString(html, 'text/html');

    const bladen: Promise<CSSStyleSheet | null>[] = [];
    for (const el of doc.querySelectorAll('link[rel~="stylesheet"][href], style')) {
      if (el.closest('noscript, svg')) continue;
      if (el.localName === 'style') bladen.push(this.stijl(el.textContent ?? '', pad, this.tijdelijk).then((c) => this.maakBlad(c)));
      else {
        const media = el.getAttribute('media');
        const naar = volgLink(pad, el.getAttribute('href')!);
        if (naar && (!media || /all|screen/i.test(media))) bladen.push(this.blad(naar.pad));
      }
    }

    const htmlEl = document.createElement('div'), bodyEl = document.createElement('div');
    htmlEl.className = `zim-html ${doc.documentElement.className}`;
    bodyEl.className = `zim-body ${doc.body.className}`;
    const lang = doc.documentElement.lang, rtl = doc.documentElement.dir === 'rtl' || doc.body.dir === 'rtl';
    if (lang) htmlEl.lang = lang;
    if (rtl) htmlEl.dir = 'rtl';
    htmlEl.append(bodyEl);
    const beelden: [HTMLImageElement, string][] = [];
    for (const k of doc.body.childNodes) this.neemOver(k, bodyEl, pad, beelden);
    this.tabellen(bodyEl);

    const klaar = await Promise.all(bladen);
    if (beurt !== this.beurt) return null;
    this.wortel.adoptedStyleSheets = [...klaar.filter((b) => b !== null), this.eigen];
    this.wortel.replaceChildren(htmlEl);
    this.laadBeelden(beelden, beurt);

    const canon = doc.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '';
    return {
      titel: doc.querySelector('h1')?.textContent?.trim() || doc.title.trim(),
      origineel: /^https?:\/\//.test(canon) ? canon : null,
      taal: lang, rtl,
    };
  }

  private neemOver(k: Node, naar: Element, pad: string, beelden: [HTMLImageElement, string][]) {
    if (k.nodeType === Node.TEXT_NODE) { naar.append(k.nodeValue ?? ''); return; }
    if (!(k instanceof Element)) return;
    const naam = k.localName.toLowerCase();
    if (WEG.has(naam)) return;
    const door = (doel: Element) => { for (const kind of k.childNodes) this.neemOver(kind, doel, pad, beelden); };

    if (k.namespaceURI === SVGNS) {
      if (!SVG.has(naam)) return;
      const el = document.createElementNS(SVGNS, k.localName);
      for (const a of k.attributes) {
        if (a.localName === 'href') { if (naam === 'use' && a.value.startsWith('#')) el.setAttribute('href', a.value); }
        else if (a.localName === 'style') el.setAttribute('style', schoonStijl(a.value, () => null));
        else if (SVG_ATTR.test(a.name) && !/url\(\s*["']?(?!#)/i.test(a.value)) el.setAttribute(a.name, /^(fill|stroke|stop-color)$/.test(a.name) ? '' : a.value);
      }
      // Presentatieattributen kennen light-dark() niet overal: zet kleuren als stijl.
      for (const n of ['fill', 'stroke', 'stop-color']) {
        const v = k.getAttribute(n);
        if (v === null) continue;
        el.removeAttribute(n);
        if (!/url\(\s*["']?(?!#)/i.test(v) && !(el as SVGElement).style.getPropertyValue(n)) (el as SVGElement).style.setProperty(n, kleurWaarde(v));
      }
      door(el);
      naar.append(el);
      return;
    }
    if (k.namespaceURI === MATHNS) {
      if (!MATHML.has(naam)) return;
      const el = document.createElementNS(MATHNS, k.localName);
      for (const a of k.attributes) if (MATH_ATTR.test(a.name)) el.setAttribute(a.name, a.value);
      door(el);
      naar.append(el);
      return;
    }
    if (k.namespaceURI !== HTMLNS) return;
    if (!HTML.has(naam)) { door(naar); return; }
    if (naam === 'img') { this.beeld(k, naar, pad, beelden); return; }
    // Een kader met alleen een weggelaten foto en een bijschrift zegt niets meer.
    if ((naam === 'figure' || k.classList.contains('thumb')) && k.querySelector('img') && [...k.querySelectorAll('img')].every((i) => plaatshouder(i.getAttribute('src') ?? ''))) return;

    const el = document.createElement(naam);
    for (const a of k.attributes) {
      const n = a.name.toLowerCase();
      if (n === 'style') el.setAttribute('style', schoonStijl(a.value, () => null));
      else if (ALGEMEEN.has(n) || n.startsWith('aria-')) el.setAttribute(n, a.value);
    }
    // Oude kleurattributen als stijl, zodat ze ook in het donker kloppen.
    const achter = k.getAttribute('bgcolor'), voor = naam === 'font' ? k.getAttribute('color') : null;
    if (achter && !el.style.backgroundColor) el.style.backgroundColor = kleurWaarde(achter, true);
    if (voor && !el.style.color) el.style.color = kleurWaarde(voor);

    if (naam === 'a') this.link(k, el as HTMLAnchorElement, pad);
    door(el);
    naar.append(el);
  }

  private link(k: Element, el: HTMLAnchorElement, pad: string) {
    const naam = k.getAttribute('name');
    if (naam && !el.id) el.id = naam;
    const href = k.getAttribute('href')?.trim();
    if (!href) return;
    if (href.startsWith('#')) {
      const anker = volgLink(pad, href)?.anker ?? '';
      el.setAttribute('href', this.adres(pad, anker));
      return;
    }
    const naar = volgLink(pad, href);
    if (naar) { el.setAttribute('href', this.adres(naar.pad, naar.anker)); return; }
    let u: URL;
    try { u = new URL(href, 'https://zim.invalid/'); } catch { return; }
    if (u.protocol === 'geo:' || !['http:', 'https:', 'mailto:', 'tel:'].includes(u.protocol)) return;
    el.setAttribute('href', u.href);
    el.classList.add('extern');
    el.target = '_blank';
    el.rel = 'noopener noreferrer nofollow';
    el.title = `${this.teksten.extern}: ${u.host || u.pathname}`;
  }

  private beeld(k: Element, naar: Element, pad: string, beelden: [HTMLImageElement, string][]) {
    const src = (k.getAttribute('src') || k.getAttribute('data-src') || '').trim();
    if (!src || plaatshouder(src)) return;
    const el = document.createElement('img');
    for (const n of ['alt', 'title', 'class', 'width', 'height']) { const v = k.getAttribute(n); if (v !== null) el.setAttribute(n, v); }
    const stijl = k.getAttribute('style');
    if (stijl) el.setAttribute('style', schoonStijl(stijl, () => null));
    if (!el.alt) el.alt = '';
    if (/\bmwe-math|\btex\b/.test(el.className)) el.classList.add('formule');
    if (veiligeData(src)) el.src = src;
    else {
      const bron = volgLink(pad, src);
      if (!bron) return;
      beelden.push([el, bron.pad]);
    }
    el.decoding = 'async';
    naar.append(el);
  }

  /** Brede tabellen schuiven in hun eigen vak, niet de hele pagina. */
  private tabellen(wortel: Element) {
    for (const t of wortel.querySelectorAll('table')) {
      if (t.parentElement?.closest('table')) continue;
      const vak = document.createElement('div');
      vak.className = 'tabel';
      // Zwevende infoboxen blijven zweven, met hun vak erbij.
      if (/infobox/i.test(t.className)) { vak.style.cssText = 'float:inline-end;margin-inline-start:1rem'; vak.classList.add('infobox-vak'); }
      t.replaceWith(vak);
      vak.append(t);
    }
  }

  private laadBeelden(beelden: [HTMLImageElement, string][], beurt: number) {
    const bron = new Map(beelden);
    this.kijker = new IntersectionObserver((lijst) => {
      for (const { isIntersecting, target } of lijst) {
        if (!isIntersecting) continue;
        this.kijker?.unobserve(target);
        const img = target as HTMLImageElement;
        void this.blob(bron.get(img)!, this.tijdelijk).then((u) => {
          if (beurt !== this.beurt) { if (u) URL.revokeObjectURL(u); return; }
          if (u) img.src = u; else img.replaceWith(img.alt);
        });
      }
    }, { rootMargin: '800px' });
    for (const [img] of beelden) this.kijker.observe(img);
  }

  /** Naar een plaats in het artikel; false als die er niet is. */
  naarAnker(anker: string): boolean {
    const el = anker ? this.wortel.getElementById(anker) : null;
    if (!el) return false;
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
    el.scrollIntoView({ block: 'start' });
    return true;
  }
}
