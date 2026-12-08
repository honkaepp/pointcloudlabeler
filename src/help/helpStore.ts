// Who wants the Help centre open, on which topic, and which tour to run.
// Anything can ask — a panel's "?", the Help menu, the command palette,
// the key — and the one Help host in App answers (HelpHost.tsx).

import { useSyncExternalStore } from 'react';

export type TourId = 'welcome' | 'editor';

interface HelpState {
  open: boolean;
  /** The topic shown; null shows the guide's start page. */
  topic: string | null;
  /** A tour asked for (from the menu or the palette), or null. */
  tour: TourId | null;
  /** Bumped on every request, so asking again for the same thing still
   *  reaches a host that already shows it. */
  tick: number;
}

let state: HelpState = { open: false, topic: null, tour: null, tick: 0 };
const listeners = new Set<() => void>();
const emit = () => { for (const l of listeners) l(); };

export function openHelp(topic: string | null = null): void {
  state = { ...state, open: true, topic, tick: state.tick + 1 };
  emit();
}

export function closeHelp(): void {
  state = { ...state, open: false, tick: state.tick + 1 };
  emit();
}

export function startTour(tour: TourId): void {
  state = { ...state, open: false, tour, tick: state.tick + 1 };
  emit();
}

export function endTour(): void {
  if (state.tour === null) return;
  state = { ...state, tour: null, tick: state.tick + 1 };
  emit();
}

export function getHelpState(): HelpState {
  return state;
}

export function useHelpStore(): HelpState {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => state,
    () => state,
  );
}

// ---------------------------------------------------------------------------
// what has been seen, on this machine

const SEEN_PREFIX = 'pointcloudlabeler-tour-seen:';

export function tourSeen(tour: TourId): boolean {
  try { return localStorage.getItem(SEEN_PREFIX + tour) === '1'; } catch { return true; }
}

export function markTourSeen(tour: TourId): void {
  try { localStorage.setItem(SEEN_PREFIX + tour, '1'); } catch { /* storage unavailable */ }
}
