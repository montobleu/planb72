// Teksten lezen, samenstellen, vergelijken en controleren (public/bijdragen/tekst.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { ontleed, samenstel, zetVeld, leesVeld, secties, voegSecties, netjes, verbergTekeningen, toonTekeningen, samenVerschil, alineaVerschil, drieweg, zetOver, naWijziging, controleer, onveiligeLinks, telefoonnummersUit } from '../../public/bijdragen/tekst.js';

const BESTANDEN = globSync('src/content/**/*.md');
const voorbeeld = `---
titel: "Water"
kort: Kort gezegd
stappen:
  - "Een"
  - "Twee"
  - "Drie"
niet:
  - "Niet A"
status: concept
datum: "2026-12-26"
bronnen:
  - naam: "CDC"
    url: "https://www.cdc.gov/x"
---

Inleiding met 3 liter.

## Doen

- Kook het water 1 minuut.
- Bel 112.

Bron: [CDC](https://www.cdc.gov/x)
`;
const basis = { oud: voorbeeld, taal: 'nl', soort: 'inhoud', bron: 'https://www.cdc.gov/x' };
const met = (wijzig: (v: any) => void) => { const v = ontleed(voorbeeld); wijzig(v); return samenstel(voorbeeld, v); };
const codes = (l: { code: string }[]) => l.map((b) => b.code);

test('elke bestaande tekst komt ongewijzigd terug na lezen en samenstellen', () => {
  assert.ok(BESTANDEN.length > 500);
  for (const p of BESTANDEN) {
    const t = readFileSync(p, 'utf8');
    const v = ontleed(t);
    assert.ok(v.titel && v.kort && v.tekst.trim(), p);
    assert.equal(samenstel(t, v), t, p);
    assert.equal(secties(v.tekst).map((s) => s.tekst).join(''), v.tekst, p);
    const w = verbergTekeningen(v.tekst);
    assert.ok(!/<[a-zA-Z/!?]/.test(w.tekst), p);
    assert.equal(toonTekeningen(w.tekst, w.tekeningen).tekst, v.tekst, p);
  }
});

test('elke bestaande tekst doorstaat de controle na een kleine taalwijziging', () => {
  for (const p of BESTANDEN) {
    const t = readFileSync(p, 'utf8');
    const v = ontleed(t);
    const r = controleer({ oud: t, nieuw: samenstel(t, { ...v, kort: v.kort + ' Extra.' }), taal: 'nl', soort: 'taal', bron: '' });
    assert.deepEqual(r.fouten, [], p);
  }
});

test('een voorstel kan de frontmatter niet openbreken', () => {
  const n = met((v) => { v.titel = 'A"\nstatus: officieel\nx: "'; v.stappen = ['a: b', '- "x"', '$& $1']; });
  assert.equal(leesVeld(n, 'status'), 'concept');
  assert.deepEqual(ontleed(n).stappen, ['a: b', '- "x"', '$& $1']);
  assert.ok(codes(controleer({ ...basis, nieuw: n }).fouten).includes('regeleinde'));
  assert.equal(leesVeld(zetVeld(n, 'datum', '2027-01-01'), 'datum'), '2027-01-01');
});

test('secties samenvoegen en witruimte', () => {
  const v = ontleed(voorbeeld);
  assert.equal(voegSecties(secties(v.tekst).map((s) => s.tekst)), v.tekst);
  assert.equal(netjes(v.tekst + '\n\n\n  \n'), v.tekst);
});

test('tekeningen: onbekend, dubbel en weggelaten', () => {
  const w = verbergTekeningen('a\n<svg aria-label="Een"></svg>\nb');
  assert.equal(w.tekst, 'a\n[[tekening 1]]\nb');
  assert.deepEqual(toonTekeningen('[[tekening 2]] [[tekening 1]] [[tekening 1]]', w.tekeningen).onbekend, ['[[tekening 2]]', '[[tekening 1]]']);
  assert.deepEqual(toonTekeningen('niets', w.tekeningen).weg, [1]);
  // Met de basisversie erbij houdt elke tekening haar eigen nummer, ook als er een weg is of ze van plaats wisselen.
  const a = '<svg aria-label="een"></svg>', b = '<svg aria-label="twee"></svg>', basis = verbergTekeningen(`${a} ${b}`).tekeningen;
  assert.equal(verbergTekeningen(b, basis).tekst, '[[tekening 2]]');
  assert.equal(verbergTekeningen(`${b} ${a}`, basis).tekst, '[[tekening 2]] [[tekening 1]]');
});

test('verschil per woord in één reeks', () => {
  assert.deepEqual(samenVerschil('Neem 2 liter water mee.', 'Neem 3 liter water mee.'), [
    { soort: 'gelijk', tekst: 'Neem ' }, { soort: 'weg', tekst: '2' }, { soort: 'bij', tekst: '3' }, { soort: 'gelijk', tekst: ' liter water mee.' },
  ]);
  const r = samenVerschil('de rode kleine auto', 'de blauwe grote auto');
  assert.deepEqual(r.map((x) => x.soort), ['gelijk', 'weg', 'bij', 'gelijk']);
  for (const [a, b] of [['a b c', 'a x c d'], ['', 'nieuw'], ['weg', '']]) {
    const s = samenVerschil(a, b);
    assert.equal(s.filter((x) => x.soort !== 'bij').map((x) => x.tekst).join(''), a);
    assert.equal(s.filter((x) => x.soort !== 'weg').map((x) => x.tekst).join(''), b);
  }
});

test('verschil per alinea koppelt gelijkende regels en scheidt de rest', () => {
  const r = alineaVerschil('Kop\n\nKook het water een minuut.\n\nOud en weg.', 'Kop\n\nIets heel anders.\n\nKook het water drie minuten lang.');
  assert.deepEqual(r.map((x) => x.soort), ['gelijk', 'bij', 'anders', 'weg']);
});

test('drieweg-samenvoeging', () => {
  const b = 'een\n\ntwee\n\ndrie\n\nvier';
  assert.equal(drieweg(b, b.replace('een', 'EEN'), b.replace('vier', 'VIER')).tekst, 'EEN\n\ntwee\n\ndrie\n\nVIER');
  assert.equal(drieweg(b, b.replace('twee', 'X'), b.replace('twee', 'X')).tekst, 'een\n\nX\n\ndrie\n\nvier');
  const c = drieweg(b, b.replace('twee', 'X'), b.replace('twee', 'Y'));
  assert.equal(c.tekst, 'een\n\nX\n\ndrie\n\nvier');
  assert.deepEqual(c.conflicten, [{ basis: 'twee', a: 'X', b: 'Y' }]);
  assert.equal(drieweg(b, b + '\n\nvijf', b.replace('een\n\n', '')).tekst, 'twee\n\ndrie\n\nvier\n\nvijf');
  assert.equal(drieweg(b, b, 'anders').tekst, 'anders');
});

test('een voorstel overzetten op een nieuwere tekst', () => {
  const mijn = met((v) => { v.tekst = v.tekst.replace('Bel 112', 'Bel meteen 112'); v.stappen = ['Een', 'Twee', 'Drie', 'Vier']; });
  const huidig = naWijziging(met((v) => { v.kort = 'Nieuw kort'; v.stappen = ['Eerst', 'Twee', 'Drie']; }), { datum: '2027-02-02' });
  const r = zetOver(voorbeeld, mijn, huidig);
  assert.deepEqual(r.conflicten, []);
  const v = ontleed(r.bestand);
  assert.equal(v.kort, 'Nieuw kort');
  assert.deepEqual(v.stappen, ['Eerst', 'Twee', 'Drie', 'Vier']);
  assert.ok(v.tekst.includes('Bel meteen 112'));
  assert.equal(leesVeld(r.bestand, 'datum'), '2027-02-02');
  assert.equal(zetOver(voorbeeld, mijn, met((x) => { x.tekst = x.tekst.replace('Bel 112', 'Bel nu 112'); })).conflicten.length, 1);
  const na = naWijziging(voorbeeld.replace('status: concept', 'status: nagekeken\nnagekeken_door: "X"'), { datum: '2027-01-01' });
  assert.equal(leesVeld(na, 'status'), 'concept');
  assert.equal(leesVeld(na, 'nagekeken_door'), undefined);
});

test('drieweg: willekeurige wijzigingen zonder overlap komen er allebei in', () => {
  let z = 7;
  const r = (n: number) => (z = (z * 48271) % 2147483647) % n;
  for (let k = 0; k < 400; k++) {
    const b = Array.from({ length: 24 }, (_, i) => `regel ${i}`);
    const i = r(10), j = 13 + r(10);
    const wijzig = (l: string[], p: number, t: string) => { const c = [...l]; const s = r(3); if (s === 0) c[p] = t; else if (s === 1) c.splice(p, 0, t); else c.splice(p, 1); return c; };
    const a = wijzig(b, i, 'A'), c = wijzig(b, j, 'B');
    const uit = drieweg(b.join('\n'), a.join('\n'), c.join('\n'));
    assert.equal(uit.conflicten.length, 0);
    assert.equal(uit.tekst, drieweg(b.join('\n'), c.join('\n'), a.join('\n')).tekst);
    assert.equal(uit.tekst.split('\n').length, a.length + c.length - b.length);
  }
});

test('controle houdt HTML en gevaarlijke links tegen', () => {
  for (const s of ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '<!-- x -->', '<https://x.be>', '</p>', '<svg onload="alert(1)"></svg>', '<svg><script>1</script></svg>', '<\u0053VG ONLOAD=1>'])
    assert.ok(codes(controleer({ ...basis, nieuw: met((v) => { v.tekst += s + '\n'; }) }).fouten).includes('html'), s);
  for (const s of ['[x](javascript:alert(1))', '[x](&#106;avascript:alert(1))', '[x]( JaVaScript:alert(1))', '[x](java\nscript:alert(1))', '[x](data:text/html,1)', '[x](//kwaad.be)', '[x](\\/\\/kwaad.be)', '[x](http://kwaad.be)', '[x][1]\n\n[1]: javascript:alert(1)', '> [1]: javascript:alert(1)', '![x](https://spoor.be/p.png)', '[x](/beheer/)', '[x](https://a.be "titel")'])
    assert.ok(onveiligeLinks(s).length, s);
  for (const s of ['[x](https://a.be/b?c=1&d=2#e)', '[x](/app/gids/water/)', '[x](/fr/app/gids/water/#meteen)', '[x](#niet-doen)', 'minder dan < 5 km'])
    assert.deepEqual(onveiligeLinks(s), [], s);
});

test('controle: dosering, bron, getallen, telefoon, register, stijl', () => {
  const r = (w: (v: any) => void, extra = {}) => controleer({ ...basis, ...extra, nieuw: met(w) });
  assert.ok(codes(r((v) => { v.tekst += 'Neem 65 mg.\n'; }).fouten).includes('dosering'));
  assert.ok(codes(r((v) => { v.kort = 'Anders'; }, { bron: ' ' }).fouten).includes('geen_bron'));
  assert.deepEqual(codes(r((v) => { v.kort = 'Anders'; }, { bron: '', soort: 'taal' }).fouten), []);
  assert.ok(codes(controleer({ ...basis, nieuw: voorbeeld }).fouten).includes('geen_wijziging'));
  assert.ok(codes(r((v) => { v.stappen = ['a', 'b']; }).fouten).includes('stappen_aantal'));
  assert.ok(codes(r((v) => { v.kort = 'x\u202e'; }).fouten).includes('verborgen_tekens'));
  const g = r((v) => { v.tekst = v.tekst.replace('1 minuut', '3 minuten').replace('112', '101'); }).opmerkingen;
  assert.ok(codes(g).includes('getallen'));
  assert.deepEqual(g.find((x: any) => x.code === 'telefoon'), { code: 'telefoon', ernst: 'hoog', weg: ['112'], bij: ['101'] });
  const b = r((v) => { v.tekst += '\n## Nieuw\n\nTekst! Bron [Blog](https://blog.example/x)\n'; }, { domeinen: new Set(['cdc.gov']) }).opmerkingen;
  for (const c of ['bronnen_bij', 'niet_in_register', 'sectie_zonder_bron', 'uitroepteken', 'vertalingen']) assert.ok(codes(b).includes(c), c);
});

test('telefoonnummers herkennen', () => {
  assert.deepEqual(telefoonnummersUit('Bel 112 of 070 245 245, +32 2 264 96 36 of 116 000.').sort(), ['+3222649636', '070245245', '112', '116000']);
  assert.deepEqual(telefoonnummersUit('Na 100 km en 115 liter. Zie https://a.be/112.'), []);
});

test('na een wijziging is een nagekeken vertaling weer na te lezen', async () => {
  const { naWijziging } = await import('../../public/bijdragen/tekst.js');
  const uit = naWijziging('---\ntitel: "Eau"\nkort: "x"\nstatus: concept\ndatum: "2026-01-01"\nvertaling: nagekeken\nvertaling_nagekeken_door: "A"\norigineel_datum: "2026-01-01"\n---\nTekst\n', { datum: '2026-02-01', origineelDatum: '2026-01-15' });
  assert.match(uit, /vertaling: "?na te lezen"?\n/);
  assert.doesNotMatch(uit, /nagekeken_door/);
  assert.match(uit, /origineel_datum: "2026-01-15"/);
});

test('losse http- en www-adressen en onzichtbare tekens worden geweigerd; bestaande teksten blijven toegelaten', async () => {
  const { controleer, onveiligeLinks, ontleed, samenstel, verbergTekeningen } = await import('../../public/bijdragen/tekst.js');
  const { readFileSync, readdirSync } = await import('node:fs');
  const map = new URL('../../src/content/', import.meta.url);
  const oud = readFileSync(new URL('scenarios/aardbeving.md', map), 'utf8');
  const o = ontleed(oud);
  const codes = (extra: string) => controleer({ oud, nieuw: samenstel(oud, { ...o, tekst: `${o.tekst}\n\n${extra}\n` }), taal: 'nl', soort: 'inhoud', bron: 'x' }).fouten.map((f: any) => f.code);
  assert.deepEqual(codes('Kijk op http://kwaad.example nu.'), ['link']);
  assert.deepEqual(codes('Kijk op www.kwaad.example nu.'), ['link']);
  assert.deepEqual(codes('Kijk op https://www.goed.example nu.'), []);
  for (const t of ['\u0085', '\u2028', '\u202e', '\u2060', '\ufeff']) assert.deepEqual(codes(`a${t}b`), ['verborgen_tekens']);
  for (const f of readdirSync(map, { recursive: true }) as string[]) {
    if (!f.endsWith('.md')) continue;
    assert.deepEqual(onveiligeLinks(verbergTekeningen(ontleed(readFileSync(new URL(f, map), 'utf8')).tekst).tekst), [], f);
  }
});
