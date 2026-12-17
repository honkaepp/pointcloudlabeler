// The pieces the COMPARE panels share: every one of them works on two
// clouds of one plot, so each opens with the same "1 · The two clouds"
// section — one row per cloud, what it is for on the left, the dataset
// on the right and, under it, what happens to it. The rest is the
// panelUi.tsx set; these are only what the two-cloud panels need on top
// of it: the cloud rows, a table of figures for a result, and a run
// button whose Cancel says it is stopping.

import { Fragment, type ReactNode } from 'react';
import { sameDir } from '../../persistence/datasetDirs';
import { Note } from './panelUi';

export interface CloudEntry { dir: string; name: string; pointCount: number }

/** One of the two clouds: its part on the left (as the import and export
 *  dialogs name a setting), the dataset on the right, its role under it. */
export function CloudRow({ label, role, children }: { label: string; role?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex gap-3 items-start">
      <div className="text-[11px] uppercase tracking-wider pt-1.5 shrink-0" style={{ width: 80, color: 'var(--text-mute)' }}>{label}</div>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        {children}
        {role && <div className="text-[11px]" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>{role}</div>}
      </div>
    </div>
  );
}

/** The datasets of the project to pick one from. The open one says so;
 *  `tag` adds what the panel needs to know of each (its skeletons, its
 *  size). With none to pick from, `empty` says what to do instead. */
export function CloudSelect({ value, onChange, entries, openDir, tag, disabled, empty }: {
  value: string; onChange: (dir: string) => void; entries: CloudEntry[];
  openDir?: string | null; tag?: (e: CloudEntry) => string; disabled?: boolean; empty: string;
}) {
  if (entries.length === 0) return <Note>{empty}</Note>;
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}
      className="text-[12px] rounded-md px-2 py-1 w-full"
      style={{ background: 'var(--wash-2)', border: '1px solid var(--line)', color: 'var(--text)' }}>
      {entries.map((e) => (
        <option key={e.dir} value={e.dir}>
          {e.name}{openDir && sameDir(e.dir, openDir) ? ' · open' : ''}{tag ? tag(e) : ''}
        </option>
      ))}
    </select>
  );
}

/** A cloud the panel takes as it is: the open dataset. */
export function OpenCloud({ name }: { name: string | null | undefined }) {
  return (
    <div className="text-[12px] py-1" style={{ color: name ? 'var(--text)' : 'var(--text-mute)' }}>
      {name ?? 'No dataset open'}{name && <span style={{ color: 'var(--text-mute)' }}> · the open dataset</span>}
    </div>
  );
}

/** A result's figures: what each is on the left, the number on the
 *  right. A row's third item colours the number (a verdict); its fourth
 *  is the row's tooltip. */
export function Figures({ rows }: { rows: Array<[ReactNode, ReactNode, string?, string?] | false | null | undefined> }) {
  return (
    <div className="grid gap-x-3 gap-y-1 items-baseline" style={{ gridTemplateColumns: 'minmax(96px, auto) minmax(0, 1fr)' }}>
      {rows.map((r, i) => r ? (
        <Fragment key={i}>
          <span className="text-[11.5px]" style={{ color: 'var(--text-mute)' }} title={r[3]}>{r[0]}</span>
          <span className="mono text-[11.5px] text-right" style={{ color: r[2] ?? 'var(--text)', overflowWrap: 'anywhere' }} title={r[3]}>{r[1]}</span>
        </Fragment>
      ) : null)}
    </div>
  );
}

/** A run button and, while it runs, a Cancel beside it that says it is
 *  stopping: the run finishes what it is on before it notices, and a
 *  button that looks dead in the meantime gets pressed again. */
export function RunRow({ children, stop }: { children: ReactNode; stop?: ReactNode }) {
  return (
    <div className="flex gap-1.5">
      <div className="flex-1 min-w-0">{children}</div>
      {stop}
    </div>
  );
}

export function StopButton({ onClick, stopping, disabled, title }: { onClick: () => void; stopping: boolean; disabled?: boolean; title?: string }) {
  return (
    <button className="btn !h-9 text-[12px] !px-3" onClick={onClick} disabled={disabled || stopping} title={title}>
      {stopping ? 'Stopping…' : 'Cancel'}
    </button>
  );
}
