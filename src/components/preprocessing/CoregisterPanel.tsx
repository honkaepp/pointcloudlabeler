// Co-registration panel — align scan positions across all imported
// Preprocessing projects (every importer's scan positions) into a shared frame.
//
// Workflow:
//  1. Pick a "source" scan (the one being moved) and a "target" scan
//     (the trusted reference).
//  2. Enter tie-point pairs: for each pair, the same physical point's
//     coordinates in the source scan's current world frame and in the
//     target scan's world frame (post-pose).
//  3. Click Solve → Kabsch closed-form fit gives a new pose for the
//     source scan + per-tie residuals + RMSE so the user can spot a
//     bad correspondence and remove it.
//  4. Click Apply → the new pose is written into the source scan's
//     manifest (the importer's preprocessing folder).
//     The original importer files on disk stay untouched — only our
//     cached pose changes.
//  5. Optionally refine with ICP on the real points, or adjust every
//     scan at once (MSA).
//
// On screen these are numbered steps in that order, each with what it
// came to under its own button; the thresholds sit folded at the end.

import { Fragment as Fragment_, useCallback, useEffect, useMemo, useState } from 'react';
import { EDITION, coregisterSources } from '../../build/edition';
import { useProject } from '../../context/ProjectContext';
import { csvText, stripBom } from '../../io/csv';
import CoregisterParams, { COREG_DEFAULTS, coregPayload, type CoregParams } from './CoregisterParams';
import { confirmDialog } from '../../ui/dialogs';
import { Btn, Check, Disclosure, Err, LinkBtn, Note, NextStep, Ok, RunButton, Section, Segmented, Warn } from '../shell/panelUi';
import { StatusLine, type Status } from './dataParts';

export interface UnifiedScan {
  importer: 'e57' | 'ptx'
  ;
  projectId: string;
  projectName: string;
  scanId: string;
  scanName: string;
  pose: number[];
  worldTranslation: [number, number, number];
}

/** The step a message belongs under. */
type Step = 'pair' | 'icp' | 'msa';

type TieRow = {
  sx: string; sy: string; sz: string;
  tx: string; ty: string; tz: string;
};

const emptyTie = (): TieRow => ({ sx: '', sy: '', sz: '', tx: '', ty: '', tz: '' });

export default function CoregisterPanel() {
  const { project } = useProject();
  // What the last action came to, shown under the step that did it.
  const [note, setNote] = useState<{ at: Step; s: Status } | null>(null);
  const reporter = (at: Step) => (s: Status) => setNote(s ? { at, s } : null);
  const sayPair = reporter('pair');
  const sayIcp = reporter('icp');
  const sayMsa = reporter('msa');
  const [moreIcp, setMoreIcp] = useState(false);
  const [poseOpen, setPoseOpen] = useState(false);
  const [scans, setScans] = useState<UnifiedScan[]>([]);
  const [loading, setLoading] = useState(false);
  const [sourceKey, setSourceKey] = useState<string>('');
  const [targetKey, setTargetKey] = useState<string>('');
  const [ties, setTies] = useState<TieRow[]>([emptyTie(), emptyTie(), emptyTie()]);
  const [solveBusy, setSolveBusy] = useState(false);
  const [applyBusy, setApplyBusy] = useState(false);
  const [solution, setSolution] = useState<{ pose: number[]; rmse: number; residuals: number[] } | null>(null);

  // ICP fine-refinement state.
  const [icpMaxIters, setIcpMaxIters] = useState('30');
  const [icpMaxDist, setIcpMaxDist] = useState('0.5');
  // Standard ICP variants. point-to-point is Besl & McKay 1992 (the
  // existing path, default for backward-compat). point-to-plane is
  // Chen & Medioni 1991 — what the vendors' MSA refine + Cyclone
  // REGISTER 360's "Visual Alignment ICP" use; converges ~3× faster
  // and fits tighter on locally-planar surfaces (stems, walls,
  // floors, water).
  const [icpMethod, setIcpMethod] = useState<'pointToPoint' | 'pointToPlane'>('pointToPoint');
  const [icpBusy, setIcpBusy] = useState(false);
  const [autoMatchBusy, setAutoMatchBusy] = useState(false);
  // Multi-Station Adjustment over the project's full scan list.
  const [msaBusy, setMsaBusy] = useState(false);
  // Every threshold these stages use. They were literals at the call
  // sites below — good defaults, and unreachable from the UI, which is
  // no use on a plot the defaults were not chosen on. See
  // CoregisterParams for what each one is and where it came from.
  const [cp, setCp] = useState<CoregParams>(COREG_DEFAULTS);
  const [msaResult, setMsaResult] = useState<{
    perScan: Array<{ key: string; label: string; nSpheres: number; deltaT: number; deltaR: number; pose: number[] }>;
    totalPairs: number;
    rmseInitial: number;
    rmseFinal: number;
    rmseHistory: number[];
    iterations: number;
    converged: boolean;
  } | null>(null);
  const [msaApplyBusy, setMsaApplyBusy] = useState(false);
  const [icpPct, setIcpPct] = useState(0);
  const [icpApplyBusy, setIcpApplyBusy] = useState(false);
  const [icpResult, setIcpResult] = useState<{
    pose: number[]; rmse: number; rmseHistory: number[];
    correspondences: number; sourcePoints: number; targetPoints: number; converged: boolean;
  } | null>(null);

  const refresh = useCallback(async () => {
    if (!project?.folder) { setScans([]); return; }
    setLoading(true);
    try {
      const api = (window as unknown as Record<string, unknown>).desktop as {
        coregisterListScans?: (projectFolder: string) => Promise<UnifiedScan[]>;
      } | undefined;
      const list = api?.coregisterListScans ? await api.coregisterListScans(project.folder) : [];
      setScans(list);
    } catch (e) {
      console.warn('coregister_list_scans failed', e);
      setScans([]);
    } finally {
      setLoading(false);
    }
  }, [project?.folder]);
  useEffect(() => { void refresh(); }, [refresh]);

  const keyFor = (s: UnifiedScan) => `${s.importer}|${s.projectId}|${s.scanId}`;
  const source = useMemo(() => scans.find(s => keyFor(s) === sourceKey) ?? null, [scans, sourceKey]);
  const target = useMemo(() => scans.find(s => keyFor(s) === targetKey) ?? null, [scans, targetKey]);

  const updateTie = (i: number, patch: Partial<TieRow>) => {
    setTies(prev => prev.map((r, j) => j === i ? { ...r, ...patch } : r));
    setSolution(null);
  };
  const addTieRow = () => { setTies(prev => [...prev, emptyTie()]); setSolution(null); };
  const removeTieRow = (i: number) => {
    setTies(prev => prev.length > 3 ? prev.filter((_, j) => j !== i) : prev);
    setSolution(null);
  };

  /** Parsed tie points, INDEX-ALIGNED with `ties`: an incomplete row
   *  yields null rather than being skipped.
   *
   *  Skipping broke the residual column. The solve receives only the
   *  valid rows, so its residuals array is indexed by position among
   *  THOSE — while the table indexed it by position in the full row
   *  list. One blank row (say, "+ Add row" clicked before Solve, which
   *  is allowed since Solve only needs three valid rows) and every row
   *  after the gap showed a different tie point's residual than the one
   *  beside it. The aggregate RMSE and the pose were unaffected; the
   *  column whose entire purpose is "find the bad correspondence and
   *  remove it" pointed at the wrong one. */
  const parsedRows = useMemo(() => ties.map(t => {
    const sx = parseFloat(t.sx); const sy = parseFloat(t.sy); const sz = parseFloat(t.sz);
    const tx = parseFloat(t.tx); const ty = parseFloat(t.ty); const tz = parseFloat(t.tz);
    if (![sx, sy, sz, tx, ty, tz].every(Number.isFinite)) return null;
    return { source: [sx, sy, sz] as [number, number, number], target: [tx, ty, tz] as [number, number, number] };
  }), [ties]);

  const parsedTies = useMemo(
    () => parsedRows.filter((r): r is NonNullable<typeof r> => r !== null),
    [parsedRows],
  );

  /** Row index → index into the solve's residual array, or null for a
   *  row that was not sent. */
  const residualIndex = useMemo(() => {
    let k = 0;
    return parsedRows.map(r => (r === null ? null : k++));
  }, [parsedRows]);

  const canSolve = !solveBusy && parsedTies.length >= 3 && !!source && !!target && source.scanId !== target.scanId;
  const canApply = !applyBusy && !!solution && !!source;
  /** A fit this poor is more likely a mis-typed or mis-clicked tie point
   *  than a real 20 cm survey error, and Apply overwrites the manifest
   *  pose with no undo — re-importing the project is the only way back.
   *  Not blocked, because a legitimately coarse alignment is a real step
   *  in a workflow; confirmed, so it cannot happen on a stray click. */
  const poorFit = !!solution && solution.rmse > 0.2;

  const doSolve = async () => {
    setSolveBusy(true); setSolution(null);
    try {
      const api = (window as unknown as Record<string, unknown>).desktop as {
        coregisterSolve?: (ties: { source: [number, number, number]; target: [number, number, number] }[]) =>
          Promise<{ pose: number[]; rmse: number; residuals: number[] }>;
      } | undefined;
      if (!api?.coregisterSolve) throw new Error('coregister_solve unavailable');
      const res = await api.coregisterSolve(parsedTies);
      setSolution(res);
      // The result is shown under the button from `solution`.
      sayPair(null);
    } catch (e) {
      sayPair({ kind: 'err', msg: `Solve failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setSolveBusy(false);
    }
  };

  const doApply = async () => {
    if (!source || !solution || !project?.folder) return;
    if (poorFit && !await confirmDialog(
      `The fit RMSE is ${(solution.rmse * 1000).toFixed(0)} mm. Applying overwrites this scan's pose `
      + 'and cannot be undone — the only way back is re-importing the project.\n\nApply anyway?',
    )) return;
    setApplyBusy(true);
    try {
      const api = (window as unknown as Record<string, unknown>).desktop as {
        coregisterApplyDelta?: (args: { projectFolder: string; importer: string; projectId: string; scanId: string; delta: number[] }) => Promise<void>;
      } | undefined;
      if (!api?.coregisterApplyDelta) throw new Error('coregister_apply_delta unavailable');
      // Tie points are in WORLD coordinates, so the scan's current pose
      // is already baked into them and Kabsch returns a CORRECTION, not
      // an absolute pose. Writing it straight in replaced the real pose
      // with the correction — confirming a good alignment yields R ≈ I,
      // which replaced a genuine pose with the identity, silently, after
      // a perfect RMSE. coregister_apply_delta composes it onto what the
      // scan already has; ICP and MSA return absolute poses and keep
      // using coregister_apply.
      await api.coregisterApplyDelta({
        projectFolder: project.folder,
        importer: source.importer,
        projectId: source.projectId,
        scanId: source.scanId,
        delta: solution.pose,
      });
      sayPair({ kind: 'ok', msg: `Applied the new pose to "${source.scanName}" (${source.importer}). Merge its file's scans again to use it.` });
      setSolution(null);
      await refresh();
    } catch (e) {
      sayPair({ kind: 'err', msg: `Apply failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setApplyBusy(false);
    }
  };

  // --- ICP fine-refinement ---
  const icpReadable = (s: UnifiedScan | null) => !!s && (s.importer === 'e57' || s.importer === 'ptx');
  // Why ICP cannot read a scan, for the one importer whose points this
  // build does not read.
  const unreadableHint = (s: UnifiedScan): string => {
    return `ICP can't read importer "${s.importer}".`;
  };
  let msaScanCount = scans.length;
  const canIcp = !icpBusy && !!source && !!target && source.scanId !== target.scanId
    && icpReadable(source) && icpReadable(target);

  const subscribeIcpProgress = (): (() => void) | null => {
    const t = (window as unknown as { __TAURI__?: { event?: { listen?: (name: string, cb: (e: { payload: { pct: number } }) => void) => Promise<() => void> } } }).__TAURI__;
    const listen = t?.event?.listen;
    if (!listen) return null;
    let off: (() => void) | null = null;
    listen('icp-progress', (e) => {
      const pct = e?.payload?.pct;
      if (typeof pct === 'number') setIcpPct(pct);
    }).then((unlisten) => { off = unlisten; }).catch(() => { /* no-op */ });
    return () => { if (off) off(); };
  };

  // Multi-Station Adjustment across ALL scans in the project. Pipeline:
  //   1. Detect sphere targets in every scan (parallel).
  //   2. For every pair (i, j), i < j, run sphere RANSAC to find
  //      matched centres.
  //   3. Each matched pair becomes ONE MSA correspondence (sphere
  //      centres are uniquely identifiable points, so a single 3D
  //      match is enough — no need to sample point clouds).
  //   4. Read each scan's current manifest pose.
  //   5. Call coregister_msa to refine ALL poses jointly.
  //   6. Display per-scan delta + final RMSE; user clicks Apply to
  //      write the refined poses back to manifests.
  const doMsa = async () => {
    if (!project?.folder || scans.length < 2) return;
    const api = (window as unknown as Record<string, unknown>).desktop as {
      coregisterDetectSpheres?: (a: unknown) => Promise<Array<{
        center: number[]; radius: number; rmse: number; nPoints: number;
      }>>;
      coregisterExtractPlanes?: (a: unknown) => Promise<Array<{
        centroid: number[]; normal: number[]; rmse: number;
        extent: number; areaEstimate: number; planarity: number; nPoints: number;
      }>>;
      coregisterMatchSpheres?: (a: unknown) => Promise<{
        pairs: Array<{
          sourceIdx: number; targetIdx: number;
          sourceCenter: number[]; targetCenter: number[]; radiusMean: number;
        }>;
        rmse: number; candidates: number;
      }>;
      coregisterMatchPlanes?: (a: unknown) => Promise<{
        pairs: Array<{ sourceIdx: number; targetIdx: number; normalDot: number; centroidDistance: number }>;
        correspondences: Array<{ i: number; j: number; pILocal: number[]; pJLocal: number[] }>;
        rmse: number;
      }>;
      coregisterMsa?: (a: unknown) => Promise<{
        poses: number[][]; rmseHistory: number[];
        converged: boolean; finalRmse: number; correspondences: number;
      }>;
      coregisterListScans?: (a: string) => Promise<UnifiedScan[]>;
    } | undefined;
    if (!api?.coregisterDetectSpheres || !api?.coregisterMatchSpheres || !api?.coregisterMsa) {
      sayMsa({ kind: 'err', msg: 'MSA backend missing.' }); return;
    }
    setMsaBusy(true);
    setMsaResult(null);
    sayMsa({ kind: 'info', msg: `Detecting sphere targets in ${scans.length} scans…` });
    try {
      const cpv = coregPayload(cp);
      const detectParams = cpv.sphereDetect;
      let usable = scans;
      if (usable.length < 2) {
        sayMsa({ kind: 'err', msg: 'MSA needs at least 2 E57 / PTX scans whose points this build can read.' });
        setMsaBusy(false);
        return;
      }
      // The vendor's own numbers where the quantity is a length or an
      // angle; the point-count thresholds stay ours because this runs
      // on a 200 k subsample and the vendor's run on the full scan. The
      // reasoning is in commands/coregister.rs, above PlaneExtractParams.
      const planeParams = cpv.planeExtract;
      const [perScanSpheres, perScanPlanes] = await Promise.all([
        Promise.all(usable.map(s => api.coregisterDetectSpheres!({
          projectFolder: project.folder,
          scan: { importer: s.importer, projectId: s.projectId, scanId: s.scanId },
          params: detectParams,
        }))),
        // Best-effort plane extraction — if the endpoint isn't wired
        // (older host bundle) we just get [] arrays and the plane
        // contribution drops out cleanly.
        Promise.all(usable.map(s => (api.coregisterExtractPlanes
          ? api.coregisterExtractPlanes({
              projectFolder: project.folder,
              scan: { importer: s.importer, projectId: s.projectId, scanId: s.scanId },
              params: planeParams,
            }).catch(() => [])
          : Promise.resolve([] as Array<{
              centroid: number[]; normal: number[]; rmse: number;
              extent: number; areaEstimate: number; planarity: number; nPoints: number;
            }>)))),
      ]);
      // Pairwise feature matching — sphere RANSAC first, then plane
      // RANSAC. The plane matcher emits multiple correspondences per
      // pair (sampled on the tangent rectangle), so they add a lot
      // of constraint per matched plane.
      let totalPairs = 0;
      let totalSphereCorr = 0;
      let totalPlaneCorr = 0;
      const correspondences: Array<{ i: number; j: number; pILocal: number[]; pJLocal: number[] }> = [];
      for (let i = 0; i < usable.length; i++) {
        for (let j = i + 1; j < usable.length; j++) {
          const sa = perScanSpheres[i];
          const sb = perScanSpheres[j];
          if (sa.length >= 3 && sb.length >= 3) {
            const m = await api.coregisterMatchSpheres!({
              source: sa, target: sb,
              params: cpv.sphereMatch,
            });
            for (const p of m.pairs) {
              // Sphere centres are in WORLD coords (current manifest
              // pose applied). Since we feed identity initial poses
              // to MSA, the world coords ARE the "local" coords from
              // MSA's point of view — see the comment block below.
              correspondences.push({
                i, j, pILocal: p.sourceCenter, pJLocal: p.targetCenter,
              });
            }
            totalSphereCorr += m.pairs.length;
          }
          // Plane matching — generates multiple correspondences per
          // matched plane (sampled on the tangent rectangle).
          const pa = perScanPlanes[i];
          const pb = perScanPlanes[j];
          if (api.coregisterMatchPlanes && pa.length >= 3 && pb.length >= 3) {
            try {
              const m = await api.coregisterMatchPlanes({
                source: pa, target: pb,
                params: cpv.planeMatch,
              });
              for (const c of m.correspondences) {
                // Backend tags correspondences with i=0/j=1; re-tag
                // them to the actual scan indices in this scan loop.
                correspondences.push({
                  i, j, pILocal: c.pILocal, pJLocal: c.pJLocal,
                });
              }
              totalPlaneCorr += m.correspondences.length;
            } catch {
              // Plane endpoint failure is non-fatal — sphere matches
              // alone may suffice for the MSA.
            }
          }
          if (sa.length >= 3 && sb.length >= 3) totalPairs++;
        }
      }
      sayMsa({ kind: 'info', msg: `Found ${totalSphereCorr} sphere + ${totalPlaneCorr} plane correspondences across ${totalPairs} scan pairs.` });
      if (correspondences.length < 3) {
        sayMsa({ kind: 'err', msg: `Only ${correspondences.length} matched sphere correspondences across ${totalPairs} pairs. Need ≥ 3 — place more targets.` });
        setMsaBusy(false);
        return;
      }
      sayMsa({ kind: 'info', msg: `Solving MSA over ${usable.length} scans, ${correspondences.length} sphere correspondences…` });
      // Use identity as the initial pose for ALL scans since sphere
      // centres are in world (= current-manifest-pose-applied)
      // coordinates. The MSA delta is the EXTRA refinement on top of
      // the current poses; we compose this delta onto the manifest
      // poses below.
      const initialPoses: number[][] = usable.map(() => [
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
      const result = await api.coregisterMsa!({
        poses: initialPoses,
        correspondences,
        params: cpv.msa,
      });
      // Per-scan delta: translation L2 + rotation angle (radians) of
      // the delta pose vs. identity.
      const perScan = usable.map((s, k) => {
        const M = result.poses[k];
        const t = Math.sqrt(M[3] ** 2 + M[7] ** 2 + M[11] ** 2);
        // Rotation angle: acos((pointcloudlabeler(R) − 1) / 2).
        const tr = M[0] + M[5] + M[10];
        const cosA = Math.min(1, Math.max(-1, (tr - 1) * 0.5));
        const ang = Math.acos(cosA);
        return {
          key: `${s.importer}|${s.projectId}|${s.scanId}`,
          label: `[${s.importer}] ${s.projectName} · ${s.scanName}`,
          nSpheres: perScanSpheres[k].length,
          deltaT: t,
          deltaR: ang,
          pose: M,
        };
      });
      const initialRmse = result.rmseHistory[0] ?? Infinity;
      setMsaResult({
        perScan,
        totalPairs,
        rmseInitial: initialRmse,
        rmseFinal: result.finalRmse,
        rmseHistory: result.rmseHistory,
        iterations: result.rmseHistory.length,
        converged: result.converged,
      });
      // The result is shown under the button from `msaResult`.
      sayMsa(null);
    } catch (e) {
      sayMsa({ kind: 'err', msg: `MSA failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setMsaBusy(false);
    }
  };

  const doMsaApply = async () => {
    if (!project?.folder || !msaResult) return;
    const api = (window as unknown as Record<string, unknown>).desktop as {
      coregisterApply?: (a: unknown) => Promise<void>;
    } | undefined;
    if (!api?.coregisterApply) return;
    setMsaApplyBusy(true);
    try {
      // Compose each scan's MSA delta onto its CURRENT manifest pose.
      // Since we passed identity as the initial pose to MSA, the
      // returned pose IS the delta; multiply onto the manifest pose
      // recorded in the scan list.
      for (const ps of msaResult.perScan) {
        // Written as "is it measurably a change", not "is it below the
        // threshold": every ordered comparison against NaN is false, so
        // the negated form would let a NaN delta through as a real
        // change — and a non-finite pose reaching the manifest is what
        // discards a scan's registration (see validate_pose). The Rust
        // side refuses it too; this stops the caller before it asks.
        if (!(ps.deltaT >= 1e-6) && !(ps.deltaR >= 1e-6)) continue; // no change
        if (!Number.isFinite(ps.deltaT) || !Number.isFinite(ps.deltaR)) {
          sayMsa({ kind: 'err', msg: `${ps.label}: the MSA solution is not a usable pose — skipped, its manifest is untouched.` });
          continue;
        }
        const found = scans.find(s => `${s.importer}|${s.projectId}|${s.scanId}` === ps.key);
        if (!found) continue;
        // Build delta × manifest pose (row-major 4×4 multiply).
        const delta = ps.pose;
        const cur = found.pose;
        const next = new Array(16).fill(0);
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            let s = 0;
            for (let k = 0; k < 4; k++) s += delta[r * 4 + k] * cur[k * 4 + c];
            next[r * 4 + c] = s;
          }
        }
        await api.coregisterApply({
          projectFolder: project.folder,
          importer: found.importer,
          projectId: found.projectId,
          scanId: found.scanId,
          pose: next,
        });
      }
      sayMsa({ kind: 'ok', msg: 'The adjusted poses are applied. Merge the scans again to use them.' });
      setMsaResult(null);
      // Refresh like doApply and doIcpApply: this composes its delta
      // onto the pose held in `scans`, so without re-reading, a second
      // MSA round would compose onto the pre-first-correction pose and
      // silently discard the first.
      await refresh();
    } catch (e) {
      sayMsa({ kind: 'err', msg: `MSA apply failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setMsaApplyBusy(false);
    }
  };

  // Auto-detect retroreflective sphere targets in BOTH scans + match
  // them via RANSAC; push the matched centres into the tie-point list
  // so the existing Kabsch / ICP path uses them. Replaces the
  // hand-clicking step the user would otherwise do.
  const doAutoMatch = async () => {
    if (!source || !target || !project?.folder) return;
    const api = (window as unknown as Record<string, unknown>).desktop as {
      coregisterDetectSpheres?: (a: unknown) => Promise<Array<{
        center: number[]; radius: number; rmse: number; nPoints: number;
      }>>;
      coregisterMatchSpheres?: (a: unknown) => Promise<{
        pairs: Array<{
          sourceIdx: number; targetIdx: number;
          sourceCenter: number[]; targetCenter: number[]; radiusMean: number;
        }>;
        rmse: number; candidates: number;
      }>;
    } | undefined;
    if (!api?.coregisterDetectSpheres || !api?.coregisterMatchSpheres) {
      sayPair({ kind: 'err', msg: 'Auto-match backend missing.' }); return;
    }
    setAutoMatchBusy(true);
    sayPair({ kind: 'info', msg: 'Detecting sphere targets in both scans…' });
    try {
      const cpv = coregPayload(cp);
      const detectParams = cpv.sphereDetect;
      const [src, tgt] = await Promise.all([
        api.coregisterDetectSpheres({
          projectFolder: project.folder,
          scan: { importer: source.importer, projectId: source.projectId, scanId: source.scanId },
          params: detectParams,
        }),
        api.coregisterDetectSpheres({
          projectFolder: project.folder,
          scan: { importer: target.importer, projectId: target.projectId, scanId: target.scanId },
          params: detectParams,
        }),
      ]);
      if (src.length === 0 || tgt.length === 0) {
        sayPair({ kind: 'err', msg: `No sphere targets detected (source ${src.length}, target ${tgt.length}). Place retroreflective spheres in the scene or fall back to manual tie points.` });
        setAutoMatchBusy(false);
        return;
      }
      sayPair({ kind: 'info', msg: `Found ${src.length} / ${tgt.length} spheres — matching…` });
      const match = await api.coregisterMatchSpheres({
        source: src, target: tgt,
        params: cpv.sphereMatch,
      });
      if (match.pairs.length < 3) {
        sayPair({ kind: 'err', msg: `RANSAC found only ${match.pairs.length} inliers (need ≥ 3). Move the spheres farther apart or scan more positions.` });
        setAutoMatchBusy(false);
        return;
      }
      // Replace the tie-point list with the matched centres. Round
      // to 4 decimals so the UI shows tidy numbers.
      const newTies: TieRow[] = match.pairs.map(p => ({
        sx: p.sourceCenter[0].toFixed(4), sy: p.sourceCenter[1].toFixed(4), sz: p.sourceCenter[2].toFixed(4),
        tx: p.targetCenter[0].toFixed(4), ty: p.targetCenter[1].toFixed(4), tz: p.targetCenter[2].toFixed(4),
      }));
      // Pad to ≥ 3 rows just in case.
      while (newTies.length < 3) newTies.push(emptyTie());
      setTies(newTies);
      setSolution(null);
      sayPair({ kind: 'ok', msg: `Matched ${match.pairs.length} sphere pairs (RMSE ${(match.rmse * 1000).toFixed(2)} mm) and filled the rows with their centres. Press Solve the alignment next.` });
    } catch (e) {
      sayPair({ kind: 'err', msg: `Auto-match failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setAutoMatchBusy(false);
    }
  };

  const doIcp = async () => {
    if (!source || !target || !project?.folder) return;
    setIcpBusy(true); setIcpPct(0); setIcpResult(null);
    const unsubscribe = subscribeIcpProgress();
    sayIcp(null);
    try {
      const api = (window as unknown as Record<string, unknown>).desktop as {
        coregisterIcp?: (args: {
          projectFolder: string;
          source: { importer: string; projectId: string; scanId: string };
          target: { importer: string; projectId: string; scanId: string };
          params: {
            maxIters: number; maxCorrDist: number; samplePoints: number;
            method?: 'pointToPoint' | 'pointToPlane';
            normalK?: number;
          };
        }) => Promise<typeof icpResult>;
      } | undefined;
      if (!api?.coregisterIcp) throw new Error('coregister_icp unavailable');
      const maxIters = Math.max(1, Math.min(200, parseInt(icpMaxIters, 10) || 30));
      const maxCorrDist = Math.max(0.001, parseFloat(icpMaxDist) || 0.5);
      const res = await api.coregisterIcp({
        projectFolder: project.folder,
        source: { importer: source.importer, projectId: source.projectId, scanId: source.scanId },
        target: { importer: target.importer, projectId: target.projectId, scanId: target.scanId },
        params: {
          maxIters, maxCorrDist, samplePoints: coregPayload(cp).icpSamplePoints,
          method: icpMethod,
          normalK: icpMethod === 'pointToPlane' ? 12 : undefined,
        },
      });
      setIcpResult(res);
      if (res) {
        // The result is shown under the button from `icpResult`.
        sayIcp(null);
      }
    } catch (e) {
      sayIcp({ kind: 'err', msg: `ICP failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      if (unsubscribe) unsubscribe();
      setIcpBusy(false); setIcpPct(0);
    }
  };

  const doIcpApply = async () => {
    if (!source || !icpResult || !project?.folder) return;
    setIcpApplyBusy(true);
    try {
      const api = (window as unknown as Record<string, unknown>).desktop as {
        coregisterApply?: (args: { projectFolder: string; importer: string; projectId: string; scanId: string; pose: number[] }) => Promise<void>;
      } | undefined;
      if (!api?.coregisterApply) throw new Error('coregister_apply unavailable');
      await api.coregisterApply({
        projectFolder: project.folder,
        importer: source.importer,
        projectId: source.projectId,
        scanId: source.scanId,
        pose: icpResult.pose,
      });
      sayIcp({ kind: 'ok', msg: `Applied the refined pose to "${source.scanName}". Merge its file's scans again to use it.` });
      setIcpResult(null);
      await refresh();
    } catch (e) {
      sayIcp({ kind: 'err', msg: `Apply failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setIcpApplyBusy(false);
    }
  };

  // --- tie-point CSV save / load ---
  const saveTiesCsv = async () => {
    const api = (window as unknown as Record<string, unknown>).desktop as {
      saveCsvDialog?: (name: string) => Promise<string | null>;
      writeFile?: (path: string, content: string) => Promise<void>;
    } | undefined;
    if (!api?.saveCsvDialog || !api?.writeFile) {
      sayPair({ kind: 'err', msg: 'CSV save needs the desktop build.' }); return;
    }
    const path = await api.saveCsvDialog('tie_points.csv');
    if (!path) return;
    const lines = ['source_x,source_y,source_z,target_x,target_y,target_z'];
    for (const t of ties) lines.push([t.sx, t.sy, t.sz, t.tx, t.ty, t.tz].join(','));
    try {
      await api.writeFile(path, csvText([...lines, '']));
      sayPair({ kind: 'ok', msg: `Saved ${ties.length} tie-point rows → ${path}` });
    } catch (e) {
      sayPair({ kind: 'err', msg: `Save failed: ${e instanceof Error ? e.message : String(e)}` });
    }
  };

  const loadTiesCsv = async () => {
    const api = (window as unknown as Record<string, unknown>).desktop as {
      openFileDialog?: (opts: { filters: { name: string; extensions: string[] }[] }) => Promise<{ path: string } | null>;
      readFile?: (path: string) => Promise<ArrayBuffer>;
    } | undefined;
    if (!api?.openFileDialog || !api?.readFile) {
      sayPair({ kind: 'err', msg: 'CSV load needs the desktop build.' }); return;
    }
    const picked = await api.openFileDialog({ filters: [{ name: 'CSV / text', extensions: ['csv', 'txt'] }] });
    if (!picked?.path) return;
    try {
      const buf = await api.readFile(picked.path);
      // stripBom: a file saved by Excel as "CSV UTF-8" starts with
      // U+FEFF, and a headerless one would lose its first row here —
      // parseFloat sees "\ufeff123" and returns NaN, which this loop
      // reads as a header line to skip.
      const text = stripBom(new TextDecoder().decode(buf));
      const rows: TieRow[] = [];
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line) continue;
        // Skip a header line (any non-numeric first cell).
        const cells = line.split(/[,;\t ]+/);
        if (cells.length < 6) continue;
        if (!Number.isFinite(parseFloat(cells[0]))) continue;
        rows.push({ sx: cells[0], sy: cells[1], sz: cells[2], tx: cells[3], ty: cells[4], tz: cells[5] });
      }
      if (rows.length < 1) { sayPair({ kind: 'err', msg: 'No valid tie-point rows found in the file.' }); return; }
      while (rows.length < 3) rows.push(emptyTie());
      setTies(rows);
      setSolution(null);
      sayPair({ kind: 'ok', msg: `Loaded ${rows.length} tie-point rows from ${picked.path}` });
    } catch (e) {
      sayPair({ kind: 'err', msg: `Load failed: ${e instanceof Error ? e.message : String(e)}` });
    }
  };

  const sameScan = !!source && !!target && keyFor(source) === keyFor(target);
  const said = (at: Step) => note?.at === at && <StatusLine status={note.s} />;
  const icpSummary = `${icpMaxIters.trim() || '30'} iterations · pairs within ${icpMaxDist.trim() || '0.5'} m`;
  const rmseTone = (r: number) => (r < 0.05 ? 'var(--accent)' : r < 0.2 ? 'var(--text)' : 'var(--danger, #e0506b)');

  return (
    <div className="rounded-md" style={{ border: '1px solid var(--line)', background: 'var(--wash-1)' }}>
      <div className="flex items-start gap-3 px-4 py-3" style={{ borderBottom: '1px solid var(--line)' }}>
        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <div className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>Co-registration</div>
          <div className="text-[11.5px]" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>
            Puts the scan positions of the {coregisterSources(EDITION)} files above onto each other before you merge them:
            pick the scan to move and the one it should fit, give three or more points both scans see, and solve.
            Only the poses this project keeps for the scans change — never the scanner files.
          </div>
        </div>
        <span className="shrink-0 pt-0.5">
          <LinkBtn onClick={() => { if (!loading) void refresh(); }} title="Read the scan positions of the files above again">
            {loading ? 'Refreshing…' : 'Refresh'}
          </LinkBtn>
        </span>
      </div>

      {scans.length === 0 ? (
        <div className="px-6 py-5 text-center text-[12px]" style={{ color: 'var(--text-mute)' }}>
          No scan positions yet. Import a scanner file ({coregisterSources(EDITION)}) above first.
        </div>
      ) : (
        <div className="p-4 flex flex-col gap-3">
          <Section title="1 · Two scans">
            <div className="grid grid-cols-2 gap-3">
              <ScanPicker
                label="Scan to move (source)"
                scans={scans}
                value={sourceKey}
                onChange={(v) => { setSourceKey(v); setSolution(null); }}
                keyFor={keyFor}
              />
              <ScanPicker
                label="Reference scan (target)"
                scans={scans}
                value={targetKey}
                onChange={(v) => { setTargetKey(v); setSolution(null); }}
                keyFor={keyFor}
              />
            </div>
            {sameScan && <Err>Pick two different scans.</Err>}
          </Section>

          <Section title="2 · Tie points" sub={`${parsedTies.length} of ${ties.length} rows complete · at least 3`}>
            <Note>
              Each row is one physical point — a target, a stem base, a corner — as it lies in each scan now, in world
              coordinates. Type them, load them from a CSV, or let the program find sphere targets in both scans.
            </Note>
            <div className="flex items-center gap-3 flex-wrap">
              <Btn onClick={() => void doAutoMatch()}
                disabled={!source || !target || sameScan || autoMatchBusy}
                title="Find the sphere targets (7.5 or 14.5 cm radius) in both scans, match them, and fill the rows with their centres">
                {autoMatchBusy ? 'Finding spheres…' : 'Find sphere targets'}
              </Btn>
              <LinkBtn onClick={() => void loadTiesCsv()} title="Load tie points from a CSV (source_x,…,target_z)">Load CSV…</LinkBtn>
              <LinkBtn onClick={() => void saveTiesCsv()} title="Save the current tie points to a CSV">Save CSV…</LinkBtn>
            </div>
            <div className="rounded-md overflow-auto scroll-thin mono text-[11.5px]" style={{ border: '1px solid var(--line)', maxHeight: 280 }}>
              <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', minWidth: 640 }}>
                <thead style={{ background: 'var(--wash-1)', position: 'sticky', top: 0 }}>
                  <tr>
                    <th style={thStyle}>#</th>
                    <th colSpan={3} style={{ ...thStyle, textAlign: 'center', borderRight: '1px solid var(--line)' }}>Source world XYZ</th>
                    <th colSpan={3} style={{ ...thStyle, textAlign: 'center' }}>Target world XYZ</th>
                    <th style={thStyle} title="How far the tie misses after the solve: green under 5 cm, red over 20 cm">Residual</th>
                    <th style={thStyle}></th>
                  </tr>
                </thead>
                <tbody>
                  {ties.map((t, i) => (
                    <tr key={i}>
                      <td style={tdLabelStyle}>{i + 1}</td>
                      <td style={tdStyle}><TieInput value={t.sx} onChange={(v) => updateTie(i, { sx: v })} /></td>
                      <td style={tdStyle}><TieInput value={t.sy} onChange={(v) => updateTie(i, { sy: v })} /></td>
                      <td style={{ ...tdStyle, borderRight: '1px solid var(--line)' }}><TieInput value={t.sz} onChange={(v) => updateTie(i, { sz: v })} /></td>
                      <td style={tdStyle}><TieInput value={t.tx} onChange={(v) => updateTie(i, { tx: v })} /></td>
                      <td style={tdStyle}><TieInput value={t.ty} onChange={(v) => updateTie(i, { ty: v })} /></td>
                      <td style={tdStyle}><TieInput value={t.tz} onChange={(v) => updateTie(i, { tz: v })} /></td>
                      <td style={{ ...tdLabelStyle, color: residualColor(residualIndex[i] === null ? undefined : solution?.residuals[residualIndex[i]!]) }}>
                        {solution && residualIndex[i] !== null && solution.residuals[residualIndex[i]!] != null
                          ? `${solution.residuals[residualIndex[i]!].toFixed(3)} m`
                          : '—'}
                      </td>
                      <td style={tdLabelStyle}>
                        <button
                          className="btn btn-ghost !h-5 !w-5 !p-0 justify-center"
                          onClick={() => removeTieRow(i)}
                          disabled={ties.length <= 3}
                          title={ties.length <= 3 ? 'At least 3 ties required' : 'Remove tie point'}
                        >✕</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <LinkBtn onClick={addTieRow} title="Add another tie point row">+ Add row</LinkBtn>
            {!canSolve && !solveBusy && !sameScan && (
              <Note>{!source || !target ? 'Pick the two scans first (step 1).' : 'Fill at least three complete rows.'}</Note>
            )}
            <RunButton busy={solveBusy} disabled={!canSolve} onClick={() => void doSolve()}
              label="Solve the alignment" busyLabel="Solving…"
              title={canSolve ? 'Compute the rigid move that best puts the source points on the target points (Kabsch)' : 'Pick source + target scans and fill ≥ 3 tie points'} />
            {solution && (
              <>
                <Ok>
                  Fits with an RMSE of <span className="mono" style={{ color: rmseTone(solution.rmse) }}>{solution.rmse.toFixed(3)} m</span> over {parsedTies.length} tie points.
                  {' '}A tie with a large residual is more likely a mistyped point than a real error: remove it and solve again.
                </Ok>
                <Disclosure title="The new pose" open={poseOpen} setOpen={setPoseOpen} summary="a 4 × 4 matrix, row by row">
                  <table className="mono text-[11.5px]" style={{ borderCollapse: 'collapse' }}>
                    <tbody>
                      {[0, 1, 2, 3].map(r => (
                        <tr key={r}>
                          {[0, 1, 2, 3].map(c => (
                            <td key={c} style={{ padding: '2px 8px', color: 'var(--text-dim)', textAlign: 'right' }}>
                              {solution.pose[r * 4 + c]?.toFixed(4) ?? '0.0000'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Disclosure>
                <Warn>
                  Applying writes the new pose into this project's record of {source?.scanName ?? 'the scan'}; there is no undo
                  but importing the file again.{poorFit ? ' This fit is poor (over 20 cm), so you will be asked to confirm.' : ''}
                </Warn>
                <RunButton busy={applyBusy} disabled={!canApply} onClick={() => void doApply()} secondary
                  label="Apply the new pose" busyLabel="Applying…"
                  title={canApply ? `Write the new pose to ${source?.scanName}'s record` : 'Solve first'} />
              </>
            )}
            {said('pair')}
          </Section>

          <Section title="3 · Refine with ICP" sub="optional">
            <Note>
              Fits the moving scan's real points onto the reference's, starting from where they now stand (iterative
              closest point, ICP) — after a solve, or when the scans already nearly fit.
            </Note>
            <Segmented value={icpMethod} onChange={setIcpMethod} label="ICP method" options={[
              { v: 'pointToPoint', label: 'Point-to-point', title: 'Besl & McKay 1992 — minimises the distance between point pairs. Robust on dense overlaps.' },
              { v: 'pointToPlane', label: 'Point-to-plane', title: 'Chen & Medioni 1991 — minimises the distance along the surface normal. About 3× faster on stems, walls, floors and ground.' },
            ]} />
            <Note>
              {icpMethod === 'pointToPlane'
                ? 'Point-to-plane: measures each miss along the surface, so flat and round surfaces (stems, walls, ground) pull the scans together faster and tighter. Normals from the 12 nearest points.'
                : 'Point-to-point: the classic ICP, measuring each miss point to point. Robust where the overlap is dense.'}
            </Note>
            {source && !icpReadable(source) && <Err>{unreadableHint(source)}</Err>}
            <Disclosure title="More options" open={moreIcp} setOpen={setMoreIcp} summary={icpSummary}>
              <TextNum label="Max iters" value={icpMaxIters} onChange={setIcpMaxIters} hint="A cap: the fit stops sooner when it settles." />
              <TextNum label="Max corr. dist (m)" value={icpMaxDist} onChange={setIcpMaxDist} hint="Points farther apart than this are not paired." />
            </Disclosure>
            <RunButton busy={icpBusy} disabled={!canIcp} onClick={() => void doIcp()} secondary
              label="Refine the pose" busyLabel="Refining…" pct={icpPct}
              title={canIcp ? 'Iteratively refine the source pose against the target point cloud' : 'Pick two readable (E57 / PTX) scans first'} />
            {icpResult && (
              <>
                <Ok>
                  RMSE <span className="mono" style={{ color: rmseTone(icpResult.rmse) }}>{icpResult.rmse.toFixed(4)} m</span>
                  {' · '}{icpResult.converged ? 'converged' : 'stopped at the iteration cap'}
                  {' · '}<span className="mono">{icpResult.correspondences.toLocaleString()}</span> pairs from <span className="mono">{icpResult.sourcePoints.toLocaleString()} ↔ {icpResult.targetPoints.toLocaleString()}</span> points
                </Ok>
                <RmseSparkline history={icpResult.rmseHistory} />
                <RunButton busy={icpApplyBusy} disabled={icpApplyBusy} onClick={() => void doIcpApply()} secondary
                  label="Apply the refined pose" busyLabel="Applying…"
                  title={`Write the ICP-refined pose to ${source?.scanName}'s record`} />
              </>
            )}
            {said('icp')}
          </Section>

          {/* Multi-Station Adjustment — refines ALL scan poses jointly. */}
          <Section title="4 · Adjust every scan at once" sub="optional · MSA">
            <Note>
              Finds sphere targets and flat patches in every scan, matches them across all pairs and adjusts every pose
              together (multi-station adjustment, MSA), on top of the poses the scans have now. Needs three or more
              matched targets in all.
            </Note>
            <Check checked={cp.msaPreserveRollPitch} onChange={(on) => setCp({ ...cp, msaPreserveRollPitch: on })}
              title="The scanner's inclination sensors measure roll and pitch to ~0.01°, better than a plane or sphere fit recovers them — so the adjustment solves heading and position only and leaves the levelling alone. Turn it off for a full 6-DoF fit (e.g. a scan whose levelling is not trustworthy).">
              Preserve roll + pitch (solve heading and position only)
            </Check>
            <RunButton busy={msaBusy} disabled={msaBusy || scans.length < 2} onClick={() => void doMsa()} secondary
              label={`Adjust ${msaScanCount} scans`} busyLabel="Adjusting…" />
            {msaResult && (
              <>
                <Ok>
                  {msaResult.converged ? 'Converged' : 'Stopped at the iteration cap'}: RMSE{' '}
                  <span className="mono">{(msaResult.rmseInitial * 1000).toFixed(1)} → {(msaResult.rmseFinal * 1000).toFixed(2)} mm</span>
                  {' '}after {msaResult.iterations} iterations, over {msaResult.totalPairs} scan pairs.
                </Ok>
                <RmseSparkline history={msaResult.rmseHistory} />
                <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 gap-y-0.5 text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
                  <div style={{ color: 'var(--text-mute)' }}>Scan</div>
                  <div style={{ textAlign: 'right', color: 'var(--text-mute)' }}>spheres</div>
                  <div style={{ textAlign: 'right', color: 'var(--text-mute)' }}>Δ trans (mm)</div>
                  <div style={{ textAlign: 'right', color: 'var(--text-mute)' }}>Δ rot (mrad)</div>
                  {msaResult.perScan.map(ps => (
                    <Fragment_ key={ps.key}>
                      <div className="truncate" style={{ color: 'var(--text)' }} title={ps.label}>{ps.label}</div>
                      <div className="mono" style={{ textAlign: 'right' }}>{ps.nSpheres}</div>
                      <div className="mono" style={{ textAlign: 'right', color: ps.deltaT < 0.005 ? 'var(--text-mute)' : 'var(--text)' }}>{(ps.deltaT * 1000).toFixed(2)}</div>
                      <div className="mono" style={{ textAlign: 'right', color: ps.deltaR < 0.0005 ? 'var(--text-mute)' : 'var(--text)' }}>{(ps.deltaR * 1000).toFixed(2)}</div>
                    </Fragment_>
                  ))}
                </div>
                <RunButton busy={msaApplyBusy} disabled={msaApplyBusy} onClick={() => void doMsaApply()} secondary
                  label={`Apply to ${msaResult.perScan.length} scans`} busyLabel="Applying…"
                  title="Write the adjusted poses into this project's records of the scans" />
              </>
            )}
            {said('msa')}
          </Section>

          {/* Every threshold the stages above use. Folded — the
              defaults are meant to be usable untouched — but reachable,
              which they were not when they lived as literals here. */}
          <CoregisterParams p={cp} setP={setCp} />

          <NextStep>After applying a pose, merge the scans again (the Merge button on their file's card) to get the registered cloud.</NextStep>
        </div>
      )}
    </div>
  );
}

function RmseSparkline({ history }: { history: number[] }) {
  if (history.length < 2) {
    return <Note>{history.length} iteration</Note>;
  }
  const w = 280; const h = 40; const pad = 2;
  const max = Math.max(...history); const min = Math.min(...history);
  const span = max - min || 1;
  const pts = history.map((v, i) => {
    const x = pad + (i / (history.length - 1)) * (w - 2 * pad);
    const y = pad + (1 - (v - min) / span) * (h - 2 * pad);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <div style={{ maxWidth: w }}>
      <svg width={w} height={h} style={{ display: 'block', maxWidth: '100%' }} aria-label="RMSE by iteration">
        <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="1.5" />
      </svg>
      <div className="flex justify-between mono text-[11px]" style={{ color: 'var(--text-mute)' }}>
        <span>iter 1: {history[0].toFixed(3)} m</span>
        <span>iter {history.length}: {history[history.length - 1].toFixed(4)} m</span>
      </div>
    </div>
  );
}

function ScanPicker({ label, scans, value, onChange, keyFor }: {
  label: string;
  scans: UnifiedScan[];
  value: string;
  onChange: (v: string) => void;
  keyFor: (s: UnifiedScan) => string;
}) {
  const selected = scans.find(s => keyFor(s) === value);
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="text-[12px]" style={{ color: 'var(--text-dim)' }}>{label}</span>
      <select
        className="w-full text-[12px] py-1.5 px-2 rounded-md outline-none"
        style={{ background: 'var(--wash-2)', border: '1px solid var(--line)', color: 'var(--text)' }}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">— pick a scan —</option>
        {scans.map(s => (
          <option key={keyFor(s)} value={keyFor(s)}>
            [{s.importer}] {s.projectName} · {s.scanName}
          </option>
        ))}
      </select>
      {selected && (
        <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>
          Stands at <span className="mono">({selected.worldTranslation.map(v => v.toFixed(2)).join(', ')})</span>
        </span>
      )}
    </label>
  );
}

/** A number kept as text (see NumberField), with its name on the left. */
function TextNum({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px]" style={{ color: 'var(--text)' }}>{label}</span>
        <input
          className="w-[4.5rem] mono text-[12px] py-1 px-1.5 rounded-md text-right outline-none"
          style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)' }}
          value={value} onChange={(e) => onChange(e.target.value)} inputMode="decimal" spellCheck={false} aria-label={label}
        />
      </div>
      {hint && <div className="text-[11px] mt-1" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>{hint}</div>}
    </div>
  );
}

function TieInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="text"
      className="mono text-[11.5px] py-0.5 px-1.5 outline-none"
      style={{ background: 'transparent', border: 'none', color: 'var(--text)', width: 90 }}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="0.000"
      spellCheck={false}
    />
  );
}

const thStyle: React.CSSProperties = {
  padding: '4px 6px',
  color: 'var(--text-mute)',
  borderBottom: '1px solid var(--line)',
  textAlign: 'left',
  fontWeight: 'normal',
  fontFamily: "'Inter', system-ui, sans-serif",
};
const tdStyle: React.CSSProperties = {
  borderBottom: '1px solid var(--line)',
  padding: 0,
};
const tdLabelStyle: React.CSSProperties = {
  padding: '4px 6px',
  color: 'var(--text-dim)',
  borderBottom: '1px solid var(--line)',
};

function residualColor(r: number | undefined): string {
  if (r == null) return 'var(--text-mute)';
  if (r < 0.05) return 'var(--accent)';
  if (r < 0.2) return 'var(--text)';
  return 'var(--danger, #e0506b)';
}
