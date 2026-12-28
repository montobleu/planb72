// Bouwt de visuele tekstbewerker (src/tekstbewerker/) tot één bestand voor /bijdragen/bewerken/.
// De andere scripts van /bijdragen/ staan zo in public/; alleen dit deel gebruikt pakketten van npm.
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const pad = (p) => fileURLToPath(new URL(p, import.meta.url));
const uit = await build({
  entryPoints: [pad('../src/tekstbewerker/index.js')], outfile: pad('../public/bijdragen/editor.js'),
  bundle: true, minify: true, format: 'esm', target: 'es2022', metafile: true, legalComments: 'none', logLevel: 'warning',
});
// De licenties van de gebruikte pakketten vragen dat hun vermelding meegaat.
const pakketten = [...new Set(Object.keys(uit.metafile.inputs).map((f) => /.*node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(f)?.[1]).filter(Boolean))].sort();
const regels = pakketten.map((p) => { const j = JSON.parse(readFileSync(pad(`../node_modules/${p}/package.json`), 'utf8')); return `${p} ${j.version} (${j.license})`; });
const vreemd = regels.filter((r) => !/\((MIT|ISC|BSD-[23]-Clause|Apache-2\.0)\)$/.test(r));
if (vreemd.length) throw new Error(`Licentie nakijken: ${vreemd.join(', ')}`);
const doel = pad('../public/bijdragen/editor.js');
appendFileSync(doel, `/*! PlanB72, AGPL-3.0-or-later. Bevat: ${regels.join(', ')}. Licentieteksten: /bijdragen/editor-licenties.txt */\n`);
const licentie = (p) => { const map = pad(`../node_modules/${p}/`), f = readdirSync(map).find((x) => /^licen[sc]e/i.test(x)); return f && existsSync(map + f) ? readFileSync(map + f, 'utf8').trim() : ''; };
writeFileSync(pad('../public/bijdragen/editor-licenties.txt'), pakketten.map((p, i) => `${regels[i]}\n\n${licentie(p) || 'Zie https://www.npmjs.com/package/' + p}\n`).join(`\n${'-'.repeat(72)}\n\n`));
console.log(`tekstbewerker: ${Math.round(statSync(doel).size / 1000)} kB, ${pakketten.length} pakketten`);
