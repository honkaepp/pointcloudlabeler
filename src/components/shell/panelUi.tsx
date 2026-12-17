// The pieces the tool panels are built from, so every panel reads like
// the import and export dialogs: what the tool does in a sentence, the
// choices that matter first, the rest folded under "More options" with
// a line saying what is set there, one button that does it, and what
// came of it under the button. Text is the interface font at a size
// that can be read; the monospace face is kept for numbers and paths.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cancelStage, canCancel } from '../../ui/cancelStage';
import { Disclosure, Segmented } from '../dialogParts';

export { Disclosure, Segmented };

/** What the tool does, in a sentence or two, at the top of a panel. */
export function Lead({ children }: { children: ReactNode }) {
  return <div className="text-[12px]" style={{ color: 'var(--text-dim)', lineHeight: 1.5 }}>{children}</div>;
}

/** A titled group of controls inside a panel. */
export function Section({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="rounded-md p-2.5 flex flex-col gap-2" style={{ border: '1px solid var(--line)', background: 'var(--wash-1)' }}>
      <div className="flex items-baseline gap-2">
        <span className="text-[12.5px] font-semibold" style={{ color: 'var(--text)' }}>{title}</span>
        {sub && <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>{sub}</span>}
      </div>
      {children}
    </div>
  );
}

/** One setting: its name on the left, the control on the right — as in
 *  the import and export dialogs. */
export function Row({ label, title, children }: { label: string; title?: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 items-start" title={title}>
      <div className="text-[11px] uppercase tracking-wider pt-1.5 shrink-0" style={{ width: 72, color: 'var(--text-mute)' }}>{label}</div>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

export function PathLine({ path, empty, label }: { path: string; empty?: string; label?: string }) {
  return (
    <div className="mono text-[11px] truncate" title={path} style={{ color: path ? 'var(--text-dim)' : 'var(--text-mute)' }}>
      {label && <span style={{ color: 'var(--text-mute)' }}>{label}: </span>}{path || empty || ''}
    </div>
  );
}

export function Btn({ children, onClick, disabled, title, primary }: { children: ReactNode; onClick: () => void; disabled?: boolean; title?: string; primary?: boolean }) {
  return (
    <button className={`btn ${primary ? 'btn-primary' : ''} !h-8 text-[12px] justify-center`} onClick={onClick} disabled={disabled} title={title}>
      {children}
    </button>
  );
}

export function LinkBtn({ children, onClick, title }: { children: ReactNode; onClick: () => void; title?: string }) {
  return (
    <button type="button" className="text-[11.5px] text-left underline underline-offset-2" title={title}
      style={{ color: 'var(--accent)', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }} onClick={onClick}>
      {children}
    </button>
  );
}

export function Check({ checked, onChange, disabled, title, children }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; title?: string; children: ReactNode }) {
  return (
    <label className="flex items-start gap-2 text-[12px] cursor-pointer" style={{ color: disabled ? 'var(--text-mute)' : 'var(--text)', lineHeight: 1.4 }} title={title}>
      <input type="checkbox" className="mt-[2px] shrink-0" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

export function Labeled({ label, title, children }: { label: string; title?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1" title={title}>
      <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>{label}</span>
      {children}
    </label>
  );
}

export function Choice<T extends string>({ value, onChange, options, disabled }: { value: T; onChange: (v: T) => void; options: Array<[T, string]>; disabled?: boolean }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)} disabled={disabled}
      className="text-[12px] rounded-md px-2 py-1 w-full"
      style={{ background: 'var(--wash-2)', border: '1px solid var(--line)', color: 'var(--text)' }}>
      {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
    </select>
  );
}

/** Something to know before running: what it replaces, what it needs. */
export function Warn({ children }: { children: ReactNode }) {
  return (
    <div className="text-[11.5px] px-2.5 py-1.5 rounded-md" style={{ color: 'var(--text-dim)', background: 'rgba(230,192,104,0.08)', borderLeft: '2px solid rgba(230,192,104,0.7)', lineHeight: 1.45 }}>
      {children}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <div className="text-[11px]" style={{ color: 'var(--text-mute)', lineHeight: 1.5 }}>{children}</div>;
}

/** What a run came to. */
export function Ok({ children }: { children: ReactNode }) {
  return <div className="text-[12px] flex gap-1.5" style={{ color: 'var(--accent)', lineHeight: 1.45 }}><span aria-hidden>✓</span><span className="min-w-0">{children}</span></div>;
}

/** Why it could not run, or what went wrong. */
export function Err({ children }: { children: ReactNode }) {
  return (
    <div className="text-[11.5px] px-2.5 py-1.5 rounded-md" style={{ color: 'var(--danger, #e0506b)', background: 'rgba(224,80,107,0.10)', lineHeight: 1.45, overflowWrap: 'anywhere' }}>{children}</div>
  );
}

/** A choice between a few ways of doing one thing: one row each, its
 *  name and, on the right, what it suits; `when` is the row's tooltip,
 *  and the chosen method's own lead says how it works. */
export function MethodList<T extends string>({ value, onChange, options }: {
  value: T; onChange: (v: T) => void;
  options: Array<{ v: T; label: string; when: string; tag?: string; suits?: string }>;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-col rounded-md overflow-hidden" role="radiogroup" style={{ border: '1px solid var(--line)' }}>
        {options.map((o, i) => {
          const on = o.v === value;
          return (
            <button key={o.v} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.v)} title={o.when}
              className="text-left px-2.5 py-1.5 flex items-center gap-2"
              style={{
                borderTop: i > 0 ? '1px solid var(--line)' : undefined,
                background: on ? 'color-mix(in oklch, var(--accent) 14%, transparent)' : 'transparent',
              }}>
              <span aria-hidden className="shrink-0 rounded-full" style={{
                width: 9, height: 9, border: `1.5px solid ${on ? 'var(--accent)' : 'var(--text-mute)'}`,
                background: on ? 'var(--accent)' : 'transparent',
              }} />
              <span className="text-[12px] flex-1 min-w-0 truncate" style={{ color: on ? 'var(--text)' : 'var(--text-dim)', fontWeight: on ? 600 : 400 }}>
                {o.label}{o.tag && <span className="text-[10.5px] ml-1.5" style={{ color: 'var(--accent)', fontWeight: 400 }}>{o.tag}</span>}
              </span>
              {o.suits && <span className="text-[10.5px] shrink-0" style={{ color: 'var(--text-mute)' }}>{o.suits}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The button that does the panel's work. While it runs, it fills with
 *  the progress and a Cancel stands beside it. */
export function RunButton({ busy, disabled, onClick, label, busyLabel, pct, cancelStages, title, secondary }: {
  busy: boolean; disabled: boolean; onClick: () => void; label: string; busyLabel: string; pct?: number;
  /** A later step's button, not the panel's first thing to do: outlined. */
  secondary?: boolean;
  /** The progress stage(s) a Cancel stops. Omitted for a rewrite that
   *  cannot stop half-way (adding columns). */
  cancelStages?: string[];
  title?: string;
}) {
  const showPct = busy && typeof pct === 'number' && Number.isFinite(pct) && pct > 0;
  const fill = showPct ? Math.round(Math.max(0, Math.min(1, pct!)) * 100) : 0;
  return (
    <div className="flex gap-1.5">
      <button
        className={`btn ${secondary ? '' : 'btn-primary'} !h-9 flex-1 justify-center text-[12.5px] font-semibold relative overflow-hidden`}
        disabled={disabled || busy}
        onClick={onClick}
        title={title}
      >
        {busy && <span aria-hidden className="absolute left-0 top-0 bottom-0" style={{ width: `${fill}%`, background: secondary ? 'color-mix(in oklch, var(--accent) 22%, transparent)' : 'rgba(255,255,255,0.18)', transition: 'width 0.2s' }} />}
        <span className="relative">{busy ? (showPct ? `${busyLabel} ${fill}%` : busyLabel) : label}</span>
      </button>
      {busy && cancelStages && (
        <button className="btn !h-9 text-[12px] !px-3" onClick={() => cancelStage(...cancelStages)} disabled={!canCancel()}
          title="Stop the run — labels are written only at the end, so a stopped run changes nothing">Cancel</button>
      )}
    </div>
  );
}

// A number field that can actually be typed into.
//
// The obvious version — `value={n}` with `parseFloat` on every keystroke,
// clamped to `min` — cannot be. Clearing the field to type a new number
// gives NaN, so it snaps back; "0." is NaN too, so no decimal can be
// entered from the left; and clamping on the keystroke means typing "0.05"
// into a field with min 0.02 rewrites the "0" to "0.02" under the cursor
// before the ".05" arrives. So the TEXT is the state, the number is
// committed whenever the text parses, and the clamp happens on blur —
// where it cannot fight the keyboard.
//
// `Number`, not `parseFloat`: parseFloat takes a valid PREFIX, so a
// half-typed "1e" would commit as 1 with the field still reading "1e".
export function Num({ label, unit, value, min, max, step, onChange, hint, disabled }: {
  label: string; unit: string; value: number; min: number; max?: number; step: number;
  onChange: (v: number) => void; hint?: string; disabled?: boolean;
}) {
  const [text, setText] = useState(String(value));
  // Follow the caller when IT changes the value (a Reset, a preset) — but
  // not when the value merely echoes back what is already typed, or every
  // keystroke would rewrite the field.
  const committed = useRef(value);
  useEffect(() => {
    if (value !== committed.current) { committed.current = value; setText(String(value)); }
  }, [value]);

  const commit = (t: string) => {
    setText(t);
    const trimmed = t.trim();
    if (trimmed === '') return;
    const v = Number(trimmed);
    if (!Number.isFinite(v)) return;
    committed.current = v;
    onChange(v);
  };
  const clamp = () => {
    const v = Number(text.trim());
    let next = Number.isFinite(v) && text.trim() !== '' ? v : value;
    next = Math.max(min, next);
    if (max !== undefined) next = Math.min(max, next);
    committed.current = next;
    setText(String(next));
    if (next !== value) onChange(next);
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px]" style={{ color: disabled ? 'var(--text-mute)' : 'var(--text)' }}>{label}</span>
        <div className="flex items-center gap-1.5">
          <input
            type="text" inputMode="decimal" value={text} step={step} disabled={disabled}
            onChange={(e) => commit(e.target.value)}
            onBlur={clamp}
            spellCheck={false}
            aria-label={label}
            className="w-[4.5rem] mono text-[12px] py-1 px-1.5 rounded-md text-right"
            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', outline: 'none' }}
          />
          <span className="text-[11px]" style={{ color: 'var(--text-mute)', width: 30 }}>{unit}</span>
        </div>
      </div>
      {hint && <div className="text-[11px] mt-1" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>{hint}</div>}
    </div>
  );
}

/** The step after this one, as a link to where it is done. */
export function NextStep({ children }: { children: ReactNode }) {
  return <div className="text-[11.5px]" style={{ color: 'var(--text-mute)', lineHeight: 1.5 }}>{children}</div>;
}

/** The line beside a "More options" title: the settings in it that are
 *  not at their defaults, or that they all are. */
export function changedSummary<T extends object>(
  now: T, defaults: T, labels: Partial<Record<keyof T, string>>, units: Partial<Record<keyof T, string>> = {},
): string {
  const changed = (Object.keys(labels) as (keyof T)[])
    .filter((k) => now[k] !== defaults[k])
    .map((k) => `${labels[k]} ${String(now[k])}${units[k] ? ` ${units[k]}` : ''}`);
  return changed.length === 0 ? 'as recommended' : changed.join(' · ');
}
