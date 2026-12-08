// One key press, one action: the layers take a key in order, and the one
// that handles it is the only one that runs.

import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { stripComments } from '../testing/sourceScan';
import { actionKeys, keyLayerCount, pushKeyLayer, routeKey, KEY_LAYER, type KeyLayerHandler } from './keyLayers';
import { getBindings, resetAllBindings, setBinding, setRecording, KEY_ACTIONS, type KeyActionId } from './keybindings';

const read = (rel: string) => stripComments(readFileSync(new URL(rel, import.meta.url), 'utf8'));

function press(key: string, mods: { ctrl?: boolean; shift?: boolean; alt?: boolean } = {}, target: unknown = null) {
  return {
    key, ctrlKey: !!mods.ctrl, metaKey: false, shiftKey: !!mods.shift, altKey: !!mods.alt, target,
    preventDefault: vi.fn(),
  } as unknown as KeyboardEvent & { preventDefault: ReturnType<typeof vi.fn> };
}

/** The editor's bottom layer as EditorShell builds it: its own keys only. */
function editorLayer(ran: string[]): KeyLayerHandler {
  return (chord) => {
    const b = getBindings();
    const a = KEY_ACTIONS.find((x) => !x.context && b[x.id] === chord);
    if (!a) return false;
    ran.push(a.id);
    return true;
  };
}

const pops: Array<() => void> = [];
function push(h: KeyLayerHandler, p: number) { pops.push(pushKeyLayer(h, p)); }

afterEach(() => {
  while (pops.length) pops.pop()!();
  resetAllBindings();
  setRecording(false);
});

describe('the key layers', () => {
  it('R in Tree review marks the tree and leaves the selected points alone', () => {
    const ran: string[] = [];
    push(editorLayer(ran), KEY_LAYER.editor);
    let treeSelected = true;
    push(actionKeys({
      'review.ok': () => { if (!treeSelected) return false; ran.push('review.ok'); },
      'review.flag': () => { if (!treeSelected) return false; ran.push('review.flag'); },
    }), KEY_LAYER.panel);

    const e = press('r');
    expect(routeKey(e)).toBe(true);
    expect(ran).toEqual(['review.ok']); // not also edit.reset
    expect(e.preventDefault).toHaveBeenCalled();

    // nothing to mark: the key goes on to the editor's Reset selection to 0
    treeSelected = false;
    ran.length = 0;
    routeKey(press('r'));
    expect(ran).toEqual(['edit.reset']);
  });

  it('follows the user\'s bindings: a panel key moved elsewhere frees its old key', () => {
    const ran: string[] = [];
    push(editorLayer(ran), KEY_LAYER.editor);
    push(actionKeys({ 'review.ok': () => { ran.push('review.ok'); } }), KEY_LAYER.panel);
    setBinding('review.ok', 'x');
    routeKey(press('r'));
    routeKey(press('x'));
    expect(ran).toEqual(['edit.reset', 'review.ok']);
  });

  it('a shape being drawn takes Space, Esc and Delete before everything else', () => {
    const ran: string[] = [];
    push(editorLayer(ran), KEY_LAYER.editor);
    push(actionKeys({ 'review.ok': () => { ran.push('review.ok'); } }), KEY_LAYER.panel);
    let drawing = true;
    push((chord) => {
      if (!drawing) return false;
      if (chord === 'Space' || chord === 'Escape' || chord === 'Delete') { ran.push(`shape:${chord}`); return true; }
      return false;
    }, KEY_LAYER.gesture);

    routeKey(press(' '));
    routeKey(press('Escape'));
    routeKey(press('Delete'));
    expect(ran).toEqual(['shape:Space', 'shape:Escape', 'shape:Delete']);

    // no shape: the same keys are the editor's again
    drawing = false;
    ran.length = 0;
    routeKey(press(' '));
    routeKey(press('Escape'));
    routeKey(press('Delete'));
    expect(ran).toEqual(['mode.toggle', 'edit.clearSelection', 'edit.delete']);
  });

  it('a review comes before an open panel; among equals the newest first', () => {
    const ran: string[] = [];
    push(actionKeys({ 'review.next': () => { ran.push('tree'); } }), KEY_LAYER.panel);
    push(actionKeys({ 'forestReview.next': () => { ran.push('stem'); } }), KEY_LAYER.review);
    routeKey(press('ArrowRight'));
    expect(ran).toEqual(['stem']);

    ran.length = 0;
    push((c) => { if (c !== 'ArrowRight') return false; ran.push('older'); return true; }, KEY_LAYER.gesture);
    push((c) => { if (c !== 'ArrowRight') return false; ran.push('newer'); return true; }, KEY_LAYER.gesture);
    routeKey(press('ArrowRight'));
    expect(ran).toEqual(['newer']);
  });

  it('leaves typing, a key being recorded and an unbound key alone', () => {
    const ran: string[] = [];
    push(editorLayer(ran), KEY_LAYER.editor);
    const field = press('r', {}, { tagName: 'INPUT' });
    expect(routeKey(field)).toBe(false);
    expect(field.preventDefault).not.toHaveBeenCalled();
    setRecording(true);
    expect(routeKey(press('r'))).toBe(false);
    setRecording(false);
    const free = press('q');
    expect(routeKey(free)).toBe(false);
    expect(free.preventDefault).not.toHaveBeenCalled();
    expect(ran).toEqual([]);
  });

  it('a layer taken off is gone', () => {
    const before = keyLayerCount();
    const pop = pushKeyLayer(() => true, KEY_LAYER.panel);
    expect(keyLayerCount()).toBe(before + 1);
    pop();
    pop(); // twice is harmless
    expect(keyLayerCount()).toBe(before);
  });
});

describe('the wiring', () => {
  it('every keydown listener of the editor goes through the layers', () => {
    // the editor's own keys are the bottom layer, and only its own
    const shell = read('../components/shell/EditorShell.tsx');
    expect(shell).toContain('}, KEY_LAYER.editor);');
    expect(shell).toContain('if (c && !a.context) m.set(c, a.id);');
    expect(shell).not.toContain("addEventListener('keydown'");
    // the panels and gestures push layers instead of listening themselves
    const layered: Array<[string, string]> = [
      ['../components/shell/TreeReviewPanel.tsx', 'KEY_LAYER.panel'],
      ['../components/shell/SlabPanel.tsx', 'KEY_LAYER.panel'],
      ['../components/shell/StemReview.tsx', 'KEY_LAYER.review'],
      ['../components/shell/BranchReview.tsx', 'KEY_LAYER.review'],
      ['../components/shell/HeightPanel.tsx', 'KEY_LAYER.gesture'],
      ['../components/shell/ForestSection.tsx', 'KEY_LAYER.gesture'],
      ['../components/shell/TreeShiftSection.tsx', 'KEY_LAYER.gesture'],
      ['../three/OctreeView.tsx', 'KEY_LAYER.gesture'],
    ];
    for (const [file, layer] of layered) {
      const src = read(file);
      expect(src, file).toContain(layer);
      expect(src, file).not.toContain("addEventListener('keydown'");
    }
  });
  it('each panel runs the keys it lists, by their action ids', () => {
    const panelKeys: Array<[string, KeyActionId[]]> = [
      ['../components/shell/TreeReviewPanel.tsx', ['review.prev', 'review.next', 'review.ok', 'review.flag']],
      ['../components/shell/SlabPanel.tsx', ['slab.back', 'slab.forward']],
      ['../components/shell/StemReview.tsx', ['forestReview.prev', 'forestReview.next', 'forestReview.ok', 'forestReview.end', 'stemReview.move', 'stemReview.radius', 'stemReview.add', 'stemReview.fit', 'stemReview.delete']],
      ['../components/shell/BranchReview.tsx', ['forestReview.prev', 'forestReview.next', 'forestReview.ok', 'forestReview.end', 'branchReview.move', 'branchReview.look']],
    ];
    const used = new Set<string>();
    for (const [file, ids] of panelKeys) {
      const src = read(file);
      for (const id of ids) { expect(src, `${file} runs ${id}`).toContain(`'${id}': () =>`); used.add(id); }
    }
    // and no panel key is left without a panel to run it
    for (const a of KEY_ACTIONS.filter((x) => x.context)) expect(used.has(a.id), a.id).toBe(true);
  });
});
