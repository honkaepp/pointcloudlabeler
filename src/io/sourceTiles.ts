// Tiled point clouds in the editor: several LAS/LAZ tiles
// imported as one dataset (or one tile as a dataset of its own, kept
// exportable as that file), and the dataset written back out as its
// source tiles. The work is in Rust (commands/octree/tiles.rs); this is the
// typed door to it and the wording the editor shows.

import type { OctreeImportResult } from '../persistence/octreeStore';

/** One source file of a tiled dataset (source_tiles.json). */
export interface SourceTile {
  tile: number;
  name: string;
  path: string;
  points: number;
  kept: number;
  duplicates: number;
  min: [number, number, number];
  max: [number, number, number];
  fileSize: number;
  pointFormat: number;
  lasVersion: string;
  exactGrid: boolean;
  /** The tile's own square [xmin, ymin, xmax, ymax] when it was cropped to
   *  its core at import (overlap "core"). */
  core?: [number, number, number, number];
}

export type TileOverlap = 'dedupe' | 'keep' | 'core';

export interface SeamMerge { from: number; to: number; evidence: number }

export interface SourceTiles {
  version: number;
  overlap: TileOverlap;
  tiles: SourceTile[];
  createdAt: number;
  seamMerges?: SeamMerge[];
}

export interface TileImportArgs {
  srcPaths: string[];
  outDir: string;
  name: string;
  scannerType: string;
  treeIdExtraName?: string;
  semanticExtraName?: string;
  standingDeadwoodExtraName?: string;
  layingDeadwoodExtraName?: string;
  extraNames?: string[];
  includeDeadwood?: boolean;
  overlap?: TileOverlap;
  /** overlap 'core': the grid the tiles were cut on (side, m); none = the middles of the buffers. */
  tileSize?: number;
  gridOrigin?: [number, number];
  /** Tiles segmented each on their own: tree ids made distinct, seams joined. */
  treeIdsPerTile?: boolean;
  /** A dataset already in outDir: 'refuse' (the default, DATASET_EXISTS),
   *  'keep' (keep both) or 'replace' — as the single-file import. */
  ifExists?: 'refuse' | 'keep' | 'replace';
}

export interface TileImportResult extends OctreeImportResult {
  tiles: SourceTile[];
  sourcePoints: number;
  duplicates: number;
  lost: number;
  cropped: number;
  seamMerges: SeamMerge[];
  exactGrid: boolean;
  warnings: string[];
}

export interface TileExportRequest {
  outDir: string;
  /** Tile numbers or file names; all when empty. */
  tiles?: string[];
  format?: 'same' | 'las' | 'laz';
  classification?: boolean;
  semantic?: boolean;
  keepDeleted?: boolean;
  sourceDir?: string;
  overwrite?: boolean;
}

export interface TileExportFile {
  tile: number;
  name: string;
  path: string;
  sourcePoints: number;
  written: number;
  deleted: number;
  twins: number;
  missing: number;
  nearest?: number;
  classKept: number;
  /** Written as LAS 1.4 though the source is LAS 1.2, and why. */
  las14Because?: string;
  /** The file's own columns too narrow for the labels, kept under these names. */
  renamedColumns?: string[];
}

export interface TileExportReport {
  outDir: string;
  files: TileExportFile[];
  durationMs: number;
}

interface TilesDesktop {
  octreeImportTiles?: (args: Record<string, unknown>) => Promise<unknown>;
  octreeSourceTiles?: (octreeDir: string) => Promise<unknown>;
  octreeExportTiles?: (octreeDir: string, request: Record<string, unknown>) => Promise<unknown>;
  browseForFolder?: (title?: string) => Promise<string | null>;
}

function desktop(): TilesDesktop | null {
  const d = (window as unknown as { desktop?: TilesDesktop }).desktop;
  return d?.octreeImportTiles ? d : null;
}

export function tilesAvailable(): boolean {
  return desktop() !== null;
}

export async function importTiles(args: TileImportArgs): Promise<TileImportResult> {
  const d = desktop();
  if (!d?.octreeImportTiles) throw new Error('Tile import is only available in the desktop build.');
  // A dataset (re)built from tiles has a new manifest.
  sourceTilesCache.clear();
  return await d.octreeImportTiles({ ...args }) as TileImportResult;
}

/** Each dataset's manifest, asked once: the Layers panel, the Segment
 *  panel and the export dialog all want it, and it changes only when the
 *  dataset is imported again. */
const sourceTilesCache = new Map<string, Promise<SourceTiles | null>>();

/** The dataset's source tiles, or null when it was not imported from tiles. */
export function sourceTilesOf(octreeDir: string): Promise<SourceTiles | null> {
  const d = desktop();
  if (!d?.octreeSourceTiles) return Promise.resolve(null);
  const hit = sourceTilesCache.get(octreeDir);
  if (hit) return hit;
  const p = (async () => {
    try { return (await d.octreeSourceTiles!(octreeDir) as SourceTiles | null) ?? null; }
    catch { sourceTilesCache.delete(octreeDir); return null; }
  })();
  sourceTilesCache.set(octreeDir, p);
  return p;
}

/** Forget what is known of the datasets' tiles (a dataset replaced or removed). */
export function forgetSourceTiles(): void {
  sourceTilesCache.clear();
}

export async function exportTiles(octreeDir: string, request: TileExportRequest): Promise<TileExportReport> {
  const d = desktop();
  if (!d?.octreeExportTiles) throw new Error('Tile export is only available in the desktop build.');
  return await d.octreeExportTiles(octreeDir, { ...request }) as TileExportReport;
}

/** A dataset out as tiles on a new grid (commands/octree/tile_grid.rs). */
export interface GridExportArgs {
  outDir: string;
  tileSize: number;
  buffer?: number;
  origin?: [number, number];
  namePattern?: string;
  /** File type by extension: las, laz, txt, ply, e57. */
  format?: string;
  overwrite?: boolean;
}

export interface GridExportReport {
  outDir: string;
  files: { name: string; path: string; col: number; row: number; square: [number, number, number, number]; points: number; las14Because?: string }[];
  tileSize: number;
  origin: [number, number];
  buffer: number;
  passes: number;
  durationMs: number;
}

export async function exportGrid(octreeDir: string, grid: GridExportArgs, options: Record<string, unknown>): Promise<GridExportReport> {
  const d = (window as unknown as { desktop?: { octreeExportGrid?: (dir: string, g: Record<string, unknown>, o: Record<string, unknown>) => Promise<unknown> } }).desktop;
  if (!d?.octreeExportGrid) throw new Error('The grid export is only available in the desktop build.');
  return await d.octreeExportGrid(octreeDir, { ...grid }, options) as GridExportReport;
}

/** What the grid export says when it is done. */
export function describeGridExport(r: GridExportReport): string {
  const pts = r.files.reduce((s, f) => s + f.points, 0);
  const buf = r.buffer > 0 ? ` + ${r.buffer} m buffer` : '';
  const as14 = r.files.filter(f => f.las14Because).length;
  const up = as14 > 0 ? ` · ${as14} written as LAS 1.4, which holds what LAS 1.2 cannot` : '';
  return `${r.files.length} tile${r.files.length === 1 ? '' : 's'} of ${r.tileSize} m${buf} · ${n(pts)} pts${up} → ${r.outDir}`;
}

export async function pickTileFolder(title: string): Promise<string | null> {
  return (await desktop()?.browseForFolder?.(title)) ?? null;
}

const CLOUD = /\.(las|laz)$/i;

/** Several LAS/LAZ files: the ones that can be imported as tiles of one cloud. */
export function tileCandidates(paths: string[]): string[] {
  return paths.filter(p => CLOUD.test(p));
}

function parts(path: string): string[] {
  return path.split(/[\\/]+/).filter(Boolean);
}

/** The name a tiled dataset gets: the folder the tiles are in, else the
 *  first tile's name (one tile: its own name without the extension). */
export function tilesDatasetName(paths: string[]): string {
  if (paths.length === 0) return 'tiles';
  const first = parts(paths[0]);
  const stem = (first[first.length - 1] ?? 'tiles').replace(/\.[^.]+$/, '');
  if (paths.length === 1) return stem || 'tiles';
  const folders = paths.map(p => parts(p).slice(0, -1).join('/'));
  const same = folders.every(f => f === folders[0]);
  const folder = first[first.length - 2];
  return (same && folder && !/^[a-z]:$/i.test(folder)) ? folder : `${stem}_tiles`;
}

const n = (v: number) => v.toLocaleString('en-US');

/** What the status line says after a tile import. */
export function describeTileImport(r: TileImportResult): string {
  const bits = [`${r.tiles.length} tile${r.tiles.length === 1 ? '' : 's'}`, `${n(r.pointCount)} pts`];
  if (r.duplicates > 0) bits.push(`${n(r.duplicates)} buffer copies kept once`);
  if (r.cropped > 0) bits.push(`${n(r.cropped)} buffer points left to the neighbour tile`);
  if (r.seamMerges?.length > 0) bits.push(`${r.seamMerges.length} tree${r.seamMerges.length === 1 ? '' : 's'} joined across seams`);
  if (r.lost > 0) bits.push(`${n(r.lost)} did not fit the octree`);
  if (!r.exactGrid) bits.push('some tiles rounded onto the shared grid');
  return bits.join(' · ');
}

/** What the export says when it is done. */
export function describeTileExport(r: TileExportReport): string {
  const written = r.files.reduce((s, f) => s + f.written, 0);
  const deleted = r.files.reduce((s, f) => s + f.deleted, 0);
  const missing = r.files.reduce((s, f) => s + f.missing, 0);
  const nearest = r.files.reduce((s, f) => s + (f.nearest ?? 0), 0);
  const bits = [`${r.files.length} tile${r.files.length === 1 ? '' : 's'}`, `${n(written)} pts`];
  if (deleted > 0) bits.push(`${n(deleted)} deleted left out`);
  if (nearest > 0) bits.push(`${n(nearest)} buffer points labelled from the neighbour`);
  if (missing > 0) bits.push(`${n(missing)} without labels (not in the dataset)`);
  const as14 = r.files.filter(f => f.las14Because).length;
  if (as14 > 0) bits.push(`${as14} written as LAS 1.4 for classes above 31`);
  const renamed = r.files.filter(f => (f.renamedColumns?.length ?? 0) > 0).length;
  if (renamed > 0) bits.push(`${renamed} with their own tree_id column too narrow — kept as tree_id_in_file, the ids in a new tree_id`);
  return `${bits.join(' · ')} → ${r.outDir}`;
}
