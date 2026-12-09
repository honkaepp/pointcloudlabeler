// A panel that edits the selection through the shell API (Tree review's
// Assign and split, the Branches and Stems panels' labels) must redraw
// the points and mark the dataset unsaved, as the toolbar's own edit
// does. It once only wrote the edit: Tree review's "Assign" reported the
// points taken while the view kept them grey and nothing offered a save.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stripComments } from '../testing/sourceScan';

const src = stripComments(readFileSync(new URL('./OctreeView.tsx', import.meta.url), 'utf8'));

/** The shell API's `name:` entry, up to the next key at its level. */
function entry(name: string): string {
  const at = src.indexOf(`      ${name}: (`);
  expect(at, `${name} in the shell API`).toBeGreaterThan(0);
  const [first, ...rest] = src.slice(at).split('\n');
  const stop = rest.findIndex((l) => /^ {6}[A-Za-z]+:/.test(l));
  return [first, ...rest.slice(0, stop)].join('\n');
}

describe('an edit made from a panel', () => {
  it('redraws the points and marks the dataset unsaved', () => {
    const body = entry('applyToSelection');
    expect(body).toContain('setStoreVersion(storeRef.current.version)');
    expect(body).toContain('setDirty(true)');
  });
  it('is done the same way as an edit of records', () => {
    const body = entry('applyToRecords');
    expect(body).toContain('setStoreVersion(storeRef.current.version)');
    expect(body).toContain('setDirty(true)');
  });
});
