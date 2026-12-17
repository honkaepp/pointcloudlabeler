// Cross-sensor join — step 6 of the ALS + TLS/MLS exercise, and the
// table the whole exercise exists to produce.
//
// Pick the ALS dataset and the ground-based one, match their tree
// positions, and get one row per tree carrying the TLS-derived stem
// volume beside the ALS-derived metrics. The join and the accuracy
// arithmetic live in metrics/crossSensor.ts and metrics/assignment.ts so
// they can be tested against a plot whose answers are known; this file
// is the UI around them.
//
// The chart is the point of the panel. A single detection rate over a
// whole plot is close to meaningless: ALS sees almost nothing under
// 15 cm and almost everything over 40, so one number is an average over
// two different instruments. The per-class bars are what say whether a
// model fitted on this table can be trusted for small stems — which is
// usually the question being asked.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import { panelScope, usePanelState } from './panelSession';
import type { TreeMetric, QsmResult } from '../../persistence/octreeReader';
import { loadTreeMetrics } from '../../metrics/loadMetrics';
import { csvField, csvText } from '../../io/csv';
import {
  joinSensors, detectionStats, detectionBySize, toRows, rowToCells,
  JOINED_CSV_HEADER, classify,
  type JoinResult, type Detection,
} from '../../metrics/crossSensor';
import type { MatchMethod } from '../../metrics/assignment';
import {
  fitVolumeModel, predictVolume, describeModel, DEFAULT_SPEC,
  type FittedModel, type TrainingPair,
} from '../../metrics/treeModel';
import { Check, Err, Lead, LinkBtn, Note, Num, Row, RunButton, Section, Segmented, Warn } from './panelUi';
import { CloudRow, CloudSelect, RunRow, StopButton } from './cloudPair';

interface Desktop {
  octreeTreeMetrics?: (dir: string, params: { crownCell: number; bhLow: number; bhHigh: number; dtmCell: number }) => Promise<TreeMetric[]>;
  octreeReadQsm?: (dir: string) => Promise<QsmResult | null>;
  saveCsvDialog?: (name: string) => Promise<string | null>;
  writeFile?: (path: string, data: string) => Promise<void>;
  octreeCancel?: (stage: string) => Promise<boolean>;
  onOctreeProgress?: (cb: (e: { stage: string; pct: number }) => void) => Promise<() => void> | (() => void);
}

const DETECTION_COLOUR: Record<Detection, string> = {
  matched: '#67d391',
  alsOnly: '#e6c068',
  tlsOnly: '#e0817b',
};
const DETECTION_LABEL: Record<Detection, string> = {
  matched: 'both sensors',
  alsOnly: 'ALS only',
  tlsOnly: 'TLS only — missed by ALS',
};

export default function CrossSensorPanel() {
  const { octree, octreeList, api, togglePanel, visiblePanels } = useOctreeShell();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  // The join — the two clouds' measurements and the radius and method it
  // is paired with — outlives the panel: closing it and opening it again
  // on the same dataset shows it as it was, and a measurement that ends
  // while the panel is closed lands here all the same (see
  // panelSession.ts).
  const kept = panelScope('crosssensor', octree?.dir);
  const [alsDir, setAlsDir] = usePanelState(kept, 'alsDir', '');
  const [tlsDir, setTlsDir] = usePanelState(kept, 'tlsDir', '');
  const [radius, setRadius] = usePanelState(kept, 'radius', 2.5);
  const [method, setMethod] = usePanelState<MatchMethod>(kept, 'method', 'optimal');

  const [busy, setBusy] = usePanelState(kept, 'busy', false);
  const [error, setError] = usePanelState<string | null>(kept, 'error', null);
  const [stage, setStage] = usePanelState<string | null>(kept, 'stage', null);
  // Each cloud's measurement is a pass over the whole of it, reported on
  // the "metrics" channel; a Stop reaches the one that is running.
  const [metricsPct, setMetricsPct] = useState(0);
  const [stopping, setStopping] = useState(false);
  useEffect(() => {
    if (!desktop?.onOctreeProgress) return;
    let off: (() => void) | undefined;
    void Promise.resolve(desktop.onOctreeProgress((e) => {
      if (e.stage === 'metrics') setMetricsPct(e.pct);
    })).then((f) => { off = f; });
    return () => { off?.(); };
  }, [desktop]);
  const cancel = useCallback(async () => {
    if (!desktop?.octreeCancel) return;
    setStopping(true);
    try { await desktop.octreeCancel('metrics'); } catch { /* nothing was running */ }
  }, [desktop]);
  // Kept raw so changing the radius or the method re-pairs instantly
  // without re-streaming either cloud — only the pairing depends on them.
  // Tagged with the two datasets it was measured on, and shown only while
  // those are still the two picked.
  const [measured, setLoaded] = usePanelState<{
    alsDir: string; tlsDir: string;
    als: TreeMetric[]; tls: TreeMetric[]; volumes: Map<number, number> | null;
  } | null>(kept, 'loaded', null);

  useEffect(() => {
    if (octreeList.length === 0) return;
    if (!alsDir) setAlsDir(octree?.dir ?? octreeList[0].dir);
    if (!tlsDir) {
      const other = octreeList.find(e => e.dir !== (octree?.dir ?? octreeList[0].dir));
      if (other) setTlsDir(other.dir);
    }
  }, [octreeList, octree, alsDir, tlsDir]);

  // Another dataset on either side invalidates a result computed from
  // the old pair. Derived rather than cleared by an effect: an effect on
  // the two picks also ran when the panel mounted, and would have thrown
  // the kept result away every time the panel was opened again.
  const loaded = measured && measured.alsDir === alsDir && measured.tlsDir === tlsDir ? measured : null;

  const run = useCallback(async () => {
    if (!desktop || !alsDir || !tlsDir) return;
    setBusy(true); setError(null); setMetricsPct(0); setStopping(false);
    try {
      await api?.save();
      setStage('Measuring the ALS trees');
      const als = await loadTreeMetrics(desktop, alsDir);
      setMetricsPct(0);
      setStage('Measuring the ground-based trees');
      const tls = await loadTreeMetrics(desktop, tlsDir);

      setStage('Reading the stem volumes…');
      let volumes: Map<number, number> | null = null;
      if (desktop.octreeReadQsm) {
        try {
          const qsm = await desktop.octreeReadQsm(tlsDir);
          if (qsm) volumes = new Map(qsm.trees.map(t => [t.treeId, t.stemVolume]));
        } catch { volumes = null; }
      }
      setLoaded({ alsDir, tlsDir, als, tls, volumes });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoaded(null);
    } finally {
      setBusy(false); setStage(null); setStopping(false); setMetricsPct(0);
    }
  }, [desktop, alsDir, tlsDir, api, setBusy, setError, setStage, setLoaded]);

  const join: JoinResult | null = useMemo(
    () => (loaded ? joinSensors(loaded.als, loaded.tls, { radius, method }) : null),
    [loaded, radius, method],
  );
  const stats = useMemo(() => (join ? detectionStats(join.rows) : null), [join]);
  const bySize = useMemo(() => (join ? detectionBySize(join.rows) : null), [join]);
  const rows = useMemo(
    () => (join ? toRows(join, loaded?.volumes ?? null) : []),
    [join, loaded],
  );
  const nWithVolume = useMemo(
    () => rows.filter(r => r.tlsStemVolumeM3 != null).length,
    [rows],
  );

  // Fit on the trees BOTH sensors saw, then predict for the ones ALS
  // found and the ground scan did not. Those are the trees the plot
  // total is currently missing entirely.
  const [useModel, setUseModel] = usePanelState(kept, 'useModel', false);
  const model: FittedModel | null = useMemo(() => {
    if (!join || !loaded) return null;
    const pairs: TrainingPair[] = [];
    for (const t of join.rows) {
      if (!t.als || !t.tls) continue;
      const v = loaded.volumes?.get(t.tls.treeId);
      if (v === undefined) continue;
      pairs.push({ als: t.als, volume: v });
    }
    return fitVolumeModel(pairs, DEFAULT_SPEC);
  }, [join, loaded]);

  const predicted = useMemo(() => {
    if (!model || !join) return null;
    let n = 0, extrapolated = 0, total = 0;
    for (const t of join.rows) {
      if (!t.als || t.tls) continue;          // only the ALS-only trees
      const p = predictVolume(model, t.als);
      if (!Number.isFinite(p.volume)) continue;
      n++; total += p.volume;
      if (p.extrapolated) extrapolated++;
    }
    return { n, extrapolated, total };
  }, [model, join]);

  const measuredTotal = useMemo(
    () => rows.reduce((s, r) => s + (r.tlsStemVolumeM3 ?? 0), 0),
    [rows],
  );

  const exportCsv = useCallback(async () => {
    if (rows.length === 0 || !desktop?.saveCsvDialog || !desktop?.writeFile) return;
    const path = await desktop.saveCsvDialog('als_tls_joined.csv');
    if (!path) return;
    const lines = [JOINED_CSV_HEADER.join(',')];
    for (const r of rows) lines.push(rowToCells(r).map(csvField).join(','));
    await desktop.writeFile(path, csvText(lines));
  }, [rows, desktop]);

  const alsName = octreeList.find(e => e.dir === alsDir)?.name ?? '—';
  const tlsName = octreeList.find(e => e.dir === tlsDir)?.name ?? '—';
  const sameDataset = alsDir !== '' && alsDir === tlsDir;

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Pairs the trees of an airborne scan with the stems of a ground-based scan of the same plot: one row per tree,
        the ground-measured stem volume beside the airborne height and crown, and how well the airborne scan finds
        trees of each size.
      </Lead>

      <Section title="1 · The two clouds">
        <CloudRow label="Airborne" role="ALS or ULS: its trees are found from the crowns.">
          <CloudSelect value={alsDir} onChange={setAlsDir} entries={octreeList} openDir={octree?.dir} disabled={busy}
            empty="No dataset in the project yet — import one (Layers → Import)." />
        </CloudRow>
        <CloudRow label="Ground" role="TLS or MLS: its stems are measured, and their volumes come from its stem QSM.">
          <CloudSelect value={tlsDir} onChange={setTlsDir} entries={octreeList} openDir={octree?.dir} disabled={busy}
            empty="No dataset in the project yet — import one (Layers → Import)." />
        </CloudRow>
        {octreeList.length === 1 && (
          <Warn>This needs a second dataset: an airborne and a ground-based scan of the same plot. Import the other one.</Warn>
        )}
        {sameDataset && (
          <Warn>
            Both are the same dataset — every tree would match itself and the figures would read as perfect. Pick the
            other scan.
          </Warn>
        )}
        <Note>
          Both need their trees segmented and the ground classified, and the two must sit on each other:{' '}
          <LinkBtn onClick={() => { if (!visiblePanels.has('register')) togglePanel('register'); }}>Cloud registration</LinkBtn>.
          For stem volumes, run the stem QSM on the ground-based scan first.
        </Note>
      </Section>

      <Section title="2 · Join the trees">
        <Num label="Search radius" unit="m" value={radius} min={0.5} max={6} step={0.25} onChange={setRadius}
          hint="How far an airborne tree (placed by its crown) may be from a ground-measured stem. A leaning or lopsided crown is metres off its stem, so this is wider than it looks like it should be." />
        <Row label="Matching" title="How the trees are paired. Changing it pairs them again at once.">
          <Segmented value={method} onChange={setMethod} label="Matching" options={[
            { v: 'optimal', label: 'Best overall', title: 'Optimal assignment (Hungarian): the pairs that are best taken together' },
            { v: 'greedy', label: 'Nearest first', title: 'Greedy nearest neighbour: what most papers report, for a like-for-like number' },
          ]} />
        </Row>
        {method === 'greedy' && (
          <Note>
            Nearest first (greedy) is what most papers report, so it is here for a like-for-like number. It finds fewer
            trees: one crown takes the stem another crown needed, and that second tree is then reported as seen by one
            scan when both saw it.
          </Note>
        )}
        <RunRow stop={busy && (
          <StopButton onClick={() => void cancel()} stopping={stopping} disabled={!desktop?.octreeCancel} title="Stop the measurement that is running" />
        )}>
          <RunButton busy={busy} disabled={!alsDir || !tlsDir || !desktop?.octreeTreeMetrics} onClick={() => void run()}
            label={loaded ? 'Measure both again' : 'Measure and join'} busyLabel={stage ?? 'Working'} pct={metricsPct}
            title="Measure the trees of both scans, one after the other, read the stem volumes, and pair the trees. The open cloud's edits are saved first." />
        </RunRow>
        {error && <Err>{error}</Err>}

        {/* ---- What came out ---- */}
        {join && stats && !busy && (
          <div className="flex flex-col gap-2">
            <Note>{alsName} → {tlsName} · the radius and the matching pair them again at once.</Note>
            <TallyBar join={join} />
            <div className="grid grid-cols-3 gap-1.5">
              <Stat label="Recall" value={pct(stats.recall)} hint={`${stats.truePositives} of ${stats.truePositives + stats.falseNegatives} measured stems found`} />
              <Stat label="Precision" value={pct(stats.precision)} hint={`${stats.truePositives} of ${stats.truePositives + stats.falsePositives} airborne trees are stems`} />
              <Stat label="F1" value={pct(stats.f1)} hint="the two together" />
            </div>
          </div>
        )}

        {/* ---- The chart the exercise needs ---- */}
        {bySize && !busy && (
          <div className="flex flex-col gap-1.5">
            <Sub>Found, by diameter class</Sub>
            <SizeChart classes={bySize.classes} />
            <Note>
              The share of ground-measured stems the airborne scan found, by DBH (cm). One overall rate averages a scan
              that sees nearly every large stem with one that sees almost no small ones: this is what says what the
              table below can honestly be used for.
            </Note>
            {bySize.unclassified.falseNegatives + bySize.unclassified.truePositives > 0 && (
              <Note>
                {bySize.unclassified.falseNegatives + bySize.unclassified.truePositives + bySize.unclassified.falsePositives} tree(s)
                had no usable diameter and are in none of these classes.
              </Note>
            )}
          </div>
        )}

        {/* ---- Filling in the trees the ground scan missed ---- */}
        {nWithVolume > 0 && !busy && (
          <div className="flex flex-col gap-1.5">
            <Sub>Volume for the trees the ground scan missed</Sub>
            <Note>{describeModel(model)}</Note>
            {model && predicted && predicted.n > 0 ? (
              <>
                <Check checked={useModel} onChange={setUseModel}>
                  Add {predicted.n} predicted tree{predicted.n === 1 ? '' : 's'} to the plot total
                </Check>
                <div className="text-[12px]" style={{ color: 'var(--text-dim)' }}>
                  measured <span className="mono">{measuredTotal.toFixed(2)}</span> m³
                  {useModel && <> + predicted <span className="mono">{predicted.total.toFixed(2)}</span> m³ = <b className="mono">{(measuredTotal + predicted.total).toFixed(2)}</b> m³</>}
                </div>
                {/* The warning that matters more than the model does. */}
                {predicted.extrapolated > 0 && (
                  <Warn>
                    {predicted.extrapolated} of {predicted.n} predictions are outside the range the model was fitted on.
                    That is expected: the trees the ground scan missed are the hidden and the small ones, not a random
                    sample of those it matched. Treat these as an estimate of what is there, not a measurement of it.
                  </Warn>
                )}
                <Note>
                  The error above is cross-validated — the fit&apos;s own R² is measured on the rows that produced it and
                  would read better than the model performs.
                </Note>
              </>
            ) : (
              <Note>
                {model
                  ? 'Every airborne tree already has a measured volume — nothing to predict.'
                  : 'A model needs matched trees with a measured stem volume. Run the stem QSM on the ground-based scan, and check the join found pairs.'}
              </Note>
            )}
          </div>
        )}

        {/* ---- The deliverable ---- */}
        {rows.length > 0 && !busy && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline gap-3 flex-wrap">
              <Sub>The table</Sub>
              <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>{rows.length} rows · {nWithVolume} with a stem volume</span>
            </div>
            {nWithVolume === 0 && (
              <Warn>No stem volumes — run the stem QSM on the ground-based scan first, or the volume column of this table is empty.</Warn>
            )}
            <div className="rounded-md overflow-hidden" style={{ border: '1px solid var(--line)' }}>
              <div className="max-h-[200px] overflow-y-auto scroll-thin">
                <table className="w-full mono text-[11px]" style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ color: 'var(--text-mute)', background: 'var(--wash-1)' }}>
                      <Th>tree</Th><Th>seen by</Th><Th right>sep m</Th>
                      <Th right>DBH cm</Th><Th right>vol m³</Th><Th right>ALS h</Th><Th right>crown m²</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 300).map((r, i) => (
                      <tr key={i} style={{ borderTop: '1px solid var(--line)' }}>
                        <Td>{r.tlsTreeId ?? r.alsTreeId}</Td>
                        <Td>
                          <span style={{ color: DETECTION_COLOUR[r.detection] }}>
                            {r.detection === 'matched' ? 'both' : r.detection === 'alsOnly' ? 'ALS' : 'TLS'}
                          </span>
                        </Td>
                        <Td right>{fmt(r.separationM, 2)}</Td>
                        <Td right>{r.tlsDbhM == null ? '—' : (r.tlsDbhM * 100).toFixed(1)}</Td>
                        <Td right>
                          {r.tlsStemVolumeM3 != null ? fmt(r.tlsStemVolumeM3, 3) : (() => {
                            if (!useModel || !model || r.detection !== 'alsOnly') return '—';
                            const t = join?.rows.find(x => x.als && x.als.treeId === r.alsTreeId && !x.tls);
                            if (!t?.als) return '—';
                            const p = predictVolume(model, t.als);
                            if (!Number.isFinite(p.volume)) return '—';
                            // Predictions are shown in the model's colour and
                            // parenthesised, so no row can be read as measured.
                            return <span style={{ color: p.extrapolated ? '#e6c068' : 'var(--text-mute)' }}>
                              ({p.volume.toFixed(3)})
                            </span>;
                          })()}
                        </Td>
                        <Td right>{fmt(r.alsHeightM, 1)}</Td>
                        <Td right>{fmt(r.alsCrownAreaM2, 1)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length > 300 && (
                <div className="px-2 py-1 text-[11px]" style={{ color: 'var(--text-mute)', borderTop: '1px solid var(--line)' }}>
                  Showing the first 300 of {rows.length}. The CSV has them all.
                </div>
              )}
            </div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <LinkBtn onClick={() => { if (desktop?.saveCsvDialog) void exportCsv(); }}
                title="als_tls_joined.csv: one row per tree; a missing value is an empty cell">Export CSV…</LinkBtn>
              {loaded && (
                <LinkBtn onClick={() => { setLoaded(null); setError(null); }}
                  title="Drop the join — nothing was written anywhere">Clear the result</LinkBtn>
              )}
            </div>
          </div>
        )}
      </Section>
    </div>
  );
}

// --- Pieces -----------------------------------------------------------

function pct(v: number): string {
  return Number.isFinite(v) ? `${(v * 100).toFixed(0)} %` : '—';
}
function fmt(v: number | null, dp: number): string {
  return v == null || !Number.isFinite(v) ? '—' : v.toFixed(dp);
}

/** A heading inside a section's result. */
function Sub({ children }: { children: React.ReactNode }) {
  return <div className="text-[12px] font-semibold" style={{ color: 'var(--text-dim)' }}>{children}</div>;
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-md px-2 py-1.5" style={{ background: 'var(--wash-2)' }}>
      <div className="text-[11px]" style={{ color: 'var(--text-mute)' }}>{label}</div>
      <div className="mono text-[14px]" style={{ color: 'var(--text)' }}>{value}</div>
      <div className="text-[10.5px]" style={{ color: 'var(--text-mute)', lineHeight: 1.4 }}>{hint}</div>
    </div>
  );
}

/** Where every tree went, as one bar. Counts are printed as well as
 *  drawn — a bar segment too small to see is still a tree. */
function TallyBar({ join }: { join: JoinResult }) {
  const total = join.rows.length || 1;
  const parts: Array<[Detection, number]> = [
    ['matched', join.nMatched],
    ['tlsOnly', join.nTlsOnly],
    ['alsOnly', join.nAlsOnly],
  ];
  return (
    <div className="flex flex-col gap-1">
      <div className="flex h-[10px] rounded-sm overflow-hidden" style={{ background: 'var(--wash-2)' }}>
        {parts.map(([k, n]) => n > 0 && (
          <div key={k} style={{ width: `${(n / total) * 100}%`, background: DETECTION_COLOUR[k] }} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {parts.map(([k, n]) => (
          <span key={k} className="text-[11px] flex items-center gap-1" style={{ color: 'var(--text-mute)' }}>
            <span style={{ width: 7, height: 7, borderRadius: 1, background: DETECTION_COLOUR[k], display: 'inline-block' }} />
            {n} {DETECTION_LABEL[k]}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Recall per diameter class. Bars, because the shape of the curve is
 *  the message and a column of percentages is not a shape.
 *
 *  A class with no reference trees is drawn as an explicit gap rather
 *  than a zero bar: nothing was measured there, which is not the same
 *  as nothing being found. */
function SizeChart({ classes }: { classes: Array<{ dbhLow: number; dbhHigh: number; recall: number; nReference: number }> }) {
  const H = 76;
  return (
    <div className="flex items-end gap-1" style={{ height: H + 44 }}>
      {classes.map(c => {
        const known = Number.isFinite(c.recall);
        const h = known ? Math.max(2, c.recall * H) : 0;
        const label = c.dbhHigh === Infinity
          ? `${(c.dbhLow * 100).toFixed(0)}+`
          : `${(c.dbhLow * 100).toFixed(0)}–${(c.dbhHigh * 100).toFixed(0)}`;
        return (
          <div key={c.dbhLow} className="flex-1 flex flex-col items-center gap-0.5" style={{ minWidth: 0 }}>
            <div className="mono text-[10.5px]" style={{ color: 'var(--text-mute)' }}>
              {known ? `${(c.recall * 100).toFixed(0)}` : '—'}
            </div>
            <div className="w-full flex items-end justify-center" style={{ height: H }}>
              {known ? (
                <div
                  title={`${c.nReference} measured stems in this class`}
                  style={{
                    width: '100%', height: h, borderRadius: '2px 2px 0 0',
                    background: c.recall >= 0.8 ? '#67d391' : c.recall >= 0.4 ? '#e6c068' : '#e0817b',
                  }}
                />
              ) : (
                <div className="w-full" style={{ height: 2, background: 'var(--line)' }} title="no measured stems in this class" />
              )}
            </div>
            <div className="mono text-[10.5px]" style={{ color: 'var(--text-dim)' }}>{label}</div>
            <div className="mono text-[10.5px]" style={{ color: 'var(--text-mute)' }}>n={c.nReference}</div>
          </div>
        );
      })}
    </div>
  );
}

function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return <th className={`px-1.5 py-1 font-normal ${right ? 'text-right' : 'text-left'}`}>{children}</th>;
}
function Td({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return <td className={`px-1.5 py-0.5 ${right ? 'text-right' : 'text-left'}`} style={{ color: 'var(--text-dim)' }}>{children}</td>;
}

export { classify };
