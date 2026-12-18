// The colour choices a user makes once and expects to find again: the
// tree palette, the branch palette, whether a cut tree is drawn grey
// under its branches, and whether unlabelled points are tinted by the
// nearest tree. Kept on this computer, like the height mode.

import type { TreePalette } from '../../three/palette';
import type { BranchPalette } from '../../persistence/branchStore';
import { TREE_PALETTES } from '../../three/palette';
import { BRANCH_PALETTES } from '../../persistence/branchStore';

/** Mirrored to settings.json: persistence/settingsStore.ts lists it. */
export const COLOUR_PREFS_KEY = 'pointcloudlabeler-colour-prefs';

export interface ColourPrefs {
  treePalette: TreePalette;
  branchPalette: BranchPalette;
  branchGreyTree: boolean;
  unlabeledTint: boolean;
  unlabeledTintReach: number;
}

/** The reach slider's range, metres. */
export const TINT_REACH_MIN = 0.5;
export const TINT_REACH_MAX = 3;

export const DEFAULT_COLOUR_PREFS: ColourPrefs = {
  treePalette: 'vivid', branchPalette: 'bright', branchGreyTree: true, unlabeledTint: true, unlabeledTintReach: 1.5,
};

/** The colour preferences a display holds. */
export function colourPrefsOf(d: ColourPrefs): ColourPrefs {
  return {
    treePalette: d.treePalette, branchPalette: d.branchPalette, branchGreyTree: d.branchGreyTree,
    unlabeledTint: d.unlabeledTint, unlabeledTintReach: d.unlabeledTintReach,
  };
}

/** Whether a display change touches one of them. */
export function touchesColourPrefs(patch: object): boolean {
  return Object.keys(DEFAULT_COLOUR_PREFS).some(k => k in patch);
}

/** What a stored value says, each field checked on its own: a value this
 *  version does not know is the default, never an error. */
export function parseColourPrefs(raw: string | null): ColourPrefs {
  let o: Record<string, unknown> = {};
  try { const v = raw ? JSON.parse(raw) : null; if (v && typeof v === 'object') o = v as Record<string, unknown>; } catch { /* the defaults */ }
  return {
    treePalette: TREE_PALETTES.some(p => p.id === o.treePalette) ? (o.treePalette as TreePalette) : DEFAULT_COLOUR_PREFS.treePalette,
    branchPalette: BRANCH_PALETTES.some(p => p.id === o.branchPalette) ? (o.branchPalette as BranchPalette) : DEFAULT_COLOUR_PREFS.branchPalette,
    branchGreyTree: typeof o.branchGreyTree === 'boolean' ? o.branchGreyTree : DEFAULT_COLOUR_PREFS.branchGreyTree,
    unlabeledTint: typeof o.unlabeledTint === 'boolean' ? o.unlabeledTint : DEFAULT_COLOUR_PREFS.unlabeledTint,
    unlabeledTintReach: typeof o.unlabeledTintReach === 'number' && o.unlabeledTintReach >= TINT_REACH_MIN && o.unlabeledTintReach <= TINT_REACH_MAX
      ? o.unlabeledTintReach : DEFAULT_COLOUR_PREFS.unlabeledTintReach,
  };
}

export function readColourPrefs(): ColourPrefs {
  try { return parseColourPrefs(localStorage.getItem(COLOUR_PREFS_KEY)); } catch { return { ...DEFAULT_COLOUR_PREFS }; }
}

export function writeColourPrefs(p: ColourPrefs): void {
  try { localStorage.setItem(COLOUR_PREFS_KEY, JSON.stringify(p)); } catch { /* the choice holds for this session */ }
}
