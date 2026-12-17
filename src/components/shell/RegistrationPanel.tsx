// Cloud registration — two clouds of one plot, put on each other.
//
// A TLS plot and the HeliALS epoch flown over it are georeferenced by
// different people with different instruments, and the two can stand
// metres apart — tens, when a plot centre came from a handheld GNSS
// under canopy. Every tool here that pairs two clouds (Tree Skeleton
// Transfer, Tree growth, M3C2, the ALS ↔ TLS join) assumes they sit on
// each other, and none of them can tell a misregistration from a real
// difference: the transfer labels nothing right, growth reads as
// blowdown, M3C2 paints the whole plot as change.
//
// This panel measures the horizontal offset and fixes it.
//
//   MEASURE — src-tauri skelalign.rs. The REFERENCE cloud's tree
//   skeletons (built in Tree Skeleton Transfer, step 2) are voted onto
//   the TARGET's vertical structures and canopy tops: a shift over tens
//   of metres and a small rotation, refined tree by tree. THE
//   REFERENCE IS TAKEN TO BE RIGHT — a TLS plot's registration is the
//   tighter of the two — so the measurement is stored beside the
//   target (skeleton_alignment.json) as the transform from the
//   skeletons onto the target's trees.
//
//   CHECK — the reference's skeletons drawn over the target through
//   the transform, in the viewport or in the Compare view, where the
//   eye sees at once whether they stand on the stems.
//
//   APPLY — the target is moved by the inverse: a georeference shift
//   (octree_shift_georeference) that changes the offset the points are
//   quantised against, and nothing else. No point is rewritten, so it
//   is lossless and instant, and the opposite shift undoes it. An
//   offset cannot rotate, so the rotation is reported at the plot's
//   edge and stays in the stored alignment, which the transfer and the
//   Compare take the skeletons through.
//
// Registering is its own job, so it is its own panel: the transfer
// panel labels, this one moves clouds, and neither has to explain the
// other's controls.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOctreeShell, type SkeletonAlignment, type AlignmentParam } from './OctreeShellContext';
import { onOctreeProgress } from '../../persistence/octreeStore';
import { cancelStage, canCancel } from '../../ui/cancelStage';
import { confirmDialog } from '../../ui/dialogs';
import { sameDir, findDir } from '../../persistence/datasetDirs';
import type { SkeletonPlanar } from '../../persistence/skeletonPlanar';
import { guessFrame, suggestFrames } from './heightFrames';
import {
  ALIGN_STAGE, alignStageLabel, confidenceVerdict, degrees, describeShift, halfExtent,
  isWorthMoving, rotationAtEdge, shiftOntoReference,
} from './registration';
import { Btn, Check, Disclosure, Err, Lead, LinkBtn, Note, NextStep, Num, Ok, RunButton, Section, Warn } from './panelUi';
import { CloudRow, CloudSelect, Figures, RunRow, StopButton } from './cloudPair';

interface SkeletonInfo {
  pointCount: number; treeCount: number; skeletonSpacing: number;
  bytes: number; modifiedAt: number; path: string;
}
interface ShiftResult { dx: number; dy: number; offset: [number, number, number]; total: [number, number] }

interface Desktop {
  octreeSkeletonInfo?: (octreeDir: string) => Promise<SkeletonInfo | null>;
  octreeReadSkeletons?: (octreeDir: string) => Promise<SkeletonPlanar | null>;
  octreeSkeletonAlign?: (
    baselineDir: string, targetDir: string,
    opts?: { dtmCell?: number; searchRadius?: number; allowRotation?: boolean },
  ) => Promise<SkeletonAlignment>;
  octreeSkeletonAlignmentRead?: (targetDir: string) => Promise<SkeletonAlignment | null>;
  octreeSkeletonAlignmentClear?: (targetDir: string) => Promise<boolean>;
  octreeShiftGeoreference?: (octreeDir: string, dx: number, dy: number, note?: string) => Promise<ShiftResult>;
  octreeStageRunning?: (stage: string) => Promise<boolean>;
}

type Busy = 'measure' | 'shift' | 'view' | 'clear' | null;
/** Which step the last message belongs under. */
type Where = 'measure' | 'check' | 'move';

function param(a: SkeletonAlignment): AlignmentParam {
  return { dx: a.dx, dy: a.dy, theta: a.theta, cx: a.cx, cy: a.cy };
}

export default function RegistrationPanel() {
  const {
    octree, octreeList, api, dirty, skeletonOverlay, setSkeletonOverlay, compare, setCompare,
    togglePanel, visiblePanels, refreshDatasets, reloadActiveOctree,
  } = useOctreeShell();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  const [referenceDir, setReferenceDir] = useState('');
  // Until the user picks one, the reference follows the default — the
  // first cloud with skeletons, which arrives a moment after the list.
  const [refChosen, setRefChosen] = useState(false);
  const [targetDir, setTargetDir] = useState('');
  const [radius, setRadius] = useState(30);
  const [rotate, setRotate] = useState(true);
  const [busy, setBusy] = useState<Busy>(null);
  const [pct, setPct] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [orphanRun, setOrphanRun] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const [where, setWhere] = useState<Where>('measure');
  const [alignment, setAlignment] = useState<SkeletonAlignment | null>(null);
  const [through, setThrough] = useState(true);
  const [handEast, setHandEast] = useState(0);
  const [handNorth, setHandNorth] = useState(0);
  const [more, setMore] = useState(false);

  // Which clouds have skeletons: the reference has to, and the default
  // reference is the first one that does.
  const [info, setInfo] = useState<Record<string, SkeletonInfo | null>>({});
  const refreshInfo = useCallback(async () => {
    if (!desktop?.octreeSkeletonInfo) return;
    const out: Record<string, SkeletonInfo | null> = {};
    for (const e of octreeList) {
      try { out[e.dir] = await desktop.octreeSkeletonInfo(e.dir); } catch { out[e.dir] = null; }
    }
    setInfo(out);
  }, [desktop, octreeList]);
  // Again when the reference changes: its skeletons may have been built
  // in Tree Skeleton Transfer while this panel stood open.
  useEffect(() => { void refreshInfo(); }, [refreshInfo, referenceDir]);

  useEffect(() => {
    if (octreeList.length === 0) return;
    if (refChosen && referenceDir && findDir(octreeList, referenceDir)) return;
    const withSkeletons = octreeList.find((e) => info[e.dir]);
    const next = (withSkeletons ?? findDir(octreeList, octree?.dir) ?? octreeList[0]).dir;
    if (!sameDir(next, referenceDir)) setReferenceDir(next);
  }, [octreeList, info, referenceDir, refChosen, octree]);
  const chooseReference = useCallback((dir: string) => { setRefChosen(true); setReferenceDir(dir); }, []);
  const targetCandidates = octreeList.filter((e) => !sameDir(e.dir, referenceDir));
  useEffect(() => {
    const ok = targetDir && targetCandidates.some((e) => sameDir(e.dir, targetDir));
    if (ok) return;
    setTargetDir((findDir(targetCandidates, octree?.dir) ?? targetCandidates[0])?.dir ?? '');
  }, [octree?.dir, targetDir, targetCandidates]);

  const referenceEntry = findDir(octreeList, referenceDir);
  const targetEntry = findDir(octreeList, targetDir);
  const referenceName = referenceEntry?.name ?? referenceDir;
  const targetName = targetEntry?.name ?? targetDir;
  const targetIsOpen = sameDir(targetDir, octree?.dir);
  const referenceInfo = referenceDir ? info[referenceDir] : null;
  const frames = suggestFrames(
    referenceEntry ? guessFrame(referenceEntry.bboxMin[2], referenceEntry.bboxMax[2]) : 'unknown',
    targetEntry ? guessFrame(targetEntry.bboxMin[2], targetEntry.bboxMax[2]) : 'unknown',
  );

  // The stored measurement beside the target, whoever made it.
  const readAlignment = useCallback(async (dir: string) => {
    if (!desktop?.octreeSkeletonAlignmentRead || !dir) { setAlignment(null); return; }
    try { setAlignment(await desktop.octreeSkeletonAlignmentRead(dir)); } catch { setAlignment(null); }
  }, [desktop]);
  useEffect(() => { setError(null); setNote(null); void readAlignment(targetDir); }, [targetDir, readAlignment]);

  // Progress on the run's own channel, and its Stop.
  useEffect(() => {
    if (busy !== 'measure') return;
    let unsub: (() => void) | null = null;
    let cancelled = false;
    onOctreeProgress((stage, p) => { if (stage === ALIGN_STAGE) setPct(p); })
      .then((u) => { if (cancelled) u(); else unsub = u; });
    return () => { cancelled = true; unsub?.(); };
  }, [busy]);
  const stop = useCallback(() => { setStopping(true); cancelStage(ALIGN_STAGE); }, []);
  // A run this panel did not start — the page was reloaded under one —
  // is shown with the same Stop it would have had.
  useEffect(() => {
    if (!desktop?.octreeStageRunning || busy) return;
    let alive = true;
    const ask = desktop.octreeStageRunning;
    const poll = async () => {
      try { const r = await ask(ALIGN_STAGE); if (alive) setOrphanRun(r); } catch { /* not in this build */ }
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
    if (!desktop?.octreeSkeletonAlign || !referenceDir || !targetDir || sameDir(referenceDir, targetDir)) return;
    setBusy('measure'); setWhere('measure'); setError(null); setNote(null); setPct(0); setStopping(false);
    try {
      // The target's ground classification is read from disk.
      await saveOpenIfNeeded();
      const searchRadius = Math.min(300, Math.max(2, Number.isFinite(radius) ? radius : 30));
      const a = await desktop.octreeSkeletonAlign(referenceDir, targetDir, {
        searchRadius, allowRotation: rotate, dtmCell: 0.5,
      });
      setAlignment(a);
      setThrough(true);
      // The figures under the button say what was measured.
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (m.startsWith('Stopped')) setNote({ text: m, ok: false }); else setError(m);
    } finally {
      setBusy(null); setStopping(false); setPct(0);
    }
  }, [desktop, referenceDir, targetDir, radius, rotate, saveOpenIfNeeded]);

  // ---- Apply -------------------------------------------------------
  const shift = useCallback(async (dx: number, dy: number, why: string) => {
    if (!desktop?.octreeShiftGeoreference || !targetDir) return;
    setWhere('move');
    if (!isWorthMoving(dx, dy)) { setError(null); setNote({ text: 'Nothing to move: the shift is under a millimetre.', ok: false }); return; }
    setBusy('shift'); setError(null); setNote(null);
    try {
      // The open cloud's edits go to disk before its metadata changes
      // under it, and it is reopened afterwards in its new place.
      if (targetIsOpen) await saveOpenIfNeeded();
      const r = await desktop.octreeShiftGeoreference(targetDir, dx, dy, why);
      // Skeletons on screen were placed in the old frame.
      if (skeletonOverlay) setSkeletonOverlay(null);
      await refreshDatasets?.();
      if (targetIsOpen) await reloadActiveOctree?.();
      await readAlignment(targetDir);
      setNote({ ok: true, text: `Moved ${targetName} by ${describeShift(dx, dy)}; ${describeShift(r.total[0], r.total[1])} in total since import. `
        + 'No point was rewritten — the georeference offset moved and the points followed. The opposite shift undoes it.' });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, [desktop, targetDir, targetIsOpen, saveOpenIfNeeded, skeletonOverlay, setSkeletonOverlay, refreshDatasets, reloadActiveOctree, readAlignment, targetName]);

  const moved: [number, number] = alignment?.targetShifted ?? [0, 0];
  const hasMoved = isWorthMoving(moved[0], moved[1]);
  const remaining = alignment ? shiftOntoReference(alignment) : null;
  const applyShift = useCallback(() => {
    if (!remaining) return;
    void shift(remaining[0], remaining[1], `onto the skeletons of ${referenceName}`);
  }, [remaining, shift, referenceName]);
  const undoShift = useCallback(() => {
    void shift(-moved[0], -moved[1], 'undo the move onto the reference');
  }, [moved, shift]);
  const moveByHand = useCallback(() => {
    void shift(handEast, handNorth, 'by hand');
  }, [handEast, handNorth, shift]);

  const forget = useCallback(async () => {
    if (!desktop?.octreeSkeletonAlignmentClear || !targetDir) return;
    if (hasMoved && !await confirmDialog(
      `${targetName} stays where it was moved to — only the measurement is forgotten. Undo the move first if you want it back where it was.\n\nForget the measurement?`,
    )) return;
    setBusy('clear'); setWhere('move'); setError(null);
    try {
      await desktop.octreeSkeletonAlignmentClear(targetDir);
      setAlignment(null);
      setNote({ ok: true, text: 'Forgot the measurement. The skeletons on screen, if any, still stand where the alignment put them until they are shown again.' });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, [desktop, targetDir, hasMoved, targetName]);

  // ---- Check -------------------------------------------------------
  const overlayIsReference = !!skeletonOverlay && sameDir(skeletonOverlay.sourceDir, referenceDir);
  const loadSkeletons = useCallback(async (viaAlignment: boolean): Promise<boolean> => {
    if (!desktop?.octreeReadSkeletons || !referenceDir) return false;
    setBusy('view'); setWhere('check'); setError(null); setNote(null);
    try {
      const p = await desktop.octreeReadSkeletons(referenceDir);
      if (!p) {
        setError(`${referenceName} has no skeletons yet — build them in Tree Skeleton Transfer.`);
        return false;
      }
      setSkeletonOverlay({
        origin: p.origin, xyz: p.xyz, treeId: p.treeId, order: p.order, radiusMm: p.radiusMm,
        colorMode: 'tree', sourceDir: referenceDir,
        alignment: viaAlignment && alignment ? param(alignment) : null,
      });
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setBusy(null);
    }
  }, [desktop, referenceDir, referenceName, alignment, setSkeletonOverlay]);

  // The checkbox moves what is already on screen, without reloading it.
  const setThroughLive = useCallback((on: boolean) => {
    setThrough(on);
    if (skeletonOverlay && overlayIsReference) {
      setSkeletonOverlay({ ...skeletonOverlay, alignment: on && alignment ? param(alignment) : null });
    }
  }, [skeletonOverlay, overlayIsReference, alignment, setSkeletonOverlay]);

  const openCompare = useCallback(async () => {
    if (!referenceDir || !targetDir || sameDir(referenceDir, targetDir)) return;
    setWhere('check'); setError(null); setNote(null);
    try { await saveOpenIfNeeded(); }
    catch (e) { setError(`Could not save the open cloud before comparing: ${e instanceof Error ? e.message : String(e)}`); return; }
    const ok = await loadSkeletons(through);
    setCompare({
      sourceDir: referenceDir, targetDir, colorMode: 'tree_id',
      showSkeleton: ok, skeletonColor: 'tree', hideUnlabeled: false,
      alignHeights: frames.mismatch,
      alignment: through && alignment ? param(alignment) : null,
    });
  }, [referenceDir, targetDir, saveOpenIfNeeded, loadSkeletons, through, setCompare, frames.mismatch, alignment]);

  // ---- Derived display ---------------------------------------------
  const edge = useMemo(() => {
    if (!alignment || !targetEntry) return 0;
    return rotationAtEdge(alignment.theta, halfExtent(targetEntry.bboxMin, targetEntry.bboxMax));
  }, [alignment, targetEntry]);
  const verdict = alignment ? confidenceVerdict(alignment.confidence) : null;
  const measuredFrom = alignment ? (findDir(octreeList, alignment.baselineDir)?.name ?? alignment.baselineDir.split(/[\\/]/).pop() ?? alignment.baselineDir) : '';
  const measuredFromOther = !!alignment && !sameDir(alignment.baselineDir, referenceDir);
  const canMeasure = !!desktop?.octreeSkeletonAlign && !!referenceDir && !!targetDir && !sameDir(referenceDir, targetDir) && !busy && !orphanRun;
  const canShift = !!desktop?.octreeShiftGeoreference && !!targetDir && !busy;
  const openName = octree ? (findDir(octreeList, octree.dir)?.name ?? 'the open cloud') : null;

  const refLacksSkeletons = !!referenceDir && referenceDir in info && !referenceInfo;
  const skeletonTag = (e: { dir: string }) => (info[e.dir] ? ` · ${info[e.dir]!.treeCount} skeletons` : '');
  const outcome = (at: Where) => where === at && (
    <>
      {note && !error && (note.ok ? <Ok>{note.text}</Ok> : <Note>{note.text}</Note>)}
      {error && <Err>{error}</Err>}
    </>
  );
  const moveLabel = remaining && isWorthMoving(remaining[0], remaining[1])
    ? `Move ${targetName} by ${describeShift(remaining[0], remaining[1])}`
    : alignment ? 'Nothing left to move' : 'Move the target — measure first';

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Puts two clouds of one plot on each other. The reference&rsquo;s tree skeletons are matched to the target&rsquo;s
        stems and crowns, and the target is moved by the offset found: east and north, and no point is rewritten.
      </Lead>
      {orphanRun && !busy && (
        <Warn>
          A registration started before this panel opened is still running.{' '}
          <LinkBtn onClick={stop}>Stop it</LinkBtn>
        </Warn>
      )}

      {/* -------- 1. The two clouds -------- */}
      <Section title="1 · The two clouds">
        <CloudRow label="Reference" role="Stays where it is and is taken to be right. Its tree skeletons are what is matched.">
          <CloudSelect value={referenceDir} onChange={chooseReference} entries={octreeList} openDir={octree?.dir}
            tag={skeletonTag} disabled={!!busy} empty="No dataset in the project yet — import one (Layers → Import)." />
          {referenceInfo && (
            <Note>
              <span className="mono">{referenceInfo.treeCount}</span> skeletons · <span className="mono">{referenceInfo.pointCount.toLocaleString()}</span> points
              · spacing <span className="mono">{(referenceInfo.skeletonSpacing * 1000).toFixed(0)}</span> mm
            </Note>
          )}
        </CloudRow>
        {refLacksSkeletons && (
          <Warn>
            {referenceName} has no tree skeletons yet. Build them in Tree Skeleton Transfer with this cloud as the baseline.{' '}
            <LinkBtn onClick={() => { if (!visiblePanels.has('tst')) togglePanel('tst'); }}>Open Tree Skeleton Transfer</LinkBtn>
          </Warn>
        )}
        <CloudRow label="Target" role="The cloud that is off: it is moved. Its trees are read as height above its ground, so it needs the ground classified (Terrain).">
          <CloudSelect value={targetDir} onChange={setTargetDir} entries={targetCandidates} openDir={octree?.dir}
            disabled={!!busy} empty="No other cloud in the project. The target is the other epoch or sensor over the same plot — import it and it appears here." />
        </CloudRow>
        {targetDir && frames.mismatch && (
          <Note>The two are not in the same height frame. The move is horizontal only; the Compare aligns their heights for the check.</Note>
        )}
      </Section>

      {/* -------- 2. Measure -------- */}
      <Section title="2 · Measure the offset" sub="nothing moves yet">
        <Num label="Search radius" unit="m" value={radius} min={2} max={300} step={1} onChange={setRadius}
          hint="How far the skeletons may have to move to reach the target's trees. 30 m covers a plot centre from a handheld GNSS." />
        <Check checked={rotate} disabled={!!busy} onChange={setRotate}
          title="Also look for a rotation of up to ±3°, in quarter-degree steps, and refine it. Off: translation only.">
          Allow a small rotation (up to ±3°)
        </Check>
        <RunRow stop={busy === 'measure' && (
          <StopButton onClick={stop} stopping={stopping} disabled={!canCancel()}
            title="Stop the run — the measurement is written only at the end, so a stopped run changes nothing" />
        )}>
          <RunButton busy={busy === 'measure'} disabled={!canMeasure} onClick={() => void measure()}
            label={alignment ? 'Measure again' : 'Measure the offset'} busyLabel={alignStageLabel(pct)} pct={pct}
            title="Read the reference's skeletons and the target's cloud, vote for the shift, refine tree by tree; store the result beside the target. Nothing moves yet." />
        </RunRow>
        {alignment && remaining && busy !== 'measure' && (
          <div className="flex flex-col gap-1.5">
            <Ok>{targetName} is off by {describeShift(alignment.dx, alignment.dy)}</Ok>
            {measuredFromOther && (
              <Warn>This was measured from {measuredFrom}, not from the reference chosen above. Measure again to replace it.</Warn>
            )}
            <Figures rows={[
              ['Measured', `${measuredFrom} → ${targetName}`],
              ['Rotation', `${degrees(alignment.theta).toFixed(2)}°${edge > 0.005 ? ` · ${(edge * 100).toFixed(0)} cm at the plot's edge` : ''}`],
              ['Stems matched', `${alignment.matchedTrees} of ${alignment.treeCount}`, undefined, 'Stems matched after the fine fit'],
              ['Their RMSE', alignment.rmse >= 0 ? `${(alignment.rmse * 100).toFixed(0)} cm` : '—', undefined, 'RMSE of the matched stems'],
              ['Confidence', `${Number.isFinite(alignment.confidence) && alignment.confidence < 99 ? `${alignment.confidence.toFixed(2)} × · ` : ''}${verdict?.label ?? ''}`, verdict?.color,
                'How far the vote’s peak stands above its best rival elsewhere in the search window'],
              ['Vote → fit', `${Math.hypot(alignment.coarse.dx - alignment.dx, alignment.coarse.dy - alignment.dy).toFixed(2)} m apart`, undefined,
                'How far the tree-by-tree refinement moved from the first vote'],
            ]} />
            {hasMoved && (
              <Note>{targetName} has been moved by {describeShift(moved[0], moved[1])} since this was measured; the offset above is what remains.</Note>
            )}
          </div>
        )}
        {outcome('measure')}
      </Section>

      {/* -------- 3. Check -------- */}
      <Section title="3 · Check it by eye">
        <Note>The reference&rsquo;s skeletons drawn over the target where the measurement puts them: they should stand on its stems.</Note>
        <Check checked={through} disabled={!alignment || !!busy} onChange={setThroughLive}
          title="Draw the reference's skeletons where the measurement puts them over the target. Off: where they were built — over the target that shows the offset itself.">
          Through the measured offset{!alignment && ' (measure first)'}
        </Check>
        <div className="grid grid-cols-2 gap-1.5">
          <Btn disabled={!desktop?.octreeReadSkeletons || !referenceDir || !octree || !!busy || !!compare}
            onClick={() => void loadSkeletons(through)}
            title={targetIsOpen
              ? `Show ${referenceName}'s skeletons over ${openName}, the target — through the offset they should sit on its stems.`
              : `Show ${referenceName}'s skeletons over ${openName ?? 'the open cloud'}. Through the offset they sit on the TARGET's trees; over any other cloud they are off by the shift.`}>
            {busy === 'view' ? 'Loading…' : 'Show skeletons'}
          </Btn>
          <Btn disabled={!skeletonOverlay || !!busy} onClick={() => setSkeletonOverlay(null)}
            title="Take the skeletons off. They are also a row in Layers.">Hide skeletons</Btn>
        </div>
        <Btn disabled={!referenceDir || !targetDir || sameDir(referenceDir, targetDir) || !!busy}
          onClick={() => (compare ? setCompare(null) : void openCompare())}
          title="Reference and target side by side under one camera. The target pane's camera goes through the measured offset, so both panes look at the same tree, and the skeletons are drawn over the target through it.">
          {compare ? 'Close the side-by-side view' : 'Compare side by side'}
        </Btn>
        {targetDir && !targetIsOpen && !compare && (
          <Note>{targetName} is not the open dataset: open it to see the skeletons on its stems, or compare the two side by side.</Note>
        )}
        {outcome('check')}
      </Section>

      {/* -------- 4. Move -------- */}
      <Section title="4 · Move the target" sub="onto the reference">
        <RunButton secondary busy={busy === 'shift'} busyLabel="Moving…" label={moveLabel}
          disabled={!canShift || !remaining || !isWorthMoving(remaining[0], remaining[1])}
          onClick={applyShift}
          title="Shift the target's georeference by the inverse of the measured offset: metadata.offset, the bounds and the tiles move, no point is rewritten. Recorded under metadata.georeferenceShifts; the opposite shift undoes it." />
        <Note>
          A georeference shift: no point is rewritten, it takes a moment, and the opposite shift undoes it. The open
          cloud&rsquo;s edits are saved first. Heights are not moved — each tool matches them by each cloud&rsquo;s own ground.
        </Note>
        {alignment && Math.abs(alignment.theta) > 1e-4 && (
          <Note>
            The rotation of {degrees(alignment.theta).toFixed(2)}° is not applied — a georeference shift is a translation.
            Over this plot it amounts to {(edge * 100).toFixed(0)} cm at the edge. It stays in the stored measurement,
            which Tree Skeleton Transfer and the Compare take the skeletons through; Fine registration can remove it.
          </Note>
        )}
        {outcome('move')}
        <Disclosure title="More options" open={more} setOpen={setMore}
          summary={hasMoved ? `moved ${Math.hypot(moved[0], moved[1]).toFixed(2)} m` : 'undo · forget · move by hand'}>
          <div className="grid grid-cols-2 gap-1.5">
            <Btn disabled={!canShift || !hasMoved} onClick={undoShift}
              title="Shift the target back by what this measurement moved it.">
              {hasMoved ? `Undo the move (${Math.hypot(moved[0], moved[1]).toFixed(2)} m)` : 'Undo the move'}
            </Btn>
            <Btn disabled={!alignment || !desktop?.octreeSkeletonAlignmentClear || !!busy} onClick={() => void forget()}
              title="Delete skeleton_alignment.json beside the target. The target stays where it is.">
              Forget the measurement
            </Btn>
          </div>
          <div className="flex flex-col gap-2">
            <Note>Move by an offset you know — from a GNSS log, a survey, another tool. A stored measurement is kept current.</Note>
            <Num label="East" unit="m" value={handEast} min={-100000} max={100000} step={0.01} onChange={setHandEast} />
            <Num label="North" unit="m" value={handNorth} min={-100000} max={100000} step={0.01} onChange={setHandNorth} />
            <Btn disabled={!canShift || !isWorthMoving(handEast, handNorth)} onClick={moveByHand}
              title="Shift the target's georeference by exactly this. Lossless; the opposite shift undoes it.">
              Move by hand
            </Btn>
          </div>
        </Disclosure>
        {alignment && remaining && !isWorthMoving(remaining[0], remaining[1]) && !busy && (
          <NextStep>
            Next: the rotation and the last centimetres in{' '}
            <LinkBtn onClick={() => { if (!visiblePanels.has('finereg')) togglePanel('finereg'); }}>Fine registration</LinkBtn>.
          </NextStep>
        )}
      </Section>
    </div>
  );
}
