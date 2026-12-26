// Koppelcode voor een rechtstreekse verbinding (WebRTC) tussen twee toestellen, zonder server.
//
// Een SDP-beschrijving is al gauw 700 tekens. Voor een datakanaal ligt bijna alles vast; alleen de
// ICE-gegevens, de vingerafdruk van het certificaat en de adressen verschillen. Die gaan in ongeveer 100 bytes,
// zodat de QR-code grof en goed leesbaar blijft. Aan de andere kant wordt de SDP opnieuw opgebouwd uit
// gecontroleerde velden: er komt nooit tekst van een ander rechtstreeks in de SDP.
//
// Opbouw: versie+soort (1) · koppelnummer (3) · ufrag (lengte+tekst) · pwd (lengte+tekst) · sha-256 (32)
//         · aantal adressen (1) · per adres: soort (1) + adres (4 of 16) + poort (2) · CRC-16 (2)
// Geschreven als "pb1." + base64url.

export type Soort = 'aanbod' | 'antwoord';
export interface Kandidaat { adres: string; poort: number }
export interface Signaal {
  soort: Soort;
  /** Willekeurig nummer van het aanbod; het antwoord herhaalt het, zodat een oud antwoord opvalt. */
  nummer: number;
  ufrag: string;
  pwd: string;
  /** SHA-256 van het DTLS-certificaat, 32 bytes. */
  vinger: Uint8Array;
  kandidaten: Kandidaat[];
}

const VERSIE = 1;
const MAX_KANDIDATEN = 6;
const ICE_TEKENS = /^[A-Za-z0-9+/]+$/;
const UUID_LOCAL = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i;

export class SignaalFout extends Error {}
const fout = (m: string): never => { throw new SignaalFout(m); };

// ---------- Adressen ----------

function ipv4(a: string): number[] | null {
  const d = a.split('.');
  if (d.length !== 4 || !d.every((x) => /^\d{1,3}$/.test(x) && Number(x) < 256)) return null;
  return d.map(Number);
}

function ipv6(a: string): number[] | null {
  if (!/^[0-9a-f:]+$/i.test(a) || !a.includes(':')) return null;
  const helften = a.split('::');
  if (helften.length > 2) return null;
  const groepen = (s: string) => (s ? s.split(':') : []);
  const links = groepen(helften[0]), rechts = groepen(helften[1] ?? '');
  const leeg = 8 - links.length - rechts.length;
  if (helften.length === 1 ? leeg !== 0 : leeg < 1) return null;
  const alle = [...links, ...new Array<string>(helften.length === 1 ? 0 : leeg).fill('0'), ...rechts];
  if (!alle.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return null;
  return alle.flatMap((g) => { const n = parseInt(g, 16); return [n >> 8, n & 255]; });
}

const hex = (b: Uint8Array | number[]) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

// ---------- SDP lezen en opbouwen ----------

/** Haalt de veranderlijke gegevens uit een SDP van de eigen browser. */
export function uitSdp(sdp: string, soort: Soort, nummer: number): Signaal {
  const veld = (re: RegExp) => re.exec(sdp)?.[1]?.trim() ?? fout('sdp');
  const vingerTekst = veld(/^a=fingerprint:sha-256 ([0-9A-F:]+)/im);
  const vinger = Uint8Array.from(vingerTekst.split(':'), (h) => parseInt(h, 16));
  if (vinger.length !== 32) fout('sdp');
  const gezien = new Set<string>();
  const kandidaten: Kandidaat[] = [];
  for (const [, proto, adres, poort] of sdp.matchAll(/^a=candidate:\S+ 1 (\S+) \d+ (\S+) (\d+) typ host/gim)) {
    const sleutel = `${adres} ${poort}`;
    // Alleen UDP: de tcp-kandidaten van Chrome kunnen zelf niet luisteren.
    if (proto.toLowerCase() !== 'udp' || gezien.has(sleutel)) continue;
    if (!ipv4(adres) && !ipv6(adres) && !UUID_LOCAL.test(adres)) continue;
    gezien.add(sleutel);
    kandidaten.push({ adres: adres.toLowerCase(), poort: Number(poort) });
  }
  // IPv4 en namen op het lokale netwerk eerst; daarmee lukt het in de praktijk het vaakst.
  kandidaten.sort((a, b) => Number(a.adres.includes(':')) - Number(b.adres.includes(':')));
  return { soort, nummer, ufrag: veld(/^a=ice-ufrag:(.+)$/m), pwd: veld(/^a=ice-pwd:(.+)$/m), vinger, kandidaten: kandidaten.slice(0, MAX_KANDIDATEN) };
}

/** Bouwt een volledige SDP voor één datakanaal. */
export function naarSdp(s: Signaal): string {
  const vinger = hex(s.vinger).toUpperCase().replace(/..(?=.)/g, '$&:');
  return [
    'v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
    ...s.kandidaten.map((k, i) => `a=candidate:${i + 1} 1 udp ${2113937151 - i} ${k.adres} ${k.poort} typ host`),
    `a=ice-ufrag:${s.ufrag}`, `a=ice-pwd:${s.pwd}`, `a=fingerprint:sha-256 ${vinger}`,
    `a=setup:${s.soort === 'aanbod' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
  ].join('\r\n');
}

// ---------- Bytes ----------

function crc16(b: Uint8Array): number {
  let c = 0xffff;
  for (const x of b) {
    c ^= x << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c;
}

const naarBase64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const vanBase64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export function pakIn(s: Signaal): string {
  const tekst = (t: string) => {
    if (!ICE_TEKENS.test(t) || t.length > 255) fout('sdp');
    return [t.length, ...new TextEncoder().encode(t)];
  };
  const b = [(VERSIE << 4) | (s.soort === 'antwoord' ? 1 : 0), (s.nummer >> 16) & 255, (s.nummer >> 8) & 255, s.nummer & 255, ...tekst(s.ufrag), ...tekst(s.pwd), ...s.vinger, s.kandidaten.length];
  for (const k of s.kandidaten) {
    const uuid = UUID_LOCAL.exec(k.adres);
    const v4 = ipv4(k.adres);
    if (uuid) b.push(1, ...uuid.slice(1).join('').match(/../g)!.map((h) => parseInt(h, 16)));
    else if (v4) b.push(4, ...v4);
    else b.push(6, ...(ipv6(k.adres) ?? fout('adres')));
    b.push(k.poort >> 8, k.poort & 255);
  }
  const c = crc16(Uint8Array.from(b));
  return 'pb1.' + naarBase64(Uint8Array.from([...b, c >> 8, c & 255]));
}

function pakBytesUit(b: Uint8Array): Signaal {
  if (b.length < 40 || crc16(b.subarray(0, -2)) !== ((b[b.length - 2] << 8) | b[b.length - 1])) fout('onvolledig');
  let i = 0;
  const neem = (n: number) => {
    if (i + n > b.length - 2) fout('onvolledig');
    return b.subarray(i, (i += n));
  };
  const [kop] = neem(1);
  if (kop >> 4 !== VERSIE) fout('versie');
  const [n1, n2, n3] = neem(3);
  const tekst = (min: number) => {
    const t = String.fromCharCode(...neem(neem(1)[0]));
    // Lengtes en tekens volgens RFC 8839.
    if (!ICE_TEKENS.test(t) || t.length < min) fout('ongeldig');
    return t;
  };
  const ufrag = tekst(4), pwd = tekst(22);
  const vinger = Uint8Array.from(neem(32));
  const [aantal] = neem(1);
  if (aantal > MAX_KANDIDATEN) fout('ongeldig');
  const kandidaten: Kandidaat[] = [];
  for (let k = 0; k < aantal; k++) {
    const [soort] = neem(1);
    let adres = '';
    if (soort === 4) adres = Array.from(neem(4)).join('.');
    else if (soort === 1) adres = hex(neem(16)).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5.local');
    else if (soort === 6) adres = hex(neem(16)).match(/.{4}/g)!.map((g) => g.replace(/^0{1,3}/, '')).join(':');
    else fout('ongeldig');
    const [p1, p2] = neem(2);
    if (!((p1 << 8) | p2)) fout('ongeldig');
    kandidaten.push({ adres, poort: (p1 << 8) | p2 });
  }
  if (i !== b.length - 2) fout('ongeldig');
  return { soort: kop & 1 ? 'antwoord' : 'aanbod', nummer: (n1 << 16) | (n2 << 8) | n3, ufrag, pwd, vinger, kandidaten };
}

/** Leest een koppelcode uit een link, een QR-code of geplakte tekst. null: er staat geen koppelcode in. */
export function pakUit(tekst: string): Signaal | null {
  let laatste: unknown = null;
  // Berichtenapps breken lange tekst soms af: eerst zoals ze is, dan zonder witruimte.
  for (const t of [tekst, tekst.replace(/\s+/g, '')]) {
    const m = /pb1\.([A-Za-z0-9_-]+)/.exec(t);
    if (!m) continue;
    try { return pakBytesUit(vanBase64(m[1])); } catch (e) { laatste = e; }
  }
  if (laatste === null) return null;
  throw laatste instanceof SignaalFout ? laatste : new SignaalFout('onvolledig');
}
