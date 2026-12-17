// The forest pass in the Segment panel: the stems found and every
// tree grown from them, wood and leaf, in one run (src-tauri commands/forest).
// Recommended over the three crown detectors for TLS / MLS plots: it starts
// from the stems, so interlocking crowns are cut where their wood meets,
// not where a canopy model happens to dip.

import { useCallback, useEffect, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import { useKeyLayer, KEY_LAYER } from '../../state/keyLayers';
import { nameWithKey } from '../../state/keybindings';
import { onOctreeProgress } from '../../persistence/octreeStore';
import { confirmDialog } from '../../ui/dialogs';
import { Check, Disclosure, Err, Lead, Note, Num, Ok, RunButton, Warn, changedSummary } from './panelUi';
import { DEFAULT_FOREST_PARAMS, forestSummary, forestTimings, type ForestParams, type ForestResult } from './forest';
import {
  clickSeed, deleteSeed, editSeeds, loadForest, mergeTrees, reviewOrder, saveSeeds, setForestState, splitSeed, useForestStore, type SeedMode,
} from './forestStore';
import StemReview, { startStemReview } from './StemReview';
import BranchReview, { startBranchReview } from './BranchReview';
import { sourceTilesOf, type SourceTile } from '../../io/sourceTiles';

export default function ForestSection({ canRun }: { canRun: boolean }) {
  const { api, octree, setDisplay, setFilters } = useOctreeShell();
  const [params, setParams] = useState<ForestParams>(DEFAULT_FOREST_PARAMS);
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [result, setResult] = useState<ForestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<ForestParams>) => setParams((p) => ({ ...p, ...patch }));
  const hasReflectance = (octree?.meta.extras ?? []).some((e) => e.name.toLowerCase() === 'reflectance');
  // Large areas and tiles — blocks, their margin, and the tiles to grow again
  const [blockSize, setBlockSize] = useState('');
  const [margin, setMargin] = useState(10);
  const [tiles, setTiles] = useState<SourceTile[]>([]);
  const [chosen, setChosen] = useState<Set<number>>(new Set());
  useEffect(() => {
    let alive = true;
    setChosen(new Set());
    if (octree?.dir) void sourceTilesOf(octree.dir).then((t) => { if (alive) setTiles(t?.tiles ?? []); });
    return () => { alive = false; };
  }, [octree?.dir]);
  const region = tiles.filter((t) => chosen.has(t.tile)).map((t): [number, number, number, number] => t.core ?? [t.min[0], t.min[1], t.max[0], t.max[1]]);

  useEffect(() => {
    if (!busy) return;
    let unsub: (() => void) | null = null;
    let cancelled = false;
    onOctreeProgress((stage, p) => { if (stage === 'forest') setPct(p); }).then((u) => { if (cancelled) u(); else unsub = u; });
    return () => { cancelled = true; unsub?.(); };
  }, [busy]);
  useEffect(() => { setResult(null); setError(null); if (octree?.dir) void loadForest(octree.dir); }, [octree?.dir]);
  // The stems are drawn while this section is open, and leave with it.
  useEffect(() => {
    setForestState({ panelOpen: true });
    return () => setForestState({ panelOpen: false });
  }, []);

  const run = useCallback(async (overrides?: Partial<ForestParams>) => {
    if (!api) return;
    const p: ForestParams = {
      ...params,
      blockSize: Number(blockSize) > 0 ? Number(blockSize) : undefined,
      margin,
      region: region.length > 0 ? region : undefined,
      ...overrides,
    };
    const where = p.region ? `for the ${region.length} chosen tile${region.length === 1 ? '' : 's'} (the trees whose stems stand there; the rest of the cloud stays as it is)` : 'for the whole cloud';
    const msg = `The forest pass writes fresh tree ids${p.writeSemantic ? ' and stem / branch / leaf labels' : ''} ${where}, replacing what is there. This is saved immediately and can't be undone with ${nameWithKey('edit.undo')}.\n\nContinue?`;
    if (!await confirmDialog(msg)) return;
    setBusy(true); setPct(0); setError(null); setResult(null);
    try {
      if (p.useSavedSeeds) await saveSeeds();
      const res = await api.segmentForest(p);
      setResult(res);
      if (octree?.dir) await loadForest(octree.dir);
      setDisplay({ colorMode: 'tree_id' });
      setFilters({ isolateTreeId: null });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [api, params, setDisplay, setFilters, octree?.dir, blockSize, margin, region.length, chosen, tiles]);

  const [more, setMore] = useState(false);
  const [tilesOpen, setTilesOpen] = useState(false);
  const moreSummary = [
    changedSummary(params, DEFAULT_FOREST_PARAMS, { cut: 'ground cut', edgeBuffer: 'edge', understory: 'understory' }, { cut: 'm', edgeBuffer: 'm', understory: 'm' }),
    !(params.useReflectance && hasReflectance) && hasReflectance ? 'no reflectance' : '',
    Number(blockSize) > 0 ? `blocks ${blockSize} m` : '',
    margin !== 10 ? `margin ${margin} m` : '',
  ].filter((x) => x && x !== 'as recommended').join(' · ') || 'as recommended';

  return (
    <div className="flex flex-col gap-2.5">
      <Lead>
        Finds the stems in thin slices above the ground and in the way the branches lead down to them, then grows each
        tree from its stem; the foliage goes with the branch it hangs from. Needs the ground classified (Terrain).
      </Lead>
      <Num label="Voxel" unit="m" value={params.voxel} min={0.02} max={0.2} step={0.01} onChange={(v) => set({ voxel: v })}
        hint="4 cm keeps thin branches; 5–6 cm is faster on large or sparse clouds." />
      <Check checked={params.writeSemantic} onChange={(v) => set({ writeSemantic: v })}
        title="QSM then models the wood only">Also label stem, branch and leaf</Check>
      {tiles.length > 0 && (
        <Disclosure title="Only some tiles" open={tilesOpen} setOpen={setTilesOpen}
          summary={chosen.size > 0 ? `${chosen.size} of ${tiles.length} chosen` : `none chosen: the whole cloud`}>
          <Note>The trees standing in the chosen tiles are grown again, with the points around them as margin; a tree found where it was keeps its id. The rest of the cloud is not touched.</Note>
          <div className="flex flex-wrap gap-1" style={{ maxHeight: 110, overflowY: 'auto' }}>
            {tiles.map((t) => {
              const on = chosen.has(t.tile);
              return (
                <button key={t.tile} className="btn !h-7 text-[11px]" style={{ opacity: on ? 1 : 0.6, borderColor: on ? 'var(--accent)' : undefined }}
                  onClick={() => setChosen((s) => { const c = new Set(s); if (c.has(t.tile)) c.delete(t.tile); else c.add(t.tile); return c; })}
                  title={t.path}>{t.tile}. {t.name.replace(/\.(las|laz)$/i, '')}</button>
              );
            })}
          </div>
        </Disclosure>
      )}
      <Disclosure title="More options" open={more} setOpen={setMore} summary={moreSummary}>
        <Num label="Ground cut" unit="m" value={params.cut} min={0} max={1.5} step={0.05} onChange={(v) => set({ cut: v })}
          hint="Points lower than this stay out: grass and litter would join every stem to every other. Stem feet below it still get their tree." />
        <Num label="Edge buffer" unit="m" value={params.edgeBuffer} min={0} step={0.5} onChange={(v) => set({ edgeBuffer: v })}
          hint="Trees this close to the edge of the data are marked 'edge' (seen from one side) — marked, not removed." />
        <Num label="Understory below" unit="m" value={params.understory} min={0} step={0.5} onChange={(v) => set({ understory: v })}
          hint="Lower trees are marked 'understory'." />
        <Check checked={params.useReflectance && hasReflectance} disabled={!hasReflectance} onChange={(v) => set({ useReflectance: v })}
          title={hasReflectance ? 'Bark returns more than leaves at the scanner’s wavelength' : 'This cloud has no Reflectance column'}>
          Use the scanner's reflectance{hasReflectance ? '' : ' (not in this cloud)'}
        </Check>
        <Num label="Block size" unit="m" value={Number(blockSize) || 0} min={0} step={10} onChange={(v) => setBlockSize(v > 0 ? String(v) : '')}
          hint="0: one run, or blocks of a size the memory allows. A block grows the trees standing in it, seeing the margin around it, so a branch over the border keeps its stem's tree." />
        <Num label="Block margin" unit="m" value={margin} min={0} step={1} onChange={(v) => setMargin(v)}
          hint="How far around a block (or the chosen tiles) the run sees: at least the widest crown." />
      </Disclosure>
      <Warn>Replaces the tree ids{params.writeSemantic ? ' and the stem, branch and leaf labels' : ''} {chosen.size > 0 ? 'in the chosen tiles' : 'in the whole cloud'}. Saved at once; {nameWithKey('edit.undo')} does not bring it back.</Warn>
      <RunButton busy={busy} disabled={!canRun} onClick={() => void run({ useSavedSeeds: false })} cancelStages={['forest']}
        label={chosen.size > 0 ? `Find stems and trees in ${chosen.size} tile${chosen.size === 1 ? '' : 's'}` : 'Find stems and trees'} busyLabel="Growing trees…" pct={pct} />
      {result && !busy && (
        <>
          <Ok>{forestSummary(result)}</Ok>
          <div title={`The run's steps: ${forestTimings(result)}`}>
            <Note>
              {result.edgeTrees > 0 && <>{result.edgeTrees} at the edge · </>}
              {result.understoryTrees > 0 && <>{result.understoryTrees} understory · </>}
              {result.blocks ? <>{result.blocks} block{result.blocks === 1 ? '' : 's'} · </> : null}
              {result.workingPoints.toLocaleString()} working points
            </Note>
          </div>
        </>
      )}
      {error && <Err>{error}</Err>}
      <SeedEditor busy={busy} onRegrow={() => void run({ useSavedSeeds: true })} />
    </div>
  );
}

const MODES: [SeedMode, string, string][] = [
  ['select', 'Pick', 'Click a stem to see it and the others of its tree'],
  ['add', 'Add', 'Click a missed stem (anywhere up it) to add one there'],
  ['merge', 'Merge', 'Click the stem to keep, then the stems that belong to the same tree'],
  ['delete', 'Delete', 'Click a false stem (a stump, a shrub) to remove it'],
];

/** The stems the forest pass found, corrected by hand: the fast way to fix
 *  a segmentation, then re-grow the trees from the corrected stems. */
function SeedEditor({ busy, onRegrow }: { busy: boolean; onRegrow: () => void }) {
  const { api, setWorldPicker, setFilters } = useOctreeShell();
  const f = useForestStore();
  const [editing, setEditing] = useState(false);
  const [doubtfulFirst, setDoubtfulFirst] = useState(true);
  const reviewing = f.review !== null || f.tieReview !== null;
  // the review takes the viewport's clicks itself
  useEffect(() => { if (reviewing) setEditing(false); }, [reviewing]);
  // while editing, every click in the viewport goes to the stems
  useEffect(() => {
    if (!editing) { setWorldPicker(null); return; }
    setWorldPicker(() => (hit: [number, number, number]) => clickSeed(hit[0], hit[1], hit[2]));
    return () => setWorldPicker(null);
  }, [editing, setWorldPicker]);
  // Esc ends the click mode, and only that (a gesture layer,
  // state/keyLayers.ts): the selection stays.
  useKeyLayer(editing, (chord) => {
    if (chord !== 'Escape') return false;
    setEditing(false);
    return true;
  }, KEY_LAYER.gesture);
  if (!f.seeds) {
    return (
      <Note>
        After a run, the stems it found are kept beside the dataset: they can be corrected here, and the trees grown
        again from them in seconds.
      </Note>
    );
  }
  const seeds = f.seeds;
  const fitted = seeds.filter((s) => s.circles > 0).length;
  const looked = Object.keys(f.marks).length;
  const yours = seeds.filter((s) => s.source === 'user').length;
  const trees = new Set(seeds.map((s) => s.tree)).size;
  const sel = seeds.find((s) => s.id === f.selected) ?? null;
  const look = (x: number, y: number, z: number, isolate?: number) => {
    api?.frameBox([x - 4, y - 4, z - 1], [x + 4, y + 4, z + 22]);
    if (isolate !== undefined) setFilters({ isolateTreeId: isolate });
  };
  return (
    <div className="flex flex-col gap-2 rounded-md p-2.5" style={{ border: '1px solid var(--line)', background: 'var(--wash-1)' }}>
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] font-semibold" style={{ color: 'var(--text)' }}>Correct the stems</span>
        <label className="flex items-center gap-1.5 text-[11.5px]" style={{ color: 'var(--text-dim)' }} title="The stems in the view: a pin to breast height, the ring the stem's diameter">
          <input type="checkbox" checked={f.visible} onChange={(e) => setForestState({ visible: e.target.checked })} /> show
        </label>
      </div>
      <div className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
        {seeds.length.toLocaleString()} stems → {trees.toLocaleString()} trees{looked > 0 ? ` · ${looked.toLocaleString()} looked at` : ''}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]" style={{ color: 'var(--text-dim)' }}>
        <StemKey color="#4ade80" text={`${fitted.toLocaleString()} fitted`} hint="A circle fitted in the slices above the ground: the ring is its diameter." />
        <StemKey color="#f59e0b" text={`${(seeds.length - fitted - yours).toLocaleString()} from the flow`} hint="Found from the flow of the branches only: position and diameter less certain." />
        {yours > 0 && <StemKey color="#38bdf8" text={`${yours} yours`} hint="Added or measured by hand." />}
      </div>
      {f.review !== null ? <StemReview /> : f.tieReview !== null ? <BranchReview /> : (
        <div className="flex flex-col gap-1">
          <button type="button" className="btn !h-8 justify-center text-[12px]" disabled={busy}
            onClick={() => startStemReview(reviewOrder(seeds, f.suggestions, doubtfulFirst))}
            title="Go through the stems one at a time, from above in a thin slab at breast height: move, measure, add or delete them there">
            Review stems one by one
          </button>
          {f.ties.length > 0 && (
            <button type="button" className="btn !h-8 justify-center text-[12px]" disabled={busy} onClick={startBranchReview}
              title={`Go through the branches the trees nearly gave to another tree, the largest first: move one to the other tree (${nameWithKey('edit.undo')} undoes it) or pass it as right`}>
              Review near-tie branches ({f.ties.length.toLocaleString()}{Object.keys(f.tieMarks).length > 0 ? `, ${Object.keys(f.tieMarks).length.toLocaleString()} looked at` : ''})
            </button>
          )}
          <label className="flex items-center gap-1.5 text-[11.5px]" style={{ color: 'var(--text-dim)' }}
            title="Stems found from the flow only, added by hand, without a diameter, of an odd size, sharing a tree or maybe one tree with another come first">
            <input type="checkbox" checked={doubtfulFirst} onChange={(e) => setDoubtfulFirst(e.target.checked)} /> doubtful stems first
          </label>
        </div>
      )}
      {!reviewing && <div className="flex gap-1">
        {MODES.map(([m, label, hint]) => {
          const on = editing && f.mode === m;
          return (
            <button key={m} type="button" title={hint}
              onClick={() => { if (on) { setEditing(false); } else { setForestState({ mode: m }); setEditing(true); } }}
              className="flex-1 rounded-md py-1.5 text-[11.5px]"
              style={{
                border: `1px solid ${on ? 'color-mix(in oklch, var(--accent) 55%, transparent)' : 'var(--line)'}`,
                background: on ? 'color-mix(in oklch, var(--accent) 12%, transparent)' : 'transparent',
                color: on ? 'var(--accent)' : 'var(--text-dim)',
              }}>{label}</button>
          );
        })}
      </div>}
      {editing && (
        <div className="text-[11.5px]" style={{ color: 'var(--accent)', lineHeight: 1.45 }}>
          {MODES.find(([m]) => m === f.mode)?.[2]}. Esc or the button again to move the view.
        </div>
      )}
      {sel && !reviewing && (
        <div className="flex flex-col gap-1.5 text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
          <span className="mono">
            stem #{sel.id} · tree {sel.tree} · {sel.source}{sel.r > 0 ? ` · ⌀ ${(sel.r * 200).toFixed(1)} cm` : ''}{sel.circles > 0 ? ` · ${sel.circles} circles` : ''}
          </span>
          <div className="flex gap-1">
            <button type="button" className="btn !h-7 !px-2 text-[11.5px]" onClick={() => look(sel.x, sel.y, sel.z, sel.tree)}>Look</button>
            <button type="button" className="btn !h-7 !px-2 text-[11.5px]" onClick={() => editSeeds((s) => splitSeed(s, sel.id))}
              disabled={seeds.filter((s) => s.tree === sel.tree).length < 2} title="Make this stem a tree of its own">Own tree</button>
            <button type="button" className="btn !h-7 !px-2 text-[11.5px]" onClick={() => { editSeeds((s) => deleteSeed(s, sel.id)); setForestState({ selected: null }); }}>Delete</button>
          </div>
        </div>
      )}
      {f.suggestions.length > 0 && (
        <details className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
          <summary className="cursor-pointer">{f.suggestions.length} pairs may be one tree</summary>
          <div className="flex flex-col gap-0.5 mt-1 max-h-40 overflow-y-auto scroll-thin">
            {f.suggestions.slice(0, 60).map((g) => (
              <div key={`${g.a}-${g.b}`} className="flex items-center gap-1">
                <span className="flex-1">trees {g.a} + {g.b} · {g.votes} {g.votes === 1 ? 'height' : 'heights'}</span>
                <button type="button" className="btn !h-6 !px-1.5 text-[11px]" onClick={() => look(g.x, g.y, g.z - 3)}>Look</button>
                <button type="button" className="btn !h-6 !px-1.5 text-[11px]" onClick={() => {
                  editSeeds((s) => mergeTrees(s, g.a, g.b));
                  setForestState({ suggestions: f.suggestions.filter((x) => x !== g) });
                }} title="Grow the two from one stem set at the next re-grow">Merge</button>
              </div>
            ))}
          </div>
        </details>
      )}
      <div className="flex gap-1">
        <button type="button" className="btn !h-8 flex-1 justify-center text-[12px]" disabled={!f.dirty || busy}
          onClick={() => void saveSeeds()}>Save stems</button>
        <button type="button" className="btn btn-primary !h-8 flex-1 justify-center text-[12px]" disabled={busy}
          onClick={onRegrow} title="Save the stems and grow every tree from them again (the graph is kept: seconds)">Re-grow trees</button>
      </div>
    </div>
  );
}

/** One colour of the stems in the view, what it means and how many. */
function StemKey({ color, text, hint }: { color: string; text: string; hint: string }) {
  return (
    <span className="flex items-center gap-1" title={hint}>
      <span style={{ width: 8, height: 8, borderRadius: 999, border: `1.5px solid ${color}`, display: 'inline-block' }} />
      {text}
    </span>
  );
}
