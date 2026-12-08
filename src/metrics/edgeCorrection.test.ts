import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_EDGE_SETTING, EDGE_CORRECTION_KEY, edgeCorrectionLabel, getEdgeSetting,
  normaliseEdgeSetting, resetEdgeSettingCache, setEdgeSetting,
} from './edgeCorrection';

/** The edge correction was the Plot boundary panel's own state, so the
 *  report, the thinning simulator and the Inventory tab could not count
 *  boundary trees the way the user had chosen — they counted every tree
 *  in the cloud instead. It is one shared preference now. */
describe('the shared edge correction', () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    });
    resetEdgeSettingCache();
  });
  afterEach(() => { vi.unstubAllGlobals(); resetEdgeSettingCache(); });

  it('starts at the panel\'s old default: crown area, a 1 m halfcount band', () => {
    expect(getEdgeSetting()).toEqual({ method: 'crownArea', halfcountBuffer: 1.0 });
    expect(DEFAULT_EDGE_SETTING).toEqual({ method: 'crownArea', halfcountBuffer: 1.0 });
  });

  it('keeps what was set, across a fresh read of storage', () => {
    setEdgeSetting({ method: 'halfcount' });
    setEdgeSetting({ halfcountBuffer: 2 });
    resetEdgeSettingCache();
    expect(getEdgeSetting()).toEqual({ method: 'halfcount', halfcountBuffer: 2 });
    expect(JSON.parse(store.get(EDGE_CORRECTION_KEY)!)).toEqual({ method: 'halfcount', halfcountBuffer: 2 });
  });

  it('reads a damaged value as the default, field by field', () => {
    expect(normaliseEdgeSetting({ method: 'everything', halfcountBuffer: 2 })).toEqual({ method: 'crownArea', halfcountBuffer: 2 });
    expect(normaliseEdgeSetting({ method: 'none', halfcountBuffer: 'x' })).toEqual({ method: 'none', halfcountBuffer: 1.0 });
    expect(normaliseEdgeSetting({ method: 'halfcount', halfcountBuffer: 99 }).halfcountBuffer).toBe(3);
    expect(normaliseEdgeSetting(null)).toEqual(DEFAULT_EDGE_SETTING);
    store.set(EDGE_CORRECTION_KEY, '{not json');
    resetEdgeSettingCache();
    expect(getEdgeSetting()).toEqual(DEFAULT_EDGE_SETTING);
  });

  it('names each method the way the panel does', () => {
    expect(edgeCorrectionLabel({ method: 'crownArea', halfcountBuffer: 1 })).toBe('crown area');
    expect(edgeCorrectionLabel({ method: 'halfcount', halfcountBuffer: 1.5 })).toBe('halfcount (1.5 m band)');
    expect(edgeCorrectionLabel({ method: 'none', halfcountBuffer: 1 })).toMatch(/^none/);
  });

  it('survives a restart: settings.json mirrors its key', () => {
    const settings = readFileSync(new URL('../persistence/settingsStore.ts', import.meta.url), 'utf8');
    expect(settings).toContain(`'${EDGE_CORRECTION_KEY}'`);
  });
});
