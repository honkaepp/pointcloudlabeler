// The tile map: where the source tiles of a tiled dataset lie,
// drawn over the cloud (three/TileMapOverlay.tsx) and switched in the Layers
// panel. The tiles come from the dataset's source_tiles.json
// (io/sourceTiles.ts); the outlines and labels are worked out here, apart
// from the drawing, so they can be tested.

import { useSyncExternalStore } from 'react';
import { sourceTilesOf, type SourceTile, type SourceTiles } from '../io/sourceTiles';

export interface TileMapState {
  /** The dataset the tiles belong to; the overlay draws them only over it. */
  dir: string | null;
  tiles: SourceTiles | null;
  visible: boolean;
  /** Tile names on the map (off for many tiles, which crowd it). */
  labels: boolean;
}

let state: TileMapState = { dir: null, tiles: null, visible: false, labels: true };
const listeners = new Set<() => void>();

export function getTileMap(): TileMapState { return state; }

export function setTileMap(patch: Partial<TileMapState>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function useTileMap(): TileMapState {
  return useSyncExternalStore(subscribe, getTileMap, getTileMap);
}

/** Read the dataset's tiles (null when it was not imported from tiles). The
 *  map stays shown or hidden as the user left it. */
export async function loadTileMap(dir: string | null): Promise<void> {
  if (!dir) { setTileMap({ dir: null, tiles: null }); return; }
  if (state.dir === dir && state.tiles) return;
  const tiles = await sourceTilesOf(dir);
  setTileMap({ dir, tiles, labels: (tiles?.tiles.length ?? 0) <= MAX_LABELS });
}

/** More tile names than this crowd the view; the map then shows outlines only. */
export const MAX_LABELS = 150;

type V3 = [number, number, number];

export interface TileOutlines {
  /** The file's extent: what it held, buffer and all. */
  extent: [V3, V3][];
  /** The tile's own square, where it has one (cropped to its core at import). */
  core: [V3, V3][];
  labels: { x: number; y: number; z: number; text: string }[];
}

function rect(x0: number, y0: number, x1: number, y1: number, z: number): [V3, V3][] {
  return [
    [[x0, y0, z], [x1, y0, z]],
    [[x1, y0, z], [x1, y1, z]],
    [[x1, y1, z], [x0, y1, z]],
    [[x0, y1, z], [x0, y0, z]],
  ];
}

/** Each tile's extent (and core, when it has one) as a rectangle at its
 *  lowest point, and its number and name at its centre. */
export function tileOutlines(tiles: SourceTile[]): TileOutlines {
  const out: TileOutlines = { extent: [], core: [], labels: [] };
  for (const t of tiles) {
    const z = t.min[2];
    out.extent.push(...rect(t.min[0], t.min[1], t.max[0], t.max[1], z));
    const c = t.core;
    if (c) out.core.push(...rect(c[0], c[1], c[2], c[3], z));
    const [cx, cy] = c ? [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2] : [(t.min[0] + t.max[0]) / 2, (t.min[1] + t.max[1]) / 2];
    out.labels.push({ x: cx, y: cy, z, text: `${t.tile} · ${t.name.replace(/\.(las|laz)$/i, '')}` });
  }
  return out;
}
