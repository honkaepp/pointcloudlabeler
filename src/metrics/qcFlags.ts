// Per-tree QC (quality-control) anomaly flagging — the shared engine
// behind both the QC panel and Tree Review's flag badges. Robust
// population statistics (median + MAD, less sensitive to a few bad
// trees than mean + sd) over the cached per-tree metrics, plus a few
// QSM-derived checks when a QSM cache is present. Pure + side-effect
// free so any panel can call it; thresholds tuned for typical
// boreal-plot distributions with per-flag rationale inline.

import type { TreeMetric, TreeQsm } from '../persistence/octreeReader';
import { median, mad } from './stats';

export type Severity = 'critical' | 'warning' | 'info';

/** Which check produced a flag. Stable and machine-readable, unlike the
 *  prose in `reason`: the panel filters by it, the CSV carries it, and
 *  the tests assert on it — so rewording a message for a human cannot
 *  break either. */
export type FlagCode =
  | 'no-dbh'
  | 'dbh-implausible'
  | 'crown-large'
  | 'crown-small'
  | 'slenderness'
  | 'height-high'
  | 'height-low'
  | 'few-points'
  | 'qsm-coverage'
  | 'qsm-completeness'
  | 'qsm-volume'
  | 'hd-curve'
  | 'qsm-note';

/** Short label per check, for the panel's filter chips. */
export const FLAG_LABEL: Record<FlagCode, string> = {
  'no-dbh': 'no DBH fit',
  'dbh-implausible': 'DBH not a stem',
  'crown-large': 'crown too big',
  'crown-small': 'crown too small',
  'slenderness': 'slenderness',
  'height-high': 'tall outlier',
  'height-low': 'short outlier',
  'few-points': 'few points',
  'qsm-coverage': 'QSM coverage',
  'qsm-completeness': 'QSM gaps',
  'qsm-volume': 'QSM volume',
  'hd-curve': 'height–DBH curve',
  'qsm-note': 'QSM log',
};

export interface Flag {
  treeId: number;
  /** Which check fired. */
  code: FlagCode;
  /** Sort key — higher = more severe. */
  severity: Severity;
  /** Human-readable reason; lists show this verbatim. */
  reason: string;
  /** What the user should do about it. */
  hint: string;
  /** Bbox to frame on the viewport (optional — null if unknown). */
  bbox?: [[number, number, number], [number, number, number]];
}

export const SEV_RANK: Record<Severity, number> = { critical: 3, warning: 2, info: 1 };
/** As the UI paints a severity. CSS variables, not literals: a pale
 *  pink that reads on the dark surface is barely there on the white one,
 *  so the theme picks the pair (see styles/globals.css). A figure has no
 *  stylesheet to resolve them against and carries its own — see
 *  figures/panelSvg severityColor. */
export const SEV_COLOR: Record<Severity, string> = {
  critical: 'var(--sev-critical)',
  warning: 'var(--sev-warning)',
  info: 'var(--sev-info)',
};

// 1.4826 * MAD ≈ 1σ for normally-distributed data — the standard scale
// factor for MAD → robust σ.
const robustSigma = (m: number) => 1.4826 * m;

/** Compute every anomaly flag for the tree population. `qsm` / `bboxes`
 *  are optional — pass null to skip the QSM-derived checks or to leave
 *  flags without a fly-to bbox. Returns flags sorted severity-desc, then
 *  tree id. */
/** How far above the plot median a value sits, and whether that counts.
 *
 *  Normally the σ test: more than three robust standard deviations
 *  above the median. But σ is derived from the MAD, and a plot whose
 *  values are all EXACTLY equal has σ = 0 — at which point the σ test
 *  can never fire, however extreme the outlier. That is not
 *  hypothetical: it happens on synthetic data, on a heavily voxel-
 *  downsampled plot, and on any plot small enough that more than half
 *  the trees share a value.
 *
 *  With no spread to measure against, fall back to a ratio: three times
 *  the median is not a tree that happens to be large, it is two trees
 *  fused. The fallback applies ONLY when σ is zero, so on every real
 *  plot the behaviour is exactly the σ test as before.
 *
 *  `z` comes back null on that fallback path, and the caller MUST NOT
 *  print a σ figure then. It used to: the message was built as
 *  `(v − med) / sig` regardless, so every flag raised by the fallback
 *  read "Infinityσ above plot median" — the one path the fallback
 *  exists to serve was the one path whose output was nonsense.
 */
interface Excess { out: boolean; z: number | null; ratio: number }

function farAbove(v: number, med: number, sig: number): Excess {
  const ratio = med > 0 ? v / med : NaN;
  if (sig > 0) {
    const z = (v - med) / sig;
    return { out: z > 3, z, ratio };
  }
  return { out: med > 0 && v > med * 3, z: null, ratio };
}

/** The comparison as a phrase, because the two branches do not take the
 *  same preposition: "3.2σ above the plot median" reads, "4.1× above the
 *  plot median" does not, and "4.1× the plot median" is what you want
 *  there. Returning just the figure and gluing a fixed word onto it
 *  gets one of the two wrong every time. */
function excessText(e: Excess): string {
  return e.z !== null ? `${e.z.toFixed(1)}σ above` : `${e.ratio.toFixed(1)}×`;
}

/** The plot's own height–DBH curve — Näslund's
 *  h = 1.3 + d² / (b0 + b1·d)², d in cm — fitted to its trees by least
 *  squares on the linear form d / √(h − 1.3) = b0 + b1·d, then once more
 *  without the residuals beyond 2.5 robust σ (the trees the check is
 *  looking for must not bend the curve). Null under 15 trees. A curve of
 *  the plot itself needs no species or region: it is what the rest of the
 *  stand does. Same as ops/qc.rs's hd_curve. */
export function hdCurve(metrics: TreeMetric[]): [number, number] | null {
  const pairs: [number, number][] = metrics
    .filter(t => Number.isFinite(t.dbh) && t.dbh > 0 && Number.isFinite(t.height) && t.height > 1.8)
    .map(t => { const d = t.dbh * 100; return [d, d / Math.sqrt(t.height - 1.3)]; });
  if (pairs.length < 15) return null;
  const fit = (p: [number, number][]): [number, number] | null => {
    const n = p.length;
    const md = p.reduce((a, q) => a + q[0], 0) / n;
    const my = p.reduce((a, q) => a + q[1], 0) / n;
    let sxx = 0, sxy = 0;
    for (const q of p) { sxx += (q[0] - md) * (q[0] - md); sxy += (q[0] - md) * (q[1] - my); }
    if (sxx <= 0) return null;
    const b1 = sxy / sxx;
    return [my - b1 * md, b1];
  };
  const first = fit(pairs);
  if (!first) return null;
  const res = pairs.map(([d, y]) => y - (first[0] + first[1] * d));
  const rMed = median(res);
  const rSig = robustSigma(mad(res, rMed));
  const kept = rSig > 0 ? pairs.filter((_, i) => Math.abs(res[i] - rMed) <= 2.5 * rSig) : pairs;
  if (kept.length < 10) return null;
  const c = fit(kept);
  if (!c || c[0] <= 0) return null;
  return c;
}

/** The DBH (cm) the curve gives a tree of height `h`, where defined. */
export function hdExpected(curve: [number, number], h: number): number | null {
  if (!(h > 1.8)) return null;
  const s = Math.sqrt(h - 1.3);
  const den = 1 - curve[1] * s;
  if (den <= 0.05) return null;
  return curve[0] * s / den;
}

export function computeQcFlags(
  metrics: TreeMetric[] | null,
  qsm: Map<number, TreeQsm> | null,
  bboxes: Map<number, { min: [number, number, number]; max: [number, number, number] }> | null,
): Flag[] {
  if (!metrics || metrics.length === 0) return [];
  const out: Flag[] = [];

  const finite = (sel: (t: TreeMetric) => number) =>
    metrics.filter(t => Number.isFinite(sel(t))).map(sel);

  const heightVals = finite(t => t.height);
  const dbhVals = finite(t => t.dbh);
  const crownVals = finite(t => t.crownArea);
  const countVals = finite(t => t.count);

  const hMed = median(heightVals); const hSig = robustSigma(mad(heightVals, hMed));
  const dMed = median(dbhVals);     const dSig = robustSigma(mad(dbhVals, dMed));
  const cMed = median(crownVals);   const cSig = robustSigma(mad(crownVals, cMed));
  const nMed = median(countVals);

  // vSig lazily computed once — only when a QSM cache exists.
  let vMed = NaN, vSig = 0;
  if (qsm) {
    const vols = [...qsm.values()].map(x => x.stemVolume).filter(Number.isFinite);
    vMed = median(vols);
    vSig = robustSigma(mad(vols, vMed));
  }

  const curve = hdCurve(metrics);

  for (const t of metrics) {
    const bbox = bboxes?.get(t.treeId);
    const box = bbox ? [bbox.min, bbox.max] as [[number, number, number], [number, number, number]] : undefined;

    // (1) Stemless tree — DBH fit failed, or what it found at breast
    // height cannot be a stem and was left out (mergeStemFits).
    // Critical: every downstream per-tree metric (biomass, volume,
    // basal area) depends on DBH.
    if (!Number.isFinite(t.dbh)) {
      const d = t.dbhSource === 'rejected' ? t.dbhRejected : undefined;
      if (d !== undefined && Number.isFinite(d)) {
        out.push({
          treeId: t.treeId, code: 'dbh-implausible', severity: 'critical', bbox: box,
          reason: `A breast-height circle of ${(d * 100).toFixed(0)} cm is not a stem: ${(d * 100 / t.height).toFixed(1)} cm per metre of a ${t.height.toFixed(1)} m tree, under a ${t.crownDiameter.toFixed(1)} m crown`,
          hint: 'The band at 1.3 m holds branches, a shrub or several stems, so its circle is left out of every diameter and basal-area figure, and a stem model whose breast-height diameter fails the same test out of every volume. Look at the tree in Tree review: split it if it is several trees, or take its tree id away if it is not a tree.',
        });
      } else {
        out.push({
          treeId: t.treeId, code: 'no-dbh', severity: 'critical', bbox: box,
          reason: 'No DBH fit',
          hint: 'Breast-height band missed the stem. Run RANSAC stem fit or check whether the trunk is visible at 1.3 m above ground.',
        });
      }
    }

    // (2) Under-segmented — crown area far above the plot median. Two
    // fused trees.
    const crownExcess = Number.isFinite(t.crownArea) ? farAbove(t.crownArea, cMed, cSig) : null;
    if (crownExcess?.out) {
      out.push({
        treeId: t.treeId, code: 'crown-large', severity: 'warning', bbox: box,
        reason: `Crown area ${t.crownArea.toFixed(1)} m² is ${excessText(crownExcess)} the plot median (${cMed.toFixed(1)} m²)`,
        hint: 'Likely two trees fused into one. Isolate this tree, lasso the half to peel off, and press Split off lassoed points → new tree in Tree review.',
      });
    }

    // (3) Over-segmented — tiny crown + low point count → a fragment.
    if (Number.isFinite(t.crownArea) && t.crownArea < cMed * 0.15 && Number.isFinite(t.count) && t.count < nMed * 0.10) {
      out.push({
        treeId: t.treeId, code: 'crown-small', severity: 'warning', bbox: box,
        reason: `Crown area ${t.crownArea.toFixed(1)} m² and only ${t.count.toLocaleString()} points`,
        hint: 'Likely a fragment of a neighbouring crown. Merge it into the right tree.',
      });
    }

    // (4) Slenderness (DBH/H) outside the typical range — usually the
    // DBH fit caught a branch, or the height includes leaf scatter.
    // No σ gate here, deliberately. This is an ABSOLUTE range check —
    // 0.3 to 4.0 cm of diameter per metre of height covers every real
    // tree, and a stem outside it is a bad fit whatever the rest of the
    // plot looks like. It used to be gated on `dSig > 0 && hSig > 0`
    // like the outlier tests are, which silently switched it off on any
    // plot with no DBH spread: a 2 m-thick 20 m "tree" went unflagged
    // because its NEIGHBOURS were all the same size as each other.
    if (Number.isFinite(t.dbh) && Number.isFinite(t.height) && t.dbh > 0 && t.height > 0) {
      const ratio = (t.dbh * 100) / t.height; // cm per m
      if (ratio < 0.3 || ratio > 4.0) {
        out.push({
          treeId: t.treeId, code: 'slenderness', severity: 'warning', bbox: box,
          reason: `Slenderness DBH/H = ${ratio.toFixed(2)} cm/m is outside the typical 0.3–4.0 range`,
          hint: 'Height–DBH mismatch usually means the DBH fit caught a branch instead of the stem, or the height includes leaf scatter above the canopy. Recompute or check by eye.',
        });
      }
    }

    // (5) Height outlier — info-only (some plots have real emergents).
    if (Number.isFinite(t.height) && hSig > 0) {
      // Kept σ-gated: unlike a fused crown, a "tall tree" has no
      // ratio at which it stops being plausible, so there is nothing
      // sensible to fall back to when the plot has no spread.
      const z = (t.height - hMed) / hSig;
      if (z > 4.0) {
        out.push({
          treeId: t.treeId, code: 'height-high', severity: 'info', bbox: box,
          reason: `Height ${t.height.toFixed(1)} m is ${z.toFixed(1)}σ above plot median (${hMed.toFixed(1)} m)`,
          hint: 'Real emergent tree, or the height captured a stray noise point in the crown. Inspect.',
        });
      } else if (z < -3.0 && t.height < 3.0) {
        out.push({
          treeId: t.treeId, code: 'height-low', severity: 'info', bbox: box,
          reason: `Height ${t.height.toFixed(1)} m well below plot median (${hMed.toFixed(1)} m)`,
          hint: 'May be a shrub or seedling rather than a tree. Consider raising the min-tree-height threshold.',
        });
      }
    }

    // (6) Few points — sparse tree, statistics unreliable. Info.
    if (Number.isFinite(t.count) && nMed > 0 && t.count < nMed * 0.05) {
      out.push({
        treeId: t.treeId, code: 'few-points', severity: 'info', bbox: box,
        reason: `Only ${t.count.toLocaleString()} points (median ${nMed.toLocaleString()})`,
        hint: 'Tree may be partially occluded or beyond effective scan range. Metrics will be noisier than usual.',
      });
    }

    // (10) PointCloudLabeler: a diameter far off the plot's height–DBH curve.
    if (curve && Number.isFinite(t.dbh) && t.dbh > 0 && Number.isFinite(t.height)) {
      const dExp = hdExpected(curve, t.height);
      if (dExp !== null) {
        const d = t.dbh * 100;
        const ratio = d / dExp;
        if (ratio > 1.6 || ratio < 0.6) {
          out.push({
            treeId: t.treeId, code: 'hd-curve', severity: 'warning', bbox: box,
            reason: `DBH ${d.toFixed(1)} cm is ${ratio.toFixed(2)}× what the plot's height–DBH curve gives a ${t.height.toFixed(1)} m tree (${dExp.toFixed(1)} cm)`,
            hint: 'A diameter far off the curve the rest of the stand follows: the stem fit caught a branch, a neighbour or a buttress, or the height is wrong (a broken top, a crown merged in). Check the stem by eye.',
          });
        }
      }
    }

    // --- QSM-derived checks (when a QSM cache exists) ---
    const q = qsm?.get(t.treeId);
    if (q) {
      // (11) PointCloudLabeler: what the QSM fit itself warns about.
      for (const n of (q.notes ?? []).filter(n => n.severity === 'warning')) {
        out.push({ treeId: t.treeId, code: 'qsm-note', severity: 'warning', bbox: box, reason: n.text, hint: n.hint });
      }
      // (7) Low angular coverage — stem seen from one side only.
      if (q.confidence < 0.50) {
        out.push({
          treeId: t.treeId, code: 'qsm-coverage', severity: 'warning', bbox: box,
          reason: `QSM angular coverage ${(q.confidence * 100).toFixed(0)} % — stem seen from one side only`,
          hint: 'Add a scan position on the missing side before relying on volume / biomass for this tree.',
        });
      }
      // (8) Low height-completeness — large gaps in the slice fit.
      if (q.completeness < 0.50) {
        out.push({
          treeId: t.treeId, code: 'qsm-completeness', severity: 'warning', bbox: box,
          reason: `QSM height completeness ${(q.completeness * 100).toFixed(0)} % — ${q.rejectedSlices} of ${q.acceptedSlices + q.rejectedSlices} slices rejected`,
          hint: 'Stem partially occluded or noisy mid-canopy. Volume CI will be wide; consider re-scanning.',
        });
      }
      // (9) Outlier per-tree stem volume — > 4σ above population median.
      if (vSig > 0) {
        const z = (q.stemVolume - vMed) / vSig;
        if (z > 4.0) {
          out.push({
            treeId: t.treeId, code: 'qsm-volume', severity: 'warning', bbox: box,
            reason: `Stem volume ${q.stemVolume.toFixed(2)} m³ is ${z.toFixed(1)}σ above plot median (${vMed.toFixed(2)} m³)`,
            hint: 'Likely a runaway slice radius: a branch, a neighbour or noise in a stem slice. Click the tree\'s row in the Metrics tab to see its taper, fix the segmentation in Tree review if a neighbour is in it, then re-run the QSM — a higher Min points / slice or a larger Slice height makes each slice\'s circle rest on more points.',
          });
        }
      }
    }
  }

  out.sort((a, b) => SEV_RANK[b.severity] - SEV_RANK[a.severity] || a.treeId - b.treeId);
  return out;
}

/** Worst severity per tree, for a compact one-glyph badge. */
export function worstByTree(flags: Flag[]): Map<number, Severity> {
  const m = new Map<number, Severity>();
  for (const f of flags) {
    const cur = m.get(f.treeId);
    if (!cur || SEV_RANK[f.severity] > SEV_RANK[cur]) m.set(f.treeId, f.severity);
  }
  return m;
}
