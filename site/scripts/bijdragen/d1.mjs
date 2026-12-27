// Gedeelde hulp voor de scripts van de bijdragen: D1 lezen en schrijven via wrangler, git en opties.
// Standaard tegen de echte databank (--remote, omgeving beheer); met --local tegen die van `wrangler dev`.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { logHash, LOG_KOLOMMEN } from '../../public/bijdragen/keten.js';

export const SITE = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const REPO = resolve(SITE, '..');

/** Opties: --naam waarde of --naam=waarde; namen in `vlaggen` hebben geen waarde. */
export function opties(vlaggen = [], argv = process.argv.slice(2)) {
  const uit = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([a-z-]+)(?:=(.*))?$/s.exec(argv[i]);
    if (!m) throw new Error(`Onbekend argument: ${argv[i]}`);
    uit[m[1]] = m[2] ?? (['local', 'remote', ...vlaggen].includes(m[1]) ? true : argv[++i]);
  }
  if (Boolean(uit.local) === Boolean(uit.remote)) throw new Error('Kies --remote (de echte databank) of --local (die van wrangler dev).');
  return uit;
}

/** Aanhalingstekens verdubbelen; meer kent SQLite niet in een tekst. */
export const q = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
export const voegIn = (tabel, rij) => `INSERT INTO ${tabel} (${Object.keys(rij).join(', ')}) VALUES (${Object.values(rij).map(q).join(', ')});`;

export class Databank {
  /** @param {{ local?: boolean, config?: string, 'persist-to'?: string }} o */
  constructor(o) {
    this.args = ['wrangler', 'd1', 'execute', 'BIJDRAGEN', o.local ? '--local' : '--remote', '--yes', '--json'];
    if (o.config) this.args.push('--config', resolve(o.config)); else this.args.push('--env', 'beheer');
    if (o['persist-to']) this.args.push('--persist-to', resolve(o['persist-to']));
  }
  #voerUit(extra) {
    const r = spawnSync('npx', [...this.args, ...extra], { cwd: SITE, encoding: 'utf8', maxBuffer: 1 << 30, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' } });
    if (r.error) throw r.error;
    if (r.status !== 0) {
      const tekst = `${r.stdout}\n${r.stderr}`;
      throw new Error(/Couldn't find a D1 DB|no such table/i.test(tekst) ? 'De databank is nog niet ingesteld of gemigreerd. Zie docs/bijdragen.md.' : `wrangler: ${tekst.trim().slice(0, 1500)}`);
    }
    return r.stdout;
  }
  lees(sql) {
    const uit = this.#voerUit(['--command', sql]);
    return JSON.parse(uit.slice(uit.indexOf('[')))[0].results;
  }
  /** Alle rijen van een grote tabel, in stukken op rowid. */
  *alles(tabel, stuk, waar = '1 = 1') {
    for (let na = 0; ;) {
      const rijen = this.lees(`SELECT rowid AS _r, * FROM ${tabel} WHERE rowid > ${na} AND ${waar} ORDER BY rowid LIMIT ${stuk}`);
      for (const { _r, ...rij } of rijen) yield rij;
      if (rijen.length < stuk) return;
      na = rijen.at(-1)._r;
    }
  }
  /** Schrijf opdrachten samen weg, met logregels in de keten erbij. Mislukt er iets, dan gaat niets door. */
  async schrijf(opdrachten, log) {
    const laatste = this.lees('SELECT id, hash FROM logboek ORDER BY id DESC LIMIT 1')[0];
    let id = laatste?.id ?? 0, vorige_hash = laatste?.hash ?? '';
    const tijd = new Date().toISOString();
    const regels = [];
    for (const l of log) {
      const r = { id: ++id, tijd, wie: null, handeling: l.handeling, soort: l.soort, doel: String(l.doel), gegevens: JSON.stringify(l.gegevens ?? {}), vorige_hash };
      r.hash = vorige_hash = await logHash(r);
      regels.push(voegIn('logboek', Object.fromEntries(LOG_KOLOMMEN.map((k) => [k, r[k]]))));
    }
    const map = mkdtempSync(join(tmpdir(), 'pb72-'));
    try {
      const bestand = join(map, 'opdrachten.sql');
      writeFileSync(bestand, [...opdrachten, ...regels].join('\n') + '\n', { mode: 0o600 });
      this.#voerUit(['--file', bestand]);
    } finally { rmSync(map, { recursive: true, force: true }); }
  }
}

export function git(args, invoer) {
  const r = spawnSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 30, input: invoer });
  if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr.trim()}`);
  return r.stdout;
}

/** Hoofdprogramma met leesbare fouten. */
export function hoofd(url, main) {
  if (resolve(fileURLToPath(url)) !== resolve(process.argv[1] ?? '')) return;
  main().catch((e) => { console.error(`Mislukt: ${e.message}`); process.exitCode = 1; });
}
