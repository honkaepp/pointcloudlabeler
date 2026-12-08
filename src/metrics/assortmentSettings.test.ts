import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { stripComments } from '../testing/sourceScan';
import {
  BUCKING_SETTINGS_KEY, DEFAULT_ASSORTMENTS, DEFAULT_BUCKING_SETTINGS, DEFAULT_STUMP_HEIGHT,
  getBuckingSettings, loadBuckingSettings, nextCustomId, normaliseBuckingSettings,
  reloadBuckingSettings, saveBuckingSettings, setBuckingSettings, subscribeBuckingSettings,
} from './assortmentSettings';

const read = (p: string) => stripComments(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'));

/** The node test environment has no localStorage; a real store, so what
 *  one panel writes is what the other reads back. */
function installStorage(): void {
  const map = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => { map.delete(k); },
    setItem: (k: string, v: string) => { map.set(k, String(v)); },
  } as Storage;
}

/** The Stem bucking panel's assortment table lived in component state:
 *  a market's own lengths, top diameters and prices were back at the
 *  Nordic defaults every time the panel closed. The Stem taper panel had
 *  a second, fixed table of its own that no control could change. Now
 *  there is one table, a preference kept across restarts, read by both. */
describe('the log-assortment table', () => {
  beforeEach(() => { installStorage(); localStorage.clear(); reloadBuckingSettings(); });

  it('starts at the Nordic defaults', () => {
    expect(loadBuckingSettings()).toEqual(DEFAULT_BUCKING_SETTINGS);
    expect(DEFAULT_ASSORTMENTS.map(a => a.id)).toEqual(['saw', 'pulp', 'energy']);
    expect(DEFAULT_STUMP_HEIGHT).toBe(0.10);
  });

  it('keeps an edit across a restart', () => {
    const mine = [{ id: 'saw', name: 'Sawlog', minTopDcm: 18, lengths: [4.0, 5.0], pricePerM3: 72, colour: '#6fa8dc' }];
    setBuckingSettings({ assortments: mine, stumpHeight: 0.2 });
    // A restart: nothing in memory, only what was stored.
    reloadBuckingSettings();
    expect(getBuckingSettings()).toEqual({ assortments: mine, stumpHeight: 0.2 });
    expect(JSON.parse(localStorage.getItem(BUCKING_SETTINGS_KEY)!).assortments[0].minTopDcm).toBe(18);
  });

  it('is one table: what one panel sets, the other hears of and reads at once', () => {
    let heard = 0;
    // The other panel, as useBuckingSettings subscribes it.
    const off = subscribeBuckingSettings(() => { heard++; });
    setBuckingSettings((s) => ({ assortments: [...s.assortments.slice(0, 1)] }));
    expect(heard).toBe(1);
    expect(getBuckingSettings().assortments.map(a => a.id)).toEqual(['saw']);
    off();
  });

  it('keeps an emptied table empty, and a table that is not a list as the defaults', () => {
    expect(normaliseBuckingSettings({ assortments: [] }).assortments).toEqual([]);
    expect(normaliseBuckingSettings({ assortments: 'nope' }).assortments).toEqual(DEFAULT_ASSORTMENTS);
    expect(normaliseBuckingSettings(null)).toEqual(DEFAULT_BUCKING_SETTINGS);
    localStorage.setItem(BUCKING_SETTINGS_KEY, '{not json');
    expect(loadBuckingSettings()).toEqual(DEFAULT_BUCKING_SETTINGS);
  });

  it('never hands the bucker a length that cannot advance a cut', () => {
    // A zero or negative module cut the same log forever (see buckTree).
    const s = normaliseBuckingSettings({ assortments: [{ id: 'x', name: 'X', minTopDcm: 10, lengths: [0, -2, 3, Number.NaN, 'a', 1e6], pricePerM3: 5, colour: '#123456' }] });
    expect(s.assortments[0].lengths).toEqual([3]);
  });

  it('repairs what a hand-edited settings.json can hold', () => {
    const s = normaliseBuckingSettings({
      stumpHeight: 40,
      assortments: [
        { id: 'a', name: '', minTopDcm: 'big', lengths: [3], pricePerM3: -1, colour: 'red' },
        { id: 'a', name: 'Second', minTopDcm: 900, lengths: [3], pricePerM3: 10, colour: '#abcdef' },
        { name: 'no id' },
        7,
      ],
    });
    expect(s.stumpHeight).toBe(3);
    expect(s.assortments).toHaveLength(2);
    expect(s.assortments[0]).toMatchObject({ id: 'a', name: 'a', minTopDcm: 0, pricePerM3: 0 });
    expect(s.assortments[0].colour).toMatch(/^#[0-9a-f]{6}$/i);
    // Two classes under one id would share every per-class total.
    expect(s.assortments[1]).toMatchObject({ id: 'a-2', minTopDcm: 200 });
  });

  it('saves what it would load', () => {
    const clean = saveBuckingSettings({ assortments: DEFAULT_ASSORTMENTS, stumpHeight: Number.NaN });
    expect(clean.stumpHeight).toBe(DEFAULT_STUMP_HEIGHT);
    expect(loadBuckingSettings()).toEqual(clean);
  });

  it('gives a new class an id no class has', () => {
    // custom${rows} collided once a row had been removed.
    const rows = [DEFAULT_ASSORTMENTS[0], DEFAULT_ASSORTMENTS[1], { ...DEFAULT_ASSORTMENTS[2], id: 'custom3' }];
    const removed = rows.filter(a => a.id !== 'pulp'); // two rows, one of them custom3
    expect(nextCustomId(rows)).toBe('custom4');
    expect(nextCustomId(removed)).toBe('custom2');
    const withTwo = [...removed, { ...DEFAULT_ASSORTMENTS[0], id: 'custom2' }];
    expect(nextCustomId(withTwo)).toBe('custom4');
  });
});

describe('both panels cut with it', () => {
  it('is kept across restarts by the settings mirror', () => {
    expect(read('src/persistence/settingsStore.ts')).toContain(`'${BUCKING_SETTINGS_KEY}'`);
  });

  it('the Stem bucking panel edits and reads the shared table', () => {
    const panel = read('src/components/shell/BuckingPanel.tsx');
    expect(panel).toMatch(/const \{ assortments, stumpHeight \} = useBuckingSettings\(\);/);
    expect(panel).toMatch(/<AssortmentEditor currency=\{currency\} \/>/);
    expect(panel, 'a table of its own again').not.toMatch(/useState<Assortment\[\]>/);
  });

  it('the Stem taper panel cuts with the same table and rules, and can edit it', () => {
    const panel = read('src/components/shell/StemTaperPanel.tsx');
    expect(panel).toMatch(/const \{ assortments \} = useBuckingSettings\(\);/);
    expect(panel).toMatch(/buckTaper\(sectionTaperPoints\(sections\), stumpM, assortments\)/);
    expect(panel).toMatch(/<AssortmentEditor currency=\{getCurrency\(\)\} \/>/);
    expect(panel, 'a fixed table of its own again').not.toMatch(/const ASSORTMENTS\b/);
    expect(panel, 'a second bucker of its own again').not.toMatch(/function bucketize/);
  });

  it('the editor stores every edit in the shared table', () => {
    const editor = read('src/components/shell/AssortmentEditor.tsx');
    expect(editor).toMatch(/setBuckingSettings\(\{ assortments: next \}\)/);
    expect(editor).toMatch(/id: nextCustomId\(assortments\)/);
  });
});
