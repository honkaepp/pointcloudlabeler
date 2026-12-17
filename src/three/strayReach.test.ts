import { describe, expect, it } from 'vitest';
import { buildStrayReach, isApart } from './strayReach';

const ring = { x0: -2, x1: 2, z0: -2, z1: 2 };

/** Points every `step` m along x from `from` to `to`, at z. */
function line(from: number, to: number, step: number, z = 0): number[] {
  const out: number[] = [];
  for (let x = from; x <= to + 1e-9; x += step) out.push(x, z);
  return out;
}

describe('which of the isolated tree\'s points are apart from it', () => {
  it('leaves a crown that runs on past the ring joined to the tree', () => {
    // a dense crown from the stem out to 6 m, the ring at 2 m
    const r = buildStrayReach(line(-1, 6, 0.1), ring);
    expect(isApart(r, 3, 0)).toBe(false);
    expect(isApart(r, 6, 0)).toBe(false);
  });

  it('marks a cluster beyond a clear gap', () => {
    // the crown to 3 m, nothing to 6 m, a cluster at 6–7 m
    const r = buildStrayReach([...line(-1, 3, 0.1), ...line(6, 7, 0.1)], ring);
    expect(isApart(r, 2.5, 0)).toBe(false);
    expect(isApart(r, 6.5, 0)).toBe(true);
  });

  it('bridges a gap narrower than about a metre, not a wider one', () => {
    const narrow = buildStrayReach([...line(-1, 3, 0.1), ...line(3.8, 5, 0.1)], ring);
    expect(isApart(narrow, 4.5, 0)).toBe(false);
    const wide = buildStrayReach([...line(-1, 3, 0.1), ...line(4.6, 5, 0.1)], ring);
    expect(isApart(wide, 4.8, 0)).toBe(true);
  });

  it('never marks a point inside the ring', () => {
    const r = buildStrayReach(line(-1, 1, 0.5), ring);
    expect(isApart(r, 1.9, 1.9)).toBe(false);
    expect(isApart(r, -2, 0)).toBe(false);
  });

  it('takes a point loaded later as joined when it lies beside the reach', () => {
    const r = buildStrayReach(line(-1, 4, 0.1), ring);
    expect(isApart(r, 4.6, 0)).toBe(false); // next to the reached crown edge
    expect(isApart(r, 9, 0)).toBe(true);
  });

  it('skips positions that are not numbers', () => {
    const r = buildStrayReach([Number.NaN, 0, 0, 0, 10, 10], ring);
    expect(isApart(r, 10, 10)).toBe(true);
  });
});
