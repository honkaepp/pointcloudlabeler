// Where a panel opens. A panel the user has dragged stays where it was
// put; any other one opens at the top of the view, in the first place
// beside the panels already open that it fits without covering them —
// so opening a third panel never lands it half off the screen or on
// top of the first two.

export interface Rect { x: number; y: number; w: number; h: number }

const GAP = 12;
const EDGE = 16;
const CASCADE = 28;

/** The top-left corner for a panel `width` wide in an area `areaW` ×
 *  `areaH`, beside the panels at `open`. */
export function freeSlot(width: number, open: Rect[], areaW: number, areaH: number): { x: number; y: number } {
  const fits = (x: number) => x + width <= areaW - EDGE + 0.5;
  const clear = (x: number) => open.every((r) => x + width <= r.x - GAP / 2 || x >= r.x + r.w + GAP / 2);
  const candidates = [EDGE, ...open.map((r) => r.x + r.w + GAP)].filter(Number.isFinite).sort((a, b) => a - b);
  for (const x of candidates) if (fits(x) && clear(x)) return { x, y: EDGE };
  // No column free: against the right edge — the left is where the
  // first panels (Tools) are — stepped down so each newcomer's title
  // stays in sight below the last one's.
  const n = open.length % 5;
  const x = Math.max(EDGE, areaW - width - EDGE - n * CASCADE);
  const y = Math.min(EDGE + n * CASCADE, Math.max(EDGE, areaH - 200));
  return { x, y };
}

/** A position saved by an older version (`{x, y}` without `moved`) was
 *  only ever the panel's default, written as it opened — not a place
 *  the user chose. */
export function savedPlace(raw: string | null): { x: number; y: number } | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (v?.moved === true && typeof v.x === 'number' && typeof v.y === 'number') return { x: v.x, y: v.y };
  } catch { /* not ours */ }
  return null;
}
