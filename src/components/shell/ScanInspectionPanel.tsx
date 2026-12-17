// Scan inspection — TLS scanner-position QC panel.
//
// One backend pass produces both:
//   • A spherical-panorama RGBA image rendered from a viewpoint
//     (canvas display) — the scanner suites' "single projection" view.
//   • A per-bin depth map (closest range per angular bin) — feeds the
//     viewport's per-point Hidden Point Removal (HPR) filter, hiding
//     points the viewpoint can't physically see.
//
// The forester picks a viewpoint by clicking "Pick viewpoint" then
// clicking any point in the 3D viewport (reuses the worldPicker hook
// that powers Virtual Caliper). The panel shows the panorama for that
// viewpoint and (when HPR is toggled on) writes filters.viewpointHpr
// so the 3D view also collapses to the "from-here-only" perspective.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import { saveBytesFile } from '../../io/saveDownload';
import { Err, Lead, Note, Row, Section, Segmented } from './panelUi';

interface Desktop {
  octreeScanInspection?: (
    octreeDir: string,
    viewpointX: number, viewpointY: number, viewpointZ: number,
    opts: { azBins?: number; elBins?: number; colorMode?: string },
  ) => Promise<{
    azBins: number; elBins: number; viewpoint: number[];
    depth: number[]; rgba: number[];
    pointCount: number;
    rangeMin: number; rangeMax: number; colorMin: number; colorMax: number;
  }>;
}

type ColorMode = 'range' | 'intensity' | 'classification' | 'tree_id' | 'semantic';

export default function ScanInspectionPanel() {
  const { octree, setWorldPicker, setFilters, filters } = useOctreeShell();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [viewpoint, setViewpoint] = useState<[number, number, number] | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    azBins: number; elBins: number;
    depth: Float32Array; rgba: Uint8ClampedArray;
    pointCount: number;
    rangeMin: number; rangeMax: number;
    colorMin: number; colorMax: number;
  } | null>(null);
  const [colorMode, setColorMode] = useState<ColorMode>('range');
  const [resolution, setResolution] = useState<'medium' | 'high'>('medium');
  const [hprActive, setHprActive] = useState(false);
  const [hprTolerance, setHprTolerance] = useState(0.05); // m

  // Save the previous HPR filter so closing the panel restores it.
  const [savedHpr] = useState(filters.viewpointHpr);
  useEffect(() => {
    return () => { setFilters({ viewpointHpr: savedHpr }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Arm the world picker so the user's next click sets the viewpoint.
  const armPicker = useCallback(() => {
    setError(null);
    setPicking(true);
    setWorldPicker(() => (hit: [number, number, number]) => {
      setWorldPicker(null);
      setPicking(false);
      setViewpoint(hit);
    });
  }, [setWorldPicker]);
  const cancelPick = useCallback(() => {
    setWorldPicker(null);
    setPicking(false);
  }, [setWorldPicker]);
  useEffect(() => {
    return () => { setWorldPicker(null); };
  }, [setWorldPicker]);

  // Run the backend pass.
  const compute = useCallback(async () => {
    if (!desktop?.octreeScanInspection || !octree?.dir || !viewpoint) return;
    setBusy(true); setError(null);
    try {
      const dims = resolution === 'high' ? { az: 2048, el: 1024 } : { az: 1024, el: 512 };
      const res = await desktop.octreeScanInspection(
        octree.dir, viewpoint[0], viewpoint[1], viewpoint[2],
        { azBins: dims.az, elBins: dims.el, colorMode },
      );
      setResult({
        azBins: res.azBins, elBins: res.elBins,
        depth: new Float32Array(res.depth),
        rgba: new Uint8ClampedArray(res.rgba),
        pointCount: res.pointCount,
        rangeMin: res.rangeMin, rangeMax: res.rangeMax,
        colorMin: res.colorMin, colorMax: res.colorMax,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setResult(null);
    } finally {
      setBusy(false);
    }
  }, [desktop, octree?.dir, viewpoint, resolution, colorMode]);

  // Auto-recompute when viewpoint / color mode / resolution changes.
  useEffect(() => {
    if (viewpoint) void compute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewpoint, colorMode, resolution]);

  // Draw the panorama to canvas whenever the result changes.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !result) return;
    c.width = result.azBins;
    c.height = result.elBins;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    // Image origin = top-left; our depth/rgba arrays put elevation
    // index 0 at NADIR (-π/2). Flip vertically when blitting so the
    // SKY ends up at the top — matches every panorama convention.
    const tmp = ctx.createImageData(result.azBins, result.elBins);
    for (let er = 0; er < result.elBins; er++) {
      const sourceRow = result.elBins - 1 - er;
      const sBase = sourceRow * result.azBins * 4;
      const dBase = er * result.azBins * 4;
      tmp.data.set(result.rgba.subarray(sBase, sBase + result.azBins * 4), dBase);
    }
    ctx.putImageData(tmp, 0, 0);
  }, [result]);

  // Toggle HPR — writes filters.viewpointHpr or clears it.
  useEffect(() => {
    if (!hprActive || !result || !viewpoint) {
      // Clear ours if we wrote it.
      if (filters.viewpointHpr) setFilters({ viewpointHpr: null });
      return;
    }
    setFilters({
      viewpointHpr: {
        viewpoint,
        azBins: result.azBins,
        elBins: result.elBins,
        depth: result.depth,
        tolerance: hprTolerance,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hprActive, result, viewpoint, hprTolerance, setFilters]);

  // Save exactly what's already drawn to the canvas — no recompute, so the
  // file always matches what the forester is looking at when they click.
  const savePng = useCallback(() => {
    const c = canvasRef.current;
    if (!c || !result) return;
    c.toBlob((blob) => {
      if (!blob) return;
      void blob.arrayBuffer().then((buf) => saveBytesFile(
        new Uint8Array(buf), `panorama-${colorMode}-${c.width}x${c.height}.png`, 'image/png'));
    }, 'image/png');
  }, [result, colorMode]);

  const colourLabel = COLOURS.find(c => c.v === colorMode)?.label.toLowerCase() ?? colorMode;
  return (
    <div className="flex flex-col gap-3">
      <Lead>
        What can be seen from one spot: a 360° panorama of the cloud from a viewpoint you pick — usually where a
        scanner stood — and the view reduced to what that spot can see.
      </Lead>

      <Section title="1 · Viewpoint">
        <button
          className={`btn ${picking ? '' : 'btn-primary'} !h-9 w-full justify-center text-[12.5px] font-semibold`}
          onClick={picking ? cancelPick : armPicker}
          disabled={!octree?.dir || busy}
          data-active={picking}
          title={picking ? 'Stop picking' : 'Then click a point in the view'}
        >
          {picking ? 'Click a point in the view · click here to cancel' : viewpoint ? 'Pick another viewpoint' : 'Pick viewpoint'}
        </button>
        {viewpoint ? (
          <div className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
            Viewpoint <span className="mono">({viewpoint[0].toFixed(2)}, {viewpoint[1].toFixed(2)}, {viewpoint[2].toFixed(2)})</span>
          </div>
        ) : (
          <Note>
            Press the button, then click a point in the view: the point nearest where the scanner stood, or any other.
            Scan positions opened as a layer in Layers make it easy to find.
          </Note>
        )}
        {!octree?.dir && <Err>Open a dataset first.</Err>}
      </Section>

      {viewpoint && (
        <Section title="2 · Panorama" sub={busy ? 'computing…' : 'sky at the top, all the way round'}>
          <Row label="Colour">
            <Segmented value={colorMode} onChange={setColorMode} label="Colour" options={COLOURS} />
          </Row>
          <Row label="Size">
            <Segmented value={resolution} onChange={setResolution} label="Size" options={[
              { v: 'medium', label: '1024 × 512', title: 'Quicker' },
              { v: 'high', label: '2048 × 1024', title: 'Finer, four times the pixels' },
            ]} />
          </Row>

          {/* Panorama canvas */}
          <div className="rounded-md overflow-hidden" style={{ border: '1px solid var(--line)', background: '#0a0c10', opacity: busy ? 0.6 : 1 }}>
            <canvas
              ref={canvasRef}
              style={{ display: 'block', width: '100%', maxHeight: 280, objectFit: 'contain' }}
            />
          </div>

          {/* Stats */}
          {result && (
            <div className="text-[11.5px] flex items-center flex-wrap gap-x-2 gap-y-0.5" style={{ color: 'var(--text-dim)' }}>
              <span><span className="mono">{result.pointCount.toLocaleString()}</span> points seen</span>
              <span style={{ color: 'var(--text-mute)' }}>·</span>
              <span>range <span className="mono">{result.rangeMin.toFixed(2)} – {result.rangeMax.toFixed(2)}</span> m</span>
              {colorMode !== 'range' && (
                <>
                  <span style={{ color: 'var(--text-mute)' }}>·</span>
                  <span>{colourLabel} <span className="mono">{result.colorMin.toFixed(2)} – {result.colorMax.toFixed(2)}</span></span>
                </>
              )}
            </div>
          )}
          {error && <Err>{error}</Err>}
          <div className="flex items-center gap-2">
            <button className="btn !h-8 text-[12px]" onClick={savePng} disabled={!result} title="Save the panorama exactly as shown, as a PNG">Save PNG</button>
            <span className="text-[11px] min-w-0 truncate" style={{ color: 'var(--text-mute)' }}>as shown, {resolution === 'high' ? '2048 × 1024' : '1024 × 512'}</span>
          </div>
        </Section>
      )}

      {viewpoint && (
        <Section title="3 · Hide what it cannot see" sub="hidden point removal">
          <button
            className="btn !h-8 w-full justify-center text-[12px]"
            onClick={() => setHprActive(a => !a)}
            disabled={!result}
            data-active={hprActive}
            aria-pressed={hprActive}
            title="Hide, in the 3D view, every point something nearer to the viewpoint stands in front of"
          >
            {hprActive ? 'On — the view shows only what the viewpoint sees' : 'Enable Hidden Point Removal'}
          </button>
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[12px]" style={{ color: hprActive ? 'var(--text)' : 'var(--text-mute)' }}>Tolerance</span>
              <span className="mono text-[11.5px]" style={{ color: 'var(--text-dim)' }}>{(hprTolerance * 100).toFixed(0)} cm</span>
            </div>
            <input type="range" min={0.01} max={0.50} step={0.01} aria-label="Tolerance"
              value={hprTolerance}
              onChange={(e) => setHprTolerance(parseFloat(e.target.value))}
              disabled={!hprActive}
              className="w-full" />
            <Note>
              How far behind the nearest point in a direction a point may lie and still show. Tighten it to hide more
              strictly. Closing the panel shows everything again.
            </Note>
          </div>
        </Section>
      )}
    </div>
  );
}

const COLOURS: Array<{ v: ColorMode; label: string; title: string }> = [
  { v: 'range', label: 'Range', title: 'The distance from the viewpoint' },
  { v: 'intensity', label: 'Intensity', title: 'The return strength' },
  { v: 'classification', label: 'Class', title: 'The classification' },
  { v: 'tree_id', label: 'Tree id', title: 'A colour per tree' },
  { v: 'semantic', label: 'Semantic', title: 'Stem, branch and leaf' },
];
