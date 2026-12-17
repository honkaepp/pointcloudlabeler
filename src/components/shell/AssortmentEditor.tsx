// The log-assortment table, as an editor — shared by the Stem bucking
// and Stem taper panels so the one table (metrics/assortmentSettings.ts)
// is edited the same way in both. Every edit is stored at once and shows
// in the other panel too. The column names are the ones both panels'
// help pages use.

import { useState } from 'react';
import { sanitizeLengths, type Assortment } from '../../metrics/bucking';
import {
  CUSTOM_COLOUR, DEFAULT_ASSORTMENTS, nextCustomId, setBuckingSettings, useBuckingSettings,
} from '../../metrics/assortmentSettings';

const FIELD_STYLE = { border: '1px solid var(--line)', borderRadius: 4, color: 'var(--text)', background: 'rgba(0,0,0,0.3)' } as const;
const GRID = 'grid grid-cols-[72px_1fr_56px_60px_28px] gap-1.5 items-center';

export default function AssortmentEditor({ currency }: { currency: string }) {
  const { assortments } = useBuckingSettings();
  const setAssortments = (next: Assortment[]) => { setBuckingSettings({ assortments: next }); };

  return (
    <>
      <div className={`${GRID} text-[11px]`} style={{ color: 'var(--text-mute)' }}>
        <span>class</span>
        <span>lengths (m)</span>
        <span className="text-right" title="The smallest top-end diameter the class accepts, in cm">min top</span>
        <span className="text-right">{currency}/m³</span>
        <span></span>
      </div>
      {assortments.map((a, i) => (
        <div key={a.id} className={GRID}>
          <span className="text-[12px] truncate" style={{ color: a.colour }} title={a.name}>{a.name}</span>
          <LengthsField
            lengths={a.lengths}
            onCommit={(ls) => {
              const next = [...assortments];
              next[i] = { ...a, lengths: ls };
              setAssortments(next);
            }}
          />
          <input
            type="number" step={1} min={1} max={50}
            className="mono text-[11.5px] px-1.5 py-1 text-right min-w-0"
            style={FIELD_STYLE}
            value={a.minTopDcm}
            title="Smallest top-end diameter this class accepts (cm)"
            onChange={(e) => {
              const next = [...assortments];
              next[i] = { ...a, minTopDcm: parseFloat(e.target.value) || 0 };
              setAssortments(next);
            }}
          />
          <input
            type="number" step={1} min={0}
            className="mono text-[11.5px] px-1.5 py-1 text-right min-w-0"
            style={FIELD_STYLE}
            value={a.pricePerM3}
            title={`Price of one cubic metre, in ${currency}`}
            onChange={(e) => {
              const next = [...assortments];
              next[i] = { ...a, pricePerM3: parseFloat(e.target.value) || 0 };
              setAssortments(next);
            }}
          />
          <button
            className="btn !h-7 !px-1 text-[11px] justify-center"
            onClick={() => setAssortments(assortments.filter((_, j) => j !== i))}
            title="Remove this assortment"
          >
            ✕
          </button>
        </div>
      ))}
      <div className="flex items-center justify-between gap-2">
        <button
          className="btn !h-7 !px-2.5 text-[11.5px]"
          onClick={() => setAssortments([
            ...assortments,
            { id: nextCustomId(assortments), name: 'Custom', minTopDcm: 5, lengths: [3.0], pricePerM3: 10, colour: CUSTOM_COLOUR },
          ])}
        >
          + Add class
        </button>
        <button
          className="text-[11.5px] underline underline-offset-2"
          style={{ color: 'var(--accent)', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
          onClick={() => setAssortments(DEFAULT_ASSORTMENTS)}
          title="Sawlog, Pulpwood and Energy, as they come"
        >
          Reset to Nordic defaults
        </button>
      </div>
    </>
  );
}

/** The comma-separated lengths. Typed as text and taken when the field
 *  is left or Enter is pressed: cleaned on every keystroke, "3.7, " lost
 *  its comma before the next length could be typed, so a length could
 *  only be added by typing into the middle of the list. */
function LengthsField({ lengths, onCommit }: { lengths: number[]; onCommit: (ls: number[]) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    // sanitizeLengths, not just isFinite: a zero-length module makes the
    // bucker cut forever at the same height.
    onCommit(sanitizeLengths(draft.split(',').map(v => parseFloat(v.trim()))));
    setDraft(null);
  };
  return (
    <input
      className="mono text-[11.5px] px-1.5 py-1 min-w-0"
      style={FIELD_STYLE}
      value={draft ?? lengths.join(', ')}
      title="Log lengths this class may be cut to (m), separated by commas — taken when you leave the field or press Enter"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        // Leaving the field commits it (onBlur).
        if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur(); }
        else if (e.key === 'Escape') { e.preventDefault(); setDraft(null); }
      }}
    />
  );
}
