// Stem centerline extraction — surface TreeQSM v2's trunk segmentation
// (Raumonen 2013 §2.3 cover-graph walk + §2.5 cylinder fitting) as a
// standalone tool that draws per-tree polylines in the 3D viewport.
//
// The full QSM panel already builds these chains internally but
// flattens them to QsmSlice records and discards the 3D endpoints. This
// panel calls the trunk-only path (no branch reconstruction, ~25 % of
// the full cost) and pushes the resulting polylines into shell state;
// OctreeView renders them as coloured LineSegments overlays. Useful
// for leaning / curved / asymmetric stems where a single-slice DBH
// reading would otherwise mislead.

import { useCallback, useEffect, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import { panelScope, usePanelState } from './panelSession';
import { csvNum, csvBlob } from '../../io/csv';
import { saveCsvFile } from '../../io/saveDownload';
import { Disclosure, Err, Lead, LinkBtn, NextStep, Note, Ok, Warn } from './panelUi';
import { Slider } from './measureUi';

interface CenterlineNode { x: number; y: number; z: number; radius: number }
interface TreeCenterline {
  treeId: number;
  nodes: CenterlineNode[];
  length: number;
  leanDeg: number;
}
interface Result {
  trees: TreeCenterline[];
  /** The run was stopped by the user; `trees` holds what was fitted
   *  before that. */
  stopped?: boolean;
}
interface Desktop {
  octreeStemCenterlines?: (
    octreeDir: string,
    opts?: { rCover?: number; onlyTreeId?: number; minTreePoints?: number; dtmCell?: number },
  ) => Promise<Result>;
  octreeCancel?: (stage: string) => Promise<boolean>;
  onOctreeProgress?: (cb: (e: { stage: string; pct: number }) => void) => Promise<() => void> | (() => void);
}

export default function StemCenterlinePanel() {
  const { octree, addAnalysisLayer, removeAnalysisLayer, togglePanel, visiblePanels } = useOctreeShell();
  // The plot's centrelines are a layer in the Layers panel — hidden,
  // shown, saved with the dataset or removed there as well as here.
  const PLOT_LAYER = 'centerlines-plot';
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  // r_cover (m × 100 — slider in cm). 4 cm matches TreeQSM v2 default.
  // create_input.m's PatchDiam1 = [0.08 0.12]. The whole eight-model
  // sweep is scaled from the first of those, so 8 cm IS the reference's
  // default set; 4 cm — which this was — is half of it on every tree.
  const [rCoverCm, setRCoverCm] = useState(8);
  // Minimum tree points (skip sparse / tiny trees).
  // The reference applies no minimum tree size at all, and the backend
  // was deliberately lowered from 200 to 30 because a 200-point floor
  // silently skipped small and partly occluded trees. This panel then
  // passed 200 anyway and put the floor straight back. Zero here means
  // "whatever the cover generation itself needs", which is the
  // backend's own precondition of thirty points.
  const [minPts, setMinPts] = useState(0);
  // The result, and a run still going, outlive the panel: closing it
  // and opening it again on the same dataset shows them (see
  // panelSession.ts). A run that ends while the panel is closed lands
  // here all the same.
  const kept = panelScope('centerline', octree?.dir);
  const [busy, setBusy] = usePanelState(kept, 'busy', false);
  const [error, setError] = usePanelState<string | null>(kept, 'error', null);
  const [note, setNote] = usePanelState<string | null>(kept, 'note', null);
  const [result, setResult] = usePanelState<Result | null>(kept, 'result', null);
  // A run streams the whole cloud and then fits every tree — minutes on
  // a large plot — and it used to show nothing but a busy label, with no
  // way to stop it. The backend reports on the "centerlines" channel
  // and honours a stop on the same name, between trees.
  const [pct, setPct] = useState(0);
  const [stopping, setStopping] = useState(false);

  useEffect(() => {
    if (!desktop?.onOctreeProgress) return;
    let off: (() => void) | undefined;
    void Promise.resolve(desktop.onOctreeProgress((e) => {
      if (e.stage === 'centerlines') setPct(e.pct);
    })).then((f) => { off = f; });
    return () => { off?.(); };
  }, [desktop]);

  const run = useCallback(async () => {
    if (!desktop?.octreeStemCenterlines || !octree?.dir) return;
    setBusy(true); setError(null); setNote(null); setPct(0); setStopping(false);
    try {
      const r = await desktop.octreeStemCenterlines(octree.dir, {
        rCover: rCoverCm * 0.01,
        minTreePoints: minPts,
      });
      setResult(r);
      if (r.trees.length > 0) {
        addAnalysisLayer({
          id: PLOT_LAYER, kind: 'centerlines',
          label: `Stem centrelines · ${octree.meta.name}`,
          source: `Stem centerlines · PatchDiam1 ${rCoverCm} cm · min ${minPts} points${r.stopped ? ' · stopped early' : ''}`,
          payload: { kind: 'centerlines', overlay: { trees: r.trees.map(t => ({ treeId: t.treeId, nodes: t.nodes })) } },
        });
      } else {
        void removeAnalysisLayer(PLOT_LAYER);
      }
      if (r.stopped) setNote(`Stopped — ${r.trees.length} tree${r.trees.length === 1 ? '' : 's'} fitted before that are kept.`);
      else if (r.trees.length === 0) setNote('No tree gave a centreline: none had enough points above the ground (see Fewest points under More options), or the cloud has no tree ids.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false); setStopping(false); setPct(0);
    }
  }, [desktop, octree?.dir, octree?.meta.name, rCoverCm, minPts, addAnalysisLayer, removeAnalysisLayer]);

  const cancel = useCallback(async () => {
    if (!desktop?.octreeCancel) return;
    setStopping(true);
    try { await desktop.octreeCancel('centerlines'); } catch { /* nothing was running */ }
  }, [desktop]);

  const clearOverlay = useCallback(() => {
    void removeAnalysisLayer(PLOT_LAYER);
    setResult(null);
  }, [removeAnalysisLayer]);

  const exportCsv = useCallback(() => {
    if (!result || result.trees.length === 0) return;
    const rows = ['tree_id,length_m,lean_deg,n_nodes'];
    result.trees.forEach(t => {
      rows.push([t.treeId, csvNum(t.length, 2), csvNum(t.leanDeg, 2), t.nodes.length].join(','));
    });
    void saveCsvFile(rows, 'stem-centerlines.csv');
  }, [result]);

  const canRun = !!desktop?.octreeStemCenterlines && !!octree?.dir;
  const open = (id: 'segment' | 'ground' | 'layers') => { if (!visiblePanels.has(id)) togglePanel(id); };
  const [more, setMore] = useState(false);
  const moreSummary = [
    rCoverCm !== 8 ? `patch ${rCoverCm} cm` : '',
    minPts !== 0 ? `at least ${minPts} points` : '',
  ].filter(Boolean).join(' · ') || 'as recommended';
  const fill = Math.round(Math.max(0, Math.min(1, pct)) * 100);

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Traces the stem of every segmented tree as a line up its centre, with its length and lean: for leaning or
        curved stems, where one diameter slice says little. Only the trunk is fitted, so it is much quicker than a
        full stem model (QSM).
      </Lead>
      <Note>
        Needs the trees segmented (<LinkBtn onClick={() => open('segment')}>Auto-segment</LinkBtn>) and the ground
        classified (<LinkBtn onClick={() => open('ground')}>Terrain</LinkBtn>).
      </Note>
      {!canRun && !busy && <Err>{octree?.dir ? 'This needs the desktop build.' : 'Open a dataset first.'}</Err>}

      <Disclosure title="More options" open={more} setOpen={setMore} summary={moreSummary}>
        <Slider label="Patch size" value={rCoverCm} min={2} max={20} step={1} unit="cm" disabled={busy}
          onChange={(v) => setRCoverCm(Math.round(v))}
          hint="The patches the stem is built from (TreeQSM's PatchDiam1; 8 cm is its own default). Smaller follows finer detail, more slowly." />
        <Slider label="Fewest points" value={minPts} min={0} max={2000} step={10} unit="" disabled={busy}
          valueText={minPts === 0 ? 'any' : String(minPts)} onChange={(v) => setMinPts(Math.round(v))}
          hint="Trees with fewer points are skipped. 0 tries every tree, as TreeQSM does; raising it skips small and partly hidden trees." />
      </Disclosure>

      <div className="flex gap-1.5">
        <button
          className="btn btn-primary !h-9 flex-1 justify-center text-[12.5px] font-semibold relative overflow-hidden"
          disabled={!canRun || busy}
          onClick={run}
          title="Fit the trunk of every tree that has a tree id, and draw the lines in the view"
        >
          {busy && <span aria-hidden className="absolute left-0 top-0 bottom-0" style={{ width: `${fill}%`, background: 'rgba(255,255,255,0.18)', transition: 'width 0.2s' }} />}
          <span className="relative">{busy ? `Tracing the stems (${(pct * 100).toFixed(0)} %)…` : 'Trace the stems'}</span>
        </button>
        {busy && (
          <button className="btn !h-9 text-[12px] !px-3" onClick={() => void cancel()}
            disabled={!desktop?.octreeCancel || stopping}
            title="Stop between trees — the ones already fitted are kept">
            {stopping ? 'Stopping…' : 'Cancel'}
          </button>
        )}
      </div>

      {error && <Err>{error}</Err>}
      {note && !error && (result?.stopped ? <Note>{note}</Note> : <Warn>{note}</Warn>)}

      {result && result.trees.length > 0 && (
        <>
          {!result.stopped && <Ok>{result.trees.length} stem{result.trees.length === 1 ? '' : 's'} traced</Ok>}
          <div className="rounded-md overflow-hidden" style={{ border: '1px solid var(--line)' }}>
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2"
              style={{ background: 'var(--wash-1)', borderBottom: '1px solid var(--line)' }}>
              <span className="text-[12px] font-semibold" style={{ color: 'var(--text)' }}>Trees ({result.trees.length})</span>
              <div className="flex items-center gap-3">
                <LinkBtn onClick={exportCsv} title="stem-centerlines.csv, one row per tree">Save as CSV</LinkBtn>
                {!busy && <LinkBtn onClick={clearOverlay} title="Drop the result and its lines in the view">Clear</LinkBtn>}
              </div>
            </div>
            <div className="max-h-[320px] overflow-y-auto scroll-thin">
              {result.trees.map(t => (
                <CenterlineRow key={t.treeId} t={t} />
              ))}
            </div>
          </div>
          <NextStep>
            The lines are a layer in{' '}
            <LinkBtn onClick={() => open('layers')}>Layers</LinkBtn>, where they can be hidden or saved with the dataset.
          </NextStep>
        </>
      )}
      {result && result.trees.length === 0 && !busy && <LinkBtn onClick={clearOverlay}>Clear</LinkBtn>}
    </div>
  );
}

function CenterlineRow({ t }: { t: TreeCenterline }) {
  const leanColor = t.leanDeg >= 10 ? '#e0817b' : t.leanDeg >= 5 ? '#e6c068' : 'var(--text-dim)';
  return (
    <div className="flex items-baseline gap-2 px-2.5 py-1.5 text-[11.5px]" style={{ borderBottom: '1px solid var(--line)' }}>
      <span style={{ color: 'var(--text)', minWidth: 64 }}>Tree <span className="mono">{t.treeId}</span></span>
      <span className="mono text-[12.5px] font-semibold" style={{ color: 'var(--accent)', minWidth: 56 }}>{t.length.toFixed(1)} m</span>
      <span style={{ color: 'var(--text-mute)' }}>lean <span className="mono" style={{ color: leanColor }}>{t.leanDeg.toFixed(1)}°</span></span>
      <span className="flex-1" />
      <span style={{ color: 'var(--text-mute)' }}><span className="mono">{t.nodes.length}</span> nodes</span>
    </div>
  );
}
