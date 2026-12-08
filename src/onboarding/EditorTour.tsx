// The editor tour: each part of the editor lit up in turn, with a card
// beside it saying what it is for. The rest of the window is dimmed but
// stays as it is — the tour opens nothing and changes nothing. Steps in
// editorSteps.ts; an element that is not on screen is passed over.

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import HelpMarkdown from '../help/HelpMarkdown';
import { markTourSeen, openHelp } from '../help/helpStore';
import { EDITOR_STEPS, type TourStep } from './editorSteps';

interface Rect { x: number; y: number; w: number; h: number }

const CARD_W = 340;
const PAD = 6;

function rectOf(step: TourStep): Rect | null {
  if (!step.target) return null;
  const el = document.querySelector(step.target);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

/** Whether a step can be shown now (its element is on screen). */
function available(step: TourStep): boolean {
  return step.target === null || rectOf(step) !== null;
}

/** Where the card goes for a lit rectangle, kept inside the window. */
export function cardPosition(r: Rect | null, placement: TourStep['placement'], vw: number, vh: number, cardH: number): { left: number; top: number } {
  if (!r) return { left: (vw - CARD_W) / 2, top: Math.max(24, (vh - cardH) / 2) };
  const gap = 14;
  let left: number;
  let top: number;
  switch (placement) {
    case 'left': left = r.x - CARD_W - gap; top = r.y; break;
    case 'top': left = r.x; top = r.y - cardH - gap; break;
    case 'bottom': left = r.x + r.w - CARD_W; top = r.y + r.h + gap; break;
    case 'inside': left = r.x + (r.w - CARD_W) / 2; top = r.y + 32; break;
    default: left = r.x + r.w + gap; top = r.y + Math.min(24, r.h / 4); break;
  }
  return {
    left: Math.max(12, Math.min(vw - CARD_W - 12, left)),
    top: Math.max(12, Math.min(vh - cardH - 12, top)),
  };
}

export default function EditorTour({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(() => EDITOR_STEPS.findIndex(available));
  const [cardH, setCardH] = useState(220);
  const [, redraw] = useState(0);
  const steps = EDITOR_STEPS;
  const step = i >= 0 ? steps[i] : null;
  // Measured as the step is drawn, so the light and the card are never a
  // step behind — however slowly the view is rendering.
  const rect = step ? rectOf(step) : null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const finish = useCallback(() => { markTourSeen('editor'); onDone(); }, [onDone]);
  const move = useCallback((dir: 1 | -1) => {
    let n = i + dir;
    while (n >= 0 && n < steps.length && !available(steps[n])) n += dir;
    if (n < 0) return;
    if (n >= steps.length) { finish(); return; }
    setI(n);
  }, [i, steps, finish]);

  // Follow the element: panels move, the bar widens, the window resizes.
  useLayoutEffect(() => {
    if (!step) return;
    let raf = 0;
    const key = () => {
      const r = rectOf(step);
      return r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)},${window.innerWidth},${window.innerHeight}` : `-,${window.innerWidth},${window.innerHeight}`;
    };
    let last = key();
    const tick = () => {
      const k = key();
      if (k !== last) { last = k; redraw((n) => n + 1); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); }
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); move(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); move(-1); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [finish, move]);

  useEffect(() => { if (i < 0) finish(); }, [i, finish]);
  if (!step) return null;

  const shown = steps.filter(available);
  const nth = shown.indexOf(step) + 1;
  const pos = cardPosition(step.target ? rect : null, step.placement, vw, vh, cardH);
  const last = !steps.slice(i + 1).some(available);

  return (
    <div className="fixed inset-0" style={{ zIndex: 94 }} aria-live="polite">
      {/* the dim, with a window round the element */}
      {rect && step.target ? (
        <div className="fixed rounded-lg pointer-events-none" style={{
          left: rect.x - PAD, top: rect.y - PAD, width: rect.w + PAD * 2, height: rect.h + PAD * 2,
          boxShadow: '0 0 0 9999px rgba(3,7,5,0.62)', outline: '2px solid var(--accent)', outlineOffset: 0,
        }} />
      ) : (
        <div className="fixed inset-0" style={{ background: 'rgba(3,7,5,0.62)' }} />
      )}
      {/* clicks outside the card do nothing while the tour runs */}
      <div className="fixed inset-0" onMouseDown={(e) => e.preventDefault()} />
      <div ref={(el) => { if (el && Math.abs(el.offsetHeight - cardH) > 1) setCardH(el.offsetHeight); }}
        role="dialog" aria-label={step.title} className="fixed rounded-xl flex flex-col gap-2.5 px-5 py-4"
        style={{ left: pos.left, top: pos.top, width: CARD_W, background: 'var(--panel-solid)', border: '1px solid var(--line-strong)', boxShadow: '0 16px 50px rgba(0,0,0,0.5)' }}>
        <div className="mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-mute)' }}>Editor tour · {nth} / {shown.length}</div>
        <div className="text-[15px] font-semibold" style={{ color: 'var(--text)' }}>{step.title}</div>
        <HelpMarkdown body={step.text} onTopic={(id) => { finish(); openHelp(id); }} />
        <div className="flex items-center gap-2 pt-1">
          {step.topic && (
            <button type="button" className="mono text-[10.5px] underline underline-offset-2 mr-auto" style={{ color: 'var(--accent)', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
              onClick={() => { finish(); openHelp(step.topic!); }}>
              More in the guide
            </button>
          )}
          {!step.topic && <span className="mr-auto" />}
          {!last && <button type="button" className="btn !h-7 mono text-[10.5px]" onClick={finish}>Skip</button>}
          {nth > 1 && <button type="button" className="btn !h-7 mono text-[10.5px]" onClick={() => move(-1)}>Back</button>}
          <button type="button" className="btn btn-primary !h-7 !px-3 mono text-[10.5px]" onClick={() => move(1)}>{last ? 'Done' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}
