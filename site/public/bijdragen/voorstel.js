// @ts-check
// Lijst van voorstellen, en één voorstel: verschil, nazicht, advies en beslissing.
import { api, ApiFout, bevindingen, bezig, ga, h, keuze, label, meld, pad, param, redenVeld, select, standLijst, stroom, t, tijd, veld, venster, vervang, wie, zetTitel, zijpaneel } from './gemeen.js';
import { vergelijking } from './vergelijking.js';
import { volgVan } from './bewerken.js';
import { isPlek, kenmerk, plekVergelijking, taalVan } from './plekdelen.js';

const STATUS_SOORT = /** @type {Record<string, string>} */ ({ open: 'bezig', aanvaard: 'ok', geweigerd: 'fout', ingetrokken: '' });

/** Eén voorstel in een lijst. */
export function voorstelRij(/** @type {any} */ v) {
  const s = v.telling;
  return h('li', null,
    h('a', { class: 'titel', href: `${pad('voorstel/')}?nr=${v.nr}` }, `${v.nr}. `, h('span', { lang: taalVan(v.tekst, v.taal) }, v.titel)),
    h('span', { class: 'statussen' },
      v.status !== 'open' && label(t('st_' + v.status), STATUS_SOORT[v.status]),
      v.status === 'open' && s && (s.klaar ? label(t('klaar'), 'ok') : label(t('goed_n', s.goed, s.nodig), 'bezig')),
      v.status === 'open' && s?.wijzigen > 0 && label(t('wijziging_gevraagd'), 'fout'),
      v.aandacht && label(t(isPlek(v.tekst) ? 'plk_let_op' : 'let_op'), 'fout'), v.verouderd && label(t('verouderd')), v.verborgen && label(t('verborgen')), v.zelf && label(t('zelf_gedaan'))),
    v.motivatie && h('p', null, v.motivatie),
    h('p', { class: 'meta' }, kenmerk(v.tekst, v.taal), ' · ', v.naamloos ? t('zonder_naam') : wie(v.auteur), ' · ', tijd(v.gewijzigd)));
}

/* ---------- Lijst ---------- */

export async function voorstellen(/** @type {HTMLElement} */ doel, /** @type {any} */ s) {
  if (!s.ik) throw new ApiFout('aanmelden', {}, 401);
  const lijst = h('div', { 'aria-live': 'polite' });
  const status = /** @type {HTMLSelectElement} */ (select({ name: 'status' }, ['open', 'aanvaard', 'geweigerd', 'ingetrokken'].map((x) => [x, t('st_' + x)]), param('status') || 'open'));
  const taalKeuze = /** @type {HTMLSelectElement} */ (select({ name: 'taal' }, [['', t('alle_talen')], ['nl', 'Nederlands'], ['fr', 'Français'], ['de', 'Deutsch'], ['en', 'English']], param('taal')));
  const waarover = /** @type {HTMLSelectElement} */ (select({ name: 'soort' }, [['', t('plk_alles')], ['teksten', t('nav_teksten')], ['plekken', t('nav_plekken')]], param('soort')));
  const taalVeld = veld(t('taal_tekst'), taalKeuze);
  const toon = async () => {
    // Een plek heeft geen taal.
    taalVeld.hidden = waarover.value === 'plekken';
    const q = new URLSearchParams({ status: status.value, soort: waarover.value, taal: taalVeld.hidden ? '' : taalKeuze.value, tekst: param('tekst') });
    for (const [k, v] of [...q]) if (!v) q.delete(k);
    history.replaceState(null, '', '?' + q);
    const rijen = await api('voorstellen?' + q);
    vervang(lijst, rijen.length ? h('ul', { class: 'lijst' }, rijen.map(voorstelRij)) : h('p', { class: 'dempen' }, t('geen_voorstellen')));
  };
  const opnieuw = () => toon().catch((e) => meld(e.message, 'gevaar'));
  status.addEventListener('change', opnieuw);
  taalKeuze.addEventListener('change', opnieuw);
  waarover.addEventListener('change', opnieuw);
  await toon();
  vervang(doel, h('p', { class: 'lead' }, t('vst_lead')), h('div', { class: 'rij formulier' }, veld(t('filter_status'), status), !param('tekst') && veld(t('plk_over_wat'), waarover), !param('tekst') && taalVeld), lijst);
}

/* ---------- Advies van Claude ---------- */

const CLAUDE_ERNST = /** @type {Record<string, string>} */ ({ hoog: 'hoog', midden: 'middel', middel: 'middel', laag: 'laag' });

function advies(/** @type {any} */ v, /** @type {any} */ a) {
  const r = a.resultaat;
  return h('div', { class: 'kaart-blok' },
    h('p', { class: 'meta klein' }, `${a.model} · ${t('versie_n', a.voorstel_versie)}`, a.voorstel_versie !== v.versie && ` (${t('telt_niet')})`, ' · ', tijd(a.tijd)),
    h('div', { lang: 'nl' },
      h('p', null, h('strong', null, r.oordeel), '. ', r.samenvatting),
      r.bevindingen.length ? h('ul', { class: 'bevlijst' }, r.bevindingen.map((/** @type {any} */ b) => h('li', { class: CLAUDE_ERNST[b.ernst] ?? '' },
        h('span', { class: 'ernst' }, `${b.ernst} · ${b.soort}`), h('span', { class: 'citaat' }, b.uitleg),
        b.citaat && h('span', { class: 'wat' }, `“${b.citaat}”`), b.voorstel && h('span', { class: 'wat' }, '→ ' + b.voorstel)))) : h('p', null, t('claude_geen')),
      r.niet_gecontroleerd?.length > 0 && h('details', null, h('summary', null, 'Niet gecontroleerd'), h('ul', null, r.niet_gecontroleerd.map((/** @type {string} */ x) => h('li', null, x))))));
}

function claudeBlok(/** @type {any} */ v) {
  if (!v.mag.claude && !v.adviezen.length) return null;
  const stand = h('p', { role: 'status' });
  return h('section', null, h('h2', null, t('claude_titel')), h('p', { class: 'klein' }, t('claude_uit'), ' ', t('claude_nl')),
    v.adviezen.map((/** @type {any} */ a) => advies(v, a)), stand,
    v.mag.claude && h('div', { class: 'knoppen' }, h('button', { class: 'knop', type: 'button', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, async () => {
      stand.textContent = t('claude_bezig');
      let klaar = false;
      try {
        await stroom(`voorstel/${v.nr}/claude`, { versie: v.versie }, (r) => {
          if (r.fout) throw new ApiFout(r.fout, r, 0);
          if (r.klaar) klaar = true;
        });
      } finally { stand.textContent = ''; }
      if (!klaar) throw new ApiFout('claude_mislukt', {}, 0);
      ga(location.href);
    }) }, t('claude_vraag'))));
}

/* ---------- Eén voorstel ---------- */

export async function voorstel(/** @type {HTMLElement} */ doel) {
  const nr = param('nr');
  if (!/^\d+$/.test(nr)) return ga(pad('voorstellen/'));
  const volg = volgVan(nr);
  if (location.hash.startsWith('#volg=')) history.replaceState(null, '', location.pathname + location.search);
  const v = await api('voorstel/' + nr, undefined, { volg });
  zetTitel(t('voorstel_n', nr));
  const m = v.mag, plek = isPlek(v.tekst);
  const klaar = (/** @type {string} */ zin) => ga(location.href, zin);
  const post = (/** @type {string} */ actie, /** @type {any} */ body) => api(`voorstel/${nr}/${actie}`, body, { volg });
  const metReden = (/** @type {string} */ actie, /** @type {string} */ titel, /** @type {string} */ uitleg, gevaar = false) => async () => {
    if (await venster({ titel, knop: titel, gevaar, inhoud: [uitleg && h('p', null, uitleg), redenVeld(t('uitleg'))], actie: (d) => post(actie, { reden: d.get('reden') }) })) klaar(t('opgeslagen'));
  };

  /* ---- Nakijken of reageren ---- */
  const oordelen = m.nakijken ? ['goed', 'wijzigen', 'reactie'] : ['reactie'];
  const uitleg = /** @type {HTMLTextAreaElement} */ (h('textarea', { name: 'tekst', maxlength: 4000, rows: 3, required: !m.nakijken }));
  const stuur = h('button', { class: 'knop hoofd', type: 'submit' }, t('versturen'));
  const form = /** @type {HTMLFormElement} */ (h('form', { class: 'formulier', onsubmit: (/** @type {Event} */ e) => {
    e.preventDefault();
    const d = new FormData(form);
    bezig(stuur, async () => { await post('nazicht', { oordeel: d.get('oordeel') ?? 'reactie', tekst: d.get('tekst'), versie: v.versie }); klaar(t('verstuurd')); });
  } },
    m.nakijken && h('fieldset', null, h('legend', null, t('oordeel')), oordelen.map((o) => keuze('radio', 'oordeel', o, t('oo_' + o), { required: true, onchange: () => { uitleg.required = o !== 'goed'; } }))),
    veld(t('uitleg'), uitleg, { fout: t('uitleg_fout') }),
    h('div', { class: 'knoppen' }, stuur)));

  /* ---- Aanvaarden ---- */
  const aanvaard = async () => {
    const heeftNummer = !plek && v.controle.some((/** @type {any} */ c) => c.code === 'telefoon');
    if (await venster({
      titel: t('aanvaarden'), knop: t('aanvaarden'),
      inhoud: [h('p', null, t('aanvaarden_uit')),
        heeftNummer && keuze('checkbox', 'noodnummer', 'ja', t('vink_noodnummer')),
        v.taal !== 'nl' && v.na_te_kijken && keuze('checkbox', 'bijgewerkt', 'ja', t('vink_bijgewerkt')),
        veld(`${t('uitleg')} (${t('beslissing').toLowerCase()})`, h('textarea', { name: 'reden', maxlength: 2000, rows: 2 }))],
      actie: (d) => post('aanvaard', { versie: v.versie, noodnummer: d.has('noodnummer'), bijgewerkt: d.has('bijgewerkt'), reden: d.get('reden') }),
    })) klaar(t('opgeslagen'));
  };

  /* ---- Verloop: indiening, wijzigingen en nazicht op volgorde van tijd ---- */
  const verloop = [
    ...v.revisies.map((/** @type {any} */ r) => ({ tijd: r.tijd, wie: v.naamloos && !r.door ? t('zonder_naam') : wie(r.door), wat: t(r.nr === 1 ? 'diende_in' : 'wijzigde'), versie: r.nr, tekst: r.nr > 1 && r.motivatie !== v.motivatie ? r.motivatie : '' })),
    ...v.nazichten.map((/** @type {any} */ n) => ({ tijd: n.tijd, wie: wie(n.wie), rang: n.rang, wat: t('oo_was_' + n.oordeel), versie: n.versie, tekst: n.tekst, oud: n.oordeel !== 'reactie' && !n.telt, soort: n.oordeel })),
  ].sort((a, b) => a.tijd.localeCompare(b.tijd));

  /* ---- Beslissen: bovenaan zodra het voorstel aanvaard kan worden ---- */
  const beslissen = v.status === 'open' && (m.beheerder || m.weigeren) && h('div', { class: 'zij-velden' }, h('h2', null, t('beslissen')),
    m.beheerder && !m.aanvaarden && h('p', null, t(v.verouderd ? 'bijwerken_uit' : 'aanvaarden_wacht')),
    h('div', { class: 'knoppen' },
      m.aanvaarden && h('button', { class: 'knop hoofd', type: 'button', onclick: aanvaard }, t('aanvaarden')),
      m.weigeren && h('button', { class: 'knop', type: 'button', onclick: metReden('weiger', t('weigeren'), t('weigeren_uit')) }, t('weigeren'))));

  vervang(doel,
    h('p', { class: 'lead' }, h('span', { lang: taalVan(v.tekst, v.taal) }, v.titel)),
    h('p', { class: 'statussen' }, label(t('st_' + v.status), STATUS_SOORT[v.status]), v.verborgen && label(t('verborgen'), 'fout'), v.verouderd && label(t('verouderd'), 'bezig'),
      h('span', { class: 'klein' }, plek && v.soort !== 'terugdraaien' ? kenmerk(v.tekst, v.taal) : t('soort_' + v.soort), ' · ', v.naamloos ? t('zonder_naam') : wie(v.auteur), ' · ', tijd(v.gemaakt), ' · ',
      h('a', { href: `${pad('geschiedenis/')}?tekst=${encodeURIComponent(v.tekst)}` }, t('geschiedenis')))),
    v.reden && h('div', { class: 'melding' + (v.status === 'geweigerd' ? ' waarschuwing' : '') }, h('p', null, h('strong', null, t('beslissing') + ': '), h('span', { class: 'citaat' }, v.reden))),
    v.verouderd && m.bijwerken && h('div', { class: 'melding waarschuwing' }, h('p', null, t('bijwerken_uit')),
      h('div', { class: 'knoppen' }, h('button', { class: 'knop', type: 'button', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, async () => { await post('bijwerken', {}); klaar(t('opgeslagen')); }) }, t('bijwerken')))),
    h('div', { class: 'metzij' },
      h('div', { class: 'blad' },
        h('h2', null, t(v.eigen ? 'jouw_wijziging' : 'de_wijziging')),
        plek ? plekVergelijking(v.oud, v.nieuw) : h('div', { lang: v.taal }, vergelijking(v.oud, v.nieuw)),
        claudeBlok(v),
        h('section', null, h('h2', null, t('verloop')), h('ol', { class: 'tijdlijn' }, verloop.map((x) => h('li', null,
          h('p', null, x.wie, x.rang && h('span', { class: 'dempen' }, ` (${t('rang_' + x.rang).toLowerCase()})`), ' ', x.wat, h('span', { class: 'dempen' }, ` · ${t('versie_n', x.versie)}`, x.oud && ` · ${t('telt_niet')}`)),
          x.tekst && h('p', { class: 'citaat' }, x.tekst), h('p', { class: 'meta klein' }, tijd(x.tijd))))))),
      zijpaneel(
        h('div', { class: 'zij-velden eerst' },
          h('dl', { class: 'feiten' }, h('dt', null, t('motivatie')), h('dd', { class: 'citaat' }, v.motivatie), h('dt', null, t('bron')), h('dd', { class: 'citaat' }, bronTekst(v.bron))),
          v.status === 'open' && [h('h2', null, t('stand')), standLijst(v.telling), v.telling.klaar && h('p', null, t('klaar') + '.')],
          v.controle.length > 0 && [h('h2', null, t('controle_titel')), bevindingen(v.controle)],
          (m.wijzigen || m.intrekken) && h('div', { class: 'knoppen' },
            m.wijzigen && h('a', { class: 'knop', href: `${pad(plek ? 'plek/' : 'bewerken/')}?voorstel=${nr}` }, t('wijzig')),
            m.intrekken && h('button', { class: 'knop gevaar', type: 'button', onclick: async () => {
              if (await venster({ titel: t('intrekken'), knop: t('intrekken'), gevaar: true, inhoud: h('p', null, t('intrekken_vraag')), actie: () => post('intrekken', {}) })) klaar(t('opgeslagen'));
            } }, t('intrekken')))),
        m.aanvaarden && beslissen,
        (m.nakijken || m.reageren) && h('div', { class: 'zij-velden' }, h('h2', null, t(m.nakijken ? 'nazicht_titel' : 'reageren')), m.nakijken && h('p', { class: 'klein' }, t('nazicht_uit')), form),
        !m.aanvaarden && beslissen,
        (m.verbergen || m.melden) && h('div', { class: 'knoppen' },
          m.verbergen && h('button', { class: 'knop', type: 'button', onclick: metReden('verberg', t(v.verborgen ? 'tonen' : 'verbergen'), '') }, t(v.verborgen ? 'tonen' : 'verbergen')),
          m.melden && !m.verbergen && h('button', { class: 'linkknop', type: 'button', onclick: async () => {
            if (await venster({ titel: t('melden'), knop: t('versturen'), inhoud: [h('p', null, t('melden_uit')), redenVeld(t('uitleg'))], actie: (d) => api('melding', { voorstel: v.nr, reden: d.get('reden') }) })) meld(t('gemeld'), 'ok');
          } }, t('melden'))))));
}

/** Webadressen in de bron klikbaar maken; alleen https. */
function bronTekst(/** @type {string} */ bron) {
  if (!bron) return '–';
  return bron.split(/(https:\/\/[^\s<>"]+)/).map((x) => (x.startsWith('https://') ? h('a', { href: x, rel: 'noopener noreferrer nofollow', target: '_blank' }, x) : x));
}
