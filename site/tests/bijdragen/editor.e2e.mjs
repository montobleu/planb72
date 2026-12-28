// De visuele tekstbewerker in een echte Chrome: typen, knoppen, toetsen, plakken, tabel, link, Markdown,
// concept en de stap naar de controle. De API is nagebootst; de rest van de keten test keten.e2e.mjs.
//
//   npm run build && node tests/bijdragen/editor.e2e.mjs [--beelden <map>] [--safari]
//
// --safari gebruikt WebKit van Playwright (npx playwright install webkit).
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright-core';
import { controleer, ontleed, samenstel, toonTekeningen, verbergTekeningen } from '../../public/bijdragen/tekst.js';
import { BEVEILIGING } from '../../worker/bijdragen/index.js';

const SITE = fileURLToPath(new URL('../..', import.meta.url)), BASIS = 'http://localhost:9999';
const i = process.argv.indexOf('--beelden'), beelden = i > 0 ? process.argv[i + 1] : null;
if (beelden) mkdirSync(beelden, { recursive: true });
const SOORT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
const bestand = (id) => readFileSync(join(SITE, 'src/content', `${id}.md`), 'utf8');
const laatste = {};

function api(pad, zoek, body) {
  if (pad === 'status') return { ik: null, naamloos: true, registratie: true, rangen: [], vakgebieden: [], ervaren: {}, site: null };
  if (pad === 'tekst') {
    const id = zoek.get('id'), inhoud = bestand(id), v = ontleed(inhoud);
    return { id, titel: v.titel, taal: 'nl', na_te_kijken: false, versie: { id: 1, nr: 1, inhoud }, velden: v, vereisten: { nodig: 2, groepen: [['water']] } };
  }
  if (pad === 'proef') {
    laatste.proef = body;
    const oud = bestand(body.tekst), o = ontleed(oud);
    const nieuw = samenstel(oud, { ...body.velden, tekst: toonTekeningen(body.velden.tekst, verbergTekeningen(o.tekst).tekeningen).tekst });
    return { ...controleer({ oud, nieuw, taal: 'nl', soort: body.soort, bron: body.bron }), oud, nieuw, samengevoegd: false };
  }
  return null;
}

const browser = await (process.argv.includes('--safari') ? webkit.launch({ executablePath: process.env.WEBKIT || undefined }) : chromium.launch({ channel: 'chrome', headless: true }));
const fouten = [];
async function pagina(opties = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opties });
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.startsWith('/bijdragen/api/')) {
      const d = api(u.pathname.slice(15), u.searchParams, r.request().postDataJSON());
      return r.fulfill({ status: d ? 200 : 404, contentType: 'application/json', body: JSON.stringify(d ?? { fout: 'niet_gevonden' }) });
    }
    let f = join(SITE, 'dist', decodeURIComponent(u.pathname));
    try { if (statSync(f).isDirectory()) f = join(f, 'index.html'); return r.fulfill({ body: readFileSync(f), contentType: SOORT[extname(f)] ?? 'application/octet-stream', headers: BEVEILIGING }); } catch { return r.fulfill({ status: 404, body: '' }); }
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => fouten.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') fouten.push(m.text()); });
  p.open = async (id) => { await p.goto(`${BASIS}/bijdragen/bewerken/?tekst=${id}`); await p.waitForSelector('.vlak > *'); };
  p.md = async () => { await p.click('.bronknop'); const w = await p.inputValue('.bronvlak'); await p.click('.bronknop'); return w; };
  /** Cursor achteraan in een element van het tekstvlak. */
  p.cursor = async (sel, alles = false) => {
    await p.locator('.vlak').focus();
    await p.evaluate(([s, a]) => { const r = document.createRange(); r.selectNodeContents(document.querySelector(s)); if (!a) r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }, [sel, alles]);
    await p.waitForTimeout(80);
  };
  p.knop = (naam) => p.getByRole('button', { name: naam, exact: true });
  p.foto = async (naam) => { if (!beelden) return; for (const th of ['donker', 'licht']) { await p.evaluate((x) => { document.querySelector('meta[name=color-scheme]').content = x; }, th === 'licht' ? 'light' : 'dark'); await p.waitForTimeout(250); await p.screenshot({ path: join(beelden, `${naam}-${p.viewportSize().width}-${th}.png`) }); } await p.evaluate(() => { document.querySelector('meta[name=color-scheme]').content = 'dark'; }); };
  return p;
}
const stap = (s) => console.log(`- ${s}`);
const plak = (p, html, tekst = '') => p.evaluate(([h, t]) => {
  const d = new DataTransfer();
  if (h) d.setData('text/html', h);
  d.setData('text/plain', t);
  document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
}, [html, tekst]);

try {
  const p = await pagina();
  await p.open('gidsen/water');
  const begin = await p.md();
  assert.equal(begin, verbergTekeningen(ontleed(bestand('gidsen/water')).tekst).tekst.trim());
  assert.match(await p.innerText('.stand-regel'), /^Nog niets gewijzigd\.$/);
  assert.equal(await p.locator('.is-gewijzigd').count(), 0);
  await p.foto('leeg');

  stap('typen, vet, lijst en kop');
  await p.cursor('.vlak > h2 ~ p');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Kook het water ');
  await p.keyboard.press('ControlOrMeta+b');
  assert.equal(await p.knop('Vet').getAttribute('aria-pressed'), 'true');
  await p.keyboard.type('1 minuut');
  await p.keyboard.press('ControlOrMeta+b');
  await p.keyboard.type(' lang.');
  await p.keyboard.press('Enter');
  await p.keyboard.type('- eerste punt');
  await p.keyboard.press('Enter');
  await p.keyboard.type('tweede punt');
  await p.knop('Punt inspringen').click();
  await p.keyboard.press('Enter');
  await p.keyboard.press('Enter');
  await p.keyboard.press('Enter'); // twee keer op een leeg punt: uit de lijst
  await p.keyboard.type('## Nieuw deel');
  let md = await p.md();
  assert.ok(md.includes('Kook het water **1 minuut** lang.\n\n- eerste punt\n  - tweede punt\n\n## Nieuw deel'), md.slice(0, 1500));
  // De rest van de tekst is letterlijk gelijk gebleven.
  assert.equal(md.replace('Kook het water **1 minuut** lang.\n\n- eerste punt\n  - tweede punt\n\n## Nieuw deel\n\n', ''), begin);
  await p.waitForFunction(() => /^3 onderdelen gewijzigd\. Bewaard/.test(document.querySelector('.stand-regel').textContent));

  stap('link met venster');
  await p.cursor('.vlak h2.is-gewijzigd');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Zie de uitleg');
  await p.keyboard.press('Shift+Alt+ArrowLeft');
  await p.keyboard.press('ControlOrMeta+k');
  assert.equal(await p.inputValue('#link-tekst'), 'uitleg');
  await p.fill('#link-adres', 'javascript:alert(1)');
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('#venster[open]').count(), 1);
  await p.fill('#link-adres', 'www.who.int/nl');
  await p.keyboard.press('Enter');
  await p.waitForSelector('#venster:not([open])', { state: 'attached' });
  assert.ok((await p.md()).includes('Zie de [uitleg](https://www.who.int/nl)'));

  stap('plakken uit een website');
  await p.cursor('.vlak a[href="https://www.who.int/nl"]');
  await p.keyboard.press('End');
  await p.keyboard.press('Enter');
  await plak(p, '<h1 onclick="x()">Titel</h1><p style="color:red">Een <b>vet</b> <a href="javascript:x()">slecht</a> en <a href="https://a.be/">goed</a><img src=x onerror=alert(1)><script>window.kwaad=1</' + 'script></p><table><tr><td>A</td><td>B</td></tr><tr><td><p>1</p></td><td>2</td></tr></table>');
  md = await p.md();
  assert.ok(md.includes('## Titel\n\nEen **vet** slecht en [goed](https://a.be/)\n\n| A | B |\n| --- | --- |\n| 1 | 2 |'), md.slice(md.indexOf('Zie de'), md.indexOf('Zie de') + 400));
  assert.equal(await p.evaluate(() => window.kwaad), undefined);

  stap('tabel invoegen en vullen');
  await p.cursor('.vlak > h2 ~ p.is-gewijzigd');
  await p.keyboard.press('Enter');
  await p.knop('Tabel').click();
  await p.foto('tabelmenu');
  await p.keyboard.press('Enter'); // eerste punt van het menu
  await p.keyboard.type('Soort');
  await p.keyboard.press('Tab');
  await p.keyboard.type('a|b');
  await p.keyboard.press('Enter');
  await p.keyboard.type('onder');
  await p.knop('Tabel').click();
  await p.getByRole('menuitem', { name: 'Kolom ernaast' }).click();
  assert.ok((await p.md()).includes('| Soort | a\\|b | |\n| --- | --- | --- |\n| | onder | |\n| | | |'), (await p.md()).slice(0, 1800));
  await p.foto('gevuld');

  stap('toetsenbord: één tabstop, pijltjes, eruit met Tab');
  await p.knop('Ongedaan maken').focus();
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.evaluate(() => document.activeElement.ariaLabel), 'Opnieuw doen');
  await p.keyboard.press('End');
  assert.equal(await p.evaluate(() => document.activeElement.ariaLabel), 'Tabel');
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => document.activeElement.className), 'ganaar');
  await p.cursor('.vlak > p');
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => document.activeElement.closest('.vlak')), null);

  stap('concept blijft na herladen; daarna controle en terug');
  await p.waitForTimeout(600);
  const voor = await p.md();
  await p.reload();
  await p.waitForSelector('.vlak > *');
  assert.equal(await p.md(), voor);
  assert.match(await p.innerText('[data-status]'), /teruggezet/);
  await p.click('text=Controleren en vergelijken');
  assert.equal(await p.locator('.vergelijking').count(), 0); // eerst bron en uitleg
  await p.fill('[name=bron]', 'https://www.who.int/');
  await p.fill('[name=motivatie]', 'Duidelijker uitleg.');
  await p.click('text=Controleren en vergelijken');
  await p.waitForSelector('.vergelijking ins');
  assert.equal(laatste.proef.velden.tekst.trim(), voor);
  assert.equal(await p.locator('.vlak').isVisible(), false);
  await p.foto('controle');
  await p.goBack();
  assert.equal(await p.locator('.vlak').isVisible(), true);
  assert.equal(await p.md(), voor);

  stap('fout bij de knop, zonder het formulier te verlaten');
  await p.cursor('.vlak > p');
  await p.keyboard.type(' <b>x</b>');
  await p.click('text=Controleren en vergelijken');
  await p.waitForSelector('.zij .melding.gevaar >> text=HTML');
  await p.foto('fout');
  await p.click('text=Opnieuw beginnen');
  await p.click('#venster [data-venster-ja]');
  await p.waitForLoadState();
  await p.waitForSelector('.vlak > *');
  assert.equal(await p.md(), begin);

  stap('losse punten: eerste stappen en niet doen');
  await p.open('scenarios/aardbeving');
  for (const veld of ['stappen', 'niet']) {
    const li = p.locator(`#veld-${veld} li`), n = await li.count();
    assert.ok(n > 1, veld);
    await p.locator(`#veld-${veld}`).focus();
    await p.evaluate((v) => { const r = document.createRange(); r.selectNodeContents(document.querySelector(`#veld-${v}`).lastElementChild); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }, veld);
    await p.waitForTimeout(80);
    await p.keyboard.press('Enter');
    await p.keyboard.type('- Nog een punt.');
    assert.equal(await li.count(), n + 1);
  }
  await p.waitForFunction(() => /^2 onderdelen gewijzigd/.test(document.querySelector('.stand-regel').textContent));
  await p.foto('punten');
  await p.fill('[name=bron]', 'https://www.who.int/');
  await p.fill('[name=motivatie]', 'Er ontbrak een punt.');
  await p.click('text=Controleren en vergelijken');
  await p.waitForSelector('.vergelijking ins, .bij-knop:not([hidden])');
  assert.equal(laatste.proef.velden.stappen.at(-1), 'Nog een punt.');
  assert.equal(laatste.proef.velden.niet.at(-1), 'Nog een punt.');

  stap('tekst met tekeningen');
  await p.open('gidsen/koken-zonder-stroom');
  assert.ok(await p.locator('.tekening img').first().evaluate((x) => x.decode().then(() => x.naturalWidth > 0)));

  stap('telefoon');
  for (const width of [390, 320]) {
    const m = await pagina({ viewport: { width, height: 780 }, hasTouch: true, isMobile: true });
    await m.open('gidsen/water');
    assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `te breed op ${width}`);
    await m.foto('mobiel-boven');
    await m.evaluate(() => scrollTo(0, document.querySelector('.tekstbewerker').getBoundingClientRect().top + scrollY + 500));
    await m.waitForTimeout(150);
    const top = await m.evaluate(() => document.querySelector('.balk-links').getBoundingClientRect().top);
    assert.ok(Math.abs(top) < 2, `werkbalk blijft niet staan: ${top}`);
    await m.foto('mobiel-tekst');
    await m.evaluate(() => scrollTo(0, document.querySelector('.zij-velden').getBoundingClientRect().top + scrollY - 20));
    await m.waitForTimeout(150);
    await m.foto('mobiel-zij');
  }
  assert.deepEqual(fouten, []);
  console.log('Tekstbewerker werkt.');
} catch (e) {
  console.log('Meldingen in de browser:', fouten);
  throw e;
} finally { await browser.close(); }
