// Writes the site's example files (site/examples/<page>.json) from the
// kept outputs of the command-line runs (run-cli.ts): what each page's
// feature found on the Evo plot, and the commands with their real
// output. The pictures are added by the screenshot driver
// (site/shots/drive.ts), which keeps what this writes.
//
//   npx vite-node site/examples/make.ts -- --work <folder>

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Example, ExampleRun } from '../examples';
import { PAGES, TLS, AUTO, ALS } from './pages';
import { CLI_STEPS } from './steps';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export interface Run { args: string[]; seconds: number; output: unknown }
export type Runs = Record<string, Run | undefined>;

/** The command as a user would type it. */
export function commandLine(args: string[]): string {
  return ['pointcloudlabeler', ...args.map((a) => (/^[\w./:=,@+-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`))].join(' ');
}

/** A run's output as a page shows it: lists cut to their first items,
 *  long text to its first lines, numbers to six figures (large ones to
 *  the centimetre), no path of the machine it ran on. */
export function shortOutput(output: unknown, work: string, maxLines = 36): string {
  const cut = (v: unknown, depth: number): unknown => {
    if (Array.isArray(v)) {
      const keep = depth === 0 ? 2 : 3;
      const head = v.slice(0, keep).map((x) => cut(x, depth + 1));
      return v.length > keep ? [...head, `… ${v.length - keep} more`] : head;
    }
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, cut(x, depth + 1)]));
    }
    // six significant digits, but never fewer than two decimals' worth
    // of a large number: a coordinate cut to six digits is a wrong one
    if (typeof v === 'number' && !Number.isInteger(v)) return Math.abs(v) >= 1e4 ? Number(v.toFixed(2)) : Number(v.toPrecision(6));
    return v;
  };
  let text = typeof output === 'string' ? output : JSON.stringify(cut(output, 0), null, 2);
  text = text.split(resolve(work)).join('.').replace(/"\.\//g, '"').replace(/"… (\d+) more"/g, '… $1 more');
  const lines = text.split('\n');
  return lines.length > maxLines ? [...lines.slice(0, maxLines), `  … ${lines.length - maxLines} more lines`].join('\n') : text;
}

export const fmt = {
  int: (n: unknown) => (typeof n === 'number' ? Math.round(n).toLocaleString('en-GB').replace(/,/g, ' ') : '—'),
  num: (n: unknown, d = 1, unit = '') => (typeof n === 'number' && Number.isFinite(n) ? `${n.toFixed(d)}${unit ? ` ${unit}` : ''}` : '—'),
  pct: (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(0)} %` : '—'),
};

export function compose(work: string, version: string): number {
  const runs: Runs = {};
  const read = (key: string) => {
    if (!(key in runs)) {
      const f = join(resolve(work), 'outputs', `${key}.json`);
      runs[key] = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : undefined;
    }
    return runs[key];
  };
  let written = 0;
  for (const page of PAGES) {
    const have = page.runs.map(read);
    if (page.runs.length && have.some((r) => !r)) { console.log(`${page.id}: waits for ${page.runs.filter((_, i) => !have[i]).join(', ')}`); continue; }
    const file = join(ROOT, 'site/examples', `${page.id}.json`);
    const old: Partial<Example> = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    const cli: ExampleRun[] = page.runs.filter((k) => !page.hide?.includes(k)).map((k) => {
      const r = read(k)!;
      return { cmd: commandLine(r.args), output: shortOutput(r.output, work, page.maxLines), seconds: Math.round(r.seconds * 10) / 10 };
    });
    let results: Array<[string, string]> = [];
    try { results = page.results ? page.results((k) => read(k)?.output as never) : []; } catch (e) { console.log(`${page.id}: results failed: ${(e as Error).message}`); }
    const ex: Example = {
      id: page.id, data: page.data, intro: page.intro, version,
      images: old.images ?? [], results, cli,
    };
    writeFileSync(file, JSON.stringify(ex, null, 2) + '\n');
    written++;
  }
  // the command-line reference: each operation shown by its first run
  const seen = new Set<string>();
  for (const step of CLI_STEPS) {
    const id = opId(step.args);
    const r = read(step.key);
    if (seen.has(id) || !r) continue;
    seen.add(id);
    const ex: Example = {
      id: `op:${id}`, data: dataOf(step.args), version, images: [], results: [],
      cli: [{ cmd: commandLine(r.args), output: shortOutput(r.output, work, 24), seconds: Math.round(r.seconds * 10) / 10 }],
    };
    writeFileSync(join(ROOT, 'site/examples', `op-${id}.json`), JSON.stringify(ex, null, 2) + '\n');
    written++;
  }
  return written;
}

/** `dataset import …` → `dataset.import`, `transfer build-skeletons` → `transfer.buildSkeletons`. */
export function opId(args: string[]): string {
  return `${args[0]}.${args[1].replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase())}`;
}

/** Which of the plot's datasets a run reads. */
function dataOf(args: string[]): string {
  const dirs = args.filter((a) => a.startsWith('evo/octrees/'));
  const one = (d: string) => (d.endsWith('tls2021-auto') ? AUTO : d.endsWith('als2023') ? ALS : TLS);
  if (!dirs.length) return args.includes('Evo_HeliALS-TW_2023_1001.laz') ? ALS : args[0] === 'project' ? 'Evo plot 1001' : TLS;
  const names = [...new Set(dirs.map(one))];
  return names.length === 1 ? names[0] : names.join('; ');
}
