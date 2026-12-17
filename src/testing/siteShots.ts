// A remote control for taking the documentation site's pictures
// (site/shots): the development server sends the application a step —
// open a dataset, show a panel, press a button, wait for a result — the
// application does it and says when it is done, and the driver then
// photographs the window. Nothing of it runs unless the
// development server was started with VITE_SITE_SHOTS=1: a built
// application never has the server to ask, and the flag is read when
// the development server compiles this file.
//
// The steps it understands are the ones a user takes with the mouse, by
// the names on the screen, so a picture shows what a user would see.

import { setViewTools } from '../components/shell/viewToolsStore';
import { useEffect, useRef } from 'react';
import { markTourSeen } from '../help/helpStore';

export const SHOTS_ON: boolean = import.meta.env.DEV && import.meta.env.VITE_SITE_SHOTS === '1';

/** What the parts of the application lend the remote control. */
interface Handles {
  app?: { openProject: (folder: string) => Promise<void>; setModule: (id: string) => void };
  editor?: { openDataset: (dir: string) => Promise<void> };
  shell?: {
    togglePanel: (id: never) => void;
    visiblePanels: Set<string>;
    setDisplay: (patch: Record<string, unknown>) => void;
    setFilters: (patch: Record<string, unknown>) => void;
    setTools: (patch: Record<string, unknown>) => void;
    api: { presetView: (k: 'top' | 'front' | 'side') => void; frameBox: (min: [number, number, number], max: [number, number, number]) => void } | null;
  };
}

const handles: Handles = {};

/** Lends `value` to the remote control as `name` while the component is
 *  mounted. Does nothing unless the pictures are being taken. */
export function useShotsHandle<K extends keyof Handles>(name: K, value: NonNullable<Handles[K]>): void {
  const ref = useRef(value);
  ref.current = value;
  useEffect(() => {
    if (!SHOTS_ON) return;
    // a proxy, so a step always reaches the latest render's functions
    handles[name] = new Proxy({} as NonNullable<Handles[K]>, {
      get: (_t, p) => (ref.current as Record<string | symbol, unknown>)[p],
    });
    return () => { delete handles[name]; };
  }, [name]);
}

export type ShotStep =
  | { do: 'project'; folder: string }
  | { do: 'module'; id: string }
  | { do: 'dataset'; dir: string }
  | { do: 'panels'; open: string[] }
  | { do: 'display'; patch: Record<string, unknown> }
  | { do: 'filters'; patch: Record<string, unknown> }
  | { do: 'tools'; patch: Record<string, unknown> }
  | { do: 'view'; preset: 'top' | 'front' | 'side' }
  | { do: 'frame'; min: [number, number, number]; max: [number, number, number] }
  | { do: 'click'; text: string; within?: string; nth?: number }
  | { do: 'fill'; label: string; value: string; within?: string }
  | { do: 'waitText'; text: string; within?: string; timeout?: number }
  | { do: 'waitGone'; text: string; within?: string; timeout?: number }
  | { do: 'scroll'; within: string; text: string }
  | { do: 'key'; key: string }
  /** The first drop-down offering `value` (waited for), set to it (a tab's dataset). */
  | { do: 'select'; value: string; within?: string }
  | { do: 'wait'; ms: number }
  /** The Views & video state (the X-ray view, which outlives its panel). */
  | { do: 'viewtools'; patch: Record<string, unknown> }
  /** Until the view has every node it asked for (the status bar's
   *  "(+n)" is gone), it stops loading more, or the timeout — the
   *  picture is taken either way; the answer says how far it got. */
  | { do: 'loaded'; timeout?: number };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function scope(within?: string): ParentNode {
  if (!within) return document;
  const el = document.querySelector(`[data-panel-window="${within}"]`);
  if (!el) throw new Error(`no panel "${within}" is open`);
  return el;
}

/** The element whose own text is `text` — a button, a tab, a link. */
function byText(text: string, within?: string, nth = 0): HTMLElement {
  const root = scope(within);
  const all = Array.from(root.querySelectorAll<HTMLElement>('button, a, [role="radio"], [role="tab"], summary, label'))
    .filter((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim() === text && el.offsetParent !== null);
  const el = all[nth];
  if (!el) throw new Error(`nothing reads "${text}"${within ? ` in ${within}` : ''}`);
  return el;
}

function hasText(text: string, within?: string): boolean {
  // a Document's own textContent is null: read its body
  try { const root = scope(within); return ((root instanceof Document ? root.body : (root as HTMLElement)).textContent ?? '').includes(text); } catch { return false; }
}

async function until(test: () => boolean, timeout: number, what: string) {
  const t0 = Date.now();
  while (!test()) {
    if (Date.now() - t0 > timeout) throw new Error(`waited ${Math.round(timeout / 1000)} s for ${what}`);
    await sleep(250);
  }
}

async function need<K extends keyof Handles>(name: K): Promise<NonNullable<Handles[K]>> {
  await until(() => !!handles[name], 30_000, `the ${name} to be ready`);
  return handles[name]!;
}

/** The status bar's drawn / loaded and nodes figures, as one line. */
function loadState(): string {
  const bar = Array.from(document.querySelectorAll<HTMLElement>('[title^="Octree nodes drawn"], [title^="Points drawn now"]'));
  return bar.map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()).join(' · ');
}

export async function runStep(s: ShotStep): Promise<string | void> {
  switch (s.do) {
    case 'project': await (await need('app')).openProject(s.folder); return;
    case 'module': (await need('app')).setModule(s.id); return;
    case 'dataset': await (await need('editor')).openDataset(s.dir); return;
    case 'panels': {
      const sh = await need('shell');
      for (const id of Array.from(sh.visiblePanels)) if (!s.open.includes(id)) sh.togglePanel(id as never);
      await sleep(50);
      for (const id of s.open) if (!sh.visiblePanels.has(id)) { sh.togglePanel(id as never); await sleep(120); }
      return;
    }
    case 'display': (await need('shell')).setDisplay(s.patch); return;
    case 'filters': (await need('shell')).setFilters(s.patch); return;
    case 'tools': (await need('shell')).setTools(s.patch); return;
    case 'view': (await need('shell')).api?.presetView(s.preset); return;
    case 'frame': (await need('shell')).api?.frameBox(s.min, s.max); return;
    case 'click': byText(s.text, s.within, s.nth).click(); return;
    case 'fill': {
      const root = scope(s.within);
      const input = root.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[aria-label="${s.label}"], [placeholder="${s.label}"]`);
      if (!input) throw new Error(`no field "${s.label}"`);
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set;
      setter?.call(input, s.value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('blur', { bubbles: true }));
      return;
    }
    case 'waitText': await until(() => hasText(s.text, s.within), s.timeout ?? 60_000, `"${s.text}"`); return;
    case 'waitGone': await until(() => !hasText(s.text, s.within), s.timeout ?? 60_000, `"${s.text}" to go`); return;
    case 'scroll': {
      const root = scope(s.within) as HTMLElement;
      const el = Array.from(root.querySelectorAll<HTMLElement>('*')).find((e) => e.children.length === 0 && (e.textContent ?? '').trim() === s.text);
      if (!el) throw new Error(`nothing reads "${s.text}" in ${s.within}`);
      el.scrollIntoView({ block: 'start' });
      return;
    }
    case 'key': window.dispatchEvent(new KeyboardEvent('keydown', { key: s.key, bubbles: true })); return;
    case 'wait': await sleep(s.ms); return;
    case 'select': {
      // a tab lists its datasets after it opens: wait for the one asked for
      const find = () => Array.from(scope(s.within).querySelectorAll<HTMLSelectElement>('select'))
        .find((el) => Array.from(el.options).some((o) => o.value === s.value));
      await until(() => !!find(), 30_000, `a drop-down offering "${s.value}"`);
      const sel = find()!;
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set?.call(sel, s.value);
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    case 'viewtools': setViewTools(s.patch); return;
    case 'loaded': {
      // Done when nothing is pending, or when the points loaded grew by
      // less than 3 % in the last 20 s (the budget is reached, or what
      // is left is too small to see).
      const t0 = Date.now();
      const loaded = () => {
        const m = /\/\s*([\d.]+)\s*([kM]?)\s*pts/.exec(loadState());
        return m ? Number(m[1]) * (m[2] === 'M' ? 1e6 : m[2] === 'k' ? 1e3 : 1) : 0;
      };
      const seen: Array<[number, number]> = [];
      await sleep(1000);
      while (hasText('(+') && Date.now() - t0 < (s.timeout ?? 180_000)) {
        const now = Date.now();
        const n = loaded();
        seen.push([now, n]);
        const back = seen.find(([t]) => now - t <= 20_000);
        if (back && now - t0 >= 30_000 && n > 0 && (n - back[1]) / n < 0.03) break;
        await sleep(500);
      }
      return `${loadState()} after ${Math.round((Date.now() - t0) / 1000)} s`;
    }
  }
}

/** Takes the steps the development server sends over its own module
 *  channel (Vite's hot-module connection — there only while the
 *  development server runs, never in a built application), and answers
 *  each with whether it worked. */
export function startShots(): void {
  const hot = import.meta.hot;
  if (!SHOTS_ON || !hot) return;
  // The first-run tours would stand in front of every picture.
  markTourSeen('welcome');
  markTourSeen('editor');
  hot.on('shots:step', async (step: ShotStep & { n: number }) => {
    let error: string | null = null;
    let info: string | null = null;
    try { info = (await runStep(step)) ?? null; } catch (e) { error = e instanceof Error ? e.message : String(e); }
    hot.send('shots:done', { n: step.n, error, info });
  });
  // until the driver answers, say the application is up
  const hello = setInterval(() => hot.send('shots:ready', {}), 500);
  hot.on('shots:go', () => clearInterval(hello));
}
