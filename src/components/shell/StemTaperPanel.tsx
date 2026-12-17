// Stem taper — click-to-measure diameter profile (3DFin-style), stem
// volume, and a live log-bucking (apteeraus) table.
//
// The forester clicks "Pick a stem", then clicks a point on a stem in the
// viewport. The backend's `stemTaper` command streams the cloud once,
// fits a circle every `sectionHeight` from `stumpHeight` upward inside a
// horizontal cylinder around the click, and returns the diameter profile
// (stump toward crown) plus a truncated-cone stem volume and a DBH
// interpolated from the profile. Read-only — it measures, it never edits
// the cloud.
//
// The bucking table is computed ENTIRELY in this panel from the returned
// sections, so the forester can retune the assortments (lengths, top
// diameter, price) under "Assortments" without a re-run against the point
// cloud. The table is the Stem bucking panel's — one table, kept across
// restarts (metrics/assortmentSettings.ts) — and the stem is cut by the
// same rules (metrics/bucking.ts's buckTaper), so the two panels agree.
//
// The measurement outlives the panel: closing it and opening it again on
// the same dataset shows it again (panelSession.ts). Its overlay is a
// layer, not redrawn from the kept result, so a layer removed in Layers
// stays removed.
//
// On a successful measurement the panel also writes the profile as a 3D
// centreline overlay into the shared shell state, the same way the
// Click-to-measure-tree panel draws its trunk axis.

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  useOctreeShell,
  DEFAULT_STEM_TAPER_PARAMS,
  type StemTaperParams,
  type StemTaperResult,
  type TaperSection,
  type TaperMeasurement,
} from './OctreeShellContext';
import { buckTaper, sectionTaperPoints, type Assortment, type TaperBucking } from '../../metrics/bucking';
import { useBuckingSettings } from '../../metrics/assortmentSettings';
import { getCurrency } from '../../metrics/currency';
import AssortmentEditor from './AssortmentEditor';
import { panelScope, usePanelState } from './panelSession';
import { csvNum, csvBlob } from '../../io/csv';
import { saveCsvFile } from '../../io/saveDownload';
import { Disclosure, Err, Lead, LinkBtn, Note, NextStep } from './panelUi';
import { PickButton, Slider } from './measureUi';

/** Where a measurement was taken, kept beside it: the label it goes to
 *  the Report under, and the stump height the cutting starts at (the
 *  slider may have moved since). */
interface MeasuredAt { x: number; y: number; stumpM: number }

/** The stem cut by the shared assortments, from the stump upward. */
function buckSections(sections: TaperSection[], stumpM: number, assortments: Assortment[]): TaperBucking {
  return buckTaper(sectionTaperPoints(sections), stumpM, assortments);
}

/** The Report's entry for one measured stem: its volume in every class
 *  of the shared assortment table, in the table's order. The Report had a
 *  sawlog and a pulpwood column only, filled from the classes with ids
 *  `saw` and `pulp`, so a class the user added was counted nowhere. */
function reportEntry(r: StemTaperResult, at: MeasuredAt, b: TaperBucking, assortments: Assortment[]): TaperMeasurement {
  return {
    label: `Stem @ (${at.x.toFixed(1)}, ${at.y.toFixed(1)})`,
    dbhCm: r.dbh * 100,
    heightM: r.height,
    stemVolumeM3: r.stemVolume,
    byClass: assortments.map(a => ({ id: a.id, name: a.name, volumeM3: b.perClass[a.id] ?? 0 })),
  };
}

/** Whether two Report entries say the same. */
function sameEntry(a: TaperMeasurement, b: TaperMeasurement): boolean {
  return a.label === b.label && a.stemVolumeM3 === b.stemVolumeM3
    && a.byClass.length === b.byClass.length
    && a.byClass.every((c, i) => c.id === b.byClass[i].id && c.name === b.byClass[i].name && c.volumeM3 === b.byClass[i].volumeM3);
}

export default function StemTaperPanel() {
  const { octree, api, setWorldPicker, analysisLayers, addAnalysisLayer, setAnalysisLayerVisible, removeAnalysisLayer, taperMeasurements, setTaperMeasurements, togglePanel, visiblePanels } = useOctreeShell();
  const { assortments } = useBuckingSettings();
  // The fitted profile is a layer in the Layers panel — hidden, shown,
  // saved with the dataset or removed there as well as here.
  const TAPER_LAYER = 'centerlines-taper';
  const taperLayer = analysisLayers.find(l => l.id === TAPER_LAYER);
  const canRun = !!api && !!octree;

  // Slider params in cm for finger control; converted to metres on run.
  const [sectionCm, setSectionCm] = useState(30);
  const [cylinderRadiusCm, setCylinderRadiusCm] = useState(100);
  const [stumpCm, setStumpCm] = useState(10);

  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const kept = panelScope('taper', octree?.dir);
  const [error, setError] = usePanelState<string | null>(kept, 'error', null);
  const [result, setResult] = usePanelState<StemTaperResult | null>(kept, 'result', null);
  const [measuredAt, setMeasuredAt] = usePanelState<MeasuredAt | null>(kept, 'measuredAt', null);

  const measureAt = useCallback(async (x: number, y: number, z: number) => {
    if (!api || !octree) return;
    setBusy(true); setError(null);
    try {
      const params: StemTaperParams = {
        ...DEFAULT_STEM_TAPER_PARAMS,
        cylinderRadius: cylinderRadiusCm / 100,
        sectionHeight: sectionCm / 100,
        stumpHeight: stumpCm / 100,
      };
      const r = await api.stemTaper(x, y, z, params);
      const at: MeasuredAt = { x, y, stumpM: params.stumpHeight };
      setResult(r);
      setMeasuredAt(at);
      // Draw the fitted profile as a centreline overlay so the forester
      // sees the trunk axis + radii the sections were taken along.
      if (r.sections.length >= 2) {
        addAnalysisLayer({
          id: TAPER_LAYER, kind: 'centerlines',
          label: `Stem taper @ (${x.toFixed(1)}, ${y.toFixed(1)})`,
          source: `Stem taper · sections ${sectionCm} cm · stump ${stumpCm} cm · radius ${cylinderRadiusCm} cm`,
          payload: { kind: 'centerlines', overlay: { trees: [{
            treeId: 1,
            nodes: r.sections.map(s => ({ x: s.centerX, y: s.centerY, z: s.z, radius: s.diameter / 2 })),
          }] } },
        });
      }
      // Hand the measurement to the Report panel as a single-entry list —
      // this panel only tracks one stem at a time; a future multi-stem
      // workflow can grow this into a real list without changing the
      // hand-off shape. Cut with the same buckSections() the table below
      // shows, so the report can never disagree with the panel.
      setTaperMeasurements([reportEntry(r, at, buckSections(r.sections, at.stumpM, assortments), assortments)]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [api, octree, cylinderRadiusCm, sectionCm, stumpCm, addAnalysisLayer, setTaperMeasurements, assortments, setResult, setMeasuredAt, setError]);

  const armPicker = useCallback(() => {
    setError(null);
    setPicking(true);
    setWorldPicker(() => (hit: [number, number, number]) => {
      setWorldPicker(null);
      setPicking(false);
      void measureAt(hit[0], hit[1], hit[2]);
    });
  }, [measureAt, setWorldPicker]);

  useEffect(() => {
    return () => { setWorldPicker(null); };
  }, [setWorldPicker]);

  const cancelPick = useCallback(() => {
    setWorldPicker(null);
    setPicking(false);
  }, [setWorldPicker]);

  /** The profile off the viewport or back on; the numbers stay. */
  const hideOverlay = useCallback(() => {
    if (!taperLayer) return;
    void setAnalysisLayerVisible(TAPER_LAYER, !taperLayer.visible);
  }, [taperLayer, setAnalysisLayerVisible]);

  /** Everything this panel produced, gone: the result, the overlay it
   *  drew, and the entry it handed the Report panel. A measurement that
   *  cannot be taken back is not a tool, it is a mark. */
  const clearAll = useCallback(() => {
    setResult(null);
    setError(null);
    void removeAnalysisLayer(TAPER_LAYER);
    setTaperMeasurements(null);
    setMeasuredAt(null);
  }, [removeAnalysisLayer, setTaperMeasurements, setResult, setError, setMeasuredAt]);

  const stumpM = measuredAt?.stumpM ?? stumpCm / 100;
  const bucking = useMemo(
    () => buckSections(result?.sections ?? [], stumpM, assortments),
    [result, stumpM, assortments],
  );

  // The Report's entry is the measurement this panel shows. An assortment
  // edited afterwards re-cuts the stem, and the entry follows; coming back
  // to a dataset (which withdraws every Report hand-off of the one left)
  // and opening the panel hands its kept measurement over again. Clear
  // drops the measurement and the entry together, so nothing is handed
  // over after a Clear.
  useEffect(() => {
    if (!result || !measuredAt) return;
    const entry = reportEntry(result, measuredAt, bucking, assortments);
    const current = taperMeasurements?.[0];
    if (current && taperMeasurements!.length === 1 && sameEntry(current, entry)) return;
    setTaperMeasurements([entry]);
    // On a new measurement or a re-cut only, not on every Report change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bucking]);

  // --- CSV export ---
  // One row per fitted section; DBH / height / stem volume are
  // repeated as leading columns (rather than a separate header
  // block) so the file stays one flat table any CSV reader can load
  // without custom multi-block parsing.
  const exportCsv = useCallback(() => {
    if (!result || result.sections.length === 0) return;
    const dbhCm = result.dbh > 0 ? csvNum(result.dbh * 100, 2) : '';
    const heightM = csvNum(result.height, 2);
    const stemVolumeM3 = csvNum(result.stemVolume, 4);
    const lines = ['dbh_cm,height_m,stem_volume_m3,hag_m,z_m,diameter_cm,rmse_mm,coverage,n_points'];
    for (const s of result.sections) {
      lines.push([
        dbhCm, heightM, stemVolumeM3,
        csvNum(s.hag, 3),
        csvNum(s.z, 3),
        csvNum(s.diameter * 100, 2),
        csvNum(s.rmse * 1000, 2),
        csvNum(s.coverage, 3),
        s.n,
      ].join(','));
    }
    void saveCsvFile(lines, 'stem-taper.csv');
  }, [result]);

  const [more, setMore] = useState(false);
  const [assortOpen, setAssortOpen] = useState(false);
  const moreSummary = [
    sectionCm !== 30 ? `sections every ${sectionCm} cm` : '',
    stumpCm !== 10 ? `stump ${stumpCm} cm` : '',
  ].filter(Boolean).join(' · ') || 'as recommended';
  const currency = getCurrency();

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Click a stem: its diameter every few decimetres from the stump up, its DBH, height and volume, and the logs it
        bucks into. Needs the ground classified; it never changes the cloud.
      </Lead>
      {!canRun && !busy && <Err>Open a dataset first.</Err>}

      <Slider label="Search radius" value={cylinderRadiusCm} min={40} max={500} step={10} unit="cm" disabled={busy}
        onChange={(v) => setCylinderRadiusCm(Math.round(v))}
        hint="The cylinder around the click that is read. Narrower in a dense stand, where a neighbour would raise the height." />
      <Disclosure title="More options" open={more} setOpen={setMore} summary={moreSummary}>
        <Slider label="Section spacing" value={sectionCm} min={10} max={100} step={5} unit="cm" disabled={busy}
          onChange={(v) => setSectionCm(Math.round(v))} hint="The height between two fitted sections." />
        <Slider label="Stump height" value={stumpCm} min={0} max={100} step={5} unit="cm" disabled={busy}
          onChange={(v) => setStumpCm(Math.round(v))} hint="The lowest section above the ground, and where the bucking makes its first cut." />
      </Disclosure>

      <PickButton picking={picking} busy={busy} disabled={!canRun} onPick={armPicker} onCancel={cancelPick}
        label="Pick a stem" pickingLabel="Click a point on the stem…" busyLabel="Measuring the stem…"
        title="Then click a point on a stem in the view; a new stem replaces the one measured before" />
      {error && (
        <>
          <Err>{error}</Err>
          {/ground|dtm/i.test(error) && (
            <Note>
              Classify the ground first, in{' '}
              <LinkBtn onClick={() => { if (!visiblePanels.has('ground')) togglePanel('ground'); }}>Terrain</LinkBtn>.
            </Note>
          )}
        </>
      )}

      {result && !busy && (
        <>
          <div className="rounded-md p-2.5 flex flex-col gap-2" style={{ border: '1px solid var(--line)', background: 'var(--wash-1)' }}>
            <div className="flex gap-3 items-start">
              <div className="flex-1 min-w-0 flex flex-col gap-0.5 text-[12px]">
                <Figure label="DBH" value={result.dbh > 0 ? `${(result.dbh * 100).toFixed(1)} cm` : '—'} strong />
                <Figure label="Height" value={`${result.height.toFixed(1)} m`} />
                <Figure label="Stem volume" value={`${result.stemVolume.toFixed(3)} m³ (${(result.stemVolume * 1000).toFixed(0)} L)`} />
                <Figure label="Sections" value={`${result.sections.length}`} />
                <Figure label="Points" value={result.pointCount.toLocaleString()} />
              </div>
              <TaperChart sections={result.sections} height={result.height} />
            </div>
            <div className="flex gap-3 items-baseline flex-wrap">
              {taperLayer && (
                <LinkBtn onClick={hideOverlay}
                  title={taperLayer.visible ? 'Take the fitted profile off the view; the numbers stay' : 'Show the fitted profile again'}>
                  {taperLayer.visible ? 'Hide the profile in the view' : 'Show the profile in the view'}</LinkBtn>
              )}
              {result.sections.length > 0 && <LinkBtn onClick={exportCsv} title="stem-taper.csv, one row per section">Save as CSV</LinkBtn>}
              <LinkBtn onClick={clearAll} title="Drop the measurement, its profile in the view and its entry in the Report">Clear</LinkBtn>
            </div>
          </div>

          <BuckingTable bucking={bucking} assortments={assortments} currency={currency} />
          <NextStep>
            The stem is in the{' '}
            <LinkBtn onClick={() => { if (!visiblePanels.has('report')) togglePanel('report'); }}>Report</LinkBtn>{' '}
            too, with its volume per log class.
          </NextStep>
        </>
      )}

      <Disclosure title="Assortments" open={assortOpen} setOpen={setAssortOpen}
        summary={assortments.length ? assortments.map(a => a.name).join(' · ') : 'none'}>
        <div className="flex flex-col gap-1.5">
          <AssortmentEditor currency={getCurrency()} />
        </div>
        <Note>
          The same table as Stem bucking, saved for every project: a change here shows there, and the other way round.
          The first class that fits is cut at every height, longest length first. The bucking above follows at once,
          without measuring again.
        </Note>
      </Disclosure>

      {!result && !picking && !busy && (
        <Note>
          The ground is found under the click, and a circle fitted to a thin slice every section spacing from the stump
          up; the stem is followed as it leans. One stem at a time: the next replaces it.
        </Note>
      )}
    </div>
  );
}

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-2">
      <span style={{ color: 'var(--text-dim)' }}>{label}</span>
      <span className="mono" style={{ color: strong ? 'var(--accent)' : 'var(--text)', fontWeight: strong ? 600 : 400 }}>{value}</span>
    </div>
  );
}

// ---------------- taper chart ----------------

function TaperChart({ sections, height }: { sections: TaperSection[]; height: number }) {
  if (sections.length < 2) {
    return (
      <div className="text-[11px]" style={{ color: 'var(--text-mute)', width: 120 }}>Not enough sections to draw the stem.</div>
    );
  }

  const W = 120, H = 170;
  const maxHag = Math.max(height, sections[sections.length - 1].hag, 0.01);
  const maxDia = Math.max(...sections.map(s => s.diameter), 0.001);
  const cx = W / 2;
  // Max diameter maps to ~⅓ of the chart width, centred, leaving margin
  // either side so the silhouette reads as a trunk, not a wall.
  const pxPerMeterDia = (W / 3) / maxDia;

  const yFor = (hag: number) => H - (hag / maxHag) * H;
  const xFor = (diameter: number, sign: 1 | -1) => cx + sign * (diameter / 2) * pxPerMeterDia;

  const leftPts = sections.map(s => `${xFor(s.diameter, -1).toFixed(1)},${yFor(s.hag).toFixed(1)}`);
  const rightPts = sections.map(s => `${xFor(s.diameter, 1).toFixed(1)},${yFor(s.hag).toFixed(1)}`);
  const silhouette = `${leftPts.join(' ')} ${[...rightPts].reverse().join(' ')}`;

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', flexShrink: 0 }} aria-label="the stem's outline from the profile">
      <polygon points={silhouette} fill="color-mix(in oklch, var(--accent) 16%, transparent)" stroke="none" />
      <polyline points={leftPts.join(' ')} fill="none" stroke="var(--accent)" strokeWidth={1} />
      <polyline points={rightPts.join(' ')} fill="none" stroke="var(--accent)" strokeWidth={1} />
      <line x1={cx} y1={0} x2={cx} y2={H} stroke="var(--line)" strokeWidth={0.6} strokeDasharray="2 2" />
      <text x={2} y={11} fill="var(--text-mute)" fontSize={10.5} fontFamily="monospace">{maxHag.toFixed(1)} m</text>
      <text x={2} y={H - 4} fill="var(--text-mute)" fontSize={10.5} fontFamily="monospace">Ø {(maxDia * 100).toFixed(0)} cm</text>
    </svg>
  );
}

// ---------------- bucking (apteeraus) table ----------------

function BuckingTable({ bucking, assortments, currency }: {
  bucking: TaperBucking; assortments: Assortment[]; currency: string;
}) {
  const rows = assortments.map(a => ({
    a,
    count: bucking.logs.filter(l => l.assortmentId === a.id).length,
    volume: bucking.perClass[a.id] ?? 0,
    revenue: bucking.revenuePerClass[a.id] ?? 0,
  }));
  const ROW = 'flex items-baseline justify-between gap-2 px-2.5 py-1 text-[11.5px]';
  return (
    <div className="rounded-md overflow-hidden" style={{ border: '1px solid var(--line)' }}>
      <div className="px-2.5 py-1.5 text-[12px] font-semibold" style={{ color: 'var(--text)', background: 'var(--wash-1)', borderBottom: '1px solid var(--line)' }}>
        Bucking (apteeraus)
      </div>
      {rows.length === 0 && (
        <div className={ROW} style={{ borderBottom: '1px solid var(--line)', color: 'var(--text-mute)' }}>
          No assortments — add one under Assortments.
        </div>
      )}
      {rows.map(({ a, count, volume, revenue }) => (
        <div key={a.id} className={ROW} style={{ borderBottom: '1px solid var(--line)', color: 'var(--text)' }}>
          <span style={{ color: a.colour }}>{a.name}</span>
          <span className="tabular-nums" style={{ color: 'var(--text-mute)' }}>
            {count} log{count === 1 ? '' : 's'}
            <span style={{ color: 'var(--text-dim)' }}> · </span>
            <span className="mono" style={{ color: 'var(--accent)' }}>{volume.toFixed(3)} m³</span>
            <span style={{ color: 'var(--text-dim)' }}> · </span>
            <span className="mono">{revenue.toFixed(0)}</span> {currency}
          </span>
        </div>
      ))}
      <div className={ROW}
        style={{ borderBottom: bucking.wasteVolume > 0 ? '1px solid var(--line)' : undefined, color: 'var(--text)' }}>
        <span className="font-semibold">Total merchantable</span>
        <span>
          <span className="mono" style={{ color: 'var(--accent)' }}>{bucking.loggedVolume.toFixed(3)} m³</span>
          <span style={{ color: 'var(--text-dim)' }}> · </span>
          <span className="mono">{bucking.totalRevenue.toFixed(0)}</span> {currency}
        </span>
      </div>
      {bucking.wasteVolume > 0 && (
        <div className={ROW} style={{ color: 'var(--text-mute)' }}
          title="The stump below the first cut and the measured stem above the last one">
          <span>Stump + top / waste</span>
          <span className="mono">{bucking.wasteVolume.toFixed(3)} m³</span>
        </div>
      )}
    </div>
  );
}

