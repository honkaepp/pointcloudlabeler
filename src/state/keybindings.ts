// Customizable editor keybindings — a single registry for every keyboard
// shortcut in the octree editor, with per-action overrides persisted to
// settings.json (via the localStorage mirror in settingsStore).
//
// Before this, shortcuts were hardcoded in two places (EditorShell's
// global handler + OctreeView's own keydown effects). They're now all
// driven from here: EditorShell installs ONE window keydown handler that
// looks the pressed chord up in this registry and dispatches the action.
// The Keybindings panel reads + rewrites the same overrides.
//
// A "chord" is a normalized string: zero or more modifiers in fixed order
// (mod, shift, alt) joined to a key by '+', e.g. "mod+s", "shift+z", "a",
// "Delete", "Escape", "F1", "Space". "mod" = Ctrl on Windows/Linux, ⌘ on
// macOS, so the same binding feels native on both.
//
// PANEL KEYS. Some actions belong to a panel or a review rather than to
// the editor: Tree review's R marks a tree reviewed, the stem review's
// Delete deletes a stem. They carry a `context` and are live only while
// that panel handles keys (state/keyLayers.ts), and then before the
// editor's own: one key press runs one action. So a panel key may share
// its chord with an editor key — R is also Reset selection to 0 — and
// that is not a conflict; two keys live at the same time on one chord are.

import { useSyncExternalStore } from 'react';

export type KeyActionId =
  | 'file.import' | 'file.save' | 'file.export'
  | 'edit.undo' | 'edit.redo'
  | 'edit.assign' | 'edit.reset' | 'edit.newTree'
  | 'edit.delete' | 'edit.restore' | 'edit.clearSelection'
  | 'edit.semStem' | 'edit.semBranch' | 'edit.semLeaf' | 'edit.semUnlabel'
  | 'mode.toggle' | 'mode.measure' | 'view.palette'
  | 'view.top' | 'view.front' | 'view.side' | 'view.edl' | 'view.ortho'
  | 'filter.hideUnassigned' | 'filter.isolate'
  | 'help.open'
  | 'colour.tree_id' | 'colour.height' | 'colour.intensity'
  | 'colour.classification' | 'colour.semantic' | 'colour.flat'
  // panel keys (see PANEL KEYS above)
  | 'review.prev' | 'review.next' | 'review.ok' | 'review.flag'
  | 'forestReview.prev' | 'forestReview.next' | 'forestReview.ok' | 'forestReview.end'
  | 'stemReview.move' | 'stemReview.radius' | 'stemReview.add' | 'stemReview.fit' | 'stemReview.delete'
  | 'branchReview.move' | 'branchReview.look'
  | 'slab.back' | 'slab.forward';

/** Where a panel key is live. */
export type KeyContext = 'treeReview' | 'stemReview' | 'branchReview' | 'slab';

export const KEY_CONTEXTS: Readonly<Record<KeyContext, { label: string; when: string }>> = {
  treeReview: { label: 'Tree review', when: 'while the Tree review panel is open' },
  stemReview: { label: 'Stem review', when: 'while the stem review runs' },
  branchReview: { label: 'Branch review', when: 'while the branch review runs' },
  slab: { label: 'Cross-section slab', when: 'while the slab is on' },
};

export interface KeyAction {
  id: KeyActionId;
  label: string;
  group: string;
  /** Default chord, '' when the action ships unbound (still customizable). */
  defaultChord: string;
  /** One-line hint shown in the panel. */
  hint?: string;
  /** A panel key: live only in these places, and there before the
   *  editor's own keys. Absent for the editor's keys, live everywhere. */
  context?: readonly KeyContext[];
}

// The canonical action list — order defines panel order within each group.
export const KEY_ACTIONS: readonly KeyAction[] = [
  { id: 'file.import',          group: 'File',   label: 'Open data (point clouds, archives, PTX)', defaultChord: 'o' },
  { id: 'file.save',            group: 'File',   label: 'Save edits',                  defaultChord: 'mod+s' },
  { id: 'file.export',          group: 'File',   label: 'Export cloud',               defaultChord: '' },

  { id: 'edit.assign',          group: 'Edit',   label: 'Assign active id to selection', defaultChord: 'a', hint: 'tree_id / deadwood / semantic — follows the colour mode' },
  { id: 'edit.reset',           group: 'Edit',   label: 'Reset selection to 0',        defaultChord: 'r', hint: 'unassign / unlabel the selected points' },
  { id: 'edit.newTree',         group: 'Edit',   label: 'New tree id',                 defaultChord: 'n' },
  { id: 'edit.delete',          group: 'Edit',   label: 'Delete selected points',      defaultChord: 'Delete' },
  { id: 'edit.restore',         group: 'Edit',   label: 'Restore deleted in selection', defaultChord: '' },
  { id: 'edit.clearSelection',  group: 'Edit',   label: 'Clear selection',             defaultChord: 'Escape' },
  { id: 'edit.undo',            group: 'Edit',   label: 'Undo',                        defaultChord: 'mod+z' },
  { id: 'edit.redo',            group: 'Edit',   label: 'Redo',                        defaultChord: 'mod+shift+z' },
  // These write the semantic label whatever the colour mode; Colour by
  // semantic is what shows it.
  { id: 'edit.semStem',         group: 'Edit',   label: 'Label selection as stem',     defaultChord: '1', hint: 'in any colour mode; Colour by semantic shows it' },
  { id: 'edit.semBranch',       group: 'Edit',   label: 'Label selection as branch',   defaultChord: '2', hint: 'in any colour mode; Colour by semantic shows it' },
  { id: 'edit.semLeaf',         group: 'Edit',   label: 'Label selection as leaf',     defaultChord: '4', hint: 'in any colour mode; Colour by semantic shows it' },
  { id: 'edit.semUnlabel',      group: 'Edit',   label: 'Remove semantic label',       defaultChord: '0', hint: 'in any colour mode; Colour by semantic shows it' },

  { id: 'mode.toggle',          group: 'Mode',   label: 'Toggle camera / edit',        defaultChord: 'Space' },
  { id: 'mode.measure',         group: 'Mode',   label: 'Toggle measure',              defaultChord: 'm' },
  { id: 'view.palette',         group: 'Mode',   label: 'Command palette',             defaultChord: 'mod+k' },
  { id: 'help.open',            group: 'Mode',   label: 'User guide (Help)',           defaultChord: 'shift+?', hint: 'the ? in a panel\'s title bar opens its own page' },

  { id: 'view.top',             group: 'View',   label: 'Top view',                    defaultChord: 'F1' },
  { id: 'view.front',           group: 'View',   label: 'Front view',                  defaultChord: 'F2' },
  { id: 'view.side',            group: 'View',   label: 'Side view',                   defaultChord: 'F3' },
  { id: 'view.edl',             group: 'View',   label: 'Toggle Eye-Dome lighting',    defaultChord: '' },
  { id: 'view.ortho',           group: 'View',   label: 'Perspective / parallel projection', defaultChord: '5' },

  { id: 'filter.hideUnassigned', group: 'Filter', label: 'Toggle hide unassigned',     defaultChord: 'h' },
  { id: 'filter.isolate',       group: 'Filter', label: 'Isolate active tree',         defaultChord: 'i' },

  { id: 'colour.tree_id',        group: 'Colour', label: 'Colour by tree id',          defaultChord: 't' },
  { id: 'colour.height',         group: 'Colour', label: 'Colour by height',           defaultChord: '' },
  { id: 'colour.intensity',      group: 'Colour', label: 'Colour by intensity',        defaultChord: '' },
  { id: 'colour.classification', group: 'Colour', label: 'Colour by classification',   defaultChord: '' },
  { id: 'colour.semantic',       group: 'Colour', label: 'Colour by semantic',         defaultChord: '' },
  { id: 'colour.flat',           group: 'Colour', label: 'Colour flat',                defaultChord: '' },

  // Panel keys (see PANEL KEYS at the top): the same defaults the panels
  // always had, now rebindable.
  { id: 'review.prev',          group: 'Tree review', context: ['treeReview'], label: 'Previous tree',               defaultChord: 'ArrowLeft' },
  { id: 'review.next',          group: 'Tree review', context: ['treeReview'], label: 'Next tree',                   defaultChord: 'ArrowRight' },
  { id: 'review.ok',            group: 'Tree review', context: ['treeReview'], label: '✓ Reviewed, then the next tree', defaultChord: 'r', hint: 'with a tree selected; again takes the mark off' },
  { id: 'review.flag',          group: 'Tree review', context: ['treeReview'], label: '⚑ Flag, then the next tree',  defaultChord: 'f', hint: 'with a tree selected; again takes the flag off' },

  { id: 'forestReview.prev',    group: 'Stem & branch review', context: ['stemReview', 'branchReview'], label: 'Previous stem / branch', defaultChord: 'ArrowLeft' },
  { id: 'forestReview.next',    group: 'Stem & branch review', context: ['stemReview', 'branchReview'], label: 'Next stem / branch, without marking', defaultChord: 'ArrowRight' },
  { id: 'forestReview.ok',      group: 'Stem & branch review', context: ['stemReview', 'branchReview'], label: 'It is right: mark it and go on', defaultChord: 'Enter', hint: 'OK ▶ of the stem review, Right ▶ of the branch review' },
  { id: 'forestReview.end',     group: 'Stem & branch review', context: ['stemReview', 'branchReview'], label: 'End the review',  defaultChord: 'Escape', hint: 'in the stem review it first ends a click mode' },

  { id: 'stemReview.move',      group: 'Stem review', context: ['stemReview'], label: 'Move: click the centre of the stem', defaultChord: 'm' },
  { id: 'stemReview.radius',    group: 'Stem review', context: ['stemReview'], label: 'Radius: click on the bark',    defaultChord: 'r' },
  { id: 'stemReview.add',       group: 'Stem review', context: ['stemReview'], label: 'Add: click a stem that has none', defaultChord: 'a' },
  { id: 'stemReview.fit',       group: 'Stem review', context: ['stemReview'], label: 'Fit the circle (virtual caliper)', defaultChord: 'f' },
  { id: 'stemReview.delete',    group: 'Stem review', context: ['stemReview'], label: 'Delete the stem',              defaultChord: 'Delete' },

  { id: 'branchReview.move',    group: 'Branch review', context: ['branchReview'], label: 'Move the branch to the other tree', defaultChord: 'm' },
  { id: 'branchReview.look',    group: 'Branch review', context: ['branchReview'], label: 'Look at the branch again',  defaultChord: 'l' },

  { id: 'slab.back',            group: 'Cross-section slab', context: ['slab'], label: 'Step the slab back one thickness', defaultChord: '[', hint: 'down, for a horizontal slab' },
  { id: 'slab.forward',         group: 'Cross-section slab', context: ['slab'], label: 'Step the slab on one thickness',  defaultChord: ']', hint: 'up, for a horizontal slab' },
];

/** The places an action's key is live in: its panel contexts, or
 *  'editor' for the editor's own keys, live everywhere. */
function placesOf(a: KeyAction): readonly string[] {
  return a.context ?? ['editor'];
}

/** True when two actions' keys can be live at the same moment in the same
 *  place, so one chord cannot serve both: two editor keys, or two keys of
 *  one panel. A panel key and an editor key may share a chord on purpose —
 *  the panel's runs while it handles keys (state/keyLayers.ts) — and so may
 *  the keys of two different panels. */
export function canClash(a: KeyAction, b: KeyAction): boolean {
  if (a.id === b.id) return false;
  const pb = placesOf(b);
  return placesOf(a).some((p) => pb.includes(p));
}

const ACTION_BY_ID = new Map<KeyActionId, KeyAction>(KEY_ACTIONS.map((a) => [a.id, a]));

/** The action registered under `id`. */
export function keyAction(id: KeyActionId): KeyAction {
  return ACTION_BY_ID.get(id)!;
}

/** Actions whose key really conflicts with `id`'s: the same chord, live at
 *  the same moment (only a hand-edited or old settings file can make one,
 *  as setBinding takes the chord from the other). */
export function bindingConflicts(id: KeyActionId, bindings: Record<KeyActionId, string> = snapshot): KeyActionId[] {
  const me = keyAction(id);
  const chord = bindings[id];
  if (!chord) return [];
  return KEY_ACTIONS.filter((a) => bindings[a.id] === chord && canClash(me, a)).map((a) => a.id);
}

/** Actions sharing `id`'s chord on purpose: a panel key and an editor key
 *  (the panel's wins while it handles keys), or keys of two panels. */
export function bindingOverlaps(id: KeyActionId, bindings: Record<KeyActionId, string> = snapshot): KeyActionId[] {
  const me = keyAction(id);
  const chord = bindings[id];
  if (!chord) return [];
  return KEY_ACTIONS.filter((a) => a.id !== id && bindings[a.id] === chord && !canClash(me, a)).map((a) => a.id);
}

/** " (R)" for a tooltip or a label, or '' when the action has no key. */
export function keySuffix(chord: string | undefined): string {
  return chord ? ` (${formatChord(chord)})` : '';
}

/** "Undo (Ctrl+Z)": an action's name with the user's key for it, or the
 *  name alone when it has none — for text made when it is shown, such as
 *  a confirmation. */
export function nameWithKey(id: KeyActionId, name: string = keyAction(id).label): string {
  return `${name}${keySuffix(snapshot[id])}`;
}

const STORAGE_KEY = 'tree-seg-keybindings';

// Override map id→chord. An entry of '' means "explicitly unbound" (the
// user cleared the default). Absent ⇒ fall back to the default.
let overrides: Record<string, string> = loadOverrides();
let snapshot: Record<KeyActionId, string> = computeSnapshot();
const listeners = new Set<() => void>();
// Set true by the Keybindings panel while it's capturing a chord, so the
// global dispatcher ignores the keystroke being recorded.
let recording = false;

function loadOverrides(): Record<string, string> {
  try {
    const s = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (s) {
      const parsed = JSON.parse(s);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, string>;
    }
  } catch { /* malformed ⇒ defaults */ }
  return {};
}

function computeSnapshot(): Record<KeyActionId, string> {
  const map = {} as Record<KeyActionId, string>;
  for (const a of KEY_ACTIONS) {
    map[a.id] = a.id in overrides ? overrides[a.id] : a.defaultChord;
  }
  return map;
}

function persist(): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides)); } catch { /* ignore */ }
  snapshot = computeSnapshot();
  for (const l of listeners) l();
}

export function subscribeBindings(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Current id→chord map. Stable reference until a binding changes, so it's
 *  safe as a useSyncExternalStore snapshot. */
export function getBindings(): Record<KeyActionId, string> {
  return snapshot;
}

/** React hook — re-renders when any binding changes. */
export function useKeybindings(): Record<KeyActionId, string> {
  return useSyncExternalStore(subscribeBindings, getBindings, getBindings);
}

/** Assign `chord` to `id`. Any OTHER action holding that chord and live at
 *  the same moment (canClash) is unbound first, so a key press always
 *  means one action; a panel key may keep sharing it with an editor key.
 *  Pass '' to clear. */
export function setBinding(id: KeyActionId, chord: string): void {
  if (chord) {
    const me = keyAction(id);
    for (const a of KEY_ACTIONS) {
      if (snapshot[a.id] === chord && canClash(me, a)) overrides[a.id] = '';
    }
  }
  const def = KEY_ACTIONS.find(a => a.id === id)?.defaultChord ?? '';
  if (chord === def) delete overrides[id]; // back to default ⇒ drop the override
  else overrides[id] = chord;
  persist();
}

/** Restore one action to its shipped default. */
export function resetBinding(id: KeyActionId): void {
  delete overrides[id];
  persist();
}

/** Restore every action to its shipped default. */
export function resetAllBindings(): void {
  overrides = {};
  persist();
}

export function setRecording(on: boolean): void { recording = on; }
export function isRecording(): boolean { return recording; }

// --- chord encoding -------------------------------------------------

const MAC = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);

/** True for a keydown that is ONLY a modifier (no real key yet) — used by
 *  the recorder to wait for the full chord. */
export function isModifierOnly(e: KeyboardEvent): boolean {
  return e.key === 'Shift' || e.key === 'Control' || e.key === 'Meta' || e.key === 'Alt' || e.key === 'AltGraph';
}

/** Normalize a KeyboardEvent into a chord string. AltGr is not a
 *  modifier here: on a Finnish or German keyboard [ and ] are AltGr+8 and
 *  AltGr+9, which Windows reports as Ctrl+Alt as well, and the key typed
 *  is what the binding names. */
export function eventToChord(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'> & { getModifierState?: (k: string) => boolean }): string {
  const altGr = typeof e.getModifierState === 'function' && e.getModifierState('AltGraph');
  const parts: string[] = [];
  if ((e.ctrlKey && !altGr) || e.metaKey) parts.push('mod');
  if (e.shiftKey) parts.push('shift');
  if (e.altKey && !altGr) parts.push('alt');
  let key = e.key;
  if (key === ' ' || key === 'Spacebar') key = 'Space';
  if (key.length === 1) key = key.toLowerCase();
  parts.push(key);
  return parts.join('+');
}

const KEY_LABEL: Record<string, string> = {
  Space: 'Space', Escape: 'Esc', Delete: 'Del', Backspace: '⌫', Enter: '↵',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
};

/** Pretty-print a chord for display: "mod+shift+z" → "⌘⇧Z" (mac) or
 *  "Ctrl+Shift+Z" (win/linux). '' → '—'. */
export function formatChord(chord: string): string {
  if (!chord) return '—';
  const parts = chord.split('+');
  const key = parts.pop() ?? '';
  const mods: string[] = [];
  for (const p of parts) {
    if (p === 'mod') mods.push(MAC ? '⌘' : 'Ctrl');
    else if (p === 'shift') mods.push(MAC ? '⇧' : 'Shift');
    else if (p === 'alt') mods.push(MAC ? '⌥' : 'Alt');
  }
  const k = KEY_LABEL[key] ?? (key.length === 1 ? key.toUpperCase() : key);
  // On mac the symbols read as a tight cluster (⌘⇧Z); elsewhere join with +.
  return MAC ? [...mods, k].join('') : [...mods, k].join('+');
}
