// Forestry density metrics — lidR / FORTLS equivalent.
//
// Triggers `octree_density_metrics` on the active cloud (which streams
// the cloud + DTM, builds 12 grid rasters and a plot-wide summary),
// surfaces the result as a dashboard card and pushes the rasters into
// the scene's RasterLayer list so the user can colour the ground by
// any of them. Also computes Lorey's mean height + dominant height
// from the per-tree metrics, so the user gets the full classical
// forestry inventory headline. The plot summary is handed to the
// Report panel through the shell (densityResult).

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import type { DensityMetricsResult, RasterLayer, RasterGrid, TreeMetric } from '../../persistence/octreeReader';
import { parseAsciiGrid } from '../../io/asciiGrid';
import { useProject } from '../../context/ProjectContext';
import { loadTreeMetrics } from '../../metrics/loadMetrics';
import { treeStats, estimatedPlotAreaHa, topHeightNote } from '../../metrics/plotStats';
import { plotAreaHa } from '../../utils/plotBoundary';
import type { PlotBoundary } from './OctreeShellContext';
import { saveCsvFile } from '../../io/saveDownload';
import { Btn, Err, Lead, LinkBtn, NextStep, Note, Num, Ok, RunButton, Section, Warn } from './panelUi';
import { Stat, useStageProgress } from './analyseParts';

interface Desktop {
  octreeDensityMetrics?: (
    octreeDir: string, cellSize: number,
    opts: { minHeight?: number; canopyThreshold?: number; epsg?: number },
  ) => Promise<DensityMetricsResult>;
  octreeTreeMetrics?: (
    dir: string,
    params: { crownCell: number; bhLow: number; bhHigh: number; dtmCell: number },
  ) => Promise<TreeMetric[]>;
  readFile?: (path: string) => Promise<Uint8Array>;
  onOctreeProgress?: (cb: (e: { stage: string; pct: number }) => void) => Promise<() => void> | (() => void);
}

interface PerTreeStats {
  loreyMeanHeight: number; // basal-area weighted mean height
  dominantHeight: number;  // mean height of the 100 thickest per ha
  topNCount: number;       // how many trees went into it
  topNTarget: number;      // how many the plot area asks for
  basalArea: number;       // Σ basal area (m²)
  treeCount: number;
  /** Where the area behind the dominant height's tree count came from. */
  areaBasis: 'boundary' | 'bbox';
}

/** Compute Lorey's mean height + dominant height from per-tree
 *  metrics. Dominant height is the 100 thickest trees per hectare
 *  (metrics/plotStats topHeight), the one definition the Inventory tab
 *  and the report use; its tree count comes from the plot boundary's
 *  area when one is set, else from the rectangle around the stems — the
 *  same fallback the report's per-hectare figures use. Returns null when
 *  the metric inputs aren't usable (no DBH / no height). */
function summarisePerTree(trees: TreeMetric[], boundary: PlotBoundary | null): PerTreeStats | null {
  if (trees.length === 0) return null;
  // Shared with the report and the Plot Boundary panel — this used to be
  // a third independent copy, and it filtered to trees having BOTH a
  // diameter and a height before summing basal area. Basal area comes
  // from the diameter alone, so a tree with no ground beneath it
  // (height 0 = unmeasured, not short) disappeared from a plot total
  // labelled "Σ from DBH".
  const areaHa = boundary ? plotAreaHa(boundary) : (estimatedPlotAreaHa(trees) ?? NaN);
  const ts = treeStats(trees, areaHa, boundary);
  if (ts.nWithDbh === 0 && ts.nWithHeight === 0) return null;
  return {
    loreyMeanHeight: ts.loreyMeanHeight,
    dominantHeight: ts.dominantHeight,
    topNCount: ts.topNCount,
    topNTarget: ts.topNTarget,
    basalArea: ts.basalAreaTotal,
    treeCount: ts.treeCount,
    areaBasis: boundary ? 'boundary' : 'bbox',
  };
}

export default function DensityMetricsPanel() {
  const { octree, setRasterLayers, plotBoundary, densityResult, setDensityResult, visiblePanels, togglePanel } = useOctreeShell();
  const { project } = useProject();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  // Parameters.
  const [cellSize, setCellSize] = useState(2.0);
  const [minHeight, setMinHeight] = useState(0.2);
  const [canopyThreshold, setCanopyThreshold] = useState(2.0);

  // State. The result lives in the shell, not here: the Report panel
  // reads it from there, and it survives this panel closing until the
  // dataset changes.
  const result = densityResult;
  const setResult = setDensityResult;
  const [computing, setComputing] = useState(false);
  const pct = useStageProgress(computing, 'density');
  const [error, setError] = useState<string | null>(null);

  // Per-tree metrics for Lorey + dominant height. Taken from the shared
  // cache when another panel has measured this cloud already; otherwise
  // this measures the trees itself, once, when the panel opens — the
  // pass the user would otherwise have to start in another panel first.
  const [trees, setTrees] = useState<TreeMetric[] | null>(null);
  const perTree = useMemo(
    () => (trees ? summarisePerTree(trees, plotBoundary) : null),
    [trees, plotBoundary],
  );
  const [perTreeLoading, setPerTreeLoading] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!octree?.dir || !desktop?.octreeTreeMetrics) { setTrees(null); return; }
      // When nothing is cached this streams the whole cloud and rebuilds
      // the DTM — seconds on a real dataset — and the panel opens again
      // every time it is shown, since the floating-panel host unmounts
      // children when closed. Without a visible loading state the panel
      // just sits there looking blank or stale, which reads as broken
      // rather than busy.
      setPerTreeLoading(true);
      try {
        const rows = await loadTreeMetrics(desktop, octree.dir);
        if (cancelled) return;
        setTrees(rows);
      } catch {
        if (!cancelled) setTrees(null);
      } finally {
        if (!cancelled) setPerTreeLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [octree?.dir, desktop, project?.folder]);

  const run = useCallback(async () => {
    if (!desktop?.octreeDensityMetrics || !octree?.dir) return;
    setComputing(true); setError(null);
    try {
      const res = await desktop.octreeDensityMetrics(octree.dir, cellSize, {
        minHeight, canopyThreshold,
      });
      setResult(res);
      // Push the rasters into the scene's layer list. Hidden by
      // default — the user picks one or two of interest to colour
      // the ground with.
      if (desktop.readFile) {
        const read = desktop.readFile;
        const load = async (path: string, kind: RasterLayer['kind'], label: string): Promise<RasterLayer | null> => {
          try {
            const text = new TextDecoder().decode(await read(path));
            const grid: RasterGrid | null = parseAsciiGrid(text);
            return { id: `${kind}:density`, kind, label, visible: false, grid };
          } catch { return null; }
        };
        const loaded = (await Promise.all([
          load(res.meanPath,        'height_mean',  `Mean height (m, min ${res.minHeight} m)`),
          load(res.sdPath,          'height_sd',    `Height SD (m)`),
          load(res.cvPath,          'height_cv',    `Height CV (sd/mean)`),
          load(res.skewPath,        'height_skew',  `Height skewness`),
          load(res.kurtPath,        'height_kurt',  `Height kurtosis (excess)`),
          load(res.p25Path,         'height_p25',   `Height P25 (m)`),
          load(res.p50Path,         'height_p50',   `Height P50 (m, median)`),
          load(res.p75Path,         'height_p75',   `Height P75 (m)`),
          load(res.p90Path,         'height_p90',   `Height P90 (m)`),
          load(res.p95Path,         'height_p95',   `Height P95 (m)`),
          load(res.densityPath,     'density',      `Return density (pts/m²)`),
          load(res.canopyCoverPath, 'canopy_cover', `Canopy cover (frac ≥ ${res.canopyThreshold} m)`),
        ])).filter((l): l is RasterLayer => l !== null);
        // Replace any prior density layers with these fresh ones.
        setRasterLayers(prev => {
          const next = prev.filter(l => !l.id.endsWith(':density'));
          return [...next, ...loaded];
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setComputing(false);
    }
  }, [desktop, octree?.dir, cellSize, minHeight, canopyThreshold, setRasterLayers]);

  // CSV export of the plot summary + per-tree row.
  const exportCsv = useCallback(() => {
    if (!result) return;
    const rows: string[] = [
      'metric,value,unit',
      `cell_size,${result.cellSize.toFixed(3)},m`,
      `min_height,${result.minHeight.toFixed(3)},m`,
      `canopy_threshold,${result.canopyThreshold.toFixed(3)},m`,
      `plot_returns,${result.plotCount},count`,
      `plot_mean_height,${result.plotMean.toFixed(3)},m`,
      `plot_sd_height,${result.plotSd.toFixed(3)},m`,
      `plot_p25,${result.plotP25.toFixed(3)},m`,
      `plot_p50,${result.plotP50.toFixed(3)},m`,
      `plot_p75,${result.plotP75.toFixed(3)},m`,
      `plot_p90,${result.plotP90.toFixed(3)},m`,
      `plot_p95,${result.plotP95.toFixed(3)},m`,
      `plot_skewness,${result.plotSkew.toFixed(3)},`,
      `plot_excess_kurtosis,${result.plotKurt.toFixed(3)},`,
      `plot_canopy_cover,${(result.plotCanopyCover * 100).toFixed(2)},%`,
      `canopy_cover_basis,${result.canopyCoverBasis},`,
      `plot_density,${result.plotDensity.toFixed(1)},pts/m²`,
    ];
    if (perTree) {
      rows.push(
        `tree_count,${perTree.treeCount},`,
        `tree_basal_area_total,${perTree.basalArea.toFixed(3)},m²`,
        `lorey_mean_height,${perTree.loreyMeanHeight.toFixed(3)},m`,
        `dominant_height_100_thickest_per_ha,${perTree.dominantHeight.toFixed(3)},m`,
        `dominant_top_n,${perTree.topNCount},stems`,
        `dominant_area_basis,${perTree.areaBasis === 'boundary' ? 'plot boundary' : 'tree bbox'},`,
      );
    }
    void saveCsvFile(rows, 'density_metrics.csv');
  }, [result, perTree]);

  const summary = useMemo(() => {
    if (!result) return null;
    return [
      { label: 'Returns', value: `${(result.plotCount / 1e6).toFixed(2)} M`, hint: `${result.plotDensity.toFixed(1)} pts/m²` },
      { label: 'Mean ± SD', value: `${result.plotMean.toFixed(2)} ± ${result.plotSd.toFixed(2)} m`, hint: 'above ground' },
      { label: 'Median (P50)', value: `${result.plotP50.toFixed(2)} m`, hint: '' },
      { label: 'P25 → P95', value: `${result.plotP25.toFixed(2)} → ${result.plotP95.toFixed(2)} m`, hint: '' },
      { label: 'P75 / P90', value: `${result.plotP75.toFixed(2)} / ${result.plotP90.toFixed(2)} m`, hint: '' },
      { label: 'Skew · kurtosis', value: `${result.plotSkew.toFixed(2)} · ${result.plotKurt.toFixed(2)}`, hint: 'distribution shape' },
      { label: 'Canopy cover', value: `${(result.plotCanopyCover * 100).toFixed(1)} %`, hint: `≥ ${result.canopyThreshold} m above ground · ${result.canopyCoverBasis}` },
    ];
  }, [result]);

  const layersOpen = visiblePanels.has('layers');
  return (
    <div className="flex flex-col gap-3">
      <Lead>
        How the heights of the returns above the ground are spread — mean, percentiles, canopy cover, return
        density — for the whole plot and as twelve maps. Needs the ground classified (Terrain).
      </Lead>

      <Num label="Cell size" unit="m" value={cellSize} min={0.5} max={10} step={0.25} onChange={setCellSize} disabled={computing}
        hint="The maps' resolution. Small cells hold few returns, which makes the top percentiles and the shape figures noisy." />
      <Num label="Lowest return" unit="m" value={minHeight} min={0} max={3} step={0.05} onChange={setMinHeight} disabled={computing}
        hint="Returns lower than this above the ground are left out; ground points always are." />
      <Num label="Canopy from" unit="m" value={canopyThreshold} min={0.5} max={10} step={0.25} onChange={setCanopyThreshold} disabled={computing}
        hint="The height above the ground that counts as canopy, for canopy cover." />

      <Warn>Writes the twelve maps to the dataset's density folder, replacing those of the last run.</Warn>
      <RunButton busy={computing} disabled={!desktop?.octreeDensityMetrics || !octree?.dir} onClick={() => void run()}
        label={result ? 'Compute again' : 'Compute the metrics'} busyLabel="Computing…" pct={pct} cancelStages={['density']}
        title="Height-above-ground statistics over the whole cloud. Needs the terrain model (Terrain first)." />
      {error && <Err>{error}</Err>}

      {result && !computing && (
        <NextStep>
          <Ok>
            Twelve maps in Layers, hidden — {result.cols} × {result.rows} cells of {result.cellSize.toFixed(2)} m.
          </Ok>
          {!layersOpen && <>Switch one on to colour the ground by it in{' '}
            <LinkBtn onClick={() => togglePanel('layers')}>Layers</LinkBtn>.</>}
        </NextStep>
      )}

      {/* Plot summary */}
      {summary && result && (
        <Section title="Plot summary" sub={`returns ≥ ${result.minHeight} m above the ground`}>
          <div className="flex flex-col">
            {summary.map((s) => <Stat key={s.label} label={s.label} value={s.value} hint={s.hint || undefined} width={112} />)}
          </div>
          {perTreeLoading && (
            <Note>Measuring the trees for the per-tree figures…</Note>
          )}
          {perTree && (
            <div className="flex flex-col pt-2" style={{ borderTop: '1px solid var(--line)' }}>
              <span className="text-[11.5px] mb-1" style={{ color: 'var(--text-dim)' }}>From the {perTree.treeCount} measured trees</span>
              <Stat label="Lorey's height" value={`${perTree.loreyMeanHeight.toFixed(2)} m`} hint="mean height weighted by basal area" width={112} />
              <Stat label="Dominant height" width={112}
                value={Number.isFinite(perTree.dominantHeight) ? `${perTree.dominantHeight.toFixed(2)} m` : '—'}
                hint={`${topHeightNote({ value: perTree.dominantHeight, count: perTree.topNCount, target: perTree.topNTarget })} · ${perTree.areaBasis === 'boundary' ? 'plot boundary area' : 'area around the trees (no boundary)'}`} />
              <Stat label="Basal area" value={`${perTree.basalArea.toFixed(2)} m²`} hint="the whole plot, from DBH" width={112} />
            </div>
          )}
          <Btn onClick={exportCsv} title="The settings, every plot figure and the per-tree figures, as metric, value, unit">Export CSV</Btn>
        </Section>
      )}
    </div>
  );
}
