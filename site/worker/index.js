// PlanB72 Worker: serveert de grote pakketbestanden (PMTiles en routepakketten) uit R2, met Range-ondersteuning.
// /beheer/ is de beheeromgeving voor nalezers (zie worker/beheer/ en docs/beheer.md). Die draait
// als aparte Worker (omgeving "beheer" in wrangler.jsonc) op een eigen hostnaam, zodat scripts op de
// publieke site niets kunnen doen met de sessie van een nalezer. De publieke Worker stuurt /beheer/
// door naar BEHEER_URL. Zonder BEHEER_URL (lokaal) serveert deze Worker het beheer zelf.
// /bijdragen/ (voorstellen, nazicht, geschiedenis; zie docs/bijdragen.md) volgt dezelfde weg.
// /data/zim/ geeft naslagwerken van Kiwix door, alleen uit een vaste lijst (zie worker/zim.js).
// Alle andere aanvragen gaan naar de statische bestanden. Geen logging, geen cookies op de publieke site.
import { beheer, alleenBeheer } from './beheer/index.js';
import { bijdragen, isBijdragen } from './bijdragen/index.js';
import { zimBestand } from './zim.js';

function leesBereik(kop) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(kop || '');
  if (!m) return undefined;
  if (m[1] === '' && m[2] !== '') return { suffix: Number(m[2]) };
  const offset = Number(m[1]);
  return m[2] === '' ? { offset } : { offset, length: Number(m[2]) - offset + 1 };
}

// Het taalmodel van /app/vraag/ (zie docs/vraag.md) heeft ook code en wasm: die laadt een browser alleen met het juiste type.
const SOORT = { js: 'text/javascript; charset=utf-8', wasm: 'application/wasm', json: 'application/json' };

async function pakket(request, env, sleutel) {
  const bereik = leesBereik(request.headers.get('range'));
  const obj = request.method === 'HEAD'
    ? await env.PAKKETTEN.head(sleutel)
    : await env.PAKKETTEN.get(sleutel, bereik ? { range: bereik, onlyIf: request.headers } : { onlyIf: request.headers });
  if (!obj) return new Response('Niet gevonden', { status: 404 });

  const headers = new Headers({
    'Content-Type': (sleutel.startsWith('model/') && SOORT[sleutel.split('.').pop()]) || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=3600',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'Content-Range, Content-Length, ETag',
    ETag: obj.httpEtag,
  });
  if (request.method === 'HEAD' || !('body' in obj)) {
    headers.set('Content-Length', String(obj.size));
    return new Response(null, { status: 'body' in obj || request.method === 'HEAD' ? 200 : 304, headers });
  }
  if (bereik && obj.range) {
    const begin = obj.range.offset ?? obj.size - obj.range.suffix;
    const lengte = obj.range.length ?? obj.size - begin;
    headers.set('Content-Range', `bytes ${begin}-${begin + lengte - 1}/${obj.size}`);
    headers.set('Content-Length', String(lengte));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set('Content-Length', String(obj.size));
  return new Response(obj.body, { status: 200, headers });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (env.BEHEER_APART) return alleenBeheer(request, env, ctx, url);
    if (url.pathname === '/beheer' || url.pathname.startsWith('/beheer/')) {
      if (env.BEHEER_URL) {
        const doel = new URL(url.pathname + url.search, env.BEHEER_URL);
        return request.method === 'GET' || request.method === 'HEAD'
          ? Response.redirect(doel.toString(), 307)
          : new Response('Niet gevonden', { status: 404 });
      }
      return beheer(request, env, ctx);
    }
    // Bijdragen: ook daar horen aangemelde sessies bij, dus ook alleen op de beheer-Worker.
    if (isBijdragen(url.pathname)) {
      if (!env.BEHEER_URL) return bijdragen(request, env, ctx);
      return request.method === 'GET' || request.method === 'HEAD'
        ? Response.redirect(new URL(url.pathname + url.search, env.BEHEER_URL).toString(), 307)
        : new Response('Niet gevonden', { status: 404 });
    }
    // Naslagwerken voor de bibliotheek: uit R2 of doorgegeven van Kiwix (worker/zim.js).
    if (url.pathname.startsWith('/data/zim/')) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      return zimBestand(request, env, url.pathname.slice('/data/zim/'.length));
    }
    const groot = url.pathname.endsWith('.pmtiles') || (url.pathname.startsWith('/data/route/') && url.pathname.endsWith('.pb72r')) || url.pathname.startsWith('/data/model/')
      || url.pathname === '/data/programma/planb72-computer.zip'; // het pakket voor computers, zie launcher/bundel.sh
    if (url.pathname.startsWith('/data/') && groot && (request.method === 'GET' || request.method === 'HEAD')) {
      return pakket(request, env, url.pathname.slice('/data/'.length));
    }
    const antwoord = await env.ASSETS.fetch(request);
    // Kaartlagen van landen buiten de repository staan in R2 (pipeline/lagen_europa.py).
    const laag = antwoord.status === 404 && request.method === 'GET' && /^\/data\/([a-z]{2}\/[a-z]+\.geojson)$/.exec(url.pathname);
    if (laag) {
      const obj = await env.PAKKETTEN.get(`lagen/${laag[1]}`);
      if (obj) return new Response(obj.body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600', ETag: obj.httpEtag } });
    }
    return antwoord;
  },
};
