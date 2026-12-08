// One key press, one action.
//
// The editor's shortcuts and the keys of its panels used to be separate
// window listeners, each acting on whatever reached it. So a key two of
// them knew ran twice: R in Tree review marked the tree reviewed AND reset
// the selected points to tree id 0; Esc while a polygon was being drawn
// cancelled it AND cleared the whole selection; Space finished it AND
// switched to camera mode.
//
// Now there is one listener and a stack of layers. A key goes to the
// layers in order — highest priority first, the newest first among equals
// — and the first that handles it takes it: no other layer sees it. The
// editor's own keybindings are the bottom layer (EditorShell); a panel
// pushes its layer while it handles keys, and a layer that has nothing to
// do with a key (Tree review's R with no tree selected) lets it through.

import { useEffect, useRef } from 'react';
import { eventToChord, getBindings, isRecording, type KeyActionId } from './keybindings';

/** What a layer does with a key press: true when it handled it, which
 *  ends the key's way down the stack. */
export type KeyLayerHandler = (chord: string, e: KeyboardEvent) => boolean;

/** Layer priorities. A gesture half-done with the mouse comes first (its
 *  Esc cancels it, not the selection), then a review walking through
 *  items, then an open panel, and the editor's own keys last. */
export const KEY_LAYER = {
  editor: 0,
  panel: 10,
  review: 20,
  gesture: 30,
} as const;

interface Layer { handle: KeyLayerHandler; priority: number; seq: number }

const layers: Layer[] = [];
let seq = 0;
let listening = false;

function onWindowKey(e: Event): void {
  routeKey(e as KeyboardEvent);
}

function syncListener(): void {
  if (typeof window === 'undefined') return;
  const want = layers.length > 0;
  if (want && !listening) window.addEventListener('keydown', onWindowKey);
  else if (!want && listening) window.removeEventListener('keydown', onWindowKey);
  listening = want;
}

/** Push a layer; returns the function that takes it off again. */
export function pushKeyLayer(handle: KeyLayerHandler, priority: number): () => void {
  const layer: Layer = { handle, priority, seq: ++seq };
  layers.push(layer);
  syncListener();
  return () => {
    const i = layers.indexOf(layer);
    if (i >= 0) layers.splice(i, 1);
    syncListener();
  };
}

/** A key typed into a field is text, never a shortcut. */
export function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  const tag = el?.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || !!el?.isContentEditable;
}

/** Hand a key press to the layers; true when one of them took it. */
export function routeKey(e: KeyboardEvent): boolean {
  // The Keyboard shortcuts panel is recording a chord: the key is its.
  if (isRecording()) return false;
  if (isTypingTarget(e.target)) return false;
  const chord = eventToChord(e);
  const order = layers.slice().sort((a, b) => b.priority - a.priority || b.seq - a.seq);
  for (const l of order) {
    if (l.handle(chord, e)) {
      e.preventDefault();
      return true;
    }
  }
  return false;
}

/** How many layers are on the stack (for the tests). */
export function keyLayerCount(): number {
  return layers.length;
}

/** A layer from actions: the key the user bound to each action runs its
 *  callback. A callback that returns false had nothing to do and lets the
 *  key go on down the stack. */
export function actionKeys(actions: Partial<Record<KeyActionId, () => boolean | void>>): KeyLayerHandler {
  return (chord) => {
    if (!chord) return false;
    const b = getBindings();
    for (const id of Object.keys(actions) as KeyActionId[]) {
      if (b[id] === chord && actions[id]!() !== false) return true;
    }
    return false;
  };
}

/** A layer on the stack while `enabled`. The handler is read through a
 *  ref, so it always sees the component's latest state without the layer
 *  being taken off and pushed again (which would change its place). */
export function useKeyLayer(enabled: boolean, handle: KeyLayerHandler, priority: number): void {
  const ref = useRef(handle);
  ref.current = handle;
  useEffect(() => {
    if (!enabled) return;
    return pushKeyLayer((chord, e) => ref.current(chord, e), priority);
  }, [enabled, priority]);
}

/** useKeyLayer over actionKeys: a panel's rebindable keys. */
export function useActionKeys(enabled: boolean, actions: Partial<Record<KeyActionId, () => boolean | void>>, priority: number): void {
  useKeyLayer(enabled, actionKeys(actions), priority);
}
