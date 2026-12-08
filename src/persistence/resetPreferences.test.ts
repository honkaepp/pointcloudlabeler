// Resetting from inside the application: the panel layout alone, or
// every preference — in the browser store AND settings.json, so the next
// start does not copy them back.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { stripComments } from '../testing/sourceScan';

const invoke = vi.fn(async (..._args: unknown[]) => null);
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invoke(...args) }));

import {
  KEPT_KEY_PREFIXES, LAYOUT_KEYS, LAYOUT_RESET_EVENT, PANEL_POSITION_PREFIX, RESET_ALL_MESSAGE,
  isLayoutKey, isPreferenceKey, resetAllPreferences, resetPanelLayout,
} from './resetPreferences';

const read = (rel: string) => stripComments(readFileSync(new URL(rel, import.meta.url), 'utf8'));

let map: Map<string, string>;
function installStorage(): void {
  map = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => { map.delete(k); },
    setItem: (k: string, v: string) => { map.set(k, String(v)); },
  } as Storage;
}

const LAYOUT = {
  'pointcloudlabeler.panel.tools': '{"x":400,"y":300}',
  'pointcloudlabeler.panel.review': '{"x":9,"y":9}',
  'pointcloudlabeler-activity-groups': '{"view":false}',
  'pointcloudlabeler-activity-wide': '0',
  'pointcloudlabeler-display-sections': '{"looks":false}',
  'pointcloudlabeler-layers-files-open': '0',
};
const OTHER = {
  'tree-seg-keybindings': '{"edit.reset":"x"}',
  'tree-seg-theme': 'white',
  'pointcloudlabeler-looks': '[]',
  'pointcloudlabeler-views:/p/plot': '[]',
  'pointcloudlabeler-tour-seen:welcome': '1',
  'pointcloudlabeler-tour-editor-auto': '0',
  'pointcloudlabeler-currency': 'SEK',
};
const KEPT = {
  'pointcloudlabeler.rendererFailure.dismissedAt': '123',
  'pointcloudlabeler-file-layers:/p': '[]',
};

beforeEach(() => {
  installStorage();
  for (const [k, v] of Object.entries({ ...LAYOUT, ...OTHER, ...KEPT })) localStorage.setItem(k, v);
  invoke.mockClear();
});

describe('Reset panel layout', () => {
  it('forgets where the panels are and how the bar and sections fold, and nothing else', () => {
    const target = new EventTarget();
    const heard = vi.fn();
    target.addEventListener(LAYOUT_RESET_EVENT, heard);
    expect(resetPanelLayout(localStorage, target)).toBe(Object.keys(LAYOUT).length);
    for (const k of Object.keys(LAYOUT)) expect(map.has(k), k).toBe(false);
    for (const k of [...Object.keys(OTHER), ...Object.keys(KEPT)]) expect(map.has(k), k).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1); // the open panels put themselves back
  });
  it('knows the keys by the names their components keep them under', () => {
    expect(read('../components/shell/FloatingPanel.tsx')).toContain('const STORAGE_PREFIX = PANEL_POSITION_PREFIX;');
    expect(PANEL_POSITION_PREFIX).toBe('pointcloudlabeler.panel.');
    const owners: Record<string, string> = {
      'pointcloudlabeler-activity-groups': '../components/shell/ActivityBar.tsx',
      'pointcloudlabeler-activity-wide': '../components/shell/ActivityBar.tsx',
      'pointcloudlabeler-display-sections': '../components/shell/DisplayPanel.tsx',
      'pointcloudlabeler-layers-files-open': '../components/shell/ProjectFiles.tsx',
    };
    expect([...LAYOUT_KEYS].sort()).toEqual(Object.keys(owners).sort());
    for (const [k, file] of Object.entries(owners)) {
      const src = read(file);
      expect(src, file).toContain(`'${k}'`);
      expect(src, `${file} puts itself back`).toContain('onLayoutReset(');
    }
    expect(read('../components/shell/FloatingPanel.tsx')).toContain('onLayoutReset(');
    expect(isLayoutKey('pointcloudlabeler.panel.anything')).toBe(true);
    expect(isLayoutKey('tree-seg-theme')).toBe(false);
  });
});

describe('Reset all preferences', () => {
  it('clears every preference and empties settings.json, keeping what is not a choice', async () => {
    await resetAllPreferences();
    expect([...map.keys()].sort()).toEqual(Object.keys(KEPT).sort());
    expect(invoke).toHaveBeenCalledWith('settings_save', { value: {} });
  });
  it('covers every key settings.json mirrors, so a restart cannot bring one back', () => {
    const src = read('./settingsStore.ts');
    const set = /const PERSISTED_KEYS = new Set<string>\(\[([\s\S]*?)\]\);/.exec(src)![1];
    const keys = [...set.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThan(10);
    for (const k of keys) expect(isPreferenceKey(k), k).toBe(true);
    expect(KEPT_KEY_PREFIXES.length).toBeGreaterThan(0);
  });
  it('says what it resets and that the projects are not touched, before it runs', () => {
    for (const w of ['keyboard shortcuts', 'Looks', 'saved views', 'panel layout', 'tours']) expect(RESET_ALL_MESSAGE).toContain(w);
    expect(RESET_ALL_MESSAGE).toContain('projects are not touched');
  });
  it('is offered in the command palette and under Display → Appearance', () => {
    const shell = read('../components/shell/EditorShell.tsx');
    expect(shell).toContain("title: 'Reset panel layout'");
    expect(shell).toContain("title: 'Reset all preferences…'");
    const display = read('../components/shell/DisplayPanel.tsx');
    expect(display).toContain('onClick={runResetPanelLayout}');
    expect(display).toContain('runResetAllPreferences({ dirty, reopenDir: octree?.dir ?? null })');
  });
});
