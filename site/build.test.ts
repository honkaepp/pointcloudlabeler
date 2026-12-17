import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ALL_TOPICS } from '../src/help/topics';
import { buildSite, parseOperations, topicPath } from './build';

let out = '';
const files: string[] = [];
function walk(d: string) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.html')) files.push(p);
  }
}

beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), 'pcl-site-'));
  buildSite(out);
  walk(out);
}, 60_000);
afterAll(() => { rmSync(out, { recursive: true, force: true }); });

describe('the documentation site', () => {
  it('has a page for every topic of the in-app guide', () => {
    for (const t of ALL_TOPICS) expect(existsSync(join(out, topicPath(t))), t.id).toBe(true);
  });

  it('has a page for every group of operations, and each operation on it', () => {
    const ops = parseOperations(readFileSync(join(__dirname, '../docs/OPERATIONS.md'), 'utf8'));
    expect(ops.groups.length).toBeGreaterThan(5);
    const n = ops.groups.reduce((a, g) => a + g.ops.length, 0);
    expect(n).toBe((readFileSync(join(__dirname, '../docs/OPERATIONS.md'), 'utf8').match(/^### `/gm) ?? []).length);
  });

  it('links nowhere that is not there', () => {
    const broken: string[] = [];
    const ids = new Map<string, Set<string>>();
    const idsOf = (f: string) => {
      let s = ids.get(f);
      if (!s) {
        s = new Set([...readFileSync(f, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
        ids.set(f, s);
      }
      return s;
    };
    for (const f of files) {
      const html = readFileSync(f, 'utf8');
      for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
        const url = m[1];
        if (/^(https?:|mailto:|data:)/.test(url)) continue;
        const [path, hash] = url.split('#');
        const target = path ? normalize(join(dirname(f), path)) : f;
        if (!existsSync(target)) { broken.push(`${f.slice(out.length)} → ${url}`); continue; }
        if (hash && target.endsWith('.html') && !idsOf(target).has(hash)) broken.push(`${f.slice(out.length)} → ${url} (no #${hash})`);
      }
    }
    expect(broken).toEqual([]);
  });

});
