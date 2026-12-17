// Reusable floating panel — drag-to-move, collapsible, persisted position
// per panel id (localStorage). Used by Tools / Display / History / Layers.
// The drag handle is the title row; clicks on the title itself toggle
// collapse so the body can hide without unmounting (preserves panel
// state). Pointer-events stay confined to the panel rectangle so it
// never blocks the viewport behind it.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { freeSlot, savedPlace } from './panelPlacement';
import { openHelp } from '../../help/helpStore';
import { topicForPanel } from '../../help/topics';
import { PANEL_POSITION_PREFIX, onLayoutReset } from '../../persistence/resetPreferences';

interface Props {
  id: string;
  title: string;
  /** No longer used: a panel opens at the top, beside the open ones
   *  (panelPlacement.ts), or where the user last dragged it. */
  initial?: { x: number; y: number };
  /** Optional fixed width — default 280. */
  width?: number;
  /** When false the panel renders nothing (and unmounts its tree).
   *  The shell uses this to wire visibility to the activity bar. A panel
   *  whose results must outlive that keeps them in panelSession.ts —
   *  not by staying mounted, since several draw into the view while
   *  they are. */
  open: boolean;
  /** Right-side icon button slot (e.g. close ✕). */
  onClose?: () => void;
  children: React.ReactNode;
}

// pointcloudlabeler.panel.<id>; "Reset panel layout" clears them.
const STORAGE_PREFIX = PANEL_POSITION_PREFIX;

/** The fold caret and the close ✕ keep their small icons but
 *  take a 28 px square to click — the 10 px icon alone was hard to hit.
 *  The negative margins keep the title row as tall as it was. */
const HEADER_BUTTON =
  'shrink-0 w-7 h-7 -my-1.5 -mx-1.5 rounded-md flex items-center justify-center transition-all hover:opacity-100 hover:bg-[var(--wash-2)]';

function loadPlace(id: string) {
  try { return savedPlace(localStorage.getItem(STORAGE_PREFIX + id)); } catch { return null; }
}
function savePlace(id: string, p: { x: number; y: number }) {
  try { localStorage.setItem(STORAGE_PREFIX + id, JSON.stringify({ ...p, moved: true })); } catch { /* ignore */ }
}

export default function FloatingPanel({ id, title, width = 280, open, onClose, children }: Props) {
  // Where the user put it, if they did; otherwise placed as it opens.
  const [moved, setMoved] = useState<{ x: number; y: number } | null>(() => loadPlace(id));
  const [placed, setPlaced] = useState<{ x: number; y: number } | null>(null);
  const pos = moved ?? placed ?? { x: 16, y: 16 };
  const [collapsed, setCollapsed] = useState(false);
  const dragRef = useRef<{ ox: number; oy: number; px: number; py: number } | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  // A panel not moved by hand opens at the top, beside the panels that
  // are open, every time it opens.
  useLayoutEffect(() => {
    if (!open) { setPlaced(null); return; }
    if (moved || placed) return;
    const el = boxRef.current;
    const area = el?.offsetParent as HTMLElement | null;
    if (!el || !area) { setPlaced({ x: 16, y: 16 }); return; }
    const others = Array.from(area.querySelectorAll<HTMLElement>('[data-panel-window]'))
      .filter((o) => o !== el && o.dataset.panelWindow !== id)
      .map((o) => ({ x: o.offsetLeft, y: o.offsetTop, w: o.offsetWidth, h: o.offsetHeight }));
    setPlaced(freeSlot(width, others, area.clientWidth, area.clientHeight));
  }, [open, moved, placed, id, width]);

  // "Reset panel layout": placed afresh, unfolded.
  useEffect(() => onLayoutReset(() => {
    setMoved(null);
    setPlaced(null);
    setCollapsed(false);
  }), []);

  // Clamp on window resize so a panel dragged off-screen on a big
  // monitor doesn't vanish when the user later opens PointCloudLabeler on a smaller
  // one. Top edge is y=0 (flush against the TopBar above) so a panel
  // can be docked all the way up; bottom keeps a 40 px title-grab safe
  // gutter so a panel pushed nearly off-screen is still recoverable.
  useEffect(() => {
    const clamp = () => setMoved(p => p && ({
      x: Math.max(0, Math.min(window.innerWidth - 80, p.x)),
      y: Math.max(0, Math.min(window.innerHeight - 60, p.y)),
    }));
    window.addEventListener('resize', clamp);
    return () => window.removeEventListener('resize', clamp);
  }, []);

  const onDragDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { ox: pos.x, oy: pos.y, px: e.clientX, py: e.clientY };
  }, [pos]);
  const onDragMove = useCallback((e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    if (Math.abs(e.clientX - d.px) + Math.abs(e.clientY - d.py) < 3) return;
    setMoved({
      x: Math.max(0, Math.min(window.innerWidth - 80, d.ox + e.clientX - d.px)),
      y: Math.max(0, Math.min(window.innerHeight - 60, d.oy + e.clientY - d.py)),
    });
  }, []);
  const onDragUp = useCallback((e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    dragRef.current = null;
  }, []);
  useEffect(() => { if (moved) savePlace(id, moved); }, [id, moved]);

  if (!open) return null;

  return (
    <div
      ref={boxRef}
      className="panel rounded-lg overflow-hidden absolute select-none"
      data-panel-window={id}
      style={{
        left: pos.x, top: pos.y, width,
        zIndex: 25,
        // Solid: the cloud behind a panel must not show through its text.
        background: 'var(--panel-solid)',
        visibility: moved || placed ? 'visible' : 'hidden',
      }}
    >
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-grab"
        style={{
          borderBottom: collapsed ? 'none' : '1px solid var(--line)',
          background: 'var(--wash-1)',
        }}
        onPointerDown={onDragDown}
        onPointerMove={onDragMove}
        onPointerUp={onDragUp}
        onDoubleClick={() => setCollapsed(c => !c)}
      >
        <button
          onClick={(e) => { e.stopPropagation(); setCollapsed(c => !c); }}
          onPointerDown={(e) => e.stopPropagation()}
          className={`${HEADER_BUTTON} opacity-60`}
          title={collapsed ? 'Expand' : 'Collapse'}
          style={{ color: 'var(--text-dim)' }}
        >
          {collapsed ? <CaretRight /> : <CaretDown />}
        </button>
        <div className="text-[12.5px] font-semibold flex-1 min-w-0 truncate" style={{ color: 'var(--text)' }}>
          {title}
        </div>
        {/* This panel's page in the user guide */}
        {topicForPanel(id) && (
          <button
            onClick={(e) => { e.stopPropagation(); openHelp(topicForPanel(id)!.id); }}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${HEADER_BUTTON} opacity-60 mono text-[11px] font-semibold`}
            style={{ color: 'var(--text-dim)' }}
            title={`Help: what ${title} does and how to use it`}
            data-panel-help={id}
          >
            ?
          </button>
        )}
        {onClose && (
          <button
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            onPointerDown={(e) => e.stopPropagation()}
            className={`${HEADER_BUTTON} opacity-50`}
            style={{ color: 'var(--text-dim)' }}
            title="Hide panel"
          >
            <XIcon />
          </button>
        )}
      </div>
      {!collapsed && (
        // Scrollable body so a panel whose contents overflow the visible
        // canvas (Terrain, Subset, Tree review, …) stays usable instead
        // of clipping below the status bar. Cap is computed from the
        // panel's top edge: the parent absolute container starts at the
        // ModuleTabs row (52 px) and sits below the TopBar (52 px), so
        // the panel's screen-Y is `52 + 52 + pos.y` ≈ pos.y + 104; leave
        // ~80 px for the status bar + StatusBanner + margin.
        <div
          className="p-3 scroll-thin"
          style={{ maxHeight: `calc(100vh - ${pos.y + 184}px)`, overflowY: 'auto' }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function CaretDown() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 4l4 4 4-4" />
    </svg>
  );
}
function CaretRight() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 2l4 4-4 4" />
    </svg>
  );
}
function XIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M3 3l6 6M9 3l-6 6" />
    </svg>
  );
}
