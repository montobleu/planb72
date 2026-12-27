// @ts-check
// Een tekst bewerken per deel, controleren, vergelijken en indienen.
import { api, ApiFout, bevindingen, bezig, ga, h, keuze, kopieer, label, meld, pad, param, t, taal, vakken, veld, venster, vervang, wisMelding, zetTitel } from './gemeen.js';
import { ontleed, secties, verbergTekeningen, voegSecties } from './tekst.js';
import { vergelijking } from './vergelijking.js';

/* ---------- Volgsleutels van voorstellen zonder account ---------- */

const leesOpslag = (/** @type {string} */ k) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const zetOpslag = (/** @type {string} */ k, /** @type {any} */ v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* vol of niet toegelaten */ } };

/** De sleutel staat in de link achter # of op dit toestel. */
export function volgVan(/** @type {string} */ nr) {
  const uit = /^#volg=([\w-]{20,60})$/.exec(location.hash)?.[1];
  const alle = leesOpslag('pb72-volg') ?? {};
  if (uit && alle[nr] !== uit) zetOpslag('pb72-volg', { ...alle, [nr]: uit });
  return uit ?? alle[nr] ?? '';
}

const velden = (/** @type {string} */ bestand) => { const v = ontleed(bestand); return { ...v, tekst: verbergTekeningen(v.tekst).tekst }; };

export async function bewerken(/** @type {HTMLElement} */ doel, /** @type {any} */ s) {
  const nr = param('voorstel');
  const volg = nr ? volgVan(nr) : '';
  const vs = nr ? await api('voorstel/' + nr, undefined, { volg }) : null;
  const id = vs?.tekst ?? param('tekst');
  if (!id) return ga(pad('teksten/'));
  const tekst = await api('tekst?id=' + encodeURIComponent(id));
  zetTitel(vs ? `${t('wijzig')} ${nr}` : `${t('verbeter')}: ${tekst.titel}`);

  // Bron van de velden: een bewaard concept, het bestaande voorstel of de huidige tekst.
  const sleutel = `pb72-concept:${nr ? 'v' + nr : id}`;
  const vers = vs ? { basis: vs.basis.id, velden: velden(vs.nieuw), soort: vs.soort, bron: vs.bron, motivatie: vs.motivatie } : { basis: tekst.versie.id, velden: tekst.velden, soort: 'inhoud', bron: '', motivatie: '' };
  const concept = leesOpslag(sleutel);
  let nu = concept?.velden ? concept : vers;
  const oud = structuredClone(vers.velden);

  if (!s.ik && !s.naamloos && !vs) meld(t('bew_account_nodig'));
  const eisen = tekst.vereisten;
  const uitvoer = h('section', { 'aria-live': 'polite' });
  const vorm = h('div');

  const bouw = () => {
    /** @type {{ el: HTMLTextAreaElement, oud: string, merk: HTMLElement }[]} */ const delen = [];
    const oudeSecties = secties(oud.tekst).map((x) => x.tekst.trim());
    const gebied = (/** @type {string} */ waarde, /** @type {any} */ extra = {}) => /** @type {HTMLTextAreaElement} */ (Object.assign(h('textarea', { lang: tekst.taal, rows: 2, spellcheck: 'true', ...extra }), { value: waarde }));
    const titel = /** @type {HTMLInputElement} */ (h('input', { type: 'text', lang: tekst.taal, required: true, maxlength: 160, value: nu.velden.titel }));
    const kort = gebied(nu.velden.kort, { required: true, maxlength: 600 });
    const lijstVeld = (/** @type {'stappen' | 'niet'} */ k) => (oud[k] ? gebied((nu.velden[k] ?? []).join('\n'), { required: true }) : null);
    const stappen = lijstVeld('stappen'), niet = lijstVeld('niet');

    const sectie = (/** @type {{ kop: string, tekst: string }} */ x, open = false) => {
      const merk = label(t('gewijzigd'), 'bezig');
      const el = gebied(x.tekst.trim());
      const naam = h('span', null, x.kop || t('inleiding'));
      el.setAttribute('aria-label', x.kop || t('inleiding'));
      const d = { el, oud: oudeSecties.find((o) => (secties(o)[0].kop) === x.kop) ?? '', merk };
      delen.push(d);
      el.addEventListener('input', () => { naam.textContent = secties(el.value)[0].kop || t('inleiding'); });
      return h('details', { class: 'sectie', open }, h('summary', null, naam, merk), h('div', null, el));
    };
    const houder = h('div', { class: 'secties' }, secties(nu.velden.tekst).map((x) => sectie(x)));
    const bij = h('button', { type: 'button', class: 'knop klein', onclick: () => {
      const d = sectie({ kop: t('nieuwe_kop'), tekst: `## ${t('nieuwe_kop')}\n\n` }, true);
      houder.append(d);
      d.querySelector('textarea')?.focus();
      bewaar();
    } }, t('sectie_bij'));

    const lees = () => {
      const lijst = (/** @type {HTMLTextAreaElement | null} */ el, /** @type {any} */ o) => (el ? el.value.split('\n').map((r) => r.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').trim()).filter(Boolean) : o);
      return { titel: titel.value.trim(), kort: kort.value.trim(), stappen: lijst(stappen, oud.stappen), niet: lijst(niet, oud.niet), tekst: voegSecties(delen.map((d) => d.el.value)) };
    };
    const soortNu = () => /** @type {HTMLInputElement | null} */ (form.querySelector('[name=soort]:checked'))?.value ?? 'inhoud';
    const bewaar = () => {
      for (const d of delen) d.merk.hidden = d.el.value.trim() === d.oud;
      nu = { basis: nu.basis, velden: lees(), soort: soortNu(), bron: bron.value, motivatie: motivatie.value };
      zetOpslag(sleutel, nu);
    };
    const bron = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 500, value: nu.bron, required: nu.soort !== 'taal', autocomplete: 'off' }));
    const motivatie = gebied(nu.motivatie, { required: true, minlength: 5, maxlength: 2000, rows: 3 });
    motivatie.setAttribute('lang', taal);
    const valkuil = /** @type {HTMLInputElement} */ (h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', class: 'valkuil' }));
    const knop = h('button', { class: 'knop hoofd', type: 'submit' }, t('controleer'));

    const pakket = () => ({ tekst: id, basis: nu.basis, velden: lees(), soort: soortNu(), bron: bron.value.trim(), motivatie: motivatie.value.trim(), website: valkuil.value });
    const form = /** @type {HTMLFormElement} */ (h('form', { oninput: () => { bewaar(); vervang(uitvoer); }, onsubmit: (/** @type {Event} */ e) => {
      e.preventDefault();
      bezig(knop, () => metConflict(async () => toonProef(await api('proef', pakket()), pakket)));
    } },
      h('div', { class: 'formulier breed' },
        veld(t('veld_titel'), titel), veld(t('veld_kort'), kort),
        stappen && veld(t('veld_stappen'), stappen, { hulp: t('per_regel') }), niet && veld(t('veld_niet'), niet, { hulp: t('per_regel') }),
        h('h2', null, t('veld_tekst')), h('p', { class: 'hulptekst' }, t('secties_uit')), houder, bij),
      h('details', { class: 'opmaak' }, h('summary', { class: 'linkknop' }, t('opmaak')), h('dl', null,
        [[`## ${t('nieuwe_kop')}`, 'opmaak_kop'], ['- …', 'opmaak_lijst'], ['**…**', 'opmaak_vet'], ['[CDC](https://www.cdc.gov/)', 'opmaak_link'], ['[[tekening 1]]', 'opmaak_tekening']].map(([a, b]) => [h('dt', null, a), h('dd', null, t(b))])), h('p', null, t('opmaak_html'))),
      h('div', { class: 'formulier' },
        h('fieldset', null, h('legend', null, t('soort_vraag')), ['inhoud', 'taal'].map((x) => keuze('radio', 'soort', x, t('soort_' + x), { checked: nu.soort === x || (x === 'inhoud' && nu.soort !== 'taal'), onchange: () => { bron.required = x === 'inhoud'; } }))),
        veld(t('bron'), bron, { hulp: t('bron_hulp'), fout: t('bron_fout') }),
        veld(t('motivatie'), motivatie, { fout: t('motivatie_fout') }), valkuil,
        h('div', { class: 'knoppen' }, knop, h('button', { class: 'knop', type: 'button', onclick: async () => {
          if (await venster({ titel: t('concept_weg'), inhoud: h('p', null, t('concept_weg_vraag')), knop: t('concept_weg'), gevaar: true })) { zetOpslag(sleutel, null); location.reload(); }
        } }, t('concept_weg'))))));
    for (const d of delen) d.merk.hidden = d.el.value.trim() === d.oud;
    vervang(vorm, form);
  };

  /** Botst de wijziging met een nieuwere tekst, dan tonen we beide versies en zetten we de bewerker op de nieuwste. */
  const metConflict = async (/** @type {() => Promise<any>} */ actie) => {
    try { return await actie(); } catch (e) {
      if (!(e instanceof ApiFout) || e.code !== 'conflict' || !e.data.velden) throw e;
      nu = { ...nu, basis: e.data.huidig.id, velden: e.data.velden };
      zetOpslag(sleutel, nu);
      bouw();
      vervang(uitvoer);
      meld(h('div', null, h('h2', null, t('conflict_titel')), h('p', null, t('conflict_uit')), e.data.conflicten.map((/** @type {any} */ c) => h('div', { class: 'conflict' },
        h('div', null, h('h3', null, t('conflict_nu')), h('p', { lang: tekst.taal }, c.b || '…')), h('div', null, h('h3', null, t('conflict_jij')), h('p', { lang: tekst.taal }, c.a || '…'))))), 'info');
      document.querySelector('[data-status]')?.scrollIntoView({ block: 'start' });
    }
  };

  const toonProef = (/** @type {any} */ r, /** @type {() => any} */ pakket) => {
    const goed = !r.fouten.length;
    const kop = h('h2', { tabindex: '-1' }, t('controle_titel'));
    vervang(uitvoer, kop,
      r.samengevoegd && h('div', { class: 'melding' }, h('p', null, t('samengevoegd'))),
      goed ? h('p', null, t('controle_goed')) : h('div', { class: 'melding gevaar' }, h('p', null, h('strong', null, t('controle_fout'))), bevindingen(r.fouten)),
      r.opmerkingen.length > 0 && h('div', { class: 'melding' }, h('p', null, t('controle_let')), bevindingen(r.opmerkingen)),
      h('h2', null, t('jouw_wijziging')), h('div', { lang: tekst.taal }, vergelijking(r.oud, r.nieuw)),
      goed && h('div', null, vs && h('p', null, t('wijziging_vervalt')), h('div', { class: 'knoppen' }, h('button', { class: 'knop hoofd', type: 'button', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, () => metConflict(() => dienIn(pakket()))) }, t(vs ? 'wijziging_indienen' : 'indienen')))));
    kop.focus();
  };

  const dienIn = async (/** @type {any} */ body) => {
    if (vs) {
      await api(`voorstel/${nr}/wijzig`, body, { volg });
      zetOpslag(sleutel, null);
      return ga(`${pad('voorstel/')}?nr=${nr}`, t('verstuurd'));
    }
    const r = await api('voorstel', body);
    zetOpslag(sleutel, null);
    if (!r.volg) return ga(`${pad('voorstel/')}?nr=${r.nr}`, t('ingediend', r.nr));
    zetOpslag('pb72-volg', { ...(leesOpslag('pb72-volg') ?? {}), [r.nr]: r.volg });
    const link = `${location.origin}${pad('voorstel/')}?nr=${r.nr}#volg=${r.volg}`;
    zetTitel(t('volg_titel'));
    vervang(doel, h('p', { class: 'lead' }, t('ingediend', r.nr)), h('p', null, t('volg_uit')),
      h('p', { class: 'mono' }, link),
      h('div', { class: 'knoppen' }, h('button', { class: 'knop hoofd', type: 'button', onclick: (/** @type {any} */ e) => kopieer(e.currentTarget, link) }, t('kopieren')), h('a', { class: 'knop', href: link }, t('bekijk_voorstel'))));
    wisMelding();
  };

  bouw();
  vervang(doel,
    h('p', null, vs ? t('wijziging_vervalt') + ' ' : null, eisen.nodig === 1 ? t('bew_eis') : t('bew_eisen', eisen.nodig), eisen.groepen.map((/** @type {string[]} */ g) => ' ' + t('bew_eis_vak', vakken(g)))),
    tekst.na_te_kijken && h('div', { class: 'melding waarschuwing' }, h('p', null, t('na_te_kijken'), '. ', h('a', { href: `${pad('geschiedenis/')}?tekst=${id.replace(/\/(fr|de|en)\//, '/')}` }, t('geschiedenis')))),
    !s.ik && s.naamloos && !vs && h('div', { class: 'melding' }, h('p', null, t('bew_naamloos'))),
    vorm, uitvoer);
  if (concept?.velden) meld(t('concept_terug'));
}
