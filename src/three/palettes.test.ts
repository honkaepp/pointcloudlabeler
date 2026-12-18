import { describe, it, expect, afterEach } from 'vitest';
import {
  TREE_PALETTES, DISTINCT_RGB, OKABE_ITO_RGB, setTreePalette, getTreePalette, treeIdColor, treeIdColor01, treeIdColorIn,
  hslToRgb, GOLDEN, TREE_SAT, TREE_LIGHT, cycleEntry,
} from './palette';
import { greyUnbranched, UNDER_BRANCH_GREY } from './branchPaint';
import { BRANCH_PALETTES, branchColor, branchColorIn, setBranchPalette, getBranchPalette } from '../persistence/branchStore';
import { DEFAULT_COLOUR_PREFS, colourPrefsOf, parseColourPrefs, touchesColourPrefs } from '../components/shell/colourPrefs';
import { DEFAULT_DISPLAY } from '../components/shell/OctreeShellContext';

const valid = (c: number[]) => c.length === 3 && c.every(v => Number.isInteger(v) && v >= 0 && v <= 255);

afterEach(() => { setTreePalette('vivid'); setBranchPalette('bright'); });

describe('the tree palettes', () => {
  it('give every id a colour in every palette, negative and odd ids included', () => {
    for (const p of TREE_PALETTES) {
      for (const id of [1, 2, 7, 8, 15, 16, 163, -1, -9999, 0, 2.5, NaN]) {
        expect(valid(treeIdColorIn(p.id, id)), `${p.id} ${id}`).toBe(true);
      }
    }
  });

  it('leave the default as it was', () => {
    expect(getTreePalette()).toBe('vivid');
    expect(treeIdColor(141)).toEqual(hslToRgb(141 * GOLDEN, TREE_SAT, TREE_LIGHT));
  });

  it('colour the trees with the palette chosen, everywhere at once', () => {
    setTreePalette('distinct');
    expect(treeIdColor(1)).toEqual([...DISTINCT_RGB[0]]);
    expect(treeIdColor(16), 'fifteen colours, then round again').toEqual([...DISTINCT_RGB[0]]);
    const f = treeIdColor01(2);
    expect(f.map(v => Math.round(v * 255))).toEqual([...DISTINCT_RGB[1]]);
    setTreePalette('colorblind');
    expect(treeIdColor(8)).toEqual([...OKABE_ITO_RGB[0]]);
  });

  it('never give neighbouring ids the same colour', () => {
    for (const p of TREE_PALETTES) {
      for (let id = 1; id < 60; id++) {
        expect(treeIdColorIn(p.id, id), `${p.id} ${id}`).not.toEqual(treeIdColorIn(p.id, id + 1));
      }
    }
  });

  it('keep the selection red and the active pink out of the fixed lists', () => {
    const near = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 60;
    for (const c of DISTINCT_RGB) {
      expect(near(c, [230, 30, 50]), `${c}`).toBe(false);
      expect(near(c, [255, 71, 188]), `${c}`).toBe(false);
    }
  });

  it('take an unknown name as the default', () => {
    setTreePalette('rainbow');
    expect(getTreePalette()).toBe('vivid');
    setTreePalette(undefined);
    expect(getTreePalette()).toBe('vivid');
  });

  it('wrap any id into a list', () => {
    expect(cycleEntry([1, 2, 3], 1)).toBe(1);
    expect(cycleEntry([1, 2, 3], 4)).toBe(1);
    expect(cycleEntry([1, 2, 3], 0)).toBe(3);
    expect(cycleEntry([1, 2, 3], -1)).toBe(2);
  });
});

describe('the branch palettes', () => {
  it('give every branch a colour in every palette', () => {
    for (const p of BRANCH_PALETTES) for (const id of [1, 5, 12, 13, 99, -2]) expect(valid(branchColorIn(p.id, id))).toBe(true);
  });
  it('paint with the palette chosen, the default as it was', () => {
    expect(branchColor(1)).toEqual([255, 196, 0]);
    setBranchPalette('colorblind');
    expect(branchColor(1)).toEqual([...OKABE_ITO_RGB[0]]);
    setBranchPalette('nonsense');
    expect(getBranchPalette()).toBe('bright');
  });
});

describe('a cut tree under its painted branches', () => {
  it('goes grey outside its branches, a selection and other trees as they were', () => {
    const ids = [7, 7, 7, 8, 0, 7];
    const colors = new Uint8Array(ids.length * 3).fill(9);
    const inBranch = new Map([[1, 4]]);
    const sel = [0, 0, 0, 0, 0, 1];
    const n = greyUnbranched(colors, ids, new Set([7]), inBranch, sel);
    expect(n).toBe(2);
    expect([...colors.slice(0, 3)]).toEqual([...UNDER_BRANCH_GREY]);
    expect([...colors.slice(3, 6)], 'in a branch').toEqual([9, 9, 9]);
    expect([...colors.slice(6, 9)]).toEqual([...UNDER_BRANCH_GREY]);
    expect([...colors.slice(9, 12)], 'another tree').toEqual([9, 9, 9]);
    expect([...colors.slice(15, 18)], 'selected').toEqual([9, 9, 9]);
  });
});

describe('the colour choices kept on this computer', () => {
  it('read back what was written, and the defaults for anything else', () => {
    const mine = { treePalette: 'muted', branchPalette: 'distinct', branchGreyTree: false, unlabeledTint: false, unlabeledTintReach: 2.5 };
    expect(parseColourPrefs(JSON.stringify(mine))).toEqual(mine);
    expect(parseColourPrefs(JSON.stringify({ treePalette: 'muted', branchPalette: 'distinct', branchGreyTree: false })),
      'a file from before the tint keeps the tint on')
      .toEqual({ ...DEFAULT_COLOUR_PREFS, treePalette: 'muted', branchPalette: 'distinct', branchGreyTree: false });
    expect(parseColourPrefs(JSON.stringify({ unlabeledTintReach: 40 })).unlabeledTintReach).toBe(1.5);
    expect(parseColourPrefs(null)).toEqual(DEFAULT_COLOUR_PREFS);
    expect(parseColourPrefs('not json')).toEqual(DEFAULT_COLOUR_PREFS);
    expect(parseColourPrefs(JSON.stringify({ treePalette: 'rainbow', branchGreyTree: 'yes' }))).toEqual(DEFAULT_COLOUR_PREFS);
  });
  it('start from the display defaults', () => {
    expect(DEFAULT_COLOUR_PREFS).toEqual(colourPrefsOf(DEFAULT_DISPLAY));
    expect(DEFAULT_COLOUR_PREFS.unlabeledTint, 'the tint is on out of the box').toBe(true);
  });
  it('are written when one of them changes, not for every display change', () => {
    expect(touchesColourPrefs({ unlabeledTintReach: 2 })).toBe(true);
    expect(touchesColourPrefs({ treePalette: 'muted' })).toBe(true);
    expect(touchesColourPrefs({ pointSize: 2 })).toBe(false);
  });
});
