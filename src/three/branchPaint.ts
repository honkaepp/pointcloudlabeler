// The points of a cut tree outside its branches, drawn grey while the
// branches are painted: a branch's colour then never sinks into the
// colour its tree has in the colour mode (Display → Tree id, or any
// other), whatever the two palettes are.

/** The grey a cut tree is drawn in under its painted branches. */
export const UNDER_BRANCH_GREY: readonly [number, number, number] = [150, 150, 150];

/** Grey every point of `trees` that is in no branch (`inBranch`) and not
 *  selected, in an RGB byte buffer. Returns how many it greyed. */
export function greyUnbranched(
  colors: Uint8Array,
  treeIds: ArrayLike<number>,
  trees: ReadonlySet<number>,
  inBranch: ReadonlyMap<number, number> | undefined,
  selection: ArrayLike<number> | null | undefined,
): number {
  let n = 0;
  const [r, g, b] = UNDER_BRANCH_GREY;
  for (let i = 0; i < treeIds.length; i++) {
    if (!trees.has(treeIds[i])) continue;
    if (selection && selection[i]) continue;
    if (inBranch && inBranch.has(i)) continue;
    colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b;
    n++;
  }
  return n;
}
