// The pieces the ANALYSE panels (QC, Point QC, Rescan advisor, Field
// validation, Density metrics, Stem bucking, Thinning, Report) share
// beyond panelUi: a slider for a setting whose result redraws while it
// moves, a line of a figure, a list that scrolls under its title, a text
// field, the currency and plot-area fields three of them carry, a filter
// chip, a colour key, and the progress of a backend stage. Same faces and
// sizes as panelUi: the interface font for words, monospace for numbers.

import { useEffect, useState, type ReactNode } from 'react';
import { onOctreeProgress } from '../../persistence/octreeStore';
import { MAX_CURRENCY_LEN, setCurrency } from '../../metrics/currency';
import { Check, Note, Num } from './panelUi';

const FIELD_STYLE = { background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', outline: 'none' } as const;

/** A setting whose result redraws as it moves: its name, the slider, and
 *  the value as it stands. */
export function Slider({ label, value, min, max, step, onChange, show, title, hint, disabled }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void;
  /** The value as shown beside the slider, with its unit. */
  show: string; title?: string; hint?: string; disabled?: boolean;
}) {
  return (
    <div title={title}>
      <div className="flex items-center gap-2">
        <span className="text-[12px] shrink-0" style={{ width: 128, color: disabled ? 'var(--text-mute)' : 'var(--text)' }}>{label}</span>
        <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-label={label}
          onChange={(e) => onChange(parseFloat(e.target.value))} className="flex-1 min-w-0" />
        <span className="mono text-[12px] text-right shrink-0" style={{ width: 60, color: 'var(--text)' }}>{show}</span>
      </div>
      {hint && <div className="text-[11px] mt-1" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>{hint}</div>}
    </div>
  );
}

/** One figure: what it is, its value, and a word on it. */
export function Stat({ label, value, hint, width = 132, accent }: {
  label: string; value: ReactNode; hint?: ReactNode; width?: number; accent?: boolean;
}) {
  return (
    <div className="flex items-baseline gap-x-2 flex-wrap text-[12px]" style={{ lineHeight: 1.5 }}>
      <span className="shrink-0" style={{ width, color: 'var(--text-dim)' }}>{label}</span>
      <span className="mono" style={{ color: accent ? 'var(--accent)' : 'var(--text)' }}>{value}</span>
      {hint && <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>{hint}</span>}
    </div>
  );
}

/** A list that scrolls, under a line saying what it is. */
export function ListBox({ title, aside, maxHeight = 200, children }: {
  title: ReactNode; aside?: ReactNode; maxHeight?: number | string; children: ReactNode;
}) {
  return (
    <div className="rounded-md overflow-hidden" style={{ border: '1px solid var(--line)' }}>
      <div className="px-2.5 py-1.5 flex items-baseline gap-2 text-[11.5px]" style={{ color: 'var(--text-dim)', background: 'var(--wash-1)', borderBottom: '1px solid var(--line)' }}>
        <span className="flex-1 min-w-0">{title}</span>{aside}
      </div>
      <div className="overflow-y-auto scroll-thin" style={{ maxHeight }}>{children}</div>
    </div>
  );
}

/** A line of text to type: its name on the left, the field on the right. */
export function TextField({ label, value, onChange, onBlur, placeholder, hint, title, mono, maxLength, width }: {
  label: string; value: string; onChange: (v: string) => void; onBlur?: (v: string) => void;
  placeholder?: string; hint?: string; title?: string; mono?: boolean; maxLength?: number;
  /** A fixed width for a short field; omitted, the field takes the rest of the row. */
  width?: string;
}) {
  return (
    <div title={title}>
      <label className="flex items-center justify-between gap-2">
        <span className="text-[12px] shrink-0" style={{ color: 'var(--text)' }}>{label}</span>
        <input type="text" value={value} placeholder={placeholder} maxLength={maxLength} spellCheck={false} aria-label={label}
          onChange={(e) => onChange(e.target.value)} onBlur={onBlur ? (e) => onBlur(e.target.value) : undefined}
          className={`${mono ? 'mono ' : ''}text-[12px] py-1 px-1.5 rounded-md min-w-0${width ? '' : ' flex-1'}`}
          style={{ ...FIELD_STYLE, width }} />
      </label>
      {hint && <div className="text-[11px] mt-1" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>{hint}</div>}
    </div>
  );
}

/** The currency the prices and revenues are in: shared by Stem bucking,
 *  the Thinning simulator and the report, and kept for every project
 *  (metrics/currency.ts). Typed freely, stored when the field is left. */
export function CurrencyField({ value, onChange, title }: { value: string; onChange: (v: string) => void; title?: string }) {
  return (
    <TextField label="Currency" value={value} onChange={onChange} onBlur={(v) => onChange(setCurrency(v))}
      maxLength={MAX_CURRENCY_LEN} width="4.5rem" mono
      title={title ?? 'A symbol or code — EUR, USD, kr, CHF, R$. Shared with Stem bucking, the Thinning simulator and the report, and kept for every project.'} />
  );
}

/** The area every per-hectare figure divides by: the plot boundary's, or
 *  the rectangle around the trees, unless one is typed. */
export function PlotAreaField({ value, auto, onAuto, onChange, basis }: {
  value: number | null; auto: boolean; onAuto: (v: boolean) => void; onChange: (v: number) => void;
  /** Where the area comes from, and what it means for the figures. */
  basis: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Num label="Plot area" unit="ha" value={value == null ? 0 : Number(value.toFixed(4))} min={0.001} step={0.001}
        disabled={auto} onChange={onChange} />
      <Check checked={auto} onChange={onAuto} title="The plot boundary's area when one is set, else the rectangle around the trees">
        Automatic
      </Check>
      <Note>{basis}</Note>
    </div>
  );
}

/** A filter that is on or off, with what it filters and how many. */
export function Chip({ on, onClick, colour, title, disabled, children }: {
  on: boolean; onClick: () => void; colour?: string; title?: string; disabled?: boolean; children: ReactNode;
}) {
  const lit = on && !disabled;
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title} aria-pressed={lit}
      className="text-[11px] px-2 py-0.5 rounded-full"
      style={{
        color: lit ? (colour ?? 'var(--text)') : 'var(--text-mute)',
        background: lit ? `color-mix(in oklch, ${colour ?? 'var(--accent)'} 14%, transparent)` : 'transparent',
        border: `1px solid ${lit ? (colour ?? 'var(--line-strong)') : 'var(--line)'}`,
        opacity: disabled ? 0.45 : 1, cursor: disabled ? 'default' : 'pointer',
      }}>
      {children}
    </button>
  );
}

/** What the colours of a map or a chart mean. */
export function ColourKey({ items }: { items: Array<[colour: string, label: string]> }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>
      {items.map(([c, l]) => (
        <span key={l} className="flex items-center gap-1.5">
          <span aria-hidden style={{ width: 9, height: 9, borderRadius: 2, background: c, display: 'inline-block' }} />{l}
        </span>
      ))}
    </div>
  );
}

/** How far a backend run on these stages has come, 0–1, while `busy`. */
export function useStageProgress(busy: boolean, ...stages: string[]): number {
  const [pct, setPct] = useState(0);
  const key = stages.join(',');
  useEffect(() => {
    if (!busy) { setPct(0); return; }
    const wanted = key.split(',');
    let unsub: (() => void) | null = null;
    let cancelled = false;
    void onOctreeProgress((s, p) => { if (wanted.includes(s)) setPct(p); })
      .then((u) => { if (cancelled) u(); else unsub = u; });
    return () => { cancelled = true; unsub?.(); };
  }, [busy, key]);
  return pct;
}

/** A failed or stopped measuring pass, in words. The pass answers a stop
 *  with a bare "stopped". */
export function measureError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  return m === 'stopped' ? 'Stopped: the trees were not measured.' : m;
}
