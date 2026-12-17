// Fine registration — two datasets of one plot, put on each other to
// the millimetre, with the figure that says how sure the millimetre is.
//
// The Cloud registration panel measures a horizontal shift from tree
// skeletons and applies it losslessly; it cannot rotate, and it needs
// skeletons. This panel registers two DATASETS in six degrees of
// freedom from their surfaces (src-tauri commands/register.rs): a
// pyramid of decimations, symmetric point-to-plane ICP with a robust
// kernel, and at the solution the covariance — the standard error of
// every parameter — and the observability of the fit, so a flat field
// that fixed height and tilt and nothing else says so instead of
// returning the horizontal shift it chose.
//
//   MEASURE — reports; nothing moves. The start is the two as they
//   stand, a manual offset, the stored skeleton alignment, or an
//   automatic coarse search by stems and crowns.
//
//   APPLY — the moving dataset written as a NEW dataset through the
//   transform, every label and column kept, the move recorded in its
//   metadata. The source is never touched: removing the copy undoes it.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import { panelScope, usePanelState } from './panelSession';
import { onOctreeProgress } from '../../persistence/octreeStore';
import { cancelStage, canCancel } from '../../ui/cancelStage';
import { sameDir, findDir } from '../../persistence/datasetDirs';
import {
  FINE_REG_DEFAULTS, REGISTER_STAGE, TRANSFORM_STAGE, coarseVerdict, constraintVerdict, copyOutDir,
  defaultCopyName, describeTranslation, histogramBars, isWorthApplying, lengthText, plusMinus, quotedStdErr,
  registerStageLabel, rotationAtPlotEdge, stemSourceText, stemsVerdict,
  type FineRegistrationReport, type RegisterDof, type RegisterInitMode, type RegisterKernel, type RegisterMethod,
} from './fineRegistration';
import {
  Disclosure, Err, Labeled, Lead, LinkBtn, MethodList, NextStep, Note, Num, Ok, Row, RunButton, Section, Segmented, Warn,
  changedSummary,
} from './panelUi';
import { CloudRow, CloudSelect, Figures, RunRow, StopButton } from './cloudPair';

interface Desktop {
  octreeRegister?: (
    referenceDir: string, movingDir: string,
    init: { mode: RegisterInitMode; dx?: number; dy?: number; dz?: number; yawDeg?: number; searchRadius?: number; yawRangeDeg?: number; dtmCell?: number; featureVoxel?: number },
    params: {
      method: RegisterMethod; kernel: RegisterKernel; dof: RegisterDof; voxel: number; levels: number; maxCorrDist: number;
      maxIters: number; normalK: number; maxNormalAngleDeg: number; kernelFloor: number; maxPoints: number; jackknifeBlock: number;
    },
  ) => Promise<FineRegistrationReport>;
  octreeTransformDataset?: (
    octreeDir: string, outDir: string, name: string, matrix: number[], record?: Record<string, unknown>,
  ) => Promise<{ outDir: string; pointCount: number; tileCount: number; durationMs: number }>;
  octreeStageRunning?: (stage: string) => Promise<boolean>;
}

type Busy = 'measure' | 'apply' | null;

/** Where the fit begins: one row each, what it suits on the right; the
 *  chosen one's note says how it works and what it needs. */
const STARTS: Array<{ v: RegisterInitMode; label: string; suits: string; when: string; note: string }> = [
  { v: 'current', label: 'As they stand', suits: 'already close',
    when: 'The clouds already sit within reach of each other — two georeferenced epochs, a plot after the Cloud registration shift.',
    note: 'The fit starts from where the two are now, so they must lie within the reach below of each other: two georeferenced epochs, or a plot after the Cloud registration shift.' },
  { v: 'skeleton', label: 'Stored skeleton alignment', suits: 'from Cloud registration',
    when: 'The Cloud registration panel’s measurement beside the moving cloud, against this reference, inverted.',
    note: 'Starts from the offset Cloud registration measured and stored beside the moving cloud, against this reference.' },
  { v: 'auto', label: 'Stems and crowns', suits: 'metres off',
    when: 'The moving cloud’s stems and crown tops voted onto the reference’s over the search radius and a fan of yaw, refined stem to stem, the height from the two grounds. Both clouds need a ground classification.',
    note: 'The moving cloud’s stems and crown tops are voted onto the reference’s within the search radius and a fan of headings, then refined stem to stem; the height comes from the two grounds. Both clouds need the ground classified.' },
  { v: 'stems', label: 'Stem maps', suits: 'any offset · ground scans',
    when: 'The stems of both clouds at breast height — the forest pass’s where it has run, otherwise found now from four thin slices above the ground — matched pair by pair by their spacing and thickness: any heading, any offset, no skeletons.',
    note: 'Where the stems stand and how thick they are: the stems at breast height in both clouds (the forest pass’s, or found now 0.8–2.2 m above the ground, which needs the ground classified), matched pair by pair. Any heading, any offset. A start only: the fit then adds the tilt.' },
  { v: 'features', label: 'Surface features', suits: 'any offset',
    when: 'FPFH histograms on both clouds whole, paired; transforms tried from triples of pairs that agree on their distances; the one that lands most of the cloud on the reference wins. Any heading, any offset. No ground classification needed. A start only.',
    note: 'Surface-shape histograms (FPFH) on both clouds, paired; the transform that lands the most of the cloud on the reference wins. Any heading, any offset, no ground classification. A start only.' },
  { v: 'manual', label: 'An offset you know', suits: 'GNSS log, survey',
    when: 'An offset you know — from a GNSS log, a survey, another tool — about the moving cloud’s centre.',
    note: 'An offset from a GNSS log, a survey or another tool, about the moving cloud’s centre; yaw counter-clockwise seen from above.' },
];

/** The fit's settings, in the panel's units. */
const DEFAULT_FIT = {
  voxelCm: FINE_REG_DEFAULTS.voxelCm,
  maxCorrDist: FINE_REG_DEFAULTS.maxCorrDist,
  method: FINE_REG_DEFAULTS.method,
  kernel: FINE_REG_DEFAULTS.kernel,
  levels: FINE_REG_DEFAULTS.levels,
  maxIters: FINE_REG_DEFAULTS.maxIters,
  normalK: FINE_REG_DEFAULTS.normalK,
  maxNormalAngleDeg: FINE_REG_DEFAULTS.maxNormalAngleDeg,
  kernelFloorMm: FINE_REG_DEFAULTS.kernelFloorMm,
  maxPoints: FINE_REG_DEFAULTS.maxPoints,
};
type FitSettings = typeof DEFAULT_FIT;

/** A typed number, or the default when the field holds none. */
function num(v: number, fallback: number): number { return Number.isFinite(v) ? v : fallback; }
/** Same, for a count: rounded, and never below `min` (default 1). */
function count(v: number, fallback: number, min = 1): number { return Number.isFinite(v) ? Math.max(min, Math.round(v)) : fallback; }

export default function FineRegistrationPanel() {
  const { octree, octreeList, api, dirty, refreshDatasets, setRegistrationError, togglePanel, visiblePanels } = useOctreeShell();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  // The measurement outlives the panel, with the two clouds it is of and
  // the copy's name: closing the panel and opening it again on the same
  // dataset shows it, ready to apply, and a run that ends while the panel
  // is closed lands here all the same (see panelSession.ts).
  const kept = panelScope('finereg', octree?.dir);
  const [referenceDir, setReferenceDir] = usePanelState(kept, 'referenceDir', '');
  const [movingDir, setMovingDir] = usePanelState(kept, 'movingDir', '');
  const [init, setInit] = useState<RegisterInitMode>(FINE_REG_DEFAULTS.init);
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [dz, setDz] = useState(0);
  const [yaw, setYaw] = useState(0);
  const [searchRadius, setSearchRadius] = useState(FINE_REG_DEFAULTS.searchRadius);
  const [yawRange, setYawRange] = useState(FINE_REG_DEFAULTS.yawRangeDeg);
  const [featureVoxel, setFeatureVoxel] = useState(FINE_REG_DEFAULTS.featureVoxel);
  const [dof, setDof] = useState<RegisterDof>(FINE_REG_DEFAULTS.dof);
  const [fit, setFit] = useState<FitSettings>(DEFAULT_FIT);
  const setF = (patch: Partial<FitSettings>) => setFit((f) => ({ ...f, ...patch }));
  const [advanced, setAdvanced] = useState(false);
  const [copyName, setCopyName] = usePanelState(kept, 'copyName', '');

  const [busy, setBusy] = usePanelState<Busy>(kept, 'busy', null);
  const [pct, setPct] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [orphanRun, setOrphanRun] = useState(false);
  const [error, setError] = usePanelState<string | null>(kept, 'error', null);
  const [note, setNote] = usePanelState<string | null>(kept, 'note', null);
  // Which step the note and the error belong under.
  const [where, setWhere] = usePanelState<'measure' | 'apply'>(kept, 'where', 'measure');
  const [result, setResult] = usePanelState<FineRegistrationReport | null>(kept, 'result', null);
  const [levelsOpen, setLevelsOpen] = useState(false);

  // The moving cloud defaults to the open one — it is the one being
  // worked on — and the reference to the first other dataset.
  useEffect(() => {
    if (octreeList.length === 0) return;
    if (!movingDir || !findDir(octreeList, movingDir)) {
      setMovingDir((findDir(octreeList, octree?.dir) ?? octreeList[0]).dir);
    }
  }, [octreeList, octree?.dir, movingDir]);
  const referenceCandidates = octreeList.filter((e) => !sameDir(e.dir, movingDir));
  useEffect(() => {
    if (referenceDir && referenceCandidates.some((e) => sameDir(e.dir, referenceDir))) return;
    setReferenceDir(referenceCandidates[0]?.dir ?? '');
  }, [referenceDir, referenceCandidates]);

  const referenceEntry = findDir(octreeList, referenceDir);
  const movingEntry = findDir(octreeList, movingDir);
  const referenceName = referenceEntry?.name ?? referenceDir;
  const movingName = movingEntry?.name ?? movingDir;
  const movingIsOpen = sameDir(movingDir, octree?.dir);

  // Progress on the run's own channel, and its Stop.
  useEffect(() => {
    if (!busy) return;
    const stage = busy === 'measure' ? REGISTER_STAGE : TRANSFORM_STAGE;
    let unsub: (() => void) | null = null;
    let cancelled = false;
    onOctreeProgress((s, p) => { if (s === stage) setPct(p); })
      .then((u) => { if (cancelled) u(); else unsub = u; });
    return () => { cancelled = true; unsub?.(); };
  }, [busy]);
  const stop = useCallback(() => {
    setStopping(true);
    cancelStage(busy === 'apply' ? TRANSFORM_STAGE : REGISTER_STAGE);
  }, [busy]);
  // A run this panel did not start — the page was reloaded under one.
  useEffect(() => {
    if (!desktop?.octreeStageRunning || busy) return;
    let alive = true;
    const ask = desktop.octreeStageRunning;
    const poll = async () => {
      try { const r = await ask(REGISTER_STAGE); if (alive) setOrphanRun(r); } catch { /* not in this build */ }
    };
    void poll();
    const t = setInterval(poll, 5000);
    return () => { alive = false; clearInterval(t); };
  }, [desktop, busy]);

  const saveOpenIfNeeded = useCallback(async () => {
    if (dirty && api) await api.save();
  }, [dirty, api]);

  // ---- Measure -----------------------------------------------------
  const measure = useCallback(async () => {
    if (!desktop?.octreeRegister || !referenceDir || !movingDir || sameDir(referenceDir, movingDir)) return;
    setBusy('measure'); setWhere('measure'); setError(null); setNote(null); setPct(0); setStopping(false); setResult(null);
    try {
      // The clouds are read from disk: the open one's edits go there first.
      await saveOpenIfNeeded();
      const r = await desktop.octreeRegister(referenceDir, movingDir, {
        mode: init,
        dx: num(dx, 0), dy: num(dy, 0), dz: num(dz, 0), yawDeg: num(yaw, 0),
        searchRadius: Math.min(500, Math.max(1, num(searchRadius, FINE_REG_DEFAULTS.searchRadius))),
        yawRangeDeg: Math.min(180, Math.max(0, num(yawRange, FINE_REG_DEFAULTS.yawRangeDeg))),
        dtmCell: FINE_REG_DEFAULTS.dtmCell,
        featureVoxel: Math.max(0.02, num(featureVoxel, FINE_REG_DEFAULTS.featureVoxel)),
      }, {
        method: fit.method, kernel: fit.kernel, dof,
        voxel: Math.max(0.005, num(fit.voxelCm, FINE_REG_DEFAULTS.voxelCm)) / 100,
        levels: Math.min(8, count(fit.levels, FINE_REG_DEFAULTS.levels)),
        maxCorrDist: Math.max(0.01, num(fit.maxCorrDist, FINE_REG_DEFAULTS.maxCorrDist)),
        maxIters: count(fit.maxIters, FINE_REG_DEFAULTS.maxIters),
        normalK: count(fit.normalK, FINE_REG_DEFAULTS.normalK, 4),
        maxNormalAngleDeg: Math.min(180, Math.max(1, num(fit.maxNormalAngleDeg, FINE_REG_DEFAULTS.maxNormalAngleDeg))),
        kernelFloor: Math.max(0, num(fit.kernelFloorMm, FINE_REG_DEFAULTS.kernelFloorMm)) / 1000,
        maxPoints: count(fit.maxPoints, FINE_REG_DEFAULTS.maxPoints, 1000),
        jackknifeBlock: FINE_REG_DEFAULTS.jackknifeBlock,
      });
      setResult(r);
      // The M3C2 panel can take this as its registration error.
      setRegistrationError({ metres: r.report.positionStdErr, movingName: r.movingName, referenceName: r.referenceName });
      if (!copyName.trim()) setCopyName(defaultCopyName(r.movingName));
      const v = constraintVerdict(r.report.condition, r.report.weakest);
      setNote(`Measured in ${r.seconds.toFixed(1)} s over ${r.movingPoints.toLocaleString()} moving and ${r.referencePoints.toLocaleString()} reference cells; ${v.label}. Nothing has moved.`);
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (m.startsWith('Stopped')) setNote(m); else setError(m);
    } finally {
      setBusy(null); setStopping(false); setPct(0);
    }
  }, [desktop, referenceDir, movingDir, init, dx, dy, dz, yaw, searchRadius, yawRange, featureVoxel, fit, dof,
    saveOpenIfNeeded, copyName, setRegistrationError, setBusy, setWhere, setError, setNote, setResult, setCopyName]);

  // ---- Apply -------------------------------------------------------
  const apply = useCallback(async () => {
    if (!desktop?.octreeTransformDataset || !result || !movingDir) return;
    const name = (copyName.trim() || defaultCopyName(result.movingName));
    setBusy('apply'); setWhere('apply'); setError(null); setNote(null); setPct(0); setStopping(false);
    try {
      if (movingIsOpen) await saveOpenIfNeeded();
      const out = await desktop.octreeTransformDataset(movingDir, copyOutDir(movingDir, name), name, result.matrix, {
        referenceDir: result.referenceDir,
        referenceName: result.referenceName,
        initMode: result.initMode,
        rmse: result.report.rmse,
        sigma: result.report.sigma,
        inliers: result.report.inliers,
        translation: result.report.translation,
        translationStdErr: result.report.translationStdErr,
        rotationDeg: result.report.rotationDeg,
        rotationStdErrDeg: result.report.rotationStdErrDeg,
        wellConstrained: result.report.wellConstrained,
      });
      await refreshDatasets?.();
      setNote(`Wrote ${name}: ${out.pointCount.toLocaleString()} points moved onto ${result.referenceName}, every label kept, the move recorded in its metadata. `
        + `${result.movingName} itself is untouched — remove it, or keep it, in Layers.`);
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (m.startsWith('Stopped')) setNote(m); else setError(m);
    } finally {
      setBusy(null); setStopping(false); setPct(0);
    }
  }, [desktop, result, movingDir, copyName, movingIsOpen, saveOpenIfNeeded, refreshDatasets, setBusy, setWhere, setError, setNote]);

  /** Everything this panel produced, gone: the measurement and its
   *  note. It never wrote into a cloud; a copy it wrote is a dataset in
   *  Layers, removed there. */
  const clearAll = useCallback(() => {
    setResult(null); setError(null); setNote(null);
    setRegistrationError(null);
  }, [setRegistrationError, setResult, setError, setNote]);

  // ---- Derived display ---------------------------------------------
  const edge = useMemo(() => {
    if (!result || !movingEntry) return 0;
    return rotationAtPlotEdge(result.report.rotationDeg, movingEntry.bboxMin, movingEntry.bboxMax);
  }, [result, movingEntry]);
  const verdict = result ? constraintVerdict(result.report.condition, result.report.weakest) : null;
  const worth = !!result && !!movingEntry && isWorthApplying(result, movingEntry.bboxMin, movingEntry.bboxMax);
  const canMeasure = !!desktop?.octreeRegister && !!referenceDir && !!movingDir && !sameDir(referenceDir, movingDir) && !busy && !orphanRun;
  // A kept measurement is of the two clouds it was taken on. With either
  // pick changed since, its matrix belongs to another pair: shown, but
  // never written through.
  const resultFitsPicks = !!result && sameDir(result.referenceDir, referenceDir) && sameDir(result.movingDir, movingDir);
  const canApply = !!desktop?.octreeTransformDataset && !!result && !busy && worth && resultFitsPicks;
  const bars = result ? histogramBars(result.report.histBins) : [];

  const start = STARTS.find((x) => x.v === init) ?? STARTS[0];
  const sizeTag = (e: { pointCount: number }) => ` · ${e.pointCount.toLocaleString()} pts`;
  const moreSummary = changedSummary(fit, DEFAULT_FIT,
    { method: 'objective', kernel: 'kernel', levels: 'levels', maxIters: 'iterations', normalK: 'k', maxNormalAngleDeg: 'angle', kernelFloorMm: 'floor', maxPoints: 'points' },
    { maxNormalAngleDeg: '°', kernelFloorMm: 'mm' });
  const outcome = (at: 'measure' | 'apply') => where === at && (
    <>
      {note && !error && (where === 'apply' && !note.startsWith('Stopped') ? <Ok>{note}</Ok> : <Note>{note}</Note>)}
      {error && <Err>{error}</Err>}
    </>
  );
  const se = (v: number, blocks: number) => quotedStdErr(v, blocks);
  const writeLabel = result
    ? (!resultFitsPicks ? 'Measure this pair first' : worth ? `Write ${movingName} moved onto ${result.referenceName}` : 'Nothing to move — under half a millimetre')
    : 'Write the moved copy — measure first';

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Puts one dataset on another to the millimetre, from their surfaces, and says how sure each figure is. The
        moved cloud is written as a new dataset; the original is never touched.
      </Lead>
      {orphanRun && !busy && (
        <Warn>A registration started before this panel opened is still running. <LinkBtn onClick={stop}>Stop it</LinkBtn></Warn>
      )}

      {/* -------- 1. The two clouds -------- */}
      <Section title="1 · The two clouds">
        <CloudRow label="Reference" role="Stays where it is and is taken to be right.">
          <CloudSelect value={referenceDir} onChange={setReferenceDir} entries={referenceCandidates} openDir={octree?.dir}
            tag={sizeTag} disabled={!!busy}
            empty="No other cloud in the project. The reference is the other epoch or sensor over the same plot — import it and it appears here." />
        </CloudRow>
        <CloudRow label="Moving" role="The cloud that is off. It is written, moved onto the reference, as a new dataset.">
          <CloudSelect value={movingDir} onChange={setMovingDir} entries={octreeList} openDir={octree?.dir}
            tag={sizeTag} disabled={!!busy} empty="No dataset in the project yet — import one (Layers → Import)." />
        </CloudRow>
      </Section>

      {/* -------- 2. Start -------- */}
      <Section title="2 · Where the fit starts">
        <MethodList value={init} onChange={setInit} options={STARTS} />
        <Note>{start.note}</Note>
        {init === 'features' && (
          <Num label="Feature cell" unit="m" value={featureVoxel} min={0.02} step={0.05} onChange={setFeatureVoxel}
            hint="The thinning the features are computed on. 0.3 m for a plot; 0.15 for thin stems, larger for a long walk." />
        )}
        {init === 'auto' && (<>
          <Num label="Search radius" unit="m" value={searchRadius} min={1} max={500} step={1} onChange={setSearchRadius}
            hint="How far the moving cloud may have to move. 30 m covers a plot centre from a handheld GNSS." />
          <Num label="Heading ±" unit="°" value={yawRange} min={0} max={180} step={1} onChange={setYawRange}
            hint="The fan of headings tried, in quarter-degree steps to ±10°, degree steps beyond; 180 for a heading unknown." />
        </>)}
        {init === 'manual' && (<>
          <Num label="East" unit="m" value={dx} min={-100000} max={100000} step={0.01} onChange={setDx} />
          <Num label="North" unit="m" value={dy} min={-100000} max={100000} step={0.01} onChange={setDy} />
          <Num label="Up" unit="m" value={dz} min={-10000} max={10000} step={0.01} onChange={setDz} />
          <Num label="Yaw" unit="°" value={yaw} min={-360} max={360} step={0.1} onChange={setYaw}
            hint="Counter-clockwise seen from above, about the moving cloud's centre." />
        </>)}
      </Section>

      {/* -------- 3. Measure -------- */}
      <Section title="3 · Measure" sub="nothing moves yet">
        <Row label="Freedom" title="Full: rotation and translation. Levelled: translation and yaw only — a levelled instrument stays level. Shifts only: no rotation.">
          <Segmented value={dof} onChange={setDof} label="Freedom" options={[
            { v: 'full', label: 'Full · 6', title: 'Three shifts and three rotations' },
            { v: 'levelled', label: 'Levelled · 4', title: 'Three shifts and the heading: a levelled instrument stays level' },
            { v: 'translation', label: 'Shifts · 3', title: 'East, north and up; no rotation' },
          ]} />
        </Row>
        <Num label="Finest cell" unit="cm" value={fit.voxelCm} min={0.5} step={1} onChange={(v) => setF({ voxelCm: v })}
          hint="The finest thinning; the coarser levels are 2, 4 and 8 times it. 5 cm is fast and sub-millimetre on a plot; 2 cm for the last tenth." />
        <Num label="Reach" unit="m" value={fit.maxCorrDist} min={0.01} step={0.1} onChange={(v) => setF({ maxCorrDist: v })}
          hint="How far apart a pair of points may be at the coarsest level, halved per level. Larger than the start is off by." />
        <Disclosure title="More options" open={advanced} setOpen={setAdvanced} summary={moreSummary}>
          <Row label="Objective" title="Symmetric (Rusinkiewicz 2019) uses both clouds' normals and converges from further; point-to-plane is the classic; point-to-point needs no surfaces.">
            <Segmented value={fit.method} onChange={(v) => setF({ method: v })} label="Objective" options={[
              { v: 'symmetric', label: 'Symmetric', title: 'Symmetric point-to-plane: both clouds’ normals; converges from further' },
              { v: 'pointToPlane', label: 'Point–plane', title: 'Point-to-plane, the classic' },
              { v: 'gicp', label: 'Plane–plane', title: 'Plane-to-plane (GICP)' },
              { v: 'pointToPoint', label: 'Point–point', title: 'Point-to-point: needs no surfaces' },
            ]} />
          </Row>
          <Row label="Weight" title="The robust weight. Welsch and Cauchy are smooth; Tukey cuts hard; none weighs every pair the same.">
            <Segmented value={fit.kernel} onChange={(v) => setF({ kernel: v })} label="Robust weight" options={[
              { v: 'welsch', label: 'Welsch' }, { v: 'cauchy', label: 'Cauchy' }, { v: 'tukey', label: 'Tukey' }, { v: 'none', label: 'None' },
            ]} />
          </Row>
          <Num label="Levels" unit="" value={fit.levels} min={1} max={8} step={1} onChange={(v) => setF({ levels: Math.round(v) })} hint="Pyramid levels, 1–8." />
          <Num label="Iterations per level" unit="" value={fit.maxIters} min={1} step={10} onChange={(v) => setF({ maxIters: Math.round(v) })} hint="At most." />
          <Num label="Normal neighbours" unit="k" value={fit.normalK} min={4} step={1} onChange={(v) => setF({ normalK: Math.round(v) })} hint="The neighbours each normal is fitted to." />
          <Num label="Normal angle" unit="°" value={fit.maxNormalAngleDeg} min={1} max={180} step={5} onChange={(v) => setF({ maxNormalAngleDeg: v })} hint="Pairs whose normals disagree by more are dropped." />
          <Num label="Noise floor" unit="mm" value={fit.kernelFloorMm} min={0} step={0.5} onChange={(v) => setF({ kernelFloorMm: v })} hint="The robust scale never shrinks below this: the instruments' noise." />
          <Num label="Points per level" unit="" value={fit.maxPoints} min={1000} step={100000} onChange={(v) => setF({ maxPoints: Math.round(v) })} hint="At most, per cloud; more are thinned." />
          <LinkBtn onClick={() => setFit(DEFAULT_FIT)}>Back to the defaults</LinkBtn>
        </Disclosure>
        <RunRow stop={busy === 'measure' && (
          <StopButton onClick={stop} stopping={stopping} disabled={!canCancel()} title="Stop the run. A stopped measurement changes nothing." />
        )}>
          <RunButton busy={busy === 'measure'} disabled={!canMeasure} onClick={() => void measure()}
            label={result ? 'Measure again' : 'Measure'} busyLabel={registerStageLabel(pct, init)} pct={pct}
            title="Read both clouds over their overlap, fit coarse to fine, report the transform with its standard errors. Nothing moves." />
        </RunRow>

        {/* -------- Result -------- */}
        {result && verdict && busy !== 'measure' && (
          <div className="flex flex-col gap-2">
            <Ok>{result.movingName} is off by {describeTranslation(result.report.translation)}</Ok>
            <div className="text-[11.5px]" style={{ color: verdict.color, lineHeight: 1.45 }}>
              {Number.isFinite(result.report.condition) ? <span className="mono">κ {result.report.condition < 1000 ? result.report.condition.toFixed(0) : result.report.condition.toExponential(1)} · </span> : null}
              {verdict.label}
            </div>
            {!verdict.ok && (
              <Warn>
                The fit converged, but the clouds&rsquo; geometry does not fix {result.report.weakest}: that part of the transform is
                where the solver left it, not where the plot is. A flat field without stems does this. Check it by eye before writing.
              </Warn>
            )}
            {!resultFitsPicks && (
              <Warn>This measurement is of {result.movingName} onto {result.referenceName}, not of the two chosen above. Measure this pair to write it.</Warn>
            )}
            <Figures rows={[
              ['Fit', `${result.report.converged ? 'converged' : 'did not converge'} · ${result.report.iterations} iterations over ${result.report.levels.length} levels`],
              ['East', plusMinus(result.report.translation[0], quotedStdErr(result.report.translationStdErr[0], result.report.translationStdErrBlocks[0]), 'm')],
              ['North', plusMinus(result.report.translation[1], se(result.report.translationStdErr[1], result.report.translationStdErrBlocks[1]), 'm')],
              ['Up', plusMinus(result.report.translation[2], se(result.report.translationStdErr[2], result.report.translationStdErrBlocks[2]), 'm')],
              ['Roll', plusMinus(result.report.rotationDeg[0], se(result.report.rotationStdErrDeg[0], result.report.rotationStdErrDegBlocks[0]), 'deg')],
              ['Pitch', plusMinus(result.report.rotationDeg[1], se(result.report.rotationStdErrDeg[1], result.report.rotationStdErrDegBlocks[1]), 'deg')],
              ['Yaw', plusMinus(result.report.rotationDeg[2], se(result.report.rotationStdErrDeg[2], result.report.rotationStdErrDegBlocks[2]), 'deg')],
              ['Error bars', Number.isFinite(result.report.translationStdErrBlocks[0]) ? `jackknife over ${result.report.jackknifeBlocks} blocks` : 'independent residuals (too few blocks)',
                undefined, 'The larger of the independent-residual standard error and the spatial block jackknife’s, which counts what neighbouring pairs share once.'],
              ["A moved point's uncertainty", lengthText(result.report.positionStdErr), undefined, 'At the cloud’s RMS radius: the error bars combined. M3C2 can take it as its registration error.'],
              ['Rotation at the edge', lengthText(edge), undefined, 'What the rotation amounts to at the plot’s edge'],
              ['Residual RMS · median · σ', `${lengthText(result.report.rmse)} · ${lengthText(result.report.medianAbs)} · ${lengthText(result.report.sigma)}`, undefined, 'Residual RMS, median and robust σ of the final pairs'],
              ['Inliers · overlap', `${result.report.inliers.toLocaleString()} (${(result.report.inlierFraction * 100).toFixed(1)} %) · ${(result.report.overlapFraction * 100).toFixed(1)} %`],
              result.global && ['Feature search', `${(result.global.overlap * 100).toFixed(0)} % of the cloud on the reference · ${result.global.inliers} of ${result.global.correspondences} pairs · ${result.global.iterations.toLocaleString()} draws`],
              result.stems && ['Stem maps', `${result.stems.matched} of ${result.stems.movingStems} stems paired (RMS ${lengthText(result.stems.rms)}) · ${result.stems.yawDeg.toFixed(2)}° · runner-up ${result.stems.runnerUp} · ${stemsVerdict(result.stems.matched, result.stems.runnerUp)}`,
                undefined, `Reference: ${stemSourceText(result.stems.referenceSource)}; moving: ${stemSourceText(result.stems.movingSource)}. ${result.stems.hypotheses.toLocaleString()} hypotheses judged.`],
              result.coarse && ['Coarse search', `${result.coarse.dx >= 0 ? '+' : '−'}${Math.abs(result.coarse.dx).toFixed(2)} m, ${result.coarse.dy >= 0 ? '+' : '−'}${Math.abs(result.coarse.dy).toFixed(2)} m, ${result.coarse.yawDeg.toFixed(2)}° · ${result.coarse.matchedTrees} stems matched · ${coarseVerdict(result.coarse.confidence)}`],
            ]} />
            <div className="flex flex-col gap-1">
              <div className="flex items-end gap-px" style={{ height: 36 }} title={`Signed plane residuals of the final pairs, ${(result.report.histWidth * 1000).toFixed(2)} mm per bar over ±${(-result.report.histMin * 1000).toFixed(0)} mm; the marked bar holds zero.`}>
                {bars.map((b, i) => (
                  <div key={i} style={{ flex: 1, height: `${Math.max(2, b.h * 100)}%`, background: b.centre ? 'var(--accent)' : 'var(--text-mute)', opacity: b.centre ? 1 : 0.55 }} />
                ))}
              </div>
              <Note>The residuals of the final pairs; the marked bar holds zero.</Note>
            </div>
            <Disclosure title="Each level" open={levelsOpen} setOpen={setLevelsOpen} summary={`${result.report.levels.length} levels`}>
              <table className="mono text-[11px]" style={{ color: 'var(--text-mute)', borderCollapse: 'collapse' }}>
                <thead><tr>{['cell', 'reach', 'ref', 'moving', 'iters', 'RMS', 'inliers'].map((h) => <th key={h} className="font-normal" style={{ textAlign: 'right', paddingRight: 8 }}>{h}</th>)}</tr></thead>
                <tbody>
                  {result.report.levels.map((l, i) => (
                    <tr key={i} style={{ color: 'var(--text)' }}>
                      <td style={{ textAlign: 'right', paddingRight: 8 }}>{(l.voxel * 100).toFixed(0)} cm</td>
                      <td style={{ textAlign: 'right', paddingRight: 8 }}>{l.corrDist.toFixed(2)} m</td>
                      <td style={{ textAlign: 'right', paddingRight: 8 }}>{l.referencePoints.toLocaleString()}</td>
                      <td style={{ textAlign: 'right', paddingRight: 8 }}>{l.movingPoints.toLocaleString()}</td>
                      <td style={{ textAlign: 'right', paddingRight: 8 }}>{l.iterations}{l.converged ? '' : ' ·'}</td>
                      <td style={{ textAlign: 'right', paddingRight: 8 }}>{lengthText(l.rmse)}</td>
                      <td style={{ textAlign: 'right', paddingRight: 8 }}>{l.inliers.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Disclosure>
          </div>
        )}
        {outcome('measure')}
      </Section>

      {/* -------- 4. Write -------- */}
      <Section title="4 · Write the moved copy">
        <Labeled label="Name of the copy" title="A new dataset beside the source under the project's octrees directory. The source is never touched.">
          <input type="text" value={copyName} onChange={(e) => setCopyName(e.target.value)} spellCheck={false}
            placeholder={result ? defaultCopyName(result.movingName) : 'measure first'}
            className="text-[12px] rounded-md px-2 py-1 w-full"
            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', outline: 'none' }} />
        </Labeled>
        <Note>
          Every point goes through the transform onto a fresh grid a tenth of the source&rsquo;s step, with every label and
          column kept and the move recorded in its metadata. The source stays — removing the copy in Layers undoes the move.
        </Note>
        <RunRow stop={busy === 'apply' && (
          <StopButton onClick={stop} stopping={stopping} disabled={!canCancel()} title="Stop the run. A stopped copy is removed." />
        )}>
          <RunButton secondary busy={busy === 'apply'} disabled={!canApply} onClick={() => void apply()}
            label={writeLabel} busyLabel="Writing…" pct={pct}
            title="Every point through the transform onto a fresh grid a tenth of the source's step; deleted points gone, tree ids, labels and deadwood overrides baked in, every extra column kept, the CRS carried, species and review copied; the transform and the fit's figures recorded under `registration` in the copy's metadata." />
        </RunRow>
        {outcome('apply')}
        {where === 'apply' && note && !error && !busy && !note.startsWith('Stopped') && (
          <NextStep>
            Next: use the copy as the target from now on — for instance in{' '}
            <LinkBtn onClick={() => { if (!visiblePanels.has('m3c2')) togglePanel('m3c2'); }}>M3C2</LinkBtn>, which can take this
            registration&rsquo;s error.
          </NextStep>
        )}
        {result && !busy && (
          <LinkBtn onClick={clearAll} title="Drop the measurement, and the registration error handed to M3C2.">Clear the measurement</LinkBtn>
        )}
      </Section>
    </div>
  );
}
