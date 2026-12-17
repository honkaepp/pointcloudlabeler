// Ground (Terrain) panel — bare-earth classification + terrain models.
// The user picks the filter: PMF (Progressive Morphological Filter,
// Zhang 2003 — per-cell min surface → growing morphological opening) or
// CSF (Cloth Simulation Filter, Zhang 2016 — a stiff cloth settles onto
// the terrain and bridges canopy / buildings). Both run natively +
// out-of-core over the whole octree and write class 2 in place, shown via
// the Classification colour mode. The panel also builds DTM / DSM / CHM
// rasters (tagged by the classifier used) and exports a normalized cloud.

import { useCallback, useEffect, useState } from 'react';
import { useOctreeShell, DEFAULT_GROUND_PARAMS, type GroundParams } from './OctreeShellContext';
import type { TerrainResult, RasterLayer } from '../../persistence/octreeReader';
import type { ExportReport } from '../../persistence/desktopBridge';
import { parseAsciiGrid } from '../../io/asciiGrid';
import { confirmDialog } from '../../ui/dialogs';
import { Btn, Disclosure, Err, Lead, LinkBtn, Note, Num, Ok, PathLine, Row, RunButton, Section, Segmented, changedSummary } from './panelUi';

interface Desktop {
  octreeClassifyGround?: unknown;
  octreeTerrain?: (
    dir: string, cellSize: number,
    opts?: { dsmMethod?: 'p2r' | 'pit_free'; dsmLayers?: number[] },
  ) => Promise<TerrainResult>;
  saveLasDialog?: (name: string) => Promise<string | null>;
  cloudExportOctreeLas?: (dir: string, out: string, normalize?: boolean, cellSize?: number) => Promise<ExportReport>;
  octreeNormalize?: (dir: string, cellSize: number) => Promise<{ count: number; min: number; max: number; withoutGround: number }>;
  octreeRemoveExtra?: (dir: string, name: string) => Promise<number>;
  readFile?: (path: string) => Promise<ArrayBuffer>;
  onOctreeProgress?: (cb: (e: { stage: string; pct: number }) => void) => Promise<() => void> | (() => void);
}

/** Canonical height-above-ground column tokens (punctuation/​case
 *  stripped) so the normalize tool can spot an existing one — imported
 *  or previously computed — under any spelling and require a reset before
 *  recomputing. */
const HAG_TOKENS = new Set([
  'heightaboveground', 'hag', 'agl', 'normalizedheight', 'heightnormalized',
  'normz', 'znorm', 'zaboveground', 'normalizedz', 'nz', 'zn',
]);
function findHagExtra(extras: { name: string }[] | undefined): string | null {
  for (const e of extras ?? []) {
    const key = e.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (HAG_TOKENS.has(key)) return e.name;
  }
  return null;
}

export default function GroundPanel() {
  const { api, octree, display, setDisplay, setRasterLayers, reloadActiveOctree } = useOctreeShell();
  const [params, setParams] = useState<GroundParams>(DEFAULT_GROUND_PARAMS);
  const [running, setRunning] = useState(false);
  const [pct, setPct] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [terrain, setTerrain] = useState<TerrainResult | null>(null);
  // Which part of the panel the last result or error belongs under.
  const [where, setWhere] = useState<'classify' | 'terrain' | 'export' | 'reset' | 'hag'>('classify');
  const [more, setMore] = useState(false);
  // The classifier that produced the current class-2 points — drives the
  // terrain raster labels so a CSF DTM reads differently from a PMF one.
  const [lastMethod, setLastMethod] = useState<'pmf' | 'csf'>('pmf');
  const isCsf = params.method === 'csf';
  // DSM construction method. 'p2r' (default) is the per-cell-max grid;
  // 'pit_free' adds a multi-layer surface-max pass that fills small
  // canopy-gap pits — visibly cleaner CHM on sparse forest, at the cost
  // of one extra streaming pass over octree.bin.
  const [dsmMethod, setDsmMethod] = useState<'p2r' | 'pit_free'>('p2r');

  const desktop = (window as unknown as { desktop?: Desktop }).desktop;
  const canRun = !!desktop?.octreeClassifyGround && !!api && !!octree;
  const canTerrain = !!desktop?.octreeTerrain && !!api && !!octree;
  const canExportNormalized = !!desktop?.saveLasDialog && !!desktop?.cloudExportOctreeLas && !!api && !!octree;

  const set = (patch: Partial<GroundParams>) => setParams(p => ({ ...p, ...patch }));

  // Subscribe to native progress while any long op runs (classify /
  // reset / terrain all report through the octree-progress channel).
  useEffect(() => {
    if (!running || !desktop?.onOctreeProgress) return;
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    Promise.resolve(desktop.onOctreeProgress((e) => {
      if (e.stage === 'classify_ground' || e.stage === 'terrain' || e.stage === 'reset_class' || e.stage === 'export' || e.stage === 'normalize' || e.stage === 'remove_extra') setPct(e.pct);
    })).then((u) => { if (cancelled) u?.(); else unlisten = u; });
    return () => { cancelled = true; unlisten?.(); };
  }, [running, desktop]);

  const run = useCallback(async () => {
    if (!api) return;
    setRunning(true); setWhere('classify'); setPct(0); setError(null); setResult(null);
    try {
      const n = await api.classifyGround(params);
      setResult(`${n.toLocaleString()} ground points (${params.method.toUpperCase()})`);
      setLastMethod(params.method);
      // Show the result straight away.
      if (display.colorMode !== 'classification') setDisplay({ colorMode: 'classification' });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false); setPct(0);
    }
  }, [api, params, display.colorMode, setDisplay]);

  // Compute DTM / DSM / CHM rasters from the (classified) cloud. Flushes
  // edits first so deleted points are excluded, then writes the three
  // .asc grids under <octreeDir>/terrain/.
  const computeTerrain = useCallback(async () => {
    if (!api || !octree || !desktop?.octreeTerrain) return;
    setRunning(true); setWhere('terrain'); setPct(0); setError(null); setResult(null); setTerrain(null);
    try {
      await api.save();
      const res = await desktop.octreeTerrain(octree.dir, params.cellSize, { dsmMethod });
      setTerrain(res);
      // Load the freshly-written grids as scene objects (CHM shown by
      // default, terrain models added hidden) so they're toggleable in
      // the Layers panel without leaving this panel.
      const read = desktop.readFile;
      if (read) {
        // Tag each raster by BOTH the classifier (ground source) and the
        // DSM method, so e.g. a PMF + p2r CHM and a CSF + pit-free CHM
        // can sit in the Layers panel side by side, distinctly named, and
        // re-computing one only replaces the matching tag.
        const M = lastMethod.toUpperCase();
        const D = dsmMethod === 'pit_free' ? 'pit-free' : 'p2r';
        const tag = `${lastMethod}-${dsmMethod}`;
        const load = async (path: string, kind: RasterLayer['kind'], label: string, visible: boolean): Promise<RasterLayer | null> => {
          try {
            const text = new TextDecoder().decode(await read(path));
            return { id: `${kind}:${tag}`, kind, label, visible, grid: parseAsciiGrid(text) };
          } catch { return null; }
        };
        // The DTM doesn't depend on the DSM method, so it stays tagged
        // only by the classifier (its id stays stable across DSM tweaks).
        const loaded = (await Promise.all([
          load(res.chmPath, 'chm', `CHM · canopy height (${M} · ${D})`, true),
          load(res.dsmPath, 'dsm', `DSM · surface (${M} · ${D})`, false),
        ])).filter((l): l is RasterLayer => l !== null);
        const dtm = await load(res.dtmPath, 'dtm', `DTM · ground (${M})`, false);
        if (dtm) {
          // Re-tag the DTM with the classifier only (its surface doesn't
          // change between p2r / pit-free runs of the SAME classifier).
          dtm.id = `dtm:${lastMethod}`;
          loaded.push(dtm);
          // Drape the CHM onto the ground so it renders at the real canopy
          // elevation (ground + height) rather than as a low relief.
          const chm = loaded.find(l => l.kind === 'chm');
          if (chm && dtm.grid) chm.elevationGrid = dtm.grid;
        }
        // Geomorphometric + hydrological derivatives, all computed
        // from the DTM in a single rayon pass and written alongside
        // the elevation surfaces. Hidden by default — foresters opt
        // in from the Layers panel when they need a specific layer
        // (TWI for site quality, HLI for thermal exposure, plan
        // curvature for drainage convergence, …). Drape them onto
        // the ground for the relief look.
        const r = res.tpiRadiusCells * res.cellSize;
        const streamArea = res.streamThresholdCells * res.cellSize * res.cellSize;
        const derivs = (await Promise.all([
          load(res.slopePath,        'slope',        `Slope · degrees (Horn 1981, ${M})`, false),
          load(res.aspectPath,       'aspect',       `Aspect · compass deg (Horn 1981, ${M})`, false),
          load(res.tpiPath,          'tpi',          `TPI · ±metres (Weiss 2001, r=${r.toFixed(1)} m, ${M})`, false),
          load(res.filledPath,       'filled',       `Filled DEM · sinks raised (Wang–Liu 2006, ${M})`, false),
          load(res.flowAccumPath,    'flow_accum',   `Flow accumulation · cells (D8, ${M})`, false),
          load(res.twiPath,          'twi',          `TWI · wetness ln(α/tan β) (Beven & Kirkby 1979, ${M})`, false),
          load(res.streamsPath,      'streams',      `Streams · ≥ ${streamArea.toFixed(0)} m² catchment (${M})`, false),
          load(res.planCurvPath,     'plan_curv',    `Plan curvature · 1/m (Zevenbergen & Thorne 1987, ${M})`, false),
          load(res.profileCurvPath,  'profile_curv', `Profile curvature · 1/m (Zevenbergen & Thorne 1987, ${M})`, false),
          load(res.triPath,          'tri',          `TRI · ruggedness (m, Riley 1999, ${M})`, false),
          load(res.hliPath,          'hli',          `HLI · heat load index (McCune & Keon 2002, ${Math.abs(res.hliLatitudeDeg).toFixed(1)}°${res.hliLatitudeDeg < 0 ? 'S' : 'N'}, ${M})`, false),
          load(res.hillshadePath,      'hillshade',       `Hillshade · sun ${res.hillshadeAzimuthDeg.toFixed(0)}° az / ${res.hillshadeAltitudeDeg.toFixed(0)}° alt (${M})`, false),
          load(res.hillshadeMultiPath, 'hillshade_multi', `Hillshade · multi-directional (Mark 1992, ${M})`, false),
        ])).filter((l): l is RasterLayer => l !== null);
        for (const d of derivs) {
          // Pin derivative ids to the classifier (independent of DSM tag,
          // since they come from the DTM only).
          d.id = `${d.kind}:${lastMethod}`;
          if (dtm?.grid) d.elevationGrid = dtm.grid;
          loaded.push(d);
        }
        // Merge: replace same-id layers (a re-compute with the same tag)
        // but keep rasters from other classifier / DSM combinations so
        // both stay viewable side by side.
        setRasterLayers(prev => {
          const ids = new Set(loaded.map(l => l.id));
          return [...prev.filter(l => !ids.has(l.id)), ...loaded];
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false); setPct(0);
    }
  }, [api, octree, desktop, params.cellSize, lastMethod, dsmMethod, setRasterLayers]);

  // Export a height-normalised cloud — point Z becomes height above the
  // ground (class-2 DTM). Flushes edits, prompts for LAS/LAZ, then writes.
  const exportNormalized = useCallback(async () => {
    if (!api || !octree || !desktop?.saveLasDialog || !desktop?.cloudExportOctreeLas) return;
    const base = (octree.meta.name || 'octree').replace(/[\\/:*?"<>|]+/g, '_');
    const out = await desktop.saveLasDialog(`${base}_normalized.las`);
    if (!out) return;
    setRunning(true); setWhere('export'); setPct(0); setError(null); setResult(null);
    try {
      await api.save();
      const r = await desktop.cloudExportOctreeLas(octree.dir, out, true, params.cellSize);
      // Points with no ground beneath them cannot be given a height above
      // ground, so a normalised export leaves them out. Report it here
      // rather than let the file be quietly short.
      const dropped = r.skippedNoGround > 0
        ? ` (${r.skippedNoGround.toLocaleString()} left out — no ground beneath them)`
        : '';
      setResult(`exported ${r.written.toLocaleString()} points → ${out}${dropped}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false); setPct(0);
    }
  }, [api, octree, desktop, params.cellSize]);

  // Reset classifications. `from` < 0 clears every class; otherwise only
  // that class is reset to unclassified (1). Lets a pre-classified import
  // (or a previous run) be wiped so our classifier starts fresh.
  const reset = useCallback(async (from: number, label: string) => {
    if (!api) return;
    setRunning(true); setWhere('reset'); setPct(0); setError(null); setResult(null);
    try {
      const n = await api.resetClassification(from, 1);
      setResult(`reset ${n.toLocaleString()} points (${label})`);
      if (display.colorMode !== 'classification') setDisplay({ colorMode: 'classification' });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false); setPct(0);
    }
  }, [api, display.colorMode, setDisplay]);

  // Existing height-above-ground extra (imported or previously computed),
  // if any. While present the normalize tool is blocked — reset it first.
  const hagName = findHagExtra(octree?.meta.extras);
  const canNormalize = !!desktop?.octreeNormalize && !!api && !!octree && !hagName;

  // Add a height-above-ground extra column from the class-2 DTM. Z stays
  // absolute (so a LAS/LAZ export keeps real elevation); the new column is
  // colour-by-able in the Display panel. Flush edits first (the DTM build
  // honours deletions), then re-open so the viewer sees the new column.
  const normalize = useCallback(async () => {
    if (!api || !octree || !desktop?.octreeNormalize) return;
    setRunning(true); setWhere('hag'); setPct(0); setError(null); setResult(null);
    try {
      await api.save();
      const res = await desktop.octreeNormalize(octree.dir, params.cellSize);
      // Points with no ground beneath them get NaN, not a height, and are
      // excluded from the range above. Saying how many is the difference
      // between "the range is 0–28 m" and "the range is 0–28 m over the
      // 94 % of the cloud the ground surface actually reaches".
      const gap = res.withoutGround > 0
        ? ` · ${res.withoutGround.toLocaleString()} points have no ground beneath them (no height)`
        : '';
      setResult(`height-above-ground column added · ${res.min.toFixed(1)}–${res.max.toFixed(1)} m${gap}`);
      await reloadActiveOctree?.();
      // Show it straight away.
      setDisplay({ colorMode: 'extra:height_above_ground' });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false); setPct(0);
    }
  }, [api, octree, desktop, params.cellSize, reloadActiveOctree, setDisplay]);

  // Reset (remove) an existing height-above-ground column so it can be
  // recomputed — whether one we created or one that rode in from the file.
  const resetHag = useCallback(async () => {
    if (!api || !octree || !desktop?.octreeRemoveExtra || !hagName) return;
    if (!await confirmDialog(`Remove the "${hagName}" column? You can recompute it afterwards.`)) return;
    setRunning(true); setWhere('hag'); setPct(0); setError(null); setResult(null);
    try {
      await api.save();
      await desktop.octreeRemoveExtra(octree.dir, hagName);
      setResult(`removed "${hagName}" column`);
      // If we were colouring by it, fall back to height so the view stays valid.
      if (display.colorMode === `extra:${hagName}`) setDisplay({ colorMode: 'height' });
      await reloadActiveOctree?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false); setPct(0);
    }
  }, [api, octree, desktop, hagName, display.colorMode, reloadActiveOctree, setDisplay]);

  const outcome = (at: Array<typeof where>) => at.includes(where) && (
    <>
      {result && !running && <Ok>{result}</Ok>}
      {error && <Err>{error}</Err>}
    </>
  );
  const moreSummary = changedSummary(params, DEFAULT_GROUND_PARAMS,
    isCsf ? { tolerance: 'tolerance', rigidity: 'rigidity' } : { tolerance: 'tolerance', slope: 'slope', initialThreshold: 'first', maxThreshold: 'cap', maxWindowM: 'window' },
    { tolerance: 'm', initialThreshold: 'm', maxThreshold: 'm', maxWindowM: 'm' });

  return (
    <div className="flex flex-col gap-3">
      <Lead>The ground under the trees: which points are ground, and the models and heights built on it.</Lead>
      {!canRun && !running && <Err>Open a dataset first.</Err>}

      <Section title="1 · Ground points" sub="class 2">
        <Segmented value={params.method} onChange={(v) => set({ method: v })} label="Method" options={[
          { v: 'pmf', label: 'Morphological', title: 'Progressive Morphological Filter (Zhang et al. 2003)' },
          { v: 'csf', label: 'Cloth', title: 'Cloth Simulation Filter (Zhang et al. 2016)' },
        ]} />
        <Note>
          {isCsf
            ? 'A stiff cloth settles onto the ground from below and bridges what stands on it. For steep or broken ground (CSF, Zhang 2016).'
            : 'Removes what stands on the ground with ever wider openings. The standard filter; right for most plots (PMF, Zhang 2003).'}
        </Note>
        <Num label="Cell size" unit="m" value={params.cellSize} min={0.05} step={0.05}
          onChange={(v) => set({ cellSize: v })} hint="0.5 m suits a plot. The terrain models below use it too." />
        <Disclosure title="More options" open={more} setOpen={setMore} summary={moreSummary}>
          <Num label="Tolerance" unit="m" value={params.tolerance} min={0.01} step={0.01}
            onChange={(v) => set({ tolerance: v })} hint="How far above the bare earth a point still counts as ground." />
          {isCsf ? (
            <Num label="Rigidity" unit="1–4" value={params.rigidity} min={1} max={4} step={1}
              onChange={(v) => set({ rigidity: Math.round(Math.max(1, Math.min(4, v))) })}
              hint="1 for steep relief, 4 for flat ground. A stiffer cloth bridges wider gaps where no ground was seen." />
          ) : (<>
            <Num label="Slope" unit="rise/run" value={params.slope} min={0.01} step={0.01}
              onChange={(v) => set({ slope: v })} hint="0.2 ≈ 11°. Raise it on steep ground." />
            <Num label="First threshold" unit="m" value={params.initialThreshold} min={0.01} step={0.05}
              onChange={(v) => set({ initialThreshold: v })} hint="The smallest object the first opening removes." />
            {/* The cap only engages once slope × window growth reaches it,
                which at the defaults it never does — the per-step threshold
                tops out at 1.9 m against a 2.5 m cap. Saying so here because
                it is the control a user reaches for first when the filter is
                shaving terrain, and Slope is the one that moves. */}
            <Num label="Threshold cap" unit="m" value={params.maxThreshold} min={0.1} step={0.1}
              onChange={(v) => set({ maxThreshold: v })}
              hint="Keeps the widest openings from taking canopy back as ground. At the defaults it is never reached (the threshold peaks at 1.9 m): raise Slope to keep taller terrain." />
            <Num label="Widest opening" unit="m" value={params.maxWindowM} min={1} step={0.5}
              onChange={(v) => set({ maxWindowM: v })} hint="Must be wider than the widest crown: an opening removes only what it spans." />
          </>)}
          <div className="flex gap-3 items-baseline">
            <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>Start over:</span>
            <LinkBtn onClick={() => void reset(2, 'ground → unclassified')} title="Set every ground (class 2) point back to unclassified">Clear ground</LinkBtn>
            <LinkBtn onClick={() => void reset(-1, 'all → unclassified')} title="Set every point's class back to unclassified, e.g. one that came with the file">Clear all classes</LinkBtn>
          </div>
        </Disclosure>
        <RunButton busy={running && where === 'classify'} disabled={!canRun || running} onClick={() => void run()}
          cancelStages={['classify_ground', 'terrain']} label="Find the ground" busyLabel="Finding the ground…" pct={pct}
          title="Classify the ground points across the whole cloud; running again starts from scratch" />
        {outcome(['classify', 'reset'])}
      </Section>

      <Section title="2 · Terrain models" sub="DTM · DSM · CHM">
        <Note>The ground (DTM), the top surface (DSM) and the canopy height (CHM) on a grid, with slope, wetness and the like: shown in Layers, written as GeoTIFF for GIS.</Note>
        <Row label="Canopy">
          <Segmented value={dsmMethod} onChange={setDsmMethod} label="Canopy surface" options={[
            { v: 'p2r', label: 'Highest point', title: 'The highest point in each cell, above the ground under it' },
            { v: 'pit_free', label: 'Pit-free', title: 'Layered surfaces and a small close fill the gaps between crowns (Khosravipour 2014)' },
          ]} />
        </Row>
        <RunButton busy={running && where === 'terrain'} disabled={!canTerrain || running} onClick={() => void computeTerrain()}
          cancelStages={['terrain', 'classify_ground']} label="Make terrain models" busyLabel="Making models…" pct={pct} secondary
          title="Compute DTM, DSM and CHM from the ground points, and write them as .asc and .tif" />
        {terrain && !running && where === 'terrain' && (
          <div className="flex flex-col gap-0.5 text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
            <Ok>Canopy up to {terrain.chmMax.toFixed(1)} m · ground {terrain.dtmMin.toFixed(1)}–{terrain.dtmMax.toFixed(1)} m</Ok>
            <Note>{terrain.cols} × {terrain.rows} cells of {terrain.cellSize.toFixed(2)} m, in Layers</Note>
            <PathLine path={terrain.outDir} label="Written to" />
          </div>
        )}
        {where === 'terrain' && error && <Err>{error}</Err>}
      </Section>

      <Section title="3 · Height above ground">
        {hagName ? (
          <>
            <Note>This cloud has a height-above-ground column, <span className="mono" style={{ color: 'var(--text-dim)' }}>{hagName}</span>.</Note>
            <div className="grid grid-cols-2 gap-1.5">
              <Btn disabled={!api || running} onClick={() => setDisplay({ colorMode: `extra:${hagName}` })} title="Colour the cloud by it">Colour by it</Btn>
              <Btn disabled={!desktop?.octreeRemoveExtra || running} onClick={() => void resetHag()} title="Remove the column, to compute it again">Remove…</Btn>
            </div>
          </>
        ) : (
          <>
            <Note>Every point's height above the ground under it, as a column of its own (4 bytes a point). The heights stay as they are, so an export keeps the real elevation.</Note>
            <RunButton busy={running && where === 'hag'} disabled={!canNormalize || running} onClick={() => void normalize()}
              label="Add height above ground" busyLabel="Adding…" pct={pct} secondary />
          </>
        )}
        {outcome(['hag', 'export'])}
        <LinkBtn onClick={() => { if (canExportNormalized && !running) void exportNormalized(); }}
          title="Export the cloud (LAS, LAZ, TXT, PLY or E57) with Z as height above the ground">
          Export a copy with heights above ground…
        </LinkBtn>
      </Section>
    </div>
  );
}
