// @ts-nocheck: draait met node --test; de site zelf heeft geen typen van node nodig.
// ZIM-lezer, xz, sha256, kleuren en adressen van de bibliotheek. De ZIM-bestanden worden hier zelf gemaakt,
// volgens de beschrijving van het formaat, zodat de test zonder downloads werkt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { zstdCompressSync } from 'node:zlib';
import { BlobBron, normaliseer, volgLink, Zim, ZimFout } from '../src/lib/zim.ts';
import { xzUitpakken } from '../src/lib/xz.ts';
import { Sha256 } from '../src/lib/sha256.ts';
import { donker, kleurCss } from '../src/lib/donkerkleur.ts';
import { schoonSelector, schoonStijl } from '../src/lib/bibliotheek-artikel.ts';
import { leesDocumenten, naarHash, PAKKETTEN, uitHash } from '../src/lib/bibliotheek.ts';

const XZ = '/Td6WFoAAATm1rRGAgAhARYAAAB0L+Wj4BuYA69dACgbCCcPRoES3GXmb7wYxXXFlQKEjCtzL1fWG8Y/vB64/qBY5cRhLgutXLfK/py11rOpAgt6LGFtGMCqXQ+jsPMRaiSs6YzY7fh2X6ntsovY+UtKe0Uy5ZoKKi8Py5DzRdvX4T/eh2RpKZNu0K7B5mEaL38lNJkUdtqP8Gx4XTTgaO7Ifh/YhVqgRlb3e1R851mhel5fzGbSjZHuUlxAREw1Mz/QZnIMNWcIHmXCfI/U9kVXSr5K/OcfEPxddVrjstZQS4Gq85qCIMSU2651nUQ7h0FEpAF1kqJDwOd+arTW0hBTA7kJKf3N2Iuye5kvhPj2pMuhRu6IcDjPbP5Zelt6nRNZhlIhHkGMGpk9JfgaS49nib6J35eSMrEUIzNvBSsPGqJeENWBF6m8Xvbkskdmlqrl50dGTYERx+RrJkzM5RxdEDgVG18eyob3U62YXsuoTVCUsSXHC+tg8pb3FqjfrguSaQRj3d7kQwdJZAkZrayeROqR44+JFzzw+rkrngKJW4NSnNtid8xXv71rXTMN9Z0WzwEyyp5NgQENYIFVBM+bI5fDxbi4iB0CQlMHwbht5Q5dQxiXmFAH1PJueniQDziCugWEM7B/C7W3V3bP/V4Z0GEnW0CdpWDyr+KlGDmnmUH7pea3gfa8/3oiT/bQG4tfIISOnVdcZj1gYaHHASLK57BA2RbImqtcXVOoOMsZ9Jf4QNlJisT8DAESOxnt250vDW97vA97tYUFE/8ip4PIAPYvwQgJV/PgidSQA67r+5lb80im4qYjaMuN98kuR4hBZIqhsX4YUejERdItba1S/Zkr2txm5lMn3/srxmUNRMhXtXnoflUCDlK6Xx7j4TpLQ2ZmhKbPyQ4o45GSWmCgOGf2GOU60qi2jOIzdqkd/3SWt7LIuRu3WpFsPZG48dVMyCqu0lPgCRLGwDx7nfqlkktEZxmU/IZOwENYIx1NIN6ODasM9xUtD09u/ihdYSmCnB2UhxLWSbzLdRNH+H1ZJd1+66hoQt5cs3O3FEYhaVhzK+TggSBzkLm530gT4EGCtvPua6XN+L3+q4tlOGpnTo0L9rYVLJkjQHt1D/9JMW2PcraKCkrEuKPLtwe81FSfonK6EbBougBUylvc4Bp6sQ6/6a8ZbtuDhm//vCeegB4CQz/9Gt1b37t5gTCoFrj60mXj5yqVJj0gHADi32OIRk6r2hqhrXEgPugzB9buQCY3/anqWF0vBV8ZuIFHv2a3xXnf7agJypjoAAAAAHviAi+Mp0lmAAHLB5k3AACBuzbrscRn+wIAAAAABFla';
const XZ_TEKST = ('PlanB72 xz-proef. ' + Array.from({ length: 400 }, (_, i) => i * i).join(' ') + ' ').repeat(3);

type In = { ns: string; url: string; titel?: string; mime?: string; data?: string | Buffer; naar?: string };
/** Maakt een ZIM-bestand. `inpak`: 1 = niet ingepakt, 5 = zstd. */
function maakZim(ingangen: In[], o: { nieuw?: boolean; inpak?: 1 | 5; breed?: boolean; hoofd?: string } = {}) {
  const { nieuw = true, inpak = 5, breed = false } = o;
  const mimes = ['text/html', 'text/css', 'image/png', 'application/octet-stream+zimlisting'];
  const byte = (a: In, b: In, k: (x: In) => string) => Buffer.compare(Buffer.from(k(a)), Buffer.from(k(b)));
  const lijst = [...ingangen];
  if (nieuw) lijst.push({ ns: 'X', url: 'listing/titleOrdered/v1', mime: mimes[3], data: '' });
  lijst.sort((a, b) => byte(a, b, (x) => x.ns + x.url));
  const nr = new Map(lijst.map((x, i) => [x.ns + '/' + x.url, i]));
  const opTitel = lijst.map((_, i) => i).sort((a, b) => byte(lijst[a], lijst[b], (x) => x.ns + (x.titel ?? x.url)));
  const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
  const u64 = (n: number) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
  const blobs = lijst.filter((x) => x.naar === undefined);
  const cluster = (inhoud: Buffer[], soort: 1 | 5) => {
    const w = breed ? 8 : 4, enc = breed ? u64 : u32;
    let p = (inhoud.length + 1) * w;
    const kop = [enc(p)];
    for (const b of inhoud) kop.push(enc((p += b.length)));
    const alles = Buffer.concat([...kop, ...inhoud]);
    return Buffer.concat([Buffer.from([soort | (breed ? 16 : 0)]), soort === 5 ? zstdCompressSync(alles) : alles]);
  };
  // Cluster 0: gewone inhoud. Cluster 1: de titellijst, niet ingepakt.
  const gewoon = blobs.filter((x) => x.mime !== mimes[3]);
  const v1 = Buffer.concat(opTitel.filter((i) => lijst[i].ns === 'C' && (lijst[i].naar !== undefined || (lijst[i].mime ?? 'text/html') === 'text/html')).map(u32));
  const clusters = [cluster(gewoon.map((x) => Buffer.from(x.data ?? '')), inpak), ...(nieuw ? [cluster([v1], 1)] : [])];
  const dirents = lijst.map((x) => {
    const staart = Buffer.from(`${x.url}\0${x.titel ?? ''}\0`);
    const kop = Buffer.alloc(4);
    if (x.naar !== undefined) { kop.writeUInt16LE(0xffff); kop[3] = x.ns.charCodeAt(0); return Buffer.concat([kop, u32(0), u32(nr.get(x.naar)!), staart]); }
    kop.writeUInt16LE(mimes.indexOf(x.mime ?? 'text/html')); kop[3] = x.ns.charCodeAt(0);
    const isLijst = x.mime === mimes[3];
    return Buffer.concat([kop, u32(0), u32(isLijst ? 1 : 0), u32(isLijst ? 0 : gewoon.indexOf(x)), staart]);
  });
  const mimeDeel = Buffer.from(mimes.join('\0') + '\0\0');
  let p = 80 + mimeDeel.length;
  const zet = (delen: Buffer[]) => delen.map((d) => { const b = p; p += d.length; return b; });
  const direntPos = zet(dirents);
  const padPos = p; p += lijst.length * 8;
  const titelPos = p; p += lijst.length * 4;
  const clusterPos = zet(clusters);
  const clusterLijst = p; p += clusters.length * 8;
  const kop = Buffer.alloc(80);
  kop.writeUInt32LE(0x044d495a, 0); kop.writeUInt16LE(nieuw || breed ? 6 : 5, 4); kop.writeUInt16LE(nieuw ? 1 : 0, 6);
  kop.fill(7, 8, 24); kop.writeUInt32LE(lijst.length, 24); kop.writeUInt32LE(clusters.length, 28);
  kop.writeBigUInt64LE(BigInt(padPos), 32); kop.writeBigUInt64LE(BigInt(titelPos), 40); kop.writeBigUInt64LE(BigInt(clusterLijst), 48); kop.writeBigUInt64LE(80n, 56);
  kop.writeUInt32LE(o.hoofd ? nr.get(o.hoofd)! : 0xffffffff, 64); kop.writeUInt32LE(0xffffffff, 68); kop.writeBigUInt64LE(BigInt(p), 72);
  const zonder = Buffer.concat([kop, mimeDeel, ...dirents, ...direntPos.length ? [Buffer.concat(direntPos.map(u64))] : [], Buffer.concat(opTitel.map(u32)), ...clusters, Buffer.concat(clusterPos.map(u64))]);
  return Buffer.concat([zonder, createHash('md5').update(zonder).digest()]);
}
const open = (b: Buffer) => Zim.open(new BlobBron([new Blob([b])]));
const tekst = (b: Uint8Array) => new TextDecoder().decode(b);

const STEDEN: In[] = [
  { ns: 'C', url: 'Éclair', data: '<p>gebak</p>' }, { ns: 'C', url: 'Eclairage', data: 'licht' }, { ns: 'C', url: 'eclatant', data: 'x' },
  { ns: 'C', url: 'Straße', data: 'weg' }, { ns: 'C', url: 'Strasse_(Ort)', titel: 'Strasse (Ort)', data: 'plaats' },
  { ns: 'C', url: 'Slag_bij_Waterloo', titel: 'Slag bij Waterloo', data: '1815' }, { ns: 'C', url: 'Waterloo', data: 'stad' }, { ns: 'C', url: 'Water', data: 'H2O' },
  { ns: 'C', url: 'WATERLOO', naar: 'C/Waterloo' }, { ns: 'C', url: 'Hartmassage', naar: 'C/Reanimatie' }, { ns: 'C', url: 'Reanimatie', data: 'duwen' },
  { ns: 'C', url: '_mw_/stijl.css', mime: 'text/css', data: 'a{}' },
  { ns: 'M', url: 'Title', data: 'Proef' }, { ns: 'W', url: 'mainPage', naar: 'C/Water' },
];

for (const [naam, o] of Object.entries({ zstd: { inpak: 5 }, los: { inpak: 1 }, '64-bits': { breed: true } } as const)) {
  test(`nieuw formaat, ${naam}`, async () => {
    const z = await open(maakZim(STEDEN, o));
    assert.equal(await z.metadata('Title'), 'Proef');
    assert.equal((await z.hoofdpagina())?.pad, 'Water');
    assert.equal(tekst((await z.lees((await z.zoekPad('Slag_bij_Waterloo'))!)).data), '1815');
    const om = await z.lees((await z.zoekPad('Hartmassage'))!);
    assert.equal(tekst(om.data), 'duwen');
    assert.equal(om.ingang.titel, 'Reanimatie');
    assert.equal(await z.zoekPad('Bestaat niet'), null);
    assert.equal(z.titels, 11);
  });
}

test('zoeken: accenten, hoofdletters, ß, synoniemen en woorden midden in de titel', async () => {
  const z = await open(maakZim(STEDEN));
  const titels = async (q: string) => (await z.zoek(q)).map((x) => x.ingang.titel);
  assert.deepEqual(await titels('ECLAIR'), ['Éclair', 'Eclairage']);
  assert.deepEqual(await titels('strasse'), ['Straße', 'Strasse (Ort)']);
  assert.deepEqual(await titels('waterloo'), ['Waterloo', 'Slag bij Waterloo']);
  assert.deepEqual(await titels('waterloo slag'), ['Slag bij Waterloo']);
  const [h] = await z.zoek('hartmas');
  assert.equal(h.doel.titel, 'Reanimatie');
  assert.deepEqual(await titels('   '), []);
  assert.deepEqual(await titels('zzz'), []);
});

test('zoeken in een grote lijst vindt hetzelfde als alles nalopen', async () => {
  const letters = 'aàäbBcçdDeéèEÉfiïnñoöOœsßuüU -';
  const kies = (n: number) => [...letters][randomBytes(1)[0] % [...letters].length] + (n > 1 ? kies(n - 1) : '');
  const namen = [...new Set(Array.from({ length: 4000 }, () => kies(1 + (randomBytes(1)[0] % 7)).trim()).filter(Boolean))];
  const z = await open(maakZim(namen.map((url) => ({ ns: 'C', url, data: url }))));
  for (const q of ['a', 'be', 'oe', 'ss', 'éé', 'se', 'cou', 'nas', 'E e', 'b-']) {
    const verwacht = namen.filter((n) => normaliseer(n).startsWith(normaliseer(q))).sort();
    const nummers: number[] = await (z as any).opBegin(normaliseer(q), 1e6);
    const gevonden = (await Promise.all(nummers.map(async (i) => (await z.bladeren(i, 1))[0].titel))).sort();
    assert.deepEqual(gevonden, verwacht, q);
  }
});

test('oud formaat met naamruimten', async () => {
  const z = await open(maakZim([
    { ns: 'A', url: 'Huis.html', titel: 'Huis', data: 'h' }, { ns: 'A', url: 'Boom.html', titel: 'Boom', data: 'b' },
    { ns: 'I', url: 'huis.png', mime: 'image/png', data: 'p' }, { ns: 'M', url: 'Title', data: 'Oud' },
  ], { nieuw: false, hoofd: 'A/Boom.html' }));
  assert.equal((await z.hoofdpagina())?.pad, 'A/Boom.html');
  assert.equal(z.titels, 2);
  assert.deepEqual((await z.zoek('hu')).map((x) => x.ingang.pad), ['A/Huis.html']);
  assert.equal(volgLink('A/Huis.html', '../I/huis.png')?.pad, 'I/huis.png');
  assert.equal(tekst((await z.lees((await z.zoekPad('I/huis.png'))!)).data), 'p');
  assert.equal((await z.willekeurig())?.mime, 'text/html');
});

test('in delen geknipt bestand (FAT32-stick), afgekapt bestand en geen ZIM', async () => {
  const b = maakZim(STEDEN);
  const z = await Zim.open(new BlobBron([new Blob([b.subarray(0, 100)]), new Blob([b.subarray(100, 333)]), new Blob([b.subarray(333)])]));
  assert.equal(tekst((await z.lees((await z.zoekPad('Water'))!)).data), 'H2O');
  await assert.rejects(open(b.subarray(0, b.length - 20)), (e: ZimFout) => e.soort === 'afgekapt');
  await assert.rejects(open(Buffer.alloc(200)), (e: ZimFout) => e.soort === 'geen-zim');
});

test('plaatsen voorbij 4 GB', async () => {
  // Een bron van 6 GB die alleen op de gevraagde plaatsen iets bevat: alles schuift 5 GB op.
  const b = maakZim(STEDEN, { inpak: 1 });
  const V = 5 * 1024 ** 3;
  const k = Buffer.from(b.subarray(0, 80));
  for (const p of [32, 40, 48, 56, 72]) k.writeBigUInt64LE(k.readBigUInt64LE(p) + BigInt(V), p);
  const rest = Buffer.from(b);
  const padPos = Number(b.readBigUInt64LE(32)), n = b.readUInt32LE(24), cPos = Number(b.readBigUInt64LE(48)), c = b.readUInt32LE(28);
  for (let i = 0; i < n; i++) rest.writeBigUInt64LE(rest.readBigUInt64LE(padPos + i * 8) + BigInt(V), padPos + i * 8);
  for (let i = 0; i < c; i++) rest.writeBigUInt64LE(rest.readBigUInt64LE(cPos + i * 8) + BigInt(V), cPos + i * 8);
  const z = await Zim.open({
    grootte: V + b.length,
    async lees(begin, lengte) {
      const uit = new Uint8Array(lengte);
      if (begin < 80) uit.set(k.subarray(begin, begin + lengte));
      if (begin + lengte > V) uit.set(rest.subarray(Math.max(0, begin - V), begin + lengte - V), Math.max(0, V - begin));
      return uit;
    },
  });
  assert.equal(tekst((await z.lees((await z.zoekPad('Waterloo'))!)).data), 'stad');
  assert.equal((await z.zoek('waterl')).length, 2);
});

test('xz', () => {
  assert.equal(tekst(xzUitpakken(Buffer.from(XZ, 'base64'))), XZ_TEKST);
  assert.throws(() => xzUitpakken(Buffer.from(XZ, 'base64').subarray(0, 400)));
});

test('sha256 in stukken, ook na bewaren van de tussenstand', () => {
  assert.equal(new Sha256().hex(), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(new Sha256().voegToe(Buffer.from('abc')).hex(), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  for (const n of [1, 55, 56, 63, 64, 65, 119, 120, 128, 100_003]) {
    const b = randomBytes(n);
    const goed = createHash('sha256').update(b).digest('hex');
    let s = new Sha256();
    const eerst = Math.floor(n / 2 / 64) * 64;
    s.voegToe(b.subarray(0, eerst));
    s = Sha256.van(JSON.parse(JSON.stringify(s.toestand())));
    for (let i = eerst; i < n; i += 37) s.voegToe(b.subarray(i, Math.min(n, i + 37)));
    assert.equal(s.hex(), goed, String(n));
  }
});

test('links', () => {
  assert.deepEqual(volgLink('Reanimatie', 'Ademhaling_(mens)#Longen'), { pad: 'Ademhaling_(mens)', anker: 'Longen' });
  assert.deepEqual(volgLink('Reanimatie', './_mw_/a.css'), { pad: '_mw_/a.css', anker: '' });
  assert.deepEqual(volgLink('AC/DC', '../Belgi%C3%AB'), { pad: 'België', anker: '' });
  assert.deepEqual(volgLink('Wat?', '#x'), { pad: 'Wat?', anker: 'x' });
  assert.equal(volgLink('A', 'https://example.org/'), null);
  assert.equal(volgLink('A', '//example.org/'), null);
  assert.equal(volgLink('A', 'javascript:alert(1)'), null);
  for (const plek of [{ pak: 'wikipedia_nl_top_mini', pad: 'AC/DC', anker: 'a/b' }, { pak: 'x', pad: '100%_wol', anker: '' }, { pak: 'x', pad: '', anker: '' }]) {
    assert.deepEqual(uitHash(naarHash(plek.pak, plek.pad, plek.anker)), plek);
  }
  assert.equal(uitHash('#inhoud'), null);
});

test('stijlen: niets naar buiten, html en body vervangen, kleuren voor donker', () => {
  const s = schoonStijl('@import url(https://x.example/a.css); @font-face{src:url(f.woff)} .a{background:url("https://x.example/p.png") #fff;color:#000} /* c */ .b{background:url(in.png)}', (u) => (u === 'in.png' ? 'blob:x' : null));
  assert.ok(!s.includes('x.example') && !s.includes('font-face') && !s.includes('@import'));
  assert.ok(s.includes('url("blob:x")'));
  assert.match(s, /color:light-dark\(#000, #[0-9a-f]{6}\)/);
  assert.equal(schoonSelector('html.x body > a, :root .body-tekst, tbody'), '.zim-html.x .zim-body > a, .zim-html .body-tekst, tbody');
  const css = kleurCss('#abc a:hover, .red { border: 1px solid red; width: 3px; --x: #fff; background: url("a#fff.png") }');
  assert.ok(css.startsWith('#abc a:hover, .red {'));
  assert.ok(css.includes('width: 3px') && css.includes('url("a#fff.png")'));
  assert.equal(kleurCss('background:#FFF !important;color:#fff'), `background:light-dark(#fff, var(--bg)) !important;color:light-dark(#fff, ${donker('#fff')})`);
  assert.match(css, /solid light-dark\(red, #[0-9a-f]{6}\)/);
});

test('contrast blijft na omzetting voldoende', () => {
  const hel = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a: string, b: string) => { const [x, y] = [hel(a), hel(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [voor, achter] of [['#202122', '#ffffff'], ['#54595d', '#f8f9fa'], ['#0645ad', '#ffffff'], ['#3366cc', '#eaecf0'], ['#ffffff', '#b32424'], ['#000000', '#ffe4b5'], ['#0000ff', '#ffffff']]) {
    assert.ok(contrast(donker(voor)!, donker(achter)!) >= 4.5, `${voor} op ${achter}: ${contrast(donker(voor)!, donker(achter)!).toFixed(2)}`);
  }
  assert.equal(donker('niets'), null);
});

test('documentenlijst van een pdf-verzameling', () => {
  const d = leesDocumenten(`var DATABASE = [\n{'_id': '00000', 'ti': 'It\\'s, a [test]', 'dsc': "say \\"hi\\"", 'aut': '', 'fp': ['Water (1).pdf', 'b.pdf']},\n{'_id': '1', 'ti': '', 'fp': ['c.pdf']},\n{'ti': 'leeg', 'fp': []},\n];`);
  assert.deepEqual(d, [
    { titel: "It's, a [test]", uitleg: 'say "hi"', auteur: '', paden: ['files/Water (1).pdf', 'files/b.pdf'] },
    { titel: 'c.pdf', uitleg: '', auteur: '', paden: ['files/c.pdf'] },
  ]);
});

test('catalogus: per taal één aanbevolen pakket, overal een licentie en een controlesom', () => {
  for (const taal of ['nl', 'fr', 'de', 'en']) {
    const a = PAKKETTEN.filter((p) => p.taal === taal && p.aanbevolen);
    assert.equal(a.length, 1);
    assert.ok(a[0].bytes < 400e6);
  }
  for (const p of PAKKETTEN) {
    assert.match(p.sha256, /^[0-9a-f]{64}$/);
    assert.match(p.licentie, /^(CC BY(-NC)?-SA [34]\.0|Public domain)$/);
    assert.ok(p.bestand.startsWith(p.id + '_') && p.bestand.endsWith('.zim'));
    assert.ok(p.extern || p.bytes <= 8e9);
  }
});
