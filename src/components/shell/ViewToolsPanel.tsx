// Views & video: saved camera views, the X-ray view and animations of the
// open dataset (a fly-through along camera keyframes, a slab moved through
// the cloud, datasets of the same place one after another), one at a
// time, each optionally recorded as a video of the viewer. State and
// timing: viewToolsStore.ts; the viewer side: three/ViewTools.tsx.

import { useEffect, useRef, useState } from 'react';
import { parseNum } from '../NumberField';
import { useOctreeShell } from './OctreeShellContext';
import { Btn, Check, Err, Lead, LinkBtn, MethodList, Note, Num, Ok, RunButton, Section, Segmented } from './panelUi';
import {
  bindViewDataset, deleteView, lapseIndex, nextViewName, poseAt, renameView, saveView, setViewTools, slabAt, startRecording, useViewTools,
  viewToolsPanelMounted, viewer,
  type AnimationKind, type Recording, type SavedView, type ViewToolsState,
} from './viewToolsStore';

interface Desktop {
  saveExportDialog?: (name: string, filters: { name: string; extensions: string[] }[], title?: string) => Promise<string | null>;
  writeFileBytes?: (path: string, bytes: Uint8Array) => Promise<boolean>;
}

const desktop = () => (window as unknown as { desktop?: Desktop }).desktop;

const ANIMATIONS: Array<{ v: AnimationKind; label: string; when: string; suits: string }> = [
  { v: 'fly', label: 'Fly-through', suits: 'along your views', when: 'The camera flies through views you add, in order, along a smooth curve.' },
  { v: 'slice', label: 'Slice through', suits: 'a moving slab', when: 'A thin slab moved across the whole cloud, the rest hidden.' },
  { v: 'timelapse', label: 'Time lapse', suits: 'epochs', when: 'Datasets of the same place shown one after another.' },
];

export default function ViewToolsPanel() {
  const v = useViewTools();
  const shell = useOctreeShell();
  const { octree, display, setDisplay } = shell;
  useEffect(() => viewToolsPanelMounted(), []);
  useEffect(() => { bindViewDataset(octree?.dir ?? null); }, [octree?.dir]);
  const stopRef = useRef(false);
  const busy = v.playing !== null;

  const setXray = (on: boolean) => {
    if (on && display.edlEnabled) setDisplay({ edlEnabled: false });
    setViewTools({ xray: on, xrayNote: on && display.edlEnabled ? 'Eye-dome lighting is off while X-ray is on (it needs the depth X-ray does not write).' : null });
  };

  /** Runs one animation for `seconds`, calling `frame(u)` with u 0 … 1, and
   *  records it when asked. `done` puts the view back. */
  const animate = async (kind: AnimationKind, seconds: number, frame: (u: number) => void, done: () => void) => {
    const h = viewer();
    if (!h) { setViewTools({ error: 'The viewer is not ready.' }); return; }
    let rec: Recording | null = null;
    try {
      if (v.record) rec = startRecording(h.canvas);
    } catch (e) {
      setViewTools({ error: e instanceof Error ? e.message : String(e) });
      return;
    }
    stopRef.current = false;
    setViewTools({ playing: kind, progress: 0, error: null, note: null });
    const t0 = performance.now();
    const ms = Math.max(0.5, seconds) * 1000;
    await new Promise<void>((resolve) => {
      let lastShown = -1;
      const step = (now: number) => {
        const raw = (now - t0) / ms;
        const u = getLoop(kind) ? raw % 1 : Math.min(1, raw);
        frame(u);
        const shown = Math.round(u * 100);
        if (shown !== lastShown) { lastShown = shown; setViewTools({ progress: u }); }
        if (stopRef.current || (!getLoop(kind) && raw >= 1)) { resolve(); return; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    done();
    setViewTools({ playing: null, progress: 0 });
    if (rec) await saveVideo(rec, `${kind}`);
  };

  const getLoop = (kind: AnimationKind) => kind === 'fly' && v.loop && !v.record;

  const saveVideo = async (rec: Recording, stem: string) => {
    const blob = await rec.stop();
    const d = desktop();
    if (!d?.saveExportDialog || !d.writeFileBytes) { setViewTools({ error: 'Saving a video needs the desktop build.' }); return; }
    const path = await d.saveExportDialog(`${stem}.${rec.ext}`, [{ name: rec.ext === 'mp4' ? 'MP4 video' : 'WebM video', extensions: [rec.ext] }], 'Save the video');
    if (!path) { setViewTools({ note: 'The recording was not saved.' }); return; }
    await d.writeFileBytes(path, new Uint8Array(await blob.arrayBuffer()));
    setViewTools({ note: `Saved ${path} (${(blob.size / 1e6).toFixed(1)} MB).` });
  };

  const stop = () => { stopRef.current = true; };

  if (!octree) {
    return (
      <div className="flex flex-col gap-3">
        <Lead>Keeps camera views of a dataset and makes animations of it.</Lead>
        <Err>Open a dataset first.</Err>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Lead>Keeps camera views of this dataset, and makes animations of it — a fly-through, a slice or a time lapse — recorded as a video if you like.</Lead>

      <SavedViews v={v} projection={display.projection ?? 'perspective'} onProjection={(p) => setDisplay({ projection: p })} busy={busy} />

      <Section title="X-ray" sub="dense structure shows through">
        <Check checked={v.xray} onChange={setXray} title="Every point adds a little light; stems, walls and the ground's edge stand out through the canopy">X-ray view</Check>
        <div className="flex items-center gap-2" title="How much light one point adds">
          <span className="text-[12px] shrink-0" style={{ color: v.xray ? 'var(--text)' : 'var(--text-mute)' }}>Strength</span>
          <input type="range" min={0.01} max={0.5} step={0.01} value={v.xrayStrength} disabled={!v.xray} aria-label="X-ray strength"
            onChange={(e) => setViewTools({ xrayStrength: Number(e.target.value) })} className="flex-1 min-w-0" />
          <span className="mono text-[11px] shrink-0" style={{ color: 'var(--text-dim)', width: 32 }}>{v.xrayStrength.toFixed(2)}</span>
        </div>
        {v.xray && v.xrayNote && <Note>{v.xrayNote}</Note>}
        <Note>Every point adds a little light, so stems, walls and the ground&rsquo;s edge show through the canopy. A dark background and fewer, larger points (Display → Point size) read like a radiograph.</Note>
      </Section>

      <Section title="Animation" sub="played in the view">
        <MethodList value={v.animation} onChange={(k) => setViewTools({ animation: k })} options={ANIMATIONS} />
        {v.animation === 'fly' && <FlyThrough v={v} busy={busy} animate={animate} stop={stop} />}
        {v.animation === 'slice' && <SliceThrough v={v} busy={busy} animate={animate} stop={stop} />}
        {v.animation === 'timelapse' && <TimeLapse v={v} busy={busy} animate={animate} stop={stop} />}
        {v.note && (v.note.startsWith('Saved ') ? <Ok>{v.note}</Ok> : <Note>{v.note}</Note>)}
        {v.error && <Err>{v.error}</Err>}
      </Section>
    </div>
  );
}

type Animate = (kind: AnimationKind, seconds: number, frame: (u: number) => void, done: () => void) => Promise<void>;

/** Named camera positions of this dataset, with their projection. */
function SavedViews({ v, projection, onProjection, busy }: {
  v: ViewToolsState; projection: 'perspective' | 'ortho'; onProjection: (p: 'perspective' | 'ortho') => void; busy: boolean;
}) {
  const [name, setName] = useState('');
  const go = (view: SavedView) => {
    onProjection(view.projection);
    viewer()?.setPose(view);
  };
  return (
    <Section title="Saved views" sub={v.savedViews.length ? `${v.savedViews.length} kept for this dataset` : 'the camera, kept for this dataset'}>
      {v.savedViews.length > 0 && (
        <div className="flex flex-col gap-1">
          {v.savedViews.map((s) => (
            <div key={s.name} className="flex items-center gap-2 text-[12px]">
              <button className="flex-1 min-w-0 text-left truncate" disabled={busy} onClick={() => go(s)}
                onDoubleClick={() => { const to = window.prompt('Rename the view', s.name); if (to) renameView(s.name, to); }}
                title={`Go to this view (${s.projection === 'ortho' ? 'parallel' : 'perspective'}). Double-click to rename.`}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text)' }}>
                <span style={{ color: 'var(--text-mute)' }}>{s.projection === 'ortho' ? '▭ ' : '◇ '}</span>{s.name}
              </button>
              <LinkBtn onClick={() => saveView(s.name, projection)} title="Replace it with the camera as it is now">update</LinkBtn>
              <LinkBtn onClick={() => deleteView(s.name)} title="Delete this view">✕</LinkBtn>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-1.5 items-center">
        <input className="text-[12px] py-1 px-2 rounded-md outline-none flex-1 min-w-0" spellCheck={false}
          style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)' }}
          aria-label="Name of the view"
          placeholder={nextViewName(v.savedViews)} value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { saveView(name, projection); setName(''); } }} />
        <Btn onClick={() => { saveView(name, projection); setName(''); }} disabled={busy}
          title="Keep the camera as it is now, with its projection (◇ perspective, ▭ parallel)">Save view</Btn>
      </div>
      <Note>Click a view to go back to it, double-click to rename it. Kept on this computer.</Note>
    </Section>
  );
}

/** "Record as a video", and the button that plays the animation — its
 *  progress filling it, Stop beside it while it runs. */
function PlayRow({ v, kind, label, disabled, onPlay, stop, busy }: {
  v: ViewToolsState; kind: AnimationKind; label: string; disabled: boolean; onPlay: () => void; stop: () => void; busy: boolean;
}) {
  const running = v.playing === kind;
  return (
    <div className="flex flex-col gap-2">
      <Check checked={v.record} onChange={(x) => setViewTools({ record: x })} disabled={busy}
        title="Record the viewer while the animation plays, then save it (MP4 where the web view can encode it, else WebM)">
        Record as a video
      </Check>
      <div className="flex gap-1.5">
        <div className="flex-1 min-w-0">
          <RunButton busy={running} disabled={disabled || (busy && !running)} onClick={onPlay} label={label}
            busyLabel={v.record ? '● Recording…' : 'Playing…'} pct={v.progress} />
        </div>
        {busy && <button className="btn !h-9 !px-3 text-[12px]" onClick={stop} title="Stop the animation; a recording is still saved">Stop</button>}
      </div>
    </div>
  );
}

function FlyThrough({ v, busy, animate, stop }: { v: ViewToolsState; busy: boolean; animate: Animate; stop: () => void }) {
  const add = () => {
    const h = viewer();
    if (h) setViewTools((s) => ({ keyframes: [...s.keyframes, h.getPose()] }));
  };
  const play = () => {
    const keys = v.keyframes;
    const start = viewer()?.getPose();
    void animate('fly', Number(v.flySeconds) || 10, (u) => {
      const p = poseAt(keys, u);
      if (p) viewer()?.setPose(p);
    }, () => { if (start && v.loop) viewer()?.setPose(start); });
  };
  return (
    <div className="flex flex-col gap-2">
      <Note>Move the view to where the film starts and press Add view; move again and add another, as many as you like. The camera flies through them in order.</Note>
      <div className="flex gap-1.5 flex-wrap items-center">
        <Btn onClick={add} disabled={busy} title="Add the camera as it is now as the next view">Add view</Btn>
        <Btn onClick={() => setViewTools((s) => ({ keyframes: s.keyframes.slice(0, -1) }))} disabled={busy || v.keyframes.length === 0}>Remove last</Btn>
        <Btn onClick={() => setViewTools({ keyframes: [] })} disabled={busy || v.keyframes.length === 0}>Clear</Btn>
      </div>
      {v.keyframes.length > 0 ? (
        <div className="flex gap-1 flex-wrap items-center">
          <span className="text-[11px] mr-0.5" style={{ color: 'var(--text-mute)' }}>Go to:</span>
          {v.keyframes.map((k, i) => (
            <button key={i} className="mono text-[11px] rounded px-1.5 py-0.5" disabled={busy}
              style={{ border: '1px solid var(--line)', background: 'var(--wash-1)', color: 'var(--text-dim)' }}
              title={`Go to view ${i + 1}`} onClick={() => viewer()?.setPose(k)}>{i + 1}</button>
          ))}
        </div>
      ) : <Note>No views added yet: a fly-through needs two or more.</Note>}
      <Num label="Length" unit="s" value={parseNum(v.flySeconds, 12)} min={1} step={1} onChange={(n) => setViewTools({ flySeconds: String(n) })}
        hint="The whole flight, first view to last." />
      <Check checked={v.loop} onChange={(x) => setViewTools({ loop: x })} disabled={busy} title="Play round and round until stopped (not while recording)">Loop until stopped</Check>
      <PlayRow v={v} kind="fly" label="Play the fly-through" disabled={v.keyframes.length < 2} onPlay={play} stop={stop} busy={busy} />
    </div>
  );
}

function SliceThrough({ v, busy, animate, stop }: { v: ViewToolsState; busy: boolean; animate: Animate; stop: () => void }) {
  const { octree, filters, setFilters } = useOctreeShell();
  const s = v.slice;
  const set = (patch: Partial<ViewToolsState['slice']>) => setViewTools({ slice: { ...s, ...patch } });
  const play = () => {
    const bb = octree?.meta.boundingBox;
    if (!bb) return;
    const saved = filters.planeSlab;
    const min = bb.min as [number, number, number], max = bb.max as [number, number, number];
    void animate('slice', Number(s.seconds) || 10, (u) => {
      setFilters({ planeSlab: slabAt(s.axis, Number(s.bearingDeg) || 0, Number(s.thickness) || 0.5, min, max, u) });
    }, () => setFilters({ planeSlab: saved }));
  };
  return (
    <div className="flex flex-col gap-2">
      <Note>A thin slab moved across the whole cloud; the rest is hidden while it plays, and what was there comes back when it ends.</Note>
      <div className="flex flex-col gap-1">
        <span className="text-[12px]" style={{ color: 'var(--text)' }}>Direction</span>
        <Segmented value={s.axis} onChange={(x) => { if (!busy) set({ axis: x }); }} label="Direction" options={[
          { v: 'height', label: 'Upward', title: 'Horizontal slices, from the bottom up' },
          { v: 'east', label: 'Eastward', title: 'Vertical slices moving east' },
          { v: 'north', label: 'Northward', title: 'Vertical slices moving north' },
          { v: 'bearing', label: 'Bearing', title: 'Vertical slices moving toward a compass bearing' },
        ]} />
      </div>
      {s.axis === 'bearing' && (
        <Num label="Bearing" unit="°" value={parseNum(s.bearingDeg, 0)} min={0} max={360} step={5} onChange={(n) => set({ bearingDeg: String(n) })}
          hint="The way the slab moves, clockwise from north." />
      )}
      <Num label="Thickness" unit="m" value={parseNum(s.thickness, 0.5)} min={0.01} step={0.1} onChange={(n) => set({ thickness: String(n) })} />
      <Num label="Length" unit="s" value={parseNum(s.seconds, 15)} min={1} step={1} onChange={(n) => set({ seconds: String(n) })} />
      <PlayRow v={v} kind="slice" label="Play the slice" disabled={false} onPlay={play} stop={stop} busy={busy} />
    </div>
  );
}

function TimeLapse({ v, busy, animate, stop }: { v: ViewToolsState; busy: boolean; animate: Animate; stop: () => void }) {
  const { octree, octreeList, secondaryClouds, addSecondary, removeSecondary, toggleSecondary, cloudVisible, setCloudVisible } = useOctreeShell();
  const t = v.timelapse;
  const chosen = t.dirs.filter((d) => octreeList.some((o) => o.dir === d));
  // the overlays as of the last render: the animation reads them each frame
  const latestSecondaries = useRef(secondaryClouds);
  latestSecondaries.current = secondaryClouds;
  const play = async () => {
    if (!octree || chosen.length < 2) return;
    // every chosen dataset as an overlay (the open one is itself)
    const before = new Set(secondaryClouds.map((c) => c.id));
    for (const d of chosen) {
      if (d !== octree.dir && !secondaryClouds.some((c) => c.octree.dir === d)) {
        await addSecondary(d, octreeList.find((o) => o.dir === d)?.name ?? d);
      }
    }
    const primaryWas = cloudVisible;
    let shown = -1;
    void animate('timelapse', (Number(t.secondsEach) || 3) * chosen.length, (u) => {
      const k = lapseIndex(chosen.length, u);
      if (k === shown) return;
      shown = k;
      const dir = chosen[k];
      setCloudVisible(dir === octree.dir);
      const overlays = latestSecondaries.current;
      for (const c of overlays) {
        const want = c.octree.dir === dir;
        if (c.visible !== want) toggleSecondary(c.id);
      }
      setViewTools({ note: `${k + 1} / ${chosen.length}: ${octreeList.find((o) => o.dir === dir)?.name ?? dir}` });
    }, () => {
      setCloudVisible(primaryWas);
      for (const c of latestSecondaries.current) if (!before.has(c.id)) removeSecondary(c.id);
    });
  };
  return (
    <div className="flex flex-col gap-2">
      {octreeList.length < 2 ? <Note>The project has one dataset; a time lapse needs two or more of the same place.</Note> : (
        <>
          <Note>Tick the datasets in the order to show them. They must share the coordinate system — register them first if needed.</Note>
          <div className="flex flex-col gap-1">
            {octreeList.map((o) => {
              const at = t.dirs.indexOf(o.dir);
              return (
                <Check key={o.dir} checked={at >= 0} disabled={busy}
                  onChange={(x) => setViewTools({ timelapse: { ...t, dirs: x ? [...t.dirs, o.dir] : t.dirs.filter((d) => d !== o.dir) } })}>
                  {at >= 0 && <span className="mono" style={{ color: 'var(--accent)' }}>{at + 1}. </span>}
                  {o.name}{o.dir === octree?.dir ? <span style={{ color: 'var(--text-mute)' }}> (open)</span> : null}
                </Check>
              );
            })}
          </div>
        </>
      )}
      <Num label="Each shown for" unit="s" value={parseNum(t.secondsEach, 3)} min={0.5} step={0.5}
        onChange={(n) => setViewTools({ timelapse: { ...t, secondsEach: String(n) } })} />
      <PlayRow v={v} kind="timelapse" label="Play the time lapse" disabled={chosen.length < 2} onPlay={() => void play()} stop={stop} busy={busy} />
    </div>
  );
}

/** The activity bar's icon: a film frame with a play mark. */
export function ViewToolsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 9h2M3 15h2M19 9h2M19 15h2" />
      <path d="M10 9.5v5l4.5-2.5z" />
    </svg>
  );
}
