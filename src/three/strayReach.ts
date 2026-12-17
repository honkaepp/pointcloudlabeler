// Which of the isolated tree's points are apart from it.
//
// Tree Review draws the isolated tree's far points large and yellow, so a
// few points ten metres off are not a pixel or two at 1 px. "Far" used to
// be "beyond the margin ring", and the ring sits round the tree's core —
// so the edge of a wide crown, joined to the tree by its own branches,
// came out yellow as well, which reads as an error that is not there.
//
// A point is apart when it is outside the ring AND cannot be reached from
// the tree inside the ring through the tree's own points: the tree's
// points are put on a horizontal grid of CELL metres, and reach spreads
// from every occupied cell inside the ring to any occupied cell within
// REACH cells — so a gap narrower than about a metre is bridged, and a
// cluster beyond a wider one is not. Horizontal only, like the ring: a
// height band never makes the crown apart.
//
// Works in the scene's horizontal plane: x = positions[i*3], and the
// north axis z = positions[i*3 + 2].

export interface RingBox { x0: number; x1: number; z0: number; z1: number }

export const CELL = 0.5;
export const REACH = 2;

const OFF = 1 << 20;
const key = (cx: number, cz: number) => (cx + OFF) * 2 * OFF + (cz + OFF);

export interface StrayReach {
  /** The ring the reach spreads from. */
  ring: RingBox;
  /** Grid cells reached from the tree inside the ring. */
  reached: Set<number>;
}

/** Collects a tree's points one by one (they come from many tiles), then
 *  spreads the reach. */
export class StrayReachBuilder {
  private occupied = new Set<number>();
  private seeds: number[] = [];
  constructor(private ring: RingBox) {}

  add(x: number, z: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
    if (this.occupied.has(k)) return;
    this.occupied.add(k);
    const g = this.ring;
    if (x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1) this.seeds.push(k);
  }

  finish(): StrayReach {
    const occupied = this.occupied;
    const reached = new Set<number>(this.seeds);
    const stack = this.seeds.slice();
    while (stack.length > 0) {
      const k = stack.pop()!;
      const cx = Math.floor(k / (2 * OFF)) - OFF;
      const cz = (k % (2 * OFF)) - OFF;
      for (let dx = -REACH; dx <= REACH; dx++) {
        for (let dz = -REACH; dz <= REACH; dz++) {
          if (dx === 0 && dz === 0) continue;
          const nk = key(cx + dx, cz + dz);
          if (occupied.has(nk) && !reached.has(nk)) { reached.add(nk); stack.push(nk); }
        }
      }
    }
    return { ring: this.ring, reached };
  }
}

/** The reach of a tree from its points' horizontal positions (`xz`:
 *  x0, z0, x1, z1, …) and the ring round it. */
export function buildStrayReach(xz: ArrayLike<number>, ring: RingBox): StrayReach {
  const b = new StrayReachBuilder(ring);
  for (let i = 0; i + 1 < xz.length; i += 2) b.add(xz[i], xz[i + 1]);
  return b.finish();
}

/** Whether a point of the tree at (x, z) is apart from it: outside the
 *  ring, and not within reach of the tree's points that are. A point in
 *  a cell the reach did not see (a tile loaded since) counts as joined
 *  when a reached cell is within reach of it. */
export function isApart(r: StrayReach, x: number, z: number): boolean {
  const g = r.ring;
  if (x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1) return false;
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  if (r.reached.has(key(cx, cz))) return false;
  for (let dx = -REACH; dx <= REACH; dx++) {
    for (let dz = -REACH; dz <= REACH; dz++) {
      if (r.reached.has(key(cx + dx, cz + dz))) return false;
    }
  }
  return true;
}
