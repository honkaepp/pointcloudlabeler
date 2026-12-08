// How trees on a plot boundary are counted — one setting for every
// per-hectare figure, chosen in the Plot boundary panel.
//
// It used to be that panel's own state. The panel then showed
// edge-corrected stems and basal area per hectare, while the report, the
// thinning simulator and the Inventory tab divided EVERY segmented tree
// by the same boundary's area: trees standing outside the plot were
// counted as if they stood in it, and a boundary tree counted whole. Two
// screens quoted two stand densities for one plot, and the one going to
// a client was the inflated one.
//
// Not saved in plot.json. The boundary is a property of the dataset and
// the headless core reads that file too, refusing keys it does not know.
// How boundary trees are counted is the user's method, a preference like
// the currency, so it lives in localStorage under a key mirrored to
// settings.json (persistence/settingsStore.ts's PERSISTED_KEYS).

import { useSyncExternalStore } from 'react';
import type { EdgeCorrection } from '../components/shell/OctreeShellContext';

export const EDGE_CORRECTION_KEY = 'pointcloudlabeler-edge-correction';

export interface EdgeSetting {
  method: EdgeCorrection;
  /** Width of the halfcount band inside the boundary, metres. */
  halfcountBuffer: number;
}

export const DEFAULT_EDGE_SETTING: EdgeSetting = { method: 'crownArea', halfcountBuffer: 1.0 };

/** The Plot boundary panel's slider range for the halfcount band. */
export const HALFCOUNT_BUFFER_MIN = 0.1;
export const HALFCOUNT_BUFFER_MAX = 3;

const METHODS: readonly EdgeCorrection[] = ['none', 'halfcount', 'crownArea'];

/** Anything stored, or nothing, to a usable setting. A hand-edited or
 *  half-written value falls back field by field rather than throwing:
 *  every per-hectare figure divides through this. */
export function normaliseEdgeSetting(raw: unknown): EdgeSetting {
  const o = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const method = METHODS.includes(o.method as EdgeCorrection)
    ? o.method as EdgeCorrection
    : DEFAULT_EDGE_SETTING.method;
  const b = typeof o.halfcountBuffer === 'number' && Number.isFinite(o.halfcountBuffer)
    ? Math.min(HALFCOUNT_BUFFER_MAX, Math.max(HALFCOUNT_BUFFER_MIN, o.halfcountBuffer))
    : DEFAULT_EDGE_SETTING.halfcountBuffer;
  return { method, halfcountBuffer: b };
}

let current: EdgeSetting | null = null;
const listeners = new Set<() => void>();

export function getEdgeSetting(): EdgeSetting {
  if (current) return current;
  let stored: unknown = null;
  try {
    const raw = localStorage.getItem(EDGE_CORRECTION_KEY);
    stored = raw ? JSON.parse(raw) : null;
  } catch {
    // Storage disabled or a corrupt value: the default is still correct.
  }
  current = normaliseEdgeSetting(stored);
  return current;
}

export function setEdgeSetting(patch: Partial<EdgeSetting>): EdgeSetting {
  current = normaliseEdgeSetting({ ...getEdgeSetting(), ...patch });
  try {
    localStorage.setItem(EDGE_CORRECTION_KEY, JSON.stringify(current));
  } catch {
    /* the setting just doesn't persist */
  }
  for (const l of listeners) l();
  return current;
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

/** The current setting, re-rendering when the Plot boundary panel
 *  changes it — so an open report or thinning plan follows at once. */
export function useEdgeSetting(): EdgeSetting {
  return useSyncExternalStore(subscribe, getEdgeSetting, getEdgeSetting);
}

/** The method in the words the Plot boundary panel's chips use. */
export function edgeCorrectionLabel(s: EdgeSetting): string {
  if (s.method === 'none') return 'none (stem centre in or out)';
  if (s.method === 'halfcount') return `halfcount (${s.halfcountBuffer.toFixed(1)} m band)`;
  return 'crown area';
}

/** For tests: forget the cached value so the next read goes to storage. */
export function resetEdgeSettingCache(): void {
  current = null;
}
