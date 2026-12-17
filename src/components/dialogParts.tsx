// The pieces the import and export dialogs are built from, so the two
// read alike: a setting is a row with its name on the left; what is
// chosen is said in a line, with the way to change it beside it.

export const inputStyle: React.CSSProperties = {
  background: 'rgba(0,0,0,0.3)',
  border: '1px solid var(--line)',
  color: 'var(--text)',
};

/** One setting: its name on the left, the choice on the right. */
export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="text-[11px] uppercase tracking-wider pt-1.5 shrink-0" style={{ width: 72, color: 'var(--text-mute)' }}>{label}</div>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <div className="text-[11px] mt-1" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>{children}</div>;
}

export function Problem({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] mt-1.5 px-2 py-1 rounded-md" style={{ color: 'var(--danger, #e0506b)', background: 'rgba(224,80,107,0.10)' }}>{children}</div>
  );
}

export function Link({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="text-[11px] underline underline-offset-2" style={{ color: 'var(--accent)' }}>{children}</button>
  );
}

/** What is chosen, in one line, and the way to change it. */
export function Summary({ text, action, onAction }: { text: string; action: string; onAction: () => void }) {
  return (
    <div className="flex items-baseline gap-2 mt-1">
      <span className="mono text-[11px] min-w-0" style={{ color: 'var(--text-dim)', overflowWrap: 'anywhere' }}>{text}</span>
      <span className="shrink-0"><Link onClick={onAction}>{action}</Link></span>
    </div>
  );
}

export function Box({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-md mt-2 p-2.5 flex flex-col gap-1.5" style={{ border: '1px solid var(--line)', background: 'rgba(0,0,0,0.18)' }}>{children}</div>
  );
}

export function Checkbox({ checked, onChange }: { checked: boolean; onChange: (b: boolean) => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={e => { e.preventDefault(); onChange(!checked); }}
      className="rounded-sm flex items-center justify-center shrink-0 mt-[1px]"
      style={{
        width: 15, height: 15,
        border: `1px solid ${checked ? 'var(--accent)' : 'var(--line)'}`,
        background: checked ? 'color-mix(in oklch, var(--accent) 30%, transparent)' : 'rgba(0,0,0,0.3)',
      }}
    >
      {checked && (
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M2 5.2 4 7.2 8 3" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      )}
    </button>
  );
}

/** A section the dialog keeps closed until asked: its title, a short
 *  summary of what is set inside, and the contents. */
export function Disclosure({ title, summary, open, setOpen, children }: {
  title: string; summary?: string; open: boolean; setOpen: (v: boolean) => void; children: React.ReactNode;
}) {
  return (
    <div>
      <button type="button" className="flex items-baseline gap-1.5 text-[11.5px] text-left w-full min-w-0" style={{ color: 'var(--text-dim)' }} onClick={() => setOpen(!open)} aria-expanded={open}
        title={summary ? `${title}: ${summary}` : undefined}>
        <span className="shrink-0" style={{ display: 'inline-block', transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 120ms' }}>▸</span>
        <span className="shrink-0 whitespace-nowrap">{title}</span>
        {summary ? <span className="text-[11px] truncate min-w-0" style={{ color: 'var(--text-mute)' }}>· {summary}</span> : null}
      </button>
      {open && <div className="mt-3 flex flex-col gap-4">{children}</div>}
    </div>
  );
}

/** A row of mutually exclusive buttons. */
export function Segmented<T extends string | boolean>({ value, options, onChange, label }: {
  value: T; options: { v: T; label: string; title?: string }[]; onChange: (v: T) => void; label?: string;
}) {
  return (
    <div className="flex rounded-md overflow-hidden" style={{ border: '1px solid var(--line)' }} role="radiogroup" aria-label={label}>
      {options.map((o, i) => {
        const on = value === o.v;
        return (
          <button key={String(o.v)} type="button" role="radio" aria-checked={on} title={o.title}
            onClick={() => onChange(o.v)}
            className="flex-1 py-1.5 text-[12px]"
            style={{
              borderLeft: i > 0 ? '1px solid var(--line)' : undefined,
              background: on ? 'color-mix(in oklch, var(--accent) 20%, transparent)' : 'transparent',
              color: on ? 'var(--text)' : 'var(--text-dim)', fontWeight: on ? 600 : 400,
            }}>{o.label}</button>
        );
      })}
    </div>
  );
}
