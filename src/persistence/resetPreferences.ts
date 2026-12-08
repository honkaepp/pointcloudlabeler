// Putting the application's preferences back to how a fresh install has
// them, from inside the application.
//
// Before this the only way was to close the program and rename two folders
// (the help topic "Resetting settings, layout and tours" still gives it as
// the fallback), and a panel dragged somewhere awkward stayed there.
//
// Two resets:
// - the PANEL LAYOUT: where each floating panel sits, which activity bar
//   groups and Display sections are folded, how wide the activity bar is.
//   Applied at once: the components listening for LAYOUT_RESET_EVENT put
//   themselves back.
// - ALL PREFERENCES: everything this application keeps in the web view's
//   storage and its copy in settings.json (persistence/settingsStore.ts) —
//   shortcuts, Looks, saved views, filter presets, display choices, the
//   theme, autosave, currency and biomass defaults, the geodetic data
//   folder, the layout and the tours' seen-flags — except the few entries
//   in KEPT_KEYS, which are not choices. settings.json is emptied in the
//   same step, or the next start would copy the old values straight back.
//   The caller reloads the window afterwards, so every part of the program
//   reads its defaults again.
//
// Nothing here touches a project: datasets, edits, review marks and
// exports live in the project folders, and the recent projects list in
// its own file.

import { clearAllSettings } from './settingsStore';

/** Each floating panel's position (FloatingPanel.tsx), one key a panel. */
export const PANEL_POSITION_PREFIX = 'pointcloudlabeler.panel.';

/** The rest of the layout, by the keys their components keep it under:
 *  ActivityBar.tsx (groups, wide), DisplayPanel.tsx (sections) and
 *  ProjectFiles.tsx (the Layers panel's Files fold). */
export const LAYOUT_KEYS: readonly string[] = [
  'pointcloudlabeler-activity-groups',
  'pointcloudlabeler-activity-wide',
  'pointcloudlabeler-display-sections',
  'pointcloudlabeler-layers-files-open',
];

/** Kept by "Reset all preferences": what this machine remembers rather
 *  than what the user chose — a renderer failure notice already
 *  dismissed, and the files each project shows as layers. */
export const KEPT_KEY_PREFIXES: readonly string[] = [
  'pointcloudlabeler.rendererFailure.',
  'pointcloudlabeler-file-layers:',
];

/** Fired on window after the layout keys are cleared; the components
 *  that hold a layout in their state put it back to the default. */
export const LAYOUT_RESET_EVENT = 'pointcloudlabeler:layout-reset';

/** The part of Storage this needs (so a test can hand it a map). */
export interface PrefStore {
  readonly length: number;
  key(index: number): string | null;
  removeItem(key: string): void;
}

export function isLayoutKey(key: string): boolean {
  return key.startsWith(PANEL_POSITION_PREFIX) || LAYOUT_KEYS.includes(key);
}

export function isPreferenceKey(key: string): boolean {
  return !KEPT_KEY_PREFIXES.some((p) => key.startsWith(p));
}

function localStore(): PrefStore | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

/** The keys in `store` that `pick` accepts. */
export function storedKeys(store: PrefStore, pick: (key: string) => boolean): string[] {
  const out: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k !== null && pick(k)) out.push(k);
  }
  return out;
}

/** Forget the panel layout and tell the components to put theirs back.
 *  Returns how many entries were removed. */
export function resetPanelLayout(store: PrefStore | null = localStore(), target: EventTarget | null = typeof window !== 'undefined' ? window : null): number {
  let removed = 0;
  try {
    if (store) {
      for (const k of storedKeys(store, isLayoutKey)) { store.removeItem(k); removed++; }
    }
  } catch { /* storage unavailable: the components still put themselves back */ }
  target?.dispatchEvent(new Event(LAYOUT_RESET_EVENT));
  return removed;
}

/** Subscribe to the layout reset; returns the unsubscribe. */
export function onLayoutReset(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(LAYOUT_RESET_EVENT, cb);
  return () => window.removeEventListener(LAYOUT_RESET_EVENT, cb);
}

/** Forget every preference, in the web view's storage and in settings.json.
 *  The caller reloads the window afterwards. */
export async function resetAllPreferences(): Promise<void> {
  await clearAllSettings(isPreferenceKey);
}

/** What "Reset all preferences" says before it runs. */
export const RESET_ALL_MESSAGE = [
  'Reset all preferences to how a fresh install has them?',
  '',
  'This resets the keyboard shortcuts, your Looks, saved views and filter presets, the panel layout, the theme and the display choices (point size, heights, colours), autosave, the currency and biomass defaults, the geodetic data folder, and the tours, which run again.',
  '',
  'Your projects are not touched: their datasets, edits, review marks and exports stay as they are, and so does the recent projects list. The window reloads to finish.',
].join('\n');
