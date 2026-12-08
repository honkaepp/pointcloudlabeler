// The registry of every key: the panels' keys are in it, rebindable, and
// may share a key with the editor's on purpose; two keys live at the same
// moment never share one.

import { describe, it, expect, afterEach } from 'vitest';
import {
  KEY_ACTIONS, KEY_CONTEXTS, bindingConflicts, bindingOverlaps, canClash, eventToChord, getBindings, keyAction,
  keySuffix, nameWithKey, resetAllBindings, setBinding, type KeyActionId,
} from './keybindings';
import { topicById } from '../help/topics';

afterEach(() => resetAllBindings());

describe('the panel keys', () => {
  it('are rebindable actions with the keys the panels always had', () => {
    const d = (id: KeyActionId) => keyAction(id).defaultChord;
    expect([d('review.prev'), d('review.next'), d('review.ok'), d('review.flag')]).toEqual(['ArrowLeft', 'ArrowRight', 'r', 'f']);
    expect([d('slab.back'), d('slab.forward')]).toEqual(['[', ']']);
    expect([d('forestReview.prev'), d('forestReview.next'), d('forestReview.ok'), d('forestReview.end')]).toEqual(['ArrowLeft', 'ArrowRight', 'Enter', 'Escape']);
    expect([d('stemReview.move'), d('stemReview.radius'), d('stemReview.add'), d('stemReview.fit'), d('stemReview.delete')]).toEqual(['m', 'r', 'a', 'f', 'Delete']);
    expect([d('branchReview.move'), d('branchReview.look')]).toEqual(['m', 'l']);
    for (const a of KEY_ACTIONS.filter((x) => x.context)) {
      for (const c of a.context!) expect(KEY_CONTEXTS[c], `${a.id}: ${c}`).toBeTruthy();
    }
  });

  it('as shipped, share keys with the editor only on purpose, never in conflict', () => {
    for (const a of KEY_ACTIONS) expect(bindingConflicts(a.id), a.id).toEqual([]);
    // R: Reset selection to 0 in the editor, ✓ Reviewed in Tree review,
    // Radius in the stem review
    expect(bindingOverlaps('edit.reset').sort()).toEqual(['review.ok', 'stemReview.radius']);
    expect(bindingOverlaps('review.ok')).toContain('edit.reset');
    expect(bindingOverlaps('stemReview.delete')).toEqual(['edit.delete']);
  });

  it('a panel key and an editor key cannot clash; two keys of one panel, or two of the editor, can', () => {
    expect(canClash(keyAction('review.ok'), keyAction('edit.reset'))).toBe(false);
    expect(canClash(keyAction('review.next'), keyAction('forestReview.next'))).toBe(false);
    expect(canClash(keyAction('review.ok'), keyAction('review.flag'))).toBe(true);
    expect(canClash(keyAction('stemReview.fit'), keyAction('forestReview.ok'))).toBe(true); // both live in the stem review
    expect(canClash(keyAction('branchReview.look'), keyAction('stemReview.fit'))).toBe(false); // never live together
    expect(canClash(keyAction('edit.undo'), keyAction('file.save'))).toBe(true);
  });

  it('setting a key takes it from a key live at the same moment, and leaves the editor\'s', () => {
    setBinding('review.flag', 'r'); // Tree review's own ✓ Reviewed loses R
    expect(getBindings()['review.ok']).toBe('');
    expect(getBindings()['edit.reset']).toBe('r'); // the editor keeps it
    expect(getBindings()['stemReview.radius']).toBe('r');
    setBinding('edit.assign', 'r'); // an editor key takes it from the editor
    expect(getBindings()['edit.reset']).toBe('');
    expect(getBindings()['review.flag']).toBe('r');
  });

  it('are all in the keyboard shortcuts topic of the guide', () => {
    const body = topicById('keys')!.body;
    for (const a of KEY_ACTIONS) expect(body, a.id).toContain(`[[${a.id}]]`);
  });
});

describe('the semantic label keys', () => {
  it('say what they do: they label in any colour mode', () => {
    for (const id of ['edit.semStem', 'edit.semBranch', 'edit.semLeaf', 'edit.semUnlabel'] as const) {
      expect(keyAction(id).hint, id).not.toMatch(/^semantic mode$/);
      expect(keyAction(id).hint, id).toContain('any colour mode');
    }
  });
});

describe('a chord', () => {
  const ev = (key: string, m: { ctrl?: boolean; alt?: boolean; shift?: boolean; altGr?: boolean } = {}) => ({
    key, ctrlKey: !!m.ctrl, metaKey: false, shiftKey: !!m.shift, altKey: !!m.alt,
    getModifierState: (k: string) => k === 'AltGraph' && !!m.altGr,
  });
  it('is the key typed with AltGr, as on a Finnish keyboard', () => {
    // AltGr+8 types [ and Windows reports Ctrl and Alt with it
    expect(eventToChord(ev('[', { ctrl: true, alt: true, altGr: true }))).toBe('[');
    expect(eventToChord(ev('[', { ctrl: true, alt: true }))).toBe('mod+alt+[');
    expect(eventToChord(ev('Z', { ctrl: true, shift: true }))).toBe('mod+shift+z');
    expect(eventToChord(ev(' '))).toBe('Space');
  });
  it('is named in text by the user\'s key, or not at all when there is none', () => {
    expect(keySuffix('')).toBe('');
    expect(keySuffix('r')).toBe(' (R)');
    expect(nameWithKey('edit.undo')).toMatch(/^Undo \((Ctrl\+Z|⌘Z)\)$/);
    setBinding('edit.undo', '');
    expect(nameWithKey('edit.undo')).toBe('Undo');
  });
});
