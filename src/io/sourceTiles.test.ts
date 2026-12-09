import { describe, expect, it } from 'vitest';
import { describeGridExport, describeTileExport, describeTileImport, tileCandidates, tilesDatasetName, type GridExportReport, type TileExportReport, type TileImportResult } from './sourceTiles';

describe('tiled clouds', () => {
  it('names a tiled dataset after the folder the tiles are in', () => {
    expect(tilesDatasetName(['C:\\data\\koeala_12\\t_1.laz', 'C:\\data\\koeala_12\\t_2.laz'])).toBe('koeala_12');
    expect(tilesDatasetName(['/d/area/a.las', '/d/area/b.las', '/d/area/c.las'])).toBe('area');
  });

  it('names one tile after itself, and tiles from several folders after the first', () => {
    expect(tilesDatasetName(['C:/x/tile_500_6800.laz'])).toBe('tile_500_6800');
    expect(tilesDatasetName(['C:/a/t1.las', 'C:/b/t2.las'])).toBe('t1_tiles');
    expect(tilesDatasetName(['C:/t1.las', 'C:/t2.las'])).toBe('t1_tiles');
    expect(tilesDatasetName([])).toBe('tiles');
  });

  it('takes LAS and LAZ files as tiles, nothing else', () => {
    expect(tileCandidates(['a.LAS', 'b.laz', 'c.e57', 'd.txt'])).toEqual(['a.LAS', 'b.laz']);
  });

  it('says what an import kept and what it could not', () => {
    const r = { pointCount: 1200, tiles: [{}, {}], duplicates: 300, lost: 0, exactGrid: true } as unknown as TileImportResult;
    expect(describeTileImport(r)).toBe('2 tiles · 1,200 pts · 300 buffer copies kept once');
    const bad = { ...r, duplicates: 0, lost: 5, exactGrid: false } as TileImportResult;
    expect(describeTileImport(bad)).toBe('2 tiles · 1,200 pts · 5 did not fit the octree · some tiles rounded onto the shared grid');
  });

  it('says what an export wrote and where', () => {
    const f = { tile: 1, name: 'a.laz', path: '', sourcePoints: 10, written: 9, deleted: 1, twins: 0, missing: 0, classKept: 0 };
    const r: TileExportReport = { outDir: 'C:/out', files: [f, { ...f, name: 'b.laz', deleted: 0, written: 10, missing: 2 }], durationMs: 5 };
    expect(describeTileExport(r)).toBe('2 tiles · 19 pts · 1 deleted left out · 2 without labels (not in the dataset) → C:/out');
  });

  it('says how many grid tiles of what size went where', () => {
    const f = { name: 'p_0_0.laz', path: '', col: 0, row: 0, square: [0, 0, 50, 50] as [number, number, number, number], points: 1500 };
    const r: GridExportReport = { outDir: 'D:/t', files: [f, { ...f, points: 500 }], tileSize: 50, origin: [0, 0], buffer: 2, passes: 1, durationMs: 1 };
    expect(describeGridExport(r)).toBe('2 tiles of 50 m + 2 m buffer \u00b7 2,000 pts \u2192 D:/t');
    expect(describeGridExport({ ...r, buffer: 0, files: [f] })).toBe('1 tile of 50 m \u00b7 1,500 pts \u2192 D:/t');
    expect(describeGridExport({ ...r, buffer: 0, files: [{ ...f, las14Because: 'written as LAS 1.4: LAS 1.2 cannot hold classes above 31' }] }))
      .toBe('1 tile of 50 m \u00b7 1,500 pts \u00b7 1 written as LAS 1.4, which holds what LAS 1.2 cannot \u2192 D:/t');
  });

  it('says what the squares and the seams did', () => {
    const r = { pointCount: 900, tiles: [{}, {}], duplicates: 0, cropped: 120, lost: 0, exactGrid: true, seamMerges: [{ from: 4, to: 1, evidence: 30 }] } as unknown as TileImportResult;
    expect(describeTileImport(r)).toBe('2 tiles · 900 pts · 120 buffer points left to the neighbour tile · 1 tree joined across seams');
    const f = { tile: 1, name: 'a.laz', path: '', sourcePoints: 10, written: 10, deleted: 0, twins: 0, missing: 0, nearest: 3, classKept: 0 };
    expect(describeTileExport({ outDir: 'C:/o', files: [f], durationMs: 1 })).toBe('1 tile · 10 pts · 3 buffer points labelled from the neighbour → C:/o');
    const g = { ...f, nearest: 0, las14Because: 'written as LAS 1.4: LAS 1.2 cannot hold class 64', renamedColumns: ['tree_id_in_file'] };
    expect(describeTileExport({ outDir: 'C:/o', files: [g], durationMs: 1 })).toBe('1 tile · 10 pts · 1 written as LAS 1.4 for classes above 31 · 1 with their own tree_id column too narrow — kept as tree_id_in_file, the ids in a new tree_id → C:/o');
  });
});
