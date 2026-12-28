// Voorstellen, nazicht, aanvaarden en geschiedenis.
import { eis, nu, willekeurig, alle, een, stap, poort, voegIn, doe, begrens, rem, instellingen, namen, bericht } from './db.js';
import { maakVersie, sha256 } from './keten.js';
import { mag, niveau, ontleedId, telNazicht, vereisten } from './rechten.js';
import { werkBij } from './onderscheidingen.js';
import { eisVers, kort } from './account.js';
import { isPlek, legStandVast, leesPlekVoorstel, nieuweSleutel, plek, plekStand, plekTerug, titelVan, zetPlekOver } from './plekken.js';
import { leesPlek, schrijfPlek } from '../../public/bijdragen/plek.js';
import { controleer, kenmerken, leesVeld, naWijziging, netjes, ontleed, samenstel, toonTekeningen, verbergTekeningen, zetOver, GRENZEN } from '../../public/bijdragen/tekst.js';

/* ---------- Teksten en geschiedenis (openbaar) ---------- */

export async function teksten(env) {
  return alle(env, `SELECT t.id, t.titel, t.soort, t.taal, t.na_te_kijken,
    (SELECT COUNT(*) FROM voorstellen v WHERE v.tekst = t.id AND v.status = 'open' AND v.verborgen = 0) AS open
    FROM teksten t WHERE t.soort <> 'plekken' ORDER BY t.soort, t.titel`);
}

async function tekstRij(env, id) {
  eis(ontleedId(id), 400, 'tekst_onbekend');
  const t = await een(env, 'SELECT * FROM teksten WHERE id = ?', id);
  eis(t, 404, 'tekst_onbekend');
  return t;
}
export const versieRij = (env, id) => een(env, 'SELECT * FROM versies WHERE id = ?', id);

export async function tekst(env, url, id) {
  if (isPlek(id ?? '')) return plek(env, url, id, vereisten(id, undefined, await instellingen(env)));
  const t = await tekstRij(env, id);
  const v = await versieRij(env, t.versie);
  const w = verbergTekeningen(ontleed(v.inhoud).tekst);
  const inst = await instellingen(env);
  return {
    id, titel: t.titel, taal: t.taal, na_te_kijken: t.na_te_kijken,
    versie: { id: v.id, nr: v.nr, tijd: v.tijd, inhoud: v.inhoud },
    velden: { ...ontleed(v.inhoud), tekst: w.tekst }, tekeningen: w.tekeningen.map((x) => x.label),
    vereisten: vereisten(id, leesVeld(v.inhoud, 'module'), inst),
  };
}

const versieKort = (v, wie) => ({
  id: v.id, nr: v.nr, tijd: v.tijd, herkomst: v.herkomst, voorstel: v.voorstel, git: v.git, toelichting: v.toelichting, hash: v.hash,
  auteur: wie(v.auteur), aanvaard_door: wie(v.aanvaard_door), nakijkers: JSON.parse(v.nakijkers).map(wie), gepubliceerd: v.herkomst === 'git' || Boolean(v.gepubliceerd),
});

export async function geschiedenis(env, id) {
  const t = await tekstRij(env, id);
  const rijen = await alle(env, `SELECT v.id, v.nr, v.tijd, v.herkomst, v.voorstel, v.git, v.toelichting, v.hash, v.auteur, v.aanvaard_door, v.nakijkers, p.versie AS gepubliceerd
    FROM versies v LEFT JOIN publicaties p ON p.versie = v.id WHERE v.tekst = ? ORDER BY v.nr DESC`, id);
  const wie = await namen(env, rijen.flatMap((v) => [v.auteur, v.aanvaard_door, ...JSON.parse(v.nakijkers)]));
  return { id, titel: t.titel, taal: t.taal, huidig: t.versie, versies: rijen.map((v) => versieKort(v, wie)) };
}

export async function versie(env, id) {
  const v = await versieRij(env, id);
  eis(v, 404, 'niet_gevonden');
  const wie = await namen(env, [v.auteur, v.aanvaard_door, ...JSON.parse(v.nakijkers)]);
  return { ...versieKort(v, wie), tekst: v.tekst, inhoud: v.inhoud };
}

/* ---------- Voorstel opbouwen en controleren ---------- */

const BRONNEN = { lijst: null };
/** Domeinen uit het bronnenregister (gemaakt bij de build: src/pages/bijdragen/domeinen.json.ts). */
async function domeinen(env, url) {
  if (BRONNEN.lijst) return BRONNEN.lijst;
  try {
    const r = await env.ASSETS.fetch(new Request(`${url.origin}/bijdragen/domeinen.json`));
    if (r.ok) BRONNEN.lijst = new Set(await r.json());
  } catch { /* zonder lijst valt alleen de opmerking "niet in het register" weg */ }
  return BRONNEN.lijst ?? undefined;
}

const SOORTEN = ['inhoud', 'taal'];
const regel = (s) => String(s ?? '').replace(/\s*[\r\n]+\s*/g, ' ').trim();
const rijtje = (l, oud) => (oud && Array.isArray(l) ? l.slice(0, 50).map(regel).filter(Boolean) : oud);

/** Nieuwe bestandsinhoud uit de velden van het formulier, altijd bovenop de basisversie. */
function bouw(basis, velden) {
  const o = ontleed(basis.inhoud);
  const tekst_ = String(velden?.tekst ?? '');
  eis(tekst_.length <= GRENZEN.tekst, 400, 'controle', { fouten: [{ code: 'te_lang' }] });
  const t = toonTekeningen(netjes(tekst_), verbergTekeningen(o.tekst).tekeningen);
  eis(!t.onbekend.length, 400, 'controle', { fouten: [{ code: 'tekening_onbekend', wat: t.onbekend }] });
  return samenstel(basis.inhoud, { titel: regel(velden?.titel), kort: regel(velden?.kort), stappen: rijtje(velden?.stappen, o.stappen), niet: rijtje(velden?.niet, o.niet), tekst: t.tekst });
}

/**
 * Lees een ingestuurd voorstel. Is de tekst intussen gewijzigd, dan voegen we samen; lukt dat niet
 * zonder keuze, dan krijgt de indiener het conflict te zien en beslist die zelf.
 */
async function leesVoorstel(env, url, body, t) {
  const tekstVan = { bron: kort(body.bron, GRENZEN.bron), motivatie: kort(body.motivatie, GRENZEN.motivatie) };
  if (isPlek(t.id)) {
    const v = await leesPlekVoorstel(env, t.plek, body, tekstVan);
    return { ...v, basis: t.plek.laatste };
  }
  const basis = await versieRij(env, Number(body.basis));
  eis(basis && basis.tekst === t.id, 400, 'basis_onbekend');
  let nieuw = bouw(basis, body.velden), op = basis, samengevoegd = false;
  if (basis.id !== t.versie) {
    const huidig = await versieRij(env, t.versie);
    const r = zetOver(basis.inhoud, nieuw, huidig.inhoud);
    if (r.conflicten.length) {
      eis(false, 409, 'conflict', { conflicten: r.conflicten, huidig: { id: huidig.id, nr: huidig.nr, inhoud: huidig.inhoud }, nieuw: r.bestand });
    }
    nieuw = r.bestand; op = huidig; samengevoegd = true;
  }
  const soort = SOORTEN.includes(body.soort) ? body.soort : 'inhoud';
  const { bron, motivatie } = tekstVan;
  const r = controleer({ oud: op.inhoud, nieuw, taal: t.taal, soort, bron, domeinen: await domeinen(env, url) });
  return { basis: op, nieuw, soort, bron, motivatie, ...r, samengevoegd };
}

/** De rij van een tekst; bij een plek hoort daar de toestand op de kaart bij, want die staat er misschien nog niet in. */
async function vindTekst(env, url, id) {
  if (!isPlek(String(id ?? ''))) return tekstRij(env, id);
  const s = await plekStand(env, url, id);
  return { ...(s.rij ?? { id, taal: 'nl', versie: null }), plek: s };
}

/** Proef: de automatische controle zonder iets te bewaren. */
export async function proef(request, env, url, body) {
  await rem(request, env, 'proef');
  const t = await vindTekst(env, url, body.tekst);
  const v = await leesVoorstel(env, url, body, t);
  return { fouten: v.fouten, opmerkingen: v.opmerkingen, nieuw: v.nieuw, oud: v.oud ?? v.basis.inhoud, ...(t.plek ? { basis: t.plek.hash } : {}), samengevoegd: v.samengevoegd };
}

const metSleutel = (inhoud, id) => schrijfPlek({ ...leesPlek(inhoud), id });

async function voorstelVersie(voorstel, nr, v, door) {
  return {
    voorstel, nr, basis: v.basis.id, basis_hash: v.basis.inhoud_hash, nieuw: v.nieuw, nieuw_hash: await sha256(v.nieuw),
    soort: v.soort, motivatie: v.motivatie, bron: v.bron, controle: JSON.stringify(v.opmerkingen), door, tijd: nu(),
  };
}

export async function dienIn(request, env, url, body, ik) {
  await rem(request, env, 'voorstel');
  eis(mag(ik, 'voorstel.indienen'), 403, 'geen_recht');
  const inst = await instellingen(env);
  if (!ik) {
    eis(inst.naamloos_aan, 403, 'account_nodig');
    // Veld dat mensen niet zien: robots vullen het in.
    eis(!body.website, 400, 'geen_recht');
  }
  const volg = ik ? null : willekeurig(24);
  const nieuwId = isPlek(String(body.tekst ?? '')) && String(body.tekst).endsWith('/nieuw') ? nieuweSleutel(...String(body.tekst).split('/').slice(1, 3)) : null;
  let geteld = false;
  const nr = await doe(env, async () => {
    const t = await vindTekst(env, url, body.tekst);
    const v = await leesVoorstel(env, url, body, t);
    eis(v.motivatie.length >= 5, 400, 'motivatie_nodig');
    eis(!v.fouten.length, 400, 'controle', { fouten: v.fouten });
    if (ik) {
      const open = await een(env, "SELECT COUNT(*) AS n FROM voorstellen WHERE auteur = ? AND status = 'open'", ik.id);
      eis(open.n < (niveau(ik.rang) >= niveau('ervaren') ? inst.open_per_ervaren : inst.open_per_bijdrager), 429, 'te_veel_open');
    } else if (!geteld) {
      await begrens(request, env, 'naamloos', inst.naamloos_per_persoon);
      await begrens(request, env, 'naamloos', inst.naamloos_per_dag, 'allen');
      geteld = true;
    }
    const nieuwNr = ((await een(env, 'SELECT MAX(nr) AS n FROM voorstellen')).n ?? 0) + 1;
    let vooraf = [];
    if (t.plek) {
      const vast = await legStandVast(env, t.plek, nieuwId);
      vooraf = vast.stappen; v.basis = vast.basis; t.id = vast.tekst;
      if (nieuwId) v.nieuw = metSleutel(v.nieuw, nieuwId);
    }
    return {
      stappen: [
        ...vooraf,
        voegIn(env, 'voorstellen', { nr: nieuwNr, tekst: t.id, auteur: ik?.id ?? null, volgsleutel: volg && (await sha256(volg)), gemaakt: nu(), gewijzigd: nu() }),
        voegIn(env, 'voorstel_versies', await voorstelVersie(nieuwNr, 1, v, ik?.id ?? null)),
      ],
      log: [{ wie: ik?.id, handeling: 'ingediend', soort: 'voorstel', doel: nieuwNr, gegevens: { tekst: t.id, basis: v.basis.id } }],
      uit: nieuwNr,
    };
  });
  return { ok: true, nr, volg };
}

/* ---------- Voorstel lezen ---------- */

const isIndiener = async (v, ik, volg) => (v.auteur ? v.auteur === ik?.id : Boolean(volg && v.volgsleutel && (await sha256(volg)) === v.volgsleutel));

async function laad(env, nr, ik, volg) {
  const v = await een(env, 'SELECT * FROM voorstellen WHERE nr = ?', nr);
  eis(v, 404, 'niet_gevonden');
  const eigen = await isIndiener(v, ik, volg);
  // Aanvaarde voorstellen horen bij de openbare geschiedenis; de rest zien alleen aangemelde mensen en de indiener.
  eis(eigen || mag(ik, 'voorstel.lezen') || (v.status === 'aanvaard' && !v.verborgen), ik ? 404 : 401, ik ? 'niet_gevonden' : 'aanmelden');
  eis(eigen || !v.verborgen || mag(ik, 'voorstel.verbergen'), 404, 'niet_gevonden');
  return { v, eigen };
}

/** Oordelen en reacties van een of meer voorstellen, in één query (Workers Free laat er 50 per aanvraag toe). */
const nazichtRijen = async (env, nrs) => (await alle(env, `SELECT n.*, g.naam, g.rang AS rang_nu, g.geblokkeerd_tot, g.verwijderd,
    (SELECT json_group_array(gebied) FROM vakgebieden WHERE gebruiker = n.gebruiker) AS vakgebieden
  FROM nazichten n LEFT JOIN gebruikers g ON g.id = n.gebruiker WHERE n.voorstel IN (SELECT value FROM json_each(?)) ORDER BY n.id`, JSON.stringify(nrs)))
  .map((n) => ({ ...n, vakgebieden: JSON.parse(n.vakgebieden || '[]') }));

/** Stand van het nazicht van de huidige versie van een voorstel. */
function tel(v, basisInhoud, inst, rijen) {
  const eisen = vereisten(v.tekst, leesVeld(basisInhoud, 'module'), inst);
  return { rijen, eisen, telling: telNazicht(rijen, { versie: v.versie, auteur: v.auteur, ...eisen }) };
}

const stand = async (env, v, basisInhoud, inst) => tel(v, basisInhoud, inst, await nazichtRijen(env, [v.nr]));

export async function voorstel(env, nr, ik, volg) {
  const { v, eigen } = await laad(env, nr, ik, volg);
  const [t, revisies, inst, adviezen] = await Promise.all([
    een(env, 'SELECT * FROM teksten WHERE id = ?', v.tekst),
    alle(env, 'SELECT * FROM voorstel_versies WHERE voorstel = ? ORDER BY nr', nr),
    instellingen(env),
    alle(env, 'SELECT id, voorstel_versie, model, resultaat, door, tijd FROM adviezen WHERE voorstel = ? ORDER BY id DESC LIMIT 5', nr),
  ]);
  const nuVersie = revisies.at(-1);
  const basis = await versieRij(env, nuVersie.basis);
  const { rijen, eisen, telling } = await stand(env, v, basis.inhoud, inst);
  const wie = await namen(env, [v.auteur, ...revisies.map((r) => r.door), ...rijen.map((n) => n.gebruiker), ...adviezen.map((a) => a.door)]);
  const open = v.status === 'open';
  const verouderd = open && basis.id !== t.versie;
  const anders = open && !eigen;
  const mod = mag(ik, 'voorstel.verbergen');
  return {
    nr: v.nr, tekst: v.tekst, titel: t.titel, taal: t.taal, status: v.status, versie: v.versie, verborgen: Boolean(v.verborgen), reden: v.reden,
    gemaakt: v.gemaakt, gewijzigd: v.gewijzigd, auteur: wie(v.auteur), naamloos: !v.auteur, eigen,
    oud: basis.inhoud, nieuw: nuVersie.nieuw, basis: { id: basis.id, nr: basis.nr, hash: basis.inhoud_hash }, soort: nuVersie.soort, motivatie: nuVersie.motivatie, bron: nuVersie.bron,
    controle: JSON.parse(nuVersie.controle),
    revisies: revisies.map((r) => ({ nr: r.nr, tijd: r.tijd, door: wie(r.door), motivatie: r.motivatie, nieuw: r.nieuw })),
    // Wie geen account heeft, ziet bij een aanvaard voorstel de tekst en het verloop, niet de reacties van mensen.
    nazichten: ik || eigen ? rijen.map((n) => ({ id: n.id, versie: n.voorstel_versie, oordeel: n.oordeel, tekst: n.tekst, rang: n.rang, tijd: n.tijd, wie: wie(n.gebruiker), telt: telling.goed.includes(n.gebruiker) || telling.wijzigen.includes(n.gebruiker) })) : [],
    adviezen: ik ? adviezen.map((a) => ({ ...a, resultaat: JSON.parse(a.resultaat), door: wie(a.door) })) : [],
    telling: { ...telling, goed: telling.goed.length, wijzigen: telling.wijzigen.length }, eisen, verouderd, na_te_kijken: t.na_te_kijken,
    mag: {
      wijzigen: open && eigen && (!ik || mag(ik, 'voorstel.indienen')), intrekken: open && eigen,
      bijwerken: verouderd && (eigen || mag(ik, 'voorstel.bijwerken')),
      nakijken: anders && mag(ik, 'nazicht.geven'), reageren: open && mag(ik, 'voorstel.reageren'),
      aanvaarden: open && !verouderd && telling.klaar && mag(ik, 'voorstel.aanvaarden'), beheerder: mag(ik, 'voorstel.aanvaarden'),
      weigeren: anders && mag(ik, 'voorstel.weigeren'), verbergen: mod,
      claude: open && !isPlek(v.tekst) && Boolean(env.ANTHROPIC_API_KEY) && inst.claude_per_dag > 0 && mag(ik, 'claude.vragen'), melden: !eigen && mag(ik, 'melding.maken'),
    },
  };
}

/** Lijst van voorstellen, met wat er nog nodig is. */
export async function lijst(env, ik, filter) {
  eis(mag(ik, 'voorstel.lezen'), 401, 'aanmelden');
  const status = ['open', 'aanvaard', 'geweigerd', 'ingetrokken'].includes(filter.status) ? filter.status : 'open';
  const mod = mag(ik, 'voorstel.verbergen');
  const waar = ['v.status = ?'], args = [status];
  if (filter.auteur) { waar.push('v.auteur = ?'); args.push(filter.auteur); }
  if (filter.taal) { waar.push("t.taal = ? AND t.soort <> 'plekken'"); args.push(filter.taal); }
  if (filter.soort) waar.push(filter.soort === 'plekken' ? "t.soort = 'plekken'" : "t.soort <> 'plekken'");
  if (filter.tekst) { waar.push('v.tekst = ?'); args.push(filter.tekst); }
  if (!mod) { waar.push('(v.verborgen = 0 OR v.auteur = ?)'); args.push(ik.id); }
  const rijen = await alle(env, `SELECT v.nr, v.tekst, v.auteur, v.status, v.versie, v.verborgen, v.gemaakt, v.gewijzigd, t.titel, t.taal, t.versie AS huidig,
      p.basis, p.motivatie, p.controle, p.soort, b.inhoud AS basis_inhoud
    FROM voorstellen v JOIN teksten t ON t.id = v.tekst JOIN voorstel_versies p ON p.voorstel = v.nr AND p.nr = v.versie JOIN versies b ON b.id = p.basis
    WHERE ${waar.join(' AND ')} ORDER BY v.gewijzigd ${status === 'open' ? 'ASC' : 'DESC'} LIMIT 100`, ...args);
  const inst = await instellingen(env);
  const wie = await namen(env, rijen.map((r) => r.auteur));
  const oordelen = Map.groupBy(status === 'open' ? await nazichtRijen(env, rijen.map((r) => r.nr)) : [], (n) => n.voorstel);
  const uit = [];
  for (const r of rijen) {
    const s = status === 'open' ? tel(r, r.basis_inhoud, inst, oordelen.get(r.nr) ?? []) : null;
    uit.push({
      nr: r.nr, tekst: r.tekst, titel: r.titel, taal: r.taal, status: r.status, verborgen: Boolean(r.verborgen), gemaakt: r.gemaakt, gewijzigd: r.gewijzigd,
      auteur: wie(r.auteur), naamloos: !r.auteur, eigen: r.auteur === ik.id, motivatie: r.motivatie.slice(0, 200), soort: r.soort,
      aandacht: JSON.parse(r.controle).some((c) => c.ernst === 'hoog'), verouderd: status === 'open' && r.basis !== r.huidig,
      telling: s && { ...s.telling, goed: s.telling.goed.length, wijzigen: s.telling.wijzigen.length },
      zelf: s ? s.telling.goed.includes(ik.id) || s.telling.wijzigen.includes(ik.id) : false,
    });
  }
  return uit;
}

/* ---------- Handelingen op een voorstel ---------- */

const opVersie = (env, v) => poort(env, "EXISTS (SELECT 1 FROM voorstellen WHERE nr = ? AND status = 'open' AND versie = ?)", v.nr, v.versie);

async function nieuweRevisie(env, v, inhoud, door, handeling, vooraf = []) {
  const nr = v.versie + 1;
  return {
    stappen: [
      opVersie(env, v),
      ...vooraf,
      voegIn(env, 'voorstel_versies', await voorstelVersie(v.nr, nr, inhoud, door)),
      stap(env, 'UPDATE voorstellen SET versie = ?, gewijzigd = ? WHERE nr = ?', nr, nu(), v.nr),
    ],
    log: [{ wie: door, handeling, soort: 'voorstel', doel: v.nr, gegevens: { versie: nr, basis: inhoud.basis.id } }],
  };
}

export async function wijzig(request, env, url, nr, body, ik, volg) {
  await rem(request, env, 'voorstel');
  eis(!ik || mag(ik, 'voorstel.indienen'), 403, 'geen_recht');
  await doe(env, async () => {
    const { v, eigen } = await laad(env, nr, ik, volg);
    eis(eigen, 403, 'geen_recht');
    eis(v.status === 'open', 409, 'niet_open');
    eis(v.versie < 100, 429, 'te_vaak');
    const t = await vindTekst(env, url, v.tekst);
    const inhoud = await leesVoorstel(env, url, body, t);
    let vooraf = [];
    if (t.plek) ({ basis: inhoud.basis, stappen: vooraf } = await legStandVast(env, t.plek));
    eis(inhoud.motivatie.length >= 5, 400, 'motivatie_nodig');
    eis(!inhoud.fouten.length, 400, 'controle', { fouten: inhoud.fouten });
    return nieuweRevisie(env, v, inhoud, ik?.id ?? null, 'gewijzigd', vooraf);
  });
  return { ok: true };
}

/** Een voorstel op de nieuwste tekst zetten, alleen als dat zonder keuzes kan. Eerdere goedkeuringen vervallen. */
export async function werkVoorstelBij(env, url, nr, ik, volg) {
  await doe(env, async () => {
    const { v, eigen } = await laad(env, nr, ik, volg);
    eis(v.status === 'open', 409, 'niet_open');
    eis(eigen ? !ik || mag(ik, 'voorstel.indienen') : mag(ik, 'voorstel.bijwerken'), 403, 'geen_recht');
    const t = await tekstRij(env, v.tekst);
    const p = await een(env, 'SELECT * FROM voorstel_versies WHERE voorstel = ? AND nr = ?', nr, v.versie);
    eis(p.basis !== t.versie, 409, 'al_bij');
    const [oud, huidig] = await Promise.all([versieRij(env, p.basis), versieRij(env, t.versie)]);
    if (isPlek(t.id)) {
      const c = zetPlekOver({ ...(await plekStand(env, url, t.id)), inhoud: huidig.inhoud }, oud.inhoud, p.nieuw, p.bron);
      eis(!c.conflicten.length, 409, 'conflict', { conflicten: c.conflicten });
      eis(!c.fouten.length, 400, 'controle', { fouten: c.fouten });
      return nieuweRevisie(env, v, { basis: huidig, nieuw: c.nieuw, soort: p.soort, motivatie: p.motivatie, bron: p.bron, opmerkingen: c.opmerkingen }, ik?.id ?? null, 'bijgewerkt');
    }
    const r = zetOver(oud.inhoud, p.nieuw, huidig.inhoud);
    eis(!r.conflicten.length, 409, 'conflict', { conflicten: r.conflicten });
    const c = controleer({ oud: huidig.inhoud, nieuw: r.bestand, taal: t.taal, soort: p.soort, bron: p.bron, domeinen: await domeinen(env, url) });
    eis(!c.fouten.length, 400, 'controle', { fouten: c.fouten });
    return nieuweRevisie(env, v, { basis: huidig, nieuw: r.bestand, soort: p.soort, motivatie: p.motivatie, bron: p.bron, opmerkingen: c.opmerkingen }, ik?.id ?? null, 'bijgewerkt');
  });
  return { ok: true };
}

export async function trekIn(env, nr, ik, volg) {
  await doe(env, async () => {
    const { v, eigen } = await laad(env, nr, ik, volg);
    eis(eigen, 403, 'geen_recht');
    eis(v.status === 'open', 409, 'niet_open');
    return {
      stappen: [opVersie(env, v), stap(env, "UPDATE voorstellen SET status = 'ingetrokken', gewijzigd = ? WHERE nr = ?", nu(), nr)],
      log: [{ wie: ik?.id, handeling: 'ingetrokken', soort: 'voorstel', doel: nr }],
    };
  });
  return { ok: true };
}

export async function kijkNa(request, env, nr, body, ik) {
  await rem(request, env, 'nazicht');
  const oordeel = ['goed', 'wijzigen', 'reactie'].includes(body.oordeel) ? body.oordeel : null;
  eis(oordeel, 400, 'ongeldig');
  const tekst_ = kort(body.tekst, 4000);
  eis(mag(ik, oordeel === 'reactie' ? 'voorstel.reageren' : 'nazicht.geven'), 403, 'geen_recht');
  eis(oordeel === 'goed' || tekst_, 400, 'uitleg_nodig');
  if (oordeel === 'reactie') await begrens(request, env, 'reactie', 60, ik.id);
  await doe(env, async () => {
    const { v, eigen } = await laad(env, nr, ik);
    eis(v.status === 'open', 409, 'niet_open');
    eis(oordeel === 'reactie' || !eigen, 403, 'eigen_voorstel');
    // Een oordeel geldt voor wat je gelezen hebt; is het voorstel intussen gewijzigd, dan eerst herladen.
    eis(v.versie === Number(body.versie), 409, 'gewijzigd_intussen');
    const stappen = [opVersie(env, v), voegIn(env, 'nazichten', { voorstel: nr, voorstel_versie: v.versie, gebruiker: ik.id, oordeel, tekst: tekst_, rang: ik.rang, tijd: nu() }), stap(env, 'UPDATE voorstellen SET gewijzigd = ? WHERE nr = ?', nu(), nr)];
    if (v.auteur && v.auteur !== ik.id) stappen.push(bericht(env, v.auteur, 'nazicht', { nr, oordeel }));
    return { stappen, log: [{ wie: ik.id, handeling: 'nagekeken', soort: 'voorstel', doel: nr, gegevens: { oordeel, versie: v.versie } }] };
  });
  return { ok: true };
}

export async function weiger(env, nr, body, ik) {
  eis(mag(ik, 'voorstel.weigeren'), 403, 'geen_recht');
  const reden = kort(body.reden, 2000);
  eis(reden.length >= 5, 400, 'uitleg_nodig');
  const betrokken = await doe(env, async () => {
    const { v, eigen } = await laad(env, nr, ik);
    eis(!eigen, 403, 'eigen_voorstel');
    eis(v.status === 'open', 409, 'niet_open');
    const stappen = [opVersie(env, v), stap(env, "UPDATE voorstellen SET status = 'geweigerd', reden = ?, gewijzigd = ? WHERE nr = ?", reden, nu(), nr)];
    if (v.auteur) stappen.push(bericht(env, v.auteur, 'geweigerd', { nr }));
    return { stappen, log: [{ wie: ik.id, handeling: 'geweigerd', soort: 'voorstel', doel: nr, gegevens: { reden } }], uit: (await alle(env, "SELECT DISTINCT gebruiker FROM nazichten WHERE voorstel = ? AND oordeel <> 'reactie'", nr)).map((n) => n.gebruiker) };
  });
  await werkBij(env, betrokken);
  return { ok: true };
}

export async function verberg(env, nr, body, ik) {
  eis(mag(ik, 'voorstel.verbergen'), 403, 'geen_recht');
  const reden = kort(body.reden, 500);
  eis(reden.length >= 5, 400, 'uitleg_nodig');
  await doe(env, async () => {
    const { v } = await laad(env, nr, ik);
    const naar = v.verborgen ? 0 : 1;
    return { stappen: [stap(env, 'UPDATE voorstellen SET verborgen = ? WHERE nr = ?', naar, nr)], log: [{ wie: ik.id, handeling: naar ? 'verborgen' : 'getoond', soort: 'voorstel', doel: nr, gegevens: { reden } }] };
  });
  return { ok: true };
}

/* ---------- Aanvaarden en terugdraaien ---------- */

const vandaag = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(new Date());

/** De stappen om een nieuwe versie van een tekst vast te leggen en vertalingen te markeren. */
async function legVast(env, t, basis, inhoud, extra, { bijgewerkt }) {
  const nl = t.taal === 'nl' ? null : await een(env, 'SELECT v.inhoud FROM teksten t JOIN versies v ON v.id = t.versie WHERE t.id = ?', t.origineel);
  const plek_ = isPlek(t.id);
  const tekst_ = plek_ ? inhoud : naWijziging(inhoud, { datum: vandaag(), origineelDatum: bijgewerkt && nl ? leesVeld(nl.inhoud, 'datum') : undefined });
  const v = await maakVersie({ tekst: t.id, nr: basis.nr + 1, inhoud: tekst_, tijd: nu(), vorige_hash: basis.hash, ...extra });
  const stappen = [
    poort(env, 'EXISTS (SELECT 1 FROM teksten WHERE id = ? AND versie = ?)', t.id, basis.id),
    voegIn(env, 'versies', v),
    stap(env, 'UPDATE teksten SET versie = (SELECT id FROM versies WHERE hash = ?), titel = ? WHERE id = ?', v.hash, plek_ ? titelVan(leesPlek(tekst_)) : ontleed(tekst_).titel, t.id),
  ];
  if (plek_) return { stappen, versie: v };
  if (t.taal === 'nl') stappen.push(stap(env, "UPDATE teksten SET na_te_kijken = ? WHERE origineel = ? AND taal <> 'nl'", nu(), t.id));
  else if (bijgewerkt) stappen.push(stap(env, 'UPDATE teksten SET na_te_kijken = NULL WHERE id = ?', t.id));
  return { stappen, versie: v };
}

export async function aanvaard(env, nr, body, ik) {
  eis(mag(ik, 'voorstel.aanvaarden'), 403, 'geen_recht');
  const betrokken = await doe(env, async () => {
    const { v } = await laad(env, nr, ik);
    eis(v.status === 'open', 409, 'niet_open');
    eis(!v.verborgen, 409, 'verborgen');
    eis(v.versie === Number(body.versie), 409, 'gewijzigd_intussen');
    const p = await een(env, 'SELECT * FROM voorstel_versies WHERE voorstel = ? AND nr = ?', nr, v.versie);
    const t = await tekstRij(env, v.tekst);
    eis(p.basis === t.versie, 409, 'verouderd');
    const basis = await versieRij(env, p.basis);
    const { telling } = await stand(env, v, basis.inhoud, await instellingen(env));
    eis(telling.klaar, 409, 'nazicht_nodig');
    const ken = { ...(isPlek(t.id) ? { bron: false } : kenmerken(basis.inhoud, p.nieuw)), noodnummer: Boolean(body.noodnummer) };
    const { stappen, versie: nieuw } = await legVast(env, t, basis, p.nieuw, {
      auteur: v.auteur, herkomst: p.soort === 'terugdraaien' ? 'terugdraaien' : 'voorstel', voorstel: nr, aanvaard_door: ik.id, nakijkers: JSON.stringify(telling.goed), toelichting: p.motivatie,
    }, { bijgewerkt: Boolean(body.bijgewerkt) });
    stappen.unshift(opVersie(env, v));
    stappen.push(stap(env, "UPDATE voorstellen SET status = 'aanvaard', kenmerken = ?, reden = ?, gewijzigd = ? WHERE nr = ?", JSON.stringify(ken), kort(body.reden, 2000), nu(), nr));
    if (v.auteur) stappen.push(bericht(env, v.auteur, 'aanvaard', { nr }));
    return {
      stappen,
      log: [{ wie: ik.id, handeling: 'aanvaard', soort: 'voorstel', doel: nr, gegevens: { tekst: t.id, versie: nieuw.nr, hash: nieuw.hash, nakijkers: telling.goed } }],
      uit: [v.auteur, ...(await alle(env, "SELECT DISTINCT gebruiker FROM nazichten WHERE voorstel = ? AND oordeel <> 'reactie'", nr)).map((n) => n.gebruiker)],
    };
  });
  await werkBij(env, betrokken);
  return { ok: true };
}

/** Terug naar een oude versie: voor een beheerder meteen een nieuwe versie, voor anderen een voorstel. */
export async function draaiTerug(request, env, url, body, ik) {
  eis(mag(ik, 'voorstel.indienen') && ik, 403, 'geen_recht');
  await rem(request, env, 'voorstel');
  const motivatie = kort(body.motivatie, GRENZEN.motivatie);
  eis(motivatie.length >= 5, 400, 'motivatie_nodig');
  const direct = Boolean(body.direct);
  if (direct) { eis(mag(ik, 'tekst.terugdraaien'), 403, 'geen_recht'); eisVers(ik); }
  return doe(env, async () => {
    const doel = await versieRij(env, Number(body.versie));
    eis(doel, 404, 'niet_gevonden');
    const t = await tekstRij(env, doel.tekst);
    const basis = await versieRij(env, t.versie);
    // Alleen de tekst gaat terug; de huidige frontmatter (bronnen, status) blijft.
    const terug = isPlek(t.id) ? plekTerug(basis.inhoud, doel.inhoud) : null;
    const nieuw = terug ? terug.nieuw : samenstel(basis.inhoud, ontleed(doel.inhoud));
    eis(nieuw !== basis.inhoud, 400, 'controle', { fouten: [{ code: 'geen_wijziging' }] });
    if (direct) {
      const { stappen, versie: v } = await legVast(env, t, basis, nieuw, { auteur: ik.id, herkomst: 'terugdraaien', aanvaard_door: ik.id, toelichting: motivatie }, { bijgewerkt: false });
      return { stappen, log: [{ wie: ik.id, handeling: 'teruggedraaid', soort: 'tekst', doel: t.id, gegevens: { naar: doel.nr, versie: v.nr, reden: motivatie } }], uit: { ok: true } };
    }
    const inst = await instellingen(env);
    const open = await een(env, "SELECT COUNT(*) AS n FROM voorstellen WHERE auteur = ? AND status = 'open'", ik.id);
    eis(open.n < (niveau(ik.rang) >= niveau('ervaren') ? inst.open_per_ervaren : inst.open_per_bijdrager), 429, 'te_veel_open');
    const c = terug ?? controleer({ oud: basis.inhoud, nieuw, taal: t.taal, soort: 'terugdraaien', bron: '', domeinen: await domeinen(env, url) });
    // Een oude versie kan een tekening bevatten die nu weg is; die komt uit onze eigen geschiedenis en is dus veilig.
    const fouten = c.fouten.filter((f) => f.code !== 'html' && f.code !== 'dosering');
    eis(!fouten.length, 400, 'controle', { fouten });
    const nr = ((await een(env, 'SELECT MAX(nr) AS n FROM voorstellen')).n ?? 0) + 1;
    return {
      stappen: [
        voegIn(env, 'voorstellen', { nr, tekst: t.id, auteur: ik.id, gemaakt: nu(), gewijzigd: nu() }),
        voegIn(env, 'voorstel_versies', await voorstelVersie(nr, 1, { basis, nieuw, soort: 'terugdraaien', motivatie, bron: '', opmerkingen: [{ code: 'terug_naar', ernst: 'middel', nr: doel.nr }, ...c.fouten.filter((f) => f.code === 'dosering').map((f) => ({ ...f, ernst: 'hoog' })), ...c.opmerkingen] }, ik.id)),
      ],
      log: [{ wie: ik.id, handeling: 'ingediend', soort: 'voorstel', doel: nr, gegevens: { tekst: t.id, basis: basis.id, terug_naar: doel.nr } }],
      uit: { ok: true, nr },
    };
  });
}
