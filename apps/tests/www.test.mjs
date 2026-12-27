import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { beleid, kernlijst, pagina, TALEN } from '../scripts/www.mjs';

const WEB = 'https://voorbeeld.be';
const kop = (binnen) => `<!doctype html><html lang="nl"><head><meta charset="utf-8">${binnen}</head><body></body></html>`;

test('kernlijst: mappen worden index.html, zonder homepages, beelden en manifest', () => {
  const sw = 'const KERNBESTANDEN = ["/","/fr/","/app/","/fr/app/","/gids/caf%C3%A9/","/beelden/x.webp","/app/manifest.webmanifest","/_astro/a.js"];';
  assert.deepEqual(kernlijst(sw), ['app/index.html', 'fr/app/index.html', 'gids/café/index.html', '_astro/a.js']);
  assert.throws(() => kernlijst('leeg'));
});

test('pagina: de schil is het eerste script en het statistiekscript is weg', () => {
  const uit = pagina(kop('<script defer src="https://nviv.io/s.js" data-site="x"></script><script src="/a.js"></script>'), WEB, () => true);
  assert.ok(!uit.includes('nviv'));
  assert.ok(uit.indexOf('/_app/schil.js') < uit.indexOf('/a.js'));
  assert.throws(() => pagina(kop('<img src="https://nviv.io/p.gif">'), WEB, () => true), /statistiek/);
});

test('pagina: links naar wat niet in de app zit, gaan naar de website', () => {
  const uit = pagina(kop('<a class="logo" href="/fr/">P</a><a href="/app/kaart/?laag=aed">k</a><a href="/over/#x">o</a><a href="tel:112">112</a>'), WEB, (p) => p.startsWith('/app/') || p === '/fr/app/');
  assert.match(uit, /class="logo" href="\/fr\/app\/"/);
  assert.match(uit, /href="\/app\/kaart\/\?laag=aed"/);
  assert.match(uit, /href="https:\/\/voorbeeld\.be\/over\/#x"/);
  assert.match(uit, /href="tel:112"/);
});

test('pagina: een stuk van een pagina krijgt geen script', () => {
  assert.equal(pagina('<section>België</section>', WEB, () => true), '<section>België</section>');
});

test('beleid: niets van buiten, wel zelfgemaakte bestanden', () => {
  const csp = beleid(readFileSync(new URL('../../site/public/_headers', import.meta.url), 'utf8'));
  assert.ok(!/https?:/.test(csp), csp);
  assert.match(csp, /connect-src 'self' blob: data:/);
});

test('toestemmingsteksten: iOS heeft alle talen en alle sleutels', () => {
  const sleutels = ['NSLocationWhenInUseUsageDescription', 'NSCameraUsageDescription', 'NSLocalNetworkUsageDescription'];
  for (const taal of TALEN) {
    const tekst = readFileSync(new URL(`../ios/App/App/${taal}.lproj/InfoPlist.strings`, import.meta.url), 'utf8');
    for (const s of sleutels) assert.match(tekst, new RegExp(`"${s}" = ".{40,}";`), `${taal} ${s}`);
  }
});

test('versienummer: gelijk in package.json, iOS en Android', () => {
  const lees = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const { version } = JSON.parse(lees('package.json'));
  const ios = [...lees('ios/App/App.xcodeproj/project.pbxproj').matchAll(/MARKETING_VERSION = (.*?);/g)].map((m) => m[1]);
  assert.deepEqual(new Set(ios), new Set([version]));
  assert.match(lees('android/app/build.gradle'), new RegExp(`versionName "${version.replaceAll('.', '\\.')}"`));
});

test('www/: geen beheer, bijdragen of statistieken', { skip: !existsSync(new URL('../www/index.html', import.meta.url)) }, () => {
  for (const p of ['beheer', 'bijdragen', 'app/bijdragen', 'sw.js']) assert.ok(!existsSync(new URL(`../www/${p}`, import.meta.url)), p);
  for (const p of ['app/index.html', 'fr/app/index.html', 'data/catalogus.json', '_app/schil.js', 'app/noodnummers/index.html']) assert.ok(existsSync(new URL(`../www/${p}`, import.meta.url)), p);
});
