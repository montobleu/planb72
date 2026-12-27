// Gemeenschap en beheer: profielen, dank, aanvragen, meldingen, rangen, blokkades, instellingen, logboek.
import { eis, nu, over, alle, een, stap, poort, voegIn, doe, begrens, instellingen, namen, bericht } from './db.js';
import { AAN_TE_VRAGEN, BLOKKADE_MODERATOR, INSTELLINGEN, TE_GEVEN, VAKGEBIEDEN, isGeblokkeerd, mag, niveau, staatBoven } from './rechten.js';
import { VERDIENSTE, statistiek } from './onderscheidingen.js';
import { eisVers, kort } from './account.js';

const ONBEPERKT = '9999-12-31T00:00:00.000Z';
const eisUitleg = (s) => { const t = kort(s, 2000); eis(t.length >= 5, 400, 'uitleg_nodig'); return t; };
const eisMag = (ik, recht) => eis(mag(ik, recht), ik ? 403 : 401, ik ? 'geen_recht' : 'aanmelden');

async function gebruikerRij(env, id) {
  const g = await een(env, 'SELECT * FROM gebruikers WHERE id = ? AND verwijderd IS NULL', String(id ?? ''));
  eis(g, 404, 'niet_gevonden');
  return g;
}

/* ---------- Profiel en dank ---------- */

export async function profiel(env, id, ik) {
  const g = await gebruikerRij(env, id);
  // Het profiel van iemand die niet op de dankpagina wil, zien alleen aangemelde gebruikers.
  eis(ik || g.in_dank, 401, 'aanmelden');
  const [cijfers, badges, vak, werk] = await Promise.all([
    statistiek(env, id),
    alle(env, 'SELECT code, motivatie, tijd FROM onderscheidingen WHERE gebruiker = ? ORDER BY tijd', id),
    alle(env, 'SELECT gebied FROM vakgebieden WHERE gebruiker = ?', id),
    alle(env, `SELECT v.nr, v.tekst, v.gewijzigd, t.titel, t.taal FROM voorstellen v JOIN teksten t ON t.id = v.tekst
      WHERE v.auteur = ? AND v.status = 'aanvaard' AND v.verborgen = 0 ORDER BY v.gewijzigd DESC LIMIT 50`, id),
  ]);
  return { id, naam: g.naam, rang: g.rang, gemaakt: g.gemaakt.slice(0, 10), vakgebieden: vak.map((v) => v.gebied), aanvaard: cijfers.aanvaard, nagekeken: cijfers.nagekeken, onderscheidingen: badges, werk };
}

export async function dank(env) {
  const rijen = await alle(env, `SELECT g.id, g.naam, g.rang,
      (SELECT COUNT(*) FROM voorstellen v WHERE v.auteur = g.id AND v.status = 'aanvaard') AS aanvaard,
      (SELECT json_group_array(code) FROM onderscheidingen o WHERE o.gebruiker = g.id) AS codes
    FROM gebruikers g WHERE g.in_dank = 1 AND g.verwijderd IS NULL AND (g.geblokkeerd_tot IS NULL OR g.geblokkeerd_tot < ?)
      AND EXISTS (SELECT 1 FROM versies x WHERE x.auteur = g.id OR EXISTS (SELECT 1 FROM json_each(x.nakijkers) WHERE value = g.id))
    ORDER BY g.naam_sleutel LIMIT 1000`, nu());
  const naamloos = await een(env, "SELECT COUNT(*) AS n FROM voorstellen WHERE auteur IS NULL AND status = 'aanvaard'");
  return { mensen: rijen.map((r) => ({ ...r, codes: JSON.parse(r.codes) })), naamloos: naamloos.n };
}

/* ---------- Aanvragen en meldingen ---------- */

export async function vraagAan(request, env, body, ik) {
  eisMag(ik, 'aanvraag.indienen');
  eis(AAN_TE_VRAGEN.includes(body.rang), 400, 'ongeldig');
  const gebied = body.rang === 'deskundige' ? body.gebied : '';
  eis(body.rang !== 'deskundige' || VAKGEBIEDEN.includes(gebied), 400, 'vakgebied_nodig');
  const motivatie = kort(body.motivatie, 2000);
  eis(motivatie.length >= 20, 400, 'motivatie_nodig');
  eis(body.rang === 'deskundige' ? !ik.vakgebieden.includes(gebied) : niveau(ik.rang) < niveau(body.rang), 400, 'heb_je_al');
  await begrens(request, env, 'aanvraag', 5, ik.id);
  await doe(env, async () => {
    eis(!(await een(env, "SELECT 1 AS x FROM aanvragen WHERE gebruiker = ? AND rang = ? AND gebied = ? AND status = 'open'", ik.id, body.rang, gebied)), 409, 'loopt_al');
    return {
      stappen: [voegIn(env, 'aanvragen', { gebruiker: ik.id, rang: body.rang, gebied, motivatie, gemaakt: nu() })],
      log: [{ wie: ik.id, handeling: 'aanvraag', soort: 'gebruiker', doel: ik.id, gegevens: { rang: body.rang, gebied, motivatie } }],
    };
  });
  return { ok: true };
}

export const mijnAanvragen = (env, ik) => alle(env, 'SELECT id, rang, gebied, motivatie, status, beslissing, gemaakt, beslist FROM aanvragen WHERE gebruiker = ? ORDER BY id DESC LIMIT 20', ik.id);

export async function trekAanvraagIn(env, id, ik) {
  await doe(env, async () => {
    const a = await een(env, "SELECT * FROM aanvragen WHERE id = ? AND gebruiker = ? AND status = 'open'", id, ik.id);
    eis(a, 404, 'niet_gevonden');
    return { stappen: [stap(env, "UPDATE aanvragen SET status = 'ingetrokken', beslist = ? WHERE id = ?", nu(), id)], log: [{ wie: ik.id, handeling: 'aanvraag_ingetrokken', soort: 'gebruiker', doel: ik.id, gegevens: { aanvraag: id } }] };
  });
  return { ok: true };
}

export async function meld(request, env, body, ik) {
  eisMag(ik, 'melding.maken');
  const reden = eisUitleg(body.reden);
  await begrens(request, env, 'melding', 20, ik.id);
  await doe(env, async () => {
    const voorstel = body.voorstel ? Number(body.voorstel) : null;
    const gebruiker = voorstel ? null : String(body.gebruiker ?? '');
    if (voorstel) eis(await een(env, 'SELECT 1 AS x FROM voorstellen WHERE nr = ? AND verborgen = 0', voorstel), 404, 'niet_gevonden');
    else await gebruikerRij(env, gebruiker);
    return {
      stappen: [voegIn(env, 'meldingen', { door: ik.id, voorstel, gebruiker, reden, gemaakt: nu() })],
      log: [{ wie: ik.id, handeling: 'gemeld', soort: voorstel ? 'voorstel' : 'gebruiker', doel: voorstel ?? gebruiker, gegevens: { reden } }],
    };
  });
  return { ok: true };
}

/* ---------- Beheer: overzicht ---------- */

export async function overzicht(env, ik) {
  eisMag(ik, 'gebruiker.bekijken');
  const [aanvragen, meldingen, cijfers, vertalingen, wachtOpPublicatie] = await Promise.all([
    alle(env, "SELECT * FROM aanvragen WHERE status = 'open' ORDER BY id"),
    alle(env, "SELECT * FROM meldingen WHERE status = 'open' ORDER BY id"),
    een(env, `SELECT
      (SELECT COUNT(*) FROM gebruikers WHERE verwijderd IS NULL) AS gebruikers,
      (SELECT COUNT(DISTINCT wie) FROM logboek WHERE wie IS NOT NULL AND tijd > ?1) AS actief,
      (SELECT COUNT(*) FROM voorstellen WHERE status = 'open') AS open,
      (SELECT COUNT(*) FROM voorstellen WHERE status = 'aanvaard') AS aanvaard,
      (SELECT COUNT(*) FROM voorstellen WHERE status = 'geweigerd') AS geweigerd,
      (SELECT COUNT(*) FROM voorstellen WHERE auteur IS NULL) AS naamloos,
      (SELECT COUNT(*) FROM voorstellen WHERE gemaakt > ?1) AS nieuw30,
      (SELECT COUNT(*) FROM nazichten WHERE oordeel <> 'reactie') AS nazichten,
      (SELECT COUNT(*) FROM versies) AS versies,
      (SELECT COUNT(*) FROM logboek) AS logregels`, over(-30 * 86400)),
    alle(env, 'SELECT id, titel, taal, na_te_kijken FROM teksten WHERE na_te_kijken IS NOT NULL ORDER BY na_te_kijken LIMIT 200'),
    alle(env, `SELECT v.id, v.tekst, v.nr, v.tijd, v.voorstel, t.titel, t.taal FROM versies v JOIN teksten t ON t.id = v.tekst
      WHERE v.herkomst <> 'git' AND NOT EXISTS (SELECT 1 FROM publicaties p WHERE p.versie = v.id) ORDER BY v.id`),
  ]);
  const wie = await namen(env, [...aanvragen.map((a) => a.gebruiker), ...meldingen.flatMap((m) => [m.door, m.gebruiker])]);
  const verdeling = await alle(env, 'SELECT rang, COUNT(*) AS n FROM gebruikers WHERE verwijderd IS NULL GROUP BY rang');
  return {
    aanvragen: aanvragen.map((a) => ({ ...a, gebruiker: wie(a.gebruiker) })),
    meldingen: meldingen.map((m) => ({ ...m, door: wie(m.door), gebruiker: wie(m.gebruiker) })),
    vertalingen, wachtOpPublicatie, cijfers, rangen: Object.fromEntries(verdeling.map((r) => [r.rang, r.n])),
  };
}

export async function gebruikers(env, ik, zoek) {
  eisMag(ik, 'gebruiker.bekijken');
  // instr in plaats van LIKE: dan zijn % en _ gewone tekens.
  const z = kort(zoek, 60).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[ ._-]/g, '');
  return alle(env, `SELECT g.id, g.naam, g.rang, g.taal, g.achtergrond, g.gemaakt, g.geblokkeerd_tot,
      (SELECT COUNT(*) FROM voorstellen v WHERE v.auteur = g.id AND v.status = 'aanvaard') AS aanvaard,
      (SELECT COUNT(*) FROM voorstellen v WHERE v.auteur = g.id AND v.status = 'geweigerd') AS geweigerd
    FROM gebruikers g WHERE g.verwijderd IS NULL AND (? = '' OR instr(g.naam_sleutel, ?) > 0) ORDER BY g.gemaakt DESC LIMIT 100`, z, z);
}

export async function gebruiker(env, ik, id) {
  eisMag(ik, 'gebruiker.bekijken');
  const g = await gebruikerRij(env, id);
  const [p, regels] = await Promise.all([
    profiel(env, id, ik),
    alle(env, "SELECT id, tijd, wie, handeling, soort, doel, gegevens FROM logboek WHERE wie = ? OR (soort = 'gebruiker' AND doel = ?) ORDER BY id DESC LIMIT 50", id, id),
  ]);
  const zelf = id === ik.id;
  return {
    ...p, taal: g.taal, achtergrond: g.achtergrond, geblokkeerd_tot: isGeblokkeerd(g) ? g.geblokkeerd_tot : null, zelf, log: await metNamen(env, regels),
    mag: { blokkeren: !zelf && staatBoven(ik, g) && mag(ik, 'gebruiker.blokkeren'), benoemen: mag(ik, 'gebruiker.benoemen'), onderscheiden: !zelf && mag(ik, 'onderscheiding.geven') },
  };
}

/* ---------- Beheer: rangen en blokkades ---------- */

const ANDERE_BEHEERDER = "EXISTS (SELECT 1 FROM gebruikers WHERE rang = 'beheerder' AND verwijderd IS NULL AND id <> ? AND (geblokkeerd_tot IS NULL OR geblokkeerd_tot < ?))";

/** Stappen om een rang en vakgebieden te zetten. Er blijft altijd minstens één beheerder over. */
async function zetRang(env, g, rang, gebieden, door) {
  eis(TE_GEVEN.includes(rang), 400, 'ongeldig');
  const vak = niveau(rang) >= niveau('nakijker') ? [...new Set(gebieden)].filter((x) => VAKGEBIEDEN.includes(x)) : [];
  eis(rang !== 'deskundige' || vak.length, 400, 'vakgebied_nodig');
  const stappen = [];
  if (g.rang === 'beheerder' && rang !== 'beheerder') {
    eis((await een(env, `SELECT ${ANDERE_BEHEERDER} AS x`, g.id, nu())).x, 409, 'laatste_beheerder');
    stappen.push(poort(env, ANDERE_BEHEERDER, g.id, nu()));
  }
  stappen.push(
    stap(env, 'UPDATE gebruikers SET rang = ? WHERE id = ?', rang, g.id),
    stap(env, 'DELETE FROM vakgebieden WHERE gebruiker = ? AND gebied NOT IN (SELECT value FROM json_each(?))', g.id, JSON.stringify(vak)),
    ...vak.map((gebied) => stap(env, 'INSERT INTO vakgebieden (gebruiker, gebied, door, tijd) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING', g.id, gebied, door, nu())),
  );
  return { stappen, vak };
}
const vakVan = async (env, id) => (await alle(env, 'SELECT gebied FROM vakgebieden WHERE gebruiker = ? ORDER BY gebied', id)).map((v) => v.gebied);

export async function benoem(env, id, body, ik) {
  eisMag(ik, 'gebruiker.benoemen');
  eisVers(ik);
  const reden = eisUitleg(body.reden);
  await doe(env, async () => {
    const g = await gebruikerRij(env, id);
    eis(id !== ik.id || niveau(body.rang) < niveau(ik.rang), 403, 'eigen_rang');
    const oud = await vakVan(env, id);
    const { stappen, vak } = await zetRang(env, g, body.rang, Array.isArray(body.gebieden) ? body.gebieden : [], ik.id);
    return {
      stappen: [...stappen, bericht(env, id, 'rang', { rang: body.rang, reden })],
      log: [{ wie: ik.id, handeling: 'rang', soort: 'gebruiker', doel: id, gegevens: { van: g.rang, naar: body.rang, vakgebieden_van: oud, vakgebieden: vak, reden } }],
    };
  });
  return { ok: true };
}

export async function beslisAanvraag(env, id, body, ik) {
  eisMag(ik, 'aanvraag.beslissen');
  eisVers(ik);
  const reden = eisUitleg(body.reden);
  const toekennen = body.toekennen === true;
  await doe(env, async () => {
    const a = await een(env, "SELECT * FROM aanvragen WHERE id = ? AND status = 'open'", id);
    eis(a, 409, 'al_beslist');
    eis(a.gebruiker !== ik.id, 403, 'eigen_rang');
    const g = await gebruikerRij(env, a.gebruiker);
    const stappen = [
      poort(env, "EXISTS (SELECT 1 FROM aanvragen WHERE id = ? AND status = 'open')", id),
      stap(env, 'UPDATE aanvragen SET status = ?, beslist_door = ?, beslissing = ?, beslist = ? WHERE id = ?', toekennen ? 'toegekend' : 'geweigerd', ik.id, reden, nu(), id),
      bericht(env, g.id, 'aanvraag', { rang: a.rang, gebied: a.gebied, toegekend: toekennen, reden }),
    ];
    const log = [{ wie: ik.id, handeling: 'aanvraag_beslist', soort: 'gebruiker', doel: g.id, gegevens: { aanvraag: id, rang: a.rang, gebied: a.gebied, toegekend: toekennen, reden } }];
    if (toekennen) {
      // Een aanvraag verlaagt nooit: een moderator die deskundige wordt, blijft moderator met een vakgebied erbij.
      const naar = niveau(a.rang) > niveau(g.rang) ? a.rang : g.rang;
      const oud = await vakVan(env, g.id);
      const z = await zetRang(env, g, naar, [...oud, a.gebied], ik.id);
      stappen.push(...z.stappen);
      log.push({ wie: ik.id, handeling: 'rang', soort: 'gebruiker', doel: g.id, gegevens: { van: g.rang, naar, vakgebieden_van: oud, vakgebieden: z.vak, reden: `aanvraag ${id}` } });
    }
    return { stappen, log };
  });
  return { ok: true };
}

export async function blokkeer(env, id, body, ik) {
  eisMag(ik, 'gebruiker.blokkeren');
  const reden = eisUitleg(body.reden);
  const dagen = Number(body.dagen);
  const opheffen = dagen === 0;
  const onbeperkt = body.dagen === 'onbeperkt';
  eis(opheffen || onbeperkt || (Number.isInteger(dagen) && dagen >= 1 && dagen <= 365), 400, 'ongeldig');
  if (onbeperkt || dagen > BLOKKADE_MODERATOR) eisMag(ik, 'gebruiker.onbeperkt-blokkeren');
  await doe(env, async () => {
    const g = await gebruikerRij(env, id);
    eis(id !== ik.id && staatBoven(ik, g), 403, 'geen_recht');
    const tot = opheffen ? null : onbeperkt ? ONBEPERKT : over(dagen * 86400);
    // Een moderator kort de blokkade van een beheerder niet in en heft die niet op.
    if (isGeblokkeerd(g) && g.geblokkeerd_tot > over(BLOKKADE_MODERATOR * 86400)) eisMag(ik, 'gebruiker.onbeperkt-blokkeren');
    return {
      stappen: [stap(env, 'UPDATE gebruikers SET geblokkeerd_tot = ? WHERE id = ?', tot, id), bericht(env, id, opheffen ? 'blokkade_op' : 'geblokkeerd', { tot, reden })],
      log: [{ wie: ik.id, handeling: opheffen ? 'gedeblokkeerd' : 'geblokkeerd', soort: 'gebruiker', doel: id, gegevens: { tot, reden } }],
    };
  });
  return { ok: true };
}

export async function waarschuw(env, id, body, ik) {
  eisMag(ik, 'gebruiker.waarschuwen');
  const reden = eisUitleg(body.reden);
  await doe(env, async () => {
    const g = await gebruikerRij(env, id);
    eis(id !== ik.id && staatBoven(ik, g), 403, 'geen_recht');
    return { stappen: [bericht(env, id, 'waarschuwing', { reden })], log: [{ wie: ik.id, handeling: 'gewaarschuwd', soort: 'gebruiker', doel: id, gegevens: { reden } }] };
  });
  return { ok: true };
}

export async function onderscheid(env, id, body, ik) {
  eisMag(ik, 'onderscheiding.geven');
  const motivatie = eisUitleg(body.motivatie);
  await doe(env, async () => {
    await gebruikerRij(env, id);
    eis(id !== ik.id, 403, 'geen_recht');
    const heeft = await een(env, 'SELECT 1 AS x FROM onderscheidingen WHERE gebruiker = ? AND code = ?', id, VERDIENSTE);
    if (body.intrekken) {
      eis(heeft, 404, 'niet_gevonden');
      return { stappen: [stap(env, 'DELETE FROM onderscheidingen WHERE gebruiker = ? AND code = ?', id, VERDIENSTE)], log: [{ wie: ik.id, handeling: 'onderscheiding_ingetrokken', soort: 'gebruiker', doel: id, gegevens: { code: VERDIENSTE, motivatie } }] };
    }
    eis(!heeft, 409, 'heb_je_al');
    return {
      stappen: [voegIn(env, 'onderscheidingen', { gebruiker: id, code: VERDIENSTE, motivatie, door: ik.id, tijd: nu() }), bericht(env, id, 'onderscheiding', { code: VERDIENSTE })],
      log: [{ wie: ik.id, handeling: 'onderscheiding', soort: 'gebruiker', doel: id, gegevens: { code: VERDIENSTE, motivatie } }],
    };
  });
  return { ok: true };
}

export async function behandelMelding(env, id, body, ik) {
  eisMag(ik, 'melding.behandelen');
  const gevolg = eisUitleg(body.gevolg);
  await doe(env, async () => {
    const m = await een(env, "SELECT * FROM meldingen WHERE id = ? AND status = 'open'", id);
    eis(m, 409, 'al_beslist');
    eis(m.gebruiker !== ik.id, 403, 'geen_recht');
    return {
      stappen: [stap(env, "UPDATE meldingen SET status = 'behandeld', behandeld_door = ?, gevolg = ?, behandeld = ? WHERE id = ?", ik.id, gevolg, nu(), id)],
      log: [{ wie: ik.id, handeling: 'melding_behandeld', soort: m.voorstel ? 'voorstel' : 'gebruiker', doel: m.voorstel ?? m.gebruiker, gegevens: { melding: id, gevolg } }],
    };
  });
  return { ok: true };
}

/* ---------- Beheer: instellingen en logboek ---------- */

export async function leesInst(env, ik) {
  eisMag(ik, 'gebruiker.bekijken');
  const waarden = await instellingen(env);
  return { instellingen: Object.entries(INSTELLINGEN).map(([sleutel, [standaard, min, max]]) => ({ sleutel, waarde: waarden[sleutel], standaard, min, max })), wijzigen: mag(ik, 'instellingen.wijzigen'), claude: Boolean(env.ANTHROPIC_API_KEY) };
}

export async function zetInst(env, body, ik) {
  eisMag(ik, 'instellingen.wijzigen');
  eisVers(ik);
  const reden = eisUitleg(body.reden);
  await doe(env, async () => {
    const oud = await instellingen(env);
    const anders = Object.entries(body.waarden ?? {}).filter(([k, v]) => {
      const g = Object.hasOwn(INSTELLINGEN, k) && INSTELLINGEN[k];
      eis(g && Number.isInteger(v) && v >= g[1] && v <= g[2], 400, 'ongeldig');
      return oud[k] !== v;
    });
    eis(anders.length, 400, 'geen_wijziging');
    return {
      stappen: anders.map(([k, v]) => stap(env, 'INSERT INTO instellingen (sleutel, waarde) VALUES (?, ?) ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde', k, v)),
      log: anders.map(([k, v]) => ({ wie: ik.id, handeling: 'instelling', soort: 'instelling', doel: k, gegevens: { van: oud[k], naar: v, reden } })),
    };
  });
  return { ok: true };
}

async function metNamen(env, regels) {
  const wie = await namen(env, regels.flatMap((r) => [r.wie, r.soort === 'gebruiker' ? r.doel : null]));
  return regels.map((r) => ({ ...r, gegevens: JSON.parse(r.gegevens), wie: wie(r.wie), over: r.soort === 'gebruiker' ? wie(r.doel) : null }));
}

export async function logboek(env, ik, q) {
  eisMag(ik, 'logboek.lezen');
  const waar = ['1 = 1'], args = [];
  const filter = (veld, sql) => { const v = q.get(veld); if (v) { waar.push(sql); args.push(v); } };
  filter('handeling', 'handeling = ?');
  filter('soort', 'soort = ?');
  filter('doel', 'doel = ?');
  filter('wie', 'wie = ?');
  filter('van', 'tijd >= ?');
  if (q.get('tot')) { waar.push('tijd < ?'); args.push(`${q.get('tot')}T99`); }
  if (q.get('voor')) { waar.push('id < ?'); args.push(Number(q.get('voor')) || 0); }
  const rijen = await alle(env, `SELECT * FROM logboek WHERE ${waar.join(' AND ')} ORDER BY id DESC LIMIT 51`, ...args);
  const handelingen = await alle(env, 'SELECT handeling, COUNT(*) AS n FROM logboek GROUP BY handeling ORDER BY handeling');
  return { regels: await metNamen(env, rijen.slice(0, 50)), meer: rijen.length > 50, handelingen };
}

/** Alleen de tabellen die nooit wijzigen, zonder namen: gebruikers staan er met hun willekeurige sleutel in. */
export const UITVOER = [['logboek', 2000], ['versies', 200], ['voorstel_versies', 200], ['nazichten', 1000], ['publicaties', 2000]];

/** Het hele logboek, alle versies en alle voorstellen als JSON Lines, voor een kopie buiten Cloudflare. */
export async function uitvoer(env, ik, ctx) {
  eisMag(ik, 'logboek.uitvoeren');
  eisVers(ik);
  await doe(env, async () => ({ stappen: [], log: [{ wie: ik.id, handeling: 'uitgevoerd', soort: 'systeem', doel: 'logboek' }] }));
  const { readable, writable } = new TransformStream();
  const w = writable.getWriter();
  const enc = new TextEncoder();
  ctx.waitUntil((async () => {
    try {
      for (const [tabel, stuk] of UITVOER) {
        for (let na = 0; ;) {
          const rijen = await alle(env, `SELECT rowid AS _r, * FROM ${tabel} WHERE rowid > ? ORDER BY rowid LIMIT ${stuk}`, na);
          if (!rijen.length) break;
          await w.write(enc.encode(rijen.map(({ _r, ...r }) => JSON.stringify({ tabel, ...r })).join('\n') + '\n'));
          na = rijen.at(-1)._r;
        }
      }
      await w.write(enc.encode(JSON.stringify({ tabel: 'einde', tijd: nu() }) + '\n'));
      await w.close();
    } catch (e) { await w.abort(e).catch(() => {}); }
  })());
  return readable;
}
