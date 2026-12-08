// settings.json, the copy of the preferences that survives a reset of the
// web view: a reset empties it for good, and the other window's writes do
// not bring back what this one removed.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// The store binds to localStorage when it loads, and follows the other
// window through `window`'s storage events: both exist before the import.
const h = vi.hoisted(() => {
  const map = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => { map.delete(k); },
    setItem: (k: string, v: string) => { map.set(k, String(v)); },
  } as Storage;
  const win = new EventTarget();
  (globalThis as unknown as { window: EventTarget }).window = win;
  const saved: Array<Record<string, string>> = [];
  return { map, win, saved };
});

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string, args?: { value: Record<string, string> }) => {
    if (cmd === 'settings_load') return { 'tree-seg-theme': 'white', 'tree-seg-autosave': '1' };
    if (cmd === 'settings_save') h.saved.push({ ...args!.value });
    return null;
  }),
}));

import { clearAllSettings, hydrateSettings } from './settingsStore';

function storageEvent(key: string | null, newValue: string | null): Event {
  return Object.assign(new Event('storage'), { key, newValue, storageArea: localStorage });
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('settings.json', () => {
  it('is copied into the browser store at the start', async () => {
    await hydrateSettings();
    expect(h.map.get('tree-seg-theme')).toBe('white');
    expect(h.map.get('tree-seg-autosave')).toBe('1');
  });

  it('follows the other window, so its removals are not written back', async () => {
    // the other window removed the theme (its reset) and flushed
    h.map.delete('tree-seg-theme');
    h.win.dispatchEvent(storageEvent('tree-seg-theme', null));
    // this window then changes something of its own
    localStorage.setItem('tree-seg-point-size', '3');
    await vi.advanceTimersByTimeAsync(400);
    const last = h.saved.at(-1)!;
    expect(last['tree-seg-point-size']).toBe('3');
    expect(last).not.toHaveProperty('tree-seg-theme');
  });

  it('is emptied by a reset, and a write still waiting does not put the old values back', async () => {
    localStorage.setItem('tree-seg-autosave', '0'); // a debounced write, pending
    localStorage.setItem('pointcloudlabeler-looks', '[]'); // not mirrored, a preference all the same
    h.saved.length = 0;
    await clearAllSettings((k) => k !== 'pointcloudlabeler.rendererFailure.dismissedAt');
    await vi.advanceTimersByTimeAsync(1000);
    expect(h.saved).toEqual([{}]);
    expect(h.map.has('tree-seg-autosave')).toBe(false);
    expect(h.map.has('pointcloudlabeler-looks')).toBe(false);
  });
});
