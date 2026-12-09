import { describe, expect, it } from 'vitest';
import { tileOutlines } from './tileMap';
import type { SourceTile } from '../io/sourceTiles';

const tile = (n: number, x0: number, core?: [number, number, number, number]): SourceTile => ({
  tile: n, name: `t_${x0}.laz`, path: '', points: 1, kept: 1, duplicates: 0,
  min: [x0 - 1, 0, 100 + n], max: [x0 + 11, 10, 130], fileSize: 0, pointFormat: 1, lasVersion: '1.2', exactGrid: true, core,
});

describe('the tile map', () => {
  it('draws each file extent as a closed rectangle at the tile’s lowest point', () => {
    const o = tileOutlines([tile(1, 0), tile(2, 10)]);
    expect(o.extent).toHaveLength(8);
    expect(o.core).toHaveLength(0);
    expect(o.extent[0]).toEqual([[-1, 0, 101], [11, 0, 101]]);
    // closed: the last edge ends where the first begins
    expect(o.extent[3][1]).toEqual(o.extent[0][0]);
    expect(o.extent[4][0][2]).toBe(102);
  });

  it('draws the square of a cropped tile too, and names the tile at its centre', () => {
    const o = tileOutlines([tile(3, 20, [20, 0, 30, 10])]);
    expect(o.core).toHaveLength(4);
    expect(o.core[1]).toEqual([[30, 0, 103], [30, 10, 103]]);
    expect(o.labels).toEqual([{ x: 25, y: 5, z: 103, text: '3 · t_20' }]);
  });

  it('names an uncropped tile at the centre of its extent', () => {
    expect(tileOutlines([tile(1, 0)]).labels[0]).toMatchObject({ x: 5, y: 5 });
  });
});
