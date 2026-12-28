// Plekken op de kaart als voorstel: waar ze vandaan komen en hoe ze naast de teksten in dezelfde keten passen.
// De kaartgegevens zelf staan niet in de databank. Pas bij het eerste voorstel over een plek leggen we vast
// wat er op de kaart stond (versie 1), zodat elke latere wijziging daarmee te vergelijken is.
import { eis, een, alle, nu, stap, voegIn, namen } from './db.js';
import { maakVersie, sha256 } from './keten.js';
import { controleerPlek, leegPlek, leesPlek, ontleedPlekId, pasToe, plekId, schrijfPlek, titelVan, vanPunt, voegSamen } from '../../public/bijdragen/plek.js';

export { isPlek, titelVan } from '../../public/bijdragen/plek.js';

/* ---------- Kaartgegevens ---------- */

const LANDEN = { lijst: null };
async function landen(env, url) {
  if (!LANDEN.lijst) {
    const r = await env.ASSETS.fetch(new Request(`${url.origin}/bijdragen/landen.json`));
    eis(r.ok, 503, 'storing');
    LANDEN.lijst = await r.json();
  }
  return LANDEN.lijst;
}

/**
 * Eén punt uit een kaartlaag. De bestanden zijn tot 12 MB groot; alles ontleden kost te veel rekentijd,
 * dus we zoeken de id in de tekst en ontleden alleen dat ene punt.
 */
export function zoekPunt(tekst, id) {
  const i = tekst.indexOf(`"properties":{"id":${JSON.stringify(id)}`);
  if (i < 0) return null;
  const van = tekst.lastIndexOf('{"type":"Feature",', i), volgende = tekst.indexOf('},{"type":"Feature",', i);
  const einde = volgende < 0 ? tekst.lastIndexOf(']') : volgende + 1;
  try {
    const f = JSON.parse(tekst.slice(van, einde));
    return String(f.properties.id) === id ? f : null;
  } catch { return null; }
}

async function vanKaart(env, url, { land, laag, sleutel }) {
  const r = await env.ASSETS.fetch(new Request(`${url.origin}/data/${land}/${laag}.geojson`));
  // De lagen van de meeste landen staan niet in de repository maar in R2 (zie worker/index.js).
  const bron = r.ok ? r : await env.PAKKETTEN?.get(`lagen/${land}/${laag}.geojson`);
  if (!bron) return null;
  const f = zoekPunt(await bron.text(), sleutel);
  return f && vanPunt(land, laag, f);
}

/* ---------- Toestand van een plek ---------- */

const ALFABET = 'abcdefghijkmnpqrstuvwxyz23456789';
/** Een nieuwe plek krijgt meteen de id die ze later op de kaart heeft. */
export const nieuweSleutel = (land, laag) => `eigen:${land}-${laag}-${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => ALFABET[b % 32]).join('')}`;

/**
 * De geldende toestand van een plek. Zolang er niets aanvaard is, is dat wat nu op de kaart staat; daarna de
 * laatste aanvaarde versie. `stappen` leggen de kaartgegevens vast als dat nog niet gebeurd was.
 */
export async function plekStand(env, url, id) {
  const d = ontleedPlekId(id);
  eis(d, 400, 'tekst_onbekend');
  const land = (await landen(env, url))[d.land];
  eis(land, 400, 'tekst_onbekend');
  const rij = await een(env, 'SELECT * FROM teksten WHERE id = ?', id);
  const laatste = rij && (await een(env, 'SELECT * FROM versies WHERE id = ?', rij.versie));
  const leeg = d.sleutel === 'nieuw';
  const eigen = d.sleutel.startsWith('eigen:');
  let inhoud = laatste?.inhoud;
  if (!laatste || (laatste.herkomst === 'git' && !eigen)) {
    const p = leeg ? leegPlek(d.land, d.laag, 'nieuw') : await vanKaart(env, url, d);
    // Verdween het punt uit de kaartgegevens, dan geldt wat we het laatst vastlegden.
    if (p) inhoud = schrijfPlek(p);
  }
  eis(inhoud, 404, 'tekst_onbekend');
  return { id, rij, laatste, inhoud, hash: await sha256(inhoud), bbox: land.bbox, leeg, ...d };
}

/** Zorg dat de geldende toestand een rij in de databank heeft; geeft die versie en de stappen ervoor. */
export async function legStandVast(env, s, nieuweId) {
  if (s.laatste?.inhoud_hash === s.hash) return { tekst: s.id, basis: s.laatste, stappen: [] };
  const id = s.leeg ? plekId({ land: s.land, laag: s.laag, id: nieuweId }) : s.id;
  const inhoud = s.leeg ? schrijfPlek({ ...leesPlek(s.inhoud), id: nieuweId }) : s.inhoud;
  const v = await maakVersie({ tekst: id, nr: (s.laatste?.nr ?? 0) + 1, inhoud, herkomst: 'git', tijd: nu(), vorige_hash: s.laatste?.hash ?? '' });
  // Het nummer staat vooraf vast, want het voorstel in dezelfde batch verwijst ernaar. Was iemand anders
  // net eerder, dan mislukt de batch en begint `doe` opnieuw.
  const nr = ((await een(env, 'SELECT MAX(id) AS n FROM versies')).n ?? 0) + 1;
  const titel = titelVan(leesPlek(inhoud));
  return {
    tekst: id, basis: { id: nr, ...v },
    stappen: [
      voegIn(env, 'versies', { id: nr, ...v }),
      s.rij ? stap(env, 'UPDATE teksten SET versie = ?, titel = ? WHERE id = ?', nr, titel, id)
        : voegIn(env, 'teksten', { id, origineel: id, soort: 'plekken', taal: 'nl', titel, versie: nr }),
    ],
  };
}

/* ---------- Voorstel ---------- */

/** Het ingestuurde formulier bovenop de toestand waarvan de indiener vertrok, zo nodig samengevoegd met de huidige. */
export async function leesPlekVoorstel(env, s, body, { bron, motivatie }) {
  const hash = String(body.basis ?? '');
  const oud = hash === s.hash ? s.inhoud : (await een(env, 'SELECT inhoud FROM versies WHERE tekst = ? AND inhoud_hash = ?', s.id, hash))?.inhoud;
  eis(oud, 409, 'plek_gewijzigd');
  const huidig = leesPlek(s.inhoud);
  let nieuw = pasToe(leesPlek(oud), body.velden), samengevoegd = false;
  if (oud !== s.inhoud) {
    const r = voegSamen(leesPlek(oud), nieuw, huidig);
    eis(!r.conflicten.length, 409, 'conflict', { conflicten: r.conflicten, basis: s.hash, oud: s.inhoud, nieuw: schrijfPlek(r.plek) });
    nieuw = r.plek; samengevoegd = true;
  }
  return { nieuw: schrijfPlek(nieuw), oud: s.inhoud, soort: 'inhoud', bron, motivatie, samengevoegd, ...controleerPlek({ oud: huidig, nieuw, bron, bbox: s.bbox }) };
}

/** Een voorstel op de nieuwste toestand zetten; undefined als dat een keuze vraagt. */
export function zetPlekOver(s, basis, voorstel, bron) {
  const huidig = leesPlek(s.inhoud);
  const r = voegSamen(leesPlek(basis), leesPlek(voorstel), huidig);
  return { nieuw: schrijfPlek(r.plek), conflicten: r.conflicten, ...controleerPlek({ oud: huidig, nieuw: r.plek, bron, bbox: s.bbox }) };
}

/** Terug naar een oude versie. Vóór versie 1 van een toegevoegde plek stond er niets: dan verdwijnt ze van de kaart. */
export function plekTerug(huidig, doel) {
  const nu_ = leesPlek(huidig), d = leesPlek(doel);
  const nieuw = d.status === 'nieuw' ? { ...nu_, status: 'gesloten' } : d;
  return { nieuw: schrijfPlek(nieuw), ...controleerPlek({ oud: nu_, nieuw, bron: '', terug: true }) };
}

/* ---------- Lezen ---------- */

export async function plek(env, url, id, eisen) {
  const s = await plekStand(env, url, id);
  return {
    id, titel: s.leeg ? '' : titelVan(leesPlek(s.inhoud)), taal: 'nl', plek: leesPlek(s.inhoud), inhoud: s.inhoud, basis: s.hash, bbox: s.bbox,
    versie: s.rij ? { id: s.laatste.id, nr: s.laatste.nr } : null, vereisten: eisen,
    open: s.rij ? (await een(env, "SELECT COUNT(*) AS n FROM voorstellen WHERE tekst = ? AND status = 'open' AND verborgen = 0", id)).n : 0,
  };
}

/** Plekken waarover al een voorstel kwam, de laatst gewijzigde eerst. */
export async function plekken(env) {
  const rijen = await alle(env, `SELECT t.id, t.titel, v.nr, v.tijd, v.herkomst, v.auteur, p.versie AS gepubliceerd, json_extract(v.inhoud, '$.status') AS status,
      (SELECT COUNT(*) FROM voorstellen o WHERE o.tekst = t.id AND o.status = 'open' AND o.verborgen = 0) AS open
    FROM teksten t JOIN versies v ON v.id = t.versie LEFT JOIN publicaties p ON p.versie = v.id
    WHERE t.soort = 'plekken' AND (v.herkomst <> 'git' OR EXISTS (SELECT 1 FROM voorstellen o WHERE o.tekst = t.id AND o.status = 'open' AND o.verborgen = 0))
    ORDER BY v.tijd DESC LIMIT 200`);
  const wie = await namen(env, rijen.map((r) => r.auteur));
  // Titels van een nog niet aanvaarde nieuwe plek komen van een indiener en zijn nog niet nagekeken: alleen het aantal tonen.
  return rijen.filter((r) => r.herkomst !== 'git' || r.status !== 'nieuw').map(({ auteur, herkomst, gepubliceerd, ...r }) => ({ ...r, gewijzigd: herkomst !== 'git', wie: herkomst === 'git' ? null : wie(auteur), online: Boolean(gepubliceerd) }));
}
