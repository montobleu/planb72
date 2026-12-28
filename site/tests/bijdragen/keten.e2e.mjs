// De hele keten in een echte Chrome, met virtuele passkeys: account, voorstel, nazicht door een tweede
// persoon, aanvaarden, geschiedenis, terugdraaien, aanvraag, rang geven en blokkeren.
//
//   npm run build && node tests/bijdragen/keten.e2e.mjs [--beelden <map>] [--gevuld <map met D1>] [--bewaar <map>]
//
// Start zelf `wrangler dev` op poort 8831 met een lege lokale databank en ruimt alles weer op.
// Zonder --gevuld komen er drie teksten in de databank; met --gevuld een kopie van een gevulde.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { Databank, q, SITE, voegIn } from '../../scripts/bijdragen/d1.mjs';
import { maakUitnodiging } from '../../scripts/beheerder-uitnodigen.mjs';
import { maakVersie } from '../../public/bijdragen/keten.js';
import { ontleed } from '../../public/bijdragen/tekst.js';

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const POORT = 8831, BASIS = `http://localhost:${POORT}`, SITE_POORT = 8832, SITE_BASIS = `http://localhost:${SITE_POORT}`, CONFIG = 'tests/bijdragen/wrangler.lokaal.jsonc';
const beelden = arg('--beelden');
const d1 = mkdtempSync(join(tmpdir(), 'pb72-e2e-'));
const stap = (s) => console.log(`- ${s}`);
let server, browser;

async function bereid() {
  if (arg('--gevuld')) cpSync(arg('--gevuld'), d1, { recursive: true });
  const r = spawnSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'BIJDRAGEN', '--local', '--config', CONFIG, '--persist-to', d1], { cwd: SITE, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const db = new Databank({ local: true, config: join(SITE, CONFIG), 'persist-to': d1 });
  const sql = [];
  if (!arg('--gevuld')) for (const [id, taal] of [['eerstehulp/03-ernstige-bloeding', 'nl'], ['gidsen/water', 'nl'], ['gidsen/fr/water', 'fr']]) {
    let inhoud;
    try { inhoud = readFileSync(join(SITE, 'src/content', `${id}.md`), 'utf8'); } catch { continue; }
    const v = await maakVersie({ tekst: id, nr: 1, inhoud, herkomst: 'git', git: 'e2e', tijd: new Date().toISOString() });
    const { titel } = ontleed(inhoud);
    sql.push(voegIn('versies', v), `INSERT INTO teksten (id, origineel, soort, taal, titel, versie) SELECT ${q(id)}, ${q(id.replace(/\/(fr|de|en)\//, '/'))}, ${q(id.split('/')[0])}, ${q(taal)}, ${q(titel)}, id FROM versies WHERE hash = ${q(v.hash)};`);
  }
  const { link, rij } = await maakUitnodiging(BASIS, 'beheerder');
  await db.schrijf([...sql, voegIn('uitnodigingen', rij)], []);
  return { db, link };
}

async function startServer() {
  server = spawn('npx', ['wrangler', 'dev', '--local', '--config', CONFIG, '--persist-to', d1, '--port', String(POORT), '--show-interactive-dev-session=false', '--var', `SITE_URL:${SITE_BASIS}`], { cwd: SITE, stdio: ['ignore', 'pipe', 'pipe'], detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  let log = '';
  server.stdout.on('data', (d) => { log += d; }); server.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 240; i++) {
    try { if ((await fetch(`${BASIS}/bijdragen/api/status`)).ok) return; } catch { /* nog niet klaar */ }
    await new Promise((k) => setTimeout(k, 500));
  }
  throw new Error(`wrangler dev start niet: ${log.slice(-2000)}`);
}

/**
 * De publieke site op een andere herkomst, voor de ingesloten kaart (/punt/). Dezelfde bestanden en dezelfde
 * Content-Security-Policy als online, met alleen het adres van de beheeromgeving vervangen.
 */
const SOORT = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const site = createServer(async (vraag, antw) => {
  const pad = normalize(decodeURIComponent(new URL(vraag.url, SITE_BASIS).pathname));
  const bestand = join(SITE, 'dist', pad.endsWith('/') ? pad + 'index.html' : pad);
  if (!existsSync(bestand)) {
    // De kaart zelf staat niet in de repository. Alleen voor beelden halen we ze van de echte site.
    if (!beelden || !pad.endsWith('.pmtiles')) return antw.writeHead(404).end();
    const x = await fetch('https://planb72.org' + pad, { headers: vraag.headers.range ? { Range: vraag.headers.range } : {} });
    return antw.writeHead(x.status, Object.fromEntries([...x.headers].filter(([k]) => /^(content-(type|range|length)|etag|accept-ranges)$/.test(k)))).end(Buffer.from(await x.arrayBuffer()));
  }
  const punt = /^\/(?:\w\w\/)?punt\//.test(pad), koppen = { 'Content-Type': SOORT[extname(bestand)] ?? 'application/octet-stream' };
  if (!punt) return antw.writeHead(200, koppen).end(readFileSync(bestand));
  const csp = /\n\/punt\/\*\n(?:.*\n)*?  Content-Security-Policy: (.*)/.exec(readFileSync(join(SITE, 'dist/_headers'), 'utf8'))[1];
  antw.writeHead(200, { ...koppen, 'Content-Security-Policy': csp.replace('https://beheer.planb72.org', BASIS) }).end(readFileSync(bestand, 'utf8').replace('data-ouder="https://beheer.planb72.org"', `data-ouder="${BASIS}"`));
});

/** Een persoon met een eigen browsercontext en een eigen virtuele passkey. */
async function persoon(naam) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-write'] });
  const p = await ctx.newPage();
  const fouten = [];
  p.on('pageerror', (e) => fouten.push(`${naam}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) fouten.push(`${naam}: ${m.text()}`); });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  const u = { p, ctx, naam, fouten };
  u.ga = async (pad) => { await p.goto(BASIS + pad); await p.waitForSelector('[data-doel]:not([aria-busy])'); };
  u.klaar = () => p.waitForSelector('[data-doel]:not([aria-busy])');
  u.maak = async (pad = '/bijdragen/aanmelden/') => {
    await u.ga(pad);
    await p.fill('[name=naam]', naam);
    await p.check('[name=dank]');
    await p.click('form:has([name=naam]) button[type=submit]');
    await p.waitForSelector('.codes');
    assert.equal(await p.locator('.codes li').count(), 8);
    await p.click('text=Ik heb de codes bewaard');
    await p.waitForURL(/\/bijdragen\/$/);
    await u.klaar();
  };
  u.api = (pad, body) => p.evaluate(async ([pad, body]) => {
    const r = await fetch('/bijdragen/api/' + pad, body === null ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-PB72-Bijdragen': '1' }, body: JSON.stringify(body) });
    return { status: r.status, data: await r.json() };
  }, [pad, body ?? null]);
  return u;
}

const MATEN = [[1440, 900], [390, 844]];
async function foto(u, naam) {
  if (!beelden) return;
  mkdirSync(beelden, { recursive: true });
  for (const [width, height] of MATEN) for (const thema of ['donker', 'licht']) {
    await u.p.setViewportSize({ width, height });
    await u.p.evaluate((t) => { document.querySelector('meta[name=color-scheme]').content = t; }, thema === 'licht' ? 'light' : 'dark');
    await u.p.waitForTimeout(250); // de kleurovergang van de knoppen
    await u.p.screenshot({ path: join(beelden, `${naam}-${width}-${thema}.png`), fullPage: true });
  }
  await u.p.evaluate(() => { document.querySelector('meta[name=color-scheme]').content = 'dark'; });
  // Niets mag opzij uitsteken, ook niet op het smalste scherm.
  await u.p.setViewportSize({ width: 320, height: 700 });
  const te = await u.p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (te > 0) { await u.p.screenshot({ path: join(beelden, `${naam}-320-te-breed.png`) }); u.fouten.push(`${naam}: ${te}px te breed op 320`); }
  await u.p.setViewportSize({ width: 1440, height: 900 });
}

/** Een nieuwe alinea typen achter de eerste alinea na de eerste kop, met een echte cursor in het tekstvlak. */
async function typNa(u, zin) {
  await u.p.locator('.vlak').focus();
  await u.p.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.vlak > h2 ~ p')); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); });
  await u.p.waitForTimeout(100); // de bewerker neemt de cursor over
  await u.p.keyboard.press('Enter');
  await u.p.keyboard.type(zin);
}

async function verander(u, tekst, zin) {
  await u.ga(`/bijdragen/bewerken/?tekst=${tekst}`);
  await foto(u, 'bewerken');
  await typNa(u, zin);
  await u.p.waitForSelector('.stand-regel >> text=1 onderdeel gewijzigd');
  await u.p.fill('[name=bron]', 'https://www.who.int/');
  await u.p.fill('[name=motivatie]', 'Deze uitleg ontbrak.');
}

try {
  const { db, link } = await bereid();
  await Promise.all([startServer(), new Promise((k) => site.listen(SITE_POORT, k))]);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const TEKST = db.lees("SELECT id FROM teksten WHERE id = 'gidsen/water'")[0].id;

  stap('beheerder maakt account met uitnodigingslink');
  const baas = await persoon('Eik');
  await baas.maak(link.slice(BASIS.length));
  await foto(baas, 'start');
  assert.equal((await baas.api('status')).data.ik.rang, 'beheerder');
  const tweede = await persoon('Hulst');
  await tweede.ga(link.slice(BASIS.length));
  await tweede.p.fill('[name=naam]', 'Hulst');
  await foto(tweede, 'aanmelden');
  await tweede.p.click('form:has([name=naam]) button[type=submit]');
  await tweede.p.waitForSelector('[data-status].gevaar');
  stap('  de link werkt geen tweede keer');

  stap('twee bijdragers maken een account');
  const linde = await persoon('Linde'), berk = await persoon('Berk');
  await linde.maak(); await berk.maak();

  stap('Linde dient een voorstel in');
  await linde.ga('/bijdragen/teksten/');
  await foto(linde, 'teksten');
  await verander(linde, TEKST, 'Giet het water om als het troebel is <b>vet</b>.');
  await linde.p.click('text=Controleren en vergelijken');
  await linde.p.waitForSelector('.melding.gevaar >> text=HTML');
  stap('  HTML wordt geweigerd');
  await linde.p.getByRole('button', { name: /^Ongedaan maken/ }).click();
  assert.equal(await linde.p.locator('.vlak >> text=<b>vet</b>').count(), 0);
  await typNa(linde, 'Giet het water om als het troebel is.');
  await linde.p.click('text=Controleren en vergelijken');
  await linde.p.waitForSelector('.vergelijking ins');
  await foto(linde, 'controle');
  await linde.p.click('button:text-is("Voorstel indienen")');
  await linde.p.waitForURL(/voorstel\/\?nr=1/);
  await linde.klaar();
  await foto(linde, 'voorstel-eigen');
  assert.equal(await linde.p.locator('[name=oordeel]').count(), 0);
  assert.equal((await linde.api('voorstel/1/nazicht', { oordeel: 'goed', versie: 1 })).status, 403);
  assert.equal((await linde.api('voorstel/1/aanvaard', { versie: 1 })).status, 403);

  stap('Berk vraagt de rang nakijker aan, de beheerder kent die toe');
  await berk.ga('/bijdragen/rangen/');
  await foto(berk, 'rangen');
  await berk.p.check('[value=deskundige]');
  await berk.p.selectOption('[name=gebied]', 'water');
  await berk.p.fill('[name=motivatie]', 'Ik werk al jaren bij een drinkwaterbedrijf.');
  await berk.p.click('text=Aanvraag versturen');
  await berk.p.waitForSelector('text=Mijn aanvragen');
  await baas.ga('/bijdragen/beheer/?tab=aanvragen');
  await foto(baas, 'beheer-aanvragen');
  await baas.p.click('text=Toekennen');
  await baas.p.fill('#venster [name=reden]', 'Ervaring nagevraagd.');
  if (beelden) await baas.p.screenshot({ path: join(beelden, 'venster-1440.png') });
  await baas.p.click('#venster [data-venster-ja]');
  await baas.p.waitForSelector('text=Geen open aanvragen');
  assert.equal((await berk.api('status')).data.ik.rang, 'deskundige');

  stap('Berk keurt goed; de tekst is kritiek en vraagt een tweede goedkeuring');
  await berk.ga('/bijdragen/voorstellen/');
  await foto(berk, 'voorstellen');
  await berk.p.click('.lijst a.titel');
  await berk.klaar();
  await berk.p.check('[value=goed]');
  await berk.p.fill('[name=tekst]', 'Klopt met de bron.');
  await berk.p.click('text=Versturen');
  await berk.p.waitForSelector('.tijdlijn >> text=keurde goed');
  await baas.ga('/bijdragen/voorstel/?nr=1');
  const v1 = (await baas.api('voorstel/1')).data;
  if (v1.telling.nodig > 1) {
    assert.equal(v1.mag.aanvaarden, false);
    assert.equal((await baas.api('voorstel/1/aanvaard', { versie: 1 })).data.fout, 'nazicht_nodig');
    await baas.p.check('[value=goed]');
    await baas.p.click('text=Versturen');
    await baas.p.waitForSelector('.tijdlijn >> text=Eik');
  }

  stap('de beheerder aanvaardt');
  await foto(baas, 'voorstel-beheerder');
  await baas.p.click('button:text-is("Aanvaarden")');
  await baas.p.click('#venster [data-venster-ja]');
  await baas.p.waitForSelector('.status-ok >> text=Aanvaard');
  await linde.ga('/bijdragen/');
  await foto(linde, 'start-berichten');
  await linde.p.waitForSelector('text=Voorstel 1 is aanvaard');
  await linde.ga('/bijdragen/profiel/');
  await linde.p.waitForSelector('text=Eerste verbetering');
  await foto(linde, 'profiel');

  stap('geschiedenis, vergelijken en terugdraaien');
  await linde.ga(`/bijdragen/geschiedenis/?tekst=${TEKST}`);
  await linde.p.click('.lijst .linkknop >> nth=0');
  await linde.p.waitForSelector('.vergelijking ins');
  await foto(linde, 'geschiedenis');
  await linde.p.click('.modi label:has([value=naast])');
  await foto(linde, 'geschiedenis-naast');
  await linde.p.click('.modi label:has([value=samen])');
  await linde.p.click('text=Terug naar deze versie');
  assert.equal(await linde.p.locator('[name=direct]').count(), 0);
  await linde.p.fill('#venster [name=motivatie]', 'De oude tekst was beter.');
  await linde.p.click('#venster [data-venster-ja]');
  await linde.p.waitForURL(/nr=2/);
  await baas.ga(`/bijdragen/geschiedenis/?tekst=${TEKST}`);
  await baas.p.click('text=Terug naar deze versie');
  await baas.p.fill('#venster [name=motivatie]', 'Bij nader inzien niet nodig.');
  await baas.p.check('[name=direct]');
  await baas.p.click('#venster [data-venster-ja]');
  await baas.p.waitForSelector('text=De tekst is teruggedraaid');
  const g = (await baas.api(`geschiedenis?id=${TEKST}`)).data;
  assert.equal(g.versies[0].herkomst, 'terugdraaien');

  stap('voorstel zonder account, volgen via de link, intrekken');
  const gast = await persoon('gast');
  await verander(gast, TEKST, 'Bewaar het water donker en koel.');
  await gast.p.click('text=Controleren en vergelijken');
  await gast.p.waitForSelector('button:text-is("Voorstel indienen")');
  await gast.p.click('button:text-is("Voorstel indienen")');
  await gast.p.waitForSelector('text=Bewaar deze link');
  await foto(gast, 'volglink');
  await gast.p.click('text=Voorstel bekijken');
  await gast.p.waitForSelector('button:text-is("Intrekken")');
  const vreemd = await persoon('vreemd');
  await vreemd.ga('/bijdragen/voorstel/?nr=3');
  await vreemd.p.waitForSelector('text=Meld je eerst aan');
  await gast.p.click('button:text-is("Intrekken")');
  await gast.p.click('#venster [data-venster-ja]');
  await gast.p.waitForSelector('.status >> text=Ingetrokken');

  stap('een plek op de kaart zoeken en verbeteren, zonder account');
  const kaartVan = async (u, voor = '') => {
    const f = u.p.frameLocator(`${voor} .kaartkader iframe`);
    await f.locator('.maplibregl-canvas').waitFor();
    return f;
  };
  const inKader = (u, f, arg) => u.p.frames().find((x) => x.url().includes('/punt/')).evaluate(f, arg);
  await gast.ga('/bijdragen/plekken/?laag=apotheken&land=be');
  let kader = await kaartVan(gast);
  await gast.p.waitForSelector('text=Zoom in of zoek een gemeente');
  await kader.locator('input[type=search]').fill('Beringen');
  await kader.locator('.treffers button').first().click();
  await gast.p.waitForSelector('.lijst .acties a');
  await foto(gast, 'plekken');
  await gast.p.click('.lijst .acties a >> nth=0');
  await gast.p.waitForURL(/\/plek\/\?tekst=/);
  await gast.klaar();
  kader = await kaartVan(gast);
  await foto(gast, 'plek-bewerken');
  const PLEK = new URL(gast.p.url()).searchParams.get('tekst'), was = await gast.p.inputValue('[name=punt]');
  await gast.p.fill('[name=openingsuren]', 'ma-vr 9u-12u30, 13u-18u; za 9u-12u');
  await gast.p.waitForSelector('text=Op de kaart: Mo-Fr 09:00-12:30,13:00-18:00; Sa 09:00-12:00');
  await gast.p.waitForTimeout(1500);
  assert.equal(await gast.p.inputValue('[name=punt]'), was, 'openen mag het punt niet verschuiven');
  await inKader(gast, () => window.__kaart.panBy([60, 0], { animate: false }));
  await gast.p.waitForFunction((w) => document.querySelector('[name=punt]').value !== w, was);
  await gast.p.fill('[name=bron]', 'geen adres');
  await gast.p.fill('[name=motivatie]', 'De uren staan op de deur en op de website.');
  await gast.p.click('text=Controleren en vergelijken');
  assert.equal(await gast.p.locator('.plekverschil').count(), 0);
  await gast.p.fill('[name=bron]', 'https://www.apotheek.be/');
  await gast.p.click('text=Controleren en vergelijken');
  await gast.p.waitForSelector('.plekverschil ins');
  assert.equal(await gast.p.locator('.plekverschil tbody tr').count(), 2);
  await foto(gast, 'plek-controle');
  await gast.p.click('button:text-is("Voorstel indienen")');
  await gast.p.waitForSelector('text=Bewaar deze link');

  stap('  twee nakijkers en een beheerder; daarna geldt de nieuwe versie');
  await berk.ga('/bijdragen/voorstellen/?soort=plekken');
  assert.equal(await berk.p.locator('.lijst > li').count(), 1);
  await foto(berk, 'voorstellen-plekken');
  await berk.p.click('.lijst a.titel');
  await berk.klaar();
  await berk.p.waitForSelector('.plekverschil .kaartkader iframe');
  await foto(berk, 'voorstel-plek');
  const vp = (await berk.api('voorstel/4')).data;
  assert.equal(vp.tekst, PLEK);
  for (const u of [berk, baas]) assert.equal((await u.api('voorstel/4/nazicht', { oordeel: 'goed', tekst: '', versie: vp.versie })).status, 200);
  await baas.ga('/bijdragen/voorstel/?nr=4');
  await baas.p.click('button:text-is("Aanvaarden")');
  assert.equal(await baas.p.locator('[name=noodnummer]').count(), 0);
  await baas.p.click('#venster [data-venster-ja]');
  await baas.p.waitForSelector('.status-ok >> text=Aanvaard');
  await baas.ga(`/bijdragen/geschiedenis/?tekst=${encodeURIComponent(PLEK)}`);
  await baas.p.waitForSelector('text=Kaartgegevens');
  await baas.p.click('.lijst .linkknop >> nth=0');
  await baas.p.waitForSelector('.plekverschil ins');
  await foto(baas, 'geschiedenis-plek');

  stap('een plek toevoegen, en een plek als gesloten melden');
  await berk.ga('/bijdragen/plek/?tekst=plekken/be/drinkwater/nieuw#vul=' + encodeURIComponent(JSON.stringify({ naar: [5.22, 51.05], opmerking: 'Vooraf ingevuld' })));
  await kaartVan(berk);
  assert.equal(await berk.p.inputValue('[name=motivatie]'), 'Vooraf ingevuld');
  await berk.p.waitForFunction(() => document.querySelector('[name=punt]').value.startsWith('51.05'));
  await foto(berk, 'plek-nieuw');
  await berk.p.selectOption('[name=soort]', 'waterkraan');
  await berk.p.selectOption('[name=bronsoort]', 'ter plaatse');
  await berk.p.fill('[name=bron]', 'Gezien op 12 december, kraan aan de sporthal');
  await berk.p.click('text=Controleren en vergelijken');
  await berk.p.waitForSelector('.plekverschil ins');
  await berk.p.click('button:text-is("Voorstel indienen")');
  await berk.p.waitForURL(/voorstel\/\?nr=5/);
  await berk.klaar();
  await berk.ga(`/bijdragen/plek/?tekst=${encodeURIComponent(PLEK)}`);
  assert.match(await berk.p.inputValue('[name=openingsuren]'), /^Mo-Fr 09:00/);
  await berk.p.check('[name=wat][value=gesloten]');
  assert.equal(await berk.p.locator('[name=naam]').isVisible(), false);
  await berk.p.fill('[name=bron]', 'https://www.apotheek.be/gesloten');
  await berk.p.fill('[name=motivatie]', 'De apotheek is definitief gesloten.');
  await berk.p.click('text=Controleren en vergelijken');
  await berk.p.waitForSelector('.plekverschil >> text=Bestaat niet meer');
  await berk.p.click('button:text-is("Voorstel indienen")');
  await berk.p.waitForURL(/voorstel\/\?nr=6/);
  await berk.ga('/bijdragen/plekken/');
  await berk.p.waitForSelector('text=Laatste wijzigingen en open voorstellen');

  stap('moderator benoemen, blokkeren, logboek');
  const lindeId = (await linde.api('status')).data.ik.id;
  await baas.ga('/bijdragen/beheer/?tab=gebruikers');
  await foto(baas, 'beheer-gebruikers');
  await baas.ga(`/bijdragen/beheer/?tab=gebruikers&id=${lindeId}`);
  await foto(baas, 'beheer-gebruiker');
  await baas.p.click('button:text-is("Blokkeren")');
  await baas.p.fill('#venster [name=reden]', 'Proef van de blokkade.');
  await baas.p.click('#venster [data-venster-ja]');
  await baas.p.waitForSelector('text=Blokkade opheffen');
  assert.equal((await linde.api('voorstel', { tekst: TEKST, basis: g.huidig, velden: {}, motivatie: 'xxxxxx' })).status, 403);
  await linde.ga('/bijdragen/');
  await linde.p.waitForSelector('text=Je account is geblokkeerd');
  for (const tab of ['wachtrij', 'meldingen', 'logboek', 'instellingen', 'cijfers']) { await baas.ga(`/bijdragen/beheer/?tab=${tab}`); await foto(baas, `beheer-${tab}`); }
  await baas.ga('/bijdragen/dank/');
  await foto(baas, 'dank');

  stap('afmelden en weer aanmelden met de passkey; de laatste beheerder kan niet weg');
  assert.equal((await baas.api('account/wis', {})).data.fout, 'laatste_beheerder');
  await berk.ga('/bijdragen/profiel/');
  await berk.p.click('text=Afmelden');
  await berk.p.waitForSelector('text=Aanmelden of account maken');
  await berk.ga('/bijdragen/aanmelden/');
  await berk.p.click('text=Aanmelden met passkey');
  await berk.p.waitForSelector('text=Dag Berk');

  stap('andere talen');
  for (const x of ['fr', 'de', 'en']) { await berk.ga(`/${x}/bijdragen/`); await foto(berk, `start-${x}`); await berk.ga(`/${x}/bijdragen/rangen/`); await foto(berk, `rangen-${x}`); await berk.ga(`/${x}/bijdragen/voorstel/?nr=1`); await foto(berk, `voorstel-${x}`); await berk.ga(`/${x}/bijdragen/plek/?tekst=${encodeURIComponent(PLEK)}`); await foto(berk, `plek-${x}`); }

  const fouten = [baas, tweede, linde, berk, gast, vreemd].flatMap((u) => u.fouten);
  assert.deepEqual(fouten, []);
  console.log('Hele keten doorlopen zonder fouten.');
} finally {
  await browser?.close();
  site.close();
  if (server) { try { process.kill(-server.pid, 'SIGTERM'); } catch { /* al weg */ } }
  await new Promise((k) => setTimeout(k, 1000));
  // Voor een proef van de publicatie met deze databank (scripts/bijdragen-ophalen.mjs).
  if (arg('--bewaar')) cpSync(d1, arg('--bewaar'), { recursive: true });
  rmSync(d1, { recursive: true, force: true, maxRetries: 3 });
}
