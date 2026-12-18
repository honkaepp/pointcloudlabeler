import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { colorNode, type LoadedNode } from './OctreeView';
import { treeIdColor } from './palette';
import { buildNearestTree, nearestTreeAt, planAttach, tintShare, tintUnlabelled, CELL, type PointChunk } from './nearestTree';

const from = (pts: [number, number, number, number][]): PointChunk[] => [{
  positions: pts.flatMap(p => [p[0], p[1], p[2]]),
  treeIds: pts.map(p => p[3]),
}];

/** Two trees as columns of points, 3 m apart: tree 1 at x = 0, tree 2 at x = 3. */
function twoTrees(reach: number, maxCells?: number) {
  const pts: [number, number, number, number][] = [];
  for (let h = 0; h < 10; h += 0.1) { pts.push([0.1, h, 0.1, 1]); pts.push([3.1, h, 0.1, 2]); }
  const g = buildNearestTree(reach, from(pts), maxCells);
  if (!g) throw new Error('no grid');
  return g;
}

describe('the nearest tree of an unlabelled point', () => {
  it('is the tree whose cell it is in, or the nearer one within the reach', () => {
    const g = twoTrees(1.5);
    expect(nearestTreeAt(g, 0.2, 5, 0.2)).toEqual({ id: 1, steps: 0 });
    expect(nearestTreeAt(g, 0.9, 5, 0.2)?.id).toBe(1);
    expect(nearestTreeAt(g, 2.4, 5, 0.2)?.id).toBe(2);
  });

  it('is nobody beyond the reach', () => {
    const g = twoTrees(1.0);
    expect(nearestTreeAt(g, 0.2, 5, 1.6)).toBeNull();
    expect(nearestTreeAt(g, 0.2, 5, 6)).toBeNull();
    expect(nearestTreeAt(g, -4, 5, 0.2)).toBeNull();
  });

  it('counts the steps out from the tree', () => {
    const g = twoTrees(1.5);
    expect(g.reachCells).toBe(3);
    expect(nearestTreeAt(g, 0.2 + CELL, 5, 0.2)?.steps).toBe(1);
    expect(nearestTreeAt(g, 0.2 + 2 * CELL, 5, 0.2)?.steps).toBe(2);
  });

  it('gives a cell two trees share to the one with more points in it', () => {
    const pts: [number, number, number, number][] = [];
    for (let i = 0; i < 5; i++) pts.push([0.1, 0.1, 0.1, 7]);
    for (let i = 0; i < 2; i++) pts.push([0.2, 0.2, 0.2, 9]);
    for (let i = 0; i < 2; i++) pts.push([0.3, 0.3, 0.3, 9]);
    expect(nearestTreeAt(buildNearestTree(0, from(pts))!, 0.1, 0.1, 0.1)?.id).toBe(7);
  });

  it('is nobody when no point has a tree', () => {
    expect(buildNearestTree(1, from([[0.1, 0.1, 0.1, 0], [0.1, 0.1, 0.1, -1], [NaN, 0.1, 0.1, 3]]))).toBeNull();
    expect(buildNearestTree(1, [{ positions: [0.1, 0.1, 0.1], treeIds: [4], deleted: [1] }]), 'a deleted point').toBeNull();
  });

  it('is found on a coarser grid when the box is too big, the reach still in metres', () => {
    const g = twoTrees(1.5, 2000);
    expect(g.nx * g.ny * g.nz).toBeLessThanOrEqual(2000);
    expect(g.cell).toBeGreaterThan(CELL);
    expect(nearestTreeAt(g, 0.2, 5, 0.2)?.id).toBe(1);
    expect(nearestTreeAt(g, 0.2, 5, 9)).toBeNull();
  });

  it('takes the tree colour half in its cells, less and less out to the reach', () => {
    expect(tintShare(0, 3)).toBeCloseTo(0.5, 12);
    expect(tintShare(3, 3)).toBeCloseTo(1 / 6, 12);
    expect(tintShare(1, 3)).toBeGreaterThan(tintShare(2, 3));
  });
});

describe('tinting the unlabelled points', () => {
  it('mixes them towards the nearest tree, leaves trees, selections, ground and far points alone', () => {
    const g = twoTrees(1.5);
    const positions = [0.2, 5, 0.2, 0.6, 5, 0.2, 0.2, 5, 0.2, 0.2, 5, 9, 0.2, 5, 0.2, 0.2, 5, 0.2];
    const ids = [0, 0, 1, 0, -1, 0];
    const sel = [0, 0, 0, 0, 1, 0];
    const cls = [1, 1, 1, 1, 1, 2];
    const colors = new Uint8Array(18).fill(120);
    const n = tintUnlabelled(colors, positions, ids, sel, cls, g, (id) => (id === 1 ? [255, 0, 0] : [0, 0, 255]));
    expect(n).toBe(2);
    expect([...colors.slice(0, 3)]).toEqual([188, 60, 60]);
    expect(colors[3]).toBeGreaterThan(120);
    expect(colors[3]).toBeLessThan(188);
    expect([...colors.slice(6, 9)], 'a tree point').toEqual([120, 120, 120]);
    expect([...colors.slice(9, 12)], 'far from every tree').toEqual([120, 120, 120]);
    expect([...colors.slice(12, 15)], 'selected').toEqual([120, 120, 120]);
    expect([...colors.slice(15, 18)], 'ground').toEqual([120, 120, 120]);
  });

  it('is quick on a plot of a hundred trees', () => {
    const N = 1_000_000;
    const positions = new Float32Array(N * 3), treeIds = new Int32Array(N);
    let s = 1;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) {
      const t = i % 100, cx = (t % 10) * 5, cz = Math.floor(t / 10) * 5;
      positions[i * 3] = cx + rnd() * 3; positions[i * 3 + 1] = rnd() * 25; positions[i * 3 + 2] = cz + rnd() * 3;
      treeIds[i] = t + 1;
    }
    const t0 = performance.now();
    const g = buildNearestTree(1.5, [{ positions, treeIds }])!;
    const ms = performance.now() - t0;
    expect(g.nx * g.ny * g.nz).toBeGreaterThan(100_000);
    expect(ms, `${ms.toFixed(0)} ms`).toBeLessThan(3000);
  });
});

describe('the viewer colouring with the tint', () => {
  /** Tree 1 at x = 0, an unlabelled point beside it, one far off, and
   *  one of the active tree 2 at x = 3.2 with an unlabelled point by it. */
  function scene() {
    const positions = new Float32Array([0.1, 5, 0.1, 0.4, 5, 0.1, 9, 5, 9, 3.2, 5, 0.1, 3.3, 5, 0.1]);
    const treeIds = new Int32Array([1, 0, 0, 2, 0]);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(15), 3, true));
    const n = 5;
    const ln = {
      geom, positions, treeIds, intensity: new Uint16Array(n), classification: new Uint8Array(n),
      returnNumber: new Uint8Array(n), semantic: new Uint8Array(n), extras: {}, selection: null, dim: new Uint8Array(n),
      visibility: new Uint8Array(n).fill(1), strays: 0, standingDeadwood: null, layingDeadwood: null,
      tile: 0, record: 0, heightMin: 0, heightMax: 10,
    } as unknown as LoadedNode;
    const g = buildNearestTree(1.5, [{ positions, treeIds }]);
    return { ln, g };
  }
  const rgb = (ln: LoadedNode, i: number) => Array.from((ln.geom.attributes.color.array as Uint8Array).slice(i * 3, i * 3 + 3));
  const paint = { shade: null, treeColors: null, classLut: new Uint8Array(768) };
  const pink: [number, number, number] = [255, 71, 188];
  const grey: [number, number, number] = [120, 120, 120];

  it('leans an unlabelled point to its tree, the active one to the highlight, and leaves far points grey', () => {
    const { ln, g } = scene();
    colorNode(ln, 'tree_id', 'forest', { tree: 2, standing: 0, laying: 0 }, pink, undefined, undefined, grey, undefined, undefined, paint, g);
    const tree1 = treeIdColor(1);
    expect(rgb(ln, 1)).toEqual([0, 1, 2].map((k) => Math.round(120 + (tree1[k] - 120) * 0.5)));
    expect(rgb(ln, 2)).toEqual(grey);
    expect(rgb(ln, 4)).toEqual([0, 1, 2].map((k) => Math.round(120 + (pink[k] - 120) * 0.5)));
  });

  it('is not drawn without the grid, nor in another colour mode', () => {
    const { ln, g } = scene();
    colorNode(ln, 'tree_id', 'forest', { tree: 0, standing: 0, laying: 0 }, pink, undefined, undefined, grey, undefined, undefined, paint, null);
    expect(rgb(ln, 1)).toEqual(grey);
    colorNode(ln, 'semantic', 'forest', { tree: 0, standing: 0, laying: 0 }, pink, undefined, undefined, grey, undefined, undefined, paint, g);
    expect(rgb(ln, 1)).toEqual(grey);
  });
});

describe('attaching unlabelled points to the nearest tree', () => {
  it('sends each unlabelled point to the tree the tint leans it to, and leaves ground and far points', () => {
    const g = twoTrees(1.5);
    // 0: by tree 1; 1: by tree 2; 2: far; 3: ground by tree 1; 4: labelled; 5: deleted; 6: by tree 1
    const positions = [0.4, 5, 0.1, 2.8, 5, 0.1, 0.2, 5, 9, 0.3, 5, 0.1, 0.3, 5, 0.1, 0.3, 5, 0.1, 0.6, 6, 0.2];
    const ids = [0, -1, 0, 0, 2, 0, 0];
    const del = [0, 0, 0, 0, 0, 1, 0];
    const cls = [1, 1, 1, 2, 1, 1, 1];
    const plan = { byTree: new Map<number, number[]>(), left: 0 };
    planAttach(plan, [0, 1, 2, 3, 4, 5, 6, 99], positions, ids, del, cls, g);
    expect([...plan.byTree.entries()].sort((a, b) => a[0] - b[0])).toEqual([[1, [0, 6]], [2, [1]]]);
    expect(plan.left).toBe(2);
  });
});
