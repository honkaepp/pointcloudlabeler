// Inventory module — a stand-level overview of a dataset's segmented
// trees, computed natively from the octree (the same per-tree metrics the
// Metrics module uses): summary stat cards, DBH + height distributions,
// a DBH–height allometry scatter, and a spatial tree map. No project.db
// round-trip — pick a dataset, press Analyse the stand, and everything
// fills in. The left rail says what the tab does, holds the one button
// and its outcome, and says which area the per-hectare figures use.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useProject } from '../context/ProjectContext';
import { listOctrees, type OctreeListEntry, type TreeMetric } from '../persistence/octreeReader';
import { onOctreeProgress } from '../persistence/octreeStore';
import MetricHistogram from '../components/MetricHistogram';
import MetricScatter from '../components/MetricScatter';
import TreeMap, { type TreeMapEntry } from '../components/TreeMap';
import { plotAreaHa, parsePlotBoundary } from '../utils/plotBoundary';
import type { PlotBoundary } from '../components/shell/OctreeShellContext';
import { loadTreeMetrics } from '../metrics/loadMetrics';
import { DEFAULT_METRIC_PARAMS } from '../metrics/params';
import { computePlotStats, topHeight, DOMINANT_HEIGHT_BASIS } from '../metrics/plotStats';
import { useEdgeSetting, edgeCorrectionLabel } from '../metrics/edgeCorrection';
import { Choice, Err, Lead, Note, Ok, RunButton, Section } from '../components/shell/panelUi';

interface Desktop {
  octreeTreeMetrics?: (dir: string, params: { crownCell: number; bhLow: number; bhHigh: number; dtmCell: number }) => Promise<TreeMetric[]>;
  // Plot boundary overlay (plot.json) — read directly through the bridge:
  // InventoryModule is a top-level module outside the editor shell, so it
  // has no OctreeShellContext to read the boundary from and goes straight
  // to the same on-disk file the Editor's panels now agree on.
  octreeReadPlot?: (dir: string) => Promise<string>;
  // Per-tree species (species.json), as Tree review writes it — read
  // only, for the tree map's species colouring.
  octreeReadSpecies?: (dir: string) => Promise<string>;
}

/** species.json → tree id → species key. A missing or corrupt file is
 *  "no species assigned", the state a new dataset starts in. */
export function parseSpeciesJson(raw: string): Map<number, string> {
  const m = new Map<number, string>();
  let obj: unknown;
  try { obj = JSON.parse(raw); } catch { return m; }
  if (!obj || typeof obj !== 'object') return m;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const id = parseInt(k, 10);
    if (Number.isFinite(id) && typeof v === 'string' && v) m.set(id, v);
  }
  return m;
}

export default function InventoryModule() {
  const { project, activeModule } = useProject();
  const shown = activeModule === 'inventory';
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  const [list, setList] = useState<OctreeListEntry[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [dir, setDir] = useState<string | null>(null);
  const [rows, setRows] = useState<TreeMetric[] | null>(null);
  const [plotBoundary, setPlotBoundary] = useState<PlotBoundary | null>(null);
  const [speciesByTree, setSpeciesByTree] = useState<Map<number, string>>(new Map());
  // How boundary trees are counted — the Plot boundary panel's setting.
  const edgeSetting = useEdgeSetting();
  const [running, setRunning] = useState(false);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [colorBy, setColorBy] = useState<'dbh' | 'species'>('dbh');

  const entry = useMemo(() => list.find(l => l.dir === dir) ?? null, [list, dir]);
  const canRun = !!desktop?.octreeTreeMetrics && !!dir;

  // The list is taken each time this module is shown, not only when the
  // project changes: the module stays mounted behind its tab while the
  // Editor imports, subsets and shifts datasets, and a list taken when a
  // new project was still empty would otherwise stay empty.
  useEffect(() => {
    if (!shown) return;
    let cancelled = false;
    (async () => {
      if (!project?.folder) { setList([]); return; }
      try {
        const ls = await listOctrees(project.folder);
        if (cancelled) return;
        setList(ls);
        setListError(null);
        setDir(prev => (prev && ls.some(l => l.dir === prev)) ? prev : (ls[0]?.dir ?? null));
      } catch (e) {
        // "No datasets" and "couldn't read the datasets" look identical
        // as an empty list, and the second is what a permissions problem
        // or a damaged project folder produces. Say which.
        if (!cancelled) { setList([]); setListError(e instanceof Error ? e.message : String(e)); }
      }
    })();
    return () => { cancelled = true; };
  }, [project?.folder, shown]);

  useEffect(() => { setRows(null); setError(null); }, [dir]);

  // Plot boundary is a dataset property (plot.json next to the octree),
  // not shell state — load it straight from the bridge whenever the
  // selected dataset changes so the per-hectare figures below use the
  // same measured area as the Editor's Report / Thinning panels instead
  // of silently defaulting to the bbox estimate.
  useEffect(() => {
    setPlotBoundary(null);
    if (!dir || !desktop?.octreeReadPlot) return;
    let cancelled = false;
    void desktop.octreeReadPlot(dir).then((raw) => {
      if (!cancelled) setPlotBoundary(parsePlotBoundary(raw));
    }).catch(() => { /* missing/unreadable → stays null, bbox fallback */ });
    return () => { cancelled = true; };
  }, [dir, desktop]);

  // The species each tree was given in Tree review, for the tree map. Read
  // again with every Analyze too, since Tree review may have changed them
  // while this tab stayed mounted behind its tab.
  const loadSpecies = useCallback(async (d: string | null): Promise<Map<number, string>> => {
    if (!d || !desktop?.octreeReadSpecies) return new Map();
    try { return parseSpeciesJson(await desktop.octreeReadSpecies(d)); } catch { return new Map(); }
  }, [desktop]);
  useEffect(() => {
    setSpeciesByTree(new Map());
    let cancelled = false;
    void loadSpecies(dir).then(m => { if (!cancelled) setSpeciesByTree(m); });
    return () => { cancelled = true; };
  }, [dir, loadSpecies]);

  const analyze = useCallback(async () => {
    if (!desktop?.octreeTreeMetrics || !dir) return;
    setRunning(true); setPct(0); setError(null);
    let unlisten: (() => void) | null = null;
    try {
      unlisten = await onOctreeProgress((stage, p) => { if (stage === 'metrics') setPct(p); });
      // force — the Analyse button is the user asking for a fresh pass.
      const res = await loadTreeMetrics(desktop, dir, DEFAULT_METRIC_PARAMS, { force: true });
      setRows(res);
      setSpeciesByTree(await loadSpecies(dir));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setRows(null);
    } finally {
      unlisten?.();
      setRunning(false); setPct(0);
    }
  }, [desktop, dir, loadSpecies]);

  // Derived inventory statistics.
  const inv = useMemo(() => {
    if (!rows || rows.length === 0) return null;
    const n = rows.length;
    // A height of 0 is a tree with no ground beneath it — unmeasured,
    // not short — and is left out like everywhere else.
    const heights = rows.map(t => t.height).filter(h => Number.isFinite(h) && h > 0);
    const dbhsCm = rows.filter(t => Number.isFinite(t.dbh)).map(t => t.dbh * 100);
    const meanHeight = heights.length ? heights.reduce((a, b) => a + b, 0) / heights.length : NaN;
    const meanDbh = dbhsCm.length ? dbhsCm.reduce((a, b) => a + b, 0) / dbhsCm.length : NaN;
    const totalBasal = rows.reduce((a, t) => a + (Number.isFinite(t.basalArea) ? t.basalArea : 0), 0);
    // Stand area: the defined plot boundary (a real measurement — same
    // value the Editor's Report / Thinning panels use) when one exists;
    // otherwise the dataset's horizontal bbox, which overestimates
    // irregular plots. areaBasis records which one won so the UI can
    // label every per-hectare figure below instead of presenting both
    // the same way.
    const boundaryHa = plotBoundary ? plotAreaHa(plotBoundary) : null;
    const areaM2 = entry ? Math.max(1e-6, (entry.bboxMax[0] - entry.bboxMin[0]) * (entry.bboxMax[1] - entry.bboxMin[1])) : NaN;
    const bboxHa = areaM2 / 10000;
    const ha = boundaryHa ?? bboxHa;
    // With a boundary, stems and basal area per hectare are the Plot
    // boundary panel's: the trees inside it, each at its edge-corrected
    // weight. Every tree in the dataset used to be divided by the
    // boundary's area, so a cloud reaching past the plot inflated both.
    const plot = plotBoundary
      ? computePlotStats(rows, plotBoundary, edgeSetting.method, edgeSetting.halfcountBuffer, null)
      : null;
    // Dominant height: the 100 thickest trees per hectare, over the
    // same area (plotStats topHeight — the one definition).
    const dominant = topHeight(rows, ha, plotBoundary);
    return {
      n,
      meanHeight, meanDbh,
      domHeight: dominant.value, domCount: dominant.count,
      totalBasal,
      stemsPerHa: plot ? plot.stemsPerHa : Number.isFinite(ha) ? n / ha : NaN,
      basalPerHa: plot ? plot.basalAreaPerHa : Number.isFinite(ha) ? totalBasal / ha : NaN,
      ha,
      areaBasis: (boundaryHa != null ? 'boundary' : 'bbox') as 'boundary' | 'bbox',
      nOutside: plot ? plot.nOut : 0,
      heights, dbhsCm,
      withDbh: dbhsCm.length,
    };
  }, [rows, entry, plotBoundary, edgeSetting]);

  // Paired DBH (cm) × height (m) for the allometry scatter.
  const pairs = useMemo(() => {
    if (!rows) return { xs: [], ys: [] };
    const xs: number[] = [], ys: number[] = [];
    for (const t of rows) if (Number.isFinite(t.dbh) && Number.isFinite(t.height)) { xs.push(t.dbh * 100); ys.push(t.height); }
    return { xs, ys };
  }, [rows]);

  const treeMapEntries = useMemo<TreeMapEntry[]>(() => {
    if (!rows) return [];
    return rows.map(t => ({
      treeId: t.treeId,
      baseX: t.x, baseY: t.y,
      dbh: Number.isFinite(t.dbh) ? t.dbh * 100 : null,
      species: speciesByTree.get(t.treeId) ?? null,
      height: Number.isFinite(t.height) ? t.height : null,
    }));
  }, [rows, speciesByTree]);

  // The area the per-hectare figures are over, known before a run: the
  // plot boundary when one is drawn, otherwise the dataset's bounding
  // box — the same choice `inv` makes below.
  const standArea = (() => {
    if (plotBoundary) return { ha: plotAreaHa(plotBoundary), basis: 'boundary' as const };
    if (!entry) return null;
    const m2 = Math.max(1e-6, (entry.bboxMax[0] - entry.bboxMin[0]) * (entry.bboxMax[1] - entry.bboxMin[1]));
    return { ha: m2 / 10000, basis: 'bbox' as const };
  })();

  if (!project) {
    return (
      <Page>
        <div className="flex-1 flex items-center justify-center text-[12.5px]" style={{ color: 'var(--text-mute)' }}>
          Open a project to see its inventory.
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="flex flex-1 min-h-0">
        {/* Left rail — what the tab does, the dataset, the one button. */}
        <aside className="shrink-0 flex flex-col gap-3 p-4 overflow-y-auto scroll-thin hairline-r" style={{ width: 300, background: 'var(--wash-1)' }}>
          <div className="flex items-center gap-2">
            <div className="rounded-md flex items-center justify-center shrink-0" style={{ width: 28, height: 28, background: 'color-mix(in oklch, var(--accent) 18%, transparent)', border: '1px solid color-mix(in oklch, var(--accent) 45%, transparent)' }}>
              <InvIcon />
            </div>
            <div className="text-[15px] font-semibold" style={{ color: 'var(--text)' }}>Inventory</div>
          </div>
          <Lead>
            One plot's trees summed up the way a forester reports them — how many, how dense, how tall, how thick —
            with the distributions and a map behind the figures. Pick a dataset and press <b>Analyse the stand</b>.
          </Lead>

          <label className="flex flex-col gap-1">
            <span className="text-[12px]" style={{ color: 'var(--text-dim)' }}>Dataset</span>
            {list.length === 0 ? (
              listError
                ? <Err>Could not read this project's datasets: {listError}</Err>
                : <Note>No datasets in this project yet. Open data in the Editor first.</Note>
            ) : (
              <Choice value={dir ?? ''} onChange={(v) => setDir(v || null)}
                options={list.map(l => [l.dir, `${l.name} · ${formatPts(l.pointCount)} points`] as [string, string])} />
            )}
          </label>
          {entry && <Note>{entry.scannerType} · {entry.tileCount} octree files</Note>}

          <Note>Needs the ground classified and the trees segmented in the Editor, with the edits saved. Every tree is measured afresh, which takes a minute or more on a large plot.</Note>
          <RunButton busy={running} disabled={!canRun || running} onClick={() => void analyze()}
            label="Analyse the stand" busyLabel="Measuring the trees…" pct={pct} cancelStages={['metrics']}
            title="Measure every tree of this dataset and sum them into the stand figures" />
          {!desktop?.octreeTreeMetrics && <Note>Needs the desktop build.</Note>}
          {inv && !running && (
            <Ok>{inv.n.toLocaleString()} trees · {inv.withDbh.toLocaleString()} with a diameter. Press again after editing the trees.</Ok>
          )}
          {error && <Err>{error}</Err>}

          {standArea && Number.isFinite(standArea.ha) && (
            <Section title="Stand area" sub={`${standArea.ha.toFixed(2)} ha`}>
              <Note>
                {standArea.basis === 'boundary'
                  ? `From the plot boundary drawn in the Editor's Plot boundary panel. Per-hectare figures count the trees inside it, with the ${edgeCorrectionLabel(edgeSetting)} edge correction${inv && inv.nOutside > 0 ? ` — ${inv.nOutside} outside it are not counted` : ''}.`
                  : "No plot boundary, so the dataset's bounding box is taken as the area and every tree is counted — a rough estimate that overstates a round or irregular plot. Draw the boundary in the Editor's Plot boundary panel for a measured figure."}
              </Note>
            </Section>
          )}
        </aside>

        {/* Right — the figures, laid out to be read. */}
        <main className="flex-1 min-w-0 overflow-auto scroll-thin p-4">
          {!inv ? (
            <div className="h-full flex items-center justify-center text-[12.5px] px-6 text-center" style={{ color: 'var(--text-mute)', lineHeight: 1.6 }}>
              {running ? 'Measuring the trees…' : 'Pick a dataset and press Analyse the stand: the stand figures, the diameter and height distributions, the height–diameter relation and a tree map appear here.'}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {/* Summary cards */}
              <div className="grid grid-cols-3 xl:grid-cols-6 gap-2.5">
                <Stat label="Trees" value={inv.n.toLocaleString()} />
                <Stat label="Stems/ha" value={fmt(inv.stemsPerHa, 0)} sub={inv.areaBasis === 'boundary' ? 'plot boundary' : 'bbox estimate'} />
                <Stat label="Mean height" value={fmt(inv.meanHeight, 1)} unit="m" />
                <Stat label="Dominant height" value={fmt(inv.domHeight, 1)} unit="m" sub={`${DOMINANT_HEIGHT_BASIS} · ${inv.domCount} trees`} />
                <Stat label="Mean DBH" value={fmt(inv.meanDbh, 1)} unit="cm" sub={`${inv.withDbh}/${inv.n} fit`} />
                <Stat label="Basal/ha" value={fmt(inv.basalPerHa, 1)} unit="m²" sub={`Σ ${fmt(inv.totalBasal, 1)} m² · ${inv.areaBasis === 'boundary' ? 'boundary' : 'bbox'}`} />
              </div>

              {/* Distributions + allometry */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                <Card>
                  {inv.dbhsCm.length > 0
                    ? <MetricHistogram values={inv.dbhsCm} unit="cm" title="DBH distribution" xLabel="DBH" color="#7ee0a8" />
                    : <ChartEmpty title="DBH distribution" note="No tree has a diameter. Check the ground classification, or try Refine the diameters in the Metrics tab." />}
                </Card>
                <Card>
                  {inv.heights.length > 0
                    ? <MetricHistogram values={inv.heights} unit="m" title="Height distribution" xLabel="Height" color="#5a9cf0" />
                    : <ChartEmpty title="Height distribution" note="No tree has a height." />}
                </Card>
                <Card>
                  {pairs.xs.length >= 2
                    ? <MetricScatter xs={pairs.xs} ys={pairs.ys} xUnit="cm" yUnit="m" title="DBH × height" xLabel="DBH" yLabel="Height" />
                    : <ChartEmpty title="DBH × height" note="Needs two or more trees with both a diameter and a height." />}
                </Card>
              </div>

              {/* Tree map */}
              <Card>
                <TreeMap trees={treeMapEntries} plots={[]} title="Tree map" colorBy={colorBy} onColorByChange={setColorBy} width={900} height={420} />
              </Card>
            </div>
          )}
        </main>
      </div>
    </Page>
  );
}

// ---------------- building blocks ----------------

function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute left-0 right-0 bottom-0 flex flex-col" style={{ top: 52, background: 'var(--viewport-bg)' }}>
      {children}
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="panel rounded-xl p-3 overflow-hidden min-w-0">{children}</div>;
}

function ChartEmpty({ title, note }: { title: string; note: string }) {
  return (
    <div className="flex flex-col" style={{ minHeight: 180 }}>
      <div className="text-[12.5px] font-semibold mb-1" style={{ color: 'var(--text)' }}>{title}</div>
      <div className="flex-1 flex items-center justify-center text-[11.5px] text-center px-4" style={{ color: 'var(--text-mute)', lineHeight: 1.5 }}>{note}</div>
    </div>
  );
}

function Stat({ label, value, unit, sub }: { label: string; value: string; unit?: string; sub?: string }) {
  return (
    <div className="panel rounded-lg px-3 py-2.5 min-w-0">
      <div className="text-[11.5px] truncate" style={{ color: 'var(--text-mute)' }}>{label}</div>
      <div className="flex items-baseline gap-1 mt-0.5">
        <span className="text-[18px] font-semibold tnum" style={{ color: 'var(--text)' }}>{value}</span>
        {unit && <span className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>{unit}</span>}
      </div>
      {sub && <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--text-mute)' }} title={sub}>{sub}</div>}
    </div>
  );
}

function fmt(n: number, dp: number): string {
  if (!Number.isFinite(n)) return '—';
  return n.toFixed(dp);
}
function formatPts(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(n);
}

function InvIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5h18M3 12h18M3 19h18" />
      <circle cx="7" cy="5" r="0.5" fill="currentColor" /><circle cx="7" cy="12" r="0.5" fill="currentColor" /><circle cx="7" cy="19" r="0.5" fill="currentColor" />
    </svg>
  );
}
