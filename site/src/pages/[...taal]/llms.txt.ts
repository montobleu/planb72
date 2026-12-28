// /llms.txt, /fr/llms.txt, ... volgens https://llmstxt.org: een overzicht voor taalmodellen van wat PlanB72 bevat,
// met de voorwaarden waaronder ze de inhoud mogen gebruiken. Wordt bij elke build opnieuw gemaakt.
// De voorwaarden staan in elke taal ook in het Engels, zodat geen model ze mist. Houd ze gelijk met
// public/robots.txt, public/.well-known/tdmrep.json en llms.txt in de hoofdmap van de repository.
// De beheeromgeving (/beheer/) is geen inhoud en staat hier bewust niet in.
import type { APIRoute } from 'astro';
import { pad, TAALNAMEN, TALEN, taalPaden, type Taal } from '../../i18n/talen';
import { LLMS } from '../../i18n/llms';
import { inhoud } from '../../lib/inhoud';
import { landen } from '../../lib/data';

export const getStaticPaths = taalPaden;
const SITE = 'https://planb72.org';

export const GET: APIRoute<{ taal: Taal }> = async ({ props: { taal } }) => {
  const t = LLMS[taal];
  const regel = (p: string, titel: string, kort: string) => `- [${titel}](${SITE}${pad(taal, p)}): ${kort.replace(/\s+/g, ' ').trim()}`;
  const deel = async (soort: 'scenarios' | 'eerstehulp' | 'gidsen', p: string) =>
    (await inhoud(soort, taal)).map((x) => regel(`/app/${p}/${x.id}/`, x.titel, x.kort)).join('\n');

  const tekst = `# PlanB72

> ${t.samenvatting(landen.length)}

## ${t.regelsKop}

${t.regels.map((r) => `- ${r}`).join('\n')}
${taal === 'en' ? '' : `
## ${LLMS.en.regelsKop}

${LLMS.en.regels.map((r) => `- ${r}`).join('\n')}
`}
## ${t.scenarios}

${await deel('scenarios', 'wat-nu')}

## ${t.eerstehulp}

${await deel('eerstehulp', 'eerste-hulp')}

## ${t.gidsen}

${await deel('gidsen', 'gids')}

## ${t.overige}

${t.links.map(([p, titel, kort]) => regel(p, titel, kort)).join('\n')}

## Optional

${TALEN.filter((x) => x !== taal).map((x) => `- [${TAALNAMEN[x]}](${SITE}${pad(x, '/llms.txt')})`).join('\n')}
- [GitHub](https://github.com/montobleu/planb72)
`;
  return new Response(tekst, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
