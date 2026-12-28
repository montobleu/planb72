// De visuele bewerker leest en schrijft Markdown: wat je niet aanraakt, blijft letterlijk staan.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { netjes, ontleed, verbergTekeningen } from '../public/bijdragen/tekst.js';
import { blokTekst, lees, schrijf } from '../src/tekstbewerker/markdown.js';
import { schema } from '../src/tekstbewerker/schema.js';

const MAP = new URL('../src/content/', import.meta.url);
const teksten = readdirSync(MAP, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.md'))
  .map((f) => ({ f, md: netjes(verbergTekeningen(ontleed(readFileSync(new URL(f, MAP), 'utf8')).tekst).tekst) }));

test('alle teksten: openen en bewaren verandert niets, en een aangeraakt blok wordt geschreven zoals het er stond', () => {
  assert.ok(teksten.length > 500);
  const anders: string[] = [];
  for (const { f, md } of teksten) {
    const { doc, herkomst } = lees(md);
    doc.check();
    assert.equal(schrijf(doc, herkomst), md, f);
    doc.forEach((k) => {
      assert.notEqual(k.type.name, 'ruw', `${f}: niet te bewerken`);
      const s = blokTekst(k, { ...herkomst, bron: new WeakMap() });
      if (s !== herkomst.bron.get(k)) anders.push(`${f}:\n${herkomst.bron.get(k)?.slice(0, 400)}\n---\n${s.slice(0, 400)}`);
    });
  }
  assert.deepEqual(anders, []);
});

const N = schema.nodes, M = schema.marks;
const p = (...x: any[]) => N.alinea.create(null, x.map((y) => (typeof y === 'string' ? schema.text(y) : y)));
const vet = (s: string) => schema.text(s, [M.vet.create()]);
const link = (s: string, href: string) => schema.text(s, [M.link.create({ href })]);

test('schrijven: alleen vluchtstrepen waar het moet, spaties buiten het vet', () => {
  assert.equal(blokTekst(p('5 * 3 = 15 en a_b')), '5 * 3 = 15 en a_b');
  assert.equal(blokTekst(p('*let op* en [x](y)')), '\\*let op\\* en \\[x\\](y)');
  assert.equal(blokTekst(p('1. geen lijst')), '1\\. geen lijst');
  assert.equal(blokTekst(p('# geen kop')), '\\# geen kop');
  assert.equal(blokTekst(p('Kook ', vet('5 minuten '), 'lang.')), 'Kook **5 minuten** lang.');
  assert.equal(blokTekst(p('Bron: ', link('CDC', 'https://www.cdc.gov/'), '  ')), 'Bron: [CDC](https://www.cdc.gov/)');
  assert.equal(blokTekst(p()), '');
});

test('één woord wijzigen raakt alleen dat blok', () => {
  const md = '\nEen *oude* schrijfwijze met __vet__.\n\n* sterretjes\n* als lijst\n\n## Kop\n\nLaatste alinea.\n';
  const { doc, herkomst } = lees(md);
  const nieuw = doc.copy(doc.content.replaceChild(3, p('Nieuwe laatste alinea.')));
  assert.equal(schrijf(nieuw, herkomst), md.replace('Laatste', 'Nieuwe laatste'));
});

test('tabel: een gewijzigde cel laat de andere rijen en de streep staan', () => {
  const md = '\n| A | B |\n|---|:-:|\n|x|  y |\n| p | q |\n';
  const { doc, herkomst } = lees(md);
  const tabel = doc.child(0), rij = tabel.child(2);
  const cel = rij.child(1).copy(rij.child(1).content.replaceChild(0, p('a | b')));
  const nieuw = doc.copy(doc.content.replaceChild(0, tabel.copy(tabel.content.replaceChild(2, rij.copy(rij.content.replaceChild(1, cel))))));
  assert.equal(schrijf(nieuw, herkomst), '\n| A | B |\n|---|:-:|\n|x|  y |\n| p | a \\| b |\n');
});

test('wat de bewerker niet kent, blijft letterlijk staan', () => {
  const md = '\n```\ncode\n```\n\nTekst\n\n---\n\nEen![beeld](https://x.be/a.png)\n';
  const { doc, herkomst } = lees(md);
  assert.deepEqual([0, 1, 2, 3].map((i) => doc.child(i).type.name), ['ruw', 'alinea', 'ruw', 'ruw']);
  assert.equal(schrijf(doc, herkomst), md);
});
