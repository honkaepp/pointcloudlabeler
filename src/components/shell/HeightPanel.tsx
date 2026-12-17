// The Height panel: click two points in the cloud (a tree's
// root and its top), read the height between them, the straight and the
// horizontal distance, and see a height scale standing on the lower point,
// ticked every few metres with rings as helper lines (three/HeightOverlay.tsx).
// The arithmetic and the state are in heightStore.ts.

import { useCallback, useEffect, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import { useKeyLayer, KEY_LAYER } from '../../state/keyLayers';
import { Btn, Check, Disclosure, Err, Lead, LinkBtn, Note, Row, Section, Segmented } from './panelUi';
import { PickButton, Slider } from './measureUi';
import { saveCsvFile } from '../../io/saveDownload';
import {
  HEIGHT_COLORS, STEPS, heightCsv, heightDataset, heightReading, keepReading, pickBoth, placePoint, ringRadius, scaleStep, scaleTicks,
  setHeightState, tickLabel, useHeightStore, type HeightReading, type Vec3,
} from './heightStore';

export default function HeightPanel() {
  const s = useHeightStore();
  const { octree, setWorldPicker } = useOctreeShell();
  const dir = octree?.dir ?? null;
  useEffect(() => { heightDataset(dir); }, [dir]);
  useEffect(() => {
    setHeightState({ open: true });
    return () => setHeightState({ open: false, picking: null });
  }, []);

  // While picking, each click in the view sets the end asked for; the
  // picker is state, so it goes in as an updater.
  const pick = useCallback((hit: [number, number, number]) => placePoint(hit as Vec3), []);
  useEffect(() => {
    setWorldPicker(s.picking ? () => pick : null);
    return () => setWorldPicker(null);
  }, [s.picking, pick, setWorldPicker]);
  // Esc stops picking, and only that: a gesture layer (state/keyLayers.ts)
  // so the editor's Esc does not also clear the selection.
  useKeyLayer(!!s.picking, (chord) => {
    if (chord !== 'Escape') return false;
    setHeightState({ picking: null });
    return true;
  }, KEY_LAYER.gesture);

  const r = s.a && s.b ? heightReading(s.a, s.b) : null;
  const [note, setNote] = useState('');
  const [scaleOpen, setScaleOpen] = useState(false);
  const asking = s.picking === 'a' ? (s.b ? 'the first point again' : 'the first point (the root)')
    : s.picking === 'b' ? (s.a && !s.b ? 'the second point (the top)' : 'the second point again') : null;
  const step = r ? scaleStep(r.height, s.step) : 0;
  const top = r ? scaleTicks(r.height, step).slice(-1)[0] : 0;
  const scaleSummary = [
    s.step > 0 ? `step ${s.step} m` : r ? `step auto (${step} m)` : 'step auto',
    s.rings ? (s.radius > 0 ? `rings ${s.radius.toFixed(1)} m` : 'rings') : 'no rings',
    s.labels ? 'labels' : 'no labels',
  ].join(' · ');

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Click two points in the view — a tree&rsquo;s root and its top, say — and read the height between them on a
        scale that stands in the view. Needs no ground and no segmentation.
      </Lead>
      {!dir && <Err>Open a dataset first.</Err>}

      <Section title="1 · Two points" sub={r ? `0–${tickLabel(top, step)} on the scale` : s.a || s.b ? 'one point' : 'none yet'}>
        <PickButton picking={!!s.picking} disabled={!dir} onPick={pickBoth} onCancel={() => setHeightState({ picking: null })}
          label={r ? 'Pick two new points' : 'Pick two points'} pickingLabel={`Click ${asking ?? 'a point'}…`}
          title="Click two points in the view: the root and the top of a tree, a branch and the ground. The view cannot be turned while picking; Esc stops." />
        {s.picking && <Note>The view cannot be turned while picking; Esc stops. The order does not matter: the scale stands on the lower point.</Note>}
        {(s.a || s.b) && (
          <div className="flex gap-3 items-baseline flex-wrap">
            <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>Click again:</span>
            {s.a && <LinkBtn onClick={() => setHeightState({ picking: 'a' })} title="Click the first point again, keep the second">First point</LinkBtn>}
            {s.b && <LinkBtn onClick={() => setHeightState({ picking: 'b' })} title="Click the second point again, keep the first">Second point</LinkBtn>}
            <LinkBtn onClick={() => setHeightState({ a: null, b: null, picking: null })} title="Remove both points">Clear</LinkBtn>
          </div>
        )}
        {r ? <Readout r={r} step={step} /> : !s.picking && (
          <Note>
            The scale stands on the lower of the two points and reaches the next full step above the higher one: a
            27.4 m tree reads on 0–30 m with lines every 5 m.
          </Note>
        )}
        <Disclosure title="The scale in the view" open={scaleOpen} setOpen={setScaleOpen} summary={scaleSummary}>
          <Row label="Step" title="The distance between the scale's lines. Auto: at most eight steps to the top.">
            <Segmented value={String(s.step)} onChange={(v) => setHeightState({ step: Number(v) })} label="Step" options={[
              { v: '0', label: 'Auto', title: r ? `Now ${scaleStep(r.height)} m: at most eight steps to the top` : 'At most eight steps to the top' },
              ...STEPS.filter((v) => v >= 0.5 && v <= 20).map((v) => ({ v: String(v), label: String(v), title: `${v} m` })),
            ]} />
          </Row>
          <Slider label="Ring radius" value={s.radius} min={0} max={5} step={0.1} unit="m"
            valueText={s.radius > 0 ? `${s.radius.toFixed(1)} m` : 'auto'}
            onChange={(v) => setHeightState({ radius: v })}
            hint={`0 is auto: a twentieth of the scale${r ? `, now ${ringRadius(top).toFixed(1)} m` : ''}.`} />
          <Check checked={s.rings} onChange={(v) => setHeightState({ rings: v })} title="Rings around the scale at each line: helper lines that read from any side">Helper rings at every line</Check>
          <Check checked={s.labels} onChange={(v) => setHeightState({ labels: v })}>Labels on the lines</Check>
        </Disclosure>
      </Section>

      <Section title="2 · Keep the reading" sub={s.kept.length ? `${s.kept.length} kept` : 'to save as CSV'}>
        <div className="flex gap-1.5 items-center">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note: tree 12, crown base…" aria-label="Note"
            className="text-[12px] py-1.5 px-2 rounded-md outline-none flex-1 min-w-0"
            onKeyDown={(e) => { if (e.key === 'Enter' && r) { keepReading(note.trim()); setNote(''); } }}
            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)' }} />
          <Btn disabled={!r} onClick={() => { keepReading(note.trim()); setNote(''); }} title="Add the reading and the note to the list">Keep</Btn>
        </div>
        {s.kept.length > 0 && (
          <>
            <div className="flex flex-col max-h-[220px] overflow-y-auto scroll-thin">
              {s.kept.map((k, i) => (
                <div key={k.id} className="flex items-center gap-2 text-[11.5px] py-1" style={{ borderBottom: '1px solid var(--line)' }}>
                  <span className="mono" style={{ color: 'var(--text-mute)', minWidth: 18 }}>{s.kept.length - i}</span>
                  <span className="mono" style={{ color: HEIGHT_COLORS.top, minWidth: 64 }}>{k.height.toFixed(2)} m</span>
                  <span className="mono" style={{ color: 'var(--text-dim)' }}>{k.distance.toFixed(2)} m · ↔ {k.horizontal.toFixed(2)}</span>
                  <span className="flex-1 truncate" style={{ color: 'var(--text-mute)' }} title={k.note}>{k.note}</span>
                  <LinkBtn onClick={() => setHeightState((st) => ({ kept: st.kept.filter((x) => x.id !== k.id) }))} title="Remove this reading">✕</LinkBtn>
                </div>
              ))}
            </div>
            <LinkBtn onClick={() => void saveCsvFile(heightCsv(s.kept), 'heights.csv')} title="heights.csv, one row per kept reading">Save as CSV</LinkBtn>
          </>
        )}
        <Note>Kept readings stay while the dataset is open, not after: save them as CSV.</Note>
      </Section>
    </div>
  );
}

/** The numbers, and the scale drawn small beside them. */
function Readout({ r, step }: { r: HeightReading; step: number }) {
  return (
    <div className="flex gap-3 items-stretch">
      <div className="flex flex-col gap-0.5 flex-1 min-w-0">
        <div className="mono" style={{ fontSize: 22, fontWeight: 700, color: HEIGHT_COLORS.top, lineHeight: 1.2 }}>{r.height.toFixed(2)} m</div>
        <div className="text-[11px] mb-1" style={{ color: 'var(--text-mute)' }}>height between the points</div>
        <Line label="Straight line" value={`${r.distance.toFixed(2)} m`} />
        <Line label="Horizontal" value={`${r.horizontal.toFixed(2)} m`} />
        <Line label="Angle from level" value={`${r.slopeDeg.toFixed(1)}°`} />
        <Line label="Lower z" value={r.low[2].toFixed(2)} />
        <Line label="Higher z" value={r.high[2].toFixed(2)} />
      </div>
      <ScaleBar height={r.height} step={step} />
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2 text-[11.5px]">
      <span style={{ color: 'var(--text-dim)' }}>{label}</span>
      <span className="mono" style={{ color: 'var(--text)' }}>{value}</span>
    </div>
  );
}

/** The scale as the view draws it: lines every step, the top marked. */
export function ScaleBar({ height, step }: { height: number; step: number }) {
  const ticks = scaleTicks(height, step);
  const top = ticks[ticks.length - 1] || 1;
  const H = 150, pad = 8, x = 44;
  const y = (v: number) => pad + (1 - v / top) * (H - 2 * pad);
  const minor = step / 5;
  const minors: number[] = [];
  for (let k = 1; k * minor < top - 1e-9 && minors.length < 200; k++) if (k % 5 !== 0) minors.push(k * minor);
  return (
    <svg width={96} height={H} aria-label="height scale" style={{ flexShrink: 0 }}>
      <line x1={x} y1={y(0)} x2={x} y2={y(top)} stroke={HEIGHT_COLORS.scale} strokeWidth={2} />
      {minors.map((v) => <line key={`m${v}`} x1={x - 3} x2={x + 3} y1={y(v)} y2={y(v)} stroke={HEIGHT_COLORS.minor} />)}
      {ticks.map((v) => (
        <g key={v}>
          <line x1={x - 7} x2={x + 7} y1={y(v)} y2={y(v)} stroke={HEIGHT_COLORS.tick} strokeWidth={1.5} />
          <text x={x - 10} y={y(v) + 3.5} textAnchor="end" fontSize={10.5} fill={HEIGHT_COLORS.tick} className="mono">{tickLabel(v, step)}</text>
        </g>
      ))}
      <line x1={x - 2} x2={x + 22} y1={y(height)} y2={y(height)} stroke={HEIGHT_COLORS.top} strokeWidth={2} />
      <circle cx={x} cy={y(height)} r={3} fill={HEIGHT_COLORS.top} />
      <circle cx={x} cy={y(0)} r={3} fill={HEIGHT_COLORS.point} />
    </svg>
  );
}
