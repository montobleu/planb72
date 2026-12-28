// @ts-check
// Overzicht van de kaartpunten: een plek kiezen op de kaart, en wat er onlangs over plekken voorgesteld is.
import { api, h, label, pad, param, select, t, tijd, veld, vervang } from './gemeen.js';
import { leesVul } from './plekvorm.js';
import { LAGEN, bewerkPad, kaartkader, kenmerk, laagNaam, landNaam } from './plekdelen.js';

const onthoud = (/** @type {string} */ k, /** @type {string} */ std) => { try { return localStorage.getItem(k) || std; } catch { return std; } };

export async function plekken(/** @type {HTMLElement} */ doel) {
  const [landen, recent] = await Promise.all([fetch('/bijdragen/landen.json').then((r) => r.json()), api('plekken')]);
  const kies = (/** @type {string} */ w, /** @type {any} */ in_, /** @type {string} */ std) => (Object.hasOwn(in_, w) ? w : std);
  const laag = /** @type {HTMLSelectElement} */ (select({ name: 'laag' }, Object.keys(LAGEN).map((l) => [l, laagNaam(l)]), kies(param('laag') || onthoud('pb72-plek-laag', ''), LAGEN, 'apotheken')));
  const land = /** @type {HTMLSelectElement} */ (select({ name: 'land' }, /** @type {[string, string][]} */ (Object.keys(landen).map((c) => [c, landNaam(c)])).sort((a, b) => a[1].localeCompare(b[1])),
    kies(param('land') || onthoud('pb72-plek-land', ''), landen, 'be')));
  const vlak = h('div'), lijst = h('div'), nieuw = h('a', { class: 'knop hoofd' }, t('plk_toevoegen'));
  /** @type {ReturnType<typeof kaartkader> | null} */ let kaart = null;

  // Waar de kaart in de app stond, en wat iemand daar al over een plek invulde.
  const { naar, zoom, ...vul } = leesVul();
  let begin = Array.isArray(naar) && naar.every(Number.isFinite) ? { naar, zoom: Number(zoom) || 15 } : {};
  const metVul = Object.keys(vul).length ? '#vul=' + encodeURIComponent(JSON.stringify(vul)) : '';

  const plekPad = (/** @type {string} */ id) => `plekken/${land.value}/${laag.value}/${id}`;
  const toonLijst = (/** @type {any} */ b) => {
    // Nieuw vertrekt van waar de kaart nu staat; achter # gaat dat niet naar de server.
    nieuw.setAttribute('href', pad(bewerkPad(plekPad('nieuw'))) + (b && !b.ver ? '#vul=' + encodeURIComponent(JSON.stringify({ naar: [b.lon, b.lat] })) : ''));
    if (!b) return vervang(lijst);
    vervang(lijst, h('h2', null, t('plk_beeld')), b.ver ? h('p', null, t('plk_zoom')) : b.lijst.length ? h('ul', { class: 'lijst met-acties kolommen' }, b.lijst.map((/** @type {any} */ p) => h('li', null,
      h('span', { class: 'titel' }, String(p.naam)), p.adres && h('span', { class: 'meta' }, String(p.adres)),
      h('span', { class: 'acties' }, h('a', { href: pad(bewerkPad(plekPad(String(p.id)))) + metVul, 'aria-label': `${t('verbeter')}: ${p.naam}` }, t('verbeter')))))) : h('p', null, t('plk_geen')));
  };
  const toonKaart = () => {
    kaart?.weg();
    toonLijst(null);
    history.replaceState(null, '', `?laag=${laag.value}&land=${land.value}`);
    try { localStorage.setItem('pb72-plek-laag', laag.value); localStorage.setItem('pb72-plek-land', land.value); } catch { /* dan niet */ }
    kaart = kaartkader({ modus: 'plek', land: land.value, laag: laag.value, ...begin }, (b) => {
      if (b.beeld) toonLijst(b.beeld);
      if (b.plek) location.assign(pad(bewerkPad(plekPad(String(b.plek.id)))) + metVul);
    });
    begin = {};
    vervang(vlak, kaart.el);
  };
  laag.addEventListener('change', toonKaart);
  land.addEventListener('change', toonKaart);

  vervang(doel, h('p', { class: 'lead' }, t('plk_lead')),
    h('div', { class: 'rij formulier' }, veld(t('plk_laag'), laag), veld(t('plk_land'), land), nieuw), vlak, lijst,
    recent.length > 0 && h('section', null, h('h2', null, t('plk_recent')), h('ul', { class: 'lijst met-acties kolommen' }, recent.map((/** @type {any} */ p) => h('li', null,
      h('span', { class: 'titel' }, p.titel),
      h('span', { class: 'statussen' }, p.open > 0 && label(t('open_n', p.open), 'bezig'), p.gewijzigd && label(t(p.status === 'gesloten' ? 'pls_gesloten' : 'plk_gewijzigd')), p.gewijzigd && !p.online && label(t('nog_niet_online'), 'bezig')),
      h('span', { class: 'meta' }, kenmerk(p.id, ''), ' · ', tijd(p.tijd)),
      h('span', { class: 'acties' }, h('a', { href: pad(bewerkPad(p.id)), 'aria-label': `${t('verbeter')}: ${p.titel}` }, t('verbeter')),
        h('a', { href: `${pad('geschiedenis/')}?tekst=${encodeURIComponent(p.id)}`, 'aria-label': `${t('geschiedenis')}: ${p.titel}` }, t('geschiedenis'))))))));
  toonKaart();
}
