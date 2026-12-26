// Meet de zoeklaag van /app/vraag/ op de evaluatieset (tests/vraag/vragen.mjs). Eerst `npm run build`.
//   node tests/vraag/meet.mjs [-v]    -v toont elke vraag die niet in de top 3 zit
// Telt de getoonde passages; de aparte verwijzing bij acute woorden telt niet mee.
import { pathToFileURL } from 'node:url';
import { leesInhoud } from '../../scripts/vraagindex.mjs';
import { acutePaginas, leesIndex, maakIndex, zoek } from '../../src/lib/vraag/index.ts';
import { VRAGEN } from './vragen.mjs';

export async function meet(uitgebreid = false) {
  const uit = {};
  for (const taal of Object.keys(VRAGEN)) {
    const { paginas, bronnen } = await leesInhoud(taal);
    const ix = leesIndex(maakIndex(taal, paginas, bronnen));
    uit[taal] = {};
    for (const deel of ['afstellen', 'blind']) {
      const r = { aantal: 0, top1: 0, top3: 0, sterk: 0, buiten: 0, buitenGoed: 0 };
      for (const [vraag, verwacht] of VRAGEN[taal][deel]) {
        const u = zoek(ix, vraag);
        if (verwacht === null) {
          r.buiten++;
          if (!u.sterk) r.buitenGoed++;
          else if (uitgebreid) console.log(`${taal} ${deel} NIET IN GIDS maar toch: ${vraag} (${u.dekking.toFixed(2)}) ${u.treffers[0]?.pagina.pad}`);
          continue;
        }
        const goed = verwacht.split('|');
        const plaats = u.treffers.findIndex((t) => goed.includes(t.pagina.pad));
        r.aantal++;
        if (plaats === 0) r.top1++;
        if (plaats >= 0 && plaats < 3) r.top3++;
        if (u.sterk) r.sterk++;
        if (uitgebreid && (plaats < 0 || plaats > 2 || !u.sterk))
          console.log(`${taal} ${deel} plaats ${plaats + 1} dekking ${u.dekking.toFixed(2)} | ${vraag}\n     kreeg: ${u.treffers.slice(0, 3).map((t) => `${t.pagina.pad}#${t.passage.anker} ${t.score.toFixed(1)}`).join('  ')}\n     acuut: ${acutePaginas(vraag, taal).join(' ')}`);
      }
      uit[taal][deel] = r;
    }
  }
  return uit;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pct = (a, b) => `${a}/${b} (${Math.round((100 * a) / b)} %)`;
  for (const [taal, delen] of Object.entries(await meet(process.argv.includes('-v'))))
    for (const [deel, r] of Object.entries(delen))
      console.log(`${taal} ${deel}: top-1 ${pct(r.top1, r.aantal)}, top-3 ${pct(r.top3, r.aantal)}, gevonden genoemd ${pct(r.sterk, r.aantal)}${r.buiten ? `, buiten de gidsen herkend ${pct(r.buitenGoed, r.buiten)}` : ''}`);
}
