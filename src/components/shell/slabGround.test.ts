import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stripComments } from '../../testing/sourceScan';
import type { TerrainGrid } from '../../three/terrainGrid';
import { describeSlabGround, hasGroundAt, slabGround, slabGroundSpot } from './slabGround';

const read = (p: string) => stripComments(readFileSync(new URL(`../../../${p}`, import.meta.url), 'utf8'));

/** A plot on a 10 % slope rising to the east: ground z = 100 + 0.1·x,
 *  1 m cells over x, y in [0, 40), one hole at the cell (5, 5). */
function slope(): TerrainGrid {
  const cols = 40, rows = 40, cell = 1;
  const z = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) z[j * cols + i] = 100 + 0.1 * (i + 0.5) * cell;
  }
  z[5 * cols + 5] = Number.NaN;
  return { cols, rows, minX: 0, minY: 0, cell, reference: 102, z };
}

/** The slab's Above ground mode and its DBH-band preset counted from the
 *  dataset's lowest point. On this slope that is 100 m at the west edge:
 *  a "1.30 m" band at 101.3 m runs 2.7 m UNDER the ground at the east
 *  edge (104 m) and is at breast height only along the lowest corner. */
describe('what the slab counts above ground from', () => {
  it('is the ground model under the spot, not the lowest point', () => {
    const g = slabGround(slope(), [30.5, 20], 99.8);
    expect(g.from).toBe('terrain');
    expect(g.z).toBeCloseTo(103.05, 4);
    // The DBH band at that spot is at breast height there.
    expect(g.z + 1.3).toBeCloseTo(104.35, 4);
    expect(g.at).toEqual([30.5, 20]);
  });

  it('is the lowest point, said so, only when there is no ground model', () => {
    const g = slabGround(null, [30, 20], 99.8);
    expect(g).toEqual({ z: 99.8, from: 'lowest', at: null });
    const text = describeSlabGround(g);
    expect(text).toMatch(/No ground model/);
    expect(text).toMatch(/lowest point, 99\.80 m/);
    expect(text).toMatch(/Terrain/);
  });

  it('is the model\'s median level, said so, over a cell with no ground', () => {
    const grid = slope();
    expect(hasGroundAt(grid, 5.5, 5.5)).toBe(false);
    expect(hasGroundAt(grid, 6.5, 5.5)).toBe(true);
    expect(hasGroundAt(grid, -1, 5)).toBe(false);
    expect(hasGroundAt(grid, 5, 40.2)).toBe(false);
    const g = slabGround(grid, [5.5, 5.5], 99.8);
    expect(g).toMatchObject({ z: 102, from: 'terrainGap' });
    expect(describeSlabGround(g)).toMatch(/No classified ground under/);
  });

  it('tells the user a level slab is right only near the spot', () => {
    expect(describeSlabGround(slabGround(slope(), [10, 10], 99.8))).toMatch(/level, so on a slope it is at this height only near that spot/);
  });

  it('reads under the view\'s target when it is over the dataset, else the centre', () => {
    const min = [0, 0, 99.8], max = [40, 40, 130];
    expect(slabGroundSpot([12, 30], min, max)).toEqual([12, 30]);
    expect(slabGroundSpot([500, 30], min, max)).toEqual([20, 20]);
    expect(slabGroundSpot(null, min, max)).toEqual([20, 20]);
    expect(slabGroundSpot([Number.NaN, 3], min, max)).toEqual([20, 20]);
  });
});

describe('the Cross-section slab panel', () => {
  const panel = read('src/components/shell/SlabPanel.tsx');

  it('reads the ground model, and no longer takes the dataset minimum as the ground', () => {
    expect(panel).not.toMatch(/setGroundOffset\(datasetBbox\.min\[2\]\)/);
    expect(panel).toMatch(/parseTerrainGrid\(await d\.octreeDtmGrid\(dir, 0\.5\)\)/);
    expect(panel).toMatch(/setGround\(slabGround\(grid, at, datasetBbox\.min\[2\]\)\)/);
    expect(panel).toMatch(/describeSlabGround\(ground\)/);
  });

  it('draws no slab above ground until the ground is known', () => {
    expect(panel).toMatch(/const live = active && !\(orientation === 'horizontal' && draping === 'aboveGround' && groundOffset === null\);/);
  });

  it('adds the ground to a horizontal slab only', () => {
    expect(panel).toMatch(/if \(orientation === 'northSouth'\) \{\s*return \[pos, centre\[1\], centre\[2\]\];/);
    expect(panel).toMatch(/if \(orientation === 'eastWest'\) \{\s*return \[centre\[0\], pos, centre\[2\]\];/);
  });

  it('lets the user move the spot: the view centre, or a click', () => {
    expect(panel).toMatch(/Ground at view centre/);
    expect(panel).toMatch(/void sampleGround\(\[hit\[0\], hit\[1\]\]\);/);
  });
});
