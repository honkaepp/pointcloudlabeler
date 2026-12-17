// Takes the documentation site's pictures: starts the development server
// with the remote control on (src/testing/siteShots.ts), starts the
// application under a virtual X display, walks each picture's steps in
// the application, and photographs the window.
//
//   npx vite-node site/shots/drive.ts -- --app <the editor binary, a debug build> \
//        --project <project folder> [--only ground,segment] [--profile <folder>]
//
// Linux, with Xvfb, xdotool and ImageMagick. The binary must be a debug
// build without the bundled frontend (`cargo build` in src-tauri, not
// `tauri build`), so it loads the pages from this development server —
// and run it from the RELEASE tree, so the pictures show the published
// edition. A fresh profile under the work folder keeps the user's own
// layout, looks and recent files out of the pictures.

import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { createServer, type Plugin } from 'vite';
import type { ShotStep } from '../../src/testing/siteShots';
import { SHOTS, type Shot } from './plan';
import { TLS, AUTO, ALS } from '../examples/pages';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const APP = opt('app');
const PROJECT = opt('project');
const ONLY = opt('only')?.split(',');
const OUT_IMG = join(ROOT, 'site/examples/img');
const OUT_JSON = join(ROOT, 'site/examples');
const DISPLAY = ':97';
const SCALE = 2;                 // GDK_SCALE: the window is drawn at 2× and photographed so
const W = 1600, H = 1000;        // the window in CSS pixels

if (!APP || !PROJECT) {
  console.error('usage: drive.ts --app <editor binary> --project <project folder> [--only ids]');
  process.exit(2);
}

// ------------------------------------------------- the step channel

interface Pending { n: number; resolve: (e: string | null) => void }
let n = 0;
let ready = false;
let send: ((step: ShotStep & { n: number }) => void) | null = null;
const pending = new Map<number, Pending>();

/** The step channel: Vite's own module connection to the application
 *  (src/testing/siteShots.ts listens on it while VITE_SITE_SHOTS is set). */
function shotsPlugin(): Plugin {
  return {
    name: 'site-shots',
    configureServer(server) {
      send = (step) => server.ws.send('shots:step', step);
      server.ws.on('shots:ready', () => { if (!ready) { ready = true; server.ws.send('shots:go', {}); } });
      server.ws.on('shots:done', (data: { n: number; error: string | null; info?: string | null }) => {
        const p = pending.get(data.n);
        if (data.info) process.stdout.write(`[${data.info}] `);
        if (p) { pending.delete(data.n); p.resolve(data.error); }
      });
    },
  };
}

/** One step, answered by the application — or given up six minutes
 *  after its own timeout, so one stuck picture does not stop the rest. */
function step(s: ShotStep): Promise<void> {
  return new Promise((ok, fail) => {
    const k = ++n;
    const wait = ('timeout' in s && typeof s.timeout === 'number' ? s.timeout : 0) + 360_000;
    const timer = setTimeout(() => { pending.delete(k); fail(new Error(`${s.do}: no answer in ${Math.round(wait / 60_000)} min`)); }, wait);
    pending.set(k, { n: k, resolve: (e) => { clearTimeout(timer); if (e) fail(new Error(`${s.do}: ${e}`)); else ok(); } });
    send!({ ...s, n: k });
  });
}

// ------------------------------------------------------- the window

const env = { ...process.env, DISPLAY };
const x = (...a: string[]) => execFileSync('xdotool', a, { env });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function startX(): ChildProcess {
  const xv = spawn('Xvfb', [DISPLAY, '-screen', '0', `${W * SCALE}x${(H + 40) * SCALE}x24`], { stdio: 'ignore' });
  return xv;
}

function startApp(profile: string): ChildProcess {
  rmSync(profile, { recursive: true, force: true });
  mkdirSync(profile, { recursive: true });
  return spawn('dbus-run-session', ['--', APP!], {
    env: {
      ...env, GDK_SCALE: String(SCALE), WEBKIT_DISABLE_COMPOSITING_MODE: '1',
      HOME: profile, XDG_CONFIG_HOME: join(profile, 'config'), XDG_DATA_HOME: join(profile, 'data'), XDG_CACHE_HOME: join(profile, 'cache'),
    },
    stdio: 'ignore',
  });
}

function fitWindow() {
  const id = execFileSync('xdotool', ['search', '--onlyvisible', '--name', 'PointCloudLabeler'], { env }).toString().trim().split('\n')[0];
  x('windowmove', id, '0', '0');
  x('windowsize', id, String(W * SCALE), String(H * SCALE));
}

/** The window's client area — below the native menu bar — in CSS pixels. */
const MENU = 25;
const REGIONS: Record<Shot['crop'], [number, number, number, number]> = {
  // the editor without its left bar: a panel and the cloud around it
  view: [240, 116, W - 240, H - 116 - 25],
  // everything below the native menu
  window: [0, MENU, W, H - MENU],
  // a tab: below the tab bar
  tab: [0, 76, W, H - 76],
};

function capture(shot: Shot, file: string): { width: number; height: number } {
  const [cx, cy, cw, ch] = shot.box ?? REGIONS[shot.crop];
  const out = join(OUT_IMG, file);
  // move the pointer off the window, so no tooltip or hover is in the picture
  x('mousemove', String(W * SCALE - 2), String((H + 38) * SCALE));
  execFileSync('import', ['-window', 'root', '-crop', `${cw * SCALE}x${ch * SCALE}+${cx * SCALE}+${(cy) * SCALE}`, '+repage',
    '-filter', 'Lanczos', '-resize', `${cw}x${ch}`, '-quality', '84', '-define', 'webp:method=6', out], { env });
  return { width: cw, height: ch };
}

// ------------------------------------------------------------- run

async function main() {
  mkdirSync(OUT_IMG, { recursive: true });
  process.env.VITE_SITE_SHOTS = '1';
  const server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), server: { port: 5173, strictPort: true }, plugins: [shotsPlugin()] });
  await server.listen();
  const xv = startX();
  await sleep(1500);
  const app = startApp(opt('profile') ?? join(tmpdir(), 'pcl-site-shots-profile'));
  const done = () => { try { app.kill(); } catch { /* gone */ } try { xv.kill(); } catch { /* gone */ } void server.close(); };
  process.on('exit', done);
  try {
    for (let t = 0; !ready; t++) { if (t > 240) throw new Error('the application never said it was up'); await sleep(500); }
    await sleep(2000);
    fitWindow();
    await sleep(1500);
    // the first-run tours
    for (let i = 0; i < 3; i++) { x('key', 'Escape'); await sleep(600); }
    await step({ do: 'project', folder: resolve(PROJECT!) });
    await sleep(2000);

    const examples = new Map<string, Record<string, unknown>>();
    for (const shot of SHOTS) {
      if (ONLY && !ONLY.includes(shot.id)) continue;
      process.stdout.write(`${shot.id}/${shot.file} … `);
      try {
        for (const s of shot.steps(resolve(PROJECT!))) await step(s);
        await sleep(shot.settle ?? 2500);
        const size = capture(shot, shot.file);
        const json = examples.get(shot.id) ?? readExample(shot.id);
        if (!json.data) json.data = shot.data ?? dataOf(shot);
        json.version ??= VERSION;
        const imgs = ((json.images as unknown[]) ?? []).filter((i) => (i as { file: string }).file !== shot.file);
        imgs.push({ file: shot.file, alt: shot.alt, caption: shot.caption, ...size });
        json.images = imgs.sort((a, b) => order(shot.id, (a as { file: string }).file) - order(shot.id, (b as { file: string }).file));
        examples.set(shot.id, json);
        writeFileSync(join(OUT_JSON, `${shot.id}.json`), JSON.stringify(json, null, 2) + '\n');
        console.log('ok');
      } catch (e) {
        console.log(`FAILED: ${(e as Error).message}`);
        for (let i = 0; i < 2; i++) { x('key', 'Escape'); await sleep(300); }
      }
    }
  } finally {
    done();
  }
  process.exit(0);
}

const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version as string;

/** What a picture shows, for a page that has no command-line example. */
function dataOf(shot: Shot): string {
  const open = shot.steps(resolve(PROJECT!)).filter((s) => s.do === 'dataset').map((s) => (s as { dir: string }).dir).pop() ?? '';
  if (open.endsWith('tls2021-auto')) return AUTO;
  if (open.endsWith('als2023')) return ALS;
  return TLS;
}

function readExample(id: string): Record<string, unknown> {
  const f = join(OUT_JSON, `${id}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { id, data: '' };
}

function order(id: string, file: string): number {
  const i = SHOTS.filter((s) => s.id === id).findIndex((s) => s.file === file);
  return i < 0 ? 99 : i;
}

void main().catch((e) => { console.error(e); process.exit(1); });
