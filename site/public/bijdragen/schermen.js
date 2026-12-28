// @ts-check
// Startscherm, tekstenlijst, rangen en dank.
import { $, api, bezig, ga, h, keuze, label, mag, pad, param, select, t, taal, tijd, veld, vervang } from './gemeen.js';
import { badgerij, badges, CODES } from './badges.js';
import { voorstelRij } from './voorstel.js';

/* ---------- Start ---------- */

const tegel = (/** @type {string} */ href, /** @type {string} */ titel, /** @type {string} */ uitleg) => h('a', { class: 'tegel', href }, h('strong', null, titel), h('span', { class: 'klein' }, uitleg));

/** Bericht in woorden, met een link waar dat zin heeft. */
export function berichtRij(/** @type {any} */ b) {
  const g = b.gegevens;
  /** @type {Record<string, () => string>} */ const zin = {
    nazicht: () => t('ber_nazicht_' + g.oordeel, g.nr), aanvaard: () => t('ber_aanvaard', g.nr), geweigerd: () => t('ber_geweigerd', g.nr),
    rang: () => t('ber_rang', t('rang_' + g.rang)), onderscheiding: () => t('ber_onderscheiding', t('ond_' + g.code)),
    aanvraag: () => t(g.toegekend ? 'ber_aanvraag_ja' : 'ber_aanvraag_nee', t('rang_' + g.rang).toLowerCase() + (g.gebied ? ` (${t('vak_' + g.gebied)})` : '')),
  };
  const tekst = zin[b.soort]?.() ?? t('ber_' + b.soort);
  return h('li', null,
    h('p', null, !b.gelezen && [label(t('nieuw'), 'bezig'), ' '], g.nr ? h('a', { href: pad('voorstel/') + '?nr=' + g.nr }, tekst) : tekst),
    g.reden && h('p', { class: 'citaat' }, t('reden', g.reden)),
    h('p', { class: 'meta' }, tijd(b.tijd)));
}

export async function startscherm(/** @type {HTMLElement} */ doel, /** @type {any} */ s) {
  const ik = s.ik;
  if (ik) vervang($('[data-titel]'), t('welkom', ik.naam));
  const [mij, eigen] = ik ? await Promise.all([api('ik'), api('voorstellen?van=mij')]) : [null, []];
  vervang(doel,
    ik?.geblokkeerd_tot && h('div', { class: 'melding waarschuwing' }, h('p', null, geblokkeerdTekst(ik.geblokkeerd_tot))),
    h('p', { class: 'lead' }, t('start_lead')),
    h('div', { class: 'kiezer' },
      tegel(pad('teksten/'), t('start_verbeter'), t('start_verbeter_uit')),
      tegel(pad('plekken/'), t('start_plek'), t('start_plek_uit')),
      ik ? tegel(pad('voorstellen/'), t('start_nakijken'), t('start_nakijken_uit')) : tegel(pad('aanmelden/'), t('start_account'), t('start_account_uit'))),
    ik && [
      h('div', { class: 'naast' }, h('section', null, h('h2', null, t('berichten')),
      mij.berichten.length ? h('ul', { class: 'lijst' }, mij.berichten.slice(0, 10).map(berichtRij)) : h('p', { class: 'dempen' }, t('geen_berichten'))),
      h('section', null, h('h2', null, t('mijn_voorstellen')),
      eigen.length ? h('ul', { class: 'lijst' }, eigen.map(voorstelRij)) : h('p', { class: 'dempen' }, t('geen_voorstellen')))),
    ],
    h('h2', null, t('hoe_titel')),
    h('ol', null, [1, 2, 3, 4, 5].map((n) => h('li', null, t('hoe_' + n)))));
  if (mij?.berichten.some((/** @type {any} */ b) => !b.gelezen)) api('berichten/gelezen', { tot: mij.berichten[0].id }).catch(() => {});
}
const geblokkeerdTekst = (/** @type {string} */ tot) => (tot > '9000' ? t('geblokkeerd_altijd') : t('geblokkeerd', new Date(tot).toLocaleDateString(taal)));

/* ---------- Teksten ---------- */

const schoon = (/** @type {string} */ s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

export async function teksten(/** @type {HTMLElement} */ doel) {
  const alle = await api('teksten');
  const lijst = h('div');
  const zoek = /** @type {HTMLInputElement} */ (h('input', { type: 'search', id: 'zoek', autocomplete: 'off', value: param('zoek') }));
  const welke = /** @type {HTMLSelectElement} */ (select({ id: 'taal' }, [['nl', 'Nederlands'], ['fr', 'Français'], ['de', 'Deutsch'], ['en', 'English']], param('taal') || taal));
  const toon = () => {
    const z = schoon(zoek.value.trim());
    const rijen = alle.filter((/** @type {any} */ x) => x.taal === welke.value && (!z || schoon(x.titel).includes(z)));
    vervang(lijst, rijen.length ? ['scenarios', 'eerstehulp', 'gidsen'].map((soort) => {
      const deel = rijen.filter((/** @type {any} */ x) => x.soort === soort);
      return deel.length > 0 && [h('h2', null, t('soort_' + soort)), h('ul', { class: 'lijst met-acties kolommen' }, deel.map((/** @type {any} */ x) => h('li', null,
        h('span', { class: 'titel', lang: x.taal }, x.titel),
        (x.open > 0 || x.na_te_kijken) && h('span', { class: 'statussen' }, x.open > 0 && label(t('open_n', x.open), 'bezig'), x.na_te_kijken && label(t('na_te_kijken'), 'bezig')),
        h('span', { class: 'acties' },
          h('a', { href: pad('bewerken/') + '?tekst=' + x.id, 'aria-label': `${t('verbeter')}: ${x.titel}` }, t('verbeter')),
          h('a', { href: pad('geschiedenis/') + '?tekst=' + x.id, 'aria-label': `${t('geschiedenis')}: ${x.titel}` }, t('geschiedenis'))))))];
    }) : h('p', { role: 'status' }, t('niets_gevonden')));
  };
  zoek.addEventListener('input', toon);
  welke.addEventListener('change', toon);
  toon();
  vervang(doel, h('p', { class: 'lead' }, t('tek_lead')), h('div', { class: 'rij formulier zoekrij' }, veld(t('zoek'), zoek), veld(t('taal_tekst'), welke)), lijst);
}

/* ---------- Rangen, aanvraag, onderscheidingen ---------- */

export async function rangen(/** @type {HTMLElement} */ doel, /** @type {any} */ s) {
  const mij = s.ik ? await api('ik') : null;
  const kanAanvragen = mag('aanvraag.indienen');
  const gebied = veld(t('vakgebied'), select({ name: 'gebied' }, s.vakgebieden.filter((/** @type {string} */ v) => !s.ik?.vakgebieden.includes(v)).map((/** @type {string} */ v) => [v, t('vak_' + v)]), ''));
  const keuzes = ['nakijker', 'deskundige', 'moderator'].filter((r) => r === 'deskundige' || s.rangen.indexOf(r) > s.rangen.indexOf(s.ik?.rang));
  const knop = h('button', { class: 'knop hoofd', type: 'submit' }, t('vraag_knop'));
  const form = /** @type {HTMLFormElement} */ (h('form', { class: 'formulier', onsubmit: (/** @type {Event} */ e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    bezig(knop, async () => { await api('aanvraag', d); ga(location.href, t('vraag_ok')); });
  } },
    h('fieldset', null, h('legend', null, t('vraag_rang')), keuzes.map((r, i) => keuze('radio', 'rang', r, h('span', null, h('strong', null, t('rang_' + r)), ' ', h('span', { class: 'dempen' }, t('uit_' + r))), { checked: i === 0, onchange: () => { gebied.hidden = r !== 'deskundige'; } }))),
    gebied,
    veld(t('vraag_motivatie'), h('textarea', { name: 'motivatie', required: true, minlength: 20, maxlength: 2000, rows: 4 }), { fout: t('vraag_fout') }),
    h('div', { class: 'knoppen' }, knop)));
  gebied.hidden = keuzes[0] !== 'deskundige';
  vervang(doel,
    h('p', { class: 'lead' }, t('ran_lead')),
    h('div', { class: 'naast' }, h('ul', { class: 'lijst' }, s.rangen.map((/** @type {string} */ r) => h('li', null,
      h('span', { class: 'titel' }, t('rang_' + r), (s.ik?.rang ?? 'lezer') === r && [' ', label(t('jouw_rang'), 'ok')]),
      h('p', null, t('uit_' + r, s.ervaren.aantal, s.ervaren.dagen))))),
    kanAanvragen && h('section', { class: 'zij-velden' }, h('h2', null, t('vraag_titel')), h('p', null, t('vraag_uit')), form)),
    mij?.aanvragen.length > 0 && [h('h2', null, t('mijn_aanvragen')), h('ul', { class: 'lijst' }, mij.aanvragen.map((/** @type {any} */ a) => h('li', null,
      h('span', { class: 'titel' }, t('rang_' + a.rang), a.gebied && ` (${t('vak_' + a.gebied)})`),
      h('span', { class: 'statussen' }, label(t('aa_' + a.status), a.status === 'toegekend' ? 'ok' : a.status === 'open' ? 'bezig' : '')),
      a.beslissing && h('p', { class: 'citaat' }, t('reden', a.beslissing)),
      h('span', { class: 'meta' }, tijd(a.beslist ?? a.gemaakt)),
      a.status === 'open' && h('span', { class: 'acties' }, h('button', { type: 'button', class: 'linkknop', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, async () => { await api(`aanvraag/${a.id}/intrekken`, {}); location.reload(); }) }, t('intrekken'))))))],
    h('h2', null, t('ond_titel')), h('p', null, t('ond_uit')), badges(CODES.map((code) => ({ code }))));
}

/* ---------- Dank ---------- */

export async function dank(/** @type {HTMLElement} */ doel) {
  const d = await api('dank');
  vervang(doel,
    d.mensen.length ? h('p', { class: 'lead' }, t('dan_lead')) : h('p', { class: 'lead' }, t('dan_leeg')),
    d.mensen.length > 0 && h('ul', { class: 'lijst kolommen' }, d.mensen.map((/** @type {any} */ m) => h('li', null,
      h('span', null, h('a', { class: 'titel', href: pad('profiel/') + '?id=' + m.id }, m.naam), ' ', badgerij(m.codes)),
      h('span', { class: 'meta' }, [t('rang_' + m.rang), m.aanvaard > 0 && t('dan_n', m.aanvaard)].filter(Boolean).join(' · '))))),
    d.naamloos > 0 && h('p', null, t('dan_naamloos', d.naamloos)));
}
