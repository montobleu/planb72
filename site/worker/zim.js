// /data/zim/<bestand>: naslagwerken (ZIM-bestanden) voor de bibliotheek in de app.
// De pagina's laden niets van andere servers; deze Worker haalt het bestand op bij Kiwix en geeft het door.
// Zo ziet Kiwix alleen deze Worker, niet het toestel van de bezoeker.
//  - Alleen bestanden uit data/bibliotheek.json (en hun vorige versie), nooit een vrij adres.
//  - Staat het bestand in de R2-bucket onder zim/<bestand>, dan komt het daarvandaan.
//  - download.kiwix.org verwijst door naar een spiegel dicht bij de Worker. Elke stap wordt nagekeken: https,
//    een bekende server en hetzelfde bestand. Klopt dat niet, dan proberen we de vaste spiegels hieronder.
//  - Er gaan geen kopregels van de bezoeker mee, en er komen geen kopregels van de spiegel terug.
// De app controleert het volledige bestand daarna met de sha256 uit de catalogus.
import catalogus from '../../data/bibliotheek.json' with { type: 'json' };

const BEGIN = 'https://download.kiwix.org/zim/';
/** Servers die een doorverwijzing mogen doen of het bestand mogen leveren, met het pad van de map zim/. */
const SPIEGELS = [
  'https://mirror.download.kiwix.org/zim/',
  'https://ftp.fau.de/kiwix/zim/',
  'https://mirrors.dotsrc.org/kiwix/zim/',
  'https://ftp.nluug.nl/pub/kiwix/zim/',
];
const TOEGELATEN = [BEGIN, 'https://lb.download.kiwix.org/zim/', ...SPIEGELS];
const MAX_STAPPEN = 4;

/** @type {Map<string, { pad: string, bytes: number, sha256: string, extern: boolean }>} */
let lijst;
function zoekBestand(naam) {
  lijst ??= new Map(catalogus.pakketten.flatMap((p) => [p, p.vorige].filter(Boolean).map((v) =>
    [v.bestand, { pad: `${p.map}/${v.bestand}`, bytes: v.bytes, sha256: v.sha256, extern: !!p.extern }])));
  return lijst.get(naam);
}

/** 'bytes=a-b' of 'bytes=a-' binnen de grootte; null = geen of onbekende kop, 'fout' = buiten het bestand. */
export function bereikVan(kop, grootte) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(kop ?? '');
  if (!m || (m[1] === '' && m[2] === '')) return null;
  if (m[1] === '') return Number(m[2]) ? { begin: Math.max(0, grootte - Number(m[2])), eind: grootte - 1 } : 'fout';
  const begin = Number(m[1]);
  const eind = m[2] === '' ? grootte - 1 : Math.min(Number(m[2]), grootte - 1);
  return begin >= grootte || eind < begin ? 'fout' : { begin, eind };
}

/** Eén bron volgen tot het bestand; null als een stap niet mag of het antwoord niet klopt. */
async function volg(start, info, bereik, haal, signaal) {
  let adres = start + info.pad;
  for (let stap = 0; stap < MAX_STAPPEN; stap++) {
    if (!TOEGELATEN.some((t) => adres === t + info.pad)) return null;
    // Altijd een Range vragen: aan Content-Range zien we de volledige grootte.
    const r = await haal(adres, {
      redirect: 'manual', signal: signaal,
      headers: { Range: `bytes=${bereik.begin}-${bereik.eind}`, 'Accept-Encoding': 'identity', 'User-Agent': 'zim-doorgever/1.0' },
    });
    if ([301, 302, 303, 307, 308].includes(r.status)) {
      await r.body?.cancel();
      const naar = r.headers.get('location');
      if (!naar) return null;
      adres = new URL(naar, adres).href;
      continue;
    }
    const goed = r.status === 206 && r.headers.get('content-range') === `bytes ${bereik.begin}-${bereik.eind}/${info.bytes}`;
    if (goed) return r;
    await r.body?.cancel();
    return null;
  }
  return null;
}

/**
 * @param {Request} request
 * @param {{ PAKKETTEN?: R2Bucket }} env
 * @param {string} naam bestandsnaam na /data/zim/
 * @param {(url: string, init: object) => Promise<Response>} haal alleen voor de tests
 */
export async function zimBestand(request, env, naam, haal = (u, i) => fetch(u, i)) {
  const info = zoekBestand(naam);
  if (!info) return new Response('Niet gevonden', { status: 404 });
  const gevraagd = bereikVan(request.headers.get('range'), info.bytes);
  const basis = {
    'Content-Type': 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    // no-transform: niets onderweg inpakken, anders kloppen de bereiken niet meer.
    'Cache-Control': 'public, max-age=86400, no-transform',
    ETag: `"${info.sha256}"`,
    'X-Content-Type-Options': 'nosniff',
  };
  if (gevraagd === 'fout') return new Response(null, { status: 416, headers: { ...basis, 'Content-Range': `bytes */${info.bytes}` } });
  const bereik = gevraagd ?? { begin: 0, eind: info.bytes - 1 };
  const lengte = bereik.eind - bereik.begin + 1;
  const koppen = { ...basis, 'Content-Length': String(lengte) };
  if (gevraagd) koppen['Content-Range'] = `bytes ${bereik.begin}-${bereik.eind}/${info.bytes}`;
  const status = gevraagd ? 206 : 200;
  if (request.method === 'HEAD') return new Response(null, { status, headers: koppen });

  try {
    const eigen = await env.PAKKETTEN?.get(`zim/${naam}`, { range: { offset: bereik.begin, length: lengte } });
    if (eigen && eigen.size === info.bytes) return new Response(eigen.body, { status, headers: koppen });
    await eigen?.body?.cancel();
  } catch { /* dan bij Kiwix */ }

  if (info.extern) return new Response('Dit bestand is te groot om door te geven. Haal het bij Kiwix en open het in de app.', { status: 404 });
  for (const start of [BEGIN, ...SPIEGELS]) {
    if (request.signal?.aborted) break;
    try {
      const r = await volg(start, info, bereik, haal, request.signal);
      if (r) return new Response(r.body, { status, headers: koppen });
    } catch { /* volgende spiegel */ }
  }
  return new Response('Kiwix is nu niet bereikbaar. Probeer het later opnieuw.', { status: 502, headers: { 'Cache-Control': 'no-store' } });
}
