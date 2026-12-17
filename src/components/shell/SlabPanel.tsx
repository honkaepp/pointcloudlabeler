// Cross-section slab — a movable plane the forester can drag through
// the cloud at any orientation. Horizontal default (DBH-band scrubbing)
// extends to:
//
//   • North-south vertical (normal = +east) — drag east-west, see a
//     stand cross-section showing the canopy layer at this longitude.
//   • East-west vertical (normal = +north) — drag north-south, mirror.
//   • Free direction (normal = compass bearing × tilt) — for stem
//     profiles along an inclined stem, the angle-of-view sweep over a
//     wind-bent crown, or a cut perpendicular to a hillside.
//
// Backed by `filters.planeSlab` so it stacks cleanly with isolate /
// XY clips / hide-unassigned, leaves the user's separate Z-range
// filter untouched, and never depends on a shader recompile.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import { useKeybindings, keySuffix, formatChord } from '../../state/keybindings';
import { useActionKeys, KEY_LAYER } from '../../state/keyLayers';
import { viewer, type Vec3 } from './viewToolsStore'; // The section view
import { sceneToWorld, toSceneXYZ } from '../../io/sceneAxes';
import { parseTerrainGrid, type TerrainGrid } from '../../three/terrainGrid';
import { describeSlabGround, slabGround, slabGroundSpot, type SlabGround } from './slabGround';
import { Lead, Note, Section, Segmented, Warn } from './panelUi';

/** The camera of a section view — parallel, looking along the
 *  slab's normal at `target` (world), far enough back that a `w` × `h`
 *  (world) face of the plot fills a view of `aspect`. Scene coordinates. */
export function sectionPose(
  target: [number, number, number], normal: [number, number, number], offset: [number, number, number],
  w: number, h: number, aspect: number, fovDeg = 45,
): { position: Vec3; target: Vec3 } {
  const half = Math.tan((fovDeg * Math.PI) / 360);
  const dist = (Math.max(h, w / Math.max(1e-6, aspect)) / (2 * half)) * 1.08;
  const t = toSceneXYZ(target[0] - offset[0], target[1] - offset[1], target[2] - offset[2]);
  const n = toSceneXYZ(normal[0], normal[1], normal[2]);
  const len = Math.hypot(n[0], n[1], n[2]) || 1;
  // Looking along the normal: the camera on its negative side. A view
  // straight down keeps north up (the camera a hair to the south).
  const vertical = Math.abs(n[1] / len) > 0.999;
  const position: Vec3 = vertical
    ? [t[0], t[1] + dist * Math.sign(n[1]), t[2] + dist * 1e-3]
    : [t[0] - (n[0] / len) * dist, t[1] - (n[1] / len) * dist, t[2] - (n[2] / len) * dist];
  return { position, target: t };
}

type Orientation = 'horizontal' | 'northSouth' | 'eastWest' | 'custom';

export default function SlabPanel() {
  const { octree, filters, setFilters, api, setDisplay, setWorldPicker } = useOctreeShell();

  const datasetBbox = octree?.meta.boundingBox;
  const xMin = datasetBbox?.min[0] ?? 0;
  const xMax = datasetBbox?.max[0] ?? 1;
  const yMin = datasetBbox?.min[1] ?? 0;
  const yMax = datasetBbox?.max[1] ?? 1;
  const zMin = datasetBbox?.min[2] ?? 0;
  const zMax = datasetBbox?.max[2] ?? 1;

  const [active, setActive] = useState(false);
  /** Orientation of the slab's normal. Horizontal slabs scrub Z; the
   *  two vertical orientations scrub Y / X; "custom" lets the user
   *  type a compass bearing + tilt. */
  const [orientation, setOrientation] = useState<Orientation>('horizontal');
  /** Position of the slab along its NORMAL (in metres). The meaning
   *  depends on orientation:
   *    horizontal  → Z elevation
   *    northSouth  → X (east) world coord
   *    eastWest    → Y (north) world coord
   *    custom      → distance along the chosen normal from the
   *                  dataset's XY centre at Z = (zMin + zMax) / 2 */
  const [pos, setPos] = useState((zMin + zMax) * 0.5);
  const [halfHeightCm, setHalfHeightCm] = useState(5);
  const [draping, setDraping] = useState<'absolute' | 'aboveGround'>('absolute');
  /** What "above ground" counts from — the ground model under one spot,
   *  or the lowest point when there is none (slabGround.ts). Null until
   *  it has been read. */
  const [ground, setGround] = useState<SlabGround | null>(null);
  const groundOffset = ground ? ground.z : null;
  const [pickingSpot, setPickingSpot] = useState(false);
  /** Compass bearing of the slab normal (deg, 0 = north, 90 = east).
   *  Only used when orientation === 'custom'. */
  const [customBearing, setCustomBearing] = useState(0);
  /** Tilt of the slab normal above horizontal (deg, 0 = horizontal,
   *  90 = straight up). Only used when orientation === 'custom'. */
  const [customTilt, setCustomTilt] = useState(0);

  // Re-anchor when the dataset changes.
  useEffect(() => {
    setOrientation('horizontal');
    setPos((zMin + zMax) * 0.5);
    setGround(null);
  }, [octree?.dir, zMin, zMax]);

  // The normal vector in WORLD coords + a sensible centre point. Both
  // are derived from orientation so the slab updates live when the
  // user toggles between presets.
  const { normal, centre } = useMemo<{ normal: [number, number, number]; centre: [number, number, number] }>(() => {
    const cx = (xMin + xMax) * 0.5;
    const cy = (yMin + yMax) * 0.5;
    const cz = (zMin + zMax) * 0.5;
    if (orientation === 'horizontal') {
      return { normal: [0, 0, 1], centre: [cx, cy, 0] };
    }
    if (orientation === 'northSouth') {
      // Slab plane runs north-south; its normal points east (+X).
      return { normal: [1, 0, 0], centre: [0, cy, cz] };
    }
    if (orientation === 'eastWest') {
      // Slab plane runs east-west; its normal points north (+Y).
      return { normal: [0, 1, 0], centre: [cx, 0, cz] };
    }
    // Custom — bearing + tilt define the normal.
    const az = (customBearing * Math.PI) / 180;
    const tl = (customTilt * Math.PI) / 180;
    // Compass bearing 0 = +Y (north), 90 = +X (east). Combined with
    // tilt above horizontal:
    //   nz = sin(tilt),  horizontal magnitude = cos(tilt)
    //   nx = sin(az) · cos(tilt),  ny = cos(az) · cos(tilt)
    const nz = Math.sin(tl);
    const nh = Math.cos(tl);
    const nx = Math.sin(az) * nh;
    const ny = Math.cos(az) * nh;
    return { normal: [nx, ny, nz], centre: [cx, cy, cz] };
  }, [orientation, xMin, xMax, yMin, yMax, zMin, zMax, customBearing, customTilt]);

  // World-coord anchor: the slab centre point translated along the
  // normal by `pos` (interpreted in the orientation-specific axis).
  const anchor = useMemo<[number, number, number]>(() => {
    // Only a horizontal slab is ever above ground: a vertical one's
    // position is an easting or a northing, which the ground's elevation
    // has nothing to add to.
    if (orientation === 'horizontal') {
      const offsetGround = draping === 'aboveGround' && groundOffset !== null ? groundOffset : 0;
      return [centre[0], centre[1], pos + offsetGround];
    }
    if (orientation === 'northSouth') {
      return [pos, centre[1], centre[2]];
    }
    if (orientation === 'eastWest') {
      return [centre[0], pos, centre[2]];
    }
    // Custom: walk `pos` along the normal from the centre.
    return [
      centre[0] + normal[0] * pos,
      centre[1] + normal[1] * pos,
      centre[2] + normal[2] * pos,
    ];
  }, [orientation, centre, pos, normal, draping, groundOffset]);

  // Roundtrip to the Filters state. Only the panel writes planeSlab;
  // closing the panel restores it to whatever it was before.
  const [savedSlab] = useState(filters.planeSlab);
  // Above ground with the ground not read yet: no slab until it is —
  // "1.30 m" counted from zero elevation would cut nothing, or the wrong
  // thing.
  const live = active && !(orientation === 'horizontal' && draping === 'aboveGround' && groundOffset === null);
  useEffect(() => {
    if (!live) {
      // Only clear our slab if it's still the one we wrote (so a
      // third-party panel that adopted planeSlab while we were inactive
      // won't be stomped).
      if (filters.planeSlab && Math.abs(filters.planeSlab.halfHeight - halfHeightCm * 0.01) < 1e-9) {
        setFilters({ planeSlab: null });
      }
      return;
    }
    setFilters({
      planeSlab: {
        anchor,
        normal,
        halfHeight: halfHeightCm * 0.01,
      },
    });
  }, [live, anchor, normal, halfHeightCm, filters.planeSlab, setFilters]);

  // Cleanup on unmount — restore whatever planeSlab was there when
  // the panel was first opened.
  useEffect(() => {
    return () => { setFilters({ planeSlab: savedSlab }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The ground model, read once per dataset: the class-2 surface the
  // height display and the Stems panel read too (the Rust side caches
  // it). null: the dataset has no ground classification — asked again
  // next time, since the ground may have been classified since.
  const terrainRef = useRef<{ dir: string; grid: TerrainGrid | null } | null>(null);
  const dirRef = useRef(octree?.dir);
  dirRef.current = octree?.dir;
  const loadGround = useCallback(async (dir: string): Promise<TerrainGrid | null> => {
    if (terrainRef.current?.dir === dir && terrainRef.current.grid) return terrainRef.current.grid;
    const d = (window as unknown as { desktop?: { octreeDtmGrid?: (dir: string, cell?: number) => Promise<ArrayBuffer> } }).desktop;
    let grid: TerrainGrid | null = null;
    try {
      grid = d?.octreeDtmGrid ? parseTerrainGrid(await d.octreeDtmGrid(dir, 0.5)) : null;
    } catch {
      grid = null; // no ground class in this cloud
    }
    terrainRef.current = { dir, grid };
    return grid;
  }, []);

  /** Count heights from the ground under `spot` — by default the centre
   *  of the view, where the stems being looked at usually are. */
  const sampleGround = useCallback(async (spot?: [number, number]) => {
    const dir = octree?.dir;
    if (!datasetBbox || !dir) return;
    let at = spot;
    if (!at) {
      const v = viewer();
      const t = v && octree ? sceneToWorld(v.getPose().target, octree.meta.offset as [number, number, number]) : null;
      at = slabGroundSpot(t ? [t[0], t[1]] : null, datasetBbox.min, datasetBbox.max);
    }
    const grid = await loadGround(dir);
    if (dirRef.current !== dir) return; // another dataset opened meanwhile
    setGround(slabGround(grid, at, datasetBbox.min[2]));
    setDraping('aboveGround');
  }, [datasetBbox, octree, loadGround]);

  // Pick the spot: the next click in the view. A stem cut by the slab is
  // a good click — the ground is read under it, not at the click's height.
  const pickingRef = useRef(false);
  pickingRef.current = pickingSpot;
  const pickSpot = useCallback(() => {
    if (pickingSpot) { setWorldPicker(null); setPickingSpot(false); return; }
    setPickingSpot(true);
    setWorldPicker(() => (hit: [number, number, number]) => {
      setWorldPicker(null);
      setPickingSpot(false);
      void sampleGround([hit[0], hit[1]]);
    });
  }, [pickingSpot, setWorldPicker, sampleGround]);
  useEffect(() => () => { if (pickingRef.current) setWorldPicker(null); }, [setWorldPicker]);
  const hagColumn = !!octree?.meta.extras?.some((e) => e.name.toLowerCase() === 'height_above_ground');

  const frameSlab = useCallback(() => {
    if (!api || !datasetBbox) return;
    const half = halfHeightCm * 0.01;
    if (orientation === 'horizontal') {
      api.frameBox(
        [datasetBbox.min[0], datasetBbox.min[1], anchor[2] - half],
        [datasetBbox.max[0], datasetBbox.max[1], anchor[2] + half],
      );
    } else if (orientation === 'northSouth') {
      api.frameBox(
        [anchor[0] - half, datasetBbox.min[1], datasetBbox.min[2]],
        [anchor[0] + half, datasetBbox.max[1], datasetBbox.max[2]],
      );
    } else if (orientation === 'eastWest') {
      api.frameBox(
        [datasetBbox.min[0], anchor[1] - half, datasetBbox.min[2]],
        [datasetBbox.max[0], anchor[1] + half, datasetBbox.max[2]],
      );
    } else {
      // Custom: frame the dataset bbox, the user navigates from there.
      api.frameBox(datasetBbox.min, datasetBbox.max);
    }
  }, [api, datasetBbox, halfHeightCm, orientation, anchor]);

  // The section view — a parallel camera looking along the slab,
  // the plot's face across it filling the view — and stepping the slab
  // through the plot one thickness at a time.
  const lookAlong = useCallback(() => {
    const v = viewer();
    if (!v || !octree) return;
    const aspect = v.canvas.clientWidth / Math.max(1, v.canvas.clientHeight);
    const cx = (xMin + xMax) * 0.5, cy = (yMin + yMax) * 0.5, cz = (zMin + zMax) * 0.5;
    const span = Math.max(xMax - xMin, yMax - yMin, zMax - zMin);
    let target: [number, number, number];
    let w: number, h: number;
    if (orientation === 'horizontal') { target = [cx, cy, anchor[2]]; w = xMax - xMin; h = yMax - yMin; }
    else if (orientation === 'northSouth') { target = [anchor[0], cy, cz]; w = yMax - yMin; h = zMax - zMin; }
    else if (orientation === 'eastWest') { target = [cx, anchor[1], cz]; w = xMax - xMin; h = zMax - zMin; }
    else { target = anchor; w = span; h = span; }
    setDisplay({ projection: 'ortho' });
    v.setPose(sectionPose(target, normal, octree.meta.offset as [number, number, number], w, h, aspect));
  }, [octree, xMin, xMax, yMin, yMax, zMin, zMax, orientation, anchor, normal, setDisplay]);

  const step = useCallback((dir: 1 | -1) => {
    const thickness = halfHeightCm * 0.02;
    setPos((p) => Math.min(sliderBoundsRef.current.max, Math.max(sliderBoundsRef.current.min, +(p + dir * thickness).toFixed(4))));
  }, [halfHeightCm]);

  // [ and ] (rebindable panel keys, state/keyLayers.ts) step the slab
  // while it is on (not while typing).
  const keys = useKeybindings();
  useActionKeys(active, {
    'slab.back': () => step(-1),
    'slab.forward': () => step(1),
  }, KEY_LAYER.panel);
  const stepKeys = [keys['slab.back'], keys['slab.forward']].filter(Boolean).map(formatChord).join(' and ');

  // Forestry presets (always horizontal — DBH-band is the workhorse).
  const presets = useMemo(() => [
    { label: 'DBH band (1.30 m ± 5 cm)', set: () => {
      if (groundOffset === null) void sampleGround();
      setOrientation('horizontal');
      setDraping('aboveGround'); setPos(1.30); setHalfHeightCm(5); setActive(true);
    } },
    { label: 'Stump (0 m ± 30 cm)', set: () => {
      if (groundOffset === null) void sampleGround();
      setOrientation('horizontal');
      setDraping('aboveGround'); setPos(0); setHalfHeightCm(30); setActive(true);
    } },
    { label: 'Mid-canopy (10 m ± 20 cm)', set: () => {
      if (groundOffset === null) void sampleGround();
      setOrientation('horizontal');
      setDraping('aboveGround'); setPos(10); setHalfHeightCm(20); setActive(true);
    } },
    { label: 'N–S vertical (mid-plot)', set: () => {
      setOrientation('northSouth'); setDraping('absolute');
      setPos((xMin + xMax) * 0.5); setHalfHeightCm(15); setActive(true);
    } },
    { label: 'E–W vertical (mid-plot)', set: () => {
      setOrientation('eastWest'); setDraping('absolute');
      setPos((yMin + yMax) * 0.5); setHalfHeightCm(15); setActive(true);
    } },
  ], [groundOffset, sampleGround, xMin, xMax, yMin, yMax]);

  // Slider bounds depend on which axis is being scrubbed.
  const sliderBounds = useMemo<{ min: number; max: number; unit: string; label: string }>(() => {
    if (orientation === 'horizontal') {
      const offsetGround = draping === 'aboveGround' && groundOffset !== null ? groundOffset : 0;
      if (draping === 'aboveGround' && groundOffset !== null) {
        // Below zero too: counted from one spot, the ground downhill of
        // it is lower than the spot.
        return { min: Math.min(0, zMin - groundOffset), max: zMax - groundOffset, unit: 'm', label: 'Height above ground' };
      }
      return { min: zMin - offsetGround, max: zMax - offsetGround, unit: 'm', label: 'Elevation (Z)' };
    }
    if (orientation === 'northSouth') return { min: xMin, max: xMax, unit: 'm', label: 'X (east)' };
    if (orientation === 'eastWest')   return { min: yMin, max: yMax, unit: 'm', label: 'Y (north)' };
    // Custom: ± half of the plot's diagonal.
    const diag = Math.hypot(xMax - xMin, yMax - yMin);
    return { min: -diag * 0.5, max: diag * 0.5, unit: 'm', label: 'Distance from the middle' };
  }, [orientation, draping, groundOffset, xMin, xMax, yMin, yMax, zMin, zMax]);
  const sliderBoundsRef = useRef(sliderBounds);
  sliderBoundsRef.current = sliderBounds;

  return (
    // No minimum width: the panel that hosts this sets it (a 400 px
    // minimum plus the padding once overflowed it — the frame button at
    // the right edge was cut in half).
    <div className="flex flex-col gap-3">
      <Lead>
        Shows only the points in a thin slab through the cloud — a breast-height band, a canopy layer, a profile across
        the stand. The rest is hidden, not deleted.
      </Lead>

      {/* On/off */}
      <div className="flex items-center gap-1.5">
        <button
          className={`btn ${active ? '' : 'btn-primary'} !h-9 flex-1 justify-center text-[12.5px] font-semibold`}
          onClick={() => setActive(a => !a)}
          data-active={active}
          aria-pressed={active}
          title={active ? 'Take the slab away and show the whole cloud' : 'Show only the points in the slab'}
        >
          {active ? 'Slab on — click to hide it' : 'Show the slab'}
        </button>
        <button className="btn !h-9 !px-3 text-[13px]"
          onClick={frameSlab} disabled={!active || !api}
          title="Fly the camera so the slab fills the view">↗</button>
      </div>

      <Section title="1 · Place the slab">
        {/* Presets: one click sets everything and shows the slab */}
        <div className="flex flex-col gap-1">
          <span className="text-[12px]" style={{ color: 'var(--text)' }}>Presets</span>
          <div className="flex flex-wrap gap-1">
            {presets.map(p => (
              <button key={p.label} className="text-[11.5px] px-2 py-1 rounded-md whitespace-nowrap" onClick={p.set}
                style={{ border: '1px solid var(--line)', color: 'var(--text-dim)' }} title={`${p.label}: set it and show the slab`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Orientation */}
        <div className="flex flex-col gap-1">
          <span className="text-[12px]" style={{ color: 'var(--text)' }}>Orientation</span>
          <Segmented value={orientation} onChange={setOrientation} label="Orientation" options={[
            { v: 'horizontal', label: 'Horizontal', title: 'A level slab, moved up and down' },
            { v: 'northSouth', label: 'N–S vertical', title: 'A vertical slab running north–south, moved east and west' },
            { v: 'eastWest', label: 'E–W vertical', title: 'A vertical slab running east–west, moved north and south' },
            { v: 'custom', label: 'Custom', title: 'A slab facing a bearing, tilted' },
          ]} />
          <Note>
            {orientation === 'horizontal' && 'Level: move it up and down for breast-height bands, stumps and canopy layers.'}
            {orientation === 'northSouth' && 'Runs north–south: move it east and west for a profile across the stand.'}
            {orientation === 'eastWest' && 'Runs east–west: move it north and south for a profile across the stand.'}
            {orientation === 'custom' && 'Faces a compass bearing, tilted from level: for a section across a leaning stem or along a slope.'}
          </Note>
        </div>

        {/* Custom-orientation bearing + tilt */}
        {orientation === 'custom' && (
          <>
            <Slider label="Bearing" value={`${customBearing}°`} hint="The way the slab faces, clockwise from north.">
              <input type="range" min={0} max={360} step={5} aria-label="Bearing"
                value={customBearing} onChange={(e) => setCustomBearing(parseFloat(e.target.value))} className="w-full" />
            </Slider>
            <Slider label="Tilt" value={`${customTilt}°`} hint={`Up from level. Facing (${normal[0].toFixed(2)}, ${normal[1].toFixed(2)}, ${normal[2].toFixed(2)}).`}>
              <input type="range" min={-90} max={90} step={5} aria-label="Tilt"
                value={customTilt} onChange={(e) => setCustomTilt(parseFloat(e.target.value))} className="w-full" />
            </Slider>
          </>
        )}

        {/* Heights (horizontal only — vertical slabs are always absolute) */}
        {orientation === 'horizontal' && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px]" style={{ color: 'var(--text)' }}>Heights</span>
            <Segmented value={draping} label="Heights" onChange={(d) => {
              if (d === 'aboveGround' && groundOffset === null) void sampleGround();
              setDraping(d);
            }} options={[
              { v: 'absolute', label: 'Absolute Z', title: 'The position is an elevation' },
              { v: 'aboveGround', label: 'Above ground', title: 'The position is a height above the ground model under one spot' },
            ]} />
            {draping === 'absolute'
              ? <Note>The position is elevation. This dataset runs from {zMin.toFixed(2)} to {zMax.toFixed(2)} m.</Note>
              : ground !== null
                ? (ground.from === 'lowest' ? <Warn>{describeSlabGround(ground)}</Warn> : <Note>{describeSlabGround(ground)}</Note>)
                : <Note>Reading the ground model…</Note>}
            {draping === 'aboveGround' && ground !== null && (
              <div className="flex items-center gap-1.5">
                <button className="btn !h-8 text-[12px] flex-1 justify-center" onClick={() => void sampleGround()}
                  title={ground.from === 'lowest'
                    ? 'Read the ground model again — after classifying the ground in Terrain'
                    : 'Count the heights from the ground under the centre of the view'}>
                  Ground at view centre
                </button>
                {ground.from !== 'lowest' && (
                  <button className="btn !h-8 text-[12px] flex-1 justify-center" onClick={pickSpot}
                    data-active={pickingSpot}
                    title="Click a point in the view — a stem cut by the slab, say — and count the heights from the ground under it">
                    {pickingSpot ? 'Click a spot · cancel' : 'Pick a spot'}
                  </button>
                )}
              </div>
            )}
            {draping === 'aboveGround' && hagColumn && (
              <Note>
                For a band that follows the ground everywhere, keep 1.25–1.35 of this dataset&rsquo;s height_above_ground
                column in Filters → More filters instead of a level slab.
              </Note>
            )}
          </div>
        )}

        {/* Position + half-height */}
        <Slider label={sliderBounds.label} value={`${pos.toFixed(2)} ${sliderBounds.unit}`}>
          <input type="range" aria-label={sliderBounds.label}
            min={sliderBounds.min} max={sliderBounds.max} step={0.05}
            value={pos} onChange={(e) => setPos(parseFloat(e.target.value))}
            className="w-full" />
        </Slider>
        <Slider label="Half-height" value={`± ${halfHeightCm} cm · ${(halfHeightCm * 2).toFixed(0)} cm thick`}>
          <input type="range" aria-label="Half-height"
            min={1} max={200} step={1}
            value={halfHeightCm} onChange={(e) => setHalfHeightCm(parseInt(e.target.value, 10))}
            className="w-full" />
        </Slider>
      </Section>

      {/* The section view and stepping */}
      <Section title="2 · Look along it">
        <div className="flex items-center gap-1.5">
          <button className="btn !h-8 text-[12px] flex-1 justify-center" onClick={lookAlong} disabled={!active}
            title={`A parallel (orthographic) view straight along the slab: the cross-section at true scale, as a profile window shows it. Step it through the plot with ◀ ▶${stepKeys ? ` or ${stepKeys}` : ''}.`}>
            Section view
          </button>
          <button className="btn !h-8 !px-3 text-[12px]" onClick={() => step(-1)} disabled={!active} title={`Move the slab back one thickness${keySuffix(keys['slab.back'])}`}>◀</button>
          <button className="btn !h-8 !px-3 text-[12px]" onClick={() => step(1)} disabled={!active} title={`Move the slab on one thickness${keySuffix(keys['slab.forward'])}`}>▶</button>
        </div>
        <Note>
          The camera looks straight along the slab in a parallel view, so the section is at true scale. ◀ ▶
          {stepKeys ? ` (or ${stepKeys})` : ''} step the slab through the plot by its own thickness.
        </Note>
      </Section>
    </div>
  );
}

/** A slider with its name and its value above it, and a line under it. */
function Slider({ label, value, hint, children }: { label: string; value: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12px]" style={{ color: 'var(--text)' }}>{label}</span>
        <span className="tnum text-[11.5px]" style={{ color: 'var(--text-dim)' }}>{value}</span>
      </div>
      {children}
      {hint && <Note>{hint}</Note>}
    </div>
  );
}
