// Edge-corrected per-hectare plot statistics.
//
// Extracted from PlotBoundaryPanel so the arithmetic can be tested on a
// plot whose answers are known. The panel keeps the UI.
//
// Every figure here is a sum over trees divided by the plot area, so it
// follows the same rule the growth summary does: a ratio is only
// meaningful over the trees that have BOTH of the things being divided.

import type { TreeMetric, TreeQsm, QsmResult, StemFit } from '../persistence/octreeReader';
import type { PlotBoundary, EdgeCorrection } from '../components/shell/OctreeShellContext';
import { plotAreaHa, stemCentreInside, treeWeight } from '../utils/plotBoundary';

export interface PlotStats {
  areaHa: number;
  /** Σ inclusion weights — the edge-corrected stem count. */
  nWeighted: number;
  nFullyIn: number;
  nPartial: number;
  nOut: number;
  stemsPerHa: number;
  basalAreaPerHa: number;
  /** Basal-area weighted mean height (Lorey's H), over the trees that
   *  have both a diameter and a height. NaN when none do. */
  loreyMeanHeight: number;
  /** Trees inside the plot with a diameter but no usable height, so they
   *  are not in Lorey's mean. A tree with no ground beneath it reports a
   *  height of 0, which is not a short tree — it is an unmeasured one. */
  nNoHeight: number;
  stemVolumePerHa: number;
  stemVolumeCi95PerHa: number;
  hasQsm: boolean;
  insideRows: Array<{ tree: TreeMetric; weight: number }>;
}

export function computePlotStats(
  metrics: TreeMetric[],
  plotBoundary: PlotBoundary,
  edge: EdgeCorrection,
  halfcountBuffer: number,
  qsm: QsmResult | null,
): PlotStats {
  const areaHa = plotAreaHa(plotBoundary);
  const qsmMap: Map<number, TreeQsm> | null =
    qsm ? new Map(qsm.trees.map(t => [t.treeId, t])) : null;

  let nWeighted = 0;
  let baSum = 0;
  // Lorey's mean height is Σ(g·h) / Σ(g), and both sums must run over
  // the SAME trees. They did not: a tree with a diameter but no height
  // was added to the denominator and not the numerator, so it pulled the
  // mean down as if it were a tree of height zero. `height` comes back
  // as 0 for a tree with no ground surface beneath it, so this is not an
  // exotic case — and one tree in four is enough to understate the
  // figure by a quarter.
  let baWeightedH = 0;
  let baWithHeight = 0;
  let nNoHeight = 0;
  let stemVolSum = 0;
  let stemVolVar = 0;
  let nFullyIn = 0;
  let nPartial = 0;
  let nOut = 0;
  const insideRows: Array<{ tree: TreeMetric; weight: number }> = [];

  for (const t of metrics) {
    if (!Number.isFinite(t.x) || !Number.isFinite(t.y)) { nOut++; continue; }
    const w = treeWeight([t.x, t.y], t.crownArea, plotBoundary, edge, halfcountBuffer);
    if (w === 0) { nOut++; continue; }
    if (w === 1) nFullyIn++; else nPartial++;
    insideRows.push({ tree: t, weight: w });
    nWeighted += w;

    if (Number.isFinite(t.dbh) && t.dbh > 0) {
      const ba = Math.PI * (t.dbh * 0.5) ** 2;
      baSum += w * ba;
      if (Number.isFinite(t.height) && t.height > 0) {
        baWeightedH += w * ba * t.height;
        baWithHeight += w * ba;
      } else {
        nNoHeight++;
      }
    }

    const q = qsmMap?.get(t.treeId);
    if (q) {
      stemVolSum += w * q.stemVolume;
      const ci = Number.isFinite(q.stemVolumeCi95) ? q.stemVolumeCi95 : 0;
      // Independent trees in quadrature; the weight squares out too.
      // Combining 95 % half-widths this way is the same as combining
      // the σ they scale from — the 1.96 factors out of the sum.
      stemVolVar += (w * ci) ** 2;
    }
  }

  const perHa = Math.max(areaHa, 1e-6);
  return {
    areaHa,
    nWeighted,
    nFullyIn, nPartial, nOut,
    stemsPerHa: nWeighted / perHa,
    basalAreaPerHa: baSum / perHa,
    loreyMeanHeight: baWithHeight > 0 ? baWeightedH / baWithHeight : NaN,
    nNoHeight,
    stemVolumePerHa: stemVolSum / perHa,
    stemVolumeCi95PerHa: Math.sqrt(stemVolVar) / perHa,
    hasQsm: qsm !== null,
    insideRows,
  };
}

/** Each in-plot tree's inclusion weight, by tree id — what
 *  computePlotStats counted it as. A tree absent from the map is outside
 *  the plot. For callers that weight a per-tree quantity of their own
 *  (biomass, a thinning plan) the same way the panel weights basal area. */
export function inclusionWeights(stats: PlotStats): Map<number, number> {
  return new Map(stats.insideRows.map(r => [r.tree.treeId, r.weight]));
}

/** The plot area to use when no boundary is set: the rectangle around
 *  the positioned stems, in hectares, never below 0.0025 ha (25 m²) so a
 *  plot of one or two trees cannot divide by almost nothing. A rough
 *  figure that overstates any plot that is not a rectangle, and every
 *  caller says so beside the numbers it produces. */
export function estimatedPlotAreaHa(points: ReadonlyArray<{ x: number; y: number }>): number | null {
  const xs = points.map(t => t.x).filter(Number.isFinite);
  const ys = points.map(t => t.y).filter(Number.isFinite);
  if (xs.length === 0 || ys.length === 0) return null;
  const span = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
  return Math.max(0.0025, span / 10000);
}

/** Trees per hectare the dominant height averages. */
export const TOP_HEIGHT_STEMS_PER_HA = 100;

/** How every screen names the dominant height's basis, so the Inventory
 *  tab, the Density metrics panel and the report cannot describe one
 *  figure three ways. */
export const DOMINANT_HEIGHT_BASIS = '100 thickest/ha';

export interface TopHeight {
  /** Mean height of the trees taken, m. NaN when there were none. */
  value: number;
  /** How many trees it averages. */
  count: number;
  /** How many the definition asks for: 100 per hectare of plot. Larger
   *  than `count` when the plot has fewer measured trees than that. */
  target: number;
}

/** Dominant height, as forestry defines top height: the mean height of
 *  the 100 thickest trees per hectare — n = round(100 × plot area in ha),
 *  at least 1 — over the trees with both a diameter and a height.
 *
 *  One definition, because there were two: the Inventory tab averaged
 *  the tallest 20 % of the trees and the Density metrics panel and the
 *  report the tallest 10 %, so one plot had two dominant heights on two
 *  screens. A share of the tree count is not top height either: it moves
 *  with stand density, where 100 per hectare is a fixed sample of the
 *  largest trees whatever the stocking.
 *
 *  With a boundary, only trees whose stem centre is inside it are
 *  candidates — the thickest trees of the plot, not of the cloud around
 *  it. The area is whatever the caller divides its per-hectare figures
 *  by, so the count follows the same area basis. */
export function topHeight(
  metrics: TreeMetric[],
  areaHa: number,
  boundary: PlotBoundary | null = null,
): TopHeight {
  if (!(Number.isFinite(areaHa) && areaHa > 0)) return { value: NaN, count: 0, target: 0 };
  const target = Math.max(1, Math.round(TOP_HEIGHT_STEMS_PER_HA * areaHa));
  const candidates = metrics.filter(t =>
    Number.isFinite(t.dbh) && t.dbh > 0 && Number.isFinite(t.height) && t.height > 0
    && (!boundary || (Number.isFinite(t.x) && Number.isFinite(t.y) && stemCentreInside([t.x, t.y], boundary))));
  // Thickest first; the id settles equal diameters, so the same plot
  // always takes the same trees.
  candidates.sort((a, b) => (b.dbh - a.dbh) || (a.treeId - b.treeId));
  const taken = candidates.slice(0, target);
  if (taken.length === 0) return { value: NaN, count: 0, target };
  return { value: taken.reduce((s, t) => s + t.height, 0) / taken.length, count: taken.length, target };
}

/** "mean of the 4 thickest (100/ha)", or "… 3 of 4 thickest …" when the
 *  plot has fewer measured trees than the definition asks for. */
export function topHeightNote(t: TopHeight): string {
  if (t.count === 0) return `no tree with a diameter and a height · ${DOMINANT_HEIGHT_BASIS}`;
  const n = t.count < t.target ? `${t.count} of ${t.target}` : `${t.count}`;
  return `mean of ${n} trees · ${DOMINANT_HEIGHT_BASIS}`;
}

/** Plot-level tree statistics, with each figure taken over the trees
 *  that have what IT needs.
 *
 *  Shared because this was computed independently in three places — the
 *  report, the Density Metrics panel and the Plot Boundary panel — and
 *  they disagreed. Two of them filtered to trees having BOTH a diameter
 *  and a height before summing basal area, which is measured from the
 *  diameter alone, so a tree with no ground beneath it (height 0, which
 *  means unmeasured, not short) vanished from the stem count and the
 *  basal area of a plot it is plainly standing in.
 *
 *  This is the unweighted core. `computePlotStats` builds the
 *  edge-corrected per-hectare figures on the same rules. */
export interface TreeStats {
  /** Every tree. A tree is a tree whether or not every attribute could
   *  be measured on it. */
  treeCount: number;
  nWithDbh: number;
  nWithHeight: number;
  /** Σ basal area over the trees that have a diameter (m²). */
  basalAreaTotal: number;
  /** Basal-area weighted mean height over the trees that have both. */
  loreyMeanHeight: number;
  /** Mean height of the 100 thickest trees per hectare — `topHeight`. */
  dominantHeight: number;
  /** How many trees the dominant height averages… */
  topNCount: number;
  /** …and how many the plot area asks for. */
  topNTarget: number;
}

const basalArea = (dbh: number) => Math.PI * (dbh * 0.5) ** 2;

/** `areaHa` is the area the caller's per-hectare figures divide by and
 *  `boundary` the plot boundary when that area is one: the dominant
 *  height takes its tree count from them (see `topHeight`). */
export function treeStats(
  metrics: TreeMetric[],
  areaHa: number,
  boundary: PlotBoundary | null = null,
): TreeStats {
  const withDbh = metrics.filter(t => Number.isFinite(t.dbh) && t.dbh > 0);
  const withHeight = metrics.filter(t => Number.isFinite(t.height) && t.height > 0);
  const withBoth = metrics.filter(t =>
    Number.isFinite(t.dbh) && t.dbh > 0 && Number.isFinite(t.height) && t.height > 0
  );

  const basalAreaTotal = withDbh.reduce((a, t) => a + basalArea(t.dbh), 0);
  const baBoth = withBoth.reduce((a, t) => a + basalArea(t.dbh), 0);
  const baWeightedH = withBoth.reduce((a, t) => a + basalArea(t.dbh) * t.height, 0);

  const dominant = topHeight(metrics, areaHa, boundary);

  return {
    treeCount: metrics.length,
    nWithDbh: withDbh.length,
    nWithHeight: withHeight.length,
    basalAreaTotal,
    loreyMeanHeight: baBoth > 0 ? baWeightedH / baBoth : NaN,
    dominantHeight: dominant.value,
    topNCount: dominant.count,
    topNTarget: dominant.target,
  };
}

/** Fold the RANSAC stem fits onto the metrics rows: where a fit
 *  succeeded, its diameter and the basal area derived from it replace
 *  the algebraic estimate. And a diameter that cannot be a stem
 *  (`dbhImplausible`) is used by nothing: the fit's falls back to the
 *  algebraic one, and when that cannot be a stem either the tree has no
 *  diameter and no basal area, marked 'rejected' — run for every row,
 *  with or without fits.
 *
 *  Shared because it was not. The merge lived inside the Metrics table
 *  and nowhere else, so the refinement the user explicitly runs improved
 *  that one table — until they navigated away, since the fits were never
 *  persisted either — while the report, the per-hectare figures, the
 *  biomass and every export went on using the algebraic diameter this
 *  fit exists to replace. Two screens showed two diameters for one tree,
 *  and DBH is squared into basal area, so everything downstream
 *  inherited the difference. */
export function mergeStemFits(
  metrics: TreeMetric[],
  stems: Map<number, StemFit> | null,
): TreeMetric[] {
  const out = metrics.map(t => {
    const f = stems?.get(t.treeId);
    const fitted = !!f && Number.isFinite(f.dbh) && f.dbh > 0;
    const plausible = (d: number) => !dbhImplausible(d, t.height, t.crownDiameter);
    if (f && fitted && plausible(f.dbh)) {
      return {
        ...t,
        dbh: f.dbh,
        basalArea: Math.PI * (f.dbh * 0.5) ** 2,
        dbhSource: 'stemFit' as const,
      };
    }
    const algebraic = Number.isFinite(t.dbh) && t.dbh > 0 ? t.dbh : null;
    if ((!fitted && algebraic === null) || (algebraic !== null && plausible(algebraic))) return t;
    return {
      ...t,
      dbh: NaN,
      basalArea: NaN,
      dbhSource: 'rejected' as const,
      dbhRejected: f && fitted ? f.dbh : (algebraic as number),
    };
  });
  // Nothing changed: the same array, so what is memoised on it stays.
  return out.every((r, i) => r === metrics[i]) ? metrics : out;
}

/** Above this many centimetres of breast-height diameter per metre of
 *  height a stem is atypically thick (the slenderness check's bound) … */
export const DBH_REJECT_CM_PER_M = 4.0;
/** … and with a crown under this many times its diameter across, it is
 *  not a stem. */
export const DBH_REJECT_CROWN_TIMES = 5.0;

/** A breast-height diameter that cannot be a stem: thicker than 4 cm per
 *  metre of the tree's height AND wider than a fifth of the crown above
 *  it. Either alone happens in a real stand — a short tree with a thick
 *  butt, an old open-grown tree — but not both: on a laser plot the two
 *  together are a circle drawn at 1.3 m around branches, a shrub or
 *  several stems. A tree without a height or a crown is not judged.
 *  The same rule as `dbh_implausible` in src-tauri/src/ops/qc.rs. */
export function dbhImplausible(dbh: number, height: number, crownDiameter: number): boolean {
  return Number.isFinite(dbh) && dbh > 0 && Number.isFinite(height) && height > 0
    && Number.isFinite(crownDiameter) && crownDiameter > 0
    && (dbh * 100) / height > 4.0 && crownDiameter < dbh * 5.0;
}

/** How many of these rows carry a RANSAC-refined diameter. For panels to
 *  say so beside the numbers: a diameter is a fact about a tree AND how
 *  it was measured, and a table mixing two measurements without saying
 *  which is which is showing half of each. */
export function countRefined(metrics: TreeMetric[]): number {
  return metrics.reduce((n, t) => n + (t.dbhSource === 'stemFit' ? 1 : 0), 0);
}
