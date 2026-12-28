// @ts-check
// Aanmelden, account maken, herstelcodes en profiel.
import { $, api, bezig, datum, ga, h, keuze, kopieer, meld, pad, param, select, t, taal, veiligTerug, veld, venster, vervang, zetTitel } from './gemeen.js';
import { kan, meldAan, meldGeldige, registreer, voegToe } from './passkey.js';
import { badges } from './badges.js';

const TALEN = /** @type {[string, string][]} */ ([['nl', 'Nederlands'], ['fr', 'Français'], ['de', 'Deutsch'], ['en', 'English']]);

/* ---------- Aanmelden ---------- */

/** De uitnodiging staat achter # en gaat dus nooit mee naar een server of in een log. */
function leesUitnodiging() {
  const m = /^#uitnodiging=([\w-]{20,100})$/.exec(location.hash);
  if (m) history.replaceState(null, '', location.pathname + location.search);
  return m?.[1] ?? '';
}

function codesScherm(/** @type {HTMLElement} */ doel, /** @type {string[]} */ codes, /** @type {string} */ verder, /** @type {string} */ bericht) {
  zetTitel(t('codes_titel'));
  vervang(doel,
    h('p', { class: 'lead' }, t('codes_uit')),
    h('ul', { class: 'codes' }, codes.map((c) => h('li', null, c))),
    h('div', { class: 'knoppen' },
      h('button', { class: 'knop hoofd', type: 'button', onclick: () => ga(verder, bericht) }, t('codes_klaar')),
      h('button', { class: 'knop', type: 'button', onclick: (/** @type {any} */ e) => kopieer(e.currentTarget, codes.join('\n')) }, t('kopieren'))));
  $('[data-titel]').focus();
}

export async function aanmelden(/** @type {HTMLElement} */ doel, /** @type {any} */ s) {
  const uitnodiging = leesUitnodiging();
  const terug = veiligTerug(param('terug')) || pad('');
  const neem = async () => { const r = await api('uitnodiging', { uitnodiging }); ga(pad(''), t('acc_uitnodiging_ok', t('rang_' + r.rang))); };
  if (s.ik) {
    if (!uitnodiging) return ga(terug);
    return vervang(doel, h('p', null, t('acc_uitnodiging_neem') + '?'), h('div', { class: 'knoppen' }, h('button', { class: 'knop hoofd', type: 'button', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, neem) }, t('acc_uitnodiging_neem'))));
  }
  const na = () => (uitnodiging ? neem() : ga(terug));

  const maakKnop = h('button', { class: 'knop hoofd', type: 'submit' }, t('acc_maak'));
  const maak = /** @type {HTMLFormElement} */ (h('form', { class: 'formulier', onsubmit: (/** @type {Event} */ e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(maak));
    bezig(maakKnop, async () => {
      const r = await registreer({ ...d, dank: Boolean(d.dank), ...(uitnodiging && { uitnodiging }) });
      codesScherm(doel, r.codes, terug, uitnodiging ? t('acc_uitnodiging_ok', t('rang_' + r.rang)) : '');
    });
  } },
    veld(t('acc_naam'), h('input', { type: 'text', name: 'naam', required: true, minlength: 3, maxlength: 30, autocomplete: 'username', spellcheck: 'false' }), { hulp: t('acc_naam_hulp'), fout: t('acc_naam_fout') }),
    veld(t('acc_taal'), select({ name: 'taal' }, TALEN, taal)),
    veld(t('acc_vak'), h('input', { type: 'text', name: 'achtergrond', maxlength: 200, autocomplete: 'off' }), { hulp: t('acc_vak_hulp') }),
    keuze('checkbox', 'dank', 'ja', t('acc_dank')),
    h('p', { class: 'klein' }, t('acc_bewaard')),
    h('div', { class: 'knoppen' }, maakKnop)));

  const codeKnop = h('button', { class: 'knop', type: 'submit' }, t('herstel_knop'));
  const code = /** @type {HTMLFormElement} */ (h('form', { class: 'formulier', onsubmit: (/** @type {Event} */ e) => {
    e.preventDefault();
    bezig(codeKnop, async () => { const r = await api('herstel', { code: new FormData(code).get('code') }); ga(pad('profiel/'), t('herstel_ok', r.codesOver)); });
  } }, veld(t('herstel_code'), h('input', { type: 'text', name: 'code', required: true, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'XXXXX-XXXXX-XXXXX-XXXXX' })), h('div', { class: 'knoppen' }, codeKnop)));

  vervang(doel,
    uitnodiging && h('div', { class: 'melding' }, h('p', null, t('acc_uitnodiging'))),
    h('p', { class: 'lead' }, t('aan_lead')),
    h('div', { class: 'naast' }, h('section', null, h('h2', null, t('aanmelden')), kan() ? [h('p', null, t('aan_passkey_uit')), h('div', { class: 'knoppen' }, h('button', { class: 'knop hoofd', type: 'button', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, async () => { await meldAan(); await na(); }) }, t('aan_passkey')))]
      : h('div', { class: 'melding waarschuwing' }, h('p', null, t('geen_passkeys'))),
      h('h3', null, t('herstel_titel')), code),
    kan() && h('section', { class: 'zij-velden' }, h('h2', null, t('acc_titel')), s.registratie || uitnodiging ? maak : h('p', null, t('acc_dicht')))));
}

/* ---------- Profiel ---------- */

export async function profiel(/** @type {HTMLElement} */ doel, /** @type {any} */ s) {
  const id = param('id') || s.ik?.id;
  if (!id) return ga(pad('aanmelden/') + '?terug=' + encodeURIComponent(pad('profiel/')));
  const eigen = id === s.ik?.id;
  const [p, mij] = await Promise.all([api('profiel/' + encodeURIComponent(id)), eigen ? api('ik') : null]);
  zetTitel(p.naam);
  vervang(doel,
    h('p', { class: 'lead' }, [t('rang_' + p.rang), p.vakgebieden.length && p.vakgebieden.map((/** @type {string} */ v) => t('vak_' + v)).join(', '), t('pro_sinds', datum(p.gemaakt))].filter(Boolean).join(' · ')),
    eigen && h('div', { class: 'knoppen' }, h('button', { class: 'knop', type: 'button', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, async () => { await api('afmelden', {}); ga(pad('')); }) }, t('afmelden'))),
    h('dl', { class: 'cijfers' }, h('div', null, h('dt', null, t('pro_aanvaard')), h('dd', null, p.aanvaard)), h('div', null, h('dt', null, t('pro_nagekeken')), h('dd', null, p.nagekeken))),
    h('h2', null, t('ond_titel')), p.onderscheidingen.length ? badges(p.onderscheidingen) : h('p', { class: 'dempen' }, t('ond_geen')),
    p.werk.length > 0 && [h('h2', null, t('pro_werk')), h('ul', { class: 'lijst' }, p.werk.map((/** @type {any} */ w) => h('li', null,
      h('a', { class: 'titel', lang: w.taal, href: pad('voorstel/') + '?nr=' + w.nr }, w.titel), h('span', { class: 'meta' }, `${t('voorstel_n', w.nr)} · ${datum(w.gewijzigd)}`))))],
    eigen && instellingen(doel, s.ik, mij));
  if (mij) meldGeldige(mij.passkeys.map((/** @type {any} */ k) => k.id));
}

function instellingen(/** @type {HTMLElement} */ doel, /** @type {any} */ ik, /** @type {any} */ mij) {
  const opslaan = h('button', { class: 'knop', type: 'submit' }, t('opslaan'));
  const form = /** @type {HTMLFormElement} */ (h('form', { class: 'formulier', onsubmit: (/** @type {Event} */ e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    bezig(opslaan, async () => { await api('profiel', { ...d, dank: Boolean(d.dank) }); meld(t('opgeslagen'), 'ok'); });
  } },
    veld(t('acc_taal'), select({ name: 'taal' }, TALEN, ik.taal)),
    veld(t('acc_vak'), h('input', { type: 'text', name: 'achtergrond', maxlength: 200, value: ik.achtergrond, autocomplete: 'off' }), { hulp: t('acc_vak_hulp') }),
    keuze('checkbox', 'dank', 'ja', t('acc_dank'), { checked: ik.dank }),
    h('div', { class: 'knoppen' }, opslaan)));
  return h('div', { class: 'naast' },
    h('section', null, h('h2', null, t('pro_inst')), form),
    h('section', null, h('h2', null, t('pk_titel')), h('p', null, t('pk_uit')),
    h('ul', { class: 'lijst met-acties' }, mij.passkeys.map((/** @type {any} */ k) => h('li', null,
      h('span', { class: 'titel' }, k.naam || t('pk_zonder')),
      h('span', { class: 'meta' }, [t('pk_gemaakt', datum(k.gemaakt)), k.gebruikt && t('pk_gebruikt', datum(k.gebruikt))].filter(Boolean).join(' · ')),
      h('span', { class: 'acties' }, h('button', { type: 'button', class: 'linkknop', onclick: async () => {
        if (await venster({ titel: t('pk_weg'), inhoud: h('p', null, t('pk_weg_vraag')), knop: t('pk_weg'), gevaar: true, actie: () => api('passkey/wis', { id: k.id }) })) {
          await meldGeldige(mij.passkeys.filter((/** @type {any} */ x) => x.id !== k.id).map((/** @type {any} */ x) => x.id));
          ga(location.href, t('opgeslagen'));
        }
      } }, t('pk_weg')))))),
    kan() && h('div', { class: 'knoppen' }, h('button', { class: 'knop', type: 'button', onclick: async () => {
      if (await venster({ titel: t('pk_bij'), inhoud: veld(t('pk_naam'), h('input', { type: 'text', name: 'toestel', maxlength: 60, autocomplete: 'off' })), knop: t('pk_bij'), actie: (d) => voegToe(String(d.get('toestel') ?? '')) })) ga(location.href, t('opgeslagen'));
    } }, t('pk_bij')))),
    h('section', null, h('h2', null, t('herstel_code')), h('p', null, t('codes_over', mij.codesOver), ' ', t('codes_nieuw_uit')),
    h('div', { class: 'knoppen' },
      h('button', { class: 'knop', type: 'button', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, async () => { const r = await api('herstelcodes', {}); codesScherm(doel, r.codes, pad('profiel/'), ''); }) }, t('codes_nieuw')),
      h('button', { class: 'knop', type: 'button', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, async () => { await api('afmelden', { overal: true }); ga(pad('')); }) }, t('sessies_weg')))),
    h('section', null, h('h2', null, t('wis_titel')), h('p', null, t('wis_uit')),
    h('div', { class: 'knoppen' }, h('button', { class: 'knop gevaar', type: 'button', onclick: async () => {
      if (await venster({ titel: t('wis_titel'), inhoud: h('p', null, t('wis_uit')), knop: t('wis_knop'), gevaar: true, actie: () => api('account/wis', {}) })) { await meldGeldige([]); ga(pad(''), t('gewist')); }
    } }, t('wis_titel')))));
}
