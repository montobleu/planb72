// @ts-check
// Een plek op de kaart verbeteren, als gesloten melden of toevoegen, in twee stappen: invullen, controleren en indienen.
import { api, ApiFout, bevindingen, bezig, ga, h, keuze, label, meld, pad, param, select, t, taal, toonFout, veld, venster, vervang, wisMelding, zetTitel } from './gemeen.js';
import { leesOpslag, naIndienen, volgVan, zetOpslag } from './bewerken.js';
import { BRONSOORTEN, KEUZES, leesBron, leesPlek, schrijfBron, schrijfPlek, schrijfUren, voegSamen, pasToe, punt as puntVan } from './plek.js';
import { LAGEN, bewerkPad, kaartkader, kenmerk, plekVergelijking, soortNaam, waardeTekst } from './plekdelen.js';

const gelijk = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
/** "51.06, 5.29" of "51,06 5,29" → [lat, lon]. */
function leesPunt(/** @type {string} */ s) {
  const m = /^\s*(-?\d{1,2}(?:[.,]\d+)?)\s*[;, ]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*$/.exec(s);
  if (!m) return null;
  const [lat, lon] = [m[1], m[2]].map((x) => Number(Number(x.replace(',', '.')).toFixed(5)));
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? /** @type {[number, number]} */ ([lat, lon]) : null;
}

/** Vooraf ingevuld vanaf de kaart in de app; staat achter #, dus het gaat niet naar de server. */
export function leesVul() {
  const m = /^#vul=(.+)$/.exec(location.hash);
  if (!m) return {};
  history.replaceState(null, '', location.pathname + location.search);
  try { const v = JSON.parse(decodeURIComponent(m[1])); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
const tekstUit = (/** @type {any} */ x, n = 300) => (typeof x === 'string' ? x.slice(0, n) : '');

export async function plekvorm(/** @type {HTMLElement} */ doel, /** @type {any} */ s) {
  const nr = param('voorstel');
  const volg = nr ? volgVan(nr) : '';
  const vs = nr ? await api('voorstel/' + nr, undefined, { volg }) : null;
  const id = vs?.tekst ?? param('tekst');
  if (!id) return ga(pad('plekken/'));
  const tekst = await api('tekst?id=' + encodeURIComponent(id));
  const kaartNu = /** @type {import('./plek.js').Plek} */ (tekst.plek), laag = LAGEN[kaartNu.laag];
  const isNieuw = (vs ? leesPlek(vs.oud) : kaartNu).status === 'nieuw';
  zetTitel(vs ? `${t('wijzig')} ${nr}` : isNieuw ? t('plk_nieuw_titel') : `${t('verbeter')}: ${tekst.titel}`);

  const vul = vs ? {} : leesVul();
  const sleutel = `pb72-concept:${nr ? 'v' + nr : id}`;
  let basis = vs ? { hash: vs.basis.hash, inhoud: vs.oud } : { hash: tekst.basis, inhoud: tekst.inhoud };
  const bron0 = leesBron(vs?.bron ?? '');
  const vers = { basis: basis.hash, inhoud: basis.inhoud, plek: vs ? leesPlek(vs.nieuw) : { ...kaartNu }, bronsoort: vs ? bron0.soort : 'website', bron: bron0.tekst, motivatie: vs?.motivatie ?? '' };
  if (!vs && isNieuw && laag.soorten.length === 1) vers.plek.soort = laag.soorten[0];
  const concept = leesOpslag(sleutel);
  const terug = Boolean(concept?.plek) && !gelijk(concept, vers);
  let nu = terug ? concept : structuredClone(vers);
  if (terug) basis = { hash: nu.basis, inhoud: nu.inhoud };
  // Wat op de kaart in de app al ingevuld was.
  if (!terug && !vs) {
    if (vul.wat === 'gesloten' && !isNieuw) nu.plek.status = 'gesloten';
    for (const k of ['naam', 'adres']) if (tekstUit(vul[k]).trim()) nu.plek[k] = tekstUit(vul[k]).trim();
    if (Array.isArray(vul.punt) && vul.punt.length === 2 && vul.punt.every(Number.isFinite)) [nu.plek.lon, nu.plek.lat] = vul.punt;
    if (tekstUit(vul.bron)) nu.bron = tekstUit(vul.bron, 480);
    if (tekstUit(vul.opmerking)) nu.motivatie = tekstUit(vul.opmerking, 2000);
  }

  const stappenbalk = h('ol', { class: 'stappenbalk', 'aria-label': t('stappen') }, h('li', { 'aria-current': 'step' }, t('stap_bewerken')), h('li', null, t('stap_controle')));
  const vorm = h('div'), nazien = h('div', { hidden: true });
  /** @type {(waar: 'bewerken' | 'controle') => void} */
  const toonStap = (waar) => {
    const controle = waar === 'controle';
    vorm.hidden = controle;
    nazien.hidden = !controle;
    stappenbalk.children[controle ? 0 : 1].removeAttribute('aria-current');
    stappenbalk.children[controle ? 1 : 0].setAttribute('aria-current', 'step');
  };
  let plaats = 0;
  history.replaceState(null, '');
  addEventListener('popstate', () => { if (!nazien.hidden) { toonStap('bewerken'); scrollTo({ top: plaats, behavior: 'instant' }); } });

  let bewaarNu = () => {};
  /** @type {ReturnType<typeof kaartkader> | null} */ let kaart = null;
  const bouw = () => {
    const oud = leesPlek(basis.inhoud), p = nu.plek;
    /** @type {any} */ let klok;
    const bijWijziging = () => { clearTimeout(klok); klok = setTimeout(bewaar, 400); };
    const invoer = (/** @type {string} */ naam, /** @type {any} */ attrs = {}) => /** @type {HTMLInputElement} */ (h('input', { type: 'text', name: naam, value: p[naam], autocomplete: 'off', ...attrs }));

    /* ---- Velden ---- */
    const nodig = !laag.zonderNaam;
    const soorten = [...new Set([...laag.soorten, oud.soort, p.soort].filter(Boolean))];
    /** @type {Record<string, any>} */ const velden = {
      naam: invoer('naam', { required: nodig && (isNieuw || Boolean(oud.naam)), maxlength: 120 }),
      soort: select({ name: 'soort', required: true }, [...(p.soort ? [] : [/** @type {[string, string]} */ (['', t('plk_kies')])]), ...soorten.map((x) => /** @type {[string, string]} */ ([x, soortNaam(x)]))], p.soort),
      adres: invoer('adres', { required: nodig && (isNieuw || Boolean(oud.adres)), maxlength: 200 }),
    };
    if (laag.velden.includes('telefoon')) velden.telefoon = invoer('telefoon', { type: 'tel', maxlength: 30 });
    if (laag.velden.includes('openingsuren')) velden.openingsuren = invoer('openingsuren', { maxlength: 200 });
    for (const k of /** @type {('toegang' | 'binnen' | 'emergency')[]} */ (['toegang', 'binnen', 'emergency'])) {
      if (!laag.velden.includes(k)) continue;
      const opties = [...new Set([...KEUZES[k], p[k], oud[k]].filter(Boolean))];
      velden[k] = select({ name: k }, [['', t('plk_onbekend')], ...opties.map((x) => /** @type {[string, string]} */ ([x, waardeTekst(k, x)]))], p[k]);
    }
    const uren = h('p', { class: 'klein', role: 'status' });
    const toonUren = () => {
      const w = velden.openingsuren?.value.trim() ?? '', na = schrijfUren(w, taal);
      uren.textContent = w && na !== w ? t('plk_uren_wordt', na) : '';
    };
    velden.openingsuren?.addEventListener('input', toonUren);

    /* ---- Punt ---- */
    const puntveld = /** @type {HTMLInputElement} */ (h('input', { type: 'text', name: 'punt', inputmode: 'text', autocomplete: 'off', required: true, value: puntVan(p) }));
    const keurPunt = () => puntveld.setCustomValidity(!puntveld.value.trim() || leesPunt(puntveld.value) ? '' : t('plk_punt_vorm'));
    const puntstand = h('p', { class: 'klein', role: 'status' }), vlakbij = h('div', { 'aria-live': 'polite' });
    puntveld.addEventListener('input', () => { keurPunt(); const x = leesPunt(puntveld.value); if (x) kaart?.zet([x[1], x[0]]); });
    kaart?.weg();
    const start = p.lon !== null ? { punt: [p.lon, p.lat] } : { naar: Array.isArray(vul.naar) && vul.naar.every(Number.isFinite) ? vul.naar : undefined };
    const verplaatst = !isNieuw && oud.lon !== null && puntVan(oud) !== puntVan(p);
    kaart = kaartkader({ modus: 'punt', land: p.land, laag: p.laag, id: p.id, oud: verplaatst ? [oud.lon, oud.lat] : null, ...start }, (b) => {
      if ('punt' in b) {
        puntstand.textContent = b.punt ? '' : t('plk_punt_zoom');
        if (Array.isArray(b.punt) && b.punt.every(Number.isFinite)) { puntveld.value = `${b.punt[1].toFixed(5)}, ${b.punt[0].toFixed(5)}`; keurPunt(); bijWijziging(); }
      }
      if (Array.isArray(b.dichtbij)) vervang(vlakbij, b.dichtbij.length > 0 && (isNieuw || puntveld.value !== puntVan(oud)) && h('div', { class: 'melding' + (isNieuw ? ' waarschuwing' : '') }, h('p', null, t('plk_vlakbij')),
        h('ul', null, b.dichtbij.map((/** @type {any} */ x) => h('li', null, h('a', { href: pad(bewerkPad(`plekken/${p.land}/${p.laag}/${x.id}`)) }, String(x.naam)), x.adres && `, ${x.adres}`, ` (${t('plk_meter', Number(x.m))})`)))));
    });

    /* ---- Bron en toelichting ---- */
    const bronsoort = /** @type {HTMLSelectElement} */ (select({ name: 'bronsoort' }, BRONSOORTEN.map((x) => [x, t('plb_' + x)]), nu.bronsoort));
    const bron = /** @type {HTMLInputElement} */ (h('input', { name: 'bron', maxlength: 480, value: nu.bron, required: true, minlength: 5, autocomplete: 'off' }));
    const bronveld = veld(t('plk_bron'), bron, { hulp: ' ', fout: t('plk_bron_fout') });
    const zetBron = () => {
      const web = bronsoort.value === 'website';
      bron.type = web ? 'url' : 'text';
      /** @type {HTMLElement} */ (bronveld.querySelector('.hulptekst')).textContent = t(web ? 'plk_bron_website' : 'plk_bron_anders');
    };
    bronsoort.addEventListener('change', zetBron);
    zetBron();
    const motivatie = /** @type {HTMLTextAreaElement} */ (Object.assign(h('textarea', { name: 'motivatie', lang: taal, required: true, minlength: 5, maxlength: 2000, rows: 3 }), { value: nu.motivatie }));
    const valkuil = /** @type {HTMLInputElement} */ (h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', class: 'valkuil' }));
    const knop = h('button', { class: 'knop hoofd', type: 'submit' }, t('controleer'));
    const stand = h('p', { class: 'stand-regel', role: 'status' });
    const opnieuw = h('button', { class: 'linkknop', type: 'button', onclick: async () => {
      if (await venster({ titel: t('concept_weg'), inhoud: h('p', null, t('concept_weg_vraag')), knop: t('concept_weg'), gevaar: true })) { clearTimeout(klok); bewaarNu = () => {}; zetOpslag(sleutel, null); location.reload(); }
    } }, t('concept_weg'));
    const fout = h('div', { class: 'melding gevaar bij-knop', role: 'alert', tabindex: '-1', hidden: true });
    const toonFouten = (/** @type {any} */ ...x) => { vervang(fout, x); fout.hidden = false; fout.scrollIntoView({ block: 'nearest' }); };

    /* ---- Lezen en bewaren ---- */
    const dicht = () => !isNieuw && /** @type {HTMLInputElement | null} */ (form.querySelector('[name=wat]:checked'))?.value === 'gesloten';
    const lees = () => {
      const x = leesPunt(puntveld.value);
      return { ...p, ...Object.fromEntries(Object.entries(velden).map(([k, el]) => [k, el.value.trim()])), status: dicht() ? 'gesloten' : isNieuw ? 'nieuw' : 'open', lat: x?.[0] ?? null, lon: x?.[1] ?? null };
    };
    const pakket = () => {
      const x = lees();
      if ('openingsuren' in velden) x.openingsuren = schrijfUren(x.openingsuren, taal);
      return { tekst: id, basis: nu.basis, velden: x, soort: 'inhoud', bron: schrijfBron(bronsoort.value, bron.value), motivatie: motivatie.value.trim(), website: valkuil.value };
    };
    const bewaar = () => {
      clearTimeout(klok);
      nu = { basis: basis.hash, inhoud: basis.inhoud, plek: lees(), bronsoort: bronsoort.value, bron: bron.value, motivatie: motivatie.value };
      const zelfde = gelijk(nu, vers);
      zetOpslag(sleutel, zelfde ? null : nu);
      stand.textContent = zelfde ? t('niets_gewijzigd') : t('concept_bewaard');
      opnieuw.hidden = zelfde;
    };
    bewaarNu = bewaar;

    /* ---- Opbouw ---- */
    const puntblok = h('fieldset', { class: 'puntblok' }, h('legend', null, t('plk_punt')), h('p', { class: 'hulptekst' }, t('plk_punt_uit')), kaart.el, puntstand, vlakbij,
      veld(t('plv_punt'), puntveld, { hulp: t('plk_punt_vorm'), fout: t('plk_punt_vorm') }));
    const gegevens = h('div', { class: 'puntenrij plekvelden' },
      veld(t('plv_naam'), velden.naam, { hulp: t('plk_naam_hulp') }), veld(t('plv_soort'), velden.soort), veld(t('plv_adres'), velden.adres, { hulp: t('plk_adres_hulp') }),
      velden.telefoon && veld(t('plv_telefoon'), velden.telefoon, { hulp: t('plk_tel_hulp') }),
      velden.openingsuren && h('div', null, veld(t('plv_openingsuren'), velden.openingsuren, { hulp: t('plk_uren_hulp') }), uren),
      ['toegang', 'binnen', 'emergency'].map((k) => velden[k] && veld(t('plv_' + k), velden[k])));
    const open = h('fieldset', { class: 'kaal' }, isNieuw ? [puntblok, gegevens] : [gegevens, puntblok]);
    const geslotenUit = h('p', { class: 'klein' }, t('plk_gesloten_uit'));
    // Van een gesloten plek hoeven de andere gegevens niet te kloppen: ze doen niet mee aan de controle.
    const zetWat = () => { open.toggleAttribute('disabled', dicht()); open.hidden = dicht(); geslotenUit.hidden = !dicht(); };

    const form = /** @type {HTMLFormElement} */ (h('form', { class: 'metzij', oninput: bijWijziging, onsubmit: (/** @type {Event} */ e) => {
      e.preventDefault();
      bewaar();
      fout.hidden = true;
      bezig(knop, () => metConflict(async () => {
        const r = await api('proef', pakket());
        if (r.fouten.length) return toonFouten(h('p', null, h('strong', null, t('controle_fout'))), bevindingen(r.fouten));
        toonControle(r, pakket);
      }), (x) => (x instanceof ApiFout ? toonFouten(h('p', null, x.message), bevindingen(x.data?.fouten)) : toonFout(x)));
    } },
      h('div', { class: 'blad' },
        !isNieuw && h('fieldset', null, h('legend', null, t('plk_wat')), ['verbeteren', 'gesloten'].map((x) => keuze('radio', 'wat', x, t('plk_' + x), { checked: (x === 'gesloten') === (p.status === 'gesloten' && oud.status !== 'gesloten'), onchange: () => { zetWat(); } }))),
        geslotenUit, open),
      h('div', { class: 'zij' },
        h('div', { class: 'zij-velden' },
          h('h2', null, t('plk_over')),
          veld(t('plk_bronsoort'), bronsoort), bronveld,
          veld(t('plk_motivatie'), motivatie, { fout: t('motivatie_fout') }), valkuil,
          h('p', { class: 'klein' }, vs && t('wijziging_vervalt') + ' ', eisZin), h('p', { class: 'klein' }, t('plk_licentie')), wieZin && h('p', { class: 'klein' }, wieZin)),
        fout,
        h('div', { class: 'actiebalk' }, stand, h('div', { class: 'knoppen' }, knop, opnieuw)))));
    vervang(vorm, form);
    zetWat();
    toonUren();
    const zelfde = gelijk(nu, vers);
    stand.textContent = zelfde ? t('niets_gewijzigd') : t('concept_bewaard');
    opnieuw.hidden = zelfde;
  };
  addEventListener('pagehide', () => { if (!vorm.hidden) bewaarNu(); });

  /** Zijn de gegevens intussen gewijzigd, dan zetten we het formulier op de nieuwste toestand, met de eigen wijziging erop. */
  const metConflict = async (/** @type {() => Promise<any>} */ actie) => {
    try { return await actie(); } catch (e) {
      if (!(e instanceof ApiFout) || !(e.code === 'plek_gewijzigd' || (e.code === 'conflict' && e.data.nieuw))) throw e;
      let botst = e.data.conflicten ?? [], nieuw = e.data.nieuw, zin = t('plk_conflict');
      if (e.code === 'conflict') basis = { hash: e.data.basis, inhoud: e.data.oud };
      else {
        const vol = await api('tekst?id=' + encodeURIComponent(id));
        const r = voegSamen(leesPlek(basis.inhoud), pasToe(leesPlek(basis.inhoud), nu.plek), vol.plek);
        basis = { hash: vol.basis, inhoud: vol.inhoud };
        nieuw = schrijfPlek(r.plek); botst = r.conflicten; zin = t('fout_plek_gewijzigd');
      }
      nu = { ...nu, basis: basis.hash, inhoud: basis.inhoud, plek: leesPlek(nieuw) };
      zetOpslag(sleutel, nu);
      bouw();
      toonStap('bewerken');
      meld(h('div', null, h('p', null, zin), botst.length > 0 && h('ul', null, botst.map((/** @type {any} */ c) => h('li', null, h('strong', null, t('plv_' + c.veld)), ': ', t('plk_conflict_nu', waardeTekst(c.veld, c.b)), ' · ', t('plk_conflict_jij', waardeTekst(c.veld, c.a)))))), 'info');
      document.querySelector('[data-status]')?.scrollIntoView({ block: 'start' });
    }
  };

  const toonControle = (/** @type {any} */ r, /** @type {() => any} */ pakket) => {
    const kop = h('h2', { tabindex: '-1' }, t('jouw_wijziging'));
    const fout = h('p', { class: 'foutregel', role: 'alert', hidden: true });
    vervang(nazien, h('div', { class: 'metzij' },
      h('div', { class: 'blad' }, kop, plekVergelijking(r.oud, r.nieuw)),
      h('div', { class: 'zij' },
        h('div', { class: 'zij-velden eerst' },
          h('h2', null, t('controle_titel')),
          r.samengevoegd && h('p', null, t('plk_samengevoegd')),
          h('p', null, t('controle_goed')),
          r.opmerkingen.length > 0 && [h('p', null, t('controle_let')), bevindingen(r.opmerkingen)],
          h('p', { class: 'klein' }, vs && t('wijziging_vervalt') + ' ', eisZin), wieZin && h('p', { class: 'klein' }, wieZin)),
        h('div', { class: 'actiebalk' }, fout, h('div', { class: 'knoppen' },
          h('button', { class: 'knop hoofd', type: 'button', onclick: (/** @type {any} */ e) => { fout.hidden = true; bezig(e.currentTarget, () => metConflict(() => dienIn(pakket())), (x) => { fout.textContent = x instanceof ApiFout ? x.message : t('fout_storing'); fout.hidden = false; }); } }, t(vs ? 'wijziging_indienen' : 'indienen')),
          h('button', { class: 'knop', type: 'button', onclick: () => history.back() }, t('verder_bewerken')))))));
    plaats = scrollY;
    history.pushState({ stap: 'controle' }, '');
    wisMelding();
    toonStap('controle');
    kop.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: 'instant' });
  };

  const dienIn = async (/** @type {any} */ body) => {
    const r = vs ? await api(`voorstel/${nr}/wijzig`, body, { volg }) : await api('voorstel', body);
    zetOpslag(sleutel, null);
    bewaarNu = () => {};
    if (vs) return ga(`${pad('voorstel/')}?nr=${nr}`, t('verstuurd'));
    naIndienen(doel, r);
  };

  const eisZin = t('plk_eis_n', tekst.vereisten.nodig);
  const wieZin = !s.ik && !vs && s.naamloos ? t('bew_naamloos') : '';
  bouw();
  vervang(doel, h('p', { class: 'statussen' }, h('span', { class: 'klein' }, kenmerk(id, ''), tekst.versie && [' · ', h('a', { href: `${pad('geschiedenis/')}?tekst=${encodeURIComponent(id)}` }, t('geschiedenis'))]), kaartNu.herkomst === 'officieel' && label(t('plk_officieel'))),
    stappenbalk,
    !vs && kaartNu.status === 'gesloten' && h('div', { class: 'melding waarschuwing' }, h('p', null, t('plk_is_gesloten'))),
    !vs && tekst.open > 0 && h('div', { class: 'melding' }, h('p', null, t('plk_open_voorstel', tekst.open), s.ik && [' ', h('a', { href: `${pad('voorstellen/')}?tekst=${encodeURIComponent(id)}` }, t('nav_voorstellen'))])),
    !s.ik && !vs && !s.naamloos && h('div', { class: 'melding waarschuwing' }, h('p', null, t('bew_account_nodig'))),
    vorm, nazien);
  if (terug) meld(t('concept_terug'));
}
