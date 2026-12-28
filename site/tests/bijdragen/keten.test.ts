// De hele keten op de API: accounts, rechten, nazicht, aanvaarden, geschiedenis, beheer en beveiliging.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Bezoeker, ORIGIN, Sleutelhanger, maakOmgeving, maakVoorstel } from './hulp.ts';
import { controleerLogboek, controleerVersies } from '../../worker/bijdragen/keten.js';
import { bijdragen } from '../../worker/bijdragen/index.js';

const is = (r: any, status: number, code?: string) => { assert.equal(r.status, status, JSON.stringify(r.data)); if (code) assert.equal(r.data.fout, code); return r.data; };
const ketenKlopt = async (db: any) => {
  assert.deepEqual(await controleerLogboek(db.prepare('SELECT * FROM logboek ORDER BY id').all()), []);
  assert.deepEqual(await controleerVersies(db.prepare('SELECT * FROM versies ORDER BY tekst, nr').all()), []);
};
const dien = async (b: Bezoeker, id = 'gidsen/water', w = (v: any) => { v.kort = 'Beter gezegd'; }, extra = {}) => is(await b.vraag('voorstel', await maakVoorstel(b, id, w, extra)), 200).nr;

test('van voorstel tot nieuwe versie, met twee nakijkers waarvan één deskundige', async () => {
  const { db, mens } = await maakOmgeving();
  const an = await mens('Anjer'), n1 = await mens('Beuk', 'nakijker'), n2 = await mens('Ceder', 'deskundige', ['water']), chef = await mens('Den', 'beheerder');
  const nr = await dien(an, 'gidsen/water', (v) => { v.kort = 'Beter gezegd'; v.tekst = v.tekst.replace('koel', 'koel en donker'); });
  is(await an.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 403, 'geen_recht');
  is(await n1.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 200);
  is(await n1.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 200); // tweemaal telt als één
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 1 }), 409, 'nazicht_nodig');
  is(await n2.vraag(`voorstel/${nr}/aanvaard`, { versie: 1 }), 403, 'geen_recht');
  is(await n2.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 200);
  assert.equal((await chef.vraag(`voorstel/${nr}`)).data.mag.aanvaarden, true);
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 1 }), 200);
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 1 }), 409, 'niet_open');

  const g = is(await new Bezoeker(an.env).vraag('geschiedenis?id=gidsen/water'), 200);
  assert.equal(g.versies.length, 2);
  assert.equal(g.versies[0].auteur.naam, 'Anjer');
  assert.deepEqual(g.versies[0].nakijkers.map((x: any) => x.naam).sort(), ['Beuk', 'Ceder']);
  assert.equal(g.versies[0].gepubliceerd, false);
  const v = is(await an.vraag(`versie/${g.versies[0].id}`), 200);
  assert.match(v.inhoud, /kort: "Beter gezegd"/);
  assert.doesNotMatch(v.inhoud, /datum: "2026-12-01"/);
  // De vertaling moet nagekeken worden, de eerste onderscheiding is er.
  assert.ok(db.prepare("SELECT na_te_kijken FROM teksten WHERE id = 'gidsen/fr/water'").get().na_te_kijken);
  assert.deepEqual(is(await an.vraag(`profiel/${an.id}`), 200).onderscheidingen.map((o: any) => o.code), ['eerste']);
  await ketenKlopt(db);
});

test('goedkeuringen vervallen bij een wijziging, wijzigingen vragen houdt tegen, indiener telt nooit', async () => {
  const { mens } = await maakOmgeving();
  const an = await mens('Anjer', 'nakijker'), n1 = await mens('Beuk', 'nakijker'), n2 = await mens('Ceder', 'deskundige', ['medisch']), chef = await mens('Den', 'beheerder');
  const nr = await dien(an);
  is(await an.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 403, 'eigen_voorstel');
  for (const n of [n1, n2]) is(await n.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 200);
  assert.equal((await chef.vraag(`voorstel/${nr}`)).data.telling.klaar, true);
  is(await n1.vraag(`voorstel/${nr}/wijzig`, await maakVoorstel(n1, 'gidsen/water', (v) => { v.kort = 'Kaping'; })), 403, 'geen_recht');
  is(await an.vraag(`voorstel/${nr}/wijzig`, await maakVoorstel(an, 'gidsen/water', (v) => { v.kort = 'Nog beter'; })), 200);
  const d = (await chef.vraag(`voorstel/${nr}`)).data;
  assert.equal(d.telling.goed, 0);
  assert.equal(d.revisies.length, 2);
  is(await n1.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 409, 'gewijzigd_intussen');
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 1 }), 409, 'gewijzigd_intussen');
  is(await n1.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'wijzigen', versie: 2 }), 400, 'uitleg_nodig');
  is(await n1.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'wijzigen', versie: 2, tekst: 'Bron klopt niet.' }), 200);
  for (const n of [n2, chef]) is(await n.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 2 }), 200);
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 2 }), 409, 'nazicht_nodig');
  is(await n1.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 2 }), 200);
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 2 }), 200);
});

test('nazicht van wie intussen geblokkeerd is of rang verloor, telt niet meer', async () => {
  const { mens, db } = await maakOmgeving();
  const an = await mens('Anjer'), n1 = await mens('Beuk', 'nakijker'), n2 = await mens('Ceder', 'deskundige', ['water']), chef = await mens('Den', 'beheerder');
  const nr = await dien(an);
  for (const n of [n1, n2]) is(await n.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 200);
  is(await chef.vraag(`gebruiker/${n1.id}/blokkeer`, { dagen: 3, reden: 'Test van de regels' }), 200);
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 1 }), 409, 'nazicht_nodig');
  is(await n1.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'reactie', tekst: 'hallo', versie: 1 }), 403, 'geen_recht');
  is(await chef.vraag(`gebruiker/${n1.id}/blokkeer`, { dagen: 0, reden: 'Opgeheven' }), 200);
  is(await chef.vraag(`gebruiker/${n2.id}/rang`, { rang: 'nakijker', gebieden: [], reden: 'Vakgebied ingetrokken' }), 200);
  const t = (await chef.vraag(`voorstel/${nr}`)).data.telling;
  assert.equal(t.goed, 2);
  assert.equal(t.klaar, false); // twee goedkeuringen, maar geen deskundige meer
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM vakgebieden').get().n, 0);
});

test('verouderd voorstel: bijwerken zonder conflict, anders een duidelijk conflict', async () => {
  const { mens, db } = await maakOmgeving();
  const an = await mens('Anjer'), bo = await mens('Boom'), chef = await mens('Den', 'beheerder'), chef2 = await mens('Eik', 'beheerder', ['water']);
  const a = await dien(an, 'gidsen/water', (v) => { v.tekst = v.tekst.replace('koel', 'koel en donker'); });
  const b = await dien(bo, 'gidsen/water', (v) => { v.tekst = v.tekst.replace('Bewaar het koel.', 'Bewaar het in de kelder.'); });
  const c = await dien(bo, 'gidsen/water', (v) => { v.kort = 'Ander kort'; });
  for (const nr of [a, c]) for (const n of [chef, chef2]) is(await n.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 200);
  const oudeBasis = await maakVoorstel(an, 'gidsen/water', (v) => { v.titel = 'Water in huis'; });
  is(await chef.vraag(`voorstel/${a}/aanvaard`, { versie: 1 }), 200);
  is(await chef.vraag(`voorstel/${c}/aanvaard`, { versie: 1 }), 409, 'verouderd');
  is(await an.vraag(`voorstel/${c}/bijwerken`, {}), 403, 'geen_recht');
  is(await bo.vraag(`voorstel/${c}/bijwerken`, {}), 200);
  assert.equal((await chef.vraag(`voorstel/${c}`)).data.telling.goed, 0);
  const conflict = is(await bo.vraag(`voorstel/${b}/bijwerken`, {}), 409, 'conflict');
  assert.equal(conflict.conflicten[0].b, 'Bewaar het koel en donker.');
  // Indienen op een oude basis voegt vanzelf samen, of geeft het conflict met de eigen tekst terug.
  const nr = is(await an.vraag('voorstel', oudeBasis), 200).nr;
  assert.match((await an.vraag(`voorstel/${nr}`)).data.nieuw, /koel en donker/);
  oudeBasis.velden.tekst = oudeBasis.velden.tekst.replace('koel', 'fris');
  const r = is(await an.vraag('voorstel', oudeBasis), 409, 'conflict');
  assert.match(r.nieuw, /fris/);
  assert.equal(r.huidig.nr, 2);
  assert.match(r.huidig.inhoud, /koel en donker/);
  await ketenKlopt(db);
});

test('terugdraaien: voorstel voor een bijdrager, rechtstreeks voor een beheerder', async () => {
  const { mens, db } = await maakOmgeving();
  const an = await mens('Anjer'), chef = await mens('Den', 'beheerder', ['water']), n = await mens('Beuk', 'nakijker');
  const nr = await dien(an);
  for (const x of [chef, n]) is(await x.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 200);
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 1 }), 200);
  const eerste = (await an.vraag('geschiedenis?id=gidsen/water')).data.versies.at(-1).id;
  is(await an.vraag('terugdraaien', { versie: eerste, motivatie: 'Oude was beter', direct: true }), 403, 'geen_recht');
  const terug = is(await an.vraag('terugdraaien', { versie: eerste, motivatie: 'Oude was beter' }), 200);
  assert.ok(terug.nr);
  is(await chef.vraag('terugdraaien', { versie: eerste, motivatie: 'Oude was beter', direct: true }), 200);
  const g = (await an.vraag('geschiedenis?id=gidsen/water')).data.versies;
  assert.deepEqual(g.map((v: any) => v.herkomst), ['terugdraaien', 'voorstel', 'git']);
  assert.match((await an.vraag(`versie/${g[0].id}`)).data.inhoud, /Kort gezegd/);
  await ketenKlopt(db);
});

test('logboek en versies kunnen niet gewijzigd, gewist of overschreven worden', async () => {
  const { mens, db } = await maakOmgeving();
  const an = await mens('Anjer');
  await dien(an);
  for (const t of ['logboek', 'versies', 'voorstel_versies']) {
    assert.throws(() => db.exec(`DELETE FROM ${t}`), /onveranderlijk/);
    assert.throws(() => db.exec(`UPDATE ${t} SET tijd = 'x'`), /onveranderlijk/);
    assert.throws(() => db.exec(`INSERT OR REPLACE INTO ${t} SELECT * FROM ${t} LIMIT 1`), /keten_bezet/);
  }
  assert.throws(() => db.exec("INSERT INTO logboek VALUES (99, 'x', NULL, 'x', 'x', 'x', '{}', '', 'h')"), /keten_bezet/);
  assert.throws(() => db.exec('DELETE FROM gebruikers'), /onveranderlijk/);
  await ketenKlopt(db);
  // Knoeien buiten de triggers om valt op in de keten.
  db.exec('DROP TRIGGER logboek_vast_u; DROP TRIGGER versies_vast_u');
  db.exec("UPDATE logboek SET handeling = 'anders' WHERE id = 1; UPDATE versies SET inhoud = inhoud || 'x' WHERE id = 1");
  assert.ok((await controleerLogboek(db.prepare('SELECT * FROM logboek ORDER BY id').all() as any)).length);
  assert.ok((await controleerVersies(db.prepare('SELECT * FROM versies ORDER BY tekst, nr').all() as any)).length);
});

test('gelijktijdige handelingen: de keten blijft heel en een voorstel wordt maar één keer aanvaard', async () => {
  const { mens, db } = await maakOmgeving();
  const an = await mens('Anjer'), chef = await mens('Den', 'beheerder', ['water']), chef2 = await mens('Eik', 'beheerder');
  const nr = await dien(an);
  await Promise.all([chef, chef2].map((x) => x.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 })));
  const r = await Promise.all([chef, chef2, chef, chef2].map((x) => x.vraag(`voorstel/${nr}/aanvaard`, { versie: 1 })));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 409, 409, 409]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM versies WHERE tekst = 'gidsen/water'").get().n, 2);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM poort').get().n, 0);
  await ketenKlopt(db);
});

test('rangen: geen rangverhoging, aanvragen, moderator tegenover beheerder, laatste beheerder', async () => {
  const { mens, db } = await maakOmgeving();
  const an = await mens('Anjer'), mod = await mens('Beuk', 'moderator'), chef = await mens('Den', 'beheerder');
  for (const x of [an, mod]) for (const [pad, body] of [[`gebruiker/${x.id}/rang`, { rang: 'beheerder', gebieden: [], reden: 'Ik wil het' }], ['instellingen', { waarden: { nodig_kritiek: 1 }, reden: 'Makkelijker' }], [`gebruiker/${an.id}/onderscheiding`, { motivatie: 'Zomaar iets' }], ['uitvoer', {}]] as any)
    is(await x.vraag(pad, body), 403, 'geen_recht');
  for (const pad of ['beheer', 'gebruikers', 'logboek', 'instellingen', `gebruiker/${chef.id}`]) is(await an.vraag(pad), 403, 'geen_recht');
  is(await an.vraag('profiel', { taal: 'nl', achtergrond: 'x', rang: 'beheerder', in_dank: 1 }), 200);
  assert.equal((await an.vraag('status')).data.ik.rang, 'bijdrager');

  is(await an.vraag('aanvraag', { rang: 'beheerder', motivatie: 'x'.repeat(30) }), 400, 'ongeldig');
  is(await an.vraag('aanvraag', { rang: 'deskundige', gebied: 'magie', motivatie: 'x'.repeat(30) }), 400, 'vakgebied_nodig');
  is(await an.vraag('aanvraag', { rang: 'moderator', motivatie: 'Ik help graag bij het nakijken.' }), 200);
  is(await an.vraag('aanvraag', { rang: 'moderator', motivatie: 'Ik help graag bij het nakijken.' }), 409, 'loopt_al');
  const a = (await mod.vraag('beheer')).data.aanvragen[0];
  is(await mod.vraag(`aanvraag/${a.id}/beslis`, { toekennen: true, reden: 'Goed bezig' }), 403, 'geen_recht');
  is(await chef.vraag(`aanvraag/${a.id}/beslis`, { toekennen: true, reden: '' }), 400, 'uitleg_nodig');
  is(await chef.vraag(`aanvraag/${a.id}/beslis`, { toekennen: true, reden: 'Goed bezig' }), 200);
  assert.equal((await an.vraag('status')).data.ik.rang, 'moderator');

  is(await mod.vraag(`gebruiker/${chef.id}/blokkeer`, { dagen: 3, reden: 'Machtsgreep' }), 403, 'geen_recht');
  is(await mod.vraag(`gebruiker/${an.id}/blokkeer`, { dagen: 3, reden: 'Zelfde rang' }), 403, 'geen_recht');
  const cy = await mens('Cipres');
  is(await mod.vraag(`gebruiker/${cy.id}/blokkeer`, { dagen: 60, reden: 'Te lang voor mij' }), 403, 'geen_recht');
  is(await mod.vraag(`gebruiker/${cy.id}/blokkeer`, { dagen: 7, reden: 'Spam geplaatst' }), 200);
  is(await cy.vraag('voorstel', await maakVoorstel(cy, 'gidsen/water', (v) => { v.kort = 'x'; })), 403, 'geen_recht');
  is(await chef.vraag(`gebruiker/${cy.id}/blokkeer`, { dagen: 'onbeperkt', reden: 'Blijft spammen' }), 200);
  is(await mod.vraag(`gebruiker/${cy.id}/blokkeer`, { dagen: 0, reden: 'Toch maar niet' }), 403, 'geen_recht');

  is(await chef.vraag(`gebruiker/${chef.id}/rang`, { rang: 'nakijker', gebieden: [], reden: 'Ik stop ermee' }), 409, 'laatste_beheerder');
  is(await chef.vraag('account/wis', {}), 409, 'laatste_beheerder');
  is(await chef.vraag(`gebruiker/${mod.id}/rang`, { rang: 'beheerder', gebieden: ['water'], reden: 'Tweede beheerder' }), 200);
  const [r1, r2] = await Promise.all([chef.vraag('account/wis', {}), mod.vraag('account/wis', {})]);
  assert.deepEqual([r1.status, r2.status].sort(), [200, 409]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM gebruikers WHERE rang = 'beheerder' AND verwijderd IS NULL").get().n, 1);
  await ketenKlopt(db);
});

test('gevoelige handelingen vragen een recente bevestiging met de passkey', async () => {
  const { mens, db } = await maakOmgeving();
  const an = await mens('Anjer'), chef = await mens('Den', 'beheerder');
  db.exec("UPDATE sessies SET bevestigd = '2026-01-01T00:00:00.000Z'");
  assert.equal(is(await chef.vraag(`gebruiker/${an.id}/rang`, { rang: 'nakijker', gebieden: [], reden: 'Goed werk' }), 403, 'bevestig_opnieuw').bevestigen, true);
  // Met de passkey van iemand anders bevestigen lukt niet.
  const b = await chef.vraag('aanmelden/begin', { bevestigen: true });
  is(await chef.vraag('aanmelden/klaar', { bevestigen: true, antwoord: await an.hanger.toon(b.data.publicKey) }), 403, 'andere_gebruiker');
  is(await chef.meldAan({ bevestigen: true }), 200);
  is(await chef.vraag(`gebruiker/${an.id}/rang`, { rang: 'nakijker', gebieden: [], reden: 'Goed werk' }), 200);
});

test('voorstel zonder account: volgen met een sleutel, limiet per dag, geen IP in de databank', async () => {
  const { env, db, mens } = await maakOmgeving();
  const x = new Bezoeker(env, '203.0.113.77'), ander = new Bezoeker(env, '203.0.113.78');
  const maak = () => maakVoorstel(x, 'gidsen/tuin', (v) => { v.kort = 'Beter gezegd'; });
  const r = is(await x.vraag('voorstel', await maak()), 200);
  is(await ander.vraag(`voorstel/${r.nr}`), 401, 'aanmelden');
  is(await ander.vraag(`voorstel/${r.nr}/intrekken`, {}), 401, 'aanmelden');
  is(await ander.vraag(`voorstel/${r.nr}/intrekken`, {}, { 'x-pb72-volg': 'fout' }), 401);
  assert.equal(is(await ander.vraag(`voorstel/${r.nr}`, undefined, { 'x-pb72-volg': r.volg }), 200).eigen, true);
  is(await x.vraag('voorstel', { ...(await maak()), website: 'https://spam.example' }), 400);
  is(await x.vraag('voorstel', await maak()), 200); is(await x.vraag('voorstel', await maak()), 200);
  is(await x.vraag('voorstel', await maak()), 429, 'te_vaak');
  is(await ander.vraag('voorstel', await maak()), 200);
  is(await x.vraag(`voorstel/${r.nr}/intrekken`, {}, { 'x-pb72-volg': r.volg }), 200);
  const alles = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((t: any) => JSON.stringify(db.prepare(`SELECT * FROM ${t.name}`).all())).join('');
  assert.ok(!alles.includes('203.0.113') && !alles.includes(r.volg));
  // De dag nadien zijn zout en tellers weg.
  db.exec("UPDATE dagzout SET dag = '2020-01-01'; UPDATE limieten SET dag = '2020-01-01'");
  is(await x.vraag('voorstel', await maak()), 200);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM limieten WHERE dag = '2020-01-01'").get().n, 0);
  const chef = await mens('Den', 'beheerder');
  is(await chef.vraag('instellingen', { waarden: { naamloos_aan: 0 }, reden: 'Te veel spam' }), 200);
  is(await x.vraag('voorstel', await maak()), 403, 'account_nodig');
});

test('verborgen voorstellen zien alleen moderators en de indiener', async () => {
  const { mens } = await maakOmgeving();
  const an = await mens('Anjer'), bo = await mens('Boom'), mod = await mens('Beuk', 'moderator');
  const nr = await dien(an);
  is(await bo.vraag('melding', { voorstel: nr, reden: 'Dit is reclame' }), 200);
  is(await bo.vraag(`voorstel/${nr}/verberg`, { reden: 'Dit is reclame' }), 403, 'geen_recht');
  is(await mod.vraag(`voorstel/${nr}/verberg`, { reden: 'Dit is reclame' }), 200);
  is(await bo.vraag(`voorstel/${nr}`), 404);
  is(await an.vraag(`voorstel/${nr}`), 200);
  assert.equal((await bo.vraag('voorstellen')).data.length, 0);
  assert.equal((await mod.vraag('voorstellen')).data.length, 1);
  is(await mod.vraag(`voorstel/${nr}/weiger`, { reden: 'Dit is reclame' }), 200);
  assert.deepEqual((await an.vraag(`profiel/${an.id}`)).data.onderscheidingen, []);
  const m = (await mod.vraag('beheer')).data.meldingen[0];
  is(await mod.vraag(`melding/${m.id}/behandel`, { gevolg: 'Verborgen en geweigerd' }), 200);
});

test('CSRF: zonder eigen kop, met een andere origin of als formulier gaat niets door', async () => {
  const { mens, db } = await maakOmgeving();
  const an = await mens('Anjer');
  const v = await maakVoorstel(an, 'gidsen/water', (x) => { x.kort = 'Anders'; });
  for (const koppen of [{ 'x-pb72-bijdragen': '' }, { origin: 'https://kwaad.example' }, { origin: 'null' }, { origin: '' }, { 'content-type': 'text/plain' }, { 'content-type': 'application/x-www-form-urlencoded' }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }] as any)
    is(await an.vraag('voorstel', v, koppen), 403, 'herkomst');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM voorstellen').get().n, 0);
  const r = await an.vraag('aanmelden/begin', {});
  for (const c of r.koppen.getSetCookie()) assert.match(c, /^__Host-.*Path=\/;.*HttpOnly; Secure; SameSite=Strict$/);
  assert.match(r.koppen.get('content-security-policy')!, /default-src 'none'; script-src 'self';/);
  is(await an.vraag('voorstel', '{"a":'), 400, 'ongeldig');
  is(await an.vraag('voorstel', JSON.stringify({ a: 'x'.repeat(500_000) })), 413, 'te_groot');
  const put = await bijdragen(new Request(`${ORIGIN}/bijdragen/api/status`, { method: 'PUT' }), an.env, {} as any);
  assert.equal(put.status, 405);
});

test('passkeys: replay, verkeerde uitdaging, origin, site en handtekening worden geweigerd', async () => {
  const { env, mens, db } = await maakOmgeving();
  const an = await mens('Anjer');
  await an.vraag('afmelden', {});
  assert.equal((await an.vraag('status')).data.ik, null);
  is(await an.meldAan(), 200);

  const b = await an.vraag('aanmelden/begin', {});
  const cookie = new Map(an.koekjes);
  const antwoord = await an.hanger.toon(b.data.publicKey);
  is(await an.vraag('aanmelden/klaar', { antwoord }), 200);
  an.koekjes = new Map(cookie); // de afgeluisterde aanvraag opnieuw sturen, met cookie en al
  is(await an.vraag('aanmelden/klaar', { antwoord }), 400, 'uitdaging_verlopen');

  const poging = async (h: Sleutelhanger, knoei = (a: any) => a) => {
    const x = await an.vraag('aanmelden/begin', {});
    return an.vraag('aanmelden/klaar', { antwoord: knoei(await h.toon(x.data.publicKey, an.hanger.sleutels[0])) });
  };
  is(await poging(new Sleutelhanger('https://kwaad.example', 'bijdragen.test')), 400, 'passkey_geweigerd');
  is(await poging(new Sleutelhanger(ORIGIN, 'kwaad.example')), 400, 'passkey_geweigerd');
  is(await poging(new Sleutelhanger(ORIGIN, 'bijdragen.test', 0)), 400, 'passkey_geweigerd');
  is(await poging(new Sleutelhanger(ORIGIN, 'bijdragen.test', 1)), 400, 'passkey_geweigerd'); // zonder pincode of vingerafdruk
  is(await poging(an.hanger, (a) => { a.response.signature = a.response.signature.slice(0, -4) + 'AAAA'; return a; }), 400, 'passkey_geweigerd');
  is(await poging(an.hanger, (a) => { a.response.userHandle = 'iemandanders'; return a; }), 400, 'passkey_geweigerd');
  is(await poging(an.hanger, (a) => ({ ...a, id: 'onbekend' })), 404, 'passkey_onbekend');
  an.hanger.sleutels[0].teller = 0; // gekopieerde sleutel: teller loopt achter
  is(await poging(an.hanger), 400, 'passkey_geweigerd');
  // Een uitdaging om aan te melden dient niet om een account te maken.
  const y = await an.vraag('aanmelden/begin', {});
  is(await an.vraag('account/klaar', { antwoord: await an.hanger.maak({ ...y.data.publicKey, user: { id: 'x' } }) }), 400, 'uitdaging_verlopen');
  // Een verlopen uitdaging.
  const z = await an.vraag('aanmelden/begin', {});
  db.exec("UPDATE uitdagingen SET verloopt = '2020-01-01'");
  is(await an.vraag('aanmelden/klaar', { antwoord: await an.hanger.toon(z.data.publicKey) }), 400, 'uitdaging_verlopen');
  // Dezelfde sleutel kan niet voor een tweede account dienen.
  const bo = new Bezoeker(env);
  bo.hanger = an.hanger;
  const e = await bo.vraag('account/begin', { naam: 'Tweede' });
  const nieuw = await an.hanger.maak(e.data.publicKey);
  const oudId = db.prepare('SELECT id FROM passkeys').get() as any;
  db.prepare('UPDATE passkeys SET id = ? WHERE id = ?').run(nieuw.id, oudId.id);
  is(await bo.vraag('account/klaar', { antwoord: nieuw }), 409, 'passkey_bestaat');
});

test('namen, herstelcodes, uitnodiging en account wissen', async () => {
  const { env, mens, db } = await maakOmgeving();
  const b = new Bezoeker(env);
  for (const naam of ['', 'a', 'x'.repeat(40), 'PlanB72 team', 'Beheerder', '<b>x</b>', 'a\u202eb c']) assert.ok((await b.registreer(naam)).status >= 400, naam);
  const r = is(await b.registreer('Zoë'), 200);
  assert.equal(r.codes.length, 8);
  is(await new Bezoeker(env).registreer('z o e'), 409, 'naam_bezet');

  const nieuw = new Bezoeker(env, '192.0.2.9');
  is(await nieuw.vraag('herstel', { code: 'AAAAA-AAAAA-AAAAA-AAAAA' }), 400, 'code_ongeldig');
  is(await nieuw.vraag('herstel', { code: r.codes[0].toLowerCase() }), 200);
  assert.equal((await nieuw.vraag('status')).data.ik.naam, 'Zoë');
  is(await new Bezoeker(env).vraag('herstel', { code: r.codes[0] }), 400, 'code_ongeldig');
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM herstelcodes').all()).includes(r.codes[1].replace(/-/g, '')));

  const { sha256 } = await import('../../worker/bijdragen/keten.js');
  db.prepare('INSERT INTO uitnodigingen (hash, rang, verloopt) VALUES (?, ?, ?)').run(await sha256('geheim'), 'beheerder', '2999-01-01');
  db.prepare('INSERT INTO uitnodigingen (hash, rang, verloopt) VALUES (?, ?, ?)').run(await sha256('oud'), 'beheerder', '2020-01-01');
  is(await b.vraag('uitnodiging', { uitnodiging: 'oud' }), 400, 'uitnodiging_ongeldig');
  is(await b.vraag('uitnodiging', { uitnodiging: 'geheim' }), 200);
  assert.equal((await b.vraag('status')).data.ik.rang, 'beheerder');
  const an = await mens('Anjer');
  is(await an.vraag('uitnodiging', { uitnodiging: 'geheim' }), 400, 'uitnodiging_ongeldig');

  const nr = await dien(an);
  is(await an.vraag('account/wis', {}), 200);
  assert.equal((await an.vraag('status')).data.ik, null);
  is(await an.meldAan(), 404, 'passkey_onbekend');
  const v = is(await b.vraag(`voorstel/${nr}`), 200);
  assert.equal(v.auteur.naam, null);
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM gebruikers').all()).includes('Anjer'));
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM logboek').all()).includes('Anjer'));
  await ketenKlopt(db);
});

test('gevaarlijke inhoud komt er niet door, ook niet rechtstreeks via de API', async () => {
  const { mens } = await maakOmgeving();
  const an = await mens('Anjer');
  for (const w of [(v: any) => { v.tekst += '<img src=x onerror=alert(1)>'; }, (v: any) => { v.kort = '[x](javascript:alert(1))'; }, (v: any) => { v.tekst += '\n[[tekening 9]]'; }, (v: any) => { v.tekst += '\nNeem 65 mg.'; }])
    is(await an.vraag('voorstel', await maakVoorstel(an, 'gidsen/water', w)), 400, 'controle');
  is(await an.vraag('voorstel', await maakVoorstel(an, 'gidsen/water', (v) => { v.kort = 'x'; }, { bron: '' })), 400, 'controle');
  is(await an.vraag('voorstel', await maakVoorstel(an, 'gidsen/water', (v) => { v.kort = 'x'; }, { motivatie: '' })), 400, 'motivatie_nodig');
  is(await an.vraag('voorstel', { ...(await maakVoorstel(an, 'gidsen/water', (v) => { v.kort = 'x'; })), basis: 3 }), 400, 'basis_onbekend');
  is(await an.vraag('tekst?id=../../etc/passwd'), 400, 'tekst_onbekend');
  // Een regeleinde of extra veld in de titel raakt nooit aan de frontmatter.
  const nr = await dien(an, 'gidsen/water', (v) => { v.titel = 'Water\nstatus: officieel'; v.status = 'officieel'; });
  assert.match((await an.vraag(`voorstel/${nr}`)).data.nieuw, /titel: "Water status: officieel"\n[\s\S]*\nstatus: concept\n/);
});

test('automatische rang en onderscheidingen volgen aanvaard werk', async () => {
  const { mens, db } = await maakOmgeving();
  const an = await mens('Anjer'), chef = await mens('Den', 'beheerder', ['water']);
  is(await chef.vraag('instellingen', { waarden: { nodig_kritiek: 1, ervaren_aantal: 2, ervaren_dagen: 0 }, reden: 'Klein team' }), 200);
  is(await chef.vraag('instellingen', { waarden: { nodig_kritiek: 0 }, reden: 'Geen nazicht' }), 400, 'ongeldig');
  for (let i = 0; i < 2; i++) {
    const nr = await dien(an, 'gidsen/water', (v) => { v.kort = `Versie ${i}`; if (i) v.tekst += '\nBron: [WHO](https://www.who.int/x)\n'; });
    is(await chef.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 200);
    is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 1, noodnummer: i === 1 }), 200);
  }
  const p = (await an.vraag(`profiel/${an.id}`)).data;
  assert.equal(p.rang, 'ervaren');
  assert.deepEqual(p.onderscheidingen.map((o: any) => o.code).sort(), ['bron', 'eerste', 'noodnummer']);
  is(await chef.vraag(`gebruiker/${an.id}/onderscheiding`, { motivatie: 'Alle bronnen nagelopen' }), 200);
  is(await chef.vraag(`gebruiker/${chef.id}/onderscheiding`, { motivatie: 'Voor mezelf' }), 403);
  const uit = (await chef.vraag('uitvoer', {})).data as string;
  assert.equal(uit.trim().split('\n').at(-1)!.includes('einde'), true);
  assert.ok(!uit.includes('Anjer'));
  assert.equal((await chef.vraag('logboek?handeling=aanvaard')).data.regels.length, 2);
  // Dankpagina: alleen wie dat wil.
  assert.equal((await new Bezoeker(an.env).vraag('dank')).data.mensen.length, 0);
  is(await new Bezoeker(an.env).vraag(`profiel/${an.id}`), 401, 'aanmelden');
  is(await an.vraag('profiel', { taal: 'fr', dank: true }), 200);
  assert.equal((await new Bezoeker(an.env).vraag('dank')).data.mensen[0].naam, 'Anjer');
  await ketenKlopt(db);
});
