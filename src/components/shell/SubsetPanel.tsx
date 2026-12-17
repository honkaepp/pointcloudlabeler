// Subset / Extract panel — build a NEW dataset from the active cloud by
// keeping only the points that fall inside a set of attribute ranges
// (X / Y / Z in world units · intensity · tree_id · any numeric extra such
// as reflectance / amplitude). The native command streams the source
// octree, applies the same patch + merge overlay an export would, filters,
// and rebuilds a first-class LOD octree under the project so it lands in
// the Datasets list straight away.

import { useEffect, useMemo, useState } from 'react';
import { cancelStage, canCancel } from '../../ui/cancelStage';
import { useOctreeShell } from './OctreeShellContext';
import DualRangeSlider from './DualRangeSlider';
import { classOptionsFor } from './FiltersPanel';
import { Disclosure, Err, Labeled, Lead, LinkBtn, NextStep, Note, Ok, RunButton, Section } from './panelUi';

/** The classes Subset shows a chip for: the Filters panel's list as the
 *  dataset names them, with ASPRS class 1 (unclassified) added, which
 *  most clouds carry and the Filters list leaves out. */
export function subsetClassOptions(names: Record<string, string> | undefined): { code: number; label: string; swatch: string }[] {
  const opts = classOptionsFor(names);
  if (opts.some(o => o.code === 1)) return opts;
  return [...opts, { code: 1, label: names?.[1] ?? 'Unclassified', swatch: '#8c8c8c' }];
}

/** The backend's class filter is a KEEP-list. The panel asks which
 *  classes to DROP, and sends every other code (0–255), so a class with
 *  no chip, class 1 among them, is kept. A keep-list of just the ticked
 *  chips dropped every class not listed as soon as one was unticked.
 *  Undefined when nothing is dropped: no constraint at all. */
export function subsetClassKeepList(dropped: readonly number[]): number[] | undefined {
  if (dropped.length === 0) return undefined;
  const drop = new Set(dropped);
  const keep: number[] = [];
  for (let c = 0; c < 256; c++) if (!drop.has(c)) keep.push(c);
  return keep;
}

interface Desktop {
  octreeSubset?: (args: {
    srcDir: string; outDir: string; name: string; scannerType: string;
    filter: {
      xRange?: [number, number]; yRange?: [number, number]; zRange?: [number, number];
      intensityRange?: [number, number]; treeIdRange?: [number, number];
      classes?: number[]; extraRanges?: { name: string; min: number; max: number }[];
    };
  }) => Promise<{ outDir: string; pointCount: number; tileCount: number; durationMs: number }>;
  onOctreeProgress?: (cb: (e: { stage: string; pct: number }) => void) => Promise<() => void> | (() => void);
}

/** One optional [min, max] range row. Empty bounds are open-ended; both
 *  empty → the constraint is off. Values are plain numbers (world units
 *  for X/Y/Z, raw for intensity / extras). */
interface RangeState { min: string; max: string }
const EMPTY: RangeState = { min: '', max: '' };

function toRange(r: RangeState): [number, number] | undefined {
  const lo = r.min.trim() === '' ? -Infinity : parseFloat(r.min);
  const hi = r.max.trim() === '' ? Infinity : parseFloat(r.max);
  if (!Number.isFinite(lo) && !Number.isFinite(hi)) return undefined;
  return [Number.isFinite(lo) ? lo : -1e30, Number.isFinite(hi) ? hi : 1e30];
}

export default function SubsetPanel() {
  const { octree, refreshDatasets, setSubsetPreview, togglePanel, visiblePanels } = useOctreeShell();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;
  const canRun = !!desktop?.octreeSubset && !!octree;

  const bbMin = octree?.meta.boundingBox.min;
  const bbMax = octree?.meta.boundingBox.max;
  const extras = useMemo(() => octree?.meta.extras ?? [], [octree]);

  const [name, setName] = useState('');
  const [x, setX] = useState<RangeState>(EMPTY);
  const [y, setY] = useState<RangeState>(EMPTY);
  const [z, setZ] = useState<RangeState>(EMPTY);
  const [intensity, setIntensity] = useState<RangeState>(EMPTY);
  const [treeId, setTreeId] = useState<RangeState>(EMPTY);
  // Per-extra ranges keyed by column name.
  const [extraRanges, setExtraRanges] = useState<Record<string, RangeState>>({});
  const [running, setRunning] = useState(false);
  const [pct, setPct] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const defaultName = (octree?.meta.name || 'cloud') + '_subset';

  // Drive the live preview clip ("wall") from the X/Y/Z ranges so the
  // viewport shows the cloud cut to the box you're dragging out, before
  // you commit to building the subset. Cleared when the panel unmounts
  // (closed) so it never lingers as a stray clip.
  useEffect(() => {
    setSubsetPreview({ xRange: toRange(x) ?? null, yRange: toRange(y) ?? null, zRange: toRange(z) ?? null });
  }, [x, y, z, setSubsetPreview]);
  useEffect(() => () => setSubsetPreview(null), [setSubsetPreview]);
  // Classification keep-list. The backend's SubsetFilter has always
  // supported this — the panel just never sent it, so "extract just the
  // ground points as a new dataset" had no direct path even though
  // Subset is the tool for exactly that.
  // Kept as the classes to drop: unticking a chip drops exactly that
  // class, and every class without a chip is kept.
  const classOptions = useMemo(() => subsetClassOptions(octree?.meta.classNames), [octree]);
  const [dropClasses, setDropClasses] = useState<number[]>([]);
  const toggleClass = (code: number) => setDropClasses(prev =>
    prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code].sort((a, b) => a - b));


  const run = async () => {
    if (!desktop?.octreeSubset || !octree) return;
    const finalName = (name.trim() || defaultName).replace(/[\\/:*?"<>|]+/g, '_');
    // Write the subset next to the source under the project's octrees dir
    // (the source dir's parent), so it shows up in the same Datasets list.
    const parent = octree.dir.replace(/[\\/][^\\/]+[\\/]?$/, '');
    const outDir = `${parent}/${finalName}`;
    const extraRangePayload = extras
      .map(e => ({ e, r: toRange(extraRanges[e.name] ?? EMPTY) }))
      .filter((x): x is { e: typeof extras[number]; r: [number, number] } => x.r !== undefined)
      .map(({ e, r }) => ({ name: e.name, min: r[0], max: r[1] }));

    const filter = {
      xRange: toRange(x), yRange: toRange(y), zRange: toRange(z),
      intensityRange: toRange(intensity), treeIdRange: toRange(treeId),
      extraRanges: extraRangePayload.length ? extraRangePayload : undefined,
      // A keep-list, matching the export dialog's shape: every class but
      // the unticked ones. Undefined when every class is ticked, so the
      // common case sends no constraint at all.
      classes: subsetClassKeepList(dropClasses),
    };

    setRunning(true); setPct(0); setError(null); setResult(null);
    let unlisten: (() => void) | undefined;
    try {
      if (desktop.onOctreeProgress) {
        unlisten = await Promise.resolve(desktop.onOctreeProgress((e) => {
          if (e.stage === 'subset' || e.stage === 'build' || e.stage === 'stitch') setPct(e.pct);
        })) as (() => void);
      }
      const res = await desktop.octreeSubset({
        srcDir: octree.dir, outDir, name: finalName,
        scannerType: octree.meta.scannerType, filter,
      });
      setResult(`${res.pointCount.toLocaleString()} points in the new dataset "${finalName}"`);
      await refreshDatasets?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      unlisten?.();
      setRunning(false); setPct(0);
    }
  };

  // The ranges under "More ranges", named when set, for its summary line.
  const isSet = (r: RangeState) => r.min.trim() !== '' || r.max.trim() !== '';
  const moreSet = [
    isSet(intensity) ? 'intensity' : null,
    isSet(treeId) ? 'tree id' : null,
    ...extras.filter(e => isSet(extraRanges[e.name] ?? EMPTY)).map(e => e.name),
  ].filter((x): x is string => x !== null);
  const [more, setMore] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Makes a new dataset from the points inside the ranges you set. Your edits, deleted points and merges are applied
        first, as in an export; the cloud you have open stays as it is.
      </Lead>
      {!canRun && <Err>Open a dataset first.</Err>}

      <Section title="1 · Area" sub="in the dataset's coordinates">
        <Range label="X" range={x} onChange={setX} loPh={bbMin?.[0]} hiPh={bbMax?.[0]} />
        <Range label="Y" range={y} onChange={setY} loPh={bbMin?.[1]} hiPh={bbMax?.[1]} />
        <Range label="Z" range={z} onChange={setZ} loPh={bbMin?.[2]} hiPh={bbMax?.[2]} />
        <Note>An empty field is open on that side. The view shows the box while you set it.</Note>
      </Section>

      <Section title="2 · Which points">
        <div className="text-[12px]" style={{ color: 'var(--text-dim)' }}>Classes</div>
        <div className="flex flex-wrap gap-1">
          {classOptions.map(opt => {
            const on = !dropClasses.includes(opt.code);
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => toggleClass(opt.code)}
                disabled={running}
                aria-pressed={on}
                className="text-[11.5px] px-2 py-0.5 rounded-md flex items-center gap-1.5"
                style={{
                  border: `1px solid ${on ? 'color-mix(in oklch, var(--accent) 55%, transparent)' : 'var(--line)'}`,
                  color: on ? 'var(--text)' : 'var(--text-mute)',
                  opacity: on ? 1 : 0.6,
                  textDecoration: on ? undefined : 'line-through',
                }}
                title={`Class ${opt.code} — ${opt.label}: click to ${on ? 'leave it out' : 'keep it'}`}
              >
                <span style={{ width: 8, height: 8, borderRadius: 2, background: opt.swatch, display: 'inline-block' }} />
                {opt.label}
              </button>
            );
          })}
        </div>
        <Note>
          {dropClasses.length === 0
            ? 'Every class is kept. Click a class to leave it out.'
            : `Leaving out class ${dropClasses.join(', ')}; every other class is kept.`}
        </Note>
        <Disclosure title="More ranges" open={more} setOpen={setMore}
          summary={moreSet.length === 0 ? 'intensity, tree id, other columns' : moreSet.join(' · ')}>
          <Range label="Intensity" range={intensity} onChange={setIntensity} />
          <Range label="Tree id" range={treeId} onChange={setTreeId} integer />
          {extras.map(e => (
            <Range
              key={e.name}
              label={e.name}
              range={extraRanges[e.name] ?? EMPTY}
              onChange={(r) => setExtraRanges(m => ({ ...m, [e.name]: r }))}
              loPh={e.min} hiPh={e.max}
            />
          ))}
          <Note>
            Intensity is the raw value the file carries.{extras.length > 0 ? ' The other columns are those the dataset has, such as reflectance or height above ground.' : ''}
          </Note>
        </Disclosure>
      </Section>

      <Section title="3 · New dataset">
        <Labeled label="Name">
          <input
            value={name}
            placeholder={defaultName}
            onChange={(e) => setName(e.target.value)}
            spellCheck={false}
            className="w-full text-[12px] py-1.5 px-2 rounded-md"
            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', outline: 'none' }}
          />
        </Labeled>
        {/* The run button, with its own Cancel: a stopped subset removes
            the partial dataset, which the shared button's tooltip does
            not say. */}
        <div className="flex gap-1.5">
          <div className="flex-1 min-w-0">
            <RunButton busy={running} disabled={!canRun} onClick={() => void run()} pct={pct}
              label="Make the new dataset" busyLabel="Extracting…"
              title="Build a new dataset from the points inside these ranges" />
          </div>
          {running && (
            <button className="btn !h-9 text-[12px] !px-3" onClick={() => cancelStage('subset')} disabled={!canCancel()}
              title="Stop — the partial dataset is removed">Cancel</button>
          )}
        </div>
        {result && !running && (
          <>
            <Ok>{result}</Ok>
            <NextStep>
              Next: open it from{' '}
              <LinkBtn onClick={() => { if (!visiblePanels.has('layers')) togglePanel('layers'); }}>Layers</LinkBtn>
              {' '}→ Datasets.
            </NextStep>
          </>
        )}
        {error && <Err>{error}</Err>}
      </Section>
    </div>
  );
}

function Range({ label, range, onChange, loPh, hiPh, integer }: {
  label: string;
  range: RangeState;
  onChange: (r: RangeState) => void;
  loPh?: number;
  hiPh?: number;
  integer?: boolean;
}) {
  const active = range.min.trim() !== '' || range.max.trim() !== '';
  const fmt = (n: number | undefined) => (n === undefined ? '' : (Math.abs(n) >= 1000 ? n.toFixed(0) : n.toFixed(2)));
  // A slider appears when this column has known bounds (spatial extent
  // from the bbox, or an extra's metadata min/max). Open ends fall back
  // to the bound; the numeric fields keep working in lock-step.
  const hasBounds = loPh !== undefined && hiPh !== undefined && hiPh > loPh;
  const toNum = (s: string, fallback: number) => { const v = parseFloat(s); return Number.isFinite(v) ? v : fallback; };
  const round = (v: number) => integer ? Math.round(v) : Math.round(v * 1000) / 1000;
  // X, Y and Z need no more than a letter's room; the named ranges more.
  const labelWidth = label.length <= 2 ? 20 : 64;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <span className="text-[12px] shrink-0 truncate" title={label} style={{ width: labelWidth, color: active ? 'var(--text)' : 'var(--text-dim)' }}>{label}</span>
        <input
          type="number" step={integer ? 1 : 'any'} value={range.min}
          placeholder={fmt(loPh) || 'min'}
          onChange={(e) => onChange({ ...range, min: e.target.value })}
          className="flex-1 min-w-0 mono text-[12px] py-1 px-1.5 rounded-md"
          style={{ background: 'rgba(0,0,0,0.3)', border: `1px solid ${active ? 'color-mix(in oklch, var(--accent) 40%, transparent)' : 'var(--line)'}`, color: 'var(--text)', outline: 'none' }}
        />
        <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>to</span>
        <input
          type="number" step={integer ? 1 : 'any'} value={range.max}
          placeholder={fmt(hiPh) || 'max'}
          onChange={(e) => onChange({ ...range, max: e.target.value })}
          className="flex-1 min-w-0 mono text-[12px] py-1 px-1.5 rounded-md"
          style={{ background: 'rgba(0,0,0,0.3)', border: `1px solid ${active ? 'color-mix(in oklch, var(--accent) 40%, transparent)' : 'var(--line)'}`, color: 'var(--text)', outline: 'none' }}
        />
      </div>
      {hasBounds && (
        <div style={{ paddingLeft: labelWidth + 6 }}>
          <DualRangeSlider
            min={loPh as number}
            max={hiPh as number}
            step={integer ? 1 : undefined}
            value={[toNum(range.min, loPh as number), toNum(range.max, hiPh as number)]}
            onChange={([a, b]) => {
              const bl = loPh as number, bh = hiPh as number;
              // Snap-to-edge keeps the field empty (open-ended) so a slider
              // at the extent reads as "no constraint on that side".
              const atLo = a <= bl + (bh - bl) * 1e-4;
              const atHi = b >= bh - (bh - bl) * 1e-4;
              onChange({ min: atLo ? '' : String(round(a)), max: atHi ? '' : String(round(b)) });
            }}
          />
        </div>
      )}
    </div>
  );
}
