// @ts-check
// Alle versies van een tekst: lijst, twee versies vergelijken en terugdraaien.
import { api, bezig, ga, h, keuze, label, mag, pad, param, redenVeld, select, t, tijd, veld, venster, vervang, wie, zetTitel } from './gemeen.js';
import { bewerkPad, isPlek, plekVergelijking } from './plekdelen.js';
import { vergelijking } from './vergelijking.js';

export async function geschiedenis(/** @type {HTMLElement} */ doel, /** @type {any} */ s) {
  const id = param('tekst');
  if (!id) return ga(pad('teksten/'));
  const plek = isPlek(id);
  const g = await api('geschiedenis?id=' + encodeURIComponent(id));
  zetTitel(`${t('ges_titel')}: ${g.titel}`);
  /** @type {Map<string, any>} */ const bewaard = new Map();
  const haal = async (/** @type {string} */ vid) => { if (!bewaard.has(vid)) bewaard.set(vid, await api('versie/' + vid)); return bewaard.get(vid); };

  const opties = /** @type {[string, string][]} */ (g.versies.map((/** @type {any} */ v) => [String(v.id), `${v.nr} · ${new Date(v.tijd).toLocaleDateString(document.documentElement.lang)}`]));
  const van = /** @type {HTMLSelectElement} */ (select({ name: 'van' }, opties, param('van') || opties[Math.min(1, opties.length - 1)][0]));
  const naar = /** @type {HTMLSelectElement} */ (select({ name: 'naar' }, opties, param('naar') || opties[0][0]));
  const beeld = h('section', { tabindex: '-1' });
  const nrVan = (/** @type {string} */ vid) => g.versies.find((/** @type {any} */ v) => String(v.id) === vid)?.nr;

  const vergelijk = async () => {
    const [a, b] = await Promise.all([haal(van.value), haal(naar.value)]);
    const [oud, nieuw] = a.nr <= b.nr ? [a, b] : [b, a];
    history.replaceState(null, '', `?tekst=${encodeURIComponent(id)}&van=${oud.id}&naar=${nieuw.id}`);
    vervang(beeld, h('h2', null, `${t('versie_n', oud.nr)} → ${t('versie_n', nieuw.nr)}`), plek ? plekVergelijking(oud.inhoud, nieuw.inhoud) : h('div', { lang: g.taal }, vergelijking(oud.inhoud, nieuw.inhoud)));
  };
  const toonVersie = async (/** @type {string} */ v1, /** @type {string} */ v2) => { van.value = v1; naar.value = v2; await vergelijk(); beeld.scrollIntoView({ block: 'start' }); beeld.focus({ preventScroll: true }); };

  const terug = async (/** @type {any} */ v) => {
    let uit = /** @type {any} */ (null);
    const gelukt = await venster({
      titel: t('terugdraaien'), knop: t('terugdraaien'),
      inhoud: [h('p', null, t('terug_uit', v.nr)), redenVeld(t('motivatie'), 'motivatie'), mag('tekst.terugdraaien') && keuze('checkbox', 'direct', 'ja', t('terug_direct'))],
      actie: async (d) => { uit = await api('terugdraaien', { versie: v.id, motivatie: d.get('motivatie'), direct: d.has('direct') }); },
    });
    if (!gelukt) return;
    if (uit.nr) ga(`${pad('voorstel/')}?nr=${uit.nr}`, t('ingediend', uit.nr));
    else ga(`${pad('geschiedenis/')}?tekst=${encodeURIComponent(id)}`, t('teruggedraaid'));
  };

  const knop = h('button', { class: 'knop', type: 'submit' }, t('vergelijk'));
  vervang(doel,
    h('p', { class: 'lead' }, t(plek ? 'plk_ges_lead' : 'ges_lead')),
    h('div', { class: 'knoppen' }, h('a', { class: 'knop', href: pad(bewerkPad(id)) }, t('verbeter')),
      s.ik && h('a', { class: 'knop', href: `${pad('voorstellen/')}?tekst=${encodeURIComponent(id)}` }, t('nav_voorstellen'))),
    g.versies.length > 1 && h('form', { class: 'rij formulier', onsubmit: (/** @type {Event} */ e) => { e.preventDefault(); bezig(knop, vergelijk); } }, veld(t('van'), van), veld(t('naar'), naar), knop),
    beeld,
    h('h2', null, t('ges_titel')),
    h('ol', { class: 'lijst met-acties', reversed: true }, g.versies.map((/** @type {any} */ v, /** @type {number} */ i) => {
      const vorige = g.versies[i + 1];
      const git = v.herkomst === 'git';
      return h('li', null,
        h('span', { class: 'titel' }, t('versie_n', v.nr).replace(/^./, (c) => c.toUpperCase()), ' ', v.id === g.huidig && label(t('huidig'), 'ok'), ' ', !v.gepubliceerd && label(t('nog_niet_online'), 'bezig'), ' ', v.herkomst === 'terugdraaien' && label(t('her_terugdraaien'))),
        v.toelichting && h('p', null, v.toelichting),
        h('p', { class: 'meta' }, tijd(v.tijd), ' · ', git ? t(plek ? 'plk_kaartgegevens' : 'uit_git') : v.auteur ? wie(v.auteur) : t('zonder_naam'),
          !git && v.nakijkers.length > 0 && [' · ', ...metNamen(t('nagekeken_door', '\u0001'), v.nakijkers)],
          !git && v.aanvaard_door && [' · ', ...metNamen(t('aanvaard_door', '\u0001'), [v.aanvaard_door])],
          v.voorstel && [' · ', h('a', { href: `${pad('voorstel/')}?nr=${v.voorstel}` }, t('voorstel_n', v.voorstel))]),
        h('p', { class: 'meta' }, h('abbr', { title: `${t('hash_uit')}: ${v.hash}` }, v.hash.slice(0, 12)), v.git && ` · git ${v.git.slice(0, 9)}`),
        h('span', { class: 'acties' },
          vorige && h('button', { type: 'button', class: 'linkknop', 'aria-label': `${t('vergelijk')}: ${vorige.nr} → ${v.nr}`, onclick: (/** @type {any} */ e) => bezig(e.currentTarget, () => toonVersie(String(vorige.id), String(v.id))) }, t('vergelijk')),
          s.ik && mag('voorstel.indienen') && v.id !== g.huidig && h('button', { type: 'button', class: 'linkknop', 'aria-label': `${t('terugdraaien')}: ${v.nr}`, onclick: () => terug(v) }, t('terugdraaien'))));
    })));
  if (param('van') && param('naar') && nrVan(van.value) && nrVan(naar.value)) await vergelijk();
}

/** Namen (met link) in een vertaalde zin zetten. */
function metNamen(/** @type {string} */ zin, /** @type {any[]} */ mensen) {
  const [voor, na = ''] = zin.split('\u0001');
  return [voor, ...mensen.flatMap((m, i) => [i ? ', ' : '', wie(m)]), na];
}
