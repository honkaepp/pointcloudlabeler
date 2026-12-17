// Field-data fusion + validation.
//
// The forester ground-truthed the plot with calipers / hypsometers and
// wrote down (tree, DBH, height, GPS X, GPS Y, species). This panel
// closes the loop:
//
//   1. Load the field CSV — sniffed delimiter, auto-detected header,
//      column-role dropdowns (X / Y / DBH / height / species / id).
//
//   2. Match field trees to detected trees: the optimal one-to-one
//      assignment (metrics/assignment.ts, Hungarian) over the pairs
//      within a tunable search radius — as many pairs as the radius
//      allows, then the smallest total squared distance. The result is
//      at most one PointCloudLabeler tree per field tree and the other
//      way round.
//
//   3. Validation: per-metric (DBH, height) bias + RMSE + R^2 + n
//      matched, the linear fit (slope + intercept), and a scatter
//      plot of caliper-DBH vs PointCloudLabeler-DBH with the 1:1 line + fit line
//      drawn over it — DBH in cm, height in m, the units every other
//      figure in the panel is in.
//
// No backend changes — everything runs on the cached per-tree
// metrics. The CSV is parsed in-browser via FileReader. v1 keeps the
// data in panel state; persistence + species-stratified stats come
// next.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import type { TreeMetric } from '../../persistence/octreeReader';
import { loadTreeMetrics } from '../../metrics/loadMetrics';
import { csvField, csvNum } from '../../io/csv';
import { DEFAULT_METRIC_PARAMS } from '../../metrics/params';
import { useCachedTreeMetrics } from '../../metrics/useCachedTreeMetrics';
import { saveCsvFile } from '../../io/saveDownload';
import { Btn, Disclosure, Err, Lead, Note, RunButton, Section, Segmented, Warn } from './panelUi';
import { ColourKey, ListBox, Slider, Stat, measureError, useStageProgress } from './analyseParts';
import {
  parseCsv, autoMap, rowsToFieldTrees, matchTrees, statsFor,
  type ParsedCsv, type Mapping, type FieldTree, type Match, type MetricStats,
} from '../../metrics/fieldValidation';

interface Desktop {
  octreeTreeMetrics?: (dir: string, params: { crownCell: number; bhLow: number; bhHigh: number; dtmCell: number }) => Promise<TreeMetric[]>;
}

// --- Panel --------------------------------------------------------------


export default function ValidationPanel() {
  const { octree, api, setValidationSummary } = useOctreeShell();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  const [parsed, setParsed] = useState<ParsedCsv | null>(null);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [metrics, setMetrics] = useState<TreeMetric[] | null>(null);
  // Seeded from the shared metrics cache: another panel may already have
  // measured this cloud, and this panel should then show the numbers
  // rather than a Compute button over data that exists. Reads only — it
  // never starts a pass — and is fingerprint-checked, so what it shows
  // describes the cloud as it is now. See metrics/useCachedTreeMetrics.
  const [metricsAt, setMetricsAt] = useState<number | null>(null);
  const cachedMetrics = useCachedTreeMetrics(desktop, octree?.dir, DEFAULT_METRIC_PARAMS, metricsAt);
  useEffect(() => {
    if (cachedMetrics) { setMetrics(cachedMetrics.rows); setMetricsAt(cachedMetrics.at); }
  }, [cachedMetrics]);
  const [computing, setComputing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [searchRadius, setSearchRadius] = useState(2.0);
  const [view, setView] = useState<'dbh' | 'height'>('dbh');

  // --- CSV file picker ---
  const onPickFile = useCallback(async (file: File) => {
    setError(null);
    try {
      const text = await file.text();
      const p = parseCsv(text);
      if (!p) { setError('Empty file.'); return; }
      setParsed(p);
      setMapping(autoMap(p.headers));
      setFileName(file.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // --- Metrics: only compute when the user clicks (heavy job) ---
  //
  // `force` separates the two callers. The BUTTON is the user asking for
  // a fresh pass and must get one; the mount effect below is not, and
  // forcing there would throw away a measurement of the whole cloud
  // every time the panel opened — which is the waste the shared cache
  // exists to end.
  const computeMetrics = useCallback(async (force = false) => {
    if (!desktop?.octreeTreeMetrics || !octree?.dir) return;
    setComputing(true); setError(null);
    try {
      await api?.save();
      const res = await loadTreeMetrics(desktop, octree.dir, DEFAULT_METRIC_PARAMS, { force });
      setMetrics(res);
      setMetricsAt(Date.now());
    } catch (e) {
      setError(measureError(e));
    } finally {
      setComputing(false);
    }
  }, [desktop, octree?.dir, api]);
  const metricsPct = useStageProgress(computing, 'metrics');

  // Auto-load on open. Not forced: with the plot already measured by
  // any other panel this returns from the shared cache without touching
  // the cloud, and only an unmeasured (or edited) plot pays for a pass.
  useEffect(() => { void computeMetrics(); }, [octree?.dir]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Derived data ---
  const fieldTrees = useMemo(() => {
    if (!parsed || !mapping) return [];
    if (mapping.xCol < 0 || mapping.yCol < 0) return [];
    return rowsToFieldTrees(parsed.rows, mapping, parsed.decimalComma);
  }, [parsed, mapping]);

  const matchResult = useMemo(() => {
    if (!metrics || fieldTrees.length === 0) return null;
    return matchTrees(fieldTrees, metrics, searchRadius);
  }, [metrics, fieldTrees, searchRadius]);

  const dbhStats = useMemo(() => {
    if (!matchResult) return null;
    return statsFor(matchResult.matches.map(m => ({ c: m.field.caliperDbh, t: m.pointcloudlabeler.dbh })));
  }, [matchResult]);

  // Hand the DBH validation stats to the Report panel whenever they change.
  // Always DBH (not whichever metric the toggle below is showing) — the
  // report's field-validation block is DBH-specific, matching what foresters
  // actually caliper in the field. Units convert m → cm here so the report
  // never has to know the panel's internal units.
  useEffect(() => {
    if (!dbhStats) return;
    setValidationSummary({
      nMatched: dbhStats.n,
      biasCm: dbhStats.bias * 100,
      rmseCm: dbhStats.rmse * 100,
      r2: dbhStats.r2,
    });
  }, [dbhStats, setValidationSummary]);

  const heightStats = useMemo(() => {
    if (!matchResult) return null;
    return statsFor(matchResult.matches.map(m => ({ c: m.field.hypHeight, t: m.pointcloudlabeler.height })));
  }, [matchResult]);

  const activeStats = view === 'dbh' ? dbhStats : heightStats;
  const axis = scatterAxis(view);
  const axisLabel = axis.label;

  // --- Scatter rendering ---
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = c.clientWidth, cssH = c.clientHeight;
    if (c.width !== cssW * dpr || c.height !== cssH * dpr) {
      c.width = cssW * dpr; c.height = cssH * dpr;
    }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    if (!activeStats || !matchResult) return;

    // Diameters are stored in metres and drawn in centimetres, like
    // every other DBH figure in this panel; `k` converts. The slope is
    // unit-free, the intercept scales with the axes.
    const k = axis.scale;
    const pairs = matchResult.matches
      .map(m => view === 'dbh'
        ? { c: m.field.caliperDbh * k, t: m.pointcloudlabeler.dbh * k }
        : { c: m.field.hypHeight * k, t: m.pointcloudlabeler.height * k })
      .filter(p => Number.isFinite(p.c) && p.c > 0 && Number.isFinite(p.t) && p.t > 0);
    if (pairs.length === 0) return;

    // Axis range — extend both to include 0 and a 5 % pad, and force
    // a square frame so the 1:1 line is at 45°.
    const allMin = Math.min(activeStats.xMin * k, activeStats.yMin * k, 0);
    const allMax = Math.max(activeStats.xMax * k, activeStats.yMax * k) * 1.05;
    const range = allMax - allMin || 1;

    const padL = 44, padB = 32, padT = 12, padR = 12;
    const plotW = cssW - padL - padR;
    const plotH = cssH - padT - padB;
    const toPx = (x: number, y: number) => [
      padL + ((x - allMin) / range) * plotW,
      cssH - padB - ((y - allMin) / range) * plotH,
    ] as const;

    // Frame.
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.strokeRect(padL - 0.5, padT - 0.5, plotW + 1, plotH + 1);

    // Gridlines + tick labels — choose 4–5 ticks across the range.
    ctx.font = '10.5px ui-monospace,monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    const ticks = niceTicks(allMin, allMin + range, 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (const t of ticks) {
      const [px, ] = toPx(t, allMin);
      const [, py] = toPx(allMin, t);
      ctx.beginPath();
      ctx.moveTo(px, padT); ctx.lineTo(px, cssH - padB);
      ctx.moveTo(padL, py); ctx.lineTo(cssW - padR, py);
      ctx.stroke();
      ctx.fillText(t.toFixed(axis.decimals), px - 8, cssH - padB + 12);
      ctx.fillText(t.toFixed(axis.decimals), 16, py + 4);
    }

    // 1:1 line.
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    {
      const [x0, y0] = toPx(allMin, allMin);
      const [x1, y1] = toPx(allMax, allMax);
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Linear-fit line.
    ctx.strokeStyle = '#67d391';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    {
      const yA = activeStats.slope * allMin + activeStats.intercept * k;
      const yB = activeStats.slope * allMax + activeStats.intercept * k;
      const [x0, y0] = toPx(allMin, yA);
      const [x1, y1] = toPx(allMax, yB);
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    }
    ctx.stroke();

    // Points.
    ctx.fillStyle = 'rgba(120,180,240,0.85)';
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 0.6;
    for (const p of pairs) {
      const [px, py] = toPx(p.c, p.t);
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Axis labels.
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`field ${axisLabel}`, padL + plotW / 2, cssH - 4);
    ctx.save();
    ctx.translate(11, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`program ${axisLabel}`, 0, 0);
    ctx.restore();
    ctx.textAlign = 'start';
  }, [activeStats, matchResult, view, axis]);

  // --- CSV export ---
  // One flat table: matched pairs first, then unmatched field rows
  // (a `status` column tells them apart; unmatched rows leave every
  // PointCloudLabeler-side column blank since there's no partner). Exports the
  // FULL unmatchedField list, not the 50-row slice rendered below —
  // same reasoning as the Thinning panel's export not being capped
  // to its on-screen "top 200". Caliper DBH and PointCloudLabeler DBH are both
  // stored in metres internally; both are ×100'd here so the two
  // _cm columns can never end up in different units.
  const exportCsv = useCallback(() => {
    if (!matchResult || (matchResult.matches.length === 0 && matchResult.unmatchedField.length === 0)) return;
    const lines = ['field_id,field_x,field_y,caliper_dbh_cm,pointcloudlabeler_dbh_cm,dbh_diff_cm,hyp_height_m,pointcloudlabeler_height_m,height_diff_m,match_distance_m,status'];
    for (const m of matchResult.matches) {
      const caliperCm = m.field.caliperDbh * 100; // NaN when no DBH column was mapped
      const pointcloudlabelerCm = m.pointcloudlabeler.dbh * 100;          // NaN when the PointCloudLabeler DBH fit failed
      const dbhDiff = pointcloudlabelerCm - caliperCm;         // NaN propagates when either side is
      const hypH = m.field.hypHeight;
      const pointcloudlabelerH = m.pointcloudlabeler.height;
      const heightDiff = pointcloudlabelerH - hypH;
      lines.push([
        csvField(m.field.fieldId),
        csvNum(m.field.x, 3),
        csvNum(m.field.y, 3),
        csvNum(caliperCm, 2),
        csvNum(pointcloudlabelerCm, 2),
        csvNum(dbhDiff, 2),
        csvNum(hypH, 2),
        csvNum(pointcloudlabelerH, 2),
        csvNum(heightDiff, 2),
        csvNum(m.distance, 3),
        'matched',
      ].join(','));
    }
    for (const f of matchResult.unmatchedField) {
      const caliperCm = f.caliperDbh * 100;
      lines.push([
        csvField(f.fieldId),
        csvNum(f.x, 3),
        csvNum(f.y, 3),
        csvNum(caliperCm, 2),
        '', '',
        csvNum(f.hypHeight, 2),
        '', '', '',
        'unmatched',
      ].join(','));
    }
    void saveCsvFile(lines, 'field-validation.csv');
  }, [matchResult]);

  // --- Render -----------------------------------------------------------
  const [colsOpen, setColsOpen] = useState(false);
  const needCols = !!mapping && (mapping.xCol < 0 || mapping.yCol < 0);
  const colName = (i: number) => (parsed && i >= 0 ? parsed.headers[i] : '—');
  const colSummary = mapping
    ? `X ${colName(mapping.xCol)} · Y ${colName(mapping.yCol)} · DBH ${colName(mapping.dbhCol)} · height ${colName(mapping.heightCol)}`
    : '';
  const unit = view === 'dbh' ? 'cm' : 'm';
  const k = view === 'dbh' ? 100 : 1;
  const setCol = (key: keyof Mapping) => (v: number) => { if (mapping) setMapping({ ...mapping, [key]: v }); };

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Compares the program's DBH and height with the trees you measured in the field, tree by tree: how far off they
        are on average (bias), how widely they scatter (RMSE) and how well they agree (R²).
      </Lead>

      {(computing || !metrics) && (
        <div className="flex flex-col gap-1.5">
          {!metrics && !computing && <Note>The segmented trees have not been measured yet. It takes one pass over the cloud; your edits are saved first.</Note>}
          <RunButton busy={computing} disabled={!desktop?.octreeTreeMetrics || !octree?.dir} onClick={() => void computeMetrics(true)}
            label="Measure the trees" busyLabel="Measuring the trees…" pct={metricsPct} cancelStages={['metrics']} secondary
            title="Measure the segmented trees, so there are trees to pair the field trees with" />
        </div>
      )}
      {error && <Err>{error}</Err>}

      <Section title="1 · Field trees">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt,.tsv"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onPickFile(f);
            e.target.value = '';
          }}
        />
        {!parsed && (
          <Note>
            A table (.csv, .txt or .tsv), one tree per row, with X and Y in the same coordinate system as the cloud;
            DBH in cm and height in m if measured. The separator, a header row and a decimal comma are found by themselves.
          </Note>
        )}
        <Btn primary={!parsed} onClick={() => fileInputRef.current?.click()}>
          {fileName ? 'Load another table…' : 'Load the field table…'}
        </Btn>
        {parsed && mapping && (
          <>
            <div className="text-[12px]" style={{ color: 'var(--text)' }}>
              <span className="mono" title={fileName ?? undefined}>{fileName}</span>
              <span style={{ color: 'var(--text-mute)' }}>
                {' '}· {parsed.rows.length} row{parsed.rows.length === 1 ? '' : 's'} · separated by {SEPARATOR_NAME[parsed.delimiter] ?? `“${parsed.delimiter}”`}
                {parsed.hasHeader ? ' · with a header' : ' · no header'}{parsed.decimalComma ? ' · decimal comma' : ''}
              </span>
            </div>
            {needCols && <Err>Choose the X and Y columns below: the trees cannot be placed without them.</Err>}
            <Disclosure title="Columns" open={colsOpen || needCols} setOpen={setColsOpen} summary={colSummary}>
              <div className="flex flex-col gap-1.5">
                <ColMap label="X (easting)" v={mapping.xCol} headers={parsed.headers} onChange={setCol('xCol')} />
                <ColMap label="Y (northing)" v={mapping.yCol} headers={parsed.headers} onChange={setCol('yCol')} />
                <ColMap label="DBH (cm)" v={mapping.dbhCol} headers={parsed.headers} optional onChange={setCol('dbhCol')} />
                <ColMap label="Height (m)" v={mapping.heightCol} headers={parsed.headers} optional onChange={setCol('heightCol')} />
                <ColMap label="Species" v={mapping.speciesCol} headers={parsed.headers} optional onChange={setCol('speciesCol')} />
                <ColMap label="Field id" v={mapping.idCol} headers={parsed.headers} optional onChange={setCol('idCol')} />
              </div>
            </Disclosure>
          </>
        )}
      </Section>

      {parsed && (
        <Section title="2 · Pairing">
          <Slider label="Search radius" value={searchRadius} min={0.5} max={6.0} step={0.25}
            onChange={setSearchRadius} show={`${searchRadius.toFixed(2)} m`}
            hint="How far apart a field tree and a segmented tree may stand and still be paired. Keep it under the distance between neighbours." />
          {matchResult && (
            <div className="text-[12px]" style={{ color: 'var(--text)' }}>
              <span className="mono">{matchResult.matches.length}</span> paired
              <span style={{ color: matchResult.unmatchedField.length > 0 ? 'var(--text)' : 'var(--text-dim)' }}>
                {' '}· <span className="mono">{matchResult.unmatchedField.length}</span> field tree{matchResult.unmatchedField.length === 1 ? '' : 's'} with no partner
              </span>
              <span style={{ color: 'var(--text-mute)' }}>
                {' '}· <span className="mono">{matchResult.unmatchedPointCloudLabeler.length}</span> segmented tree{matchResult.unmatchedPointCloudLabeler.length === 1 ? '' : 's'} not claimed
              </span>
            </div>
          )}
        </Section>
      )}

      {matchResult && (
        <Section title="3 · Agreement" sub="program − field">
          <Segmented value={view} onChange={setView} label="Measurement" options={[
            { v: 'dbh' as const, label: `DBH${dbhStats ? ` · ${dbhStats.n} pairs` : ''}` },
            { v: 'height' as const, label: heightStats && heightStats.n > 0 ? `Height · ${heightStats.n} pairs` : 'Height · no data', title: heightStats ? undefined : 'The field table has no heights' },
          ]} />
          {activeStats && (
            <div className="flex flex-col">
              <Stat label="Bias" value={`${(activeStats.bias * k).toFixed(2)} ${unit}`} hint="positive: the program measures more" width={88} />
              <Stat label="RMSE" value={`${(activeStats.rmse * k).toFixed(2)} ${unit}`} width={88} />
              <Stat label="R²" value={Number.isFinite(activeStats.r2) ? activeStats.r2.toFixed(3) : '—'} width={88} />
              <Stat label="Linear fit" width={88}
                value={Number.isFinite(activeStats.slope)
                  ? `${activeStats.slope.toFixed(3)} × field ${activeStats.intercept >= 0 ? '+' : '−'} ${Math.abs(activeStats.intercept * k).toFixed(2)} ${unit}`
                  : '—'}
                hint={Number.isFinite(activeStats.slope) ? 'the program as a line of the field' : 'every field reading is the same value'} />
              <Stat label="Pairs" value={`${activeStats.n}`} hint="the trees these figures rest on" width={88} />
            </div>
          )}
          {/* A finite number is not a measurement. The metrics pass reports
              a height of 0 for a tree with no ground surface beneath it, and
              field sheets write 0 for "not measured" — both used to enter the
              statistics as a real reading and drag bias and RMSE with them. */}
          {activeStats && activeStats.nUnusable > 0 && (
            <Warn>
              {activeStats.nUnusable} more paired tree{activeStats.nUnusable === 1 ? '' : 's'} had no usable {view === 'dbh' ? 'diameter' : 'height'} on one side or the other, so {activeStats.nUnusable === 1 ? 'it is' : 'they are'} in none of these figures.
            </Warn>
          )}
          {activeStats && (
            <div className="flex flex-col gap-1.5">
              <div className="rounded-md" style={{ border: '1px solid var(--line)', background: 'rgba(0,0,0,0.18)', height: 260 }}>
                <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
              </div>
              <ColourKey items={[['rgba(120,180,240,0.85)', 'a pair'], ['rgba(255,255,255,0.45)', 'dashed: 1:1'], ['#67d391', 'the fitted line']]} />
            </div>
          )}
          <Btn onClick={exportCsv} disabled={matchResult.matches.length === 0 && matchResult.unmatchedField.length === 0}
            title="Every pair, then every field tree with no partner">Export CSV</Btn>
        </Section>
      )}

      {/* Unmatched field rows — these are the ones worth a manual review. */}
      {matchResult && matchResult.unmatchedField.length > 0 && (
        <ListBox title={`Field trees with no partner (${matchResult.unmatchedField.length})`}
          aside={<span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>no tree within the radius</span>} maxHeight={140}>
          {matchResult.unmatchedField.slice(0, 50).map((f) => (
            <div key={f.rowIdx} className="flex items-baseline gap-2 px-2.5 py-1 text-[12px]" style={{ borderBottom: '1px solid var(--line)' }}>
              <span className="mono" style={{ color: 'var(--text)', width: 56 }}>{f.fieldId}</span>
              <span className="mono flex-1" style={{ color: 'var(--text-dim)' }}>
                {f.x.toFixed(1)}, {f.y.toFixed(1)}
              </span>
              <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>
                {Number.isFinite(f.caliperDbh) ? `DBH ${(f.caliperDbh * 100).toFixed(1)} cm` : ''}
                {f.species ? ` · ${f.species}` : ''}
              </span>
            </div>
          ))}
          {matchResult.unmatchedField.length > 50 && (
            <div className="px-2.5 py-1 text-[11px]" style={{ color: 'var(--text-mute)' }}>
              and {matchResult.unmatchedField.length - 50} more. Many with no partner usually means another coordinate system or a shift: compare a few positions in the view before widening the radius.
            </div>
          )}
        </ListBox>
      )}
    </div>
  );
}

function ColMap({ label, v, headers, onChange, optional }: {
  label: string; v: number; headers: string[]; onChange: (v: number) => void; optional?: boolean;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="text-[12px] shrink-0" style={{ width: 96, color: 'var(--text)' }}>{label}</span>
      <select
        className="text-[12px] rounded-md px-2 py-1 flex-1 min-w-0"
        style={{ background: 'var(--wash-2)', border: '1px solid var(--line)', color: 'var(--text)' }}
        value={v}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
      >
        {optional ? <option value={-1}>— not in the table</option> : v < 0 && <option value={-1}>— choose a column</option>}
        {headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
      </select>
    </label>
  );
}

/** The field table's separator, in words. */
const SEPARATOR_NAME: Record<string, string> = { '\t': 'tabs', ' ': 'spaces', ';': 'semicolons', ',': 'commas' };

/** Choose ~`approx` "nice" tick values across [lo, hi] for axis labels. */
function niceTicks(lo: number, hi: number, approx: number): number[] {
  const range = hi - lo;
  if (range <= 0) return [lo];
  const rough = range / approx;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / pow;
  let step: number;
  if (norm < 1.5) step = pow;
  else if (norm < 3) step = 2 * pow;
  else if (norm < 7) step = 5 * pow;
  else step = 10 * pow;
  const start = Math.ceil(lo / step) * step;
  const out: number[] = [];
  for (let t = start; t <= hi; t += step) out.push(t);
  return out;
}

/** The scatter's units. Diameters are stored in metres but every other
 *  DBH figure in this panel (bias, RMSE, the fit's intercept, the CSV,
 *  the unmatched list) is in centimetres — the unit a caliper reads — so
 *  the scatter is too. A plot of 0.18 against 0.21 next to a bias of
 *  "+3.0 cm" made the reader convert in their head. Constant objects, so
 *  the drawing effect does not re-run on every render. */
const SCATTER_AXES = {
  dbh: { label: 'DBH (cm)', scale: 100, decimals: 0 },
  height: { label: 'height (m)', scale: 1, decimals: 1 },
} as const;

export function scatterAxis(view: 'dbh' | 'height'): { label: string; scale: number; decimals: number } {
  return SCATTER_AXES[view];
}
