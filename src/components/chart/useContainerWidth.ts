// The width a chart's box is given by the layout, so an SVG chart can be
// drawn at that width rather than at a fixed one. A fixed 360 px chart
// in a card that the page made 300 px wide was cut off on the right;
// scaling it down with a viewBox would have shrunk its type below what
// can be read. Drawn at the measured width, the type keeps its size.

import { useEffect, useState } from 'react';

/** A callback ref for the chart's outer box, and its content width in
 *  px (`fallback` until it has been measured, never below `min`). */
export function useContainerWidth<T extends HTMLElement>(fallback: number, min = 200): [(el: T | null) => void, number] {
  const [el, setEl] = useState<T | null>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      if (w > 0) setWidth(Math.floor(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, Math.max(min, width)];
}
