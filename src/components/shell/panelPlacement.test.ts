import { describe, expect, it } from 'vitest';
import { freeSlot, savedPlace } from './panelPlacement';

describe('where a panel opens', () => {
  it('opens at the top left when nothing else is open', () => {
    expect(freeSlot(300, [], 1600, 900)).toEqual({ x: 16, y: 16 });
  });

  it('opens beside the open panels, not on them', () => {
    const open = [{ x: 16, y: 16, w: 280, h: 600 }];
    expect(freeSlot(300, open, 1600, 900)).toEqual({ x: 308, y: 16 });
    const two = [...open, { x: 308, y: 16, w: 300, h: 400 }];
    expect(freeSlot(320, two, 1600, 900)).toEqual({ x: 620, y: 16 });
  });

  it('takes a gap a closed panel left', () => {
    const open = [{ x: 400, y: 16, w: 300, h: 600 }];
    expect(freeSlot(300, open, 1600, 900)).toEqual({ x: 16, y: 16 });
  });

  it('cascades when no column is free, keeping the title in sight', () => {
    const open = [{ x: 16, y: 16, w: 500, h: 600 }, { x: 528, y: 16, w: 500, h: 600 }];
    const p = freeSlot(500, open, 1100, 900);
    expect(p.x).toBeGreaterThan(16);
    expect(p.y).toBeGreaterThan(16);
    expect(p.x + 500).toBeLessThanOrEqual(1100);
  });

  it('keeps only positions the user chose', () => {
    expect(savedPlace(null)).toBeNull();
    expect(savedPlace('{"x":16,"y":760}')).toBeNull(); // an old default, written on open
    expect(savedPlace('{"x":500,"y":40,"moved":true}')).toEqual({ x: 500, y: 40 });
    expect(savedPlace('not json')).toBeNull();
  });
});
