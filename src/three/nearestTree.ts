// Which tree an unlabelled point most likely belongs to.
//
// In the Tree id colours an unlabelled point is plain grey, so a cluster
// of them beside two trees says nothing about which of the two it is
// part of. With this, each one is tinted faintly towards the colour of
// the tree nearest it, the more the nearer, and stays plain beyond a
// reach: a display hint — no tree id changes.
//
// The trees' points are put on a grid (in the scene's own axes: x =
// positions[i*3], up = positions[i*3 + 1], north = positions[i*3 + 2]),
// each occupied cell given the tree with most points in it (a majority
// vote, Boyer–Moore, one pass). The cells are then grown outwards, a
// cell a step in all 26 directions, up to the reach, each new cell
// taking the tree of the cell it was reached from — so a point looks up
// its tree in one step, however many there are.
//
// The grid is dense over the box of what the view has loaded, CELL
// metres a side while that box fits in MAX_CELLS cells and coarser
// beyond (a square kilometre of airborne scan), so its memory is bounded
// whatever is loaded.

export const CELL = 0.5;
export const MAX_CELLS = 4_000_000;
/** A cell nothing reached. */
const NONE = 255;

export interface NearestTree {
  /** The grid's corner (scene axes), cell size and cells per axis. */
  x0: number; y0: number; z0: number;
  cell: number;
  nx: number; ny: number; nz: number;
  /** Per cell: the nearest tree's id, 0 = none within the reach. */
  tree: Int32Array;
  /** Per cell: how many cells out from that tree (0 = its own cell). */
  steps: Uint8Array;
  /** How many cells out the trees were grown. */
  reachCells: number;
}

/** Points to build from — a loaded node's arrays: positions (x, up,
 *  north per point), tree ids, and which are deleted (left out). */
export interface PointChunk {
  positions: ArrayLike<number>;
  treeIds: ArrayLike<number>;
  deleted?: ArrayLike<number> | null;
}

/** Build the grid from the labelled points (tree id > 0) of `chunks`;
 *  null when there are none. */
export function buildNearestTree(reachMetres: number, chunks: readonly PointChunk[], maxCells = MAX_CELLS): NearestTree | null {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (const { positions: p, treeIds: ids, deleted: del } of chunks) {
    for (let i = 0; i < ids.length; i++) {
      if (!(ids[i] > 0) || (del && del[i])) continue;
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      if (!(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
  }
  if (!(x1 >= x0)) return null;
  const reach = Math.max(0, reachMetres);
  x0 -= reach; y0 -= reach; z0 -= reach; x1 += reach; y1 += reach; z1 += reach;
  const dims = (c: number) => [Math.floor((x1 - x0) / c) + 1, Math.floor((y1 - y0) / c) + 1, Math.floor((z1 - z0) / c) + 1];
  let cell = Math.max(CELL, Math.cbrt(((x1 - x0) * (y1 - y0) * (z1 - z0)) / maxCells));
  let [nx, ny, nz] = dims(cell);
  while (nx * ny * nz > maxCells) { cell *= 1.05; [nx, ny, nz] = dims(cell); }
  const n = nx * ny * nz;
  const tree = new Int32Array(n);
  const steps = new Uint8Array(n).fill(NONE);
  const count = new Int32Array(n);
  const inv = 1 / cell;
  for (const { positions: p, treeIds: ids, deleted: del } of chunks) {
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (!(id > 0) || (del && del[i])) continue;
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      if (!(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))) continue;
      const c = (Math.floor((x - x0) * inv) * ny + Math.floor((y - y0) * inv)) * nz + Math.floor((z - z0) * inv);
      if (steps[c] === NONE) { steps[c] = 0; tree[c] = id; count[c] = 1; }
      else if (tree[c] === id) count[c]++;
      else if (count[c] === 0) { tree[c] = id; count[c] = 1; }
      else count[c]--;
    }
  }
  const reachCells = Math.min(NONE - 1, Math.round(reach / cell));
  // grown out, a step at a time, from every tree cell at once
  const queue = new Int32Array(n);
  let tail = 0;
  for (let c = 0; c < n; c++) if (steps[c] === 0) queue[tail++] = c;
  const nyz = ny * nz;
  for (let head = 0; head < tail; head++) {
    const c = queue[head];
    const d = steps[c];
    if (d >= reachCells) continue;
    const ix = Math.floor(c / nyz), r = c - ix * nyz, iy = Math.floor(r / nz), iz = r - iy * nz;
    const id = tree[c];
    for (let dx = -1; dx <= 1; dx++) {
      const jx = ix + dx;
      if (jx < 0 || jx >= nx) continue;
      for (let dy = -1; dy <= 1; dy++) {
        const jy = iy + dy;
        if (jy < 0 || jy >= ny) continue;
        const base = (jx * ny + jy) * nz;
        for (let dz = -1; dz <= 1; dz++) {
          const jz = iz + dz;
          if (jz < 0 || jz >= nz) continue;
          const k = base + jz;
          if (steps[k] !== NONE) continue;
          steps[k] = d + 1;
          tree[k] = id;
          queue[tail++] = k;
        }
      }
    }
  }
  return { x0, y0, z0, cell, nx, ny, nz, tree, steps, reachCells };
}

/** The grid cell of (x, up, north), or −1 outside the grid. */
function cellOf(g: NearestTree, x: number, y: number, z: number): number {
  const ix = Math.floor((x - g.x0) / g.cell), iy = Math.floor((y - g.y0) / g.cell), iz = Math.floor((z - g.z0) / g.cell);
  if (!(ix >= 0 && ix < g.nx && iy >= 0 && iy < g.ny && iz >= 0 && iz < g.nz)) return -1;
  return (ix * g.ny + iy) * g.nz + iz;
}

/** The tree nearest (x, up, north) within the reach, and how many cells
 *  away; null beyond it. */
export function nearestTreeAt(g: NearestTree, x: number, y: number, z: number): { id: number; steps: number } | null {
  const c = cellOf(g, x, y, z);
  if (c < 0 || g.steps[c] === NONE) return null;
  return { id: g.tree[c], steps: g.steps[c] };
}

/** How much of the tree's colour an unlabelled point takes: half in the
 *  tree's own cells, fading to a sixth at the reach. */
export function tintShare(steps: number, reachCells: number): number {
  if (reachCells <= 0) return 0.5;
  return 0.5 - (0.5 - 1 / 6) * Math.min(1, steps / reachCells);
}

/** The ASPRS ground class: ground under a tree is no part of it. */
const GROUND = 2;

/** Tint the unlabelled points (tree id ≤ 0) of a node towards their
 *  nearest tree's colour, over whatever colour they have (the unlabelled
 *  grey, shaded or not). Selected points keep their red and ground
 *  points stay plain. Returns how many it tinted. */
export function tintUnlabelled(
  colors: Uint8Array,
  positions: ArrayLike<number>,
  treeIds: ArrayLike<number>,
  selection: ArrayLike<number> | null | undefined,
  classification: ArrayLike<number> | null | undefined,
  g: NearestTree,
  colourOf: (id: number) => readonly [number, number, number],
): number {
  const share: number[] = [];
  for (let d = 0; d <= g.reachCells; d++) share.push(tintShare(d, g.reachCells));
  let lastId = 0;
  let last: readonly [number, number, number] = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < treeIds.length; i++) {
    if (treeIds[i] > 0) continue;
    if (selection && selection[i]) continue;
    if (classification && classification[i] === GROUND) continue;
    const c = cellOf(g, positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
    if (c < 0) continue;
    const d = g.steps[c];
    if (d === NONE) continue;
    const id = g.tree[c];
    if (id !== lastId) { lastId = id; last = colourOf(id); }
    const a = share[d];
    const o = i * 3;
    colors[o] = Math.round(colors[o] + (last[0] - colors[o]) * a);
    colors[o + 1] = Math.round(colors[o + 1] + (last[1] - colors[o + 1]) * a);
    colors[o + 2] = Math.round(colors[o + 2] + (last[2] - colors[o + 2]) * a);
    n++;
  }
  return n;
}

/** Where the attach tool sends points: tree id → the point indices it
 *  takes, and how many it looked at but left (ground, or farther from
 *  every tree than the reach). */
export interface AttachPlan {
  byTree: Map<number, number[]>;
  left: number;
}

/** Of the points `indices` of a node, the unlabelled ones (tree id ≤ 0,
 *  not deleted) and the tree nearest each within the reach — the tree
 *  the tint leans it towards. A labelled point is not looked at; an
 *  unlabelled one on the ground, or beyond the reach, is left. Adds to
 *  `plan`. */
export function planAttach(
  plan: AttachPlan,
  indices: Iterable<number>,
  positions: ArrayLike<number>,
  treeIds: ArrayLike<number>,
  deleted: ArrayLike<number> | null | undefined,
  classification: ArrayLike<number> | null | undefined,
  g: NearestTree,
): void {
  for (const i of indices) {
    if (i < 0 || i >= treeIds.length) continue;
    if (treeIds[i] > 0 || (deleted && deleted[i])) continue;
    if (classification && classification[i] === GROUND) { plan.left++; continue; }
    const c = cellOf(g, positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
    if (c < 0 || g.steps[c] === NONE) { plan.left++; continue; }
    const id = g.tree[c];
    let list = plan.byTree.get(id);
    if (!list) { list = []; plan.byTree.set(id, list); }
    list.push(i);
  }
}
