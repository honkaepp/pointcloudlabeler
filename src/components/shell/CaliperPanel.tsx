// Virtual caliper — click a stem at any height, get its diameter.
//
// The forester clicks "Pick a point on a stem", then clicks the rendered
// stem in the viewport. The viewport's world-picker hook captures
// the click's world XYZ; the panel calls the backend's
// `octree_virtual_caliper`, which streams the cloud, collects every
// point inside a horizontal slab at the clicked Z plus a horizontal
// cylinder around the clicked XY, fits a Kåsa circle to the XY
// projection, and returns diameter + RMSE + the same 12-sector
// angular-coverage confidence the QSM uses.
//
// Compared to the auto-DBH (octree_tree_metrics): on-demand, at any
// height the forester wants, no tree segmentation required, with an
// immediate confidence figure on every reading.

import { useCallback, useEffect, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import { panelScope, usePanelState } from './panelSession';
import { csvNum, csvBlob } from '../../io/csv';
import { saveCsvFile } from '../../io/saveDownload';
import { Disclosure, Err, Lead, LinkBtn, Note } from './panelUi';
import { PickButton, Slider } from './measureUi';

interface Desktop {
  octreeVirtualCaliper?: (
    octreeDir: string,
    clickX: number, clickY: number, clickZ: number,
    slabHalfHeight?: number, searchRadius?: number,
  ) => Promise<CaliperMeasurement>;
}

interface CaliperMeasurement {
  centerX: number;
  centerY: number;
  z: number;
  radius: number;
  rmse: number;
  coverage: number;
  /** Points the circle fit actually used. */
  pointCount: number;
  /** Points dropped as strays before it — a twig, a leaf or a
   *  neighbouring stem that fell inside the search cylinder. Worth
   *  seeing: a high count next to a plausible diameter means the click
   *  caught more than the stem. */
  rejectedCount: number;
  slabZMin: number;
  slabZMax: number;
}

interface Measurement extends CaliperMeasurement {
  id: number;
  /** Original click point so the user can re-fit at a different
   *  slab / radius without re-clicking. */
  clickX: number;
  clickY: number;
  clickZ: number;
  note?: string;
}

export default function CaliperPanel() {
  const { octree, setWorldPicker } = useOctreeShell();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  const [slabHalfCm, setSlabHalfCm] = useState(5);   // slab half-height (cm)
  const [searchCm, setSearchCm] = useState(50);      // horizontal radius (cm)
  const [picking, setPicking] = useState(false);
  // The readings outlive the panel: closing it and opening it again on
  // the same dataset shows them again (see panelSession.ts).
  const kept = panelScope('caliper', octree?.dir);
  const [error, setError] = usePanelState<string | null>(kept, 'error', null);
  const [measurements, setMeasurements] = usePanelState<Measurement[]>(kept, 'measurements', []);
  const [busy, setBusy] = useState(false);

  // Take a measurement at the given world XYZ — wired both to the
  // viewport's pick callback and to the "redo this reading" button on
  // each row.
  const measureAt = useCallback(async (x: number, y: number, z: number) => {
    if (!desktop?.octreeVirtualCaliper || !octree?.dir) return;
    setBusy(true); setError(null);
    try {
      const m = await desktop.octreeVirtualCaliper(
        octree.dir, x, y, z,
        slabHalfCm * 0.01, searchCm * 0.01,
      );
      setMeasurements(prev => [
        { ...m, id: Date.now(), clickX: x, clickY: y, clickZ: z },
        ...prev,
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [desktop, octree?.dir, slabHalfCm, searchCm]);

  // Arm the picker — the viewport routes the next click here. After
  // one pick the callback clears itself; this matches the "single
  // shot" UX the forester expects.
  const armPicker = useCallback(() => {
    setError(null);
    setPicking(true);
    setWorldPicker(() => (hit: [number, number, number]) => {
      setWorldPicker(null);
      setPicking(false);
      void measureAt(hit[0], hit[1], hit[2]);
    });
  }, [measureAt, setWorldPicker]);

  // Cleanup the picker on unmount or if the user cancels.
  useEffect(() => {
    return () => { setWorldPicker(null); };
  }, [setWorldPicker]);
  const cancelPick = useCallback(() => {
    setWorldPicker(null);
    setPicking(false);
  }, [setWorldPicker]);

  const removeOne = useCallback((id: number) => {
    setMeasurements(prev => prev.filter(m => m.id !== id));
  }, []);
  const reFit = useCallback((m: Measurement) => {
    void measureAt(m.clickX, m.clickY, m.clickZ);
    setMeasurements(prev => prev.filter(x => x.id !== m.id));
  }, [measureAt]);

  // CSV export — column names mirror the auto-DBH CSV (DBH in cm,
  // height in m above the reading's slab — keep it simple).
  const exportCsv = useCallback(() => {
    if (measurements.length === 0) return;
    const rows = ['idx,z_m,diameter_cm,radius_m,rmse_mm,coverage,n_points,n_rejected,center_x,center_y'];
    measurements.forEach((m, i) => {
      rows.push([
        i + 1,
        csvNum(m.z, 3),
        csvNum(m.radius * 200, 2),
        csvNum(m.radius, 4),
        csvNum(m.rmse * 1000, 2),
        csvNum(m.coverage, 3),
        m.pointCount, m.rejectedCount,
        csvNum(m.centerX, 3),
        csvNum(m.centerY, 3),
      ].join(','));
    });
    void saveCsvFile(rows, 'caliper-measurements.csv');
  }, [measurements]);

  const canPick = !!desktop?.octreeVirtualCaliper && !!octree?.dir;
  const [more, setMore] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Click a stem at any height and read its diameter there, from a circle fitted to a thin slice of points. Needs
        no segmentation and no ground.
      </Lead>
      {!canPick && !busy && <Err>{octree?.dir ? 'This needs the desktop build.' : 'Open a dataset first.'}</Err>}

      <Slider label="Search radius" value={searchCm} min={5} max={250} step={5} unit="cm" disabled={busy}
        onChange={(v) => setSearchCm(Math.round(v))}
        hint={`How far from the click points are taken: stems up to about ${(searchCm * 2 - 5).toFixed(0)} cm across. Narrow it when a neighbour or a branch is caught.`} />
      <Disclosure title="More options" open={more} setOpen={setMore}
        summary={slabHalfCm !== 5 ? `slice ${slabHalfCm * 2} cm` : 'as recommended'}>
        <Slider label="Slice thickness" value={slabHalfCm} min={1} max={50} step={1} unit="cm" disabled={busy}
          valueText={`${slabHalfCm * 2} cm`} onChange={(v) => setSlabHalfCm(Math.round(v))}
          hint="The slice at the clicked height the circle is fitted to: half of it above the click, half below." />
      </Disclosure>

      <PickButton picking={picking} busy={busy} disabled={!canPick} onPick={armPicker} onCancel={cancelPick}
        label="Pick a point on a stem" pickingLabel="Click the stem at the height to read…" busyLabel="Fitting…"
        title="Then click a stem in the view, at the height you want its diameter" />
      {error && <Err>{error}</Err>}

      {measurements.length > 0 ? (
        <div className="rounded-md overflow-hidden" style={{ border: '1px solid var(--line)' }}>
          <div className="px-2.5 py-1.5 flex items-center justify-between gap-2"
            style={{ background: 'var(--wash-1)', borderBottom: '1px solid var(--line)' }}>
            <span className="text-[12px] font-semibold" style={{ color: 'var(--text)' }}>Readings ({measurements.length})</span>
            <LinkBtn onClick={exportCsv} title="caliper-measurements.csv, every reading">Save as CSV</LinkBtn>
          </div>
          <div className="max-h-[320px] overflow-y-auto scroll-thin">
            {measurements.map((m) => (
              <MeasurementRow key={m.id} m={m} onRemove={() => removeOne(m.id)} onReFit={() => reFit(m)} />
            ))}
          </div>
        </div>
      ) : !picking && (
        <Note>
          Each reading comes with its coverage: the share of twelve directions around the stem that have points — 100 %
          when the stem was seen all round, about 50 % from one side only. The row&rsquo;s edge is green from 83 %,
          yellow from 50 %, red below.
        </Note>
      )}
    </div>
  );
}

function MeasurementRow({ m, onRemove, onReFit }: { m: Measurement; onRemove: () => void; onReFit: () => void }) {
  const diaCm = m.radius * 200;
  const rmseMm = m.rmse * 1000;
  const coverageColor =
    m.coverage >= 0.83 ? '#67d391' :
    m.coverage >= 0.5  ? '#e6c068' : '#e0817b';
  return (
    <div className="flex flex-col gap-0.5 px-2.5 py-1.5"
      style={{ borderBottom: '1px solid var(--line)', borderLeft: `3px solid ${coverageColor}` }}>
      <div className="flex items-baseline gap-2">
        <span className="mono text-[13px] font-semibold" style={{ color: 'var(--accent)' }}>
          Ø {diaCm.toFixed(1)} cm
        </span>
        <span className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
          at z <span className="mono">{m.z.toFixed(2)} m</span>
        </span>
        <span className="flex-1" />
        <button className="btn !h-6 !px-2 text-[11px]" onClick={onReFit} title="Fit this reading again with the settings above, without clicking again">↻</button>
        <button className="btn !h-6 !px-2 text-[11px]" onClick={onRemove} title="Remove this reading">✕</button>
      </div>
      <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-mute)' }}>
        fit error {rmseMm.toFixed(1)} mm
        <span style={{ color: 'var(--text-dim)' }}> · </span>
        coverage <span style={{ color: coverageColor }}>{(m.coverage * 100).toFixed(0)} %</span>
        <span style={{ color: 'var(--text-dim)' }}> · </span>
        {m.pointCount.toLocaleString()} points
        <span style={{ color: 'var(--text-dim)' }}> · </span>
        {/* The strays dropped before the fit — the CSV's n_rejected. A
            count near or above n means the click caught more than the
            stem (a twig, a neighbour): narrow the radius and re-fit. */}
        <span
          style={{ color: m.rejectedCount > 0 && m.rejectedCount >= m.pointCount * 0.5 ? '#e6c068' : undefined }}
          title="Points dropped as strays before the fit (n_rejected in the CSV): a twig, a leaf or a neighbouring stem inside the search radius"
        >
          rejected {m.rejectedCount.toLocaleString()}
        </span>
      </div>
    </div>
  );
}
