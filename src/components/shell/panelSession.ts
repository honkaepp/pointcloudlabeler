// What a floating panel keeps while it is closed.
//
// A closed floating panel is unmounted — FloatingPanel renders nothing —
// and it has to be: several panels draw into the view, pick in it or
// filter it only while they are mounted. Their useState went with them.
// A caliper's readings, a growth comparison that took minutes, a fine
// registration's measurement: gone on ✕, without a word.
//
// The state such a panel has to keep lives here instead, outside the
// component, for the session:
//
//   - keyed by panel AND dataset, so reopening the panel on the same
//     dataset shows what it showed, another dataset starts clean, and
//     going back to the first brings its results back;
//   - in memory only. Nothing goes to disk and a restart starts every
//     panel clean. A preference that should survive a restart belongs in
//     localStorage, mirrored to settings.json (persistence/settingsStore.ts);
//   - written by a run that finishes after its panel closed too: the
//     setter is bound to the dataset the run started on, so a long run
//     is not lost by closing the panel while it works, and does not land
//     in another dataset's panel either.
//
// Only state goes here. Whatever a panel shows in the view (a layer, a
// filter, the world picker) stays owned by the mounted panel, so nothing
// comes back into the view by itself because a value was kept.

import { useCallback, useSyncExternalStore, type Dispatch, type SetStateAction } from 'react';
import type { PanelId } from './OctreeShellContext';

/** Which panel, on which dataset, a kept value belongs to. */
export type PanelScope = string & { readonly __panelScope: true };

const SEP = '\u0000';

export function panelScope(panel: PanelId, dataset: string | null | undefined): PanelScope {
  return `${panel}${SEP}${dataset ?? ''}` as PanelScope;
}

const values = new Map<string, unknown>();
const listeners = new Map<string, Set<() => void>>();

const keyOf = (scope: PanelScope, field: string) => `${scope}${SEP}${field}`;

function notify(key: string): void {
  const set = listeners.get(key);
  if (set) for (const l of [...set]) l();
}

/** Is there a value kept for this field? */
export function hasKept(scope: PanelScope, field: string): boolean {
  return values.has(keyOf(scope, field));
}

/** The kept value, or undefined when none is. */
export function readKept<T>(scope: PanelScope, field: string): T | undefined {
  return values.get(keyOf(scope, field)) as T | undefined;
}

/** Set a kept value the way a useState setter does: a value, or a
 *  function of the current one. Listeners hear of a real change only. */
export function updateKept<T>(scope: PanelScope, field: string, action: SetStateAction<T>, initial?: T): void {
  const key = keyOf(scope, field);
  const prev = (values.has(key) ? values.get(key) : initial) as T;
  const next = typeof action === 'function' ? (action as (p: T) => T)(prev) : action;
  if (values.has(key) && Object.is(prev, next)) return;
  values.set(key, next);
  notify(key);
}

/** Hear of changes to one kept field. Returns the unsubscribe. */
export function subscribeKept(scope: PanelScope, field: string, cb: () => void): () => void {
  const key = keyOf(scope, field);
  let set = listeners.get(key);
  if (!set) { set = new Set(); listeners.set(key, set); }
  set.add(cb);
  return () => {
    set!.delete(cb);
    if (set!.size === 0) listeners.delete(key);
  };
}

/** Drop what is kept: one panel's (on every dataset), or everything. */
export function forgetKept(panel?: PanelId): void {
  const prefix = panel ? `${panel}${SEP}` : '';
  for (const key of [...values.keys()]) {
    if (!key.startsWith(prefix)) continue;
    values.delete(key);
    notify(key);
  }
}

/** useState whose value outlives the component: kept under (scope,
 *  field) for the session. The setter is bound to the scope it was made
 *  in, so a run that finishes later writes where it started. */
export function usePanelState<T>(scope: PanelScope, field: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const key = keyOf(scope, field);
  // First use of this field on this dataset: seed it. Idempotent, so a
  // render that runs twice seeds once.
  if (!values.has(key)) values.set(key, typeof initial === 'function' ? (initial as () => T)() : initial);
  const subscribe = useCallback((cb: () => void) => subscribeKept(scope, field, cb), [scope, field]);
  const value = useSyncExternalStore(subscribe, () => values.get(key) as T);
  const set = useCallback<Dispatch<SetStateAction<T>>>(
    (action) => updateKept<T>(scope, field, action),
    [scope, field],
  );
  return [value, set];
}

/** useRef whose box outlives the component: the same object every time
 *  the panel mounts on this dataset. For values the panel reads but does
 *  not draw (the raw measurements a slider re-pairs, say). */
export function usePanelRef<T>(scope: PanelScope, field: string, initial: T): { current: T } {
  const key = keyOf(scope, field);
  let box = values.get(key) as { current: T } | undefined;
  if (!box) {
    box = { current: initial };
    values.set(key, box);
  }
  return box;
}
