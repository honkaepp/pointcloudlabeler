// Co-registration parameters — the numbers the panel used to hold as
// literals at its call sites.
//
// Every default here is what the code shipped with, and most of them
// are the scanner vendor's own registration defaults (see
// commands/coregister.rs for which transferred and which deliberately
// did not). Defaults are the point: a forester
// should be able to run this without touching anything. But a plot with
// 3 cm-thick undergrowth, a scanner at a different range, or a stand
// where the ground is the only usable plane is not the plot these
// numbers were chosen on, and there was no way to say so from the UI.
//
// Values are text, parsed once when a run builds its payload — see
// NumberField for why a number in state cannot be typed into.

import { useState } from 'react';
import { parseCount, parseNum } from '../NumberField';
import { Disclosure, LinkBtn } from '../shell/panelUi';

export const COREG_DEFAULTS = {
  // --- Sphere targets (detection) ---
  sphRMin: '0.05',
  sphRMax: '0.20',
  sphRmseRelMax: '0.10',
  sphMinClusterPoints: '30',
  sphVoxelSize: '0.20',
  // --- Sphere targets (RANSAC matching across a pair) ---
  sphRadiusTol: '0.01',
  sphInlierTol: '0.05',
  sphIterations: '500',
  // --- Plane patches (extraction) ---
  plVoxelSize: '0.50',          // the vendor's voxelExtractor.voxelSize
  plPlanarityMax: '0.015',      // ours — not the vendor's planeThreshold
  plMinVoxelPoints: '16',       // ours — the vendor's 5 is a full-density count
  plNormalAngleTolDeg: '10',    // ours — the vendor splits this into two merges
  plMinPatchPoints: '200',      // ours — density again
  plMaxStdDev: '0.03',          // the vendor's planeExtractor.maxStdDev
  plMinSize: '0.125',           // the vendor's planeExtractor.minSize
  plMaxSize: '0',               // 0 = no ceiling; the vendor's 5 m deletes a 6 m ground plane
  // --- Plane patches (matching) ---
  pmMaxPlanarity: '0.01',
  pmMinExtent: '0.125',         // the vendor's planeExtractor.minSize
  pmNormalAngleTolDeg: '2.5',   // the vendor's planeMatcher.maxAngleDifference
  pmCentroidDistTol: '0.25',    // the vendor's planeMatcher.maxDistance
  pmIterations: '500',
  pmSamplesPerPair: '4',
  // --- Multi-Station Adjustment ---
  msaMaxIters: '1000',          // the vendor's lsqFitter.maxIterations
  msaLambdaInit: '1e-4',
  msaRmseEps: '1e-6',           // the vendor's lsqFitter.tolerance
  msaPreserveRollPitch: true,   // the vendor's lsqFitterPlanes.preserveRollAndPitch
  // --- ICP ---
  icpSamplePoints: '60000',
};

export type CoregParams = typeof COREG_DEFAULTS;

/** The parsed payloads each backend command wants. Parsing happens
 *  here, once per run, so a half-typed field falls back to its default
 *  visibly at submit instead of on every keystroke. */
export function coregPayload(p: CoregParams) {
  return {
    sphereDetect: {
      rMin: parseNum(p.sphRMin, 0.05),
      rMax: parseNum(p.sphRMax, 0.20),
      rmseRelMax: parseNum(p.sphRmseRelMax, 0.10),
      minClusterPoints: parseCount(p.sphMinClusterPoints, 30),
      voxelSize: parseNum(p.sphVoxelSize, 0.20),
    },
    sphereMatch: {
      radiusTol: parseNum(p.sphRadiusTol, 0.01),
      inlierTol: parseNum(p.sphInlierTol, 0.05),
      iterations: parseCount(p.sphIterations, 500),
    },
    planeExtract: {
      voxelSize: parseNum(p.plVoxelSize, 0.50),
      planarityMax: parseNum(p.plPlanarityMax, 0.015),
      minVoxelPoints: parseCount(p.plMinVoxelPoints, 16),
      normalAngleTolDeg: parseNum(p.plNormalAngleTolDeg, 10),
      minPatchPoints: parseCount(p.plMinPatchPoints, 200),
      maxStdDev: parseNum(p.plMaxStdDev, 0.03),
      minSize: parseNum(p.plMinSize, 0.125),
      // 0 is a real value here (no ceiling), so the floor is 0.
      maxSize: Math.max(0, parseNum(p.plMaxSize, 0)),
    },
    planeMatch: {
      maxPlanarity: parseNum(p.pmMaxPlanarity, 0.01),
      minExtent: parseNum(p.pmMinExtent, 0.125),
      normalAngleTolDeg: parseNum(p.pmNormalAngleTolDeg, 2.5),
      centroidDistTol: parseNum(p.pmCentroidDistTol, 0.25),
      iterations: parseCount(p.pmIterations, 500),
      samplesPerPair: parseCount(p.pmSamplesPerPair, 4),
    },
    msa: {
      maxIters: parseCount(p.msaMaxIters, 1000),
      lambdaInit: parseNum(p.msaLambdaInit, 1e-4),
      rmseEps: parseNum(p.msaRmseEps, 1e-6),
      preserveRollPitch: p.msaPreserveRollPitch,
    },
    icpSamplePoints: parseCount(p.icpSamplePoints, 60000),
  };
}

interface Props {
  p: CoregParams;
  setP: (p: CoregParams) => void;
}

export default function CoregisterParams({ p, setP }: Props) {
  const [open, setOpen] = useState(false);
  const set = (k: keyof CoregParams) => (v: string) => setP({ ...p, [k]: v });
  const changed = (Object.keys(COREG_DEFAULTS) as (keyof CoregParams)[])
    .filter(k => p[k] !== COREG_DEFAULTS[k]).length;

  return (
    <Disclosure title="More options — target detection, matching and adjustment" open={open} setOpen={setOpen}
      summary={changed === 0 ? 'as recommended' : `${changed} changed`}>
      <div className="text-[11px]" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>
        Every threshold the steps above use. The defaults are the scanner vendor's own where the quantity transfers, and
        are meant to be used untouched; a plot with thick undergrowth, a scanner at another range, or a stand whose only
        usable plane is the ground may need others.
        {changed > 0 && <> <LinkBtn onClick={() => setP({ ...COREG_DEFAULTS })}>Reset to the defaults</LinkBtn></>}
      </div>
      <Group label="Sphere targets — detection">
        <Row>
          <Field label="r min (m)" value={p.sphRMin} onChange={set('sphRMin')} title="Smallest sphere radius accepted. The common targets are 7.5 and 14.5 cm." />
          <Field label="r max (m)" value={p.sphRMax} onChange={set('sphRMax')} />
          <Field label="RMSE / r" value={p.sphRmseRelMax} onChange={set('sphRmseRelMax')} title="Max sphere-fit RMSE as a fraction of the radius." />
        </Row>
        <Row>
          <Field label="min cluster pts" value={p.sphMinClusterPoints} onChange={set('sphMinClusterPoints')} />
          <Field label="voxel (m)" value={p.sphVoxelSize} onChange={set('sphVoxelSize')} title="Candidate search cell — roughly the target diameter." />
        </Row>
      </Group>

      <Group label="Sphere targets — matching">
        <Row>
          <Field label="radius tol (m)" value={p.sphRadiusTol} onChange={set('sphRadiusTol')} title="Two spheres can only pair if their radii agree this closely. The default sits well inside the 7 cm gap between the two common sizes." />
          <Field label="inlier tol (m)" value={p.sphInlierTol} onChange={set('sphInlierTol')} />
          <Field label="RANSAC iters" value={p.sphIterations} onChange={set('sphIterations')} />
        </Row>
      </Group>

      <Group label="Plane patches — extraction">
        <Row>
          <Field label="voxel (m)" value={p.plVoxelSize} onChange={set('plVoxelSize')} title="the vendor's voxelExtractor.voxelSize = 0.50 m." />
          <Field label="planarity max" value={p.plPlanarityMax} onChange={set('plPlanarityMax')} title="λ_min / Σλ per voxel. Ours, NOT the vendor's planeThreshold — a different ratio of different quantities." />
          <Field label="min pts / voxel" value={p.plMinVoxelPoints} onChange={set('plMinVoxelPoints')} title="Ours: the vendor's 5 counts points at full scan density, and this runs on a 200 k subsample." />
        </Row>
        <Row>
          <Field label="grow angle (°)" value={p.plNormalAngleTolDeg} onChange={set('plNormalAngleTolDeg')} title="Region-growing tolerance between neighbouring voxels. Ours: the vendor splits this into two merge stages." />
          <Field label="min pts / patch" value={p.plMinPatchPoints} onChange={set('plMinPatchPoints')} />
          <Field label="max std dev (m)" value={p.plMaxStdDev} onChange={set('plMaxStdDev')} title="the vendor's planeExtractor.maxStdDev = 0.03 m. Catches two parallel surfaces merged into one patch, which the eigenvalue ratio cannot." />
        </Row>
        <Row>
          <Field label="min size (m)" value={p.plMinSize} onChange={set('plMinSize')} title="the vendor's planeExtractor.minSize = 0.125 m, on the longer side of the patch." />
          <Field label="max size (m, 0 = none)" value={p.plMaxSize} onChange={set('plMaxSize')} title="The vendor's 5 m bounds the pieces its extractor cuts a surface INTO; ours grows one patch per surface, so a ceiling deletes a 6 m ground plane instead of splitting it. Default off." />
        </Row>
      </Group>

      <Group label="Plane patches — matching">
        <Row>
          <Field label="max planarity" value={p.pmMaxPlanarity} onChange={set('pmMaxPlanarity')} />
          <Field label="min extent (m)" value={p.pmMinExtent} onChange={set('pmMinExtent')} title="On the patch's diagonal, unlike the extractor's min size." />
          <Field label="angle tol (°)" value={p.pmNormalAngleTolDeg} onChange={set('pmNormalAngleTolDeg')} title="the vendor's planeMatcher.maxAngleDifference = 2.5°." />
        </Row>
        <Row>
          <Field label="dist tol (m)" value={p.pmCentroidDistTol} onChange={set('pmCentroidDistTol')} title="the vendor's planeMatcher.maxDistance = 0.25 m. Tighter than the pose error a registration starts from rejects the matches it is meant to find." />
          <Field label="RANSAC iters" value={p.pmIterations} onChange={set('pmIterations')} />
          <Field label="samples / pair" value={p.pmSamplesPerPair} onChange={set('pmSamplesPerPair')} />
        </Row>
      </Group>

      <Group label="Adjustment (MSA) + ICP">
        <Row>
          <Field label="max iters" value={p.msaMaxIters} onChange={set('msaMaxIters')} title="the vendor's lsqFitter.maxIterations = 1000. A cap: the RMSE test normally stops it far sooner." />
          <Field label="λ initial" value={p.msaLambdaInit} onChange={set('msaLambdaInit')} title="Levenberg-Marquardt damping at the first step." />
          <Field label="RMSE ε" value={p.msaRmseEps} onChange={set('msaRmseEps')} title="the vendor's lsqFitter.tolerance = 1e-6." />
        </Row>
        <Row>
          <Field label="ICP sample pts" value={p.icpSamplePoints} onChange={set('icpSamplePoints')} title="Points sampled per cloud for the ICP fit. Higher is slower, not necessarily better." />
        </Row>
      </Group>
    </Disclosure>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12px] font-semibold" style={{ color: 'var(--text-dim)' }}>{label}</span>
      {children}
    </div>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-3 gap-2 items-end">{children}</div>;
}

/** A threshold kept as text — see NumberField for why — with its name
 *  above it at a size that can be read. */
function Field({ label, value, onChange, title }: { label: string; value: string; onChange: (v: string) => void; title?: string }) {
  return (
    <label className="flex flex-col gap-1 min-w-0" title={title}>
      <span className="text-[11px] truncate" style={{ color: 'var(--text-mute)' }}>{label}</span>
      <input
        className="mono text-[12px] py-1 px-1.5 rounded-md outline-none w-full"
        style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)' }}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        inputMode="decimal"
      />
    </label>
  );
}
