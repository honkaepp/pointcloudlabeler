// Runs the site's command-line examples on the Evo demo plot and keeps
// each run's output, so the pages can be written from them (compose.ts)
// without running them again.
//
//   npx vite-node site/examples/run-cli.ts -- --bin <pointcloudlabeler> --work <folder> [--force id,…] [--only id,…]
//
// The work folder holds the two files of the demo dataset
// (doi:10.5281/zenodo.22810788): Evo_TLS_2021_1001.laz and
// Evo_HeliALS-TW_2023_1001.laz. Every command runs in it, so the paths a
// page shows are short and the same on any machine; outputs/ keeps what
// each printed, with how long it took.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CLI_STEPS } from './steps';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const BIN = opt('bin');
const WORK = opt('work');
const FORCE = new Set(opt('force')?.split(',') ?? []);
const ONLY = opt('only')?.split(',');
if (!BIN || !WORK) { console.error('usage: run-cli.ts --bin <pointcloudlabeler> --work <folder>'); process.exit(2); }

const out = join(resolve(WORK), 'outputs');
mkdirSync(out, { recursive: true });

for (const s of CLI_STEPS) {
  if (ONLY && !ONLY.includes(s.key)) continue;
  const file = join(out, `${s.key}.json`);
  if (existsSync(file) && !FORCE.has(s.key) && !FORCE.has('all')) { console.log(`${s.key}: kept`); continue; }
  process.stdout.write(`${s.key}: pointcloudlabeler ${s.args.join(' ')} … `);
  const t0 = Date.now();
  const r = spawnSync(resolve(BIN), s.args, { cwd: resolve(WORK), encoding: 'utf8', maxBuffer: 1 << 30 });
  const seconds = (Date.now() - t0) / 1000;
  if (r.status !== 0) {
    console.log(`FAILED (${r.status}) after ${seconds.toFixed(0)} s\n${(r.stderr ?? '').split('\n').slice(-8).join('\n')}`);
    if (s.required) process.exit(1);
    continue;
  }
  let json: unknown = null;
  try { json = JSON.parse(r.stdout); } catch { json = r.stdout; }
  writeFileSync(file, JSON.stringify({ args: s.args, seconds, output: json }, null, 2));
  console.log(`${seconds.toFixed(1)} s`);
}
