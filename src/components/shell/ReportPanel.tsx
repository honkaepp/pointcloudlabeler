// Report panel — collect every analytics cache PointCloudLabeler has computed for
// the active project and emit a single self-contained .html report.
//
// The panel doesn't compute anything itself; it reads the same caches
// the dedicated panels (Metrics, QSM, Density, Validation) wrote, so
// the report mirrors exactly what those panels showed. Missing
// sections (no QSM yet → no volume block, no field data → no
// validation block) degrade gracefully.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOctreeShell } from './OctreeShellContext';
import type { TreeMetric, QsmResult, DensityMetricsResult, StemFit } from '../../persistence/octreeReader';
import { useProject } from '../../context/ProjectContext';
import { generateReportHtml, reportCrsLabel, type ReportInputs } from '../../report/generate';
import {
  SPECIES_DENSITIES, computeSpeciesAwareBiomass, computeBiomassTotals, weightTreeBiomass,
} from '../../metrics/biomass';
import { computePlotStats, estimatedPlotAreaHa, inclusionWeights } from '../../metrics/plotStats';
import { useEdgeSetting, edgeCorrectionLabel } from '../../metrics/edgeCorrection';
import {
  CUSTOM_SPECIES_KEY, fallbackDensityLabel, loadBiomassSettings, saveBiomassSettings,
  withFallbackSpecies,
} from '../../metrics/biomassSettings';
import { plotAreaHa as boundaryPlotAreaHa } from '../../utils/plotBoundary';
import { loadTreeMetrics } from '../../metrics/loadMetrics';
import { getCurrency } from '../../metrics/currency';
import { saveTextFile } from '../../io/saveDownload';
import { Btn, Choice, Disclosure, Err, Labeled, Lead, LinkBtn, Note, Num, RunButton, Section } from './panelUi';
import { StaleStemModels } from './StaleStemModels';
import { CurrencyField, PlotAreaField, TextField, useStageProgress } from './analyseParts';

interface Desktop {
  octreeTreeMetrics?: (
    dir: string,
    params: { crownCell: number; bhLow: number; bhHigh: number; dtmCell: number },
  ) => Promise<TreeMetric[]>;
  octreeReadQsm?: (dir: string) => Promise<QsmResult | null>;
  octreeReadStems?: (dir: string) => Promise<StemFit[] | null>;
  octreeDensityMetrics?: (
    dir: string, cellSize: number,
    opts: { minHeight?: number; canopyThreshold?: number; epsg?: number },
  ) => Promise<DensityMetricsResult>;
  octreeReadSpecies?: (dir: string) => Promise<string>;
  onOctreeProgress?: (cb: (e: { stage: string; pct: number }) => void) => Promise<() => void> | (() => void);
}

export default function ReportPanel() {
  const {
    octree, plotBoundary,
    // Report hand-off summaries — each written by its own producing panel
    // on a successful run (ValidationPanel / TreeGrowthPanel / M3C2Panel /
    // StemTaperPanel). This panel only reads them; it never recomputes.
    validationSummary, growthSummary, m3c2Summary, taperMeasurements,
    // The Density metrics panel's last run (DensityMetricsPanel).
    densityResult,
  } = useOctreeShell();
  // How boundary trees are counted — set in the Plot boundary panel.
  const edgeSetting = useEdgeSetting();
  const { project } = useProject();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  // ---- Inputs collected from the project + the user ----
  const [projectName, setProjectName] = useState('');
  const [description, setDescription] = useState('');
  const [plotAreaHa, setPlotAreaHa] = useState<number | null>(null);
  const [autoPlotArea, setAutoPlotArea] = useState(true);
  // Fallback species for any tree with no assignment in Tree Review —
  // the real per-tree mix comes from species.json (loaded below); this
  // only covers what's left unassigned. Keyed like SPECIES_DENSITIES
  // (not a display label) so it drives computeSpeciesAwareBiomass directly.
  // Read, not chosen here. The density behind a carbon figure is set in
  // the Metrics module; this panel used to ignore it and pass
  // DEFAULT_BIOMASS_PARAMS, so the report quoted a different tonnage
  // from the table the user had just read — always at 400 kg/m³, which
  // is Scots pine, which is not what grows in most of the world.
  const [biomassSettings, setBiomassSettings] = useState(() => loadBiomassSettings());
  const fallbackSpeciesKey = biomassSettings.fallbackSpeciesKey;
  const setFallbackSpeciesKey = (key: string) =>
    setBiomassSettings(s => saveBiomassSettings(withFallbackSpecies(s, key)));
  const [unitPrice, setUnitPrice] = useState(35);
  // The report is a client-facing document; its money has to say
  // whose money it is. Shared with the Bucking / Thinning panels so
  // one plot cannot quote two currencies. See metrics/currency.ts.
  const [currency, setCurrencyState] = useState<string>(() => getCurrency());

  // Auto-fill project name from project / dataset when available.
  useEffect(() => {
    if (octree?.meta?.name && !projectName) setProjectName(octree.meta.name);
    else if (project?.folder && !projectName) {
      const last = project.folder.replace(/[\\/]$/, '').split(/[\\/]/).pop() ?? '';
      if (last) setProjectName(last);
    }
  }, [octree, project, projectName]);

  // ---- Cached data ----
  const [metrics, setMetrics] = useState<TreeMetric[] | null>(null);
  const [qsm, setQsm] = useState<QsmResult | null>(null);
  // Density metrics: the Density metrics panel's run when there is one,
  // else this panel's own "Run density now". Whichever happened last
  // wins — a new run in the Density panel replaces the slot, and that
  // clears this panel's own copy.
  const [ownDensity, setOwnDensity] = useState<DensityMetricsResult | null>(null);
  useEffect(() => { setOwnDensity(null); }, [densityResult, octree?.dir]);
  const density = ownDensity ?? densityResult;
  const densitySource: 'panel' | 'here' | null = ownDensity ? 'here' : densityResult ? 'panel' : null;
  // Per-tree species assignment (species.json) — same bookkeeping
  // overlay Tree Review writes; read-only here, refreshed alongside the
  // other caches.
  const [speciesByTree, setSpeciesByTree] = useState<Map<number, string>>(new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Pull every cache the report can use. Each call is best-effort —
  // a missing cache just means that section won't render.
  const refresh = useCallback(async () => {
    if (!octree?.dir || !desktop) { setMetrics(null); setQsm(null); setSpeciesByTree(new Map()); return; }
    setLoading(true); setError(null);
    try {
      if (desktop.octreeTreeMetrics) {
        try {
          setMetrics(await loadTreeMetrics(desktop, octree.dir));
        } catch {
          setMetrics(null);
        }
      }
      if (desktop.octreeReadQsm) {
        try { setQsm(await desktop.octreeReadQsm(octree.dir)); } catch { setQsm(null); }
      }
      if (desktop.octreeReadSpecies) {
        try {
          const raw = await desktop.octreeReadSpecies(octree.dir);
          const obj = JSON.parse(raw) as Record<string, string>;
          const m = new Map<number, string>();
          for (const [k, v] of Object.entries(obj)) {
            const id = parseInt(k, 10);
            if (Number.isFinite(id) && typeof v === 'string' && v) m.set(id, v);
          }
          setSpeciesByTree(m);
        } catch { setSpeciesByTree(new Map()); }
      }
      // Density metrics is heavier and is never started from here on
      // its own: the Density metrics panel hands its run over through
      // the shell, and "Run density now" below is the explicit way.
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [octree?.dir, desktop]);
  useEffect(() => { void refresh(); }, [refresh]);

  // Auto plot area from tree bbox — minimal axis-aligned envelope, the
  // same estimate the Density metrics panel and Thinning fall back to.
  const autoPlotAreaValue = useMemo(
    () => (metrics && metrics.length > 0 ? estimatedPlotAreaHa(metrics) : null),
    [metrics],
  );
  // When a Plot Boundary panel has defined a boundary, prefer its
  // exact area (with edge-correction in mind) over the tree-bbox
  // auto-fit. The user can still tick "auto" off + type a manual
  // value when the boundary isn't authoritative. plotAreaHa() is the
  // one implementation of this maths (src/utils/plotBoundary.ts) — every
  // consumer (this panel, Thinning, InventoryModule) calls the same
  // function instead of each re-deriving the circle/rectangle formula.
  const boundaryAreaHa = useMemo(
    () => (plotBoundary ? boundaryPlotAreaHa(plotBoundary) : null),
    [plotBoundary],
  );
  useEffect(() => {
    if (!autoPlotArea) return;
    if (boundaryAreaHa !== null) setPlotAreaHa(boundaryAreaHa);
    else if (autoPlotAreaValue !== null) setPlotAreaHa(autoPlotAreaValue);
  }, [autoPlotArea, autoPlotAreaValue, boundaryAreaHa]);
  // Honesty label for the generated report's "Plot area" line and, by
  // extension, every per-hectare figure that divides by it — plainly
  // states whether plotAreaHa came from a measured boundary, a bbox
  // guess, or a manual entry (autoPlotArea off).
  const plotAreaBasis = useMemo<'boundary' | 'bbox' | 'manual'>(() => {
    if (!autoPlotArea) return 'manual';
    return boundaryAreaHa !== null ? 'boundary' : 'bbox';
  }, [autoPlotArea, boundaryAreaHa]);
  // With the area taken from the boundary, the per-hectare figures count
  // the trees in the plot the way the Plot boundary panel does — its
  // edge correction, its function. Without, there is no edge to correct.
  const boundaryInput = useMemo<ReportInputs['boundary']>(() => (
    plotAreaBasis === 'boundary' && plotBoundary
      ? { plot: plotBoundary, edge: edgeSetting.method, halfcountBuffer: edgeSetting.halfcountBuffer }
      : undefined
  ), [plotAreaBasis, plotBoundary, edgeSetting]);
  const plotWeights = useMemo(() => (
    boundaryInput && metrics
      ? inclusionWeights(computePlotStats(metrics, boundaryInput.plot, boundaryInput.edge, boundaryInput.halfcountBuffer, null))
      : null
  ), [boundaryInput, metrics]);

  // ---- Trigger a density compute on demand ----
  // Its outcome shows under its own button, not under the report's.
  const [densityError, setDensityError] = useState<string | null>(null);
  const runDensity = useCallback(async () => {
    if (!desktop?.octreeDensityMetrics || !octree?.dir) return;
    setBusy(true); setDensityError(null);
    try {
      const d = await desktop.octreeDensityMetrics(octree.dir, 2.0, {
        minHeight: 0.2, canopyThreshold: 2.0,
      });
      setOwnDensity(d);
    } catch (e) {
      setDensityError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [desktop, octree?.dir]);
  const densityPct = useStageProgress(busy, 'density');

  // Species-aware biomass, computed exactly like the Metrics module:
  // each QSM tree uses its own species.json assignment, falling back to
  // fallbackSpeciesKey when unassigned. Undefined qsm ⇒ null, same
  // "requires QSM" gate the rest of the report already uses.
  const speciesBiomass = useMemo(() => {
    if (!qsm || qsm.trees.length === 0) return null;
    return computeSpeciesAwareBiomass(qsm.trees, speciesByTree, fallbackSpeciesKey, biomassSettings.params);
  }, [qsm, speciesByTree, fallbackSpeciesKey, biomassSettings.params]);
  // With a boundary each tree counts at its inclusion weight, like the
  // stems and basal area beside it; a tree outside the plot counts 0.
  const biomassTotals = useMemo(() => {
    if (!speciesBiomass) return null;
    const perTree = [...speciesBiomass.byTree.values()];
    return computeBiomassTotals(plotWeights
      ? perTree.map(b => weightTreeBiomass(b, plotWeights.get(b.treeId) ?? 0))
      : perTree);
  }, [speciesBiomass, plotWeights]);
  // Per-species tree counts behind the totals — the fallback count is
  // tracked separately by computeSpeciesAwareBiomass above.
  const speciesMix = useMemo(() => {
    if (!qsm) return [] as { label: string; treeCount: number }[];
    const counts = new Map<string, number>();
    for (const t of qsm.trees) {
      const key = speciesByTree.get(t.treeId);
      if (key === undefined) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([key, treeCount]) => ({ label: SPECIES_DENSITIES.find(s => s.key === key)?.label ?? key, treeCount }))
      .sort((a, b) => b.treeCount - a.treeCount);
  }, [qsm, speciesByTree]);
  // The report's biomass input — species mix + fallback count instead of
  // a single plot-wide species, so a mostly-unassigned plot can't read
  // as a clean species-aware result.
  const biomassInput = useMemo(() => {
    if (!speciesBiomass || !biomassTotals) return undefined;
    return {
      speciesMix,
      fallbackCount: speciesBiomass.fallbackCount,
      fallbackLabel: fallbackDensityLabel(biomassSettings).label,
      // What the tonnes were actually computed with. The density is the
      // largest single assumption under a carbon figure and a reader
      // cannot check the number without it.
      fallbackDensity: fallbackDensityLabel(biomassSettings).density,
      // Only when the density came from a bundled preset. A custom
      // figure has no published source, and the report must not invent
      // one for it.
      fallbackSource: SPECIES_DENSITIES.find(x => x.key === fallbackSpeciesKey)?.source,
      biomassKg: biomassTotals.biomass,
      biomassKgCi95: 1.96 * biomassTotals.biomassStd,
      carbonKg: biomassTotals.carbon,
      carbonKgCi95: 1.96 * biomassTotals.carbonStd,
      co2eKg: biomassTotals.co2e,
      co2eKgCi95: 1.96 * biomassTotals.co2eStd,
    };
  }, [speciesBiomass, biomassTotals, speciesMix, biomassSettings]);

  // ---- Section availability checks ----
  const have = useMemo(() => ({
    metrics: (metrics?.length ?? 0) > 0,
    qsm: (qsm?.trees.length ?? 0) > 0,
    density: density !== null,
    biomass: biomassInput !== undefined,
    validation: validationSummary !== null,
    growth: growthSummary !== null,
    m3c2: m3c2Summary !== null,
    taper: (taperMeasurements?.length ?? 0) > 0,
  }), [metrics, qsm, density, biomassInput, validationSummary, growthSummary, m3c2Summary, taperMeasurements]);

  // ---- Generate + download ----
  // The coordinate system the cloud's positions are in: the dataset's
  // own record, else the project's, else "not set" (reportCrsLabel).
  const crsLabel = useMemo(
    () => reportCrsLabel(octree?.meta?.crs, project?.meta.coordinateSystem),
    [octree?.meta?.crs, project?.meta.coordinateSystem],
  );
  // One set of inputs for the saved file and the preview, so the two
  // cannot show different reports.
  const buildHtml = useCallback((): string | null => {
    if (!metrics || metrics.length === 0) return null;
    return generateReportHtml({
      projectName: projectName || octree?.meta.name || 'PointCloudLabeler plot',
      description: description || undefined,
      plotAreaHa: plotAreaHa ?? autoPlotAreaValue ?? 0.04,
      plotAreaBasis,
      boundary: boundaryInput,
      crsLabel,
      metrics,
      qsm,
      density,
      bucking: { unitPrice, currency },
      biomass: biomassInput,
      // Hand-off summaries from the panels that computed them — null when
      // that analysis hasn't been run, which the generator renders as "no
      // block" rather than a stale or guessed number.
      fieldValidation: validationSummary ?? undefined,
      growth: growthSummary ?? undefined,
      m3c2: m3c2Summary ?? undefined,
      taper: taperMeasurements ?? undefined,
    });
  }, [metrics, qsm, density, projectName, description, plotAreaHa, autoPlotAreaValue, plotAreaBasis,
      boundaryInput, crsLabel, biomassInput, unitPrice, currency, octree, validationSummary,
      growthSummary, m3c2Summary, taperMeasurements]);

  const generate = useCallback(() => {
    const html = buildHtml();
    if (html === null) {
      setError('The trees have not been measured: measure them in the Metrics tab first.');
      return;
    }
    const safe = (projectName || 'pointcloudlabeler-plot').replace(/[\\/:*?"<>|]+/g, '_');
    void saveTextFile(html, `${safe}-report.html`, 'text/html;charset=utf-8');
  }, [buildHtml, projectName]);

  // The preview is shown inside the app. It used to window.open a blob
  // URL, and nothing in the desktop app opens a new window for that, so
  // the button did nothing at all.
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const openPreview = useCallback(() => {
    const html = buildHtml();
    if (html !== null) setPreviewHtml(html);
  }, [buildHtml]);

  const [more, setMore] = useState(false);
  const fallback = fallbackDensityLabel(biomassSettings);
  const moreSummary = [
    plotAreaBasis === 'boundary' ? 'area from the plot boundary' : plotAreaBasis === 'manual' ? `plot area ${plotAreaHa ?? '—'} ha` : 'area around the trees',
    fallback.label,
    `${unitPrice} ${currency}/m³`,
  ].join(' · ');

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Writes what has been measured for this dataset into one HTML file — figures, charts, a map of the plot, a tree
        table and the methods — that opens in any browser and prints to PDF.
      </Lead>
      {loading && <Note>Gathering the results — the trees are measured if no other panel has…</Note>}

      <Section title="1 · Cover">
        <TextField label="Project name" value={projectName} onChange={setProjectName} hint="The title, and the file's name." />
        <label className="flex flex-col gap-1">
          <span className="text-[12px]" style={{ color: 'var(--text)' }}>Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="One or two short lines: the plot's location, the date"
            className="text-[12px] px-1.5 py-1 rounded-md resize-none"
            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', outline: 'none' }}
          />
        </label>
      </Section>

      {/* Section availability */}
      <Section title="2 · What goes in" sub="● in the report · ○ not yet">
        <div className="flex flex-col gap-0.5">
          <SectionStatus label="Tree measurements" available={have.metrics} hint={have.metrics ? `${metrics!.length} trees` : 'measure them in the Metrics tab'} />
          <SectionStatus label="Stem volume (QSM)" available={have.qsm} hint={have.qsm ? `${qsm!.trees.length} stems modelled` : 'model the stems in the Metrics tab'} />
          <StaleStemModels qsm={qsm} />
          <SectionStatus
            label="Biomass and carbon"
            available={have.qsm && have.biomass}
            hint={!have.qsm
              ? 'needs the stem models'
              : speciesBiomass
                ? `${speciesMix.length} species · ${speciesBiomass.fallbackCount} on the fallback`
                : undefined}
          />
          <SectionStatus
            label="Density metrics"
            available={have.density}
            hint={have.density
              ? `${density!.cols} × ${density!.rows} cells · ${densitySource === 'here' ? 'computed here' : 'from Density metrics'}`
              : 'run Density metrics, or compute them below'}
          />
          <SectionStatus label="Field validation" available={have.validation} hint={have.validation ? `${validationSummary!.nMatched} pairs` : 'run Field validation'} />
          <SectionStatus label="Tree growth" available={have.growth} hint={have.growth ? `${growthSummary!.nMatched} stems paired` : 'run Tree growth'} />
          <SectionStatus label="Surface change (M3C2)" available={have.m3c2} hint={have.m3c2 ? `against ${m3c2Summary!.referenceName}` : 'run M3C2'} />
          <SectionStatus label="Stem taper" available={have.taper} hint={have.taper ? `${taperMeasurements!.length} stem${taperMeasurements!.length === 1 ? '' : 's'} measured` : 'run Stem taper'} />
        </div>
        {!have.density && (
          <RunButton busy={busy} disabled={!octree?.dir || !desktop?.octreeDensityMetrics} onClick={() => void runDensity()}
            label="Compute the density metrics" busyLabel="Computing…" pct={densityPct} cancelStages={['density']} secondary
            title="With 2 m cells, returns from 0.2 m and canopy from 2 m. Needs the terrain model (Terrain)." />
        )}
        {densityError && <Err>{densityError}</Err>}
        <Note>
          Only the tree measurements are needed; each other part appears once its analysis has been run.{' '}
          <LinkBtn onClick={() => void refresh()} title="Read the results again, after a new QSM run for example">Read the results again</LinkBtn>
        </Note>
      </Section>

      <Disclosure title="More options" open={more} setOpen={setMore} summary={moreSummary}>
        <PlotAreaField value={plotAreaHa} auto={autoPlotArea} onAuto={setAutoPlotArea} onChange={(v) => setPlotAreaHa(v)}
          basis={plotAreaBasis === 'boundary'
            ? `The plot boundary's area. The per-hectare figures count the trees inside it, with the ${edgeCorrectionLabel(edgeSetting)} edge correction set in Plot boundary.`
            : `${plotAreaBasis === 'manual' ? 'Typed by you' : 'The rectangle around the trees, as no plot boundary is set'}: the per-hectare figures divide every segmented tree by it, with no edge correction. Set a plot boundary if the cloud reaches beyond the plot.`} />
        <Labeled label="Fallback species" title="The wood density for trees with no species set in Tree review. Shared with the Metrics tab.">
          <Choice value={fallbackSpeciesKey} onChange={setFallbackSpeciesKey}
            options={[
              ...SPECIES_DENSITIES.map(sp => [sp.key, sp.label] as [string, string]),
              // Present so a custom density set in the Metrics module has
              // somewhere to show. Without it the select falls back to
              // its first option and the panel silently claims Scots pine
              // over a stand of eucalyptus.
              [CUSTOM_SPECIES_KEY, 'Custom density (set in Metrics)'] as [string, string],
            ]} />
        </Labeled>
        <Note>
          {fallback.density} kg/m³ basic density, carbon fraction {biomassSettings.params.carbonFraction}: only for trees
          with no species. Set the species per tree in Tree review, and the density itself in the Metrics tab.
        </Note>
        <Num label="Price per m³" unit={currency} value={unitPrice} min={0} step={1} onChange={setUnitPrice}
          hint="One mixed-grade price for the revenue line. Stem bucking splits the value by assortment." />
        <CurrencyField value={currency} onChange={setCurrencyState} />
      </Disclosure>
      {!have.metrics && !loading && <Err>The trees have not been measured: measure them in the Metrics tab first.</Err>}
      <RunButton busy={false} disabled={!have.metrics || loading} onClick={generate}
        label="Save the report…" busyLabel="Saving…"
        title="One self-contained .html file: every chart is drawn inside it. Print it to PDF from a web browser." />
      <div className="flex items-baseline gap-3">
        <Btn onClick={openPreview} disabled={!have.metrics || loading} title="Show the report here, as it will look in the saved file">Preview</Btn>
        <Note>Opens in any browser; print it from there for a PDF.</Note>
      </div>
      {error && <Err>{error}</Err>}

      {previewHtml !== null && (
        <ReportPreview html={previewHtml} onClose={() => setPreviewHtml(null)} onDownload={generate} />
      )}
    </div>
  );
}

/** The report shown inside the app, in a sandboxed frame: the document
 *  is the exact file Download report saves, and it runs no script.
 *  `allow-same-origin` (without `allow-scripts`) only lets this side see
 *  whether the frame rendered, so a webview that refuses inline frames
 *  says so instead of showing an empty box. */
function ReportPreview({ html, onClose, onDownload }: { html: string; onClose: () => void; onDownload: () => void }) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const onLoad = () => {
    let shown = false;
    try { shown = !!frameRef.current?.contentDocument?.querySelector('.report'); } catch { shown = false; }
    setFailed(!shown);
  };
  return createPortal(
    <div className="fixed inset-0 flex items-center justify-center" style={{ zIndex: 96, background: 'rgba(4,8,6,0.55)', backdropFilter: 'blur(2px)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-label="Report preview" className="rounded-xl flex flex-col overflow-hidden"
        style={{ width: 'min(980px, 94vw)', height: 'min(860px, 90vh)', background: 'var(--panel-solid)', border: '1px solid var(--line)', boxShadow: '0 24px 80px rgba(0,0,0,0.55)' }}>
        <div className="flex items-center gap-2 px-3 py-2" style={{ borderBottom: '1px solid var(--line)' }}>
          <span className="text-[12.5px] font-semibold" style={{ color: 'var(--text)' }}>Report preview</span>
          <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>the file Save the report writes</span>
          <span className="flex-1" />
          <button className="btn btn-primary !h-7 !px-2.5 text-[12px]" onClick={onDownload}>Save the report…</button>
          <button className="btn !h-7 !px-2.5 text-[12px]" onClick={onClose}>Close</button>
        </div>
        {failed && (
          <div className="text-[12px] px-3 py-2" style={{ color: 'var(--text-dim)', background: 'rgba(230,192,104,0.10)' }}>
            The preview could not be shown here. Save the report and open the file in a web browser.
          </div>
        )}
        <iframe ref={frameRef} title="Report preview" srcDoc={html} sandbox="allow-same-origin" onLoad={onLoad}
          className="flex-1 w-full" style={{ border: 0, background: '#fafaf8' }} />
      </div>
    </div>,
    document.body,
  );
}

function SectionStatus({ label, available, hint }: { label: string; available: boolean; hint?: string }) {
  return (
    <div className="flex items-baseline gap-2 text-[12px]" style={{ lineHeight: 1.5 }}>
      <span aria-hidden style={{ color: available ? '#67d391' : 'var(--text-mute)', width: 12 }}>{available ? '●' : '○'}</span>
      <span className="shrink-0" style={{ color: available ? 'var(--text)' : 'var(--text-dim)', width: 150 }}>{label}</span>
      {hint && <span className="text-[11px] min-w-0" style={{ color: 'var(--text-mute)' }}>{hint}</span>}
    </div>
  );
}
