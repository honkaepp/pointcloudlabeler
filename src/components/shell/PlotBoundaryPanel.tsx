// Plot boundary + expansion factors panel — defines a circular or
// rectangular plot boundary and surfaces PROPER per-hectare statistics
// with edge correction (none / halfcount / crown-area). Same primitive
// every commercial forestry tool computes per-ha stats off; replaces
// the "tree bbox area" approximation other panels use as a fallback.
// The boundary is a property of the DATASET: applying/clearing it here
// persists plot.json next to the octree (via octreeWritePlot), and
// EditorShell seeds shell state from that same file on every dataset
// switch, so Report and Thinning (in-shell) and InventoryModule (its
// own top-level module, read straight off the bridge) all agree on one
// value instead of each computing their own.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import type { TreeMetric, QsmResult } from '../../persistence/octreeReader';
import type { PlotBoundary } from './OctreeShellContext';
import { loadTreeMetrics } from '../../metrics/loadMetrics';
import {
  plotAreaHa, fitRectangularToBbox, fitCircularToBbox, treeWeight,
} from '../../utils/plotBoundary';
import { computePlotStats } from '../../metrics/plotStats';
import {
  useEdgeSetting, setEdgeSetting, HALFCOUNT_BUFFER_MIN, HALFCOUNT_BUFFER_MAX,
} from '../../metrics/edgeCorrection';
import { Btn, Err, Lead, LinkBtn, Note, Ok, Row, Section, Segmented } from './panelUi';
import { Slider } from './measureUi';

interface Desktop {
  octreeTreeMetrics?: (
    dir: string,
    params: { crownCell: number; bhLow: number; bhHigh: number; dtmCell: number },
  ) => Promise<TreeMetric[]>;
  octreeReadQsm?: (dir: string) => Promise<QsmResult | null>;
  octreeWritePlot?: (dir: string, json: string) => Promise<void>;
}

export default function PlotBoundaryPanel() {
  const { octree, api, plotBoundary, setPlotBoundary, setWorldPicker, setFilters } = useOctreeShell();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  // Auto-load metrics + QSM so the per-hectare stats can be live.
  const [metrics, setMetrics] = useState<TreeMetric[] | null>(null);
  const [qsm, setQsm] = useState<QsmResult | null>(null);
  // A failed load of the metrics, apart from a boundary that could not
  // be applied or saved: each shows where it belongs.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!octree?.dir || !desktop) { setMetrics(null); setQsm(null); return; }
      // This streams the whole cloud and rebuilds the DTM — seconds on a
      // real dataset — and it fires on every open of the panel, since the
      // floating-panel host unmounts children when closed. Without a
      // visible loading state the panel just sits there looking blank or
      // stale, which reads as broken rather than busy.
      setBusy(true);
      setLoadError(null);
      try {
        if (desktop.octreeTreeMetrics) {
          const t = await loadTreeMetrics(desktop, octree.dir);
          if (!cancelled) setMetrics(t);
        }
        if (desktop.octreeReadQsm) {
          const q = await desktop.octreeReadQsm(octree.dir);
          if (!cancelled) setQsm(q);
        }
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => { cancelled = true; };
  }, [octree?.dir, desktop]);

  // Boundary kind + per-kind state. The shell state is the source of
  // truth; these are local-only inputs the user edits before clicking
  // "Apply". Auto-fit buttons write straight to shell state.
  const [kind, setKind] = useState<'circular' | 'rectangular'>('circular');
  const [picking, setPicking] = useState(false);
  // The edge correction is shared: the report, the thinning simulator
  // and the Inventory tab count boundary trees the way it is set here
  // (metrics/edgeCorrection.ts), so it is not this panel's own state.
  const { method: edge, halfcountBuffer } = useEdgeSetting();
  const setEdge = (method: typeof edge) => { setEdgeSetting({ method }); };
  const setHalfcountBuffer = (b: number) => { setEdgeSetting({ halfcountBuffer: b }); };

  // Circular inputs.
  const [circCx, setCircCx] = useState('');
  const [circCy, setCircCy] = useState('');
  const [circR, setCircR] = useState('15');
  // Rectangular inputs.
  const [rectXMin, setRectXMin] = useState('');
  const [rectYMin, setRectYMin] = useState('');
  const [rectXMax, setRectXMax] = useState('');
  const [rectYMax, setRectYMax] = useState('');

  // Sync local inputs from shell state.
  useEffect(() => {
    if (!plotBoundary) return;
    if (plotBoundary.kind === 'circular') {
      setKind('circular');
      setCircCx(plotBoundary.center[0].toFixed(2));
      setCircCy(plotBoundary.center[1].toFixed(2));
      setCircR(plotBoundary.radius.toFixed(2));
    } else {
      setKind('rectangular');
      setRectXMin(plotBoundary.min[0].toFixed(2));
      setRectYMin(plotBoundary.min[1].toFixed(2));
      setRectXMax(plotBoundary.max[0].toFixed(2));
      setRectYMax(plotBoundary.max[1].toFixed(2));
    }
  }, [plotBoundary]);

  // Auto-fit from tree centres.
  const xyAll = useMemo<Array<[number, number]>>(() =>
    (metrics ?? [])
      .filter(t => Number.isFinite(t.x) && Number.isFinite(t.y))
      .map(t => [t.x, t.y]),
    [metrics],
  );
  // Persist the boundary next to the dataset whenever the user sets or
  // clears it from this panel — Apply, Clear and Auto-fit all count as
  // "the user defined a boundary". Shell state alone evaporates on
  // reload and isn't visible to InventoryModule (outside the shell), so
  // plot.json next to the dataset is what makes this a property of the
  // DATASET instead of a UI session. Fire-and-forget: a write failure
  // surfaces in the error banner without blocking the on-screen update.
  const applyBoundary = useCallback((b: PlotBoundary | null) => {
    setPlotBoundary(b);
    setError(null);
    if (!octree?.dir || !desktop?.octreeWritePlot) return;
    void desktop.octreeWritePlot(octree.dir, JSON.stringify(b ?? {})).catch((e) => {
      setError(e instanceof Error ? e.message : String(e));
    });
  }, [setPlotBoundary, octree?.dir, desktop]);

  const autoFitCirc = useCallback(() => {
    const b = fitCircularToBbox(xyAll, 0);
    if (b) applyBoundary(b);
  }, [xyAll, applyBoundary]);
  const autoFitRect = useCallback(() => {
    const b = fitRectangularToBbox(xyAll, 0);
    if (b) applyBoundary(b);
  }, [xyAll, applyBoundary]);

  // Apply local inputs to shell state (+ persist to plot.json).
  const apply = useCallback(() => {
    let boundary: PlotBoundary;
    if (kind === 'circular') {
      const cx = parseFloat(circCx), cy = parseFloat(circCy), r = parseFloat(circR);
      if (![cx, cy, r].every(Number.isFinite) || r <= 0) {
        setError('The centre and the radius must be numbers, and the radius more than 0.');
        return;
      }
      boundary = { kind: 'circular', center: [cx, cy], radius: r };
    } else {
      const x0 = parseFloat(rectXMin), y0 = parseFloat(rectYMin);
      const x1 = parseFloat(rectXMax), y1 = parseFloat(rectYMax);
      if (![x0, y0, x1, y1].every(Number.isFinite) || x1 <= x0 || y1 <= y0) {
        setError('The corners must be numbers, each max more than its min.');
        return;
      }
      boundary = { kind: 'rectangular', min: [x0, y0], max: [x1, y1] };
    }
    applyBoundary(boundary);
    setError(null);
  }, [kind, circCx, circCy, circR, rectXMin, rectYMin, rectXMax, rectYMax, applyBoundary]);

  const clear = useCallback(() => {
    applyBoundary(null);
  }, [applyBoundary]);

  // Centre-from-click hook for circular boundaries.
  const armCentrePick = useCallback(() => {
    setPicking(true);
    setWorldPicker(() => (hit: [number, number, number]) => {
      setPicking(false);
      setWorldPicker(null);
      setCircCx(hit[0].toFixed(2));
      setCircCy(hit[1].toFixed(2));
      setKind('circular');
    });
  }, [setWorldPicker]);
  const cancelPick = useCallback(() => {
    setPicking(false); setWorldPicker(null);
  }, [setWorldPicker]);
  useEffect(() => () => setWorldPicker(null), [setWorldPicker]);

  // Edge-corrected per-hectare statistics. The arithmetic lives in
  // metrics/plotStats.ts so it can be tested on a plot whose answers are
  // known; this is the UI around it.
  const stats = useMemo(() => {
    if (!plotBoundary || !metrics || metrics.length === 0) return null;
    return computePlotStats(metrics, plotBoundary, edge, halfcountBuffer, qsm);
  }, [plotBoundary, metrics, qsm, edge, halfcountBuffer]);

  // 2D plan-view canvas.
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = c.clientWidth, cssH = c.clientHeight;
    if (c.width !== cssW * dpr || c.height !== cssH * dpr) {
      c.width = cssW * dpr; c.height = cssH * dpr;
    }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    if (xyAll.length === 0) return;
    // Bbox of trees + boundary (whichever is larger), pad 10 %.
    let xMin = Infinity, yMin = Infinity, xMax = -Infinity, yMax = -Infinity;
    for (const [x, y] of xyAll) {
      if (x < xMin) xMin = x; if (x > xMax) xMax = x;
      if (y < yMin) yMin = y; if (y > yMax) yMax = y;
    }
    if (plotBoundary) {
      if (plotBoundary.kind === 'circular') {
        const [cx, cy] = plotBoundary.center; const r = plotBoundary.radius;
        if (cx - r < xMin) xMin = cx - r; if (cx + r > xMax) xMax = cx + r;
        if (cy - r < yMin) yMin = cy - r; if (cy + r > yMax) yMax = cy + r;
      } else {
        if (plotBoundary.min[0] < xMin) xMin = plotBoundary.min[0];
        if (plotBoundary.min[1] < yMin) yMin = plotBoundary.min[1];
        if (plotBoundary.max[0] > xMax) xMax = plotBoundary.max[0];
        if (plotBoundary.max[1] > yMax) yMax = plotBoundary.max[1];
      }
    }
    const pad = Math.max(3, (xMax - xMin + yMax - yMin) * 0.05);
    xMin -= pad; yMin -= pad; xMax += pad; yMax += pad;
    const xs = (xMax - xMin) || 1, ys = (yMax - yMin) || 1;
    const s = Math.min((cssW - 20) / xs, (cssH - 20) / ys);
    const ox = 10 + (cssW - 20 - xs * s) * 0.5;
    const oy = 10 + (cssH - 20 - ys * s) * 0.5;
    const toPx = (wx: number, wy: number): [number, number] => [
      ox + (wx - xMin) * s,
      cssH - (oy + (wy - yMin) * s),
    ];
    // Tree dots — colour by inclusion weight.
    if (metrics) {
      for (const t of metrics) {
        if (!Number.isFinite(t.x) || !Number.isFinite(t.y)) continue;
        const [px, py] = toPx(t.x, t.y);
        let w = 0;
        if (plotBoundary) {
          w = treeWeight([t.x, t.y], t.crownArea, plotBoundary, edge, halfcountBuffer);
        }
        const fill = !plotBoundary ? '#888'
          : w === 0 ? '#666'
          : w === 1 ? '#67d391'
          : '#e6c068';
        ctx.fillStyle = fill;
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 0.6;
        const r = Math.max(2, Math.min(6, 2 + (Number.isFinite(t.dbh) ? t.dbh * 12 : 0)));
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    }
    // Boundary overlay. The canvas does not know CSS variables: a
    // strokeStyle of 'var(--accent)' is ignored, and the line was drawn in
    // the dots' near-black outline colour instead.
    if (plotBoundary) {
      // The accent is an oklch() colour; a canvas that does not take it
      // keeps the green set first.
      ctx.strokeStyle = '#6cbf73';
      const accent = getComputedStyle(c).getPropertyValue('--accent').trim();
      if (accent) ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      if (plotBoundary.kind === 'circular') {
        const [cpx, cpy] = toPx(plotBoundary.center[0], plotBoundary.center[1]);
        const rPx = plotBoundary.radius * s;
        ctx.beginPath();
        ctx.arc(cpx, cpy, rPx, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const [x0, y1] = toPx(plotBoundary.min[0], plotBoundary.min[1]);
        const [x1, y0] = toPx(plotBoundary.max[0], plotBoundary.max[1]);
        ctx.strokeRect(Math.min(x0, x1), Math.min(y0, y1),
          Math.abs(x1 - x0), Math.abs(y1 - y0));
      }
      ctx.setLineDash([]);
    }
    // North marker.
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '11px ui-monospace,monospace';
    ctx.fillText('N ↑', cssW - 30, 16);
  }, [xyAll, metrics, plotBoundary, edge, halfcountBuffer]);

  // Optional: fly the camera around the boundary.
  const flyToBoundary = useCallback(() => {
    if (!api || !plotBoundary || !octree) return;
    if (plotBoundary.kind === 'circular') {
      const [cx, cy] = plotBoundary.center; const r = plotBoundary.radius;
      api.frameBox(
        [cx - r, cy - r, octree.meta.boundingBox.min[2]],
        [cx + r, cy + r, octree.meta.boundingBox.max[2]],
      );
    } else {
      api.frameBox(
        [plotBoundary.min[0], plotBoundary.min[1], octree.meta.boundingBox.min[2]],
        [plotBoundary.max[0], plotBoundary.max[1], octree.meta.boundingBox.max[2]],
      );
    }
  }, [api, plotBoundary, octree]);

  // Apply an X/Y world-coord clip filter matching the boundary, so
  // the 3D viewport limits to the plot. Rectangular only; the
  // existing xRange / yRange filters are axis-aligned.
  const applyClipFilter = useCallback(() => {
    if (!plotBoundary) return;
    if (plotBoundary.kind === 'rectangular') {
      setFilters({
        xRange: [plotBoundary.min[0], plotBoundary.max[0]],
        yRange: [plotBoundary.min[1], plotBoundary.max[1]],
      });
    } else {
      // Circular falls back to bbox of the circle.
      const [cx, cy] = plotBoundary.center; const r = plotBoundary.radius;
      setFilters({
        xRange: [cx - r, cx + r],
        yRange: [cy - r, cy + r],
      });
    }
  }, [plotBoundary, setFilters]);

  const fieldArea = kind === 'circular'
    ? Math.PI * (parseFloat(circR) || 0) ** 2 / 10000
    : ((parseFloat(rectXMax) || 0) - (parseFloat(rectXMin) || 0)) * ((parseFloat(rectYMax) || 0) - (parseFloat(rectYMin) || 0)) / 10000;
  const boundaryText = plotBoundary
    ? plotBoundary.kind === 'circular'
      ? `A circle of ${plotBoundary.radius.toFixed(2)} m around (${plotBoundary.center[0].toFixed(2)}, ${plotBoundary.center[1].toFixed(2)})`
      : `A rectangle of ${(plotBoundary.max[0] - plotBoundary.min[0]).toFixed(2)} × ${(plotBoundary.max[1] - plotBoundary.min[1]).toFixed(2)} m`
    : '';

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        The plot the per-hectare figures are divided by: a circle or a rectangle, in the dataset&rsquo;s coordinates.
        It is saved beside the dataset, where the Report, Thinning and Inventory read it too.
      </Lead>
      {busy && (
        <Note>Loading per-tree metrics — streaming the cloud…</Note>
      )}
      {loadError && <Err>{loadError}</Err>}

      <Section title="1 · The boundary" sub={plotBoundary ? `${plotAreaHa(plotBoundary).toFixed(4)} ha` : 'not set yet'}>
        <Segmented value={kind} onChange={setKind} label="Plot shape" options={[
          { v: 'circular', label: 'Circle', title: 'A centre and a radius: a fixed-radius field plot' },
          { v: 'rectangular', label: 'Rectangle', title: 'The X and Y range' },
        ]} />
        {kind === 'circular' ? (
          <>
            <Row label="Centre">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>X</span>
                <NumberField value={circCx} onChange={setCircCx} label="Centre X" />
                <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>Y</span>
                <NumberField value={circCy} onChange={setCircCy} label="Centre Y" />
              </div>
            </Row>
            <Row label="Radius">
              <div className="flex items-center gap-1.5">
                <NumberField value={circR} onChange={setCircR} label="Radius (m)" />
                <span className="text-[11px] shrink-0" style={{ color: 'var(--text-mute)' }}>m · <span className="mono">{fieldArea.toFixed(4)}</span> ha</span>
              </div>
            </Row>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button className="btn !h-8 text-[12px]" onClick={picking ? cancelPick : armCentrePick} disabled={busy && !picking}
                title="Click the plot centre in the view: the centre stake, say"
                style={picking ? { color: 'var(--accent)', borderColor: 'var(--accent)', background: 'color-mix(in oklch, var(--accent) 14%, transparent)' } : undefined}>
                {picking ? 'Click the centre in the view… (cancel)' : 'Pick the centre in the view'}
              </button>
              <Btn onClick={autoFitCirc} disabled={xyAll.length === 0}
                title="A circle centred on the trees, reaching the farthest stem — applied at once">Fit to the trees</Btn>
            </div>
          </>
        ) : (
          <>
            <Row label="X">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>min</span>
                <NumberField value={rectXMin} onChange={setRectXMin} label="X min" />
                <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>max</span>
                <NumberField value={rectXMax} onChange={setRectXMax} label="X max" />
              </div>
            </Row>
            <Row label="Y">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>min</span>
                <NumberField value={rectYMin} onChange={setRectYMin} label="Y min" />
                <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>max</span>
                <NumberField value={rectYMax} onChange={setRectYMax} label="Y max" />
              </div>
            </Row>
            <div className="flex items-center gap-2 flex-wrap">
              <Btn onClick={autoFitRect} disabled={xyAll.length === 0}
                title="The rectangle around the trees' stems — applied at once">Fit to the trees</Btn>
              <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}><span className="mono">{fieldArea.toFixed(4)}</span> ha</span>
            </div>
          </>
        )}
        {error && <Err>{error}</Err>}
        <button className="btn btn-primary !h-9 justify-center text-[12.5px] font-semibold" onClick={apply}
          title="Use the boundary typed above, and save it beside the dataset (plot.json)">
          Apply boundary
        </button>
        {plotBoundary && (
          <>
            <Ok>{boundaryText}, saved beside the dataset.</Ok>
            <div className="flex gap-x-4 gap-y-1 flex-wrap">
              <LinkBtn onClick={flyToBoundary} title="Turn the camera to the plot">Fly to the plot</LinkBtn>
              <LinkBtn onClick={applyClipFilter}
                title="An X/Y range in Filters: a circular plot shows its bounding square">Clip the view to the plot</LinkBtn>
              <LinkBtn onClick={clear} title="Remove the boundary; per-hectare figures fall back to an area estimated from the trees">Clear the boundary</LinkBtn>
            </div>
          </>
        )}
      </Section>

      <Section title="2 · Edge correction" sub="how trees on the boundary count">
        <Segmented value={edge} onChange={setEdge} label="Edge correction" options={[
          { v: 'none', label: 'None', title: 'In or out by the stem centre' },
          { v: 'halfcount', label: 'Halfcount', title: 'Trees near the edge count half' },
          { v: 'crownArea', label: 'Crown area', title: 'Each tree counts by the share of its crown inside the plot' },
        ]} />
        {edge === 'halfcount' && (
          <Slider label="Buffer" value={halfcountBuffer} min={HALFCOUNT_BUFFER_MIN} max={HALFCOUNT_BUFFER_MAX} step={0.1} unit="m"
            valueText={`${halfcountBuffer.toFixed(1)} m`} onChange={setHalfcountBuffer} />
        )}
        <Note>
          {edge === 'none' && 'In or out by the stem centre. Quick, but biased.'}
          {edge === 'halfcount' && 'A tree inside but within the buffer of the edge counts half (Schreuder, Husch). Slightly low.'}
          {edge === 'crownArea' && 'Each tree counts by the share of its crown disc inside the plot (64 samples). The most defensible in mixed stands.'}
          {' '}The Report, Thinning and Inventory count boundary trees this way too.
        </Note>
      </Section>

      <Section title="3 · Per hectare" sub={stats ? `${stats.nFullyIn} in · ${stats.nPartial} partly · ${stats.nOut} out` : 'trees and boundary from above'}>
        <div className="rounded-md overflow-hidden" style={{ border: '1px solid var(--line)', background: '#0a0c10', height: 260 }}>
          <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
        </div>
        <Note>Trees as dots sized by DBH: green fully inside, yellow counted in part, grey outside. North is up.</Note>
        {stats ? (
          <div className="flex flex-col gap-1">
            <StatRow label="Plot area" value={`${stats.areaHa.toFixed(4)} ha`} />
            <StatRow label="Stems / ha" value={`${stats.stemsPerHa.toFixed(0)}`} hint={`Σ weight ${stats.nWeighted.toFixed(2)} of ${stats.nFullyIn + stats.nPartial}`} />
            <StatRow label="Basal area / ha" value={`${stats.basalAreaPerHa.toFixed(2)} m²/ha`} />
            <StatRow label="Lorey's mean H" value={`${Number.isFinite(stats.loreyMeanHeight) ? stats.loreyMeanHeight.toFixed(2) : '—'} m`} hint="basal-area weighted" />
            {stats.hasQsm && (
              <StatRow label="Stem volume / ha" value={`${stats.stemVolumePerHa.toFixed(2)} m³/ha`}
                hint={`± ${stats.stemVolumeCi95PerHa.toFixed(3)} · 95 % CI`} />
            )}
          </div>
        ) : !busy && (
          <Note>
            {!plotBoundary ? 'Set a boundary to see the figures.' : 'No per-tree metrics: segment the trees and classify the ground first.'}
          </Note>
        )}
      </Section>
    </div>
  );
}

function NumberField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <input
      type="text"
      inputMode="decimal"
      spellCheck={false}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="mono text-[12px] px-1.5 py-1 rounded-md flex-1 min-w-0"
      style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)', outline: 'none' }}
    />
  );
}

function StatRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline gap-2 text-[12px]">
      <span style={{ color: 'var(--text-dim)', width: 120 }} className="shrink-0">{label}</span>
      <span className="mono" style={{ color: 'var(--text)' }}>{value}</span>
      {hint && <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>{hint}</span>}
    </div>
  );
}
