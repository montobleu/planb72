// Koppelcode en berichten van /app/nabij/. Draaien: node --test tests/nabij.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_BESTAND, leesBericht, nieuwId, schoneBestandsnaam, schoon } from '../src/lib/nabij-berichten.ts';
import { naarSdp, pakIn, pakUit, SignaalFout, uitSdp } from '../src/lib/nabij-signaal.ts';
import { qrMatrix } from '../src/lib/qr.ts';

// Echte beschrijvingen: Chrome 159 met verborgen adres, Chrome met cameratoestemming, Firefox (lange ufrag/pwd).
const kop = 'v=0\r\no=- 5926353371752175818 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\na=extmap-allow-mixed\r\na=msid-semantic: WMS\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nc=IN IP4 0.0.0.0\r\n';
const staart = 'a=fingerprint:sha-256 A4:DB:A3:AB:8F:75:1E:55:3E:76:AA:BB:E4:C8:E0:6C:AD:7B:F7:85:D6:75:02:6E:BB:5C:E8:D7:F9:68:7E:0B\r\na=setup:actpass\r\na=mid:0\r\na=sctp-port:5000\r\na=max-message-size:262144\r\n';
const MDNS = kop + 'a=candidate:1357811126 1 udp 2113937151 ef0c2af4-831e-4035-ae84-58d5a1a12c6e.local 62148 typ host generation 0 network-cost 999\r\na=ice-ufrag:LQIo\r\na=ice-pwd:8daDn+pARfzti0RTk0uFWwvz\r\na=ice-options:trickle\r\n' + staart;
const ECHT = kop + 'a=candidate:3539578013 1 udp 2122265343 fdf1:6e20:b1e:4134:1c74:eeda:1ed7:7510 49377 typ host generation 0 network-id 2\r\na=candidate:4126453789 1 udp 2122194687 192.168.1.74 65111 typ host generation 0 network-id 1 network-cost 10\r\na=candidate:3213465957 1 tcp 1518214911 192.168.1.74 9 typ host tcptype active generation 0\r\na=ice-ufrag:ZxNP\r\na=ice-pwd:yhLGrAOoT8NZwVrDJjzt10BN\r\n' + staart;
const FIREFOX = kop + 'a=candidate:0 1 UDP 2122252543 9d1e2f3a-0000-4b6c-8d7e-00ff00ff00ff.local 50001 typ host\r\na=candidate:2 1 TCP 2105524479 9d1e2f3a-0000-4b6c-8d7e-00ff00ff00ff.local 9 typ host tcptype active\r\na=ice-pwd:0123456789abcdef0123456789abcdef\r\na=ice-ufrag:deadbeef\r\n' + staart;

test('heen en terug: SDP, code en SDP', () => {
  for (const [sdp, aantal] of [[MDNS, 1], [ECHT, 2], [FIREFOX, 1]] as const) {
    const s = uitSdp(sdp, 'aanbod', 0xabcdef);
    assert.equal(s.kandidaten.length, aantal);
    const terug = pakUit(pakIn(s))!;
    assert.deepEqual(terug, s);
    // De opgebouwde SDP bevat dezelfde gegevens.
    assert.deepEqual(uitSdp(naarSdp(terug), 'aanbod', 0xabcdef), s);
    assert.match(naarSdp(terug), /a=setup:actpass\r\n/);
    assert.match(naarSdp({ ...terug, soort: 'antwoord' }), /a=setup:active\r\n/);
  }
  assert.equal(uitSdp(ECHT, 'aanbod', 1).kandidaten[0].adres, '192.168.1.74'); // IPv4 eerst
});

test('de QR-code blijft grof genoeg', () => {
  const link = 'https://planb72.org/app/nabij/#' + pakIn(uitSdp(ECHT, 'aanbod', 1));
  assert.ok(link.length < 200, `${link.length} tekens`);
  assert.ok(qrMatrix(link, 'L').length <= 53, 'hoogstens versie 9');
});

test('koppelcode uit link, met witruimte en andere tekst', () => {
  const code = pakIn(uitSdp(MDNS, 'antwoord', 7));
  for (const t of [code, `https://planb72.org/app/nabij/#${code}`, `Hier is de code: ${code} tot straks`, code.replace(/(.{40})/g, '$1\n'), `  ${code}  `]) {
    const s = pakUit(t)!;
    assert.equal(s.soort, 'antwoord');
    assert.equal(s.nummer, 7);
  }
  assert.equal(pakUit('gewone tekst'), null);
  assert.equal(pakUit(''), null);
});

test('beschadigde of vijandige codes worden geweigerd', () => {
  const code = pakIn(uitSdp(MDNS, 'aanbod', 7));
  assert.throws(() => pakUit(code.slice(0, -5)), SignaalFout);
  assert.throws(() => pakUit(code.replace(/.(.{10})$/, (_, r) => 'A' + r).replace(/^(pb1\..{8})./, '$1_')), SignaalFout);
  assert.throws(() => pakUit('pb1.AAAA'), SignaalFout);
  // Regeleinden in de ICE-gegevens zouden extra SDP-regels kunnen invoegen.
  assert.throws(() => pakIn({ ...uitSdp(MDNS, 'aanbod', 7), ufrag: 'abcd\r\na=x' }), SignaalFout);
});

test('ontvangen berichten: grenzen en opschoning', () => {
  const id = nieuwId();
  const lees = (o: object) => leesBericht(JSON.stringify(o));
  assert.match(id, /^[0-9a-f]{16}$/);
  assert.deepEqual(lees({ s: 'tekst', id, naam: ' An\n ', tekst: 'a\u202eb\u0007\nc', extra: 1 }), { s: 'tekst', id, naam: 'An', tekst: 'ab\nc' });
  assert.equal(lees({ s: 'tekst', id, naam: 'An', tekst: ' ' }), null);
  assert.equal(lees({ s: 'tekst', id: '<b>', naam: 'An', tekst: 'x' }), null);
  assert.equal(lees({ s: 'tekst', id, naam: { a: 1 }, tekst: ['x'] }), null);
  assert.equal(lees({ s: 'positie', id, naam: 'An', lat: 91, lon: 0 }), null);
  assert.equal(lees({ s: 'positie', id, naam: 'An', lat: '51', lon: 0 }), null);
  assert.deepEqual(lees({ s: 'positie', id, naam: 'An', lat: 51.05, lon: 3.72, straal: -5 }), { s: 'positie', id, naam: 'An', lat: 51.05, lon: 3.72, straal: null });
  assert.equal(lees({ s: 'bestand', id, naam: '', bestand: 'a', grootte: MAX_BESTAND + 1 }), null);
  assert.equal(lees({ s: 'bestand', id, naam: '', bestand: 'a', grootte: 1.5 }), null);
  assert.deepEqual(lees({ s: 'wil', id }), { s: 'wil', id });
  assert.equal(lees({ s: 'iets', id }), null);
  assert.equal(leesBericht('geen json'), null);
  assert.equal(leesBericht('null'), null);
  assert.equal(leesBericht('"' + 'x'.repeat(200000) + '"'), null);
  assert.equal(schoon('é'.repeat(50), 40).length, 40);
  assert.equal(schoneBestandsnaam('../../etc/passwd'), '_.._etc_passwd');
  assert.equal(schoneBestandsnaam('C:\\x\\foto.jpg'), 'C__x_foto.jpg');
  assert.equal(schoneBestandsnaam('...'), 'bestand');
  assert.match(schoneBestandsnaam('a'.repeat(150) + '.pdf'), /^a{76}\.pdf$/);
});
