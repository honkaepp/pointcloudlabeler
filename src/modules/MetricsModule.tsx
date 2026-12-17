// Metrics module — native per-tree forestry metrics over the project's
// octree datasets. Pick a dataset and measure, and the table fills with
// height / DBH / basal area / crown area + diameter for every segmented
// tree, plus summary cards and a CSV export. The left rail reads like
// the editor's reworked panels: what it does in a sentence, the steps
// numbered in the order the work is done (measure, refine the
// diameters, stem volume, biomass), each step's settings folded under
// "More options" and its outcome under its own button.
//
// This replaces the legacy in-memory plugin runner: metrics now come from
// the same out-of-core octree the editor works on, so they reflect the
// classification + segmentation + edits already done there.

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useProject } from '../context/ProjectContext';
import { mergeStemFits } from '../metrics/plotStats';
import { loadStemFits } from '../metrics/loadMetrics';
import { listOctrees, type OctreeListEntry, type TreeMetric, type StemFit, type QsmResult, type TreeQsm, type RejectedStem } from '../persistence/octreeReader';
import TreeTaperSparkline from '../components/metrics/TreeTaperSparkline';
import {
  SPECIES_DENSITIES, type BiomassParams,
  computeSpeciesAwareBiomass, computeBiomassTotals,
} from '../metrics/biomass';
import { loadBiomassSettings, saveBiomassSettings, withFallbackSpecies } from '../metrics/biomassSettings';
import { onOctreeProgress } from '../persistence/octreeStore';
import { DEFAULT_METRIC_PARAMS } from '../metrics/params';
import { treeIdColor } from '../three/palette';
import { csvNum, csvText } from '../io/csv';
import { mean as statMean } from '../metrics/stats';
import { TQSM_COLUMNS, tqsmRow } from '../metrics/qsmAttributesCsv';
import { exportQsmFiles, openQsmFile, showQsmTubes } from '../components/shell/qsmFiles';
import { Check, Choice, Disclosure, Err, Lead, LinkBtn, Note, NextStep, Num, Ok, RunButton, Section, Segmented, Warn, changedSummary } from '../components/shell/panelUi';
import { StaleStemModels } from '../components/shell/StaleStemModels';

interface Desktop {
  octreeTreeMetrics?: (dir: string, params: { crownCell: number; bhLow: number; bhHigh: number; dtmCell: number }) => Promise<TreeMetric[]>;
  octreeFitStems?: (dir: string, params: { bandLow: number; bandHigh: number; inlierTol: number; iterations: number; minInliers: number; writeSemantic: boolean; dtmCell: number }) => Promise<StemFit[]>;
  octreeTreeQsm?: (dir: string, params: { sliceHeight: number; minPointsPerSlice: number; minTreeHeight: number; dtmCell: number; enableBranches?: boolean; branchMethod?: 'simple' | 'treeqsm'; branchVoxel?: number }) => Promise<QsmResult>;
  octreeReadQsm?: (dir: string) => Promise<QsmResult | null>;
  octreeReadSpecies?: (dir: string) => Promise<string>;
  saveCsvDialog?: (name: string) => Promise<string | null>;
  writeFile?: (path: string, content: string) => Promise<boolean>;
}

interface StemParams { bandLow: number; bandHigh: number; inlierTol: number; iterations: number; minInliers: number; writeSemantic: boolean }
const DEFAULT_STEM: StemParams = { bandLow: 1.0, bandHigh: 3.0, inlierTol: 0.03, iterations: 600, minInliers: 12, writeSemantic: false };

type SortKey = 'treeId' | 'height' | 'dbh' | 'basalArea' | 'crownArea' | 'crownDiameter' | 'count';

interface Params { crownCell: number; bhLow: number; bhHigh: number; dtmCell: number }
const DEFAULT_PARAMS: Params = DEFAULT_METRIC_PARAMS;

/** The step of the rail a result or an error belongs under. */
type Step = 'measure' | 'fit' | 'qsm' | 'files' | 'csv';

/** The stem model's settings as they start, for the "More options" line. */
const DEFAULT_QSM = { sliceHeight: 0.25, minPoints: 15, minHeight: 3.0, branchVoxel: 0.10 };

export default function MetricsModule() {
  const { project, activeModule } = useProject();
  const shown = activeModule === 'metrics';
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  const [list, setList] = useState<OctreeListEntry[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [dir, setDir] = useState<string | null>(null);
  const [params, setParams] = useState<Params>(DEFAULT_PARAMS);
  const [rows, setRows] = useState<TreeMetric[] | null>(null);
  const [running, setRunning] = useState(false);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  // Which step the status and the error above came from, so each is
  // shown under the button that produced it.
  const [where, setWhere] = useState<Step>('measure');
  const [moreMeasure, setMoreMeasure] = useState(false);
  const [moreFit, setMoreFit] = useState(false);
  const [moreQsm, setMoreQsm] = useState(false);
  const [moreBiomass, setMoreBiomass] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'treeId', dir: 1 });

  // RANSAC stem fit — refines DBH + (optionally) labels stem points. Keyed
  // by tree_id so it merges onto the metrics rows.
  const [stemParams, setStemParams] = useState<StemParams>(DEFAULT_STEM);
  const [stems, setStems] = useState<Map<number, StemFit> | null>(null);
  const [fitting, setFitting] = useState(false);
  const [fitPct, setFitPct] = useState(0);

  // Stem QSM — taper as a cylinder stack + stem volume + occlusion-aware
  // confidence per tree. Cached qsm.json on disk so reopens skip the
  // recompute. Keyed by tree_id like the stem fit map.
  const [qsmSliceHeight, setQsmSliceHeight] = useState(0.25);
  const [qsmMinPoints, setQsmMinPoints] = useState(15);
  const [qsmMinHeight, setQsmMinHeight] = useState(3.0);
  const [qsmEnableBranches, setQsmEnableBranches] = useState(false);
  const [qsmBranchMethod, setQsmBranchMethod] = useState<'simple' | 'treeqsm'>('simple');
  const [qsmBranchVoxel, setQsmBranchVoxel] = useState(0.10);
  const [qsm, setQsm] = useState<Map<number, TreeQsm> | null>(null);
  const [qsmTotal, setQsmTotal] = useState<number | null>(null);
  /** Models the run left out: no stem's breast-height diameter. */
  const [qsmRejected, setQsmRejected] = useState<RejectedStem[]>([]);
  /** False when the cached models were made before the rule (0.2.0). */
  const [qsmJudged, setQsmJudged] = useState(true);
  const [qsmTotalStd, setQsmTotalStd] = useState<number | null>(null);
  const [qsmRunning, setQsmRunning] = useState(false);
  const [qsmPct, setQsmPct] = useState(0);
  // Which tree's taper sparkline is expanded inline in the table.
  // Toggles via row click when QSM data exists for that tree.
  const [expandedTaperId, setExpandedTaperId] = useState<number | null>(null);

  // Biomass + carbon. Derived live from the QSM volumes + the wood
  // density / carbon-fraction params below — no recompute on the
  // Rust side, so editing density updates every number instantly.
  // Per-tree species (species.json, written by Tree Review — read-only
  // here) drives each tree's own density; fallbackSpeciesKey is only
  // used for trees with no assignment.
  const [speciesByTree, setSpeciesByTree] = useState<Map<number, string>>(() => new Map());
  //
  // Both live in metrics/biomassSettings.ts rather than in this
  // component, because the Report panel needs the SAME numbers: it used
  // to pass DEFAULT_BIOMASS_PARAMS regardless of what was set here, so
  // a stand whose species has no preset — anywhere outside the boreal
  // zone — got one tonnage in this table and a different one in the
  // client's report, with neither screen saying which density it used.
  const [fallbackSpeciesKey, setFallbackSpeciesKey] =
    useState<string>(() => loadBiomassSettings().fallbackSpeciesKey);
  const [biomassParams, setBiomassParams] =
    useState<BiomassParams>(() => loadBiomassSettings().params);
  useEffect(() => {
    saveBiomassSettings({ fallbackSpeciesKey, params: biomassParams });
  }, [fallbackSpeciesKey, biomassParams]);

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

  // A new dataset invalidates the table.
  useEffect(() => { setRows(null); setError(null); setStatus(null); setStems(null); }, [dir]);

  // …and then picks up whatever stem fit was already run on it. The fits
  // are persisted next to the dataset (stems.json), so every panel reads
  // the same refined diameters; this table has to start from the same
  // place or it would be the one screen disagreeing — the mirror of the
  // problem that made them shared.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const fits = await loadStemFits(desktop, dir ?? '');
      if (!cancelled && fits) setStems(fits);
    })();
    return () => { cancelled = true; };
  }, [desktop, dir]);

  const set = (patch: Partial<Params>) => setParams(p => ({ ...p, ...patch }));
  const setStem = (patch: Partial<StemParams>) => setStemParams(p => ({ ...p, ...patch }));

  // Merge the RANSAC stem fit onto the metrics rows: where a fit succeeded
  // its DBH (and the derived basal area) override the algebraic estimate,
  // and a breast-height circle that cannot be a stem is turned down —
  // with or without fits, so the table shows what every other panel uses.
  const mergedRows = useMemo<TreeMetric[] | null>(() => {
    if (!rows) return null;
    return mergeStemFits(rows, stems);
  }, [rows, stems]);

  const runFit = useCallback(async () => {
    if (!desktop?.octreeFitStems || !dir) return;
    setFitting(true); setFitPct(0); setError(null); setStatus(null); setWhere('fit');
    let unlisten: (() => void) | null = null;
    try {
      unlisten = await onOctreeProgress((stage, p) => { if (stage === 'stemfit') setFitPct(p); });
      const res = await desktop.octreeFitStems(dir, { ...stemParams, dtmCell: params.dtmCell });
      const map = new Map<number, StemFit>(res.map(f => [f.treeId, f]));
      setStems(map);
      const ok = res.filter(f => Number.isFinite(f.dbh)).length;
      const wrote = res.reduce((a, f) => a + f.writtenStemPoints, 0);
      setStatus(`${ok}/${res.length} stems fit${stemParams.writeSemantic ? ` · ${wrote.toLocaleString()} stem points labelled` : ''}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      unlisten?.();
      setFitting(false); setFitPct(0);
    }
  }, [desktop, dir, stemParams, params.dtmCell]);

  const runQsm = useCallback(async () => {
    if (!desktop?.octreeTreeQsm || !dir) return;
    setQsmRunning(true); setQsmPct(0); setError(null); setStatus(null); setWhere('qsm');
    let unlisten: (() => void) | null = null;
    try {
      unlisten = await onOctreeProgress((stage, p) => { if (stage === 'qsm') setQsmPct(p); });
      const res = await desktop.octreeTreeQsm(dir, {
        sliceHeight: qsmSliceHeight,
        minPointsPerSlice: qsmMinPoints,
        minTreeHeight: qsmMinHeight,
        dtmCell: params.dtmCell,
        enableBranches: qsmEnableBranches,
        branchMethod: qsmBranchMethod,
        branchVoxel: qsmBranchVoxel,
      });
      setQsm(new Map(res.trees.map(t => [t.treeId, t])));
      setQsmTotal(res.totalStemVolume);
      setQsmTotalStd(res.totalStemVolumeStd);
      setQsmRejected(res.rejected ?? []);
      setQsmJudged(res.stemsJudged !== false);
      // The volume itself is shown under the button from qsmTotal; the
      // run adds what only it knows. The leaves the forest pass
      // labelled are left out of the fit.
      const leaves = res.leafPoints ? ` · ${res.leafPoints.toLocaleString()} leaf points left out` : '';
      setStatus(`${res.trees.length.toLocaleString()} trees modelled${leaves}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      unlisten?.();
      setQsmRunning(false); setQsmPct(0);
    }
  }, [desktop, dir, qsmSliceHeight, qsmMinPoints, qsmMinHeight, qsmEnableBranches, qsmBranchMethod, qsmBranchVoxel, params.dtmCell]);

  // Re-load the cached QSM whenever the dataset changes — survives a
  // PointCloudLabeler reload without re-running the streaming fit.
  useEffect(() => {
    let cancelled = false;
    setQsm(null); setQsmTotal(null); setQsmTotalStd(null); setQsmRejected([]); setQsmJudged(true);
    if (!desktop?.octreeReadQsm || !dir) return;
    (async () => {
      try {
        const res = await desktop.octreeReadQsm!(dir);
        if (cancelled || !res) return;
        setQsm(new Map(res.trees.map(t => [t.treeId, t])));
        setQsmTotal(res.totalStemVolume);
        setQsmTotalStd(res.totalStemVolumeStd);
        setQsmRejected(res.rejected ?? []);
        setQsmJudged(res.stemsJudged !== false);
      } catch { /* silent — no cached qsm.json yet */ }
    })();
    return () => { cancelled = true; };
  }, [desktop, dir]);

  // Re-load species.json whenever the dataset changes — the per-tree
  // assignment Tree Review writes. Read-only here: this module never
  // writes species.json, it only consumes it for the biomass maths.
  useEffect(() => {
    let cancelled = false;
    setSpeciesByTree(new Map());
    if (!desktop?.octreeReadSpecies || !dir) return;
    (async () => {
      try {
        const raw = await desktop.octreeReadSpecies!(dir);
        if (cancelled) return;
        const obj = JSON.parse(raw) as Record<string, string>;
        const m = new Map<number, string>();
        for (const [k, v] of Object.entries(obj)) {
          const id = parseInt(k, 10);
          if (Number.isFinite(id) && typeof v === 'string' && v) m.set(id, v);
        }
        setSpeciesByTree(m);
      } catch { /* absent / corrupt → empty, every tree falls back */ }
    })();
    return () => { cancelled = true; };
  }, [desktop, dir]);

  const run = useCallback(async () => {
    if (!desktop?.octreeTreeMetrics || !dir) return;
    setRunning(true); setPct(0); setError(null); setStatus(null); setWhere('measure');
    let unlisten: (() => void) | null = null;
    try {
      unlisten = await onOctreeProgress((stage, p) => { if (stage === 'metrics') setPct(p); });
      const res = await desktop.octreeTreeMetrics(dir, params);
      setRows(res);
      // The stem fit is NOT dropped here. It is keyed by tree id, which a
      // re-measure does not change — only re-segmentation does — and the
      // fit has its own band, so re-measuring over a different
      // breast-height band leaves it just as valid as it was. Clearing it
      // silently reverted the table to the algebraic diameter while
      // stems.json on disk kept every other panel on the refined one.
      setStatus(`${res.length.toLocaleString()} trees measured`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setRows(null);
    } finally {
      unlisten?.();
      setRunning(false); setPct(0);
    }
  }, [desktop, dir, params]);

  // True when at least one tree's QSM has a branch fit, so the table
  // can show the Branch/Total columns conditionally (and old runs
  // without branches don't get empty columns).
  const hasBranches = useMemo(() => {
    if (!qsm) return false;
    for (const t of qsm.values()) if ((t.branchCount ?? 0) > 0) return true;
    return false;
  }, [qsm]);

  // True when at least one tree carries the ported TreeQSM's own
  // attributes, which only the "treeqsm" branch method produces. The
  // export adds its block of columns only then, so a run made with
  // another method does not get twenty-six empty ones.
  const hasTreeqsm = useMemo(() => {
    if (!qsm) return false;
    for (const t of qsm.values()) if (t.treeqsm) return true;
    return false;
  }, [qsm]);

  // Per-tree biomass + carbon, keyed by tree_id, recomputed whenever the
  // QSM, the species assignment, or the density / carbon params change.
  // Each tree uses ITS OWN species' density (falling back to
  // fallbackSpeciesKey when unassigned) — computeSpeciesAwareBiomass
  // also reports how many trees that was, so the totals below can never
  // quietly present a mostly-fallback plot as a species-aware result.
  const speciesBiomass = useMemo(() => {
    if (!qsm) return null;
    return computeSpeciesAwareBiomass([...qsm.values()], speciesByTree, fallbackSpeciesKey, biomassParams);
  }, [qsm, speciesByTree, fallbackSpeciesKey, biomassParams]);
  const biomass = speciesBiomass?.byTree ?? null;

  const biomassTotals = useMemo(() => {
    if (!biomass) return null;
    return computeBiomassTotals([...biomass.values()]);
  }, [biomass]);

  // Species mix over the QSM-fitted trees that DO carry an assignment
  // (the fallback count is tracked separately by computeSpeciesAwareBiomass
  // above) — count per species, richest first.
  const speciesMix = useMemo(() => {
    if (!qsm) return [] as { key: string; label: string; count: number }[];
    const counts = new Map<string, number>();
    for (const t of qsm.values()) {
      const key = speciesByTree.get(t.treeId);
      if (key === undefined) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([key, count]) => ({ key, label: SPECIES_DENSITIES.find(s => s.key === key)?.label ?? key, count }))
      .sort((a, b) => b.count - a.count);
  }, [qsm, speciesByTree]);

  // Apply a species preset to the FALLBACK slot → density + carbon
  // fraction (keeps the branch-uncertainty fraction the user may have
  // tuned). Only trees with no explicit assignment in Tree Review use
  // this — everything else uses its own species regardless of this
  // setting.
  // withFallbackSpecies, not a local copy of the same three assignments:
  // the Report panel offers this identical picker, and when each kept
  // its own version of "what changes when you pick a species" they drifted
  // — one carrying the preset's density and the other not carrying
  // anything at all.
  const applyFallbackSpecies = (key: string) => {
    const next = withFallbackSpecies({ fallbackSpeciesKey, params: biomassParams }, key);
    setFallbackSpeciesKey(next.fallbackSpeciesKey);
    setBiomassParams(next.params);
  };

  const sorted = useMemo(() => {
    if (!mergedRows) return null;
    const copy = [...mergedRows];
    const { key, dir: d } = sort;
    copy.sort((a, b) => {
      const av = a[key], bv = b[key];
      // NaN (unfittable DBH) sinks to the bottom regardless of direction.
      const an = Number.isNaN(av), bn = Number.isNaN(bv);
      if (an && bn) return a.treeId - b.treeId;
      if (an) return 1;
      if (bn) return -1;
      return (av - bv) * d;
    });
    return copy;
  }, [mergedRows, sort]);

  // Summary stats over the measured trees (DBH means skip unfittable ones).
  const summary = useMemo(() => {
    if (!mergedRows || mergedRows.length === 0) return null;
    const n = mergedRows.length;
    // The shared statistic over a projection of the rows. Named apart
    // from it because it takes a selector, not an array — a `mean` that
    // means something else in one file is how the codebase ended up with
    // several, two of which had stopped dropping the values that were
    // never measured.
    const meanOf = (sel: (t: TreeMetric) => number) => statMean(mergedRows.map(sel));
    const sum = (sel: (t: TreeMetric) => number) => mergedRows.reduce((a, t) => a + (Number.isFinite(sel(t)) ? sel(t) : 0), 0);
    const withDbh = mergedRows.filter(t => Number.isFinite(t.dbh)).length;
    return {
      n,
      meanHeight: meanOf(t => t.height),
      meanDbh: meanOf(t => t.dbh),
      meanCrown: meanOf(t => t.crownDiameter),
      totalBasal: sum(t => t.basalArea),
      withDbh,
    };
  }, [mergedRows]);

  const toggleSort = (key: SortKey) =>
    setSort(s => s.key === key ? { key, dir: (s.dir === 1 ? -1 : 1) } : { key, dir: key === 'treeId' ? 1 : -1 });

  const exportCsv = useCallback(async () => {
    if (!sorted || sorted.length === 0 || !desktop?.saveCsvDialog || !desktop?.writeFile) return;
    const name = (list.find(l => l.dir === dir)?.name ?? 'metrics').replace(/[\\/:*?"<>|]+/g, '_');
    const path = await desktop.saveCsvDialog(`${name}_tree_metrics.csv`);
    if (!path) return;
    setWhere('csv'); setError(null); setStatus(null);
    const baseHeader = ['tree_id', 'points', 'height_m', 'dbh_m', 'dbh_method', 'basal_area_m2', 'crown_area_m2', 'crown_diameter_m', 'stem_inliers', 'stem_rmse_m', 'base_x', 'base_y', 'base_z', 'lean_deg'];
    const qsmHeader = qsm
      ? [
          'qsm_stem_volume_m3', 'qsm_stem_volume_std_m3', 'qsm_stem_volume_ci95_m3',
          ...(hasBranches ? ['qsm_branch_volume_m3', 'qsm_branch_count', 'qsm_total_volume_m3'] : []),
          'qsm_confidence', 'qsm_completeness', 'qsm_accepted_slices', 'qsm_rejected_slices',
          'biomass_kg', 'biomass_ci95_kg', 'carbon_kg', 'carbon_ci95_kg', 'co2e_kg', 'co2e_ci95_kg',
        ]
      : [];
    // TreeQSM's own table, appended so the columns above keep their
    // positions. The names and the cells live together in
    // metrics/qsmAttributesCsv so they cannot drift apart.
    const tqsmHeader = hasTreeqsm ? [...TQSM_COLUMNS] : [];
    const lines = [[...baseHeader, ...qsmHeader, ...tqsmHeader].join(',')];
    for (const t of sorted) {
      const f = stems?.get(t.treeId);
      const refined = t.dbhSource === 'stemFit' && f && Number.isFinite(f.dbh);
      const base = [
        t.treeId, t.count,
        csvNum(t.height, 2), csvNum(t.dbh, 3), refined ? 'ransac' : t.dbhSource === 'rejected' ? 'rejected' : 'algebraic', csvNum(t.basalArea, 4),
        csvNum(t.crownArea, 2), csvNum(t.crownDiameter, 2),
        refined ? f!.inlierCount : '', refined ? csvNum(f!.rmse, 4) : '',
        csvNum(t.x, 3), csvNum(t.y, 3), csvNum(t.baseZ, 3), csvNum(t.leanDeg, 1),
      ];
      if (qsm) {
        const q = qsm.get(t.treeId);
        base.push(
          q ? csvNum(q.stemVolume, 4) : '',
          q ? csvNum(q.stemVolumeStd, 5) : '',
          q ? csvNum(q.stemVolumeCi95, 5) : '',
        );
        if (hasBranches) {
          base.push(
            q ? csvNum(q.branchVolume, 4) : '',
            q ? q.branchCount : '',
            q ? csvNum(q.totalVolume, 4) : '',
          );
        }
        base.push(
          q ? csvNum(q.confidence, 3) : '',
          q ? csvNum(q.completeness, 3) : '',
          q ? q.acceptedSlices : '',
          q ? q.rejectedSlices : '',
        );
        const bm = biomass?.get(t.treeId);
        base.push(
          bm ? csvNum(bm.biomass, 2) : '',
          bm ? csvNum(1.96 * bm.biomassStd, 2) : '',
          bm ? csvNum(bm.carbon, 2) : '',
          bm ? csvNum(1.96 * bm.carbonStd, 2) : '',
          bm ? csvNum(bm.co2e, 2) : '',
          bm ? csvNum(1.96 * bm.co2eStd, 2) : '',
        );
      }
      if (hasTreeqsm) {
        base.push(...tqsmRow(qsm?.get(t.treeId)?.treeqsm));
      }
      lines.push(base.join(','));
    }
    try {
      await desktop.writeFile(path, csvText(lines));
      setStatus(`exported ${sorted.length.toLocaleString()} rows → ${path}`);
    } catch (e) {
      setError(`CSV export failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, [sorted, desktop, list, dir, stems, qsm, hasBranches, hasTreeqsm, biomass]);

  if (!project) {
    return (
      <Page>
        <div className="flex-1 flex items-center justify-center text-[12.5px]" style={{ color: 'var(--text-mute)' }}>
          Open a project to measure its trees.
        </div>
      </Page>
    );
  }

  // A step's result and error, under the button that produced them.
  const outcome = (at: Step) => where === at && (
    <>
      {status && <Ok>{status}</Ok>}
      {error && <Err>{error}</Err>}
    </>
  );
  const fallbackLabel = SPECIES_DENSITIES.find(s => s.key === fallbackSpeciesKey)?.label ?? fallbackSpeciesKey;
  const branchTotals = (() => {
    if (!qsm) return null;
    let bv = 0, bc = 0;
    for (const t of qsm.values()) { bv += t.branchVolume ?? 0; bc += t.branchCount ?? 0; }
    return bc > 0 ? { volume: bv, count: bc } : null;
  })();
  const qsmLabel = qsmEnableBranches
    ? (qsmBranchMethod === 'treeqsm' ? 'Model stems and branches (TreeQSM)' : 'Model stems and branches')
    : 'Model the stems';
  const measureSummary = changedSummary(params, DEFAULT_PARAMS,
    { bhLow: 'band from', bhHigh: 'to', crownCell: 'crown cell', dtmCell: 'ground cell' },
    { bhLow: 'm', bhHigh: 'm', crownCell: 'm', dtmCell: 'm' });
  const fitSummary = changedSummary(stemParams, DEFAULT_STEM,
    { bandLow: 'band from', bandHigh: 'to', inlierTol: 'tolerance', iterations: 'tries', minInliers: 'min. bark points' },
    { bandLow: 'm', bandHigh: 'm', inlierTol: 'm' });
  const qsmSummary = changedSummary(
    { sliceHeight: qsmSliceHeight, minPoints: qsmMinPoints, minHeight: qsmMinHeight, branchVoxel: qsmBranchVoxel }, DEFAULT_QSM,
    { sliceHeight: 'slice', minPoints: 'min. points', minHeight: 'min. height', ...(qsmEnableBranches && qsmBranchMethod === 'simple' ? { branchVoxel: 'voxel' } : {}) },
    { sliceHeight: 'm', minHeight: 'm', branchVoxel: 'm' });
  const branchUncPct = Math.round(biomassParams.branchUncFraction * 1000) / 10;
  const biomassSummary = `${biomassParams.density} ± ${biomassParams.densityStd} kg/m³ · carbon ${biomassParams.carbonFraction} · branches ± ${branchUncPct} %`;
  const tableHint = qsm ? 'Click a heading to sort, a row to see its stem taper.' : 'Click a heading to sort.';

  return (
    <Page>
      <div className="flex flex-1 min-h-0">
        {/* Left rail — what the tab does, the dataset, and the steps in
            the order they are done. */}
        <aside className="shrink-0 flex flex-col gap-3 p-4 overflow-y-auto scroll-thin hairline-r" style={{ width: 340, background: 'var(--wash-1)' }}>
          <div className="flex items-center gap-2">
            <div className="rounded-md flex items-center justify-center shrink-0" style={{ width: 28, height: 28, background: 'color-mix(in oklch, var(--accent) 18%, transparent)', border: '1px solid color-mix(in oklch, var(--accent) 45%, transparent)' }}>
              <MetricsIcon />
            </div>
            <div className="text-[15px] font-semibold" style={{ color: 'var(--text)' }}>Per-tree metrics</div>
          </div>
          <Lead>
            Every segmented tree of a dataset measured — height, diameter, basal area, crown — and, when you ask,
            its stem volume, biomass and carbon. Pick a dataset and press <b>Measure the trees</b>.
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

          <Section title="1 · Measure every tree">
            <Note>Height above the ground, diameter at breast height (DBH), basal area and crown. Needs the ground classified and the trees segmented in the Editor, with the edits saved.</Note>
            <Disclosure title="More options" open={moreMeasure} setOpen={setMoreMeasure} summary={measureSummary}>
              <Num label="Breast band from" unit="m" value={params.bhLow} min={0.1} step={0.1} onChange={(v) => set({ bhLow: v })} />
              <Num label="Breast band to" unit="m" value={params.bhHigh} min={0.2} step={0.1} onChange={(v) => set({ bhHigh: v })}
                hint="The DBH circle is fitted to the stem in this band around 1.3 m. Other panels always use 1.2–1.4 m." />
              <Num label="Crown cell" unit="m" value={params.crownCell} min={0.1} step={0.05} onChange={(v) => set({ crownCell: v })}
                hint="The grid the crown footprint is counted on: finer is closer, slower." />
              <Num label="DTM cell" unit="m" value={params.dtmCell} min={0.1} step={0.05} onChange={(v) => set({ dtmCell: v })}
                hint="The ground model heights are measured from." />
            </Disclosure>
            <RunButton busy={running} disabled={!canRun || running} onClick={() => void run()}
              label="Measure the trees" busyLabel="Measuring…" pct={pct} cancelStages={['metrics']}
              title="Measure every segmented tree in one pass over the cloud" />
            {!canRun && !running && list.length > 0 && <Note>Needs the desktop build.</Note>}
            {outcome('measure')}
          </Section>

          {/* RANSAC stem fit — refines DBH + optionally labels stem
              points. Enriches the table after the trees are measured. */}
          <Section title="2 · Refine the diameters" sub="optional">
            <Note>Fits circles in thin slices along each stem's own axis and reads the DBH at 1.3 m (RANSAC stem fit). Better where branches, a neighbour or undergrowth pull the first circle off.</Note>
            <Disclosure title="More options" open={moreFit} setOpen={setMoreFit} summary={fitSummary}>
              <Num label="Stem band from" unit="m" value={stemParams.bandLow} min={0.1} step={0.1} onChange={(v) => setStem({ bandLow: v })} />
              <Num label="Stem band to" unit="m" value={stemParams.bandHigh} min={0.5} step={0.1} onChange={(v) => setStem({ bandHigh: v })}
                hint="The heights above the ground the slices are cut from." />
              <Num label="Inlier tol." unit="m" value={stemParams.inlierTol} min={0.005} step={0.005} onChange={(v) => setStem({ inlierTol: v })}
                hint="How far from the circle a point may lie and still count as bark." />
              <Num label="Iterations" unit="" value={stemParams.iterations} min={50} step={50} onChange={(v) => setStem({ iterations: Math.round(v) })}
                hint="Tries per tree." />
              <Num label="Min inliers" unit="" value={stemParams.minInliers} min={4} step={1} onChange={(v) => setStem({ minInliers: Math.round(v) })}
                hint="With fewer bark points a tree keeps its first diameter." />
            </Disclosure>
            <Check checked={stemParams.writeSemantic} onChange={(b) => setStem({ writeSemantic: b })}>
              Label stem points (semantic = stem)
            </Check>
            {stemParams.writeSemantic && (
              <Warn>Writes the stem label into the dataset on disk. Reopen it in the Editor to see the labels.</Warn>
            )}
            {!rows && !fitting && <Note>Measure the trees first (step 1).</Note>}
            <RunButton busy={fitting} disabled={!desktop?.octreeFitStems || !dir || !rows || fitting || running} onClick={() => void runFit()}
              label="Refine the diameters" busyLabel="Fitting stems…" pct={fitPct} cancelStages={['stemfit']} secondary
              title="Fit each stem with RANSAC and replace its DBH where the fit holds" />
            {outcome('fit')}
          </Section>

          {/* Stem QSM — taper as a cylinder stack + frustum-sum stem
              volume + occlusion-aware confidence per slice. Cached to
              qsm.json so reopens skip the recompute. */}
          <Section title="3 · Stem volume" sub="optional · QSM">
            <Note>Each stem as a stack of fitted circles: its taper, and its volume with a 95 % interval (a quantitative structure model, QSM). Each tree's confidence says how completely its stem was seen.</Note>
            <Check checked={qsmEnableBranches} onChange={setQsmEnableBranches}>Fit branches</Check>
            {qsmEnableBranches && (
              <>
                <Segmented value={qsmBranchMethod} label="Branch method"
                  onChange={(v) => { setQsmBranchMethod(v); if (v === 'simple') setQsmBranchVoxel(0.10); }}
                  options={[
                    { v: 'simple', label: 'Simple', title: 'Simple (one cylinder / component): fast, no hierarchy' },
                    { v: 'treeqsm', label: 'TreeQSM', title: 'TreeQSM (Raumonen 2013): cover sets, a branch hierarchy and cylinder chains' },
                  ]} />
                {qsmBranchMethod === 'treeqsm' ? (
                  <Note>
                    TreeQSM (Raumonen 2013): cover sets, a branch hierarchy and cylinder chains, with each branch's order and parent.
                    It has no cover size to set: like the original, whose create_input.m sweeps eight models over the patch
                    diameters, it fits eight and keeps the one whose cylinders sit closest to the cloud.
                  </Note>
                ) : (
                  <Note>Simple (one cylinder / component): fast, with no hierarchy.</Note>
                )}
              </>
            )}
            <Disclosure title="More options" open={moreQsm} setOpen={setMoreQsm} summary={qsmSummary}>
              <Num label="Slice height" unit="m" value={qsmSliceHeight} min={0.10} step={0.05} onChange={setQsmSliceHeight}
                hint="Thinner follows the taper more finely and is noisier. 0.25 m suits a terrestrial scan." />
              <Num label="Min points / slice" unit="" value={qsmMinPoints} min={5} step={1} onChange={(v) => setQsmMinPoints(Math.round(v))}
                hint="A slice with fewer is skipped (counted as rejected)." />
              <Num label="Min tree height" unit="m" value={qsmMinHeight} min={0.5} step={0.5} onChange={setQsmMinHeight}
                hint="Shorter trees (shrubs, regrowth) are skipped." />
              {qsmEnableBranches && qsmBranchMethod === 'simple' && (
                <Num label="Branch voxel" unit="m" value={qsmBranchVoxel} min={0.005} step={0.005} onChange={setQsmBranchVoxel}
                  hint="The cell branches are clustered on: smaller catches thinner branches and takes more memory." />
              )}
            </Disclosure>
            <RunButton busy={qsmRunning} disabled={!desktop?.octreeTreeQsm || !dir || qsmRunning || running} onClick={() => void runQsm()}
              label={qsmLabel} busyLabel="Modelling…" pct={qsmPct} cancelStages={['qsm']} secondary
              title={qsmEnableBranches
                ? (qsmBranchMethod === 'treeqsm'
                    ? 'Slice the stem, then model the branches with TreeQSM (cover sets, segment hierarchy, cylinder chains); nothing is written until every tree is done'
                    : 'Slice the stem, then fit one cylinder per branch component; nothing is written until every tree is done')
                : 'Slice every segmented tree, fit circles and sum the volumes; nothing is written until every tree is done'} />
            {qsmTotal != null && !qsmRunning && (
              <Ok>
                Stem volume <span className="mono">{qsmTotal.toFixed(3)} m³</span>
                {qsmTotalStd != null && qsmTotalStd > 0 && <> ± <span className="mono">{(1.96 * qsmTotalStd).toFixed(3)}</span> (95 %)</>}
                {' '}over {qsm?.size ?? 0} trees
                {branchTotals && (
                  <> · branches <span className="mono">{branchTotals.volume.toFixed(3)} m³</span> ({branchTotals.count} branches),
                    total <span className="mono">{(qsmTotal + branchTotals.volume).toFixed(3)} m³</span></>
                )}
              </Ok>
            )}
            {qsmTotal != null && !qsmRunning && <StaleStemModels qsm={{ stemsJudged: qsmJudged }} />}
            {qsmTotal != null && !qsmRunning && qsmRejected.length > 0 && (
              <Warn>
                {qsmRejected.length} {qsmRejected.length === 1 ? 'model' : 'models'} left out, in no volume, biomass or log:
                their diameter at breast height is no stem's — thicker than 4 cm per metre of the tree's height under a crown
                less than five times as wide (trees {qsmRejected.map(r => r.treeId).join(', ')}; together{' '}
                <span className="mono">{qsmRejected.reduce((a, r) => a + (Number.isFinite(r.stemVolume) ? r.stemVolume : 0), 0).toFixed(2)} m³</span>).
                See QC flags.
              </Warn>
            )}
            {where === 'qsm' && status && !qsmRunning && <Note>{status}</Note>}
            {where === 'qsm' && error && <Err>{error}</Err>}
            {/* The QSM as tubes in the view, as files, and a QSM from
                other software beside it. */}
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {qsm && dir && !qsmRunning && (
                <>
                  <LinkBtn title="Draw every tree's cylinders in the editor's view as tubes, coloured by how each was measured (green all round, yellow from one side, orange corrected, red a gap bridged)"
                    onClick={() => { if (dir) { setWhere('files'); setError(null); void showQsmTubes(dir).then(r => setStatus(`QSM tubes of ${r.trees} trees added to the view (Survey → meshes)`)).catch(e => setError(e instanceof Error ? e.message : String(e))); } }}>
                    Show tubes
                  </LinkBtn>
                  <LinkBtn title="Write the QSM as open .qsm files with a .qsf manifest (read by other QSM software), an OBJ with one object per tree (Blender) and a PLY in world coordinates, into the dataset's qsm/ folder"
                    onClick={() => { if (dir) { setWhere('files'); setError(null); void exportQsmFiles(dir).then(r => setStatus(`QSM written: ${r.trees} trees, ${r.files} files${r.qsf ? ` (${r.qsf})` : ''}${r.obj ? ` · OBJ relative to ${r.origin.map(v => v.toFixed(0)).join(' ')}` : ''}`)).catch(e => setError(e instanceof Error ? e.message : String(e))); } }}>
                    Export .qsm
                  </LinkBtn>
                </>
              )}
              {!qsmRunning && (
                <LinkBtn title="Open a .qsm or a .qsf from other QSM software (Arbor's among them) and draw it as tubes beside the cloud, coloured by its quality levels"
                  onClick={() => { setWhere('files'); setError(null); void openQsmFile().then(r => { if (r) setStatus(`Opened ${r.trees} trees (${r.edges} cylinders) as tubes${r.messages.length ? ` · ${r.messages.length} log messages` : ''}`); }).catch(e => setError(e instanceof Error ? e.message : String(e))); }}>
                  Open .qsm…
                </LinkBtn>
              )}
            </div>
            {outcome('files')}
          </Section>

          {/* Biomass + carbon — derived live from the QSM volumes.
              Only meaningful once a QSM has been computed. */}
          {qsm ? (
            <Section title="4 · Biomass and carbon">
              <Note>Biomass is each tree's wood density × its stem and branch volume; carbon is a fraction of it, CO₂e carbon × 44/12. A tree with a species set in Tree review uses its own density; the rest use the fallback. Every number updates as you change it.</Note>
              <label className="flex flex-col gap-1">
                <span className="text-[12px]" style={{ color: 'var(--text-dim)' }}>Fallback species</span>
                <Choice value={fallbackSpeciesKey} onChange={applyFallbackSpecies}
                  options={[...SPECIES_DENSITIES.map(s => [s.key, s.label] as [string, string]), ['custom', 'Custom…']]} />
              </label>
              {fallbackSpeciesKey !== 'custom' && (
                <Note>{SPECIES_DENSITIES.find(s => s.key === fallbackSpeciesKey)?.source}. Used only for trees with no species set.</Note>
              )}
              <Disclosure title="More options" open={moreBiomass} setOpen={setMoreBiomass} summary={biomassSummary}>
                <Num label="Wood density" unit="kg/m³" value={biomassParams.density} min={100} step={5}
                  onChange={(v) => { setFallbackSpeciesKey('custom'); setBiomassParams(p => ({ ...p, density: v })); }}
                  hint="Basic density (oven-dry mass per green volume) of the fallback. Editing it switches to Custom." />
                <Num label="Density ±1σ" unit="kg/m³" value={biomassParams.densityStd} min={0} step={5}
                  onChange={(v) => setBiomassParams(p => ({ ...p, densityStd: v }))}
                  hint="Natural variation in density, for the fallback's interval." />
                <Num label="Carbon fraction" unit="" value={biomassParams.carbonFraction} min={0.3} step={0.01}
                  onChange={(v) => { setFallbackSpeciesKey('custom'); setBiomassParams(p => ({ ...p, carbonFraction: v })); }}
                  hint="Carbon per oven-dry mass, fallback only. Boreal stemwood ≈ 0.50; IPCC 2006 default 0.47." />
                <Num label="Branch vol. ±" unit="%" value={branchUncPct} min={0} step={5}
                  onChange={(v) => setBiomassParams(p => ({ ...p, branchUncFraction: v / 100 }))}
                  hint="Uncertainty of branch volume, for every tree: a branch model is noisier than the stem." />
              </Disclosure>
              {speciesMix.length > 0 && (
                <div className="flex flex-col gap-0.5">
                  <span className="text-[12px]" style={{ color: 'var(--text-dim)' }}>Species mix</span>
                  {speciesMix.map(s => (
                    <div key={s.key} className="flex items-center justify-between text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
                      <span>{s.label}</span>
                      <span className="mono tnum" style={{ color: 'var(--text)' }}>{s.count}</span>
                    </div>
                  ))}
                </div>
              )}
              {speciesBiomass && speciesBiomass.fallbackCount > 0 && (
                <Warn>
                  {speciesBiomass.fallbackCount} of {qsm.size} tree{qsm.size === 1 ? '' : 's'} {speciesBiomass.fallbackCount === 1 ? 'has' : 'have'} no
                  species and {speciesBiomass.fallbackCount === 1 ? 'uses' : 'use'} the {fallbackLabel} density. Set the species in Tree review for a species-aware estimate.
                </Warn>
              )}
              <NextStep>The totals are in the cards on the right; the settings are shared with the Report panel.</NextStep>
            </Section>
          ) : (
            <Section title="4 · Biomass and carbon">
              <Note>Appears once the stems are modelled (step 3).</Note>
            </Section>
          )}
        </aside>

        {/* Right — summary + table. */}
        <main className="flex-1 min-w-0 flex flex-col p-4 gap-3 overflow-hidden">
          {summary && (
            <div className="grid grid-cols-5 gap-2.5 shrink-0">
              <Stat label="Trees" value={summary.n.toLocaleString()} />
              <Stat label="Mean height" value={fmt(summary.meanHeight, 1)} unit="m" />
              <Stat label="Mean DBH" value={fmt(summary.meanDbh * 100, 1)} unit="cm" sub={`${summary.withDbh}/${summary.n} fit`} />
              <Stat label="Mean crown ⌀" value={fmt(summary.meanCrown, 1)} unit="m" />
              <Stat label="Σ basal area" value={fmt(summary.totalBasal, 2)} unit="m²" />
            </div>
          )}
          {biomassTotals && qsmTotal != null && (
            <div className="grid grid-cols-5 gap-2.5 shrink-0">
              <Stat label="Σ stem vol" value={fmt(qsmTotal, 2)} unit="m³" />
              <Stat label="Σ biomass" value={scaleMassVal(biomassTotals.biomass)} unit={scaleMassUnit(biomassTotals.biomass)} sub={`±${scaleMassVal(1.96 * biomassTotals.biomassStd)} ${scaleMassUnit(biomassTotals.biomass)}`} />
              <Stat label="Σ carbon" value={scaleMassVal(biomassTotals.carbon)} unit={scaleMassUnit(biomassTotals.carbon)} />
              <Stat label="Σ CO₂e" value={scaleMassVal(biomassTotals.co2e)} unit={scaleMassUnit(biomassTotals.co2e)} sub={`±${scaleMassVal(1.96 * biomassTotals.co2eStd)} (95 % CI)`} />
              {/* Prominent by design: a plot where almost every tree fell
                  back to the default species must not read as a real
                  species-aware result, so this sits right next to the
                  headline totals, not buried in the aside. */}
              <Stat
                label="Fallback trees"
                value={`${speciesBiomass?.fallbackCount ?? 0}`}
                unit={`/ ${qsm?.size ?? 0}`}
                sub={speciesMix.length > 0 ? `${speciesMix.length} species assigned` : 'no species assigned'}
                warn={(speciesBiomass?.fallbackCount ?? 0) > 0}
              />
            </div>
          )}

          <div className="flex-1 min-h-0 panel rounded-xl overflow-hidden flex flex-col">
            <div className="flex items-center gap-3 px-4 py-2.5 hairline-b shrink-0">
              <span className="text-[12.5px] font-semibold shrink-0" style={{ color: 'var(--text)' }}>{sorted ? `${sorted.length.toLocaleString()} trees` : 'Trees'}</span>
              {sorted && sorted.length > 0 && <span className="text-[11px] truncate" style={{ color: 'var(--text-mute)' }}>{tableHint}</span>}
              <div className="flex-1" />
              {where === 'csv' && status && <span className="text-[11.5px] truncate min-w-0" style={{ color: 'var(--accent)', maxWidth: 420 }} title={status}>✓ {status}</span>}
              {where === 'csv' && error && <span className="text-[11.5px] truncate min-w-0" style={{ color: 'var(--danger, #e0506b)', maxWidth: 420 }} title={error}>{error}</span>}
              <button
                className="btn !h-8 !px-3 text-[12px] shrink-0"
                disabled={!sorted || sorted.length === 0 || !desktop?.saveCsvDialog}
                onClick={exportCsv}
                title="Write the table, in its current order, one row per tree, to a CSV file"
              >
                Export CSV…
              </button>
            </div>

            {!sorted ? (
              <div className="flex-1 flex items-center justify-center text-[12.5px] px-6 text-center" style={{ color: 'var(--text-mute)', lineHeight: 1.6 }}>
                {running ? 'Measuring every tree…' : 'Pick a dataset and press Measure the trees: every tree\'s height, DBH, basal area and crown appear here. Classify the ground and segment the trees in the Editor first.'}
              </div>
            ) : sorted.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-[12.5px] px-6 text-center" style={{ color: 'var(--text-mute)' }}>
                No segmented trees found. Segment the trees in the Editor (Auto-segment, Tree review) first.
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-auto scroll-thin">
                <table className="w-full border-collapse">
                  <thead className="sticky top-0 z-10" style={{ background: 'var(--bg)' }}>
                    <tr>
                      <Th label="Tree" k="treeId" sort={sort} onSort={toggleSort} left />
                      <Th label="Height" unit="m" k="height" sort={sort} onSort={toggleSort} />
                      <Th label="DBH" unit="cm" k="dbh" sort={sort} onSort={toggleSort} />
                      <Th label="Basal" unit="m²" k="basalArea" sort={sort} onSort={toggleSort} />
                      <Th label="Crown" unit="m²" k="crownArea" sort={sort} onSort={toggleSort} />
                      <Th label="Crown ⌀" unit="m" k="crownDiameter" sort={sort} onSort={toggleSort} />
                      <Th label="Points" k="count" sort={sort} onSort={toggleSort} />
                      {stems && <PlainTh label="Stem inliers" title="Bark points the refined stem fit rests on" />}
                      {qsm && (
                        <>
                          <PlainTh label="Stem vol m³" />
                          <PlainTh label="± 95 % CI" title="95 % confidence half-width on stem volume (= 1.96·σ from per-slice RMSE / √n)." />
                          {hasBranches && (
                            <>
                              <PlainTh label="Branch m³" title="Sum of primary-branch cylinder volumes (m³)." />
                              <PlainTh label="Total m³" title="Stem + branch (m³)." />
                            </>
                          )}
                          <PlainTh label="Conf." title="How completely the stem was seen: radius-weighted mean angular coverage across slices. 100 % = fully encircled." />
                          <PlainTh label="Biomass" title="Above-stump woody biomass = density × (stem + branch volume)." />
                          <PlainTh label="CO₂e" title="CO₂-equivalent = biomass × carbon fraction × 44/12." />
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map(t => {
                      const [r, g, b] = treeIdColor(t.treeId);
                      const f = stems?.get(t.treeId);
                      const refined = t.dbhSource === 'stemFit' && !!f && Number.isFinite(f.dbh);
                      const q = qsm?.get(t.treeId);
                      const taperOpen = expandedTaperId === t.treeId && !!q;
                      // 7 base cols + optional stem-inliers + QSM block
                      // (stem vol, ±CI, conf, biomass, co2e = 5, plus
                      // branch + total when branches present = 2).
                      const colSpan = 7 + (stems ? 1 : 0) + (qsm ? 5 + (hasBranches ? 2 : 0) : 0);
                      return (
                        <Fragment key={t.treeId}>
                        <tr
                          className="hairline-b"
                          style={{
                            borderColor: 'var(--wash-2)',
                            cursor: q ? 'pointer' : 'default',
                            background: taperOpen ? 'color-mix(in oklch, var(--accent) 6%, transparent)' : undefined,
                          }}
                          onClick={() => q && setExpandedTaperId(taperOpen ? null : t.treeId)}
                          title={q ? 'Click to show or hide the stem taper' : undefined}
                        >
                          <td className="px-3 py-1.5">
                            <span className="flex items-center gap-2">
                              <span style={{ width: 9, height: 9, borderRadius: 2, background: `rgb(${r},${g},${b})`, boxShadow: '0 0 0 1px rgba(255,255,255,0.15)', flexShrink: 0 }} />
                              <span className="mono text-[11.5px]" style={{ color: 'var(--text)' }}>{t.treeId}</span>
                            </span>
                          </td>
                          <Td>{fmt(t.height, 1)}</Td>
                          <td className="px-3 py-1.5 text-right mono text-[11.5px] tnum" style={{ color: 'var(--text-dim)' }}>
                            {Number.isFinite(t.dbh) ? (
                              <span className="inline-flex items-center gap-1 justify-end">
                                {refined && <span title={`Refined by the stem fit (RANSAC) · RMSE ${f!.rmse.toFixed(3)} m`} style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent)' }} />}
                                {fmt(t.dbh * 100, 1)}
                              </span>
                            ) : t.dbhSource === 'rejected' && Number.isFinite(t.dbhRejected) ? (
                              <span title={`Not a stem: the ${fmt((t.dbhRejected as number) * 100, 0)} cm circle at breast height is too thick for the tree's height and its crown, so it is left out of every diameter and basal-area figure (QC flags: DBH not a stem)`}
                                style={{ color: 'var(--warn, #e6c068)' }}>not a stem</span>
                            ) : <Dash />}
                          </td>
                          <Td>{Number.isFinite(t.basalArea) ? fmt(t.basalArea, 3) : <Dash />}</Td>
                          <Td>{fmt(t.crownArea, 1)}</Td>
                          <Td>{fmt(t.crownDiameter, 1)}</Td>
                          <Td muted>{t.count.toLocaleString()}</Td>
                          {stems && <Td muted>{refined ? f!.inlierCount.toLocaleString() : <Dash />}</Td>}
                          {qsm && (
                            <>
                              <Td>{q && Number.isFinite(q.stemVolume) ? fmt(q.stemVolume, 3) : <Dash />}</Td>
                              <td className="px-3 py-1.5 text-right mono text-[11.5px] tnum" style={{ color: 'var(--text-mute)' }} title={q ? `σ ${q.stemVolumeStd.toFixed(4)} m³ · 95 % CI ± ${q.stemVolumeCi95.toFixed(4)} m³` : undefined}>
                                {q && q.stemVolumeCi95 > 0 ? `± ${q.stemVolumeCi95.toFixed(3)}` : <Dash />}
                              </td>
                              {hasBranches && (
                                <>
                                  <td className="px-3 py-1.5 text-right mono text-[11.5px] tnum" style={{ color: 'var(--text-dim)' }} title={q ? `${q.branchCount} branches` : undefined}>
                                    {q && q.branchCount > 0 ? fmt(q.branchVolume, 3) : <Dash />}
                                  </td>
                                  <td className="px-3 py-1.5 text-right mono text-[11.5px] tnum" style={{ color: 'var(--text)' }}>
                                    {q && Number.isFinite(q.totalVolume) ? fmt(q.totalVolume, 3) : <Dash />}
                                  </td>
                                </>
                              )}
                              <td className="px-3 py-1.5 text-right mono text-[11.5px] tnum" style={{ color: q ? confColor(q.confidence) : 'var(--text-mute)' }} title={q ? `${q.acceptedSlices} accepted · ${q.rejectedSlices} rejected · ${(q.completeness * 100).toFixed(0)}% height coverage` : undefined}>
                                {q ? `${(q.confidence * 100).toFixed(0)}%` : <Dash />}
                              </td>
                              {(() => {
                                const bm = biomass?.get(t.treeId);
                                return (
                                  <>
                                    <td className="px-3 py-1.5 text-right mono text-[11.5px] tnum" style={{ color: 'var(--text-dim)' }} title={bm ? `±${fmtMass(1.96 * bm.biomassStd)} (95 % CI)` : undefined}>
                                      {bm ? fmtMass(bm.biomass) : <Dash />}
                                    </td>
                                    <td className="px-3 py-1.5 text-right mono text-[11.5px] tnum" style={{ color: 'var(--text-dim)' }} title={bm ? `±${fmtMass(1.96 * bm.co2eStd)} (95 % CI)` : undefined}>
                                      {bm ? fmtMass(bm.co2e) : <Dash />}
                                    </td>
                                  </>
                                );
                              })()}
                            </>
                          )}
                        </tr>
                        {taperOpen && q && (
                          <tr>
                            <td colSpan={colSpan} style={{ background: 'var(--wash-1)', padding: '12px 16px', borderBottom: '1px solid var(--line)' }}>
                              <TreeTaperSparkline tree={q} />
                            </td>
                          </tr>
                        )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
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

function Stat({ label, value, unit, sub, warn }: { label: string; value: string; unit?: string; sub?: string; warn?: boolean }) {
  const warnColor = 'var(--warn, #e6c068)';
  return (
    <div className="panel rounded-lg px-3 py-2.5 min-w-0" style={warn ? { borderColor: 'color-mix(in oklch, #e6c068 45%, transparent)' } : undefined}>
      <div className="text-[11.5px] truncate" style={{ color: 'var(--text-mute)' }}>{label}</div>
      <div className="flex items-baseline gap-1 mt-0.5">
        <span className="text-[18px] font-semibold tnum" style={{ color: warn ? warnColor : 'var(--text)' }}>{value}</span>
        {unit && <span className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>{unit}</span>}
      </div>
      {sub && <div className="text-[11px] mt-0.5 truncate" style={{ color: warn ? warnColor : 'var(--text-mute)' }} title={sub}>{sub}</div>}
    </div>
  );
}

function Th({ label, unit, k, sort, onSort, left }: { label: string; unit?: string; k: SortKey; sort: { key: SortKey; dir: 1 | -1 }; onSort: (k: SortKey) => void; left?: boolean }) {
  const active = sort.key === k;
  return (
    <th
      className={`px-3 py-2 ${left ? 'text-left' : 'text-right'} cursor-pointer select-none`}
      style={{ borderBottom: '1px solid var(--line)', whiteSpace: 'nowrap' }}
      onClick={() => onSort(k)}
      title="Sort by this column; again to reverse"
    >
      <span className="inline-flex items-center gap-1 text-[11.5px] font-medium" style={{ color: active ? 'var(--accent)' : 'var(--text-dim)' }}>
        {label}{unit && <span style={{ opacity: 0.7, fontWeight: 400 }}>({unit})</span>}
        <span style={{ width: 8, opacity: active ? 1 : 0.25 }}>{active ? (sort.dir === 1 ? '▲' : '▼') : '↕'}</span>
      </span>
    </th>
  );
}

/** A column heading that does not sort. */
function PlainTh({ label, title }: { label: string; title?: string }) {
  return (
    <th className="px-3 py-2 text-right" style={{ borderBottom: '1px solid var(--line)', whiteSpace: 'nowrap' }} title={title}>
      <span className="text-[11.5px] font-medium" style={{ color: 'var(--text-dim)' }}>{label}</span>
    </th>
  );
}

function Td({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return <td className="px-3 py-1.5 text-right mono text-[11.5px] tnum" style={{ color: muted ? 'var(--text-mute)' : 'var(--text-dim)' }}>{children}</td>;
}

function Dash() { return <span style={{ color: 'var(--text-mute)' }}>—</span>; }

// Confidence colour ramp for the QSM angular-coverage column. Green
// when the stem was almost fully encircled (≥ 0.80), yellow for
// partial coverage (0.55–0.80), red for one-sided / heavily occluded.
function confColor(c: number): string {
  if (!Number.isFinite(c)) return 'var(--text-mute)';
  if (c >= 0.80) return 'var(--accent)';
  if (c >= 0.55) return '#e6c068';
  return '#ffb4be';
}

function fmt(n: number, dp: number): string {
  if (!Number.isFinite(n)) return '—';
  return n.toFixed(dp);
}
// Mass in kg, auto-scaled to t above 1000 kg for readability.
function fmtMass(kg: number): string {
  if (!Number.isFinite(kg)) return '—';
  if (Math.abs(kg) >= 1000) return `${(kg / 1000).toFixed(2)} t`;
  return `${kg.toFixed(1)} kg`;
}
// Split value + unit for the Stat cards (which take them separately).
function scaleMassUnit(kg: number): string { return Math.abs(kg) >= 1000 ? 't' : 'kg'; }
function scaleMassVal(kg: number): string {
  if (!Number.isFinite(kg)) return '—';
  return Math.abs(kg) >= 1000 ? (kg / 1000).toFixed(2) : kg.toFixed(1);
}

function formatPts(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(n);
}

function MetricsIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  );
}
