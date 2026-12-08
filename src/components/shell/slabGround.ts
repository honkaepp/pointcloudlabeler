// Where the Cross-section slab's "above ground" counts from.
//
// The slab's Above ground mode and its DBH-band / stump / mid-canopy
// presets used to count from the dataset's lowest point. On a sloping
// plot that is the foot of the slope: a "1.30 m" band was 1.30 m above
// the lowest corner of the plot, metres up the stems at the bottom and
// underground at the top, and the panel called it the DBH band.
//
// Now the height is counted from the ground model — the same surface the
// height display and the Stems panel read (three/terrainGrid.ts, built
// from the ground-classified points) — under one spot: the centre of the
// view when the mode is chosen, or a spot the user clicks. A horizontal
// slab is a level plane, so it cannot follow sloping ground everywhere;
// it is right at that spot and drifts with the slope away from it, and
// the panel says so. With no ground model the lowest point is all there
// is, and the panel says that too.

import type { TerrainGrid } from '../../three/terrainGrid';
import { sampleGround } from '../../three/terrainGrid';

export interface SlabGround {
  /** The elevation heights above ground are counted from (m). */
  z: number;
  /** terrain: the ground model under `at`.
   *  terrainGap: the ground model has no ground cell under `at` (or `at`
   *    is off it), so its median ground level stands in.
   *  lowest: the dataset has no ground model — its lowest point. */
  from: 'terrain' | 'terrainGap' | 'lowest';
  /** World (east, north) the ground was read under; null for `lowest`. */
  at: [number, number] | null;
}

/** Does the ground model hold ground in the cell under (east, north)? */
export function hasGroundAt(g: TerrainGrid, east: number, north: number): boolean {
  const i = Math.floor((east - g.minX) / g.cell);
  const j = Math.floor((north - g.minY) / g.cell);
  if (i < 0 || j < 0 || i >= g.cols || j >= g.rows) return false;
  return Number.isFinite(g.z[j * g.cols + i]);
}

/** The ground a slab's heights count from, read under `at`. */
export function slabGround(grid: TerrainGrid | null, at: [number, number], lowestZ: number): SlabGround {
  if (!grid) return { z: lowestZ, from: 'lowest', at: null };
  if (!hasGroundAt(grid, at[0], at[1])) return { z: grid.reference, from: 'terrainGap', at };
  return { z: sampleGround(grid, at[0], at[1]), from: 'terrain', at };
}

/** The spot to read the ground under: the view's target when it lies over
 *  the dataset, else the dataset's centre. */
export function slabGroundSpot(
  viewTarget: [number, number] | null,
  bboxMin: readonly number[], bboxMax: readonly number[],
): [number, number] {
  if (viewTarget && viewTarget.every(Number.isFinite)
    && viewTarget[0] >= bboxMin[0] && viewTarget[0] <= bboxMax[0]
    && viewTarget[1] >= bboxMin[1] && viewTarget[1] <= bboxMax[1]) {
    return viewTarget;
  }
  return [(bboxMin[0] + bboxMax[0]) * 0.5, (bboxMin[1] + bboxMax[1]) * 0.5];
}

/** What the panel says about the heights it shows. */
export function describeSlabGround(g: SlabGround): string {
  const z = `${g.z.toFixed(2)} m`;
  if (g.from === 'lowest') {
    return `No ground model in this dataset (no ground-classified points), so heights count from its lowest point, ${z}, not from the terrain. On a slope the 1.30 m band is not at breast height: classify the ground in Terrain first.`;
  }
  const at = g.at ? `(${g.at[0].toFixed(1)}, ${g.at[1].toFixed(1)})` : '';
  if (g.from === 'terrainGap') {
    return `No classified ground under ${at}, so heights count from the ground model's median level, ${z}. Pick a spot on the ground model to count from the ground there.`;
  }
  return `Heights count from the ground at ${at}, ${z}. The slab is level, so on a slope it is at this height only near that spot: put the spot by the stems you are looking at.`;
}
