// Rechtentabel, vereiste goedkeuringen, telling, en de WebAuthn-bouwstenen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import { RANGEN, RECHTEN, mag, niveau, telNazicht, vereisten, leesInstellingen, ontleedId } from '../../worker/bijdragen/rechten.js';
import { ALGORITMES, b64url, controleerAanmelding, coseNaarJwk, derNaarRuw, leesCbor } from '../../worker/bijdragen/webauthn.js';
import { verdiend } from '../../worker/bijdragen/onderscheidingen.js';
import { vraagAdvies } from '../../worker/bijdragen/claude.js';
import { maakOmgeving, maakVoorstel } from './hulp.ts';

const inst = leesInstellingen([]);

test('elke hogere rang mag alles wat een lagere mag', () => {
  for (const recht of Object.keys(RECHTEN)) {
    const wie = RANGEN.map((rang) => mag(rang === 'lezer' ? null : { rang }, recht));
    assert.deepEqual(wie, [...wie].sort((a, b) => Number(a) - Number(b)), recht);
    assert.equal(wie.at(-1), true);
  }
  assert.equal(mag({ rang: 'onzin' }, 'voorstel.lezen'), false);
  assert.equal(mag({ rang: 'beheerder', geblokkeerd_tot: '2999' }, 'voorstel.aanvaarden'), false);
  assert.equal(mag({ rang: 'beheerder', verwijderd: 'x' }, 'voorstel.lezen'), false);
  assert.throws(() => mag(null, 'bestaat.niet'));
  for (const r of ['voorstel.aanvaarden', 'gebruiker.benoemen', 'instellingen.wijzigen', 'tekst.terugdraaien']) assert.equal(RECHTEN[r as keyof typeof RECHTEN], 'beheerder');
});

test('vereisten volgen docs/nazicht.md', () => {
  assert.deepEqual(vereisten('eerstehulp/bloeding', undefined, inst), { nodig: 2, kritiek: true, groepen: [['medisch']] });
  assert.deepEqual(vereisten('gidsen/fr/water', 'water', inst).groepen, [['medisch', 'water'], ['vertaling-fr']]);
  assert.deepEqual(vereisten('scenarios/nucleair', undefined, inst).groepen, [['nucleair', 'noodplanning']]);
  assert.deepEqual(vereisten('scenarios/storm', undefined, inst), { nodig: 2, kritiek: true, groepen: [] });
  assert.deepEqual(vereisten('gidsen/de/tuin', 'voedsel', { ...inst, deskundige_vereist: 0 }).groepen, []);
  for (const id of ['gidsen/../x', 'gidsen/nl/water', 'x/y', 'gidsen/Water', '', null]) assert.equal(ontleedId(id as any), null);
});

test('goedkeuringen tellen', () => {
  const n = (gebruiker: string, oordeel = 'goed', extra = {}) => ({ gebruiker, oordeel, voorstel_versie: 2, rang: 'nakijker', rang_nu: 'nakijker', vakgebieden: [] as string[], ...extra });
  const tel = (l: any[], groepen: string[][] = []) => telNazicht(l, { versie: 2, auteur: 'auteur', nodig: 2, groepen });
  assert.equal(tel([n('a'), n('b')]).klaar, true);
  assert.equal(tel([n('a'), n('a')]).klaar, false);
  assert.equal(tel([n('a'), n('auteur')]).klaar, false);
  assert.equal(tel([n('a'), n('b', 'goed', { voorstel_versie: 1 })]).klaar, false);
  assert.equal(tel([n('a'), n('b', 'reactie')]).klaar, false);
  assert.equal(tel([n('a'), n('b'), n('c', 'wijzigen')]).klaar, false);
  assert.equal(tel([n('a'), n('b'), n('c', 'wijzigen'), n('c')]).klaar, true);
  assert.equal(tel([n('a'), n('b', 'goed', { rang_nu: 'bijdrager' })]).klaar, false);
  assert.equal(tel([n('a'), n('b', 'goed', { rang: 'bijdrager' })]).klaar, false); // oordeel van vóór de benoeming
  assert.equal(tel([n('a'), n('b', 'goed', { geblokkeerd_tot: '2999' })]).klaar, false);
  assert.equal(tel([n('a'), n('b')], [['medisch']]).klaar, false);
  assert.equal(tel([n('a'), n('b', 'goed', { vakgebieden: ['medisch'] })], [['medisch', 'water']]).klaar, true);
});

test('onderscheidingen: niets zonder aanvaard werk', () => {
  const leeg = { aanvaard: 0, nagekeken: 0, bronnen: 0, noodnummers: 0, fr: 0, de: 0, en: 0, dagen: 0 };
  assert.deepEqual(verdiend(leeg), []);
  assert.deepEqual(verdiend({ ...leeg, aanvaard: 50, dagen: 400, nagekeken: 10, de: 5 }), ['eerste', 'verbeteraar-10', 'verbeteraar-50', 'nakijker-10', 'vertaler-de', 'jaar']);
});

test('handtekeningen: ES256, EdDSA en RS256, en onzin wordt geweigerd', async () => {
  const origin = 'https://a.test', rpId = 'a.test', uitdaging = 'abc';
  const client = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: uitdaging, origin }));
  const auth = Buffer.concat([createHash('sha256').update(rpId).digest(), Buffer.from([5, 0, 0, 0, 0])]);
  const data = Buffer.concat([auth, createHash('sha256').update(client).digest()]);
  const soorten: any = {
    '-7': generateKeyPairSync('ec', { namedCurve: 'P-256' }), '-8': generateKeyPairSync('ed25519'), '-257': generateKeyPairSync('rsa', { modulusLength: 2048 }),
  };
  assert.deepEqual(ALGORITMES.map(String).sort(), Object.keys(soorten).sort());
  for (const alg of ALGORITMES) {
    const k = soorten[alg];
    const antwoord = (sig: Buffer) => ({ id: 'x', type: 'public-key', response: { clientDataJSON: b64url(client), authenticatorData: b64url(auth), signature: b64url(sig) } });
    const passkey = { id: 'x', alg, teller: 0, sleutel: JSON.stringify(k.publicKey.export({ format: 'jwk' })) };
    const sig = sign(alg === -8 ? null : 'sha256', data, k.privateKey);
    assert.deepEqual(await controleerAanmelding(antwoord(sig), { uitdaging, origin, rpId, passkey, gebruiker: 'g' }), { teller: 0 });
    sig[sig.length - 1] ^= 1;
    await assert.rejects(controleerAanmelding(antwoord(sig), { uitdaging, origin, rpId, passkey, gebruiker: 'g' }));
    await assert.rejects(controleerAanmelding(antwoord(Buffer.alloc(0)), { uitdaging, origin, rpId, passkey, gebruiker: 'g' }));
  }
  assert.throws(() => coseNaarJwk(new Map([[1, 2], [3, -35]])));
  assert.throws(() => coseNaarJwk(new Map<any, any>([[1, 2], [3, -7], [-1, 1], [-2, new Uint8Array(31)], [-3, new Uint8Array(32)]])));
  for (const b of [[], [0x5b, 255, 255, 255, 255, 255, 255, 255, 255], [0x9f], [0x58, 200, 1], [0xa2, 1, 1, 1, 1], Array(50).fill(0x81)]) assert.throws(() => leesCbor(new Uint8Array(b)));
  for (const b of [[0x30], [0x30, 6, 2, 1, 1, 2, 1], [0x30, 0x81, 1]]) assert.throws(() => derNaarRuw(new Uint8Array(b)));
});

test('advies van Claude wordt bewaard, telt niet mee en is begrensd per dag', async () => {
  const { env, mens, db } = await maakOmgeving();
  const an = await mens('Anjer'), n = await mens('Beuk', 'nakijker'), chef = await mens('Den', 'beheerder');
  const nr = (await an.vraag('voorstel', await maakVoorstel(an, 'gidsen/water', (v) => { v.kort = 'x'; v.tekst = v.tekst.replaceAll('https://www.cdc.gov/x', 'https://localhost.invalid/x'); }, { bron: 'boek' }))).data.nr;
  assert.equal((await n.vraag(`voorstel/${nr}`)).data.mag.claude, false); // zonder sleutel geen knop
  env.ANTHROPIC_API_KEY = 'test';
  assert.equal((await an.vraag(`voorstel/${nr}`)).data.mag.claude, false);
  assert.equal((await n.vraag(`voorstel/${nr}`)).data.mag.claude, true);
  await chef.vraag('instellingen', { waarden: { claude_per_dag: 1 }, reden: 'Zuinig zijn' });
  let gezien: any;
  const vraag = async (p: any) => { gezien = p; return { model: 'test', resultaat: { samenvatting: 's', oordeel: 'geen bezwaren gevonden', bevindingen: [], niet_gecontroleerd: [] } }; };
  const ik: any = db.prepare('SELECT * FROM gebruikers WHERE id = ?').get(n.id);
  const opties: any = { vraag, leesRegels: async () => ({ schrijfwijzer: 'S', nazicht: 'N' }) };
  const r = () => vraagAdvies(new Request('https://a.test'), env, nr, { versie: 1 }, ik, () => {}, opties);
  await r();
  assert.match(gezien.wijziging, /\+kort: "x"/);
  await assert.rejects(r(), /te_vaak/);
  const d = (await n.vraag(`voorstel/${nr}`)).data;
  assert.equal(d.adviezen[0].resultaat.samenvatting, 's');
  assert.equal(d.telling.goed, 0);
});
