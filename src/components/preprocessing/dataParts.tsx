// The pieces the Data tab's importer cards share, so the E57, PTX and
// ASCII cards read alike: what the format is in a line, the files on
// the left, the chosen file's steps on the right, and what an action
// came to under the button that did it. The tab used to show every
// card's messages in one box in its header, far above the button that
// produced them; each card now keeps its own.

import type { ReactNode } from 'react';
import { Err, Note, Ok } from '../shell/panelUi';

export type Status = { kind: 'ok' | 'err' | 'info'; msg: string } | null;

export function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  if (status.kind === 'ok') return <Ok>{status.msg}</Ok>;
  if (status.kind === 'err') return <Err>{status.msg}</Err>;
  return <Note>{status.msg}</Note>;
}

/** One importer: its name and what it reads, the Import button, the
 *  files imported so far, and the chosen file's own panel. */
export function ImporterCard({ title, lead, importLabel, importTitle, onImport, items, selectedId, onSelect, empty, status, children }: {
  title: string;
  lead: ReactNode;
  importLabel: string;
  importTitle: string;
  onImport: () => void;
  items: Array<{ id: string; name: string; meta: string }>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** What the card says before any file is imported. */
  empty: ReactNode;
  /** Shown here only while there is no file to show it under. */
  status: Status;
  children: ReactNode;
}) {
  return (
    <div className="rounded-md" style={{ border: '1px solid var(--line)', background: 'var(--wash-1)' }}>
      <div className="flex items-start gap-3 px-4 py-3" style={{ borderBottom: '1px solid var(--line)' }}>
        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <div className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>{title}</div>
          <div className="text-[11.5px]" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>{lead}</div>
        </div>
        <button className="btn !h-8 !px-3 text-[12px] shrink-0" onClick={onImport} title={importTitle}>{importLabel}</button>
      </div>

      {items.length === 0 ? (
        <div className="px-6 py-5 flex flex-col gap-2 items-center text-center">
          {empty}
          <StatusLine status={status} />
        </div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: 'minmax(170px, 240px) minmax(0, 1fr)', minHeight: 300 }}>
          <div className="overflow-y-auto scroll-thin" style={{ borderRight: '1px solid var(--line)' }} role="listbox" aria-label={title}>
            {items.map(p => {
              const active = p.id === selectedId;
              return (
                <button
                  key={p.id}
                  role="option"
                  aria-selected={active}
                  onClick={() => onSelect(p.id)}
                  className="w-full text-left px-3 py-2.5 transition-all"
                  style={{
                    borderBottom: '1px solid var(--line)',
                    background: active ? 'color-mix(in oklch, var(--accent) 10%, transparent)' : 'transparent',
                    borderLeft: `3px solid ${active ? 'var(--accent)' : 'transparent'}`,
                  }}
                >
                  <div className="text-[12px] truncate" style={{ color: active ? 'var(--text)' : 'var(--text-dim)', fontWeight: active ? 600 : 400 }}>{p.name}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--text-mute)' }}>{p.meta}</div>
                </button>
              );
            })}
          </div>
          <div className="overflow-y-auto scroll-thin min-w-0">{children}</div>
        </div>
      )}
    </div>
  );
}

/** The chosen file's name, where it is, and what it holds, with the
 *  way to take it off the list. */
export function FileHeader({ name, path, children, onRemove, removeTitle }: {
  name: string; path: string; children?: ReactNode; onRemove: () => void; removeTitle: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        <div className="text-[13px] font-semibold truncate" style={{ color: 'var(--text)' }}>{name}</div>
        <div className="mono text-[11px] truncate" title={path} style={{ color: 'var(--text-mute)' }}>{path}</div>
        {children}
      </div>
      <button className="btn !h-7 !px-2.5 text-[11.5px] shrink-0" onClick={onRemove} title={removeTitle}>Remove</button>
    </div>
  );
}

export type CropText = { xMin: string; xMax: string; yMin: string; yMax: string; zMin: string; zMax: string };
export const EMPTY_CROP: CropText = { xMin: '', xMax: '', yMin: '', yMax: '', zMin: '', zMax: '' };

/** The crop in a line: the axes that are limited, or "the whole file". */
export function cropSummary(b: CropText): string {
  const parts: string[] = [];
  for (const ax of ['x', 'y', 'z'] as const) {
    const lo = b[`${ax}Min`].trim();
    const hi = b[`${ax}Max`].trim();
    if (!lo && !hi) continue;
    parts.push(`${ax.toUpperCase()} ${lo || '…'} – ${hi || '…'}`);
  }
  return parts.length === 0 ? 'the whole file' : parts.join(' · ');
}

/** A box to keep: a minimum and a maximum per axis, any of them empty. */
export function CropFields({ bbox, setBbox }: { bbox: CropText; setBbox: (f: (b: CropText) => CropText) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {(['x', 'y', 'z'] as const).map(ax => (
        <div key={ax} className="flex flex-col gap-1">
          <span className="mono text-[11px]" style={{ color: 'var(--text-mute)' }}>{ax.toUpperCase()}</span>
          {(['Min', 'Max'] as const).map(end => (
            <input
              key={end}
              className="mono text-[12px] py-1 px-1.5 rounded-md outline-none min-w-0"
              style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)' }}
              placeholder={end === 'Min' ? 'min' : 'max'}
              aria-label={`${ax.toUpperCase()} ${end === 'Min' ? 'minimum' : 'maximum'}`}
              value={bbox[`${ax}${end}`]}
              onChange={(e) => { const v = e.target.value; setBbox(b => ({ ...b, [`${ax}${end}`]: v })); }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
