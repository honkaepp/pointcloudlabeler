// Per-tree point QC — reflectance, outlier and wind filtering.
//
// The UI for the port of `pc_preprocess_aapo_V2.m`: three stages that
// label every point of every segmented tree, with radii and the
// corroboration demand ramping with height inside each tree. The
// backend writes the verdicts to a `point_quality` column (1 kept,
// 2 reflectance, 3 outlier, 4 wind, 0 not evaluated) so they can be
// coloured, filtered and exported like any other attribute.
//
// Defaults are the MATLAB's. The two places where a dataset can make
// them meaningless — a dB band applied to u16 intensity, and a missing
// scan-position id, which the wind stage cannot work without — are
// reported by the backend and shown here rather than left to be
// discovered from a suspiciously clean result.
//
// What most runs change is in sight: the reflectance band, how strays
// are found, which trees, and whether the column is written. The radii,
// the wind's demand, the height ramp and the scope are under More
// options, with a line saying which of them are not at the defaults.

import { useCallback, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import { confirmDialog } from '../../ui/dialogs';
import {
  Check, Disclosure, Err, Lead, LinkBtn, Note, Num, Ok, RunButton, Segmented, Warn, changedSummary,
} from './panelUi';
import { Stat, TextField, useStageProgress } from './analyseParts';

interface TreeQcRow {
  treeId: number;
  nPoints: number;
  nKept: number;
  nRemovedReflectance: number;
  nRemovedOutlier: number;
  nRemovedWind: number;
  hagMin: number;
  hagMax: number;
  scans: number;
}

interface PointQcSummary {
  trees: TreeQcRow[];
  nPoints: number;
  nEvaluated: number;
  nKept: number;
  nRemovedReflectance: number;
  nRemovedOutlier: number;
  nRemovedWind: number;
  nUnevaluated: number;
  treesSkippedSmall: number;
  keptByBand: number[];
  removedOutlierByBand: number[];
  removedWindByBand: number[];
  reflectanceSource: string;
  reflectanceNote: string | null;
  scanSource: string | null;
  windNote: string | null;
  /** What was evaluated: the segmented trees, or the whole cloud as one tree. */
  scope: string;
  /** Set when heights came from each tree's lowest point rather than a DTM. */
  heightNote: string | null;
  columnWritten: string | null;
}

/** The MATLAB's defaults, in its own parameter names. The fields are
 *  panelUi's Num, which keeps the typed text itself and commits a number
 *  only once it parses, so a negative band or a decimal can be typed. */
const DEFAULTS = {
  reflMin: -20,
  reflMax: 5,
  reflColumn: '',
  outlierMethod: 'radius' as 'radius' | 'density',
  outlierKnn: 8,
  outlierStdMult: 3.0,
  outlierMinNeighbors: 3,
  outlierRadiusMin: 0.04,
  outlierRadiusMax: 0.12,
  windRadiusMin: 0.03,
  windRadiusMax: 0.10,
  windMinOtherScansLow: 2,
  windMinOtherScansHigh: 1,
  scanColumn: '',
  hLow: 0.60,
  hHigh: 0.75,
  nStrata: 5,
  minTreePoints: 50,
  dtmCell: 0.5,
  writeColumn: true,
};
type Params = typeof DEFAULTS;

/** The numbers as the backend wants them: the counts whole and at least 1. */
function payload(p: Params) {
  const count = (v: number) => Math.max(1, Math.round(v));
  return {
    ...p,
    outlierKnn: count(p.outlierKnn),
    outlierMinNeighbors: count(p.outlierMinNeighbors),
    nStrata: count(p.nStrata),
    minTreePoints: count(p.minTreePoints),
  };
}

export default function PointQcPanel() {
  const { octree, reloadActiveOctree, setDisplay } = useOctreeShell();
  const [p, setP] = useState<Params>(DEFAULTS);
  const set = (patch: Partial<Params>) => setP((x) => ({ ...x, ...patch }));
  const [treeIdText, setTreeIdText] = useState('');
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<PointQcSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const pct = useStageProgress(running, 'pointqc');

  // The desktop bridge — where every backend command lives. This read
  // the shell's viewer `api` instead, which has no octreePointQc, so
  // `run` returned at its first line and the button did nothing.
  const desktop = (window as unknown as { desktop?: {
    octreePointQc?: (dir: string, params: Record<string, unknown>) => Promise<PointQcSummary>;
    octreeRemoveExtra?: (dir: string, name: string) => Promise<number>;
  } }).desktop;
  // The column this writes is the one output that outlives the panel —
  // so it can be taken out again, here, rather than living in the
  // dataset for ever because nothing offered to remove it.
  const hasColumn = !!octree?.meta.extras?.some((e) => e.name.toLowerCase() === 'point_quality');
  const columnName = octree?.meta.extras?.find((e) => e.name.toLowerCase() === 'point_quality')?.name ?? 'point_quality';
  const [removing, setRemoving] = useState(false);
  const removeColumn = useCallback(async () => {
    if (!octree?.dir || !desktop?.octreeRemoveExtra) return;
    if (!await confirmDialog('Remove the point_quality column from the dataset? The labels are gone for good; a new run writes them again.')) return;
    setRemoving(true); setError(null);
    try {
      await desktop.octreeRemoveExtra(octree.dir, 'point_quality');
      setSummary(null);
      await reloadActiveOctree?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRemoving(false);
    }
  }, [octree?.dir, desktop, reloadActiveOctree]);

  const treeIds = treeIdText
    .split(/[\s,;]+/)
    .map((t) => parseInt(t, 10))
    .filter((n) => Number.isFinite(n) && n > 0);

  const run = useCallback(async () => {
    if (!octree?.dir || !desktop?.octreePointQc) return;
    setRunning(true); setError(null);
    try {
      const ids = treeIdText
        .split(/[\s,;]+/)
        .map((t) => parseInt(t, 10))
        .filter((n) => Number.isFinite(n) && n > 0);
      const res = await desktop.octreePointQc(octree.dir, { ...payload(p), treeIds: ids });
      setSummary(res);
      // The column is a new attribute — reload so the viewer and the
      // colour modes can see it.
      if (res.columnWritten) await reloadActiveOctree?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  }, [octree?.dir, desktop, p, treeIdText, reloadActiveOctree]);

  const pctOf = (n: number) =>
    summary && summary.nEvaluated > 0 ? ((n / summary.nEvaluated) * 100).toFixed(1) : '0.0';

  const moreSummary = changedSummary(p, DEFAULTS, {
      reflColumn: 'reflectance column', outlierRadiusMin: 'radius low', outlierRadiusMax: 'radius high',
      outlierMinNeighbors: 'neighbours', outlierKnn: 'k', outlierStdMult: 'spread',
      windRadiusMin: 'wind radius low', windRadiusMax: 'wind radius high',
      windMinOtherScansLow: 'scans low', windMinOtherScansHigh: 'scans high', scanColumn: 'scan column',
      hLow: 'ramp from', hHigh: 'ramp to', nStrata: 'bands', minTreePoints: 'smallest tree', dtmCell: 'ground cell',
    }, { outlierRadiusMin: 'm', outlierRadiusMax: 'm', windRadiusMin: 'm', windRadiusMax: 'm', dtmCell: 'm' });

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Checks the points of every tree and marks the ones to leave out: a reflectance outside the band, a stray point
        with too few neighbours (an outlier), a branch the wind moved between scans. Nothing is deleted; the verdict
        goes into a column of its own.
      </Lead>

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px]" style={{ color: 'var(--text)' }}>Reflectance to keep</span>
        <div className="flex gap-3">
          <div className="flex-1 min-w-0"><Num label="From" unit="" value={p.reflMin} min={-Infinity} step={1} onChange={(v) => set({ reflMin: v })} /></div>
          <div className="flex-1 min-w-0"><Num label="to" unit="" value={p.reflMax} min={-Infinity} step={1} onChange={(v) => set({ reflMax: v })} /></div>
        </div>
        <Note>In the column's units: dB for a reflectance column, 0–65535 for intensity.</Note>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px]" style={{ color: 'var(--text)' }}>Find outliers by</span>
        <Segmented value={p.outlierMethod} onChange={(v) => set({ outlierMethod: v })} label="Find outliers by" options={[
          { v: 'radius', label: 'Neighbours in a radius', title: 'A point with too few neighbours within a radius is an outlier' },
          { v: 'density', label: 'Nearest neighbours', title: 'A point much farther from its k nearest neighbours than the tree\'s average is an outlier (kNN)' },
        ]} />
        <Note>
          {p.outlierMethod === 'radius'
            ? `A point with fewer than ${p.outlierMinNeighbors} neighbours within ${p.outlierRadiusMin}–${p.outlierRadiusMax} m (low to high in the tree) is an outlier.`
            : `A point whose mean distance to its ${p.outlierKnn} nearest neighbours is more than ${p.outlierStdMult} standard deviations above the tree's average is an outlier.`}
        </Note>
      </div>

      <TextField label="Only trees" value={treeIdText} onChange={setTreeIdText} placeholder="all" mono
        hint="Tree ids, with spaces or commas between them, to try a few trees first. Blank: every tree." />
      <Check checked={p.writeColumn} onChange={(v) => set({ writeColumn: v })} title="Off: a report only, the dataset is not touched">
        Write the point_quality column
      </Check>

      <Disclosure title="More options" open={more} setOpen={setMore} summary={moreSummary}>
        <Group title="Reflectance">
          <TextField label="Column" value={p.reflColumn} onChange={(v) => set({ reflColumn: v })} placeholder="automatic" mono
            hint="Blank: a column named reflectance (or reflectance_db, refl, reflectivity, scalar_reflectance), else intensity." />
        </Group>
        <Group title="Outliers">
          {p.outlierMethod === 'radius' ? (<>
            <Num label="Radius low in the tree" unit="m" value={p.outlierRadiusMin} min={0.001} step={0.01} onChange={(v) => set({ outlierRadiusMin: v })} />
            <Num label="Radius high in the tree" unit="m" value={p.outlierRadiusMax} min={0.001} step={0.01} onChange={(v) => set({ outlierRadiusMax: v })} />
            <Num label="Fewest neighbours" unit="" value={p.outlierMinNeighbors} min={1} step={1} onChange={(v) => set({ outlierMinNeighbors: Math.round(v) })} />
          </>) : (<>
            <Num label="Neighbours (k)" unit="" value={p.outlierKnn} min={1} step={1} onChange={(v) => set({ outlierKnn: Math.round(v) })} />
            <Num label="Spread limit" unit="× SD" value={p.outlierStdMult} min={0.1} step={0.5} onChange={(v) => set({ outlierStdMult: v })} />
          </>)}
        </Group>
        <Group title="Wind">
          <Num label="Radius low in the tree" unit="m" value={p.windRadiusMin} min={0.001} step={0.01} onChange={(v) => set({ windRadiusMin: v })} />
          <Num label="Radius high in the tree" unit="m" value={p.windRadiusMax} min={0.001} step={0.01} onChange={(v) => set({ windRadiusMax: v })} />
          <Num label="Other scans low" unit="" value={p.windMinOtherScansLow} min={0} step={1} onChange={(v) => set({ windMinOtherScansLow: v })} />
          <Num label="Other scans high" unit="" value={p.windMinOtherScansHigh} min={0} step={1} onChange={(v) => set({ windMinOtherScansHigh: v })}
            hint="How many other scan positions must have points around a point for it to stay." />
          <TextField label="Scan-id column" value={p.scanColumn} onChange={(v) => set({ scanColumn: v })} placeholder="automatic" mono
            hint="Blank: point_source_id, pointcloud_id, scan_id or pointsourceid, if present." />
        </Group>
        <Group title="Low and high in the tree">
          <Num label="Ramp from" unit="of h" value={p.hLow} min={0} max={1} step={0.05} onChange={(v) => set({ hLow: v })} />
          <Num label="Ramp to" unit="of h" value={p.hHigh} min={0} max={1} step={0.05} onChange={(v) => set({ hHigh: v })}
            hint="Fractions of each tree's height (0 its lowest point, 1 its top). Below Ramp from the low values apply, above Ramp to the high ones, in between a straight line." />
          <Num label="Height bands" unit="" value={p.nStrata} min={1} step={1} onChange={(v) => set({ nStrata: Math.round(v) })}
            hint="The tree is cut into this many bands; each uses the ramp's value at its middle." />
        </Group>
        <Group title="Scope">
          <Num label="Smallest tree" unit="points" value={p.minTreePoints} min={1} step={10} onChange={(v) => set({ minTreePoints: Math.round(v) })}
            hint="Trees with fewer points are not checked." />
          <Num label="Ground cell" unit="m" value={p.dtmCell} min={0.05} step={0.1} onChange={(v) => set({ dtmCell: v })}
            hint="The ground model the heights in the tree are measured from." />
        </Group>
        <LinkBtn onClick={() => { setP(DEFAULTS); setTreeIdText(''); }} title="Every field back to the MATLAB's own defaults">Back to the defaults</LinkBtn>
      </Disclosure>

      {p.writeColumn
        ? <Warn>Rewrites point_quality {treeIds.length > 0 ? `for ${treeIds.length === 1 ? 'this tree' : `these ${treeIds.length} trees`}; the other points keep their labels` : 'for the whole cloud'}. Reads the dataset as saved: save your edits first.</Warn>
        : <Note>A report only: the dataset is not touched.</Note>}
      <RunButton busy={running} disabled={running || !octree?.dir || !desktop?.octreePointQc} onClick={() => void run()}
        label="Check the points" busyLabel="Checking…" pct={pct} cancelStages={['pointqc']}
        title={!desktop?.octreePointQc ? 'This build has no point QC command' : !octree?.dir ? 'Open a dataset first' : undefined} />
      {error && <Err>{error}</Err>}

      {summary && (
        <div className="flex flex-col gap-2">
          <Ok>
            {summary.trees.length} tree{summary.trees.length === 1 ? '' : 's'} · {summary.nEvaluated.toLocaleString()} points checked
            {summary.columnWritten ? '' : ' · report only'}
          </Ok>
          <div className="flex flex-col">
            <Stat label="Kept" value={`${summary.nKept.toLocaleString()} · ${pctOf(summary.nKept)} %`} width={96} />
            <Stat label="Reflectance" value={`${summary.nRemovedReflectance.toLocaleString()} · ${pctOf(summary.nRemovedReflectance)} %`} width={96} />
            <Stat label="Outliers" value={`${summary.nRemovedOutlier.toLocaleString()} · ${pctOf(summary.nRemovedOutlier)} %`} width={96} />
            <Stat label="Wind" value={`${summary.nRemovedWind.toLocaleString()} · ${pctOf(summary.nRemovedWind)} %`} width={96} />
          </div>
          {[summary.heightNote, summary.reflectanceNote, summary.windNote]
            .filter((n): n is string => !!n)
            .map((n, i) => <Warn key={i}>{n}</Warn>)}
          <Note>
            {summary.nUnevaluated > 0 && <>{summary.nUnevaluated.toLocaleString()} points not checked (no tree id, deleted, or a tree under the size floor). </>}
            {summary.treesSkippedSmall > 0 && <>{summary.treesSkippedSmall} tree{summary.treesSkippedSmall === 1 ? '' : 's'} below the size floor. </>}
            {summary.scope && <>Checked: {summary.scope}. </>}
            Reflectance from {summary.reflectanceSource}{summary.scanSource ? `, scan id from ${summary.scanSource}` : ''}.
          </Note>
          <BandChart
            kept={summary.keptByBand}
            outlier={summary.removedOutlierByBand}
            wind={summary.removedWindByBand}
          />
        </div>
      )}

      {hasColumn && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <LinkBtn onClick={() => setDisplay({ colorMode: `extra:${columnName}` })}
            title="1 kept · 2 reflectance · 3 outlier · 4 wind · 0 not checked">Colour by point_quality</LinkBtn>
          <LinkBtn onClick={() => { if (!running && !removing && desktop?.octreeRemoveExtra) void removeColumn(); }}
            title="Take the point_quality column out of the dataset again — a rewrite of the point records; the labels are gone for good">
            {removing ? 'Removing the column…' : 'Remove the point_quality column'}
          </LinkBtn>
        </div>
      )}
    </div>
  );
}

/** A titled group of settings under More options. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[12px] font-semibold" style={{ color: 'var(--text-dim)' }}>{title}</span>
      {children}
    </div>
  );
}

/** Where in the tree each stage acted — the MATLAB's per-decile
 *  diagnostic, which is how you see that the ramp is doing its job:
 *  outliers concentrated in the crown deciles mean the crown radius is
 *  still too tight. */
function BandChart({ kept, outlier, wind }: { kept: number[]; outlier: number[]; wind: number[] }) {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    band: 9 - i,
    kept: kept[9 - i] ?? 0,
    outlier: outlier[9 - i] ?? 0,
    wind: wind[9 - i] ?? 0,
  }));
  const max = Math.max(1, ...rows.map((r) => r.kept + r.outlier + r.wind));
  return (
    <div className="rounded-md px-2.5 py-2 flex flex-col gap-0.5" style={{ border: '1px solid var(--line)' }}>
      <div className="text-[11.5px] mb-1" style={{ color: 'var(--text-dim)' }}>By height in the tree, top first</div>
      {rows.map((r) => {
        const total = r.kept + r.outlier + r.wind;
        return (
          <div key={r.band} className="flex items-center gap-2" style={{ height: 14 }}>
            <span className="mono text-[11px] shrink-0" style={{ width: 56, color: 'var(--text-mute)' }}>
              {(r.band * 10)}–{(r.band + 1) * 10} %
            </span>
            <div className="flex-1 flex" style={{ height: 7, background: 'rgba(0,0,0,0.25)' }}>
              <div style={{ width: `${(r.kept / max) * 100}%`, background: 'var(--accent)' }} />
              <div style={{ width: `${(r.outlier / max) * 100}%`, background: '#e0a050' }} />
              <div style={{ width: `${(r.wind / max) * 100}%`, background: '#e0506b' }} />
            </div>
            <span className="mono text-[11px] shrink-0" style={{ width: 64, textAlign: 'right', color: 'var(--text-mute)' }}>
              {total.toLocaleString()}
            </span>
          </div>
        );
      })}
      <div className="flex gap-3 mt-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>
        <Legend colour="var(--accent)" label="kept" />
        <Legend colour="#e0a050" label="outliers" />
        <Legend colour="#e0506b" label="wind" />
      </div>
    </div>
  );
}

function Legend({ colour, label }: { colour: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span style={{ width: 8, height: 8, background: colour, display: 'inline-block' }} />
      {label}
    </span>
  );
}
