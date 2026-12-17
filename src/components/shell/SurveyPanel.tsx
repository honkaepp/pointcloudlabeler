// The Survey panel: measuring and analysis tools for an open dataset.
//
//   Measure   a polyline or an area clicked in the viewer: 3D and plan
//             length, plan area, heights; saved as GeoJSON / DXF / CSV
//   Contours  contour lines of the ground model (GeoJSON, DXF), shown in
//             the viewer
//   Volume    a surface above and below a reference inside the area (cut
//             and fill, a pile on uneven ground)
//   Change    voxels that appeared or are gone against another acquisition,
//             with a voxel_change column on the points
//   Ortho     a top or side ortho image (PNG, world file, GeoTIFF)
//   Profile   a section along the line, drawn here and written as CSV, SVG
//             and DXF
//   Mesh      a 2.5D height field or a closed 3D surface (PLY, OBJ, STL, DXF),
//             shown in the view with any OBJ / STL / PLY file opened here
//   DXF       the points as DXF (the 'export' tab)
//
// The tool is picked first; then the line (1) and the tool (2), each
// with its main settings in sight and the rest under More options, the
// button that runs it and what came of it under the button.
//
// The state and the arithmetic live in surveyStore.ts; the backend is
// src-tauri/src/commands/octree/survey.rs.

import { Fragment, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import {
  Btn, Check, Choice, Disclosure, Err, Labeled, Lead, LinkBtn, MethodList, Note, Ok, PathLine, Row, RunButton, Section, Segmented, Warn,
  changedSummary,
} from './panelUi';
import {
  addMesh, addPoint, addTrajectory, bindDataset, changeParams, clearPoints, contourParams, dxfParams, fmtArea, fmtLength, fmtVolume, geometryParams, getSurveyState,
  initialSurveyState, measure, meshParams, orthoParams, outputHint, profileParams, removeMesh, runSurveyJob, setSurveyState, stopSurveyJob, surveyDesktop,
  surveyPanelMounted, undoPoint, updateMesh, useSurveyStore, volumeParams, SURVEY_STAGES,
  type ContourResult, type DxfPointsResult, type GeometryResult, type MeshResult, type OrthoResult, type ProfileResult,
  type SurveyOutputTool, type SurveyState, type SurveyTab, type Vec3, type VolumeResult, type VoxelChangeResult, removeTrajectory, updateTrajectory,
} from './surveyStore';

const TABS: Array<[SurveyTab, string, string]> = [
  ['measure', 'Measure', 'A line or an area clicked in the view: lengths, area, heights'],
  ['contours', 'Contours', 'Contour lines of the ground model'],
  ['volume', 'Volume', 'Cut and fill inside an area'],
  ['change', 'Change', 'Voxels new and gone against another scan of the same place'],
  ['ortho', 'Ortho', 'A top or side image of the cloud'],
  ['profile', 'Profile', 'A section along the line'],
  ['mesh', 'Mesh', 'A triangle mesh (2.5D or 3D), or a mesh file shown in the view'],
  ['export', 'DXF', 'The points as DXF, for CAD'],
];
const TAB_NAME = Object.fromEntries(TABS.map(([id, label]) => [id, label])) as Record<SurveyTab, string>;

/** What the clicked line is to each tool: needed, a limit it may take,
 *  or nothing (Change compares whole datasets). */
const LINE_USE: Record<SurveyTab, 'needed' | 'optional' | 'none'> = {
  measure: 'needed', volume: 'needed', profile: 'needed',
  contours: 'optional', ortho: 'optional', mesh: 'optional', export: 'optional',
  change: 'none',
};

const DEFAULTS = initialSurveyState();
/** The "More options" line from hand-made parts: what is set there. */
const summary = (parts: Array<string | false | null | undefined>) =>
  parts.filter((x): x is string => !!x && x !== 'as recommended').join(' · ') || 'as recommended';

export default function SurveyPanel() {
  const s = useSurveyStore();
  const { octree, octreeList, setWorldPicker, reloadActiveOctree } = useOctreeShell();
  const dir = octree?.dir ?? null;
  useEffect(() => surveyPanelMounted(), []);
  useEffect(() => { bindDataset(dir); }, [dir]);

  // Picking: every click in the view adds a vertex until paused. The viewer
  // pauses the orbit while a picker is set. The picker is state: handed in
  // as an updater, or React would call it with the previous one.
  const pick = useCallback((hit: [number, number, number]) => addPoint(hit as Vec3), []);
  useEffect(() => {
    setWorldPicker(s.picking ? () => pick : null);
    return () => setWorldPicker(null);
  }, [s.picking, pick, setWorldPicker]);

  const desktop = surveyDesktop();
  const extras = (octree?.meta.extras ?? []).map((e) => e.name);
  const others = (octreeList ?? []).filter((o) => o.dir !== dir);

  return (
    <div className="flex flex-col gap-3" style={{ minWidth: 0 }}>
      <Lead>
        Measures the cloud and maps it. Pick the tool, then click a line or an area in the view; the tools read the
        whole dataset and write their files into its folder.
      </Lead>
      <div className="grid grid-cols-4 gap-1" role="tablist" aria-label="Survey tool">
        {TABS.map(([id, label, title]) => (
          <button key={id} title={title} role="tab" aria-selected={s.tab === id}
            onClick={() => setSurveyState({ tab: id, error: null })}
            className="text-[12px] rounded-md px-2 py-1.5"
            style={{
              border: `1px solid ${s.tab === id ? 'color-mix(in oklch, var(--accent) 55%, var(--line))' : 'var(--line)'}`,
              background: s.tab === id ? 'color-mix(in oklch, var(--accent) 18%, transparent)' : 'var(--wash-1)',
              color: s.tab === id ? 'var(--text)' : 'var(--text-dim)',
              fontWeight: s.tab === id ? 600 : 400,
            }}>
            {label}
          </button>
        ))}
      </div>

      {!desktop?.surveyContours && <Warn>The survey tools need the desktop build: they run in its backend.</Warn>}
      {!dir && <Err>Open a dataset first.</Err>}

      {dir && (
        <>
          {LINE_USE[s.tab] !== 'none' && <LineBox s={s} />}
          {s.tab === 'measure' && <MeasureTab s={s} dir={dir} />}
          {s.tab === 'contours' && <ContoursTab s={s} dir={dir} />}
          {s.tab === 'volume' && <VolumeTab s={s} dir={dir} />}
          {s.tab === 'change' && <ChangeTab s={s} dir={dir} others={others} reload={reloadActiveOctree} />}
          {s.tab === 'ortho' && <OrthoTab s={s} dir={dir} extras={extras} />}
          {s.tab === 'profile' && <ProfileTab s={s} dir={dir} />}
          {s.tab === 'mesh' && <MeshTab s={s} dir={dir} />}
          {s.tab === 'export' && <ExportTab s={s} dir={dir} />}
        </>
      )}

      {s.job && s.job.kind !== s.tab && (
        <Note>
          {TAB_NAME[s.job.kind]} is running, <span className="mono">{Math.round(s.job.pct * 100)} %</span>.{' '}
          <LinkBtn onClick={stopSurveyJob}>Stop it</LinkBtn>
        </Note>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// the line every tool shares

function LineBox({ s }: { s: SurveyState }) {
  const n = s.points.length;
  const use = LINE_USE[s.tab];
  const what = s.tab === 'volume' ? 'the volume' : s.tab === 'ortho' ? 'the image' : s.tab === 'mesh' ? 'the mesh'
    : s.tab === 'export' ? 'the export' : s.tab === 'contours' ? 'the contour lines' : '';
  const sub = n > 0 ? `${n} point${n === 1 ? '' : 's'}`
    : use === 'optional' ? `optional: limits ${what} to it` : 'click points in the view';
  return (
    <Section title={`1 · ${s.closed ? 'Area' : 'Line'}`} sub={sub}>
      <div className="flex gap-1.5 flex-wrap items-center">
        <Btn primary={!s.picking && use === 'needed'} onClick={() => setSurveyState({ picking: !s.picking })}
          title="While picking, each click in the view adds a point on the cloud (the view cannot be turned): pause to move around.">
          {s.picking ? 'Pause picking' : n === 0 ? 'Pick points' : 'Add points'}
        </Btn>
        <Btn onClick={undoPoint} disabled={n === 0} title="Remove the last point">Undo</Btn>
        <Btn onClick={clearPoints} disabled={n === 0} title="Remove every point">Clear</Btn>
        <span className="flex-1" />
        <Check checked={s.closed} onChange={(v) => setSurveyState({ closed: v })}
          title="An area: the last point joins the first. Volume, Ortho, Mesh and DXF use it as their area.">
          Area (closed)
        </Check>
      </div>
      {s.picking && <Note>Each click in the view adds a point on the cloud. The view cannot be turned while picking: pause to move around.</Note>}
      {!s.picking && use === 'optional' && n > 0 && !s.closed && <Note>Tick Area (closed) to limit {what} to the area.</Note>}
      {!s.picking && s.tab === 'volume' && n === 0 && <Note>Click round the area, then tick Area (closed).</Note>}
      {!s.picking && s.tab === 'profile' && n < 2 && <Note>The section follows the line: pick its start and end, and any bends.</Note>}
      {!s.picking && s.tab === 'measure' && n === 0 && <Note>Two points make a distance; three or more, with Area ticked, an area.</Note>}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// the pieces of a tool

/** A number typed as text — the panel keeps it as typed and the store
 *  reads it when the tool runs, saying then what is wrong with it. */
function TextNum({ label, unit, value, onChange, placeholder, title, hint, wide }: {
  label: string; unit: string; value: string; onChange: (t: string) => void;
  placeholder?: string; title?: string; hint?: string; wide?: boolean;
}) {
  return (
    <div title={title}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px]" style={{ color: 'var(--text)' }}>{label}</span>
        <div className="flex items-center gap-1.5">
          <input type="text" inputMode={wide ? 'text' : 'decimal'} value={value} placeholder={placeholder} spellCheck={false} aria-label={label}
            onChange={(e) => onChange(e.target.value)}
            className={`${wide ? 'w-[7.5rem]' : 'w-[4.5rem]'} mono text-[12px] py-1 px-1.5 rounded-md text-right`}
            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', outline: 'none' }} />
          <span className="text-[11px]" style={{ color: 'var(--text-mute)', width: 30 }}>{unit}</span>
        </div>
      </div>
      {hint && <div className="text-[11px] mt-1" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>{hint}</div>}
    </div>
  );
}

/** A height window: two optional numbers. */
function HeightWindow({ lo, hi, onLo, onHi, hint }: { lo: string; hi: string; onLo: (t: string) => void; onHi: (t: string) => void; hint?: string }) {
  const field = (v: string, on: (t: string) => void, label: string) => (
    <input type="text" inputMode="decimal" value={v} placeholder="all" spellCheck={false} aria-label={label}
      onChange={(e) => on(e.target.value)}
      className="w-[4.5rem] mono text-[12px] py-1 px-1.5 rounded-md text-right"
      style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', outline: 'none' }} />
  );
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px]" style={{ color: 'var(--text)' }}>Heights (z)</span>
        <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-mute)' }}>
          from {field(lo, onLo, 'Heights from (z)')} to {field(hi, onHi, 'Heights to (z)')}
          <span style={{ width: 30 }}>m</span>
        </div>
      </div>
      {hint && <div className="text-[11px] mt-1" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>{hint}</div>}
    </div>
  );
}

/** The File name, shared by the tools, and where THIS tool's files go:
 *  each tool adds its own suffix, Mesh writes to mesh/ and the rest to
 *  survey/, and a name already used gets _2, _3… instead of replacing. */
function NameRow({ s, tool }: { s: SurveyState; tool: SurveyOutputTool }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px]" style={{ color: 'var(--text)' }}>File name</span>
        <input className="mono text-[12px] py-1 px-1.5 rounded-md outline-none flex-1 min-w-0" spellCheck={false} aria-label="File name"
          style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', maxWidth: 220 }}
          value={s.name} onChange={(e) => setSurveyState({ name: e.target.value })} />
      </div>
      <Note>
        Writes <span className="mono" style={{ color: 'var(--text-dim)', overflowWrap: 'anywhere' }}>{outputHint(s, tool)}</span> in
        the dataset&rsquo;s folder. A file of that name already there is kept; the new one gets _2, _3…
      </Note>
    </div>
  );
}

/** The tool's button: the progress fills it, Cancel stops the run. */
function Run({ s, tab, label, busyLabel, disabled, onClick, title, secondary }: {
  s: SurveyState; tab: SurveyTab; label: string; busyLabel: string; disabled?: boolean;
  onClick: () => void; title?: string; secondary?: boolean;
}) {
  const mine = s.job?.kind === tab;
  return (
    <RunButton busy={mine} disabled={!!s.job || !!disabled} onClick={onClick} label={label} busyLabel={busyLabel}
      pct={mine ? s.job!.pct : 0} cancelStages={[SURVEY_STAGES[tab]]} title={title} secondary={secondary} />
  );
}

/** What went wrong with the last run, under the button. */
function RunError({ s }: { s: SurveyState }) {
  if (!s.error) return null;
  return (
    <div className="flex gap-2 items-start">
      <div className="flex-1 min-w-0"><Err><span style={{ whiteSpace: 'pre-wrap' }}>{s.error}</span></Err></div>
      <LinkBtn onClick={() => setSurveyState({ error: null })} title="Dismiss">✕</LinkBtn>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MEASURE

function MeasureTab({ s, dir }: { s: SurveyState; dir: string }) {
  const m = useMemo(() => measure(s.points, s.closed), [s.points, s.closed]);
  const n = s.points.length;
  const [showPts, setShowPts] = useState(false);
  const save = async () => {
    const d = surveyDesktop();
    if (!d?.surveySaveGeometry) return;
    const r = await runSurveyJob('measure', async () => await d.surveySaveGeometry!(geometryParams(getSurveyState(), dir)) as GeometryResult);
    if (r) setSurveyState({ geometry: r });
  };
  const slope = m.length2d > 0 ? Math.atan2(m.rise, m.length2d) * 180 / Math.PI : 0;
  return (
    <Section title="2 · Measures" sub={s.closed ? 'of the area' : 'of the line'}>
      {n < 2 ? <Note>The measures show here as you click.</Note> : (
        <Grid rows={[
          [s.closed ? 'Perimeter (3D)' : 'Length (3D)', fmtLength(m.length3d)],
          [s.closed ? 'Perimeter (plan)' : 'Length (plan)', fmtLength(m.length2d)],
          ...(s.closed ? [['Area (plan)', fmtArea(m.area2d)] as [string, string]] : []),
          ['Height range', fmtLength(m.heightRange)],
          ...(!s.closed ? [['Rise, first → last', `${m.rise >= 0 ? '+' : ''}${m.rise.toFixed(3)} m (${slope.toFixed(1)}°)`] as [string, string]] : []),
        ]} />
      )}
      {n > 0 && (
        <Disclosure title="The points" open={showPts} setOpen={setShowPts} summary={`${n} × x, y, z`}>
          <div className="scroll-thin rounded-md" style={{ maxHeight: 140, overflow: 'auto', border: '1px solid var(--line)' }}>
            <table className="w-full mono text-[11px]" style={{ color: 'var(--text-dim)' }}>
              <tbody>
                {s.points.map((p, i) => (
                  <tr key={i}><td className="px-1.5" style={{ color: 'var(--text-mute)' }}>{i + 1}</td>
                    <td className="px-1.5 text-right">{p[0].toFixed(3)}</td><td className="px-1.5 text-right">{p[1].toFixed(3)}</td><td className="px-1.5 text-right">{p[2].toFixed(3)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Disclosure>
      )}
      <NameRow s={s} tool="measure" />
      <Run s={s} tab="measure" secondary disabled={n < 2} onClick={() => void save()} busyLabel="Saving…"
        label={s.closed ? 'Save the area (GeoJSON, DXF, CSV)' : 'Save the line (GeoJSON, DXF, CSV)'}
        title="The GeoJSON carries the measures; the CSV has one row per point" />
      <RunError s={s} />
      {s.geometry && <><Ok>Saved</Ok><Files files={s.geometry.files} /></>}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// CONTOURS

function ContoursTab({ s, dir }: { s: SurveyState; dir: string }) {
  const c = s.contour;
  const set = (patch: Partial<SurveyState['contour']>) => setSurveyState({ contour: { ...c, ...patch } });
  const [more, setMore] = useState(false);
  const run = async () => {
    const d = surveyDesktop();
    if (!d?.surveyContours) return;
    const r = await runSurveyJob('contours', async () => await d.surveyContours!(contourParams(getSurveyState(), dir)) as ContourResult);
    if (r) setSurveyState({ contours: r, showContours: true });
  };
  const r = s.contours;
  const hasArea = s.closed && s.points.length >= 3;
  return (
    <Section title="2 · Contour lines" sub="of the ground model">
      <Note>From a ground model built from the ground points (class 2): classify the ground in Terrain first. The lines are drawn in the view.</Note>
      <TextNum label="Interval" unit="m" value={c.interval} onChange={(t) => set({ interval: t })} hint="The height between two lines." />
      <Check checked={c.useArea} onChange={(x) => set({ useArea: x })} disabled={!hasArea}
        title="Only inside the drawn area — the ground model beyond the plot is extrapolated">Only inside the area{hasArea ? '' : ' (draw one above)'}</Check>
      <Disclosure title="More options" open={more} setOpen={setMore}
        summary={changedSummary(c, DEFAULTS.contour, { indexEvery: 'index every', cellSize: 'cell', smooth: 'smoothing', minLength: 'shortest' }, { cellSize: 'm', minLength: 'm' })}>
        <TextNum label="Index line every" unit="lines" value={c.indexEvery} onChange={(t) => set({ indexEvery: t })} hint="Every n-th line is a bold index line." />
        <TextNum label="Ground model cell" unit="m" value={c.cellSize} onChange={(t) => set({ cellSize: t })} />
        <TextNum label="Smoothing" unit="passes" value={c.smooth} onChange={(t) => set({ smooth: t })} hint="Passes of a 3 × 3 mean over the ground model before the lines are drawn." />
        <TextNum label="Shortest line" unit="m" value={c.minLength} onChange={(t) => set({ minLength: t })} hint="Shorter lines (small bumps and pits) are left out." />
      </Disclosure>
      <Note>
        Writes <span className="mono" style={{ color: 'var(--text-dim)' }}>terrain/contours_{c.interval.trim() || '…'}m.geojson</span> and
        .dxf in the dataset&rsquo;s folder, named by the interval (the File name of the other tools is not used). A file of that
        name already there is kept; the new one gets _2, _3…
      </Note>
      <Run s={s} tab="contours" onClick={() => void run()} label="Draw contour lines" busyLabel="Drawing…" />
      <RunError s={s} />
      {r && (
        <>
          <Ok>{r.lines.length} lines on {r.levels} levels</Ok>
          <Grid rows={[
            ['Ground heights', `${r.minZ.toFixed(2)} … ${r.maxZ.toFixed(2)} m`],
            ['Total length', fmtLength(r.lengthM)],
          ]} />
          <Check checked={s.showContours} onChange={(v) => setSurveyState({ showContours: v })}>Show in the view</Check>
          <Files files={r.files} />
        </>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// VOLUME

const SURFACES: Array<{ v: string; label: string; title: string }> = [
  { v: 'top', label: 'Highest', title: 'The highest point of a cell: a pile, a canopy' },
  { v: 'lowest', label: 'Lowest', title: 'The lowest point of a cell' },
  { v: 'ground', label: 'Ground', title: 'The lowest ground point (class 2) of a cell' },
  { v: 'mean', label: 'Mean', title: 'The mean height of a cell' },
];

function VolumeTab({ s, dir }: { s: SurveyState; dir: string }) {
  const v = s.volume;
  const set = (patch: Partial<SurveyState['volume']>) => setSurveyState({ volume: { ...v, ...patch } });
  const [more, setMore] = useState(false);
  const run = async () => {
    const d = surveyDesktop();
    if (!d?.surveyVolume) return;
    const r = await runSurveyJob('volume', async () => await d.surveyVolume!(volumeParams(getSurveyState(), dir)) as VolumeResult);
    if (r) setSurveyState({ volumeResult: r });
  };
  const r = s.volumeResult;
  const noArea = !v.wholeDataset && !(s.closed && s.points.length >= 3);
  return (
    <Section title="2 · Volume" sub="cut and fill, cell by cell">
      <Note>For each cell inside the area: how far a surface lies above (fill) or below (cut) a reference.</Note>
      <Row label="Surface" title="What height a cell has">
        <Segmented value={v.surface} onChange={(x) => set({ surface: x })} label="Surface" options={SURFACES} />
      </Row>
      <div className="flex flex-col gap-1">
        <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>Reference: what the surface is measured from</span>
        <MethodList value={v.reference} onChange={(x) => set({ reference: x })} options={[
          { v: 'rim', label: 'Plane along the edge', suits: 'a pile on uneven ground', when: 'A plane fitted to the surface along the area’s edge' },
          { v: 'plane', label: 'Level plane at a height', suits: 'a height you give', when: 'A level plane at the height typed below' },
          { v: 'lowest', label: 'Level at the lowest cell', suits: 'a pile on level ground', when: 'A level plane at the lowest cell of the area' },
          { v: 'dtm', label: 'Ground model (DTM)', suits: 'needs the ground', when: 'The ground model built from the ground points (class 2)' },
        ]} />
      </div>
      {v.reference === 'plane' && <TextNum label="Plane height (z)" unit="m" value={v.planeZ} onChange={(t) => set({ planeZ: t })} />}
      <Check checked={v.wholeDataset} onChange={(x) => set({ wholeDataset: x })} title="Every cell of the dataset, no area needed">Whole dataset (no area)</Check>
      <Disclosure title="More options" open={more} setOpen={setMore}
        summary={summary([
          v.cellSize !== DEFAULTS.volume.cellSize && `cell ${v.cellSize} m`,
          v.classes.trim() && `classes ${v.classes.trim()}`,
          !v.fillGaps && 'gaps not filled',
        ])}>
        <TextNum label="Cell" unit="m" value={v.cellSize} onChange={(t) => set({ cellSize: t })} />
        <TextNum label="Classes" unit="" wide value={v.classes} placeholder="all" onChange={(t) => set({ classes: t })}
          hint="Only these classes make the surface, e.g. 1, 2. Empty: all." />
        <Check checked={v.fillGaps} onChange={(x) => set({ fillGaps: x })} title="Empty cells inside the area take the mean of their neighbours (shadowed sides of a pile)">
          Fill gaps: an empty cell takes its neighbours&rsquo; mean
        </Check>
      </Disclosure>
      <NameRow s={s} tool="volume" />
      {noArea && <Err>Draw an area first — three points or more, with Area (closed) ticked — or tick Whole dataset.</Err>}
      <Run s={s} tab="volume" secondary onClick={() => void run()} disabled={noArea} label="Compute the volume" busyLabel="Computing…" />
      <RunError s={s} />
      {r && (
        <>
          <Ok>Net {fmtVolume(r.netM3)} (fill − cut)</Ok>
          <Grid rows={[
            ['Above the reference (fill)', fmtVolume(r.aboveM3)],
            ['Below the reference (cut)', fmtVolume(r.belowM3)],
            ['Area', `${fmtArea(r.areaM2)}, ${Math.round(100 * r.coveredM2 / Math.max(r.areaM2, 1e-9))} % measured`],
            ['Highest / deepest', `${r.maxAbove.toFixed(3)} m / ${r.maxBelow.toFixed(3)} m`],
          ]} />
          <Note>Reference: {r.reference}</Note>
          <Files files={r.files} />
        </>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// CHANGE

function ChangeTab({ s, dir, others, reload }: {
  s: SurveyState; dir: string; others: Array<{ dir: string; name: string }>; reload?: () => void | Promise<void>;
}) {
  const c = s.change;
  const set = (patch: Partial<SurveyState['change']>) => setSurveyState({ change: { ...c, ...patch } });
  const [more, setMore] = useState(false);
  const run = async () => {
    const d = surveyDesktop();
    if (!d?.surveyVoxelChange) return;
    const r = await runSurveyJob('change', async () => await d.surveyVoxelChange!(changeParams(getSurveyState(), dir)) as VoxelChangeResult);
    if (r) {
      setSurveyState({ changeResult: r, showGone: true });
      // the column is new data on the points: the viewer reads it on reopening
      if (r.columnWritten) await reload?.();
    }
  };
  const r = s.changeResult;
  return (
    <Section title="Voxel change" sub="this dataset against another scan">
      <Note>Compares this dataset with another scan of the same place, voxel by voxel: what is new here and what is gone. The two must be in the same coordinates (register them first).</Note>
      {others.length === 0 ? <Err>The project has no other dataset to compare with.</Err> : (
        <Labeled label="Compare with" title="Another acquisition of the same place, in the same coordinates">
          <Choice value={c.referenceDir} onChange={(x) => set({ referenceDir: x })}
            options={[['', '— choose —'], ...others.map((o) => [o.dir, o.name] as [string, string])]} />
        </Labeled>
      )}
      <TextNum label="Voxel" unit="m" value={c.voxelSize} onChange={(t) => set({ voxelSize: t })} />
      <Check checked={c.writeColumn} onChange={(x) => set({ writeColumn: x })} title="voxel_change on every point: 1 = in a new voxel, 0 = unchanged (colour by it in Display)">
        Write a voxel_change column on the points
      </Check>
      <Disclosure title="More options" open={more} setOpen={setMore}
        summary={summary([c.minPoints !== DEFAULTS.change.minPoints && `${c.minPoints} points per voxel`, !c.neighbours && 'no offset tolerated'])}>
        <TextNum label="Points per voxel" unit="" value={c.minPoints} onChange={(t) => set({ minPoints: t })} hint="A voxel with fewer points counts as empty." />
        <Check checked={c.neighbours} onChange={(x) => set({ neighbours: x })}
          title="Unchanged when the other acquisition has a point in the voxel or one of its 26 neighbours — absorbs registration noise">
          Tolerate a voxel of offset (registration noise)
        </Check>
      </Disclosure>
      {c.writeColumn && <Warn>The column is written into this dataset and it opens again: save your edits first.</Warn>}
      <Note>Writes survey/voxel_change_gone.csv and voxel_change.json in the dataset&rsquo;s folder; an earlier comparison&rsquo;s files are kept and the new ones get _2, _3…</Note>
      {others.length > 0 && !c.referenceDir && <Err>Choose the dataset to compare with.</Err>}
      <Run s={s} tab="change" onClick={() => void run()} disabled={!c.referenceDir} label="Compare" busyLabel="Comparing…" />
      <RunError s={s} />
      {r && (
        <>
          <Grid rows={[
            ['New (only here)', `${r.appeared.toLocaleString('en-US')} voxels · ${fmtVolume(r.appearedM3)}`],
            ['Gone (only there)', `${r.disappeared.toLocaleString('en-US')} voxels · ${fmtVolume(r.disappearedM3)}`],
            ['Unchanged', `${r.unchanged.toLocaleString('en-US')} voxels`],
            ['Points in new voxels', `${r.pointsNew.toLocaleString('en-US')} of ${r.points.toLocaleString('en-US')}`],
          ]} />
          <Check checked={s.showGone} onChange={(v) => setSurveyState({ showGone: v })}>Show the gone voxels (red)</Check>
          {r.columnWritten && <Note>Colour the cloud by <b>{r.columnWritten}</b> in Display → Extras to see what is new.</Note>}
          <Files files={r.files} />
        </>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// ORTHO

function OrthoTab({ s, dir, extras }: { s: SurveyState; dir: string; extras: string[] }) {
  const o = s.ortho;
  const set = (patch: Partial<SurveyState['ortho']>) => setSurveyState({ ortho: { ...o, ...patch } });
  const [more, setMore] = useState(false);
  const hasRgb = ['red', 'green', 'blue'].every((c) => extras.some((e) => e.toLowerCase() === c));
  const colours: Array<[string, string]> = [
    ...(hasRgb ? [['rgb', 'RGB colour'] as [string, string]] : []),
    ['height', 'height'], ['intensity', 'intensity'], ['class', 'class'],
    ...extras.filter((e) => !['red', 'green', 'blue'].includes(e.toLowerCase())).map((e) => [e, e] as [string, string]),
  ];
  const run = async () => {
    const d = surveyDesktop();
    if (!d?.surveyOrtho) return;
    const r = await runSurveyJob('ortho', async () => await d.surveyOrtho!(orthoParams(getSurveyState(), dir)) as OrthoResult);
    if (r) setSurveyState({ orthoResult: r });
  };
  const r = s.orthoResult;
  const hasArea = s.closed && s.points.length >= 3;
  const side = o.view === 'side';
  return (
    <Section title="2 · Ortho image" sub={side ? 'side view: PNG and its plane (JSON)' : 'top view: PNG with world file, GeoTIFF'}>
      <Row label="View">
        <Segmented value={o.view} onChange={(x) => set({ view: x })} label="View" options={[
          { v: 'top', label: 'Top (plan)', title: 'Looking straight down' },
          { v: 'side', label: 'Side (elevation)', title: 'Looking level, toward a bearing' },
        ]} />
      </Row>
      {side && (
        <TextNum label="Looking toward" unit="°" value={o.bearingDeg} onChange={(t) => set({ bearingDeg: t })}
          hint="The bearing of the view, clockwise from grid north: 0 looks north." />
      )}
      <TextNum label="Pixel" unit="m" value={o.pixelSize} onChange={(t) => set({ pixelSize: t })} />
      <Row label="Colour">
        <Choice value={o.color} onChange={(x) => set({ color: x })} options={colours} />
      </Row>
      <Check checked={o.useArea} onChange={(x) => set({ useArea: x })} disabled={!hasArea}>Only inside the area{hasArea ? '' : ' (draw one above)'}</Check>
      <Disclosure title="More options" open={more} setOpen={setMore}
        summary={summary([!o.shade && 'no relief shading', side && (o.depthNear.trim() || o.depthFar.trim()) && `depth ${o.depthNear.trim() || '…'} to ${o.depthFar.trim() || '…'} m`])}>
        <Check checked={o.shade} onChange={(x) => set({ shade: x })} title="Light the nearest surface from the upper left: relief and edges read better">
          Relief shading: light from the upper left
        </Check>
        {side && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px]" style={{ color: 'var(--text)' }}>Depth</span>
              <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-mute)' }}>
                from
                <input type="text" inputMode="decimal" value={o.depthNear} placeholder="all" spellCheck={false} aria-label="Depth from (m)"
                  onChange={(e) => set({ depthNear: e.target.value })} className="w-[4.5rem] mono text-[12px] py-1 px-1.5 rounded-md text-right"
                  style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', outline: 'none' }} />
                to
                <input type="text" inputMode="decimal" value={o.depthFar} placeholder="all" spellCheck={false} aria-label="Depth to (m)"
                  onChange={(e) => set({ depthFar: e.target.value })} className="w-[4.5rem] mono text-[12px] py-1 px-1.5 rounded-md text-right"
                  style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', outline: 'none' }} />
                <span style={{ width: 30 }}>m</span>
              </div>
            </div>
            <div className="text-[11px] mt-1" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>
              Only points this far in front of (−) or behind the plane through the area&rsquo;s centre.
            </div>
          </div>
        )}
      </Disclosure>
      <NameRow s={s} tool="ortho" />
      <Run s={s} tab="ortho" onClick={() => void run()} label="Make the image" busyLabel="Making the image…" />
      <RunError s={s} />
      {r && (
        <>
          <Ok>{r.width} × {r.height} px at {(r.pixelSize * 100).toFixed(1)} cm</Ok>
          <Grid rows={[['Pixels with a point', `${r.filledPct.toFixed(1)} %`]]} />
          <Files files={r.files} />
        </>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// PROFILE

function ProfileTab({ s, dir }: { s: SurveyState; dir: string }) {
  const run = async () => {
    const d = surveyDesktop();
    if (!d?.surveyProfile) return;
    const r = await runSurveyJob('profile', async () => await d.surveyProfile!(profileParams(getSurveyState(), dir)) as ProfileResult);
    if (r) setSurveyState({ profileResult: r });
  };
  const r = s.profileResult;
  const short = s.points.length < 2;
  return (
    <Section title="2 · Section profile" sub="the points of a corridor along the line">
      <TextNum label="Corridor width" unit="m" value={s.profile.width}
        onChange={(t) => setSurveyState({ profile: { ...s.profile, width: t } })}
        hint="Points this close to the line, half to each side, are in the section. The corridor is drawn in the view." />
      <Row label="Vertical" title="The vertical scale of the drawing">
        <Segmented value={String(s.profile.exaggeration)} onChange={(x) => setSurveyState({ profile: { ...s.profile, exaggeration: Number(x) } })}
          label="Vertical scale" options={[
            { v: '1', label: '1 : 1' }, { v: '2', label: '2 ×' }, { v: '5', label: '5 ×' }, { v: '10', label: '10 ×' },
          ]} />
      </Row>
      <NameRow s={s} tool="profile" />
      {short && <Err>Draw the section line first: two points or more.</Err>}
      <Run s={s} tab="profile" secondary onClick={() => void run()} disabled={short} label="Cut the section" busyLabel="Cutting…" />
      <RunError s={s} />
      {r && (
        <>
          <ProfilePlot r={r} exaggeration={s.profile.exaggeration} />
          <Grid rows={[
            ['Length', fmtLength(r.lengthM)],
            ['Points', r.points.toLocaleString('en-US')],
            ['Heights', `${r.zMin.toFixed(2)} … ${r.zMax.toFixed(2)} m`],
          ]} />
          <Files files={r.files} />
        </>
      )}
    </Section>
  );
}

const CLASS_COLORS: Record<number, string> = { 2: '#a07850', 3: '#96c86e', 4: '#50aa46', 5: '#1e7828', 6: '#d2463c', 9: '#4682dc' };

/** The section drawn to scale (the vertical one exaggerated as chosen):
 *  points by class, the ground line brown. */
export function ProfilePlot({ r, exaggeration }: { r: ProfileResult; exaggeration: number }) {
  const W = 480, M = 26;
  const span = Math.max(r.zMax - r.zMin, 0.5);
  const sx = (W - 2 * M) / Math.max(r.lengthM, 1e-6);
  const H = Math.min(320, Math.max(90, span * sx * exaggeration + 2 * M));
  const sz = (H - 2 * M) / span;
  const x = (st: number) => M + st * sx;
  const y = (z: number) => H - M - (z - r.zMin) * sz;
  const n = r.preview.station.length;
  const step = Math.max(1, Math.ceil(n / 20_000));
  const dots: ReactNode[] = [];
  for (let i = 0; i < n; i += step) {
    dots.push(<rect key={i} x={x(r.preview.station[i])} y={y(r.preview.z[i])} width={1.4} height={1.4} fill={CLASS_COLORS[r.preview.class[i]] ?? '#9aa0a6'} />);
  }
  const ground = r.ground.map((g) => `${x(g[0]).toFixed(1)},${y(g[1]).toFixed(1)}`).join(' ');
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ background: 'rgba(0,0,0,0.25)', borderRadius: 6, border: '1px solid var(--line)' }}>
      <text x={M} y={15} fill="var(--text-mute)" fontSize={11} fontFamily="monospace">
        {r.lengthM.toFixed(1)} m · {r.zMin.toFixed(1)}–{r.zMax.toFixed(1)} m{exaggeration !== 1 ? ` · vertical ${exaggeration}×` : ''}
      </text>
      {dots}
      {r.ground.length > 1 && <polyline points={ground} fill="none" stroke="#c08a50" strokeWidth={1.2} />}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// MESH

const CELL_HEIGHTS: Array<{ v: string; label: string; title: string }> = [
  { v: 'top', label: 'Highest', title: 'The highest point of a cell' },
  { v: 'lowest', label: 'Lowest', title: 'The lowest point of a cell' },
  { v: 'ground', label: 'Ground', title: 'The lowest ground point (class 2) of a cell' },
  { v: 'mean', label: 'Mean', title: 'The mean height of a cell' },
];

function MeshTab({ s, dir }: { s: SurveyState; dir: string }) {
  const m = s.mesh;
  const set = (patch: Partial<SurveyState['mesh']>) => setSurveyState({ mesh: { ...m, ...patch } });
  const [more, setMore] = useState(false);
  const hasArea = s.closed && s.points.length >= 3;
  const run = async () => {
    const d = surveyDesktop();
    if (!d?.surveyMesh) return;
    const r = await runSurveyJob('mesh', async () => await d.surveyMesh!(meshParams(getSurveyState(), dir)) as MeshResult);
    if (r) {
      setSurveyState({ meshResult: r });
      addMesh(r.ply);
    }
  };
  const open = async () => {
    const f = await surveyDesktop()?.openFileDialog?.({ filters: [{ name: 'Mesh', extensions: ['ply', 'obj', 'stl'] }] });
    if (f?.path) addMesh(f.path);
  };
  const openTrajectory = async () => {
    const f = await surveyDesktop()?.openFileDialog?.({ filters: [{ name: 'Trajectory', extensions: ['txt', 'csv'] }] });
    if (f?.path) addTrajectory(f.path);
  };
  const r = s.meshResult;
  const is3d = m.method === '3d';
  const D = DEFAULTS.mesh;
  const moreSummary = summary([
    m.classes.trim() && `classes ${m.classes.trim()}`,
    (m.zLow.trim() || m.zHigh.trim()) && `z ${m.zLow.trim() || '…'} to ${m.zHigh.trim() || '…'}`,
    m.smooth !== D.smooth && `smoothing ${m.smooth}`,
    m.decimate !== D.decimate && `decimate ${m.decimate} m`,
    !is3d && !m.fillGaps && 'gaps not filled',
    (m.obj !== D.obj || m.stl !== D.stl || m.dxf !== D.dxf) && `files ${['PLY', m.obj && 'OBJ', m.stl && 'STL', m.dxf && 'DXF'].filter(Boolean).join(', ')}`,
  ]);
  return (
    <>
      <Section title="2 · Triangle mesh" sub={is3d ? 'a closed surface around the points' : 'a height field: one height per cell'}>
        <Row label="Method">
          <Segmented value={m.method} onChange={(x) => set({ method: x })} label="Method" options={[
            { v: '2.5d', label: '2.5D height field', title: 'Terrain, a pile, a roof: one height per grid cell' },
            { v: '3d', label: '3D closed surface', title: 'Any shape: a stump, a rock, a stem section' },
          ]} />
        </Row>
        <Note>
          {is3d
            ? 'Any shape — a stump, a rock, a stem section: a closed surface around the voxels the points fill, up to about one voxel outside them.'
            : 'Terrain, a pile, a roof: one height per grid cell.'}
        </Note>
        <TextNum label={is3d ? 'Voxel' : 'Cell'} unit="m" value={m.cellSize} onChange={(t) => set({ cellSize: t })} />
        {is3d ? (
          <TextNum label="Points per voxel" unit="" value={m.minPoints} onChange={(t) => set({ minPoints: t })} hint="Voxels with fewer points are left out (noise)." />
        ) : (
          <Row label="Height" title="The height of a cell">
            <Segmented value={m.surface} onChange={(x) => set({ surface: x })} label="Height of a cell" options={CELL_HEIGHTS} />
          </Row>
        )}
        <Check checked={m.useArea && hasArea} onChange={(x) => set({ useArea: x })} disabled={!hasArea}>Only inside the area{hasArea ? '' : ' (draw one above)'}</Check>
        <Disclosure title="More options" open={more} setOpen={setMore} summary={moreSummary}>
          <TextNum label="Classes" unit="" wide value={m.classes} placeholder="all" onChange={(t) => set({ classes: t })} hint="e.g. 2 for the ground. Empty: all." />
          <HeightWindow lo={m.zLow} hi={m.zHigh} onLo={(t) => set({ zLow: t })} onHi={(t) => set({ zHigh: t })} hint="A height window: a stem section, a layer." />
          <TextNum label="Smoothing" unit="passes" value={m.smooth} onChange={(t) => set({ smooth: t })} hint="Smooths without shrinking (Taubin); an open mesh's edge stays put." />
          <TextNum label="Decimate" unit="m" value={m.decimate} onChange={(t) => set({ decimate: t })} hint="Vertices closer than this merge. 0 keeps them all." />
          {!is3d && <Check checked={m.fillGaps} onChange={(x) => set({ fillGaps: x })}>Fill gaps: an empty cell takes its neighbours&rsquo; mean</Check>}
          <div className="flex gap-3 flex-wrap items-center">
            <span className="text-[12px]" style={{ color: 'var(--text)' }}>Files: PLY and</span>
            <Check checked={m.obj} onChange={(x) => set({ obj: x })}>OBJ</Check>
            <Check checked={m.stl} onChange={(x) => set({ stl: x })} title="32-bit floats: relative to the origin written in the header">STL</Check>
            <Check checked={m.dxf} onChange={(x) => set({ dxf: x })} title="3DFACE entities (large for big meshes)">DXF</Check>
          </div>
        </Disclosure>
        <NameRow s={s} tool="mesh" />
        <Run s={s} tab="mesh" onClick={() => void run()} label="Make the mesh" busyLabel="Making the mesh…" />
        <RunError s={s} />
        {r && (
          <>
            <Ok>{r.triangles.toLocaleString('en-US')} triangles, shown in the view</Ok>
            <Grid rows={[
              ['Vertices', r.vertices.toLocaleString('en-US')],
              ['Surface area', fmtArea(r.areaM2)],
              ...(r.volumeM3 !== null ? [['Enclosed volume', fmtVolume(r.volumeM3)] as [string, string]] : []),
              ['Heights', `${r.min[2].toFixed(2)} … ${r.max[2].toFixed(2)} m`],
            ]} />
            <Files files={r.files} />
          </>
        )}
      </Section>
      <Section title="Meshes in the view" sub={s.meshes.length ? `${s.meshes.length}` : 'none'}>
        {s.meshes.map((x) => (
          <div key={x.path} className="flex items-center gap-2 text-[11.5px]" style={{ color: 'var(--text-dim)' }} title={x.path}>
            <input type="checkbox" checked={x.visible} aria-label="Shown" onChange={(e) => updateMesh(x.path, { visible: e.target.checked })} />
            <input type="color" value={x.color} aria-label="Colour" onChange={(e) => updateMesh(x.path, { color: e.target.value })} style={{ width: 22, height: 16, padding: 0, border: 'none', background: 'none' }} />
            <span className="mono truncate flex-1">{x.name}</span>
            <input type="range" min={0.2} max={1} step={0.05} value={x.opacity} title="Opacity" aria-label="Opacity" onChange={(e) => updateMesh(x.path, { opacity: Number(e.target.value) })} style={{ width: 70 }} />
            <LinkBtn onClick={() => removeMesh(x.path)} title="Take it out of the view">✕</LinkBtn>
          </div>
        ))}
        <Btn onClick={() => void open()}>Show a mesh file (OBJ, STL, PLY)…</Btn>
        <Note>A mesh from another program shows where its coordinates are: in this dataset&rsquo;s coordinate system.</Note>
      </Section>
      <Section title="Trajectories in the view" sub={s.trajectories.length ? `${s.trajectories.length}` : 'none'}>
        {s.trajectories.map((x) => (
          <div key={x.path} className="flex items-center gap-2 text-[11.5px]" style={{ color: 'var(--text-dim)' }} title={x.path}>
            <input type="checkbox" checked={x.visible} aria-label="Shown" onChange={(e) => updateTrajectory(x.path, { visible: e.target.checked })} />
            <input type="color" value={x.color} aria-label="Colour" onChange={(e) => updateTrajectory(x.path, { color: e.target.value })} style={{ width: 22, height: 16, padding: 0, border: 'none', background: 'none' }} />
            <span className="mono truncate flex-1">{x.name}</span>
            <LinkBtn onClick={() => removeTrajectory(x.path)} title="Take it out of the view">✕</LinkBtn>
          </div>
        ))}
        <Btn onClick={() => void openTrajectory()}>Show a trajectory (.txt)…</Btn>
        <Note>The path a mobile scanner walked (a time x y z text file). Start and end are marked.</Note>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------
// EXPORT

function ExportTab({ s, dir }: { s: SurveyState; dir: string }) {
  const d = s.dxf;
  const set = (patch: Partial<SurveyState['dxf']>) => setSurveyState({ dxf: { ...d, ...patch } });
  const [more, setMore] = useState(false);
  const hasArea = s.closed && s.points.length >= 3;
  const run = async () => {
    const x = surveyDesktop();
    if (!x?.surveyDxfPoints) return;
    const r = await runSurveyJob('export', async () => await x.surveyDxfPoints!(dxfParams(getSurveyState(), dir)) as DxfPointsResult);
    if (r) setSurveyState({ dxfResult: r });
  };
  const r = s.dxfResult;
  const D = DEFAULTS.dxf;
  return (
    <Section title="2 · Points as DXF" sub="POINT entities, a layer per class (CLASS_n)">
      <TextNum label="Classes" unit="" wide value={d.classes} placeholder="all" onChange={(t) => set({ classes: t })} hint="e.g. 2 for the ground. Empty: all." />
      <Check checked={d.useArea && hasArea} onChange={(x) => set({ useArea: x })} disabled={!hasArea}>Only inside the area{hasArea ? '' : ' (draw one above)'}</Check>
      <Disclosure title="More options" open={more} setOpen={setMore}
        summary={summary([
          (d.zLow.trim() || d.zHigh.trim()) && `z ${d.zLow.trim() || '…'} to ${d.zHigh.trim() || '…'}`,
          d.every !== D.every && `every ${d.every}th`,
          d.maxPoints !== D.maxPoints && `at most ${d.maxPoints}`,
        ])}>
        <HeightWindow lo={d.zLow} hi={d.zHigh} onLo={(t) => set({ zLow: t })} onHi={(t) => set({ zHigh: t })} />
        <TextNum label="Every n-th point" unit="" value={d.every} onChange={(t) => set({ every: t })} hint="CAD programs slow down past a few million points." />
        <TextNum label="At most" unit="points" wide value={d.maxPoints} onChange={(t) => set({ maxPoints: t })} hint="More than this stops with a message: keep every n-th point or draw a smaller area." />
      </Disclosure>
      <NameRow s={s} tool="export" />
      <Run s={s} tab="export" onClick={() => void run()} label="Write DXF" busyLabel="Writing…" />
      <RunError s={s} />
      {r && (
        <>
          <Ok>{r.points.toLocaleString('en-US')} points written</Ok>
          <Grid rows={[['Layers', r.classes.map(([c, n]) => `CLASS_${c}: ${n.toLocaleString('en-US')}`).join(' · ')]]} />
          <Files files={r.files} />
        </>
      )}
      <Note>LAS, LAZ, text, PLY and E57 are in File → Export….</Note>
    </Section>
  );
}

// ---------------------------------------------------------------------------
// bits

function Grid({ rows }: { rows: Array<[string, string]> }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
      {rows.map(([k, v]) => (
        <Fragment key={k}><span>{k}</span><span className="mono" style={{ color: 'var(--text)', textAlign: 'right', overflowWrap: 'anywhere' }}>{v}</span></Fragment>
      ))}
    </div>
  );
}

function Files({ files }: { files: string[] }) {
  return <div className="flex flex-col gap-0.5">{files.map((f) => <PathLine key={f} path={f} />)}</div>;
}

/** The activity bar's icon: a section line over a slope. */
export function SurveyIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 18c3-1 5-6 9-6s6 3 9 2" />
      <path d="M3 21h18" />
      <path d="M6 4l12 8" strokeDasharray="2 2" />
      <circle cx="6" cy="4" r="1.4" />
      <circle cx="18" cy="12" r="1.4" />
    </svg>
  );
}
