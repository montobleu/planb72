// Rangen en rechten van bijdragers. Dit is de enige plaats waar staat wie wat mag; de schermen
// krijgen de uitkomst van de Worker en beslissen zelf niets.
import { beoordeel } from '../../public/beheer/verschil.js';
import { isPlek, ontleedPlekId } from '../../public/bijdragen/plek.js';

/** Van laag naar hoog. "lezer" is iemand zonder account. */
export const RANGEN = ['lezer', 'bijdrager', 'ervaren', 'nakijker', 'deskundige', 'moderator', 'beheerder'];
export const niveau = (rang) => RANGEN.indexOf(rang);

/** Laagste rang die iets mag. */
export const RECHTEN = {
  'voorstel.indienen': 'lezer',
  'voorstel.lezen': 'bijdrager',
  'voorstel.reageren': 'bijdrager',
  'melding.maken': 'bijdrager',
  'aanvraag.indienen': 'bijdrager',
  'voorstel.bijwerken': 'ervaren',        // een voorstel van een ander op de nieuwste tekst zetten (zonder conflict)
  'nazicht.geven': 'nakijker',            // goedkeuren of wijzigingen vragen; dit telt
  'claude.vragen': 'nakijker',
  'voorstel.weigeren': 'moderator',
  'voorstel.verbergen': 'moderator',
  'melding.behandelen': 'moderator',
  'gebruiker.bekijken': 'moderator',
  'gebruiker.waarschuwen': 'moderator',
  'gebruiker.blokkeren': 'moderator',     // hooguit BLOKKADE_MODERATOR dagen, alleen lagere rangen
  'logboek.lezen': 'moderator',
  'voorstel.aanvaarden': 'beheerder',
  'tekst.terugdraaien': 'beheerder',      // rechtstreeks; anderen dienen een voorstel in
  'aanvraag.beslissen': 'beheerder',
  'gebruiker.benoemen': 'beheerder',
  'gebruiker.onbeperkt-blokkeren': 'beheerder',
  'onderscheiding.geven': 'beheerder',
  'instellingen.wijzigen': 'beheerder',
  'logboek.uitvoeren': 'beheerder',
};
export const BLOKKADE_MODERATOR = 30;

export const VAKGEBIEDEN = ['medisch', 'water', 'nucleair', 'noodplanning', 'vertaling-fr', 'vertaling-de', 'vertaling-en'];
/** Rangen die je kunt aanvragen, en rangen die een beheerder kan geven. */
export const AAN_TE_VRAGEN = ['nakijker', 'deskundige', 'moderator'];
export const TE_GEVEN = ['bijdrager', 'ervaren', 'nakijker', 'deskundige', 'moderator', 'beheerder'];

export const isGeblokkeerd = (g, nu = new Date().toISOString()) => Boolean(g?.geblokkeerd_tot && g.geblokkeerd_tot > nu);

/** Mag deze gebruiker (null: zonder account) dit? Wie geblokkeerd is, mag niets behalve lezen. */
export function mag(gebruiker, recht, nu) {
  const nodig = RECHTEN[recht];
  if (!nodig) throw new Error(`Onbekend recht: ${recht}`);
  if (gebruiker?.verwijderd) return false;
  if (isGeblokkeerd(gebruiker, nu)) return recht === 'voorstel.lezen';
  return niveau(gebruiker?.rang ?? 'lezer') >= niveau(nodig);
}

/** Alleen wie hoger staat, kan iemand waarschuwen of blokkeren. Zo raakt een moderator nooit aan een beheerder. */
export const staatBoven = (g, doel) => niveau(g.rang) > niveau(doel.rang);

/* ---------- Instellingen ---------- */

/** Standaardwaarde, minimum en maximum. Ja/nee is 1/0. */
export const INSTELLINGEN = {
  nodig_kritiek: [2, 1, 5],
  nodig_gewoon: [1, 1, 5],
  deskundige_vereist: [1, 0, 1],
  ervaren_aantal: [10, 1, 1000],
  ervaren_dagen: [30, 0, 3650],
  open_per_bijdrager: [10, 1, 200],
  open_per_ervaren: [40, 1, 500],
  registratie_open: [1, 0, 1],
  naamloos_aan: [1, 0, 1],
  naamloos_per_persoon: [3, 1, 50],
  naamloos_per_dag: [40, 1, 1000],
  claude_per_dag: [20, 0, 500],
};

export function leesInstellingen(rijen) {
  const uit = Object.fromEntries(Object.entries(INSTELLINGEN).map(([k, [std]]) => [k, std]));
  for (const { sleutel, waarde } of rijen) {
    const grens = INSTELLINGEN[sleutel];
    if (grens && Number.isInteger(waarde) && waarde >= grens[1] && waarde <= grens[2]) uit[sleutel] = waarde;
  }
  return uit;
}

/* ---------- Nazicht (docs/nazicht.md) ---------- */

/** Scenario's die onder een vakgebied vallen; gidsen volgen hun module. */
const SCENARIO_VAK = { nucleair: ['nucleair', 'noodplanning'], chemisch: ['nucleair', 'noodplanning'], drinkwater: ['medisch', 'water'], pandemie: ['medisch'] };
const MODULE_VAK = { nucleair: ['nucleair', 'noodplanning'], water: ['medisch', 'water'], gezondheid: ['medisch'] };

export const TEKST_ID = /^(scenarios|gidsen|eerstehulp)\/(?:(fr|de|en)\/)?([a-z0-9][a-z0-9-]{0,99})$/;
export function ontleedId(id) {
  // Een plek op de kaart hoort bij geen taal; ze staat als Nederlands en is haar eigen origineel.
  if (isPlek(id || '')) return ontleedPlekId(id) && { soort: 'plekken', taal: 'nl', naam: id.slice(8), origineel: id };
  const m = TEKST_ID.exec(id || '');
  return m ? { soort: m[1], taal: m[2] || 'nl', naam: m[3], origineel: `${m[1]}/${m[3]}` } : null;
}
export const padVan = (id) => `site/src/content/${id}.md`;

/**
 * Hoeveel goedkeuringen een tekst vraagt, en welke deskundigen. `groepen` is een lijst van
 * lijsten: uit elke lijst moet minstens één goedkeurder een bevestigd vakgebied hebben.
 */
export function vereisten(id, module, inst) {
  // Kaartgegevens: altijd twee goedkeuringen, geen vakgebied (docs/nazicht.md).
  if (isPlek(id)) return { nodig: inst.nodig_kritiek, kritiek: true, groepen: [] };
  const { soort, taal, naam } = ontleedId(id);
  const kritiek = beoordeel([padVan(id)]).kritiek;
  const vak = soort === 'eerstehulp' ? ['medisch'] : soort === 'scenarios' ? SCENARIO_VAK[naam] : MODULE_VAK[module];
  const groepen = [];
  if (inst.deskundige_vereist) {
    if (vak) groepen.push(vak);
    if (taal !== 'nl') groepen.push([`vertaling-${taal}`]);
  }
  return { nodig: kritiek ? inst.nodig_kritiek : inst.nodig_gewoon, kritiek, groepen };
}

/**
 * Goedkeuringen tellen. Per persoon telt het laatste oordeel over de huidige versie van het
 * voorstel; de indiener telt nooit mee, net als wie intussen geen nakijker meer is of geblokkeerd is.
 * @param {{ gebruiker: string, voorstel_versie: number, oordeel: string, rang: string, rang_nu: string, geblokkeerd_tot?: string, verwijderd?: string, vakgebieden: string[] }[]} nazichten op volgorde van tijd
 */
export function telNazicht(nazichten, { versie, auteur, nodig, groepen }, nu) {
  const laatste = new Map();
  for (const n of nazichten) {
    if (n.oordeel === 'reactie' || n.voorstel_versie !== versie || !n.gebruiker || n.gebruiker === auteur) continue;
    if (!mag({ rang: n.rang_nu, geblokkeerd_tot: n.geblokkeerd_tot, verwijderd: n.verwijderd }, 'nazicht.geven', nu)) continue;
    if (niveau(n.rang) < niveau(RECHTEN['nazicht.geven'])) continue;
    laatste.set(n.gebruiker, n);
  }
  const goed = [...laatste.values()].filter((n) => n.oordeel === 'goed');
  const wijzigen = [...laatste.values()].filter((n) => n.oordeel === 'wijzigen');
  const perGroep = groepen.map((gebieden) => ({ gebieden, voldaan: goed.some((n) => gebieden.some((g) => n.vakgebieden.includes(g))) }));
  return {
    goed: goed.map((n) => n.gebruiker),
    wijzigen: wijzigen.map((n) => n.gebruiker),
    nodig,
    groepen: perGroep,
    klaar: goed.length >= nodig && !wijzigen.length && perGroep.every((g) => g.voldaan),
  };
}
