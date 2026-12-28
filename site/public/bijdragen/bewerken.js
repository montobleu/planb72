// @ts-check
// Een tekst verbeteren in twee stappen: bewerken zoals ze op de site staat, en daarna controleren en indienen.
// De visuele tekstbewerker zelf staat in editor.js (bron: src/tekstbewerker/).
import { api, ApiFout, bevindingen, bezig, ga, h, keuze, kopieer, meld, pad, param, t, taal, toonFout, vakken, veld, venster, vervang, wisMelding, zetTitel } from './gemeen.js';
import { isPlek } from './plek.js';
import { ontleed, verbergTekeningen } from './tekst.js';
import { vergelijking } from './vergelijking.js';

/* ---------- Volgsleutels van voorstellen zonder account ---------- */

export const leesOpslag = (/** @type {string} */ k) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
export const zetOpslag = (/** @type {string} */ k, /** @type {any} */ v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* vol of niet toegelaten */ } };

/** De sleutel staat in de link achter # of op dit toestel. */
export function volgVan(/** @type {string} */ nr) {
  const uit = /^#volg=([\w-]{20,60})$/.exec(location.hash)?.[1];
  const alle = leesOpslag('pb72-volg') ?? {};
  if (uit && alle[nr] !== uit) zetOpslag('pb72-volg', { ...alle, [nr]: uit });
  return uit ?? alle[nr] ?? '';
}

/** Na het indienen: naar het voorstel, of zonder account de volglink tonen (die komt maar één keer). */
export function naIndienen(/** @type {HTMLElement} */ doel, /** @type {{ nr: number, volg?: string }} */ r) {
  if (!r.volg) return ga(`${pad('voorstel/')}?nr=${r.nr}`, t('ingediend', r.nr));
  zetOpslag('pb72-volg', { ...(leesOpslag('pb72-volg') ?? {}), [r.nr]: r.volg });
  const link = `${location.origin}${pad('voorstel/')}?nr=${r.nr}#volg=${r.volg}`;
  zetTitel(t('volg_titel'));
  vervang(doel, h('p', { class: 'lead' }, t('ingediend', r.nr)), h('p', null, t('volg_uit')),
    h('p', { class: 'mono' }, link),
    h('div', { class: 'knoppen' }, h('button', { class: 'knop hoofd', type: 'button', onclick: (/** @type {any} */ e) => kopieer(e.currentTarget, link) }, t('kopieren')), h('a', { class: 'knop', href: link }, t('bekijk_voorstel'))));
  wisMelding();
}

/** De velden van een bestand; de tekeningen krijgen het nummer dat ze in de basisversie hebben. */
function veldenVan(/** @type {string} */ bestand, /** @type {string} */ basis = bestand) {
  const v = ontleed(bestand), { tekeningen } = verbergTekeningen(ontleed(basis).tekst);
  return { ...v, tekst: verbergTekeningen(v.tekst, tekeningen).tekst };
}
const gelijk = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);

export async function bewerken(/** @type {HTMLElement} */ doel, /** @type {any} */ s) {
  const nr = param('voorstel');
  const volg = nr ? volgVan(nr) : '';
  const vs = nr ? await api('voorstel/' + nr, undefined, { volg }) : null;
  const id = vs?.tekst ?? param('tekst');
  if (!id) return ga(pad('teksten/'));
  if (isPlek(id)) return location.replace(pad('plek/') + location.search + location.hash);
  const [tekst, { maakEditor, maakPunten }] = await Promise.all([api('tekst?id=' + encodeURIComponent(id)), import('./editor.js')]);
  zetTitel(vs ? `${t('wijzig')} ${nr}` : `${t('verbeter')}: ${tekst.titel}`);

  // Vertrekpunt: een bewaard concept, het bestaande voorstel of de tekst die nu online staat.
  const sleutel = `pb72-concept:${nr ? 'v' + nr : id}`;
  let basis = vs ? { id: vs.basis.id, inhoud: vs.oud } : { id: tekst.versie.id, inhoud: tekst.versie.inhoud };
  const vers = { basis: basis.id, velden: veldenVan(vs ? vs.nieuw : basis.inhoud, basis.inhoud), soort: vs?.soort ?? 'inhoud', bron: vs?.bron ?? '', motivatie: vs?.motivatie ?? '' };
  const concept = leesOpslag(sleutel);
  const terug = Boolean(concept?.velden) && !gelijk({ ...concept, basis: 0 }, { ...vers, basis: 0 });
  let nu = terug ? concept : vers;
  // Een concept van vóór de laatste versie: het vertrekpunt blijft de versie waarop het gemaakt is.
  if (nu.basis !== basis.id) basis = await api('versie/' + nu.basis);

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
  let plaats = 0; // waar je was in de tekst, voor wie terugkomt van de controle
  const naarForm = () => { toonStap('bewerken'); scrollTo({ top: plaats, behavior: 'instant' }); };
  history.replaceState(null, '');
  addEventListener('popstate', () => { if (!nazien.hidden) naarForm(); });

  let bewaarNu = () => {};
  const bouw = () => {
    const { tekeningen } = verbergTekeningen(ontleed(basis.inhoud).tekst);
    const oud = veldenVan(basis.inhoud);
    const pagina = { h, t, venster };
    /** @type {any} */ let klok;
    const bijWijziging = () => { clearTimeout(klok); klok = setTimeout(bewaar, 400); };

    const titel = /** @type {HTMLTextAreaElement} */ (Object.assign(h('textarea', { class: 'titelveld', lang: tekst.taal, rows: 1, spellcheck: 'true', required: true, maxlength: 160, onkeydown: (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter') e.preventDefault(); } }), { value: nu.velden.titel }));
    const kort = /** @type {HTMLTextAreaElement} */ (Object.assign(h('textarea', { lang: tekst.taal, rows: 2, spellcheck: 'true', required: true, maxlength: 600 }), { value: nu.velden.kort }));
    const punten = (/** @type {'stappen' | 'niet'} */ k) => (oud[k] ? maakPunten(pagina, { waarde: nu.velden[k] ?? [], genummerd: k === 'stappen', taal: tekst.taal, id: `veld-${k}`, naam: t('veld_' + k), bijWijziging }) : null);
    const stappen = punten('stappen'), niet = punten('niet');
    const editor = maakEditor(pagina, { waarde: nu.velden.tekst, oud: oud.tekst, taal: tekst.taal, naam: t('veld_tekst'), tekeningen, bijWijziging });
    // Een label hoort alleen bij gewone velden; voor de tekstvlakken doet een klik op de naam hetzelfde.
    const vlak = (/** @type {string} */ naam, /** @type {any} */ x, hulp = '', hulpId = '') => h('div', { class: 'veldvlak' },
      h('p', { class: 'veldnaam', onclick: () => x.focus() }, naam), hulp && h('p', { class: 'hulptekst', id: hulpId }, hulp), x.el);

    const bron = /** @type {HTMLInputElement} */ (h('input', { type: 'text', name: 'bron', maxlength: 500, value: nu.bron, required: nu.soort !== 'taal', autocomplete: 'off' }));
    const motivatie = /** @type {HTMLTextAreaElement} */ (Object.assign(h('textarea', { name: 'motivatie', lang: taal, required: true, minlength: 5, maxlength: 2000, rows: 3 }), { value: nu.motivatie }));
    const valkuil = /** @type {HTMLInputElement} */ (h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', class: 'valkuil' }));
    const knop = h('button', { class: 'knop hoofd', type: 'submit' }, t('controleer'));
    const stand = h('p', { class: 'stand-regel', role: 'status' });
    const opnieuw = h('button', { class: 'linkknop', type: 'button', onclick: async () => {
      if (await venster({ titel: t('concept_weg'), inhoud: h('p', null, t('concept_weg_vraag')), knop: t('concept_weg'), gevaar: true })) { clearTimeout(klok); bewaarNu = () => {}; zetOpslag(sleutel, null); location.reload(); }
    } }, t('concept_weg'));
    const fout = h('div', { class: 'melding gevaar bij-knop', role: 'alert', tabindex: '-1', hidden: true });
    const toonFouten = (/** @type {any} */ ...x) => { vervang(fout, x); fout.hidden = false; fout.scrollIntoView({ block: 'nearest' }); };

    const lees = () => ({ titel: titel.value.trim(), kort: kort.value.trim(), stappen: stappen ? stappen.lees() : oud.stappen, niet: niet ? niet.lees() : oud.niet, tekst: editor.lees() });
    const soortNu = () => /** @type {HTMLInputElement | null} */ (form.querySelector('[name=soort]:checked'))?.value ?? 'inhoud';
    const pakket = () => ({ tekst: id, basis: nu.basis, velden: lees(), soort: soortNu(), bron: bron.value.trim(), motivatie: motivatie.value.trim(), website: valkuil.value });

    /** Wat er anders is dan de tekst die nu online staat, in gewone woorden. */
    const toonStand = (/** @type {any} */ v) => {
      const n = editor.gewijzigd() + ['titel', 'kort', 'stappen', 'niet'].filter((k) => !gelijk(v[k], /** @type {any} */ (oud)[k])).length;
      const zin = [n ? t(n === 1 ? 'een_gewijzigd' : 'n_gewijzigd', n) : t('niets_gewijzigd'), !gelijk({ ...nu, basis: 0 }, { ...vers, basis: 0 }) && t('concept_bewaard')].filter(Boolean).join(' ');
      if (stand.textContent !== zin) stand.textContent = zin;
      stand.classList.toggle('leeg', !n);
      opnieuw.hidden = gelijk({ ...nu, basis: 0 }, { ...vers, basis: 0 });
    };
    const bewaar = () => {
      clearTimeout(klok);
      nu = { basis: nu.basis, velden: lees(), soort: soortNu(), bron: bron.value, motivatie: motivatie.value };
      zetOpslag(sleutel, gelijk({ ...nu, basis: 0 }, { ...vers, basis: 0 }) ? null : nu);
      toonStand(nu.velden);
    };
    bewaarNu = bewaar;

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
        veld(t('veld_titel'), titel), veld(t('veld_kort'), kort),
        (stappen || niet) && h('div', { class: 'puntenrij' }, stappen && vlak(t('veld_stappen'), stappen, t('punten_hulp'), 'veld-stappen-h'), niet && vlak(t('veld_niet'), niet, t('punten_hulp'), 'veld-niet-h')),
        vlak(t('veld_tekst'), editor)),
      h('div', { class: 'zij' },
        h('div', { class: 'zij-velden' },
          h('h2', null, t('over_wijziging')),
          h('fieldset', null, h('legend', null, t('soort_vraag')), ['inhoud', 'taal'].map((x) => keuze('radio', 'soort', x, t('soort_' + x), { checked: nu.soort === x || (x === 'inhoud' && nu.soort !== 'taal'), onchange: () => { bron.required = x === 'inhoud'; } }))),
          veld(t('bron'), bron, { hulp: t('bron_hulp'), fout: t('bron_fout') }),
          veld(t('motivatie'), motivatie, { fout: t('motivatie_fout') }), valkuil,
          h('p', { class: 'klein' }, vs && t('wijziging_vervalt') + ' ', eisZin), h('p', { class: 'klein' }, t('bew_licentie')), wieZin && h('p', { class: 'klein' }, wieZin)),
        fout,
        h('div', { class: 'actiebalk' }, stand, h('div', { class: 'knoppen' }, knop, opnieuw)))));
    vervang(vorm, form);
    toonStand(lees());
  };
  addEventListener('pagehide', () => { if (!vorm.hidden) bewaarNu(); });

  /** Botst de wijziging met een nieuwere tekst, dan tonen we beide versies en zetten we de bewerker op de nieuwste. */
  const metConflict = async (/** @type {() => Promise<any>} */ actie) => {
    try { return await actie(); } catch (e) {
      if (!(e instanceof ApiFout) || e.code !== 'conflict' || !e.data.nieuw) throw e;
      basis = e.data.huidig;
      nu = { ...nu, basis: basis.id, velden: veldenVan(e.data.nieuw, basis.inhoud) };
      zetOpslag(sleutel, nu);
      bouw();
      toonStap('bewerken');
      meld(h('div', null, h('h2', null, t('conflict_titel')), h('p', null, t('conflict_uit')), e.data.conflicten.map((/** @type {any} */ c) => h('div', { class: 'conflict' },
        h('div', null, h('h3', null, t('conflict_nu')), h('p', { lang: tekst.taal }, c.b || '…')), h('div', null, h('h3', null, t('conflict_jij')), h('p', { lang: tekst.taal }, c.a || '…'))))), 'info');
      document.querySelector('[data-status]')?.scrollIntoView({ block: 'start' });
    }
  };

  /** Stap 2: het verschil over de volle breedte, met ernaast wat de controle vond en de knop om in te dienen. */
  const toonControle = (/** @type {any} */ r, /** @type {() => any} */ pakket) => {
    const kop = h('h2', { tabindex: '-1' }, t('jouw_wijziging'));
    const fout = h('p', { class: 'foutregel', role: 'alert', hidden: true });
    vervang(nazien, h('div', { class: 'metzij' },
      h('div', { class: 'blad' }, kop, h('div', { lang: tekst.taal }, vergelijking(r.oud, r.nieuw))),
      h('div', { class: 'zij' },
        h('div', { class: 'zij-velden eerst' },
          h('h2', null, t('controle_titel')),
          r.samengevoegd && h('p', null, t('samengevoegd')),
          h('p', null, t('controle_goed')),
          r.opmerkingen.length > 0 && [h('p', null, t('controle_let')), bevindingen(r.opmerkingen)],
          h('p', { class: 'klein' }, vs && t('wijziging_vervalt') + ' ', eisZin), h('p', { class: 'klein' }, t('bew_licentie')), wieZin && h('p', { class: 'klein' }, wieZin)),
        h('div', { class: 'actiebalk' }, fout, h('div', { class: 'knoppen' },
          h('button', { class: 'knop hoofd', type: 'button', onclick: (/** @type {any} */ e) => { fout.hidden = true; bezig(e.currentTarget, () => metConflict(() => dienIn(pakket())), (x) => { fout.textContent = x instanceof ApiFout ? x.message : t('fout_storing'); fout.hidden = false; }); } }, t(vs ? 'wijziging_indienen' : 'indienen')),
          h('button', { class: 'knop', type: 'button', onclick: () => history.back() }, t('verder_bewerken')))))));
    plaats = scrollY;
    history.pushState({ stap: 'controle' }, '');
    wisMelding();
    toonStap('controle');
    stappenbalk.scrollIntoView({ block: 'nearest' });
    kop.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: 'instant' });
  };

  const dienIn = async (/** @type {any} */ body) => {
    if (vs) {
      await api(`voorstel/${nr}/wijzig`, body, { volg });
      zetOpslag(sleutel, null);
      bewaarNu = () => {};
      return ga(`${pad('voorstel/')}?nr=${nr}`, t('verstuurd'));
    }
    const r = await api('voorstel', body);
    zetOpslag(sleutel, null);
    bewaarNu = () => {};
    naIndienen(doel, r);
  };

  const eisen = tekst.vereisten;
  const eisZin = [eisen.nodig === 1 ? t('bew_eis') : t('bew_eisen', eisen.nodig), ...eisen.groepen.map((/** @type {string[]} */ g) => t('bew_eis_vak', vakken(g)))].join(' ');
  const wieZin = !s.ik && !vs && s.naamloos ? t('bew_naamloos') : '';
  bouw();
  vervang(doel, stappenbalk,
    tekst.na_te_kijken && h('div', { class: 'melding waarschuwing' }, h('p', null, t('na_te_kijken'), '. ', h('a', { href: `${pad('geschiedenis/')}?tekst=${id.replace(/\/(fr|de|en)\//, '/')}` }, t('geschiedenis')))),
    !s.ik && !vs && !s.naamloos && h('div', { class: 'melding waarschuwing' }, h('p', null, t('bew_account_nodig'))),
    vorm, nazien);
  if (terug) meld(t('concept_terug'));
}
