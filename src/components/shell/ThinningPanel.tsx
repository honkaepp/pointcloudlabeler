// Thinning simulator — harvennuksen simulaatio.
//
// Set a target post-thinning basal area (m²/ha) and the panel decides
// which trees to remove and where the strip roads run. The simulation
// is purely advisory — no on-disk edits happen, the user can click an
// individual removed tree to isolate it in the viewport, or export
// the full removed-tree list as CSV to drive a harvester plan or a
// manual review.
//
// The algorithm lives in metrics/thinning.ts (Finnish/Nordic practice:
// strip roads, forced corridor removal, boom-reach candidates, weighted
// scoring, greedy removal to a target basal area). This file is the
// panel around it — controls, plan-view canvas, stats card, CSV.
//
// What the panel owes the user beyond the numbers: which stems the
// arithmetic could not include, where the removed volume came from, and
// when a selected strategy has no input to work with. A harvest plan
// that quietly omits a tree is worse than one that says it cannot
// measure it.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import type { QsmResult, TreeMetric } from '../../persistence/octreeReader';
import { useProject } from '../../context/ProjectContext';
import { plotAreaHa as boundaryAreaHa } from '../../utils/plotBoundary';
import { loadTreeMetrics } from '../../metrics/loadMetrics';
import {
  buildTrees, simulate, distToNearestRoad, LEAN_DEFECT_FROM_DEG, LEAN_DEFECT_FULL_DEG,
  type Strategy, type Tree, type Plan,
} from '../../metrics/thinning';
import { computePlotStats, estimatedPlotAreaHa, inclusionWeights } from '../../metrics/plotStats';
import { useEdgeSetting, edgeCorrectionLabel } from '../../metrics/edgeCorrection';
import { describeVolumeSources } from '../../metrics/volumeFunctions';
import { SPECIES_DENSITIES } from '../../metrics/biomass';
import { csvNum } from '../../io/csv';
import { getCurrency } from '../../metrics/currency';
import { DEFAULT_METRIC_PARAMS } from '../../metrics/params';
import { useCachedTreeMetrics } from '../../metrics/useCachedTreeMetrics';
import { saveCsvFile } from '../../io/saveDownload';
import { Btn, Choice, Disclosure, Err, Labeled, Lead, MethodList, Note, Num, RunButton, Section, Warn } from './panelUi';
import { ColourKey, CurrencyField, ListBox, PlotAreaField, Slider, Stat, measureError, useStageProgress } from './analyseParts';

interface Desktop {
  octreeReadQsm?: (dir: string) => Promise<QsmResult | null>;
  octreeReadSpecies?: (dir: string) => Promise<string>;
  octreeTreeSummary?: (dir: string) => Promise<{ treeId: number; count: number; bboxMin: [number, number, number]; bboxMax: [number, number, number] }[]>;
  octreeTreeMetrics?: (dir: string, params: { crownCell: number; bhLow: number; bhHigh: number; dtmCell: number }) => Promise<TreeMetric[]>;
}

// --- Panel --------------------------------------------------------------

export default function ThinningPanel() {
  const { octree, api, setFilters, plotBoundary } = useOctreeShell();
  const { project } = useProject();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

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
  const [qsm, setQsm] = useState<QsmResult | null>(null);
  const [bboxes, setBboxes] = useState<Map<number, { min: [number, number, number]; max: [number, number, number] }> | null>(null);
  const [loading, setLoading] = useState(false);
  const [computing, setComputing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tuning.
  const [targetBa, setTargetBa] = useState(18);          // m²/ha
  const [plotArea, setPlotArea] = useState<number | null>(null); // ha — auto unless overridden
  const [autoArea, setAutoArea] = useState(true);
  const [heading, setHeading] = useState(0);             // road heading, degrees
  const [roadSpacing, setRoadSpacing] = useState(20);    // m
  const [roadWidth, setRoadWidth] = useState(4);         // m
  const [boomReach, setBoomReach] = useState(10);        // m
  const [strategy, setStrategy] = useState<Strategy>('low');
  const [pricePerM3, setPricePerM3] = useState(35);      // mixed unit price for the revenue estimate
  // Whose money — see metrics/currency.ts. Shared with the Bucking
  // panel and the report so one plot cannot quote two currencies.
  const [currency, setCurrencyState] = useState<string>(() => getCurrency());
  // Per-tree species (species.json) unlocks the national volume
  // function; without it every tree gets the constant form factor.
  const [speciesByTree, setSpeciesByTree] = useState<Map<number, string>>(new Map());
  const [defaultSpecies, setDefaultSpecies] = useState<string>('pine');

  // Initial load + on-octree-change.
  const refresh = useCallback(async () => {
    if (!project?.folder || !octree?.dir) { setMetrics(null); setQsm(null); setBboxes(null); return; }
    setLoading(true); setError(null);
    try {
      if (desktop?.octreeReadQsm) setQsm(await desktop.octreeReadQsm(octree.dir));
      if (desktop?.octreeReadSpecies) {
        try {
          const obj = JSON.parse(await desktop.octreeReadSpecies(octree.dir)) as Record<string, string>;
          const m = new Map<number, string>();
          for (const [k, v] of Object.entries(obj)) {
            const id = parseInt(k, 10);
            if (Number.isFinite(id) && typeof v === 'string' && v) m.set(id, v);
          }
          setSpeciesByTree(m);
        } catch { setSpeciesByTree(new Map()); }
      }
      if (desktop?.octreeTreeSummary) {
        const list = await desktop.octreeTreeSummary(octree.dir);
        const m = new Map<number, { min: [number, number, number]; max: [number, number, number] }>();
        for (const r of list) m.set(r.treeId, { min: r.bboxMin, max: r.bboxMax });
        setBboxes(m);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [project?.folder, octree?.dir, desktop]);
  useEffect(() => { void refresh(); }, [refresh]);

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
  // Auto-load on open. Not forced: with the plot already measured by any
  // other panel this returns from the shared cache without touching the
  // cloud, and only an unmeasured (or edited) plot pays for a pass.
  useEffect(() => { void computeMetrics(); }, [octree?.dir]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Build the per-tree input ---
  // `treeSet` carries what had to be left out as well as what went in:
  // a stem with no fitted DBH has no basal area, so it cannot be in the
  // arithmetic — but dropping it silently made the stand basal area, the
  // removal target, the tree count and the exported harvest list all
  // quietly exclude it.
  const treeSet = useMemo(
    () => buildTrees(metrics ?? [], qsm, bboxes, speciesByTree, defaultSpecies),
    [metrics, qsm, bboxes, speciesByTree, defaultSpecies],
  );

  // Auto plot area: the defined plot boundary (a real measurement) wins
  // over the tree-bbox estimate whenever one exists — same priority the
  // Report panel uses, so the two never quote different BA/ha off the
  // same trees. Bbox stays the fallback (and the only option) when no
  // boundary is defined; the "auto" checkbox lets the user override
  // either with a typed value.
  const boundaryPlotArea = useMemo(
    () => (plotBoundary ? boundaryAreaHa(plotBoundary) : null),
    [plotBoundary],
  );
  // Auto-compute plot area from the tree bbox the first time we have
  // data, so the user has a sensible BA/ha figure on first load even
  // without a defined boundary. The same estimate the report uses.
  const autoPlotArea = useMemo(
    () => (treeSet.trees.length === 0 ? null : estimatedPlotAreaHa(treeSet.trees)),
    [treeSet],
  );
  useEffect(() => {
    if (!autoArea) return;
    if (boundaryPlotArea != null) setPlotArea(boundaryPlotArea);
    else if (autoPlotArea != null) setPlotArea(autoPlotArea);
  }, [autoArea, boundaryPlotArea, autoPlotArea]);
  // Honesty label for every per-ha figure this panel shows (Plot area
  // row + the Basal area stat line below) — plainly states whether the
  // area came from a measured boundary, a bbox guess, or a manual entry
  // instead of letting all three look equally precise.
  const edgeSetting = useEdgeSetting();
  const areaBasisLabel = useMemo(() => {
    if (!autoArea) return 'area you typed';
    return boundaryPlotArea != null
      ? `plot boundary (${edgeCorrectionLabel(edgeSetting)} edge correction)`
      : 'rectangle around the trees';
  }, [autoArea, boundaryPlotArea, edgeSetting]);

  // With the boundary's area, the plan is the plot's: trees outside the
  // boundary are left out of it, and a boundary tree counts toward the
  // basal area at the weight the Plot boundary panel's edge correction
  // gives it — its own computePlotStats, not a second copy of the maths.
  // It used to divide every segmented tree by the boundary's area, so a
  // cloud reaching past the plot read as a denser stand than it is.
  const plotWeights = useMemo(() => {
    if (!autoArea || !plotBoundary || !metrics) return null;
    return inclusionWeights(computePlotStats(metrics, plotBoundary, edgeSetting.method, edgeSetting.halfcountBuffer, null));
  }, [autoArea, plotBoundary, metrics, edgeSetting]);
  const trees = useMemo(
    () => (plotWeights ? treeSet.trees.filter(t => (plotWeights.get(t.treeId) ?? 0) > 0) : treeSet.trees),
    [treeSet, plotWeights],
  );
  const nOutsidePlot = treeSet.trees.length - trees.length;

  // --- Run the simulation ---
  const plan = useMemo<Plan | null>(() => {
    if (trees.length === 0 || !plotArea) return null;
    return simulate(trees, {
      targetBaPerHa: targetBa, plotAreaHa: plotArea, headingDeg: heading,
      roadSpacing, roadWidth, boomReach, strategy, weights: plotWeights,
    });
  }, [trees, targetBa, plotArea, heading, roadSpacing, roadWidth, boomReach, strategy, plotWeights]);

  // --- Plan-view canvas ---
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dotPx = useRef<{ x: number; y: number; r: number; treeId: number }[]>([]);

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
    if (!plan || trees.length === 0) { dotPx.current = []; return; }

    let xMin = Infinity, yMin = Infinity, xMax = -Infinity, yMax = -Infinity;
    for (const t of trees) {
      if (t.x < xMin) xMin = t.x; if (t.x > xMax) xMax = t.x;
      if (t.y < yMin) yMin = t.y; if (t.y > yMax) yMax = t.y;
    }
    const pad = Math.max(2, (xMax - xMin + yMax - yMin) * 0.04);
    xMin -= pad; yMin -= pad; xMax += pad; yMax += pad;
    const xs = (xMax - xMin) || 1, ys = (yMax - yMin) || 1;
    const s = Math.min((cssW - 24) / xs, (cssH - 24) / ys);
    const ox = 12 + (cssW - 24 - xs * s) * 0.5;
    const oy = 12 + (cssH - 24 - ys * s) * 0.5;
    const toPx = (wx: number, wy: number): [number, number] => [
      ox + (wx - xMin) * s,
      cssH - (oy + (wy - yMin) * s),
    ];

    // Plot frame.
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.strokeRect(ox - 0.5, cssH - (oy + ys * s) - 0.5, xs * s + 1, ys * s + 1);

    // Road corridors — translucent bands of width = roadWidth.
    ctx.strokeStyle = 'rgba(230,192,104,0.20)';
    ctx.lineWidth = roadWidth * s;
    for (const r of plan.roads) {
      const [p1x, p1y] = toPx(r.x1, r.y1);
      const [p2x, p2y] = toPx(r.x2, r.y2);
      ctx.beginPath();
      ctx.moveTo(p1x, p1y); ctx.lineTo(p2x, p2y);
      ctx.stroke();
    }
    // Centrelines on top.
    ctx.strokeStyle = 'rgba(230,192,104,0.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    for (const r of plan.roads) {
      const [p1x, p1y] = toPx(r.x1, r.y1);
      const [p2x, p2y] = toPx(r.x2, r.y2);
      ctx.beginPath();
      ctx.moveTo(p1x, p1y); ctx.lineTo(p2x, p2y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Tree dots: status-coloured.
    const removedSet = new Set(plan.removed.map(t => t.treeId));
    const forcedSet = new Set(plan.forced.map(t => t.treeId));
    const unreachableSet = new Set(plan.unreachable.map(t => t.treeId));
    const newDotPx: { x: number; y: number; r: number; treeId: number }[] = [];
    for (const t of trees) {
      const [px, py] = toPx(t.x, t.y);
      const r = Math.max(2.5, Math.min(6, 2.5 + t.dbh * 12));
      let fill: string;
      if (forcedSet.has(t.treeId))           fill = '#e0506b';  // in the road
      else if (removedSet.has(t.treeId))     fill = '#e0817b';  // selected for removal
      else if (unreachableSet.has(t.treeId)) fill = '#666';     // outside boom reach
      else                                   fill = '#67d391';  // kept
      ctx.fillStyle = fill;
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      newDotPx.push({ x: px, y: py, r: r + 4, treeId: t.treeId });
    }
    dotPx.current = newDotPx;
  }, [plan, trees, roadWidth]);

  const onCanvasClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    let best: { treeId: number; d2: number } | null = null;
    for (const d of dotPx.current) {
      const dx = d.x - x, dy = d.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= d.r * d.r && (!best || d2 < best.d2)) best = { treeId: d.treeId, d2 };
    }
    if (best && bboxes) {
      const bb = bboxes.get(best.treeId);
      if (bb) {
        setFilters({ isolateTreeId: best.treeId, isolateBox: [bb.min, bb.max], isolateAnchor: null });
        api?.frameBox(bb.min, bb.max);
      }
    }
  }, [bboxes, setFilters, api]);

  // --- Aggregate removal stats ---
  const stats = useMemo(() => {
    if (!plan) return null;
    // Before − after, both from the plan: weighted the same way.
    const baRemoved = plan.baBefore - plan.baAfter;
    const volRemoved = plan.removed.reduce((a, b) => a + b.volume, 0);
    const baKept = plan.baAfter;
    return {
      nTotal: trees.length,
      nForced: plan.forced.length,
      nSelected: plan.removed.length - plan.forced.length,
      nUnreach: plan.unreachable.length,
      nKept: trees.length - plan.removed.length,
      baBefore: plan.baBefore,
      baAfter: baKept,
      baRemoved,
      volRemoved,
      revenue: volRemoved * pricePerM3,
      cannotReachTarget: plan.cannotReachTarget,
    };
  }, [plan, trees, pricePerM3]);

  // Where the removed volume — and so the revenue — actually comes
  // from. A QSM volume is measured; the fallback is basal area × height
  // × 0.50, which is a guess with a price tag attached to it.
  const volumeBasisLabel = useMemo(
    () => describeVolumeSources(treeSet.volumeSources),
    [treeSet],
  );

  // --- Removed-tree CSV export ---
  const exportCsv = useCallback(() => {
    if (!plan) return;
    const lines = ['tree_id,reason,x,y,dbh_cm,height_m,ba_m2,volume_m3,volume_source,confidence'];
    const forcedSet = new Set(plan.forced.map(t => t.treeId));
    for (const t of plan.removed) {
      lines.push([
        t.treeId,
        forcedSet.has(t.treeId) ? 'road' : 'selected',
        csvNum(t.x, 2), csvNum(t.y, 2),
        csvNum(t.dbh * 100, 1),
        csvNum(t.height, 1),
        csvNum(t.ba, 4),
        csvNum(t.volume, 4),
        t.volumeSource,
        csvNum(t.confidence, 3),
      ].join(','));
    }
    void saveCsvFile(lines, 'thinning-removed.csv');
  }, [plan]);

  // --- Render ------------------------------------------------------------
  const removedSorted = useMemo(() => {
    if (!plan) return [];
    return [...plan.removed].sort((a, b) => b.dbh - a.dbh).slice(0, 200);
  }, [plan]);

  const [more, setMore] = useState(false);
  const [roadsMore, setRoadsMore] = useState(false);
  const speciesLabel = SPECIES_DENSITIES.find(sp => sp.key === defaultSpecies)?.label ?? defaultSpecies;
  const moreSummary = [
    !autoArea ? `plot area ${plotArea ?? '—'} ha` : boundaryPlotArea != null ? 'area from the plot boundary' : 'area around the trees',
    speciesLabel,
    `${pricePerM3} ${currency}/m³`,
  ].join(' · ');
  const roadsSummary = `${roadWidth} m wide · reach ${boomReach} m`;

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Plans a thinning: strip roads through the stand, then the trees to take out within the harvester's reach until
        the basal area left meets your target. Nothing in the cloud changes; the plan is to look at and export.
      </Lead>
      {error && <Err>{error}</Err>}

      {(computing || !metrics) && (
        <div className="flex flex-col gap-1.5">
          {!metrics && !computing && <Note>The trees have not been measured yet. It takes one pass over the cloud; your edits are saved first.</Note>}
          <RunButton busy={computing} disabled={!desktop?.octreeTreeMetrics || !octree?.dir} onClick={() => void computeMetrics(true)}
            label="Measure the trees" busyLabel="Measuring the trees…" pct={metricsPct} cancelStages={['metrics']}
            title="Measure every tree: position, DBH, height and lean" />
        </div>
      )}

      {treeSet.trees.length > 0 && (
        <>
          <Section title="1 · Target">
            <Slider label="Basal area to leave" value={targetBa} min={6} max={32} step={0.5}
              onChange={setTargetBa} show={`${targetBa.toFixed(1)} m²/ha`}
              title="The basal area the stand keeps after the thinning (target BA)" />
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px]" style={{ color: 'var(--text)' }}>Which trees go first</span>
              <MethodList value={strategy} onChange={setStrategy} options={STRATEGIES} />
            </div>
            <Disclosure title="More options" open={more} setOpen={setMore} summary={moreSummary}>
              <PlotAreaField value={plotArea} auto={autoArea} onAuto={setAutoArea} onChange={(v) => setPlotArea(v)}
                basis={!autoArea
                  ? 'Typed by you: every tree counts whole.'
                  : boundaryPlotArea != null
                    ? `The plot boundary's area. Trees outside it are left out of the plan; trees on its edge count with the ${edgeCorrectionLabel(edgeSetting)} edge correction.`
                    : 'The rectangle around the trees, as no plot boundary is set: every tree counts.'} />
              {/* The species decides the volume function, so it sits with
                  the price the volume is multiplied by — not with the
                  strip roads, which it has nothing to do with. */}
              <Labeled label="Species (default)" title="For trees with no species set in Tree review. Pine, spruce and birch get the Laasasenaho 1982 national volume function; anything else the constant form factor.">
                <Choice value={defaultSpecies} onChange={setDefaultSpecies} options={SPECIES_DENSITIES.map(sp => [sp.key, sp.label] as [string, string])} />
              </Labeled>
              <Num label="Price per m³" unit={currency} value={pricePerM3} min={0} step={1} onChange={setPricePerM3}
                hint="One mixed-grade price, for the revenue estimate. Stem bucking splits the value by assortment." />
              <CurrencyField value={currency} onChange={setCurrencyState} />
            </Disclosure>
          </Section>

          <Section title="2 · Strip roads" sub="the harvester's trails">
            <Slider label="Heading" value={heading} min={0} max={180} step={5}
              onChange={setHeading} show={`${heading.toFixed(0)}°`}
              hint="From the X axis, counter-clockwise: 0° runs east–west, 90° north–south." />
            <Slider label="Spacing" value={roadSpacing} min={10} max={40} step={1}
              onChange={setRoadSpacing} show={`${roadSpacing.toFixed(0)} m`} title="Between the roads' centrelines" />
            <Disclosure title="Width and reach" open={roadsMore} setOpen={setRoadsMore} summary={roadsSummary}>
              <Slider label="Width" value={roadWidth} min={2} max={6} step={0.25}
                onChange={setRoadWidth} show={`${roadWidth.toFixed(2)} m`} hint="Every tree within half of it from a centreline goes." />
              <Slider label="Boom reach" value={boomReach} min={4} max={12} step={0.5}
                onChange={setBoomReach} show={`${boomReach.toFixed(1)} m`} hint="How far from a centreline the harvester reaches; trees beyond it stay." />
            </Disclosure>
          </Section>

          <Section title="3 · The plan" sub="click a tree to go to it">
            <div className="flex flex-col gap-1.5">
              <div className="rounded-md" style={{ border: '1px solid var(--line)', background: 'rgba(0,0,0,0.18)', height: 320 }}>
                <canvas ref={canvasRef} onClick={onCanvasClick} style={{ width: '100%', height: '100%', cursor: 'pointer' }} />
              </div>
              <ColourKey items={[['#e0506b', 'in a road'], ['#e0817b', 'selected'], ['#67d391', 'kept'], ['#666', 'out of reach']]} />
            </div>

            {stats && (
              <div className="flex flex-col">
                <PlanRow label="Basal area" unit="m²/ha" before={stats.baBefore.toFixed(1)} after={stats.baAfter.toFixed(1)} removed={stats.baRemoved.toFixed(1)} />
                <PlanRow label="Trees" before={`${stats.nTotal}`} after={`${stats.nKept}`} removed={`${stats.nForced + stats.nSelected}`} />
                <Note>{stats.nForced} in the roads · {stats.nSelected} selected · {stats.nUnreach} out of reach. Per hectare of the {areaBasisLabel}.</Note>
                <Stat label="Volume removed" value={`${stats.volRemoved.toFixed(2)} m³`} hint={volumeBasisLabel} width={120} />
                <Stat label="Revenue (est.)" value={`${stats.revenue.toFixed(0)} ${currency}`} hint={`at ${pricePerM3} ${currency}/m³`} width={120} accent />
              </div>
            )}
            {stats?.cannotReachTarget && (
              <Warn>Target not reached: every tree in reach is already selected. Lower the road spacing, raise the boom reach or relax the target.</Warn>
            )}
            {/* What the figures above could not include. A stem with no
                fitted DBH has no basal area, so it is in none of them —
                and it has no row in the exported harvest list either, so
                the machine meets a tree the plan does not mention. */}
            {treeSet.nNoDbh > 0 && (
              <Warn>
                {treeSet.nNoDbh} segmented stem{treeSet.nNoDbh === 1 ? '' : 's'} could not be measured at breast height and {treeSet.nNoDbh === 1 ? 'is' : 'are'} in none of these figures — not the basal area, not the target, not the harvest list. Fit the stems, or expect {treeSet.nNoDbh === 1 ? 'it' : 'them'} standing when the harvester arrives.
              </Warn>
            )}
            {/* What "stem quality" is, so a reader does not take it for
                a grading of the wood or for how well the tree was seen. */}
            {plan && plan.qualityAvailable && (
              <Note>
                Stem quality is the defects the program measures: a lean beyond {LEAN_DEFECT_FROM_DEG}° (a full defect from {LEAN_DEFECT_FULL_DEG}°) and, with a QSM, a stem that thickens upward (fork, burl or whorl). How well the scans saw a stem is not a defect and is not scored.
              </Note>
            )}
            {plan && !plan.qualityAvailable && (
              <Note>
                No tree has a measured lean or a QSM, so stem quality has nothing to score; its weight goes to size, and this
                plan takes the {strategy === 'high' ? 'largest' : 'smallest'} stems.
              </Note>
            )}
            {nOutsidePlot > 0 && (
              <Note>{nOutsidePlot} tree{nOutsidePlot === 1 ? '' : 's'} outside the plot boundary {nOutsidePlot === 1 ? 'is' : 'are'} left out of the plan.</Note>
            )}
            {plan && <Btn onClick={exportCsv} title="Every tree the plan removes, with why, where, its size and its volume">Export the harvest list (CSV)</Btn>}
          </Section>

          {/* Removed list (top 200 by DBH) */}
          {removedSorted.length > 0 && (
            <ListBox maxHeight={180}
              title={plan && plan.removed.length > removedSorted.length
                ? `Removed — the ${removedSorted.length} thickest of ${plan.removed.length} (the CSV has them all)`
                : `Removed — ${removedSorted.length}, thickest first`}>
              {removedSorted.map((t) => {
                const forced = plan?.forced.some(f => f.treeId === t.treeId);
                return (
                  <button
                    key={t.treeId}
                    className="w-full text-left px-2.5 py-1 flex items-baseline gap-2 text-[12px] hover:bg-white/[0.025]"
                    style={{
                      borderBottom: '1px solid var(--line)',
                      borderLeft: `3px solid ${forced ? '#e0506b' : '#e0817b'}`,
                    }}
                    onClick={() => {
                      const bb = t.bbox;
                      if (!bb) return;
                      setFilters({ isolateTreeId: t.treeId, isolateBox: [bb.min, bb.max], isolateAnchor: null });
                      api?.frameBox(bb.min, bb.max);
                    }}
                  >
                    <span style={{ color: 'var(--text)', width: 70 }}>Tree <span className="mono">{t.treeId}</span></span>
                    <span className="text-[11px]" style={{ color: 'var(--text-mute)', width: 56 }}>{forced ? 'road' : 'selected'}</span>
                    <span className="mono flex-1" style={{ color: 'var(--text-dim)' }}>
                      {(t.dbh * 100).toFixed(1)} cm · {t.volume.toFixed(2)} m³
                    </span>
                  </button>
                );
              })}
            </ListBox>
          )}
        </>
      )}
    </div>
  );
}

/** The strategies: which trees the score takes first. */
const STRATEGIES: Array<{ v: Strategy; label: string; when: string; suits: string; tag?: string }> = [
  { v: 'low', label: 'Low thinning', suits: 'small, suppressed out', when: '70 % small diameter, 30 % stem quality' },
  { v: 'quality', label: 'Quality', suits: 'defective stems first', when: '80 % stem quality (lean, taper), 20 % small diameter' },
  { v: 'mixed', label: 'Mixed', suits: 'quality and small', when: 'Half stem quality, half small diameter' },
  { v: 'high', label: 'High thinning', suits: 'large overstorey out', when: '70 % large diameter, 30 % stem quality' },
];

/** One figure before and after the plan, and what it takes. */
function PlanRow({ label, unit, before, after, removed }: { label: string; unit?: string; before: string; after: string; removed: string }) {
  return (
    <div className="flex items-baseline gap-2 text-[12px]" style={{ lineHeight: 1.5 }}>
      <span className="shrink-0" style={{ width: 120, color: 'var(--text-dim)' }}>{label}{unit && <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}> {unit}</span>}</span>
      <span className="mono" style={{ color: 'var(--text-mute)' }}>{before}</span>
      <span aria-hidden style={{ color: 'var(--text-mute)' }}>→</span>
      <span className="mono" style={{ color: 'var(--text)' }}>{after}</span>
      <span className="mono" style={{ color: '#e0817b' }}>−{removed}</span>
    </div>
  );
}
