// The deadwood id an Assign gives. 0 is "no deadwood": it is what Clear
// (and the reset key) writes, never what Assign writes — so the panel's
// Assign button and the assign key give the same id, and the active id
// cannot be stepped or typed down to 0.

/** The active deadwood id as Assign uses it: a whole number, at least 1. */
export function deadwoodAssignId(active: number): number {
  return Number.isFinite(active) ? Math.max(1, Math.floor(active)) : 1;
}
