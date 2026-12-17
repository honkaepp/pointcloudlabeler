// Auto-segment panel — the automatic labelling, one method at a time.
// The method is picked from a list that says when each is the one to
// take; only its own settings show, the main ones first and the rest
// under "More options". Every method writes straight into octree.bin
// (and clears the matching patch overrides):
//
//   forest    stems → trees, wood / leaf (ForestSection)  → tree_id, semantic
//   crowns    CHM watershed                               → tree_id
//   treeiso   bottom-up cut-pursuit (TLS)                 → tree_id
//   li2012    top-down point cloud                        → tree_id
//   leafwood  PCA eigenfeatures                           → semantic
//   deadwood  near-ground PCA + DBSCAN                    → laying_deadwood
//
// All are seeds the user refines by hand afterwards (Tree review / merge
// for trees; the Deadwood edit tool for logs).

import { useCallback, useEffect, useState } from 'react';
import {
  useOctreeShell, DEFAULT_SEGMENT_PARAMS, DEFAULT_DEADWOOD_PARAMS, DEFAULT_LEAFWOOD_PARAMS, DEFAULT_TREEISO_PARAMS,
  DEFAULT_LI2012_PARAMS,
  type SegmentParams, type DeadwoodParams, type LeafWoodParams, type TreeIsoParams,
  type Li2012Params,
} from './OctreeShellContext';
import { isDeadwoodExtra } from '../../persistence/octreeReader';
import { onOctreeProgress } from '../../persistence/octreeStore';
import { confirmDialog } from '../../ui/dialogs';
import { nameWithKey } from '../../state/keybindings';
import ForestSection from './ForestSection';
import {
  Disclosure, Err, Lead, LinkBtn, MethodList, NextStep, Num, Ok, RunButton, Warn, changedSummary,
} from './panelUi';

// The building blocks the forest pass shares (ForestSection imports them
// from here).
export { Err, Num, Ok, RunButton, Warn } from './panelUi';

type Method = 'forest' | 'crowns' | 'treeiso' | 'li2012' | 'leafwood' | 'deadwood';

const METHODS: Array<{ v: Method; label: string; when: string; tag?: string; suits: string }> = [
  { v: 'forest', label: 'Stems to trees', tag: 'recommended', suits: 'TLS · MLS', when: 'For ground-based scans: finds the stems and grows each tree from its own, wood and leaf too.' },
  { v: 'crowns', label: 'Crowns from canopy', suits: 'ALS · ULS', when: 'For airborne scans: treetops and crowns from a canopy height model.' },
  { v: 'treeiso', label: 'Tree isolation', suits: 'TLS', when: 'For dense ground-based scans: small clusters joined bottom-up into trees (treeiso).' },
  { v: 'li2012', label: 'Top-down', suits: 'ALS', when: 'For airborne scans: the highest points first, each to its nearest tree; finds trees under others (Li 2012).' },
  { v: 'leafwood', label: 'Leaf and wood', suits: 'labels', when: 'Labels every point stem, branch or leaf from its shape; the trees stay as they are.' },
  { v: 'deadwood', label: 'Lying deadwood', suits: 'logs', when: 'Finds fallen logs near the ground, each with an id of its own.' },
];

const METHOD_KEY = 'pointcloudlabeler-segment-method';
function loadMethod(): Method {
  try {
    const v = localStorage.getItem(METHOD_KEY);
    if (v && METHODS.some((m) => m.v === v)) return v as Method;
  } catch { /* private window */ }
  return 'forest';
}

export default function SegmentPanel() {
  const { octree, api } = useOctreeShell();
  const canRun = !!api && !!octree;
  const hasDeadwood = (octree?.meta.extras ?? []).some(e => isDeadwoodExtra(e.name));
  const [method, setMethodState] = useState<Method>(loadMethod);
  const setMethod = (m: Method) => {
    setMethodState(m);
    try { localStorage.setItem(METHOD_KEY, m); } catch { /* private window */ }
  };

  return (
    <div className="flex flex-col gap-3">
      <Lead>Labels the cloud automatically. Pick how; the result is a start you correct by hand.</Lead>
      {!canRun && <Err>Open a dataset first.</Err>}
      <MethodList value={method} onChange={setMethod} options={METHODS} />
      <div className="h-px" style={{ background: 'var(--line)' }} />
      {method === 'forest' && <ForestSection canRun={canRun} />}
      {method === 'crowns' && <CrownSection canRun={canRun} />}
      {method === 'treeiso' && <TreeIsolationSection canRun={canRun} />}
      {method === 'li2012' && <Li2012Section canRun={canRun} />}
      {method === 'leafwood' && <LeafWoodSection canRun={canRun} />}
      {method === 'deadwood' && <DeadwoodSection canRun={canRun} hasDeadwood={hasDeadwood} />}
    </div>
  );
}

/** A run of one method: its progress, and what it came to. */
export function useRun(stage: string) {
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!busy) return;
    let unsub: (() => void) | null = null;
    let cancelled = false;
    onOctreeProgress((s, p) => { if (s === stage) setPct(p); })
      .then((u) => { if (cancelled) u(); else unsub = u; });
    return () => { cancelled = true; unsub?.(); };
  }, [busy, stage]);
  const go = useCallback(async (work: () => Promise<string>) => {
    setBusy(true); setPct(0); setError(null); setResult(null);
    try { setResult(await work()); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }, []);
  return { busy, pct, result, error, go };
}

/** What a run replaces, said once before the button (the confirmation
 *  says it again). */
function Replaces({ what }: { what: string }) {
  return <Warn>Replaces {what} in the whole cloud. Saved at once; {nameWithKey('edit.undo')} does not bring it back.</Warn>;
}

function TreesNext() {
  const { togglePanel, visiblePanels } = useOctreeShell();
  return (
    <NextStep>
      Next: go through the trees in{' '}
      <LinkBtn onClick={() => { if (!visiblePanels.has('review')) togglePanel('review'); }}>Tree review</LinkBtn>.
    </NextStep>
  );
}

const confirmTrees = async (method: string, hasExisting: boolean) => await confirmDialog(
  hasExisting
    ? `This cloud already has tree ids (imported, or from an earlier run).\n\n${method} replaces every one of them. This is saved at once and can't be undone with ${nameWithKey('edit.undo')}.\n\nContinue?`
    : `${method} writes tree ids for the whole cloud. Continue?`,
);

// ---------------- Tree crowns (CHM watershed) ----------------

function CrownSection({ canRun }: { canRun: boolean }) {
  const { api, setDisplay, setFilters } = useOctreeShell();
  const [p, setP] = useState<SegmentParams>(DEFAULT_SEGMENT_PARAMS);
  const [more, setMore] = useState(false);
  const r = useRun('segment');
  const set = (patch: Partial<SegmentParams>) => setP(x => ({ ...x, ...patch }));

  const run = async () => {
    if (!api || !await confirmTrees('Crowns from canopy height', api.hasTreeIds())) return;
    await r.go(async () => {
      const res = await api.segmentChm(p);
      setDisplay({ colorMode: 'tree_id' });
      setFilters({ isolateTreeId: null });
      return `${res.treeCount.toLocaleString()} trees · ${res.assignedPoints.toLocaleString()} points`;
    });
  };

  return (
    <div className="flex flex-col gap-2.5">
      <Lead>Finds the treetops on a canopy height model and grows a crown down from each. Needs the ground classified (Terrain).</Lead>
      <Num label="Lowest tree" unit="m" value={p.minHeight} min={0.5} step={0.5} onChange={(v) => set({ minHeight: v })} hint="Tops lower than this are not trees." />
      <Num label="Cell size" unit="m" value={p.cellSize} min={0.1} step={0.05} onChange={(v) => set({ cellSize: v })} hint="The canopy model's resolution." />
      <Disclosure title="More options" open={more} setOpen={setMore}
        summary={changedSummary(p, DEFAULT_SEGMENT_PARAMS, { smooth: 'smoothing', crownBaseRadius: 'radius', crownRadiusPerM: 'per m', crownMaxRadius: 'max' })}>
        <Num label="Smoothing" unit="cells" value={p.smooth} min={0} step={1} onChange={(v) => set({ smooth: v })} hint="Blurs the model so one crown does not give two tops. 0 = off." />
        <Num label="Crown radius" unit="m" value={p.crownBaseRadius} min={0.5} step={0.5} onChange={(v) => set({ crownBaseRadius: v })} hint="The smallest area a top must be the highest in." />
        <Num label="…per metre of height" unit="m/m" value={p.crownRadiusPerM} min={0} step={0.01} onChange={(v) => set({ crownRadiusPerM: v })} hint="Taller trees have wider crowns: the area grows this much per metre." />
        <Num label="Largest radius" unit="m" value={p.crownMaxRadius} min={1} step={0.5} onChange={(v) => set({ crownMaxRadius: v })} />
      </Disclosure>
      <Replaces what="the tree ids" />
      <RunButton busy={r.busy} disabled={!canRun} onClick={() => void run()} cancelStages={['segment']} label="Find crowns" busyLabel="Finding crowns…" pct={r.pct} />
      {r.result && !r.busy && <><Ok>{r.result}</Ok><TreesNext /></>}
      {r.error && <Err>{r.error}</Err>}
    </div>
  );
}

// ---------------- Laying deadwood (PCA + DBSCAN) ----------------

function DeadwoodSection({ canRun, hasDeadwood }: { canRun: boolean; hasDeadwood: boolean }) {
  const { api, setDisplay } = useOctreeShell();
  const [p, setP] = useState<DeadwoodParams>(DEFAULT_DEADWOOD_PARAMS);
  const [more, setMore] = useState(false);
  const r = useRun('deadwood');
  const set = (patch: Partial<DeadwoodParams>) => setP(x => ({ ...x, ...patch }));

  const run = async () => {
    if (!api) return;
    if (!await confirmDialog(
      `Lying deadwood writes the logs it finds into the lying-deadwood column, replacing the logs labelled there now. It is a start you then correct by hand. This is saved at once and can't be undone with ${nameWithKey('edit.undo')}.\n\nContinue?`,
    )) return;
    await r.go(async () => {
      const res = await api.segmentDeadwood(p);
      setDisplay({ colorMode: 'laying_deadwood' });
      return `${res.logCount.toLocaleString()} logs · ${res.assignedPoints.toLocaleString()} points`;
    });
  };

  if (!hasDeadwood) return <EnableDeadwood />;
  const tilt = (Math.asin(Math.min(1, Math.max(0, p.maxAxisVerticality))) * 180 / Math.PI).toFixed(0);

  return (
    <div className="flex flex-col gap-2.5">
      <Lead>Finds logs lying on the ground: points that line up along a near-level axis, grouped into one log each. Needs the ground classified (Terrain).</Lead>
      <div className="flex gap-2">
        <div className="flex-1"><Num label="From" unit="m" value={p.hagMin} min={0} step={0.05} onChange={(v) => set({ hagMin: v })} /></div>
        <div className="flex-1"><Num label="to" unit="m" value={p.hagMax} min={0.1} step={0.1} onChange={(v) => set({ hagMax: v })} /></div>
      </div>
      <div className="text-[11px] -mt-1.5" style={{ color: 'var(--text-mute)' }}>The height above the ground the logs lie in.</div>
      <Num label="Shortest log" unit="m" value={p.minLogLength} min={0.2} step={0.1} onChange={(v) => set({ minLogLength: v })} />
      <Disclosure title="More options" open={more} setOpen={setMore}
        summary={changedSummary(p, DEFAULT_DEADWOOD_PARAMS, { cellSize: 'ground cell', neighborRadius: 'radius', minLinearity: 'linearity', maxAxisVerticality: 'tilt', clusterEps: 'gap', minClusterPoints: 'points' })}>
        <Num label="Ground cell" unit="m" value={p.cellSize} min={0.1} step={0.05} onChange={(v) => set({ cellSize: v })} hint="The ground model the heights are measured from." />
        <Num label="Search radius" unit="m" value={p.neighborRadius} min={0.1} step={0.05} onChange={(v) => set({ neighborRadius: v })} hint="The neighbourhood a point's shape is read from: wider than a log is thick." />
        <Num label="Linearity" unit="0–1" value={p.minLinearity} min={0} max={1} step={0.05} onChange={(v) => set({ minLinearity: v })} hint="How strictly the points must line up. Higher is stricter." />
        <Num label="Steepest axis" unit="0–1" value={p.maxAxisVerticality} min={0} max={1} step={0.05} onChange={(v) => set({ maxAxisVerticality: v })} hint={`Now ${tilt}° off level; steeper is a standing stem.`} />
        <Num label="Gap in a log" unit="m" value={p.clusterEps} min={0.05} step={0.05} onChange={(v) => set({ clusterEps: v })} hint="Points closer than this are one log." />
        <Num label="Fewest points" unit="" value={p.minClusterPoints} min={3} step={1} onChange={(v) => set({ minClusterPoints: Math.round(v) })} />
      </Disclosure>
      <Replaces what="the lying-deadwood labels" />
      <RunButton busy={r.busy} disabled={!canRun} onClick={() => void run()} cancelStages={['deadwood']} label="Find logs" busyLabel="Finding logs…" pct={r.pct} />
      {r.result && !r.busy && <><Ok>{r.result}</Ok><NextStep>Next: correct them in Tools → Label → Deadwood → Lying.</NextStep></>}
      {r.error && <Err>{r.error}</Err>}
    </div>
  );
}

// ---------------- Tree isolation (treeiso cut-pursuit, TLS) ----------------

function TreeIsolationSection({ canRun }: { canRun: boolean }) {
  const { api, setDisplay, setFilters } = useOctreeShell();
  const [p, setP] = useState<TreeIsoParams>(DEFAULT_TREEISO_PARAMS);
  const [more, setMore] = useState(false);
  const r = useRun('treeiso');
  const set = (patch: Partial<TreeIsoParams>) => setP(x => ({ ...x, ...patch }));

  const run = async () => {
    if (!api || !await confirmTrees('Tree isolation', api.hasTreeIds())) return;
    await r.go(async () => {
      const res = await api.treeIsolation(p);
      setDisplay({ colorMode: 'tree_id' });
      setFilters({ isolateTreeId: null });
      return `${res.treeCount.toLocaleString()} trees · ${res.assignedPoints.toLocaleString()} points`;
    });
  };

  return (
    <div className="flex flex-col gap-2.5">
      <Lead>
        Cuts the cloud into small clusters, joins them into stems and crowns, and the crowns to their stems (treeiso, a
        port of its authors' code). Needs the ground classified and the noise removed.
      </Lead>
      <Num label="Voxel" unit="m" value={p.voxelSize} min={0.02} step={0.01} onChange={(v) => set({ voxelSize: v })} hint="Finer keeps interlocking crowns apart, but is slower. The authors use 0.05 m." />
      <Num label="Occlusion gap" unit="m" value={p.maxGap} min={0.05} step={0.1} onChange={(v) => set({ maxGap: v })} hint="The widest gap in the points still taken to be inside one tree." />
      <Disclosure title="More options" open={more} setOpen={setMore}
        summary={changedSummary(p, DEFAULT_TREEISO_PARAMS, { lambda1: 'λ1', lambda2: 'λ2', minTreePts: 'points', k1: 'k1', k2: 'k2', decimate2: 'decimation', k3: 'k3', rho: 'ρ', verticalWeight: 'w' })}>
        <Num label="λ1, clusters" unit="" value={p.lambda1} min={0.01} step={0.05} onChange={(v) => set({ lambda1: v })} hint="Smaller makes more, finer clusters in the first stage. 1.0 in the paper." />
        <Num label="λ2, segments" unit="" value={p.lambda2} min={0.1} step={1} onChange={(v) => set({ lambda2: v })} hint="Larger joins the clusters into longer, stem-length segments. 20 in the paper." />
        <Num label="Fewest points" unit="" value={p.minTreePts} min={1} step={1} onChange={(v) => set({ minTreePts: Math.round(v) })} hint="Smaller segments are left without a tree rather than glued to one." />
        <Num label="k, stage 1" unit="" value={p.k1} min={3} max={40} step={1} onChange={(v) => set({ k1: Math.round(v) })} hint="Neighbours in the first graph. 5 in the paper." />
        <Num label="k, stage 2" unit="" value={p.k2} min={3} max={60} step={1} onChange={(v) => set({ k2: Math.round(v) })} hint="Neighbours in the second. 20 in the paper." />
        <Num label="Re-decimation" unit="m" value={p.decimate2} min={0.01} step={0.01} onChange={(v) => set({ decimate2: v })} hint="Each cluster thinned to this before the second stage. 0.1 in the paper." />
        <Num label="k, stage 3" unit="" value={p.k3} min={3} max={60} step={1} onChange={(v) => set({ k3: Math.round(v) })} hint="Neighbouring segments a crown piece can join. 20 in the paper." />
        <Num label="ρ, height / length" unit="" value={p.rho} min={0.01} step={0.1} onChange={(v) => set({ rho: v })} hint="A segment this many of its lengths above its neighbours is a crown piece, not a stem. 0.5 in the paper." />
        <Num label="w, vertical" unit="" value={p.verticalWeight} min={0} step={0.1} onChange={(v) => set({ verticalWeight: v })} hint="How much vertical overlap counts against horizontal when a piece joins a tree. 0.5 in the paper." />
        <LinkBtn onClick={() => setP(DEFAULT_TREEISO_PARAMS)}>Back to the paper's values</LinkBtn>
      </Disclosure>
      <Replaces what="the tree ids" />
      <RunButton busy={r.busy} disabled={!canRun} onClick={() => void run()} cancelStages={['treeiso']} label="Isolate trees" busyLabel="Isolating…" pct={r.pct} />
      {r.result && !r.busy && <><Ok>{r.result}</Ok><TreesNext /></>}
      {r.error && <Err>{r.error}</Err>}
    </div>
  );
}

// ---------------- Li et al. 2012 (point cloud, top-down) ----------------

function Li2012Section({ canRun }: { canRun: boolean }) {
  const { api, setDisplay, setFilters } = useOctreeShell();
  const [p, setP] = useState<Li2012Params>(DEFAULT_LI2012_PARAMS);
  const [more, setMore] = useState(false);
  const r = useRun('li2012');
  const set = (patch: Partial<Li2012Params>) => setP(x => ({ ...x, ...patch }));

  const run = async () => {
    if (!api || !await confirmTrees('Top-down segmentation', api.hasTreeIds())) return;
    await r.go(async () => {
      const res = await api.segmentLi2012(p);
      setDisplay({ colorMode: 'tree_id' });
      setFilters({ isolateTreeId: null });
      return `${res.treeCount.toLocaleString()} trees · ${res.assignedPoints.toLocaleString()} points`;
    });
  };

  const voxelTooCoarse = p.voxelSize >= Math.min(p.dt1, p.dt2);

  return (
    <div className="flex flex-col gap-2.5">
      <Lead>
        Takes the points from the highest down and gives each to the tree it is nearest. With no canopy model, a tree
        under a taller one is still found. Fails differently from the other two crown methods, so their results can be
        compared (ALS ↔ TLS join). Needs the ground classified.
      </Lead>
      <Num label="Lowest tree" unit="m" value={p.minHeight} min={0} step={0.5} onChange={(v) => set({ minHeight: v })} hint="Lower points are undergrowth, never part of a tree." />
      <Num label="Spacing below Zu" unit="m" value={p.dt1} min={0.2} step={0.1} onChange={(v) => set({ dt1: v })} hint="How far apart two trees' points can be in the lower canopy. 1.5 m in the paper." />
      <Num label="Spacing above Zu" unit="m" value={p.dt2} min={0.2} step={0.1} onChange={(v) => set({ dt2: v })} hint="The same higher up, where crowns are wider. 2 m in the paper." />
      <Disclosure title="More options" open={more || voxelTooCoarse} setOpen={setMore}
        summary={changedSummary(p, DEFAULT_LI2012_PARAMS, { zu: 'Zu', voxelSize: 'voxel', searchWindow: 'window', minTreePts: 'points', dtmCell: 'ground cell' })}>
        <Num label="Zu" unit="m" value={p.zu} min={0} step={1} onChange={(v) => set({ zu: v })} hint="The height above the ground where the lower spacing turns into the upper. 15 m in the paper." />
        <Num label="Voxel" unit="m" value={p.voxelSize} min={0.05} step={0.05} onChange={(v) => set({ voxelSize: v })} hint="The points are thinned to this first; well under the spacings." />
        <Num label="Treetop window" unit="m" value={p.searchWindow} min={0} step={0.5} onChange={(v) => set({ searchWindow: v })} hint="A point counts as a possible treetop when it is the highest within half of this. 2 m in the paper." />
        <Num label="Fewest points" unit="" value={p.minTreePts} min={1} step={1} onChange={(v) => set({ minTreePts: Math.round(v) })} hint="Smaller trees are left unassigned." />
        <Num label="Ground cell" unit="m" value={p.dtmCell} min={0.1} step={0.1} onChange={(v) => set({ dtmCell: v })} hint="The ground model the heights are measured from." />
      </Disclosure>
      {voxelTooCoarse && (
        <Err>
          The voxel ({p.voxelSize} m) is not smaller than the spacing ({Math.min(p.dt1, p.dt2)} m): almost every point would
          become a tree of its own. Lower the voxel, or raise the spacings.
        </Err>
      )}
      <Replaces what="the tree ids" />
      <RunButton busy={r.busy} disabled={!canRun || voxelTooCoarse} onClick={() => void run()} cancelStages={['li2012']} label="Find trees" busyLabel="Finding trees…" pct={r.pct} />
      {r.result && !r.busy && <><Ok>{r.result}</Ok><TreesNext /></>}
      {r.error && <Err>{r.error}</Err>}
    </div>
  );
}

// ---------------- Leaf–wood separation (PCA eigenfeatures) ----------------

function LeafWoodSection({ canRun }: { canRun: boolean }) {
  const { api, setDisplay } = useOctreeShell();
  const [p, setP] = useState<LeafWoodParams>(DEFAULT_LEAFWOOD_PARAMS);
  const [more, setMore] = useState(false);
  const r = useRun('leafwood');
  const set = (patch: Partial<LeafWoodParams>) => setP(x => ({ ...x, ...patch }));

  const run = async () => {
    if (!api) return;
    if (!await confirmDialog(
      `Leaf and wood writes stem, branch or leaf for every point, replacing the labels there now (imported, from the forest pass or from skeleton transfer). This is saved at once and can't be undone with ${nameWithKey('edit.undo')}.\n\nContinue?`,
    )) return;
    await r.go(async () => {
      const res = await api.leafWood(p);
      const total = res.woodPoints + res.leafPoints;
      const woodPct = total > 0 ? (res.woodPoints / total) * 100 : 0;
      setDisplay({ colorMode: 'semantic' });
      return `${res.woodPoints.toLocaleString()} wood · ${res.leafPoints.toLocaleString()} leaf (${woodPct.toFixed(0)} % wood)`;
    });
  };

  return (
    <div className="flex flex-col gap-2.5">
      <Lead>
        Reads each point's neighbourhood: along a line is a branch, on a surface a stem, scattered a leaf. Classify the
        ground first so it is not taken for wood. A clean wood set is what the stem models (QSM) are fitted to.
      </Lead>
      <Num label="Search radius" unit="m" value={p.searchRadius} min={0.02} step={0.01} onChange={(v) => set({ searchRadius: v })} hint="About a branch's thickness." />
      <Disclosure title="More options" open={more} setOpen={setMore}
        summary={changedSummary(p, DEFAULT_LEAFWOOD_PARAMS, { minNeighbors: 'neighbours', linearityMin: 'linearity', planarityMin: 'planarity', scatterMax: 'scatter', smoothPasses: 'smoothing' })}>
        <Num label="Fewest neighbours" unit="" value={p.minNeighbors} min={3} step={1} onChange={(v) => set({ minNeighbors: Math.round(v) })} hint="With fewer, a point is leaf." />
        <Num label="Linearity" unit="0–1" value={p.linearityMin} min={0} max={1} step={0.05} onChange={(v) => set({ linearityMin: v })} hint="How strictly a branch's points must line up." />
        <Num label="Planarity" unit="0–1" value={p.planarityMin} min={0} max={1} step={0.05} onChange={(v) => set({ planarityMin: v })} hint="How strictly a stem's points must lie on a surface." />
        <Num label="Most scatter" unit="0–1" value={p.scatterMax} min={0} max={1} step={0.05} onChange={(v) => set({ scatterMax: v })} hint="More scattered is leaf. Lower is stricter wood." />
        <Num label="Smoothing" unit="passes" value={p.smoothPasses} min={0} max={5} step={1} onChange={(v) => set({ smoothPasses: Math.round(v) })} hint="Each point takes its neighbours' majority. 0 = off." />
      </Disclosure>
      <Replaces what="the stem, branch and leaf labels" />
      <RunButton busy={r.busy} disabled={!canRun} onClick={() => void run()} cancelStages={['leafwood']} label="Separate leaf and wood" busyLabel="Separating…" pct={r.pct} />
      {r.result && !r.busy && <><Ok>{r.result}</Ok><NextStep>Shown coloured by semantic. Next: the stem models in the Metrics tab (3 · Stem volume) fit the wood only.</NextStep></>}
      {r.error && <Err>{r.error}</Err>}
    </div>
  );
}

// ---------------- enable deadwood channels in-place ----------------

/** Shown when the dataset was imported without the two reserved deadwood
 *  id columns (the import dialog's opt-out, or a legacy dataset). One
 *  click appends both columns to octree.bin in place — no re-import —
 *  then reloads the dataset so the Deadwood tools light up. */
function EnableDeadwood() {
  const { octree, api, reloadActiveOctree } = useOctreeShell();
  const desktop = (window as unknown as {
    desktop?: { octreeAddDeadwoodColumns?: (dir: string) => Promise<number> };
  }).desktop;
  const canAdd = !!octree && !!desktop?.octreeAddDeadwoodColumns;
  const r = useRun('add_deadwood');

  const run = () => r.go(async () => {
    if (!octree || !desktop?.octreeAddDeadwoodColumns) return '';
    // Flush pending edits first — the rewrite preserves point order so
    // patches stay valid, but a saved state keeps the failure modes simple.
    await api?.save();
    await desktop.octreeAddDeadwoodColumns(octree.dir);
    await reloadActiveOctree?.();
    return 'Deadwood columns added';
  });

  return (
    <div className="flex flex-col gap-2.5">
      <Lead>
        This dataset was imported without the deadwood columns. Adding them (standing and lying, 8 bytes a point)
        rewrites the dataset in place; nothing is imported again.
      </Lead>
      <RunButton busy={r.busy} disabled={!canAdd} onClick={() => void run()} label="Add deadwood columns" busyLabel="Adding…" pct={r.pct} />
      {r.error && <Err>{r.error}</Err>}
    </div>
  );
}
