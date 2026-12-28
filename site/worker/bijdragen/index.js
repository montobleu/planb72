// PlanB72 bijdragen (/bijdragen/): voorstellen, nazicht, geschiedenis, profielen en beheer.
// Draait op de aparte beheer-Worker, nooit op de publieke site: daar loopt een statistiekscript en
// daar horen geen aangemelde sessies. Zie docs/bijdragen.md.
//
// Bindings: BIJDRAGEN (D1), BIJDRAGEN_REM (Rate Limiting, optioneel), ASSETS.
// Variabelen: SITE_URL (publieke site), BIJDRAGEN_RP_ID (optioneel). Secret: ANTHROPIC_API_KEY (optioneel).
import { Fout, eis, een, instellingen } from './db.js';
import * as acc from './account.js';
import * as vst from './voorstellen.js';
import { plekken } from './plekken.js';
import * as beh from './beheer.js';
import { RANGEN, RECHTEN, VAKGEBIEDEN, isGeblokkeerd, mag } from './rechten.js';

// ProseMirrorClipboard: de tekstbewerker leest geplakte tekst in een los document en houdt alleen over wat het
// schema toelaat (src/tekstbewerker/schema.js); er komt nooit HTML in de pagina zelf.
export const BEVEILIGING = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; require-trusted-types-for 'script'; trusted-types ProseMirrorClipboard",
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Cache-Control': 'no-store',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'Permissions-Policy': 'geolocation=(), camera=(), microphone=(), interest-cohort=(), publickey-credentials-get=(self), publickey-credentials-create=(self)',
};

/** De kaart (pagina /punt/) staat op de publieke site en komt als kader in de schermen over plekken. */
export const beveiliging = (site) => {
  const kaart = site ? new URL(site).origin : "'self'";
  return {
    ...BEVEILIGING,
    'Content-Security-Policy': `${BEVEILIGING['Content-Security-Policy']}; frame-src ${kaart}`,
    'Permissions-Policy': BEVEILIGING['Permissions-Policy'].replace('geolocation=()', `geolocation=(self${site ? ` "${kaart}"` : ''})`),
  };
};

/** Hoort dit pad bij de bijdragen? Ook gebruikt door de publieke Worker om door te sturen. */
export const isBijdragen = (pad) => /^\/(?:(?:fr|de|en)\/)?bijdragen(?:\/|$)/.test(pad);

function json(data, status = 200, cookies = []) {
  const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', ...BEVEILIGING });
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(JSON.stringify(data), { status, headers: h });
}

/**
 * Alles wat niet GET is, moet van een eigen pagina komen: een eigen kop (die een formulier van elders
 * niet kan zetten zonder toestemming), de juiste Origin en JSON. De cookie is bovendien SameSite=Strict.
 */
export function vanHier(request, url) {
  const site = request.headers.get('sec-fetch-site');
  return request.headers.get('x-pb72-bijdragen') === '1'
    && request.headers.get('origin') === url.origin
    && (!site || site === 'same-origin')
    && /^application\/json\b/i.test(request.headers.get('content-type') || '');
}

const MAX = 400_000;
async function lichaam(request) {
  const lezer = request.body?.getReader();
  if (!lezer) return {};
  const delen = [];
  let n = 0;
  for (;;) {
    const { value, done } = await lezer.read();
    if (done) break;
    n += value.byteLength;
    if (n > MAX) { await lezer.cancel(); throw new Fout(413, 'te_groot'); }
    delen.push(value);
  }
  const alles = new Uint8Array(n);
  let i = 0;
  for (const d of delen) { alles.set(d, i); i += d.byteLength; }
  let uit;
  try { uit = JSON.parse(new TextDecoder().decode(alles) || '{}'); } catch { throw new Fout(400, 'ongeldig'); }
  eis(uit && typeof uit === 'object' && !Array.isArray(uit), 400, 'ongeldig');
  return uit;
}

const ikVoorScherm = (ik) => ik && {
  id: ik.id, naam: ik.naam, taal: ik.taal, rang: ik.rang, achtergrond: ik.achtergrond, dank: Boolean(ik.in_dank), vakgebieden: ik.vakgebieden,
  geblokkeerd_tot: isGeblokkeerd(ik) ? ik.geblokkeerd_tot : null, vers: ik.vers,
  mag: Object.keys(RECHTEN).filter((r) => mag(ik, r)),
};

async function status(env, ik, url) {
  const inst = await instellingen(env);
  const n = ik ? await een(env, 'SELECT COUNT(*) AS n FROM berichten WHERE gebruiker = ? AND gelezen = 0', ik.id) : { n: 0 };
  return {
    ik: ikVoorScherm(ik), ongelezen: n.n, registratie: Boolean(inst.registratie_open), naamloos: Boolean(inst.naamloos_aan),
    site: env.SITE_URL || null, rpId: acc.rpId(env, url), rangen: RANGEN, vakgebieden: VAKGEBIEDEN, ervaren: { aantal: inst.ervaren_aantal, dagen: inst.ervaren_dagen },
  };
}

/** Het advies van Claude duurt even: voortgang als NDJSON houdt de verbinding open. */
function claudeStroom(request, env, ctx, nr, body, ik) {
  const { readable, writable } = new TransformStream();
  const w = writable.getWriter();
  const stuur = (o) => w.write(new TextEncoder().encode(JSON.stringify(o) + '\n')).catch(() => {});
  ctx.waitUntil((async () => {
    try {
      const { vraagAdvies } = await import('./claude.js');
      await vraagAdvies(request, env, nr, body, ik, stuur);
      await stuur({ klaar: true });
    } catch (e) {
      await stuur(e instanceof Fout ? { fout: e.code } : { fout: 'claude_mislukt', bericht: e instanceof Error ? e.message.slice(0, 300) : '' });
    } finally { await w.close().catch(() => {}); }
  })());
  return new Response(readable, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', ...BEVEILIGING } });
}

async function api(request, env, ctx, url) {
  const pad = url.pathname.slice('/bijdragen/api/'.length).replace(/\/$/, '');
  const lezen = request.method === 'GET';
  if (!env.BIJDRAGEN) return json({ fout: 'niet_ingesteld' }, 503);
  if (!lezen && request.method !== 'POST') return json({ fout: 'ongeldig' }, 405);
  if (!lezen && !vanHier(request, url)) return json({ fout: 'herkomst' }, 403);

  const ik = await acc.wieIsHet(request, env);
  const volg = request.headers.get('x-pb72-volg') || '';
  const q = url.searchParams;
  const m = /^([a-z-]+)(?:\/([\w-]{1,64}))?(?:\/([a-z-]+))?$/.exec(pad) || [];
  const [, wat, id, actie] = m;
  const nr = /^\d{1,9}$/.test(id ?? '') ? Number(id) : null;
  const aangemeld = () => eis(ik, 401, 'aanmelden');

  if (lezen) {
    switch (id ? `${wat}/*` : wat) {
      case 'status': return json(await status(env, ik, url));
      case 'teksten': return json(await vst.teksten(env));
      case 'tekst': return json(await vst.tekst(env, url, q.get('id')));
      case 'plekken': return json(await plekken(env));
      case 'geschiedenis': return json(await vst.geschiedenis(env, q.get('id')));
      case 'versie/*': eis(nr, 404, 'niet_gevonden'); return json(await vst.versie(env, nr));
      case 'voorstel/*': eis(nr, 404, 'niet_gevonden'); return json(await vst.voorstel(env, nr, ik, volg));
      case 'voorstellen': aangemeld(); return json(await vst.lijst(env, ik, { status: q.get('status'), taal: q.get('taal'), soort: q.get('soort'), tekst: q.get('tekst'), auteur: q.get('van') === 'mij' ? ik.id : q.get('van') }));
      case 'dank': return json(await beh.dank(env));
      case 'profiel/*': return json(await beh.profiel(env, id, ik));
      case 'ik': aangemeld(); return json({ ...(await acc.mijnAccount(env, ik)), aanvragen: await beh.mijnAanvragen(env, ik) });
      case 'beheer': aangemeld(); return json(await beh.overzicht(env, ik));
      case 'gebruikers': aangemeld(); return json(await beh.gebruikers(env, ik, q.get('zoek')));
      case 'gebruiker/*': aangemeld(); return json(await beh.gebruiker(env, ik, id));
      case 'logboek': aangemeld(); return json(await beh.logboek(env, ik, q));
      case 'instellingen': aangemeld(); return json(await beh.leesInst(env, ik));
      default: return json({ fout: 'niet_gevonden' }, 404);
    }
  }

  const body = await lichaam(request);
  const antwoord = ({ data, cookies }) => json(data, 200, cookies);
  const klaar = async (p) => json(await p);

  if (wat === 'voorstel' && !id) return klaar(vst.dienIn(request, env, url, body, ik));
  if (wat === 'voorstel' && nr) {
    switch (actie) {
      case 'wijzig': return klaar(vst.wijzig(request, env, url, nr, body, ik, volg));
      case 'bijwerken': return klaar(vst.werkVoorstelBij(env, url, nr, ik, volg));
      case 'intrekken': return klaar(vst.trekIn(env, nr, ik, volg));
      case 'nazicht': aangemeld(); return klaar(vst.kijkNa(request, env, nr, body, ik));
      case 'aanvaard': aangemeld(); return klaar(vst.aanvaard(env, nr, body, ik));
      case 'weiger': aangemeld(); return klaar(vst.weiger(env, nr, body, ik));
      case 'verberg': aangemeld(); return klaar(vst.verberg(env, nr, body, ik));
      case 'claude': aangemeld(); return claudeStroom(request, env, ctx, nr, body, ik);
    }
  }
  if (wat === 'gebruiker' && id) {
    aangemeld();
    switch (actie) {
      case 'rang': return klaar(beh.benoem(env, id, body, ik));
      case 'blokkeer': return klaar(beh.blokkeer(env, id, body, ik));
      case 'waarschuw': return klaar(beh.waarschuw(env, id, body, ik));
      case 'onderscheiding': return klaar(beh.onderscheid(env, id, body, ik));
    }
  }
  if (wat === 'aanvraag' && nr) {
    aangemeld();
    if (actie === 'beslis') return klaar(beh.beslisAanvraag(env, nr, body, ik));
    if (actie === 'intrekken') return klaar(beh.trekAanvraagIn(env, nr, ik));
  }
  if (wat === 'melding' && nr && actie === 'behandel') { aangemeld(); return klaar(beh.behandelMelding(env, nr, body, ik)); }

  switch (pad) {
    case 'proef': return klaar(vst.proef(request, env, url, body));
    case 'account/begin': return antwoord(await acc.accountBegin(request, env, url, body));
    case 'account/klaar': return antwoord(await acc.accountKlaar(request, env, url, body));
    case 'aanmelden/begin': return antwoord(await acc.aanmeldBegin(request, env, url, body, ik));
    case 'aanmelden/klaar': return antwoord(await acc.aanmeldKlaar(request, env, url, body, ik));
    case 'herstel': return antwoord(await acc.herstel(request, env, body));
    case 'afmelden': return antwoord(await acc.afmelden(env, ik, Boolean(body.overal)));
    case 'uitnodiging': aangemeld(); return klaar(acc.neemUitnodiging(env, ik.id, body.uitnodiging));
    case 'passkey/begin': aangemeld(); return antwoord(await acc.passkeyBegin(request, env, url, ik));
    case 'passkey/klaar': aangemeld(); return antwoord(await acc.passkeyKlaar(request, env, url, body, ik));
    case 'passkey/wis': aangemeld(); return antwoord(await acc.passkeyWis(env, body, ik));
    case 'herstelcodes': aangemeld(); return antwoord(await acc.nieuweCodes(env, ik));
    case 'profiel': aangemeld(); return antwoord(await acc.wijzigProfiel(env, body, ik));
    case 'account/wis': aangemeld(); return antwoord(await acc.wisAccount(env, ik));
    case 'berichten/gelezen': aangemeld(); await env.BIJDRAGEN.prepare('UPDATE berichten SET gelezen = 1 WHERE gebruiker = ? AND id <= ?').bind(ik.id, Number(body.tot) || 0).run(); return json({ ok: true });
    case 'aanvraag': aangemeld(); return klaar(beh.vraagAan(request, env, body, ik));
    case 'melding': aangemeld(); return klaar(beh.meld(request, env, body, ik));
    case 'terugdraaien': aangemeld(); return klaar(vst.draaiTerug(request, env, url, body, ik));
    case 'instellingen': aangemeld(); return klaar(beh.zetInst(env, body, ik));
    case 'uitvoer': aangemeld(); return new Response(await beh.uitvoer(env, ik, ctx), { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', ...BEVEILIGING } });
    default: return json({ fout: 'niet_gevonden' }, 404);
  }
}

export async function bijdragen(request, env, ctx) {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/bijdragen/api/')) {
    try {
      return await api(request, env, ctx, url);
    } catch (e) {
      if (e instanceof Fout) return json({ fout: e.code, ...e.extra }, e.status);
      // Geen logging, zoals de rest van de Worker.
      return /no such table/.test(String(e?.message)) ? json({ fout: 'niet_ingesteld' }, 503) : json({ fout: 'storing' }, 500);
    }
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ fout: 'ongeldig' }, 405);
  const r = await env.ASSETS.fetch(request);
  const uit = new Response(r.body, r);
  for (const [k, v] of Object.entries(beveiliging(env.SITE_URL))) uit.headers.set(k, v);
  return uit;
}
