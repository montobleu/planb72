// Advies van Claude bij een voorstel. Telt nooit als goedkeuring; het wordt als advies bewaard.
import { vraagClaude, haalBron, genummerd } from '../beheer/claude.js';
import { eis, nu, een, voegIn, doe, begrens, instellingen } from './db.js';
import { mag, padVan } from './rechten.js';
import { isPlek } from './plekken.js';
import { bronnenUit, bronnenVerschil, unifiedDiff } from '../../public/beheer/verschil.js';

/** Schrijfwijzer en nazichtregels zitten in de Worker, dus een voorstel kan ze niet versoepelen. */
async function regels() {
  const [s, n] = await Promise.all([import('../../../docs/schrijfwijzer.md'), import('../../../docs/nazicht.md')]);
  return { schrijfwijzer: s.default, nazicht: n.default };
}

export async function vraagAdvies(request, env, nr, body, ik, meld, { vraag = vraagClaude, leesRegels = regels } = {}) {
  eis(mag(ik, 'claude.vragen'), 403, 'geen_recht');
  eis(env.ANTHROPIC_API_KEY, 503, 'claude_uit');
  const v = await een(env, 'SELECT * FROM voorstellen WHERE nr = ?', nr);
  eis(v && (!v.verborgen || mag(ik, 'voorstel.verbergen')), 404, 'niet_gevonden');
  eis(!isPlek(v.tekst), 400, 'ongeldig');
  eis(v.status === 'open', 409, 'niet_open');
  eis(v.versie === Number(body.versie), 409, 'gewijzigd_intussen');
  const inst = await instellingen(env);
  eis(inst.claude_per_dag > 0, 503, 'claude_uit');
  await begrens(request, env, 'claude', inst.claude_per_dag, 'allen');
  const p = await een(env, 'SELECT p.*, b.inhoud FROM voorstel_versies p JOIN versies b ON b.id = p.basis WHERE p.voorstel = ? AND p.nr = ?', nr, v.versie);
  const t = await een(env, 'SELECT * FROM teksten WHERE id = ?', v.tekst);
  const nl = t.taal === 'nl' ? null : await een(env, 'SELECT v.inhoud FROM teksten t JOIN versies v ON v.id = t.versie WHERE t.id = ?', t.origineel);

  const urls = [...new Set([...(p.bron.match(/https:\/\/[^\s)<>"]+/g) ?? []), ...bronnenVerschil(p.inhoud, p.nieuw).bij.map((b) => b.url), ...bronnenUit(p.nieuw).map((b) => b.url)])].slice(0, 10);
  await meld({ stap: 'bronnen', aantal: urls.length });
  const bronnen = await Promise.all(urls.map(haalBron));
  await meld({ stap: 'lezen' });
  const pad = padVan(v.tekst);
  const wijziging = [
    `Voorstel ${nr} van een bijdrager via de website, voor ${pad} (taal: ${t.taal}).`,
    `Motivatie van de indiener: ${p.motivatie}`, `Bron volgens de indiener: ${p.bron || '(geen)'}`, '',
    '--- Verschil (unified) ---', unifiedDiff(p.inhoud, p.nieuw), '--- Nieuwe versie, met regelnummers ---', genummerd(p.nieuw), '',
    ...(nl ? ['--- Nederlandse tekst (origineel; de vertaling moet hiermee kloppen) ---', nl.inhoud, ''] : []),
    `Bronpagina's die niet geladen konden worden: ${bronnen.filter((b) => !b.gelukt).map((b) => `${b.url} (${b.reden})`).join('; ') || 'geen'}`,
  ].join('\n');
  const uit = await vraag({ sleutel: env.ANTHROPIC_API_KEY, ...(await leesRegels()), bronnen, wijziging });
  const resultaat = { ...uit.resultaat, bronnen: bronnen.map(({ url, gelukt, reden }) => ({ url, gelukt, reden: reden || null })) };
  await doe(env, async () => ({
    stappen: [voegIn(env, 'adviezen', { voorstel: nr, voorstel_versie: v.versie, model: uit.model, resultaat: JSON.stringify(resultaat), door: ik.id, tijd: nu() })],
    log: [{ wie: ik.id, handeling: 'advies', soort: 'voorstel', doel: nr, gegevens: { model: uit.model, versie: v.versie, oordeel: resultaat.oordeel } }],
  }));
  return { ok: true };
}
