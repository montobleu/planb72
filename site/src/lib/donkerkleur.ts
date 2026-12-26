// Kleuren in de stijlen van een naslagwerk zijn gemaakt voor een witte pagina. Voor het donkere schema zetten
// we elke vaste kleur om naar light-dark(kleur, donkere tegenhanger): licht wordt donker en omgekeerd, met
// dezelfde tint. Zo blijft de opmaak van tabellen en kaders, en kloppen de contrasten in beide schema's.

type Rgb = [number, number, number, number];

const NAMEN: Record<string, string> = {
  black: '#000', white: '#fff', red: '#f00', green: '#008000', blue: '#00f', yellow: '#ff0', orange: '#ffa500', purple: '#800080',
  gray: '#808080', grey: '#808080', silver: '#c0c0c0', maroon: '#800000', navy: '#000080', teal: '#008080', olive: '#808000', lime: '#0f0', aqua: '#0ff', cyan: '#0ff',
  fuchsia: '#f0f', magenta: '#f0f', brown: '#a52a2a', pink: '#ffc0cb', gold: '#ffd700', beige: '#f5f5dc', ivory: '#fffff0', lavender: '#e6e6fa', khaki: '#f0e68c',
  darkblue: '#00008b', darkgreen: '#006400', darkred: '#8b0000', darkgray: '#a9a9a9', darkgrey: '#a9a9a9', dimgray: '#696969', dimgrey: '#696969',
  lightgray: '#d3d3d3', lightgrey: '#d3d3d3', lightblue: '#add8e6', lightgreen: '#90ee90', lightyellow: '#ffffe0', lightcyan: '#e0ffff', lightpink: '#ffb6c1',
  gainsboro: '#dcdcdc', whitesmoke: '#f5f5f5', snow: '#fffafa', aliceblue: '#f0f8ff', azure: '#f0ffff', lightsteelblue: '#b0c4de', palegreen: '#98fb98',
  steelblue: '#4682b4', crimson: '#dc143c', tomato: '#ff6347', salmon: '#fa8072', tan: '#d2b48c', wheat: '#f5deb3', linen: '#faf0e6', honeydew: '#f0fff0',
  mistyrose: '#ffe4e1', moccasin: '#ffe4b5', cornsilk: '#fff8dc', lemonchiffon: '#fffacd', skyblue: '#87ceeb', royalblue: '#4169e1', indigo: '#4b0082', violet: '#ee82ee',
};

function leesKleur(s: string): Rgb | null {
  s = s.trim().toLowerCase();
  s = NAMEN[s] ?? s;
  if (s[0] === '#') {
    const h = s.slice(1);
    if (!/^([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(h)) return null;
    const d = h.length <= 4 ? [...h].map((c) => parseInt(c + c, 16)) : h.match(/../g)!.map((c) => parseInt(c, 16));
    return [d[0], d[1], d[2], (d[3] ?? 255) / 255];
  }
  const m = /^(rgb|hsl)a?\(([^()]*)\)$/.exec(s);
  if (!m) return null;
  const w = m[2].split(/[\s,/]+/).filter(Boolean);
  const getal = (x: string | undefined, vol: number) => (x === undefined ? NaN : x.endsWith('%') ? (parseFloat(x) / 100) * vol : /^[-+.\d]/.test(x) ? parseFloat(x) : NaN);
  const a = w[3] === undefined ? 1 : getal(w[3], 1);
  let rgb: number[];
  if (m[1] === 'rgb') rgb = [getal(w[0], 255), getal(w[1], 255), getal(w[2], 255)];
  else {
    const h = getal(w[0], 360), z = getal(w[1], 1), l = getal(w[2], 1);
    if (!w[1]?.endsWith('%') || !w[2]?.endsWith('%')) return null;
    const f = (n: number) => { const k = (n + h / 30) % 12; return 255 * (l - z * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
    rgb = [f(0), f(8), f(4)];
  }
  return [...rgb, a].every(Number.isFinite) ? [rgb[0], rgb[1], rgb[2], a] : null;
}

const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const uitLin = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function naarOklab([r, g, b]: Rgb): [number, number, number] {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function uitOklab(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [uitLin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), uitLin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), uitLin(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}

/** De tegenhanger van een kleur op een donkere pagina: wit wordt bijna de achtergrond van de app, zwart lichtgrijs. */
export function donker(kleur: string): string | null {
  const k = leesKleur(kleur);
  if (!k) return null;
  const [L, a, b] = naarOklab(k);
  const D = 0.95 - 0.76 * Math.min(1, Math.max(0, L)) ** 1.4;
  // Tint behouden; minder verzadigd als de kleur anders niet bestaat.
  for (let f = 1; f > 0.05; f *= 0.9) {
    const rgb = uitOklab(D, a * f, b * f);
    if (rgb.every((c) => c >= -0.5 && c <= 255.5)) return maak(rgb, k[3]);
  }
  return maak(uitOklab(D, 0, 0), k[3]);
}
function maak(rgb: number[], a: number) {
  const [r, g, b] = rgb.map((c) => Math.max(0, Math.min(255, Math.round(c))));
  return a >= 1 ? `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}` : `rgb(${r} ${g} ${b} / ${+a.toFixed(3)})`;
}

const NAAMPATROON = Object.keys(NAMEN).sort((a, b) => b.length - a.length).join('|');
const KLEUR = new RegExp(`url\\([^)]*\\)|"[^"]*"|'[^']*'|#[0-9a-f]{3,8}\\b|\\b(?:rgb|hsl)a?\\([^()]*\\)|(?<![\\w-])(?:${NAAMPATROON})(?![\\w(-])`, 'gi');

/** Alle vaste kleuren in de waarde van één eigenschap. */
export function kleurWaarde(waarde: string, achtergrond = false): string {
  if (/light-dark\(/i.test(waarde)) return waarde;
  // Een wit vlak is de pagina zelf: in het donker dus de achtergrond van de app, geen grijs kader.
  if (achtergrond && /^\s*(#fff(fff)?|white)\s*(!important\s*)?$/i.test(waarde)) return waarde.replace(/#fff(fff)?|white/i, 'light-dark(#fff, var(--bg))');
  return waarde.replace(KLEUR, (k) => {
    const c = k[0];
    if (c === '"' || c === "'" || /^url\(/i.test(k)) return k;
    const d = donker(k);
    return d ? `light-dark(${k}, ${d})` : k;
  });
}

const EIGENSCHAP = /^(--|.*(color|background|border|outline|shadow|fill|stroke|text-decoration|column-rule))/i;

/** Alle declaraties met een kleur in een stijlblad of style-attribuut. */
export function kleurCss(css: string): string {
  return css.replace(/([\w-]+)(\s*:\s*)((?:"[^"]*"|'[^']*'|[^;{}"'])*)(?=[;}]|$)/g, (heel, naam: string, dubbel: string, waarde: string) =>
    EIGENSCHAP.test(naam) ? naam + dubbel + kleurWaarde(waarde, /^background(-color)?$/i.test(naam)) : heel);
}
