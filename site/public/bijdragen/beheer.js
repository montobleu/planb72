// @ts-check
// Beheer van de bijdragen, alleen in het Nederlands. Wie wat mag, beslist de Worker (worker/bijdragen/rechten.js).
import { api, bezig, datum, ga, h, keuze, label, mag, meld, pad, param, redenVeld, select, stroom, t, tijd, toestand, veld, venster, vervang, wie, zetTitel } from './gemeen.js';
import { voorstelRij } from './voorstel.js';
import { badges } from './badges.js';
import { kenmerk } from './plekdelen.js';

const TABS = [['wachtrij', 'Wachtrij'], ['aanvragen', 'Aanvragen'], ['meldingen', 'Meldingen'], ['gebruikers', 'Gebruikers'], ['logboek', 'Logboek'], ['instellingen', 'Instellingen'], ['cijfers', 'Cijfers']];
const naar = (/** @type {string} */ tab, extra = '') => `${pad('beheer/')}?tab=${tab}${extra}`;
const herlaad = (zin = 'Opgeslagen.') => ga(location.href, zin);
const leeg = (/** @type {string} */ zin) => h('p', { class: 'dempen' }, zin);

/** Naam in het beheer: link naar het beheerscherm van die persoon. */
const wieBeheer = (/** @type {any} */ g) => (g?.naam ? h('a', { href: naar('gebruikers', '&id=' + g.id) }, g.naam) : wie(g));

export async function beheer(/** @type {HTMLElement} */ doel, /** @type {any} */ s) {
  if (!s.ik) { await api('beheer'); return; } // geeft de melding "meld je aan"
  const tab = TABS.some(([x]) => x === param('tab')) ? param('tab') : 'wachtrij';
  const o = await api('beheer');
  const aantal = /** @type {Record<string, number>} */ ({ aanvragen: o.aanvragen.length, meldingen: o.meldingen.length, wachtrij: o.cijfers.open });
  zetTitel(TABS.find(([x]) => x === tab)?.[1] ?? 'Beheer');
  const vlak = h('div');
  vervang(doel,
    h('nav', { class: 'tabs', 'aria-label': 'Beheer' }, TABS.map(([x, n]) => h('a', { href: naar(x), 'aria-current': x === tab ? 'page' : null }, n + (aantal[x] ? ` (${aantal[x]})` : ''))),
      h('a', { href: '/beheer/' }, 'GitHub')),
    vlak);
  await SCHERMEN[tab](vlak, o);
}

/* ---------- Wachtrijen ---------- */

async function wachtrij(/** @type {HTMLElement} */ vlak, /** @type {any} */ o) {
  const open = await api('voorstellen?status=open');
  const klaar = open.filter((/** @type {any} */ v) => v.telling.klaar && !v.verouderd);
  const rest = open.filter((/** @type {any} */ v) => !klaar.includes(v));
  const nieuw = rest.filter((/** @type {any} */ v) => !v.telling.goed && !v.telling.wijzigen);
  const bezigMet = rest.filter((/** @type {any} */ v) => !nieuw.includes(v));
  const blok = (/** @type {string} */ titel, /** @type {any[]} */ l, /** @type {string} */ niets) => [h('h2', null, `${titel} (${l.length})`), l.length ? h('ul', { class: 'lijst' }, l.map(voorstelRij)) : leeg(niets)];
  vervang(vlak,
    blok('Wacht op een beheerder', klaar, 'Niets te beslissen.'),
    blok('Nieuw, nog niet nagekeken', nieuw, 'Geen nieuwe voorstellen.'),
    blok('In nazicht', bezigMet, 'Geen voorstellen in nazicht.'),
    h('h2', null, `Aanvaard, nog niet gepubliceerd (${o.wachtOpPublicatie.length})`),
    h('p', { class: 'klein' }, 'Dit gaat online met ', h('code', null, 'node scripts/bijdragen-ophalen.mjs'), ' en een uitrol van de site. Zie docs/bijdragen.md.'),
    o.wachtOpPublicatie.length ? h('ul', { class: 'lijst' }, o.wachtOpPublicatie.map((/** @type {any} */ v) => h('li', null,
      h('a', { class: 'titel', href: `${pad('geschiedenis/')}?tekst=${encodeURIComponent(v.tekst)}` }, v.titel), h('span', { class: 'meta' }, `${kenmerk(v.tekst, v.taal)} · versie ${v.nr}`, v.voorstel && ` · voorstel ${v.voorstel}`, ' · ', tijd(v.tijd))))) : leeg('Alles is gepubliceerd.'),
    h('h2', null, `Vertalingen na te kijken (${o.vertalingen.length})`),
    o.vertalingen.length ? h('details', null, h('summary', null, 'Lijst tonen'), h('ul', { class: 'lijst' }, o.vertalingen.map((/** @type {any} */ v) => h('li', null,
      h('a', { class: 'titel', lang: v.taal, href: `${pad('bewerken/')}?tekst=${v.id}` }, v.titel), h('span', { class: 'meta' }, `${v.taal.toUpperCase()} · sinds `, tijd(v.na_te_kijken)))))) : leeg('Geen.'));
}

/* ---------- Aanvragen ---------- */

const rangNaam = (/** @type {string} */ r, /** @type {string} */ gebied = '') => t('rang_' + r) + (gebied ? ` (${t('vak_' + gebied)})` : '');

async function aanvragen(/** @type {HTMLElement} */ vlak, /** @type {any} */ o) {
  const beslis = async (/** @type {any} */ a, /** @type {boolean} */ toekennen) => {
    const titel = `${toekennen ? 'Toekennen' : 'Weigeren'}: ${rangNaam(a.rang, a.gebied)}`;
    if (await venster({ titel, knop: toekennen ? 'Toekennen' : 'Weigeren', inhoud: [h('p', null, `${a.gebruiker.naam ?? 'Deze persoon'} ziet je motivatie.`), redenVeld('Motivatie')], actie: (d) => api(`aanvraag/${a.id}/beslis`, { toekennen, reden: d.get('reden') }) })) herlaad();
  };
  vervang(vlak, o.aanvragen.length ? h('ul', { class: 'lijst' }, o.aanvragen.map((/** @type {any} */ a) => h('li', null,
    h('span', { class: 'titel' }, wieBeheer(a.gebruiker), ` vraagt: ${rangNaam(a.rang, a.gebied)}`),
    h('p', { class: 'citaat' }, a.motivatie),
    h('p', { class: 'meta' }, `Nu: ${t('rang_' + a.gebruiker.rang)} · `, tijd(a.gemaakt)),
    mag('aanvraag.beslissen') && a.gebruiker.id !== toestand.ik.id && h('div', { class: 'knoppen' },
      h('button', { class: 'knop', type: 'button', onclick: () => beslis(a, true) }, 'Toekennen'),
      h('button', { class: 'knop', type: 'button', onclick: () => beslis(a, false) }, 'Weigeren'))))) : leeg('Geen open aanvragen.'),
  !mag('aanvraag.beslissen') && h('p', { class: 'klein' }, 'Alleen beheerders beslissen over aanvragen.'));
}

/* ---------- Meldingen ---------- */

async function meldingen(/** @type {HTMLElement} */ vlak, /** @type {any} */ o) {
  vervang(vlak, o.meldingen.length ? h('ul', { class: 'lijst' }, o.meldingen.map((/** @type {any} */ m) => h('li', null,
    h('span', { class: 'titel' }, m.voorstel ? h('a', { href: `${pad('voorstel/')}?nr=${m.voorstel}` }, `Voorstel ${m.voorstel}`) : wieBeheer(m.gebruiker)),
    h('p', { class: 'citaat' }, m.reden),
    h('p', { class: 'meta' }, 'gemeld door ', wieBeheer(m.door), ' · ', tijd(m.gemaakt)),
    h('div', { class: 'knoppen' }, h('button', { class: 'knop', type: 'button', onclick: async () => {
      if (await venster({ titel: 'Melding afhandelen', knop: 'Afhandelen', inhoud: redenVeld('Wat is er gedaan?', 'gevolg'), actie: (d) => api(`melding/${m.id}/behandel`, { gevolg: d.get('gevolg') }) })) herlaad();
    } }, 'Afhandelen'))))) : leeg('Geen open meldingen.'));
}

/* ---------- Gebruikers ---------- */

const geblokkeerd = (/** @type {string | null} */ tot) => (tot && tot > new Date().toISOString() ? label(tot > '9000' ? 'Geblokkeerd' : `Geblokkeerd tot ${datum(tot)}`, 'fout') : null);

async function gebruikers(/** @type {HTMLElement} */ vlak) {
  if (param('id')) return gebruiker(vlak, param('id'));
  const zoek = /** @type {HTMLInputElement} */ (h('input', { type: 'search', name: 'zoek', value: param('zoek'), autocomplete: 'off' }));
  const lijst = h('div', { 'aria-live': 'polite' });
  const toon = async () => {
    const rijen = await api('gebruikers?zoek=' + encodeURIComponent(zoek.value));
    vervang(lijst, rijen.length ? h('div', { class: 'tabel-regio', role: 'region', tabindex: '0', 'aria-labelledby': 'gebruikers-kop' }, h('table', { class: 'overzicht' },
      h('caption', { id: 'gebruikers-kop' }, `${rijen.length}${rijen.length === 100 ? ' (eerste 100)' : ''} gebruikers, nieuwste eerst`),
      h('thead', null, h('tr', null, ['Naam', 'Rang', 'Aanvaard', 'Geweigerd', 'Sinds'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', null, rijen.map((/** @type {any} */ g) => h('tr', null,
        h('th', { scope: 'row' }, h('a', { href: naar('gebruikers', '&id=' + g.id) }, g.naam), ' ', geblokkeerd(g.geblokkeerd_tot)),
        h('td', { 'data-label': 'Rang' }, t('rang_' + g.rang)), h('td', { 'data-label': 'Aanvaard' }, g.aanvaard), h('td', { 'data-label': 'Geweigerd' }, g.geweigerd), h('td', { 'data-label': 'Sinds' }, datum(g.gemaakt))))))) : leeg('Niemand gevonden.'));
  };
  const knop = h('button', { class: 'knop', type: 'submit' }, 'Zoeken');
  await toon();
  vervang(vlak, h('form', { class: 'rij formulier', role: 'search', onsubmit: (/** @type {Event} */ e) => { e.preventDefault(); bezig(knop, toon); } }, veld('Schuilnaam', zoek), knop), lijst);
}

async function gebruiker(/** @type {HTMLElement} */ vlak, /** @type {string} */ id) {
  const g = await api('gebruiker/' + encodeURIComponent(id));
  zetTitel(g.naam);
  const metReden = (/** @type {string} */ actie, /** @type {string} */ titel, extra = /** @type {any} */ (null), body = (/** @type {FormData} */ d) => ({ reden: d.get('reden') }), gevaar = false) => async () => {
    if (await venster({ titel, knop: titel, gevaar, inhoud: [extra, redenVeld('Reden')], actie: (d) => api(`gebruiker/${id}/${actie}`, body(d)) })) herlaad();
  };
  const rangVelden = () => {
    const gebieden = h('fieldset', null, h('legend', null, 'Bevestigd vakgebied'), toestand.vakgebieden.map((/** @type {string} */ v) => keuze('checkbox', 'gebieden', v, t('vak_' + v), { checked: g.vakgebieden.includes(v) })));
    const rang = /** @type {HTMLSelectElement} */ (select({ name: 'rang' }, ['bijdrager', 'ervaren', 'nakijker', 'deskundige', 'moderator', 'beheerder'].map((r) => [r, t('rang_' + r)]), g.rang));
    const zet = () => { gebieden.hidden = ['bijdrager', 'ervaren'].includes(rang.value); };
    rang.addEventListener('change', zet);
    zet();
    return [veld('Rang', rang), gebieden];
  };
  const heeft = g.onderscheidingen.some((/** @type {any} */ x) => x.code === 'verdienste');
  const blok = g.geblokkeerd_tot;
  const duur = [['1', '1 dag'], ['7', '7 dagen'], ['30', '30 dagen'], ...(mag('gebruiker.onbeperkt-blokkeren') ? [['365', '1 jaar'], ['onbeperkt', 'Onbeperkt']] : [])];
  vervang(vlak,
    h('p', null, h('a', { href: naar('gebruikers') }, 'Alle gebruikers')),
    h('p', { class: 'lead' }, [t('rang_' + g.rang), ...g.vakgebieden.map((/** @type {string} */ v) => t('vak_' + v))].join(' · '), ' ', geblokkeerd(blok)),
    h('dl', { class: 'feiten' }, h('dt', null, 'Sinds'), h('dd', null, datum(g.gemaakt)), h('dt', null, 'Taal'), h('dd', null, g.taal.toUpperCase()), h('dt', null, 'Vakgebied volgens de gebruiker'), h('dd', null, g.achtergrond || '–'),
      h('dt', null, 'Aanvaard / nagekeken'), h('dd', null, `${g.aanvaard} / ${g.nagekeken}`)),
    h('div', { class: 'knoppen' },
      h('a', { class: 'knop', href: `${pad('profiel/')}?id=${id}` }, 'Openbaar profiel'),
      g.mag.benoemen && h('button', { class: 'knop', type: 'button', onclick: () => metReden('rang', 'Rang wijzigen', rangVelden(), (d) => /** @type {any} */ ({ rang: d.get('rang'), gebieden: d.getAll('gebieden'), reden: d.get('reden') }))() }, 'Rang wijzigen'),
      g.mag.onderscheiden && h('button', { class: 'knop', type: 'button', onclick: metReden('onderscheiding', heeft ? 'Bijzondere verdienste intrekken' : 'Bijzondere verdienste geven', null, (d) => /** @type {any} */ ({ motivatie: d.get('reden'), intrekken: heeft })) }, heeft ? 'Verdienste intrekken' : 'Verdienste geven'),
      g.mag.blokkeren && h('button', { class: 'knop', type: 'button', onclick: metReden('waarschuw', 'Waarschuwen') }, 'Waarschuwen'),
      g.mag.blokkeren && (blok
        ? h('button', { class: 'knop', type: 'button', onclick: metReden('blokkeer', 'Blokkade opheffen', null, (d) => /** @type {any} */ ({ dagen: 0, reden: d.get('reden') })) }, 'Blokkade opheffen')
        : h('button', { class: 'knop gevaar', type: 'button', onclick: () => metReden('blokkeer', 'Blokkeren', veld('Duur', select({ name: 'dagen' }, /** @type {[string, string][]} */ (duur), '7')), (d) => /** @type {any} */ ({ dagen: d.get('dagen') === 'onbeperkt' ? 'onbeperkt' : Number(d.get('dagen')), reden: d.get('reden') }), true)() }, 'Blokkeren'))),
    h('h2', null, t('ond_titel')), g.onderscheidingen.length ? badges(g.onderscheidingen) : leeg(t('ond_geen')),
    h('h2', null, 'Logboek'), logLijst(g.log));
}

/* ---------- Logboek ---------- */

/** Wat er gebeurde, in woorden. Onbekende handelingen blijven leesbaar als code. */
const HANDELING = /** @type {Record<string, string>} */ ({
  account_gemaakt: 'maakte een account', account_gewist: 'wiste het account', herstelcode_gebruikt: 'gebruikte een herstelcode', herstelcodes_nieuw: 'maakte nieuwe herstelcodes', passkey_bij: 'voegde een passkey toe', passkey_weg: 'verwijderde een passkey',
  rang: 'wijzigde de rang', ingediend: 'diende een voorstel in', gewijzigd: 'wijzigde een voorstel', bijgewerkt: 'zette een voorstel op de nieuwste tekst', ingetrokken: 'trok een voorstel in', nagekeken: 'keek een voorstel na', advies: 'vroeg advies aan Claude',
  aanvaard: 'aanvaardde een voorstel', geweigerd: 'weigerde een voorstel', verborgen: 'verborg een voorstel', getoond: 'toonde een voorstel weer', teruggedraaid: 'draaide een tekst terug', gepubliceerd: 'publiceerde een versie', ingelezen: 'las de geschiedenis in uit Git',
  onderscheiding: 'kende een onderscheiding toe', onderscheiding_ingetrokken: 'trok een onderscheiding in', aanvraag: 'vroeg een rang aan', aanvraag_ingetrokken: 'trok een aanvraag in', aanvraag_beslist: 'besliste over een aanvraag',
  gemeld: 'meldde misbruik', melding_behandeld: 'handelde een melding af', geblokkeerd: 'blokkeerde een gebruiker', gedeblokkeerd: 'hief een blokkade op', gewaarschuwd: 'waarschuwde een gebruiker', instelling: 'wijzigde een instelling', uitgevoerd: 'haalde een kopie van het logboek op', uitgenodigd: 'maakte een uitnodigingslink',
});
const VELD = /** @type {Record<string, string>} */ ({ reden: 'reden', gevolg: 'gevolg', motivatie: 'motivatie', van: 'van', naar: 'naar', rang: 'rang', gebied: 'vakgebied', code: 'onderscheiding', oordeel: 'oordeel', versie: 'versie', tot: 'tot', toegekend: 'toegekend' });
const waarde = (/** @type {string} */ k, /** @type {any} */ v) => (typeof v === 'boolean' ? (v ? 'ja' : 'nee')
  : (k === 'rang' || k === 'van' || k === 'naar') && toestand.rangen.includes(v) ? t('rang_' + v) : k === 'code' ? t('ond_' + v) : k === 'gebied' ? t('vak_' + v) : k === 'tot' && v ? (v > '9000' ? 'onbeperkt' : datum(v)) : String(v));

function logLijst(/** @type {any[]} */ regels) {
  if (!regels.length) return leeg('Geen regels.');
  return h('ol', { class: 'lijst' }, regels.map((r) => {
    const g = r.gegevens;
    const doel = r.soort === 'voorstel' ? h('a', { href: `${pad('voorstel/')}?nr=${r.doel}` }, `voorstel ${r.doel}`) : r.soort === 'tekst' ? h('a', { href: `${pad('geschiedenis/')}?tekst=${r.doel}` }, r.doel)
      : r.soort === 'gebruiker' && r.doel !== r.wie?.id ? wieBeheer(r.over) : r.soort === 'instelling' ? NAMEN[r.doel]?.[0] ?? r.doel : null;
    const details = Object.entries(VELD).filter(([k]) => g[k] !== undefined && g[k] !== null && g[k] !== '').map(([k, n]) => `${n}: ${waarde(k, g[k])}`);
    return h('li', null, h('p', null, r.wie ? wieBeheer(r.wie) : r.soort === 'voorstel' ? 'Iemand zonder account' : 'Het systeem', ' ', HANDELING[r.handeling] ?? r.handeling, doel && [': ', doel]),
      details.length > 0 && h('p', { class: 'meta citaat' }, details.join(' · ')), h('p', { class: 'meta' }, `nr. ${r.id} · `, tijd(r.tijd)));
  }));
}

async function logboek(/** @type {HTMLElement} */ vlak) {
  const lijst = h('div'), meer = h('div', { class: 'knoppen' });
  const eerste = await api('logboek?' + new URLSearchParams({ handeling: param('handeling') }));
  const form = /** @type {HTMLFormElement} */ (h('form', { class: 'rij', onsubmit: (/** @type {Event} */ e) => { e.preventDefault(); bezig(knop, async () => { rijen = []; await haal(); }); } },
    veld('Handeling', select({ name: 'handeling' }, [['', 'Alles'], ...eerste.handelingen.map((/** @type {any} */ x) => [x.handeling, `${HANDELING[x.handeling] ?? x.handeling} (${x.n})`])], param('handeling'))),
    veld('Over', select({ name: 'soort' }, [['', 'Alles'], ['voorstel', 'Voorstel'], ['tekst', 'Tekst'], ['gebruiker', 'Gebruiker'], ['instelling', 'Instelling'], ['systeem', 'Systeem']], '')),
    veld('Voorstelnummer of tekst', h('input', { type: 'text', name: 'doel', autocomplete: 'off' })),
    veld('Van', h('input', { type: 'date', name: 'van' })), veld('Tot en met', h('input', { type: 'date', name: 'tot' }))));
  const knop = h('button', { class: 'knop', type: 'submit' }, 'Filteren');
  form.append(knop);
  /** @type {any[]} */ let rijen = [];
  const teken = (/** @type {any} */ r) => {
    rijen.push(...r.regels);
    vervang(lijst, logLijst(rijen));
    vervang(meer, r.meer && h('button', { class: 'knop', type: 'button', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, haal) }, 'Oudere regels'));
  };
  const haal = async () => {
    const q = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (v) q.set(k, String(v).trim());
    if (rijen.length) q.set('voor', rijen.at(-1).id);
    teken(await api('logboek?' + q));
  };
  teken(eerste);
  const stand = h('p', { role: 'status' });
  vervang(vlak, h('p', null, 'Elke handeling staat hier en kan niet gewijzigd of gewist worden. Er is geen bewaartermijn.'),
    mag('logboek.uitvoeren') && h('div', { class: 'knoppen' }, h('button', { class: 'knop', type: 'button', onclick: (/** @type {any} */ e) => bezig(e.currentTarget, () => kopie(stand)) }, 'Volledige kopie opslaan en controleren')), stand,
    form, lijst, meer);
}

/** Alles ophalen, de ketens in de browser narekenen en als bestand bewaren. */
async function kopie(/** @type {HTMLElement} */ stand) {
  const { controleerLogboek, controleerVersies } = await import('./keten.js');
  // Eerst de nieuwe bevestiging met de passkey vragen (stroom() doet dat niet zelf).
  if (!toestand.ik.vers) { const { bevestigMetPasskey } = await import('./passkey.js'); if (!(await bevestigMetPasskey())) return; }
  /** @type {string[]} */ const regels = [];
  /** @type {Record<string, any[]>} */ const tabellen = { logboek: [], versies: [] };
  let klaar = false;
  await stroom('uitvoer', {}, (r) => {
    regels.push(JSON.stringify(r));
    if (r.tabel === 'einde') klaar = true;
    const { tabel, ...rij } = r;
    tabellen[tabel]?.push(rij);
    if (regels.length % 200 === 0) stand.textContent = `${regels.length} regels…`;
  });
  if (!klaar) { stand.textContent = ''; return meld('De kopie is niet volledig. Probeer het opnieuw.', 'gevaar'); }
  const fouten = [...await controleerLogboek(tabellen.logboek), ...await controleerVersies(tabellen.versies)];
  const a = /** @type {HTMLAnchorElement} */ (h('a', { download: `planb72-logboek-${new Date().toISOString().slice(0, 10)}.jsonl` }));
  a.href = URL.createObjectURL(new Blob([regels.join('\n') + '\n'], { type: 'application/x-ndjson' }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  stand.textContent = '';
  if (fouten.length) meld([h('p', null, 'Kopie opgeslagen, maar de keten klopt niet:'), h('ul', null, fouten.slice(0, 10).map((x) => h('li', null, typeof x === 'string' ? x : JSON.stringify(x))))], 'gevaar');
  else meld(`Kopie opgeslagen: ${regels.length - 1} regels. De keten van logboek en versies klopt.`, 'ok');
}

/* ---------- Instellingen ---------- */

const NAMEN = /** @type {Record<string, [string, string]>} */ ({
  nodig_kritiek: ['Goedkeuringen voor kritieke teksten en kaartpunten', 'Eerste hulp, noodscenario’s, nucleair, water, gezondheid (docs/nazicht.md).'],
  nodig_gewoon: ['Goedkeuringen voor andere teksten', ''],
  deskundige_vereist: ['Deskundige verplicht', 'Zet dit pas uit als er geen deskundigen zijn, en vermeld waarom.'],
  ervaren_aantal: ['Ervaren bijdrager: aanvaarde voorstellen', ''],
  ervaren_dagen: ['Ervaren bijdrager: dagen lid', ''],
  open_per_bijdrager: ['Open voorstellen per bijdrager', ''],
  open_per_ervaren: ['Open voorstellen per ervaren bijdrager', ''],
  registratie_open: ['Nieuwe accounts toelaten', 'Uitnodigingen werken altijd.'],
  naamloos_aan: ['Voorstellen zonder account toelaten', ''],
  naamloos_per_persoon: ['Voorstellen zonder account, per persoon per dag', ''],
  naamloos_per_dag: ['Voorstellen zonder account, samen per dag', ''],
  claude_per_dag: ['Adviezen van Claude per dag', '0 = uit.'],
});

async function instellingen(/** @type {HTMLElement} */ vlak) {
  const s = await api('instellingen');
  const knop = h('button', { class: 'knop hoofd', type: 'submit' }, 'Wijzigen…');
  const form = /** @type {HTMLFormElement} */ (h('form', { class: 'formulier', onsubmit: async (/** @type {Event} */ e) => {
    e.preventDefault();
    const waarden = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, Number(v)]));
    if (await venster({ titel: 'Instellingen wijzigen', knop: 'Wijzigen', inhoud: redenVeld('Reden (komt in het logboek)'), actie: (d) => api('instellingen', { waarden, reden: d.get('reden') }) })) herlaad();
  } },
    s.instellingen.map((/** @type {any} */ x) => veld(NAMEN[x.sleutel]?.[0] ?? x.sleutel, x.min === 0 && x.max === 1 ? select({ name: x.sleutel, disabled: !s.wijzigen }, [['1', 'Ja'], ['0', 'Nee']], String(x.waarde))
      : h('input', { type: 'number', name: x.sleutel, value: x.waarde, min: x.min, max: x.max, required: true, inputmode: 'numeric', disabled: !s.wijzigen }),
      { hulp: [NAMEN[x.sleutel]?.[1], x.max === 1 ? `Standaard ${x.standaard ? 'ja' : 'nee'}.` : `Standaard ${x.standaard}, van ${x.min} tot ${x.max}.`].filter(Boolean).join(' ') })),
    s.wijzigen && h('div', { class: 'knoppen' }, knop)));
  vervang(vlak, !s.claude && h('div', { class: 'melding' }, h('p', null, 'Advies van Claude staat uit: het secret ANTHROPIC_API_KEY is niet ingesteld.')), form);
}

/* ---------- Cijfers ---------- */

async function cijfers(/** @type {HTMLElement} */ vlak, /** @type {any} */ o) {
  const c = o.cijfers;
  const besl = c.aanvaard + c.geweigerd;
  const rij = (/** @type {[string, any][]} */ l) => h('dl', { class: 'cijfers' }, l.map(([n, x]) => h('div', null, h('dt', null, n), h('dd', null, x))));
  vervang(vlak,
    h('h2', null, 'Voorstellen'), rij([['Open', c.open], ['Laatste 30 dagen', c.nieuw30], ['Aanvaard', c.aanvaard], ['Geweigerd', c.geweigerd], ['Aandeel aanvaard', besl ? `${Math.round((100 * c.aanvaard) / besl)} %` : '–'], ['Zonder account', c.naamloos]]),
    h('h2', null, 'Mensen'), rij([['Gebruikers', c.gebruikers], ['Actief, 30 dagen', c.actief], ...toestand.rangen.slice(1).map((/** @type {string} */ r) => /** @type {[string, any]} */ ([t('rang_' + r), o.rangen[r] ?? 0]))]),
    h('h2', null, 'Archief'), rij([['Oordelen', c.nazichten], ['Versies van teksten', c.versies], ['Regels in het logboek', c.logregels]]));
}

const SCHERMEN = /** @type {Record<string, (v: HTMLElement, o: any) => Promise<any>>} */ ({ wachtrij, aanvragen, meldingen, gebruikers, logboek, instellingen, cijfers });
