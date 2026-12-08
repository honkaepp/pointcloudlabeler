// The log assortments — which logs a stem is cut into, and what each is
// worth — in one place, for every panel that bucks a stem.
//
// WHY THIS EXISTS
// ---------------
// The Stem bucking panel had an editable assortment table in component
// state, so every edit was gone the moment the panel closed: a forester
// who had typed their own market's lengths, top diameters and prices got
// the Nordic defaults back on reopening, with nothing saying so. The
// Stem taper panel had a second, fixed table of its own (a 3.7 m sawlog
// to a 16 cm top, a 3.0 m pulpwood log to 7 cm) under a comment saying
// the specs could be retuned — there was no control to retune them with —
// so the two panels bucked the same stem differently.
//
// Now both read this one table, and it is a preference: kept in
// localStorage under a key mirrored to settings.json (see
// persistence/settingsStore.ts's PERSISTED_KEYS), so it survives a
// restart and a WebView2 profile reset like every other setting, and an
// edit in either panel shows in the other at once.
//
// The defaults here must match the headless core's (src-tauri
// src/ops/bucking.rs); testing/forestryParity.test.ts holds them to it.

import { useSyncExternalStore } from 'react';
import { sanitizeLengths, type Assortment } from './bucking';

export const BUCKING_SETTINGS_KEY = 'pointcloudlabeler-bucking-assortments';

// Defaults: Finnish softwood market, autumn 2025 ballpark.
export const DEFAULT_ASSORTMENTS: Assortment[] = [
  { id: 'saw',    name: 'Sawlog',  minTopDcm: 16, lengths: [3.7, 4.0, 4.3, 4.6, 4.9, 5.2, 5.5], pricePerM3: 60, colour: '#6fa8dc' },
  { id: 'pulp',   name: 'Pulpwood',minTopDcm:  7, lengths: [2.7, 3.0, 3.3, 3.6, 3.9, 4.2, 4.5, 4.8, 5.0], pricePerM3: 30, colour: '#67d391' },
  { id: 'energy', name: 'Energy',  minTopDcm:  5, lengths: [2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0], pricePerM3: 15, colour: '#e6c068' },
];

/** Height of the first cut above the ground (m), the Stem bucking
 *  panel's default. */
export const DEFAULT_STUMP_HEIGHT = 0.10;

/** Colour of a class added with "+ Add class". */
export const CUSTOM_COLOUR = '#b489d9';

export interface BuckingSettings {
  /** In priority order: the bucker tries the first one first. */
  assortments: Assortment[];
  /** Stem bucking panel: first cut above the ground (m). */
  stumpHeight: number;
}

export const DEFAULT_BUCKING_SETTINGS: BuckingSettings = {
  assortments: DEFAULT_ASSORTMENTS,
  stumpHeight: DEFAULT_STUMP_HEIGHT,
};

const clamp = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;

/** One stored assortment made usable, or null when it is not one.
 *
 *  settings.json is a file a user can edit and JSON has no NaN, so
 *  whatever comes back is checked before the bucker sees it: a length
 *  of zero or below would cut the same log forever (see sanitizeLengths
 *  and buckTree), a non-number top diameter would accept every log. */
function normaliseAssortment(raw: unknown): Assortment | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o.id === 'string' ? o.id.trim().slice(0, 40) : '';
  if (!id) return null;
  const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 40) : id;
  const lengths = Array.isArray(o.lengths)
    ? sanitizeLengths(o.lengths.filter((l): l is number => typeof l === 'number')).filter(l => l <= 100)
    : [];
  return {
    id,
    name,
    // 0–200 cm: wider than any real top-diameter rule, narrow enough to
    // keep a typo from meaning "accept anything" or "accept nothing".
    minTopDcm: clamp(o.minTopDcm, 0, 200, 0),
    lengths,
    pricePerM3: clamp(o.pricePerM3, 0, 1e9, 0),
    colour: typeof o.colour === 'string' && /^#[0-9a-f]{6}$/i.test(o.colour) ? o.colour : CUSTOM_COLOUR,
  };
}

/** Validate whatever was stored into settings usable as-is. Total:
 *  every input maps to complete settings. An empty table is kept as
 *  empty — the user removed every class, and "Reset to Nordic defaults"
 *  is one click away — but a table that is not a list at all is the
 *  defaults. Ids are made unique, since every per-class figure is keyed
 *  by them. */
export function normaliseBuckingSettings(raw: unknown): BuckingSettings {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_BUCKING_SETTINGS;
  const o = raw as Record<string, unknown>;
  let assortments: Assortment[] = DEFAULT_ASSORTMENTS;
  if (Array.isArray(o.assortments)) {
    const seen = new Set<string>();
    assortments = [];
    for (const r of o.assortments) {
      const a = normaliseAssortment(r);
      if (!a) continue;
      let id = a.id;
      for (let k = 2; seen.has(id); k++) id = `${a.id}-${k}`;
      seen.add(id);
      assortments.push(id === a.id ? a : { ...a, id });
    }
  }
  return {
    assortments,
    // 0–3 m: a stump is never taller, and a stored typo must not start
    // every log above the stem it is cutting.
    stumpHeight: clamp(o.stumpHeight, 0, 3, DEFAULT_STUMP_HEIGHT),
  };
}

export function loadBuckingSettings(): BuckingSettings {
  try {
    const raw = localStorage.getItem(BUCKING_SETTINGS_KEY);
    if (!raw) return DEFAULT_BUCKING_SETTINGS;
    return normaliseBuckingSettings(JSON.parse(raw));
  } catch {
    // Unreadable storage, or a stored string that is not JSON — the
    // defaults are still a correct answer.
    return DEFAULT_BUCKING_SETTINGS;
  }
}

export function saveBuckingSettings(s: BuckingSettings): BuckingSettings {
  const clean = normaliseBuckingSettings(s);
  try {
    localStorage.setItem(BUCKING_SETTINGS_KEY, JSON.stringify(clean));
  } catch {
    /* preference just doesn't persist */
  }
  return clean;
}

/** An id for a new class that no class in the table has. `custom${n}`
 *  from the row count collided once a row had been removed: two classes
 *  under one id share every per-class total. */
export function nextCustomId(assortments: Assortment[]): string {
  const taken = new Set(assortments.map(a => a.id));
  let n = assortments.length;
  while (taken.has(`custom${n}`)) n++;
  return `custom${n}`;
}

// ---- One live table for every panel ---------------------------------

let current: BuckingSettings | null = null;
const listeners = new Set<() => void>();

/** The table as it stands, read from storage the first time. */
export function getBuckingSettings(): BuckingSettings {
  if (current === null) current = loadBuckingSettings();
  return current;
}

/** Change the table: stored, and every panel that shows it redrawn. */
export function setBuckingSettings(
  next: Partial<BuckingSettings> | ((s: BuckingSettings) => Partial<BuckingSettings>),
): BuckingSettings {
  const prev = getBuckingSettings();
  const patch = typeof next === 'function' ? next(prev) : next;
  current = saveBuckingSettings({ ...prev, ...patch });
  for (const l of [...listeners]) l();
  return current;
}

/** Forget the in-memory table so the next read comes from storage —
 *  for tests, and for a reset of every preference. */
export function reloadBuckingSettings(): void {
  current = null;
  for (const l of [...listeners]) l();
}

/** Hear of every change to the table. Returns the unsubscribe. */
export function subscribeBuckingSettings(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** The shared table, for a panel: re-renders when any panel edits it. */
export function useBuckingSettings(): BuckingSettings {
  return useSyncExternalStore(subscribeBuckingSettings, getBuckingSettings);
}
