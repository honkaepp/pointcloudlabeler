// M3C2 change-detection panel — Lague, Brodu & Leroux 2013.
//
// Compares the ACTIVE (open) octree against a chosen REFERENCE-epoch octree
// and reports the signed distance distribution (canopy / stem growth, sway,
// blowdown) with a 95% level of detection so real change is separated from
// registration + roughness noise. Read-only: it measures, it never edits the
// cloud. Positive = the active cloud sits above the reference (upward growth).
//
// The two epochs must already be co-registered — align them with the
// Cloud registration and Fine registration panels first, or the whole
// plot reads as spurious change.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOctreeShell, type M3C2Result, type M3C2Overlay } from './OctreeShellContext';
import { onOctreeProgress } from '../../persistence/octreeStore';
import { percentile } from '../../metrics/stats';
import { sameDir } from '../../persistence/datasetDirs';
import { Disclosure, Err, Lead, LinkBtn, NextStep, Note, Num, RunButton, Section, Warn, changedSummary } from './panelUi';
import { CloudRow, CloudSelect, Figures, OpenCloud, RunRow, StopButton } from './cloudPair';

/** The scales, in the panel's units: converted to metres on a run. */
const DEFAULT_SCALES = { voxelCm: 10, normalCm: 100, projCm: 50, depthCm: 300 };

export default function M3C2Panel() {
  const {
    octree, octreeList, api, analysisLayers, addAnalysisLayer, setAnalysisLayerVisible, removeAnalysisLayer, setM3c2Summary,
    registrationError, togglePanel, visiblePanels,
  } = useOctreeShell();
  // The change map is a layer in the Layers panel — hidden, shown, saved
  // with the dataset or removed there as well as here. Each run makes a
  // new one, named after the epochs and the core spacing.
  const [layerId, setLayerId] = useState<string | null>(null);
  const layer = analysisLayers.find(l => l.id === layerId);
  const canRun = !!api && !!octree;
  const candidates = octreeList.filter(e => !sameDir(e.dir, octree?.dir));

  const [referenceDir, setReferenceDir] = useState('');
  // Field-friendly units, converted to metres on a run.
  const [scales, setScales] = useState(DEFAULT_SCALES);
  const { voxelCm, normalCm, projCm, depthCm } = scales;
  const [more, setMore] = useState(false);
  const [regMm, setRegMm] = useState(20);        // 0.02 m
  // Where the distance is evaluated: Lague et al.'s core points are a
  // subsample of the cloud. At the decimation voxel (10 cm) a 438 M-point
  // plot was tens of millions of cylinder queries and the bar stood at
  // 60 % for hours; at half a metre the same change field is a few
  // hundred thousand.
  const [coreCm, setCoreCm] = useState(50);      // 0.50 m

  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<M3C2Result | null>(null);
  const desktop = (window as unknown as { desktop?: { octreeCancel?: (stage: string) => Promise<boolean> } }).desktop;

  // The earlier scan is any other dataset — and never the open one, which
  // it would become if the user opened the dataset picked here.
  useEffect(() => {
    if (referenceDir && candidates.some(e => sameDir(e.dir, referenceDir))) return;
    setReferenceDir(candidates[0]?.dir ?? '');
  }, [candidates, referenceDir]);

  useEffect(() => {
    if (!busy) return;
    let unsub: (() => void) | null = null;
    let cancelled = false;
    onOctreeProgress((stage, p) => { if (stage === 'm3c2') setPct(p); })
      .then((u) => { if (cancelled) u(); else unsub = u; });
    return () => { cancelled = true; unsub?.(); };
  }, [busy]);

  const run = useCallback(async () => {
    if (!api || !referenceDir) return;
    setBusy(true); setPct(0); setError(null); setResult(null); setStopping(false);
    try {
      const res = await api.m3c2(referenceDir, {
        voxelSize: voxelCm / 100,
        normalScale: normalCm / 100,
        projectionScale: projCm / 100,
        maxDepth: depthCm / 100,
        regError: regMm / 1000,
        coreSpacing: coreCm / 100,
      });
      setResult(res);
      const referenceName = octreeList.find(e => e.dir === referenceDir)?.name ?? referenceDir;
      // The change map, as a layer — when there is one to draw.
      const overlay = buildOverlay(res);
      setLayerId(overlay ? addAnalysisLayer({
        kind: 'm3c2',
        label: `M3C2 · ${referenceName} → ${octree?.meta.name ?? 'active'} · ${coreCm} cm`,
        source: `M3C2 · normal ${normalCm} cm · projection ${projCm} cm · depth ${depthCm} cm · reg ${regMm} mm${res.stopped ? ' · stopped early' : ''}`,
        payload: { kind: 'm3c2', overlay },
      }) : null);
      // Hand the headline stats to the Report panel — the same numbers the
      // stat card below renders. corePoints is the DEFINED count (points
      // with an actual change value) so it stays consistent with
      // significantPct, which is also a fraction of the defined set.
      setM3c2Summary({
        referenceName,
        corePoints: res.definedCount,
        significantPct: res.definedCount > 0 ? (res.significantCount / res.definedCount) * 100 : 0,
        meanChangeCm: res.meanDistance * 100,
        medianChangeCm: res.medianDistance * 100,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false); setStopping(false);
    }
  }, [api, referenceDir, voxelCm, normalCm, projCm, depthCm, regMm, coreCm, addAnalysisLayer, octree?.meta.name, octreeList, setM3c2Summary]);

  const cancel = useCallback(async () => {
    if (!desktop?.octreeCancel) return;
    setStopping(true);
    try { await desktop.octreeCancel('m3c2'); } catch { /* nothing was running */ }
  }, [desktop]);

  /** Everything this panel produced, gone: the result, the change map
   *  painted on the cloud, and the summary it handed the Report. It
   *  never wrote into the cloud, so this is all there is to take back. */
  const clearAll = useCallback(() => {
    setResult(null); setError(null);
    if (layerId) void removeAnalysisLayer(layerId);
    setLayerId(null);
    setM3c2Summary(null);
  }, [layerId, removeAnalysisLayer, setM3c2Summary]);

  const refName = candidates.find(e => e.dir === referenceDir)?.name ?? '';
  const sigPct = result && result.definedCount > 0
    ? (result.significantCount / result.definedCount) * 100 : 0;
  const stageLabel = pct < 0.35 ? 'Reading the earlier scan' : pct < 0.6 ? 'Reading the open cloud' : pct < 0.9 ? 'Comparing' : 'Finishing';
  const open = (id: 'finereg' | 'register') => { if (!visiblePanels.has(id)) togglePanel(id); };

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        How far the open cloud&rsquo;s surface lies from an earlier scan&rsquo;s, point by point along the surface, and which of
        that is more than noise (M3C2). A measurement only: nothing is written into either cloud.
      </Lead>
      {!canRun && <Err>Open a dataset first: the later scan.</Err>}

      <Section title="1 · The two clouds">
        <CloudRow label="Earlier" role="The scan before: change is measured from it.">
          <CloudSelect value={referenceDir} onChange={setReferenceDir} entries={candidates} disabled={busy}
            tag={(e) => ` · ${e.pointCount.toLocaleString()} pts`}
            empty="No other dataset in the project — import the earlier scan first." />
        </CloudRow>
        <CloudRow label="Later" role="The scan after. Open the other dataset to measure the other way round.">
          <OpenCloud name={octree?.meta.name} />
        </CloudRow>
        <Warn>
          The two must sit on each other first, or the whole plot reads as change:{' '}
          <LinkBtn onClick={() => open('register')}>Cloud registration</LinkBtn>, then{' '}
          <LinkBtn onClick={() => open('finereg')}>Fine registration</LinkBtn>.
        </Warn>
      </Section>

      <Section title="2 · Measure the change">
        <Num label="Core spacing" unit="cm" value={coreCm} min={10} max={200} step={5} onChange={setCoreCm}
          hint="Where the change is measured: one point every this far. Finer is slower — 10 cm on a large plot takes hours." />
        <Num label="Registration error" unit="mm" value={regMm} min={0} max={100} step={1} onChange={setRegMm}
          hint="How well the two sit on each other; it widens every point's level of detection." />
        {registrationError && (
          <LinkBtn onClick={() => { if (!busy) setRegMm(Math.min(100, Math.max(0, Math.round(registrationError.metres * 1000)))); }}
            title={`The Fine registration panel's last measurement: ${registrationError.movingName} onto ${registrationError.referenceName}, a moved point's uncertainty at the plot's radius. Rounded to the millimetre, at least 0.`}>
            Use the registration's error: {(registrationError.metres * 1000).toFixed(2)} mm
          </LinkBtn>
        )}
        <Disclosure title="More options" open={more} setOpen={setMore}
          summary={changedSummary(scales, DEFAULT_SCALES, { voxelCm: 'thinning', normalCm: 'normal', projCm: 'projection', depthCm: 'depth' }, { voxelCm: 'cm', normalCm: 'cm', projCm: 'cm', depthCm: 'cm' })}>
          <Num label="Thinning" unit="cm" value={voxelCm} min={2} max={50} step={1} onChange={(v) => setScales((x) => ({ ...x, voxelCm: v }))}
            hint="Both clouds are thinned to this voxel first." />
          <Num label="Normal scale" unit="cm" value={normalCm} min={20} max={300} step={5} onChange={(v) => setScales((x) => ({ ...x, normalCm: v }))}
            hint="The neighbourhood each surface direction is fitted to." />
          <Num label="Projection scale" unit="cm" value={projCm} min={5} max={200} step={5} onChange={(v) => setScales((x) => ({ ...x, projCm: v }))}
            hint="The cylinder along that direction whose points are compared. Sparse airborne data needs a wider one." />
          <Num label="Max depth" unit="cm" value={depthCm} min={50} max={1000} step={10} onChange={(v) => setScales((x) => ({ ...x, depthCm: v }))}
            hint="How far along the direction, each way, the cylinder reaches." />
        </Disclosure>
        <RunRow stop={busy && (
          <StopButton onClick={() => void cancel()} stopping={stopping} disabled={!desktop?.octreeCancel}
            title="Stop between chunks — the core points already compared are kept" />
        )}>
          <RunButton busy={busy} disabled={!canRun || !referenceDir} onClick={() => void run()}
            label={result ? 'Measure again' : 'Measure the change'} busyLabel={stageLabel} pct={pct}
            title="Compare the two scans at every core point; the change map becomes a layer in Layers" />
        </RunRow>
        {error && <Err>{error}</Err>}
        {result?.stopped && !busy && (
          <Note>Stopped — {result.coreCount.toLocaleString()} core points were compared before that; the rest were not.</Note>
        )}

        {result && !busy && (
          <div className="flex flex-col gap-2">
            <Note>{refName || 'Earlier'} → {octree?.meta.name ?? 'open cloud'} · positive is growth: the later surface lies above the earlier.</Note>
            <Figures rows={[
              ['Mean change', cm(result.meanDistance), signColor(result.meanDistance)],
              ['Median', cm(result.medianDistance), signColor(result.medianDistance)],
              ['Std dev', `${(result.stdDistance * 100).toFixed(1)} cm`],
              ['Significant', `${sigPct.toFixed(0)} %`, 'var(--accent)', 'The share of core points whose change is larger than their 95 % level of detection'],
              ['Core points', `${result.definedCount.toLocaleString()} / ${result.coreCount.toLocaleString()}`, undefined, 'With a distance, of all; the rest had no overlap'],
            ]} />
            <Histogram distances={result.distance} />
            <Note>
              <span style={{ color: '#5b8bd0' }}>■</span> loss or lower · <span style={{ color: '#d06b6b' }}>■</span> growth or higher.
              {' '}{(result.coreCount - result.definedCount).toLocaleString()} undefined (no overlap).
            </Note>
            <div className="flex items-baseline gap-3 flex-wrap">
              <LinkBtn onClick={() => { if (layerId && layer) void setAnalysisLayerVisible(layerId, !layer.visible); }}>
                {layer?.visible ? 'Hide the change map' : 'Show the change map'}
              </LinkBtn>
              <LinkBtn onClick={clearAll} title="Drop the result, the change map and the Report entry">Clear the result</LinkBtn>
            </div>
            <NextStep>
              {layer?.visible ? 'Painted on the open cloud' : 'The change map'} is a layer in Layers, where it can be saved with the dataset.
              The figures are in the Report.
            </NextStep>
          </div>
        )}
      </Section>
    </div>
  );
}

// ---------------- distribution chart ----------------

function Histogram({ distances }: { distances: number[] }) {
  const bins = useMemo(() => {
    const finite: number[] = [];
    for (const d of distances) if (Number.isFinite(d)) finite.push(d);
    if (finite.length === 0) return null;
    // Robust symmetric range = 95th percentile of |d|.
    const scale = Math.max(percentile(finite.map(Math.abs), 0.95) || 0.05, 0.05);
    const N = 25;
    const counts = new Array<number>(N).fill(0);
    for (const d of finite) {
      const t = (d + scale) / (2 * scale); // 0..1
      let i = Math.floor(t * N);
      if (i < 0) i = 0; else if (i >= N) i = N - 1;
      counts[i]++;
    }
    const max = Math.max(...counts, 1);
    return { counts, max, scale, N };
  }, [distances]);

  if (!bins) return <Note>No defined distances.</Note>;
  const { counts, max, scale, N } = bins;
  const W = 380, H = 48, bw = W / N;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H + 15}`} preserveAspectRatio="none" style={{ display: 'block' }}>
      {counts.map((c, i) => {
        const h = (c / max) * H;
        const center = -scale + (i + 0.5) * (2 * scale / N);
        return <rect key={i} x={i * bw + 0.5} y={H - h} width={bw - 1} height={h} fill={signColor(center)} opacity={0.85} />;
      })}
      {/* zero line */}
      <line x1={W / 2} y1={0} x2={W / 2} y2={H} stroke="var(--line)" strokeWidth={0.8} strokeDasharray="2 2" />
      <text x={2} y={H + 13} fill="var(--text-mute)" fontSize={11} fontFamily="monospace">−{(scale * 100).toFixed(0)} cm</text>
      <text x={W - 2} y={H + 13} textAnchor="end" fill="var(--text-mute)" fontSize={11} fontFamily="monospace">+{(scale * 100).toFixed(0)} cm</text>
    </svg>
  );
}

// Turn a result into a viewport overlay. maxAbs = 95th percentile of the
// finite |distance| (min 1 cm) so the ramp saturates on the bulk of real
// change, not on a handful of outliers — same robust scale as the chart.
function buildOverlay(res: M3C2Result): M3C2Overlay | null {
  if (res.distance.length === 0) return null;
  const abs: number[] = [];
  for (const d of res.distance) if (Number.isFinite(d)) abs.push(Math.abs(d));
  if (abs.length === 0) return null;
  const maxAbs = Math.max(percentile(abs, 0.95) || 0.05, 0.01);
  return {
    xyz: Float32Array.from(res.xyz),
    distance: Float32Array.from(res.distance),
    significant: Uint8Array.from(res.significant),
    maxAbs,
  };
}

function signColor(d: number): string {
  if (d > 0.005) return '#d06b6b';   // growth / higher
  if (d < -0.005) return '#5b8bd0';  // loss / lower
  return 'var(--text-dim)';
}
function cm(m: number): string {
  const v = m * 100;
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)} cm`;
}
