// Which runs each page of the site shows, with a sentence on what was
// done and the figures read from the runs' outputs (compose.ts). The
// command-line pages get their examples from the same runs, by the
// operation each ran (compose.ts).

type Out = (key: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface PageSpec {
  id: string;
  data: string;
  intro?: string;
  /** The kept runs (steps.ts keys) the page shows, in order. */
  runs: string[];
  /** Runs it reads figures from but does not show. */
  hide?: string[];
  maxLines?: number;
  results?: (out: Out) => Array<[string, string]>;
}

const sp = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.round(n).toLocaleString('en-GB').replace(/,/g, ' ') : '—');
const f1 = (n: unknown, unit = '') => (typeof n === 'number' && Number.isFinite(n) ? `${n.toFixed(1)}${unit ? ` ${unit}` : ''}` : '—');
const f2 = (n: unknown, unit = '') => (typeof n === 'number' && Number.isFinite(n) ? `${n.toFixed(2)}${unit ? ` ${unit}` : ''}` : '—');
/** An uncertainty, to the figure that is not zero. */
const pm = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? (Math.abs(n) < 0.01 ? n.toFixed(3) : n.toFixed(2)) : '—');
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
const finite = (xs: unknown[]) => xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b);

export const TLS = 'Evo plot 1001 · terrestrial scan, 2021 · 438 million points · its published segmentation (65 labelled trees)';
export const AUTO = 'Evo plot 1001 · terrestrial scan, 2021, thinned to one point per 2 cm (7.5 million points)';
export const ALS = 'Evo plot 1001 · helicopter-borne scan, 2023 · 5.1 million points';
const ALS_AUTO = 'Evo plot 1001 · helicopter-borne scan, 2023, its trees found by the airborne segmentation';
export const BOTH = 'Evo plot 1001 · terrestrial scan, 2021, and helicopter-borne scan, 2023';

/** Said where a volume comes from the stem models. */
const STEM_MODELS = 'Two things shape the stem volumes. Seven stem models — of the low objects, and of one tree whose breast-height band missed the stem — have a breast-height diameter no stem has, and are left out of every volume: the 21.2 m³ they would have added, 8.7 m³ of it on one 13 m object. And the 57 models kept all stop short of the treetops, below 80 % of the tree\'s height: in a scan from the ground the crowns hide the upper stems, so the volumes here are too low.';

/** Said where a figure would lean on the plot's low objects. */
const LOW_OBJECTS = 'The published segmentation labels some low, bushy objects as trees too. Nine of them, 3–13 m tall, have a circle 0.6–2.9 m across at breast height under a 2–3 m crown: no stem is both that thick for its height and that wide for its crown, so they get no diameter and no basal area, and [QC flags](help:qc) marks them critical, *DBH not a stem*. [Tree review](help:review) is where to correct them.';

export const PAGES: PageSpec[] = [
  {
    id: 'opening-data', data: BOTH,
    intro: 'A new project for the plot, then its two published files: the terrestrial scan (a 1.1 GB LAZ file) with the tree segmentation it was published with — its `tree_id` column — and the helicopter-borne scan two years later.',
    runs: ['project-create', 'import-tls', 'import-als'],
    results: (o) => [
      ['Terrestrial scan', `${sp(o('import-tls')?.pointCount)} points in ${sp(o('import-tls')?.tileCount)} octree files`],
      ['Tree ids found in it', o('import-tls')?.treeIdRange ? `${o('import-tls').treeIdRange[0]} – ${o('import-tls').treeIdRange[1]}` : '—'],
      ['Helicopter-borne scan', `${sp(o('import-als')?.pointCount)} points`],
    ],
  },
  {
    id: 'projects', data: BOTH,
    intro: 'A project made from the command line: a folder with its project file, in the ETRS-TM35FIN coordinate system the plot\'s files are in.',
    runs: ['project-create'],
  },
  {
    id: 'command-line', data: TLS,
    intro: 'What a dataset holds, asked from a terminal: every operation prints its result as JSON, here the terrestrial scan\'s header — its columns, its extent and how its octree is laid out.',
    runs: ['info-tls'],
    maxLines: 28,
    results: (o) => {
      const m = o('info-tls')?.metadata ?? {};
      const b = m.boundingBox ?? { min: [0, 0, 0], max: [0, 0, 0] };
      return [
        ['Points', sp(m.pointCount)],
        ['Columns', (m.attributes ?? []).map((a: { name: string }) => `\`${a.name}\``).join(', ')],
        ['Extent', `${f1(b.max[0] - b.min[0])} × ${f1(b.max[1] - b.min[1])} × ${f1(b.max[2] - b.min[2], 'm')}`],
      ];
    },
  },
  {
    id: 'ground', data: TLS,
    intro: 'The ground found with the morphological filter (PMF) at its defaults; the terrain models made from it; and a height-above-ground column for every point.',
    runs: ['ground-tls', 'terrain-tls', 'normalize-tls'],
    results: (o) => [
      ['Ground points', `${sp(o('ground-tls')?.points)} (${Math.round((o('ground-tls')?.points / 438346169) * 100)} % of the scan)`],
      ['Ground (DTM) from – to', `${f1(o('terrain-tls')?.dtmMin)} – ${f1(o('terrain-tls')?.dtmMax, 'm')} above sea level`],
      ['Highest canopy (CHM)', f1(o('terrain-tls')?.chmMax, 'm')],
      ['Terrain models', `${o('terrain-tls')?.cols} × ${o('terrain-tls')?.rows} cells of ${f2(o('terrain-tls')?.cellSize, 'm')}`],
      ['Heights above ground', `${f2(o('normalize-tls')?.min)} – ${f1(o('normalize-tls')?.max, 'm')}`],
    ],
  },
  {
    id: 'survey', data: TLS,
    intro: 'Contour lines of the plot\'s ground model every 0.5 m, written as GeoJSON and DXF.',
    runs: ['contours-tls'],
    results: (o) => [
      ['Contour levels', sp(o('contours-tls')?.levels)],
      ['Lines, in all', f1(o('contours-tls')?.lengthM, 'm')],
      ['Ground from – to', `${f1(o('contours-tls')?.minZ)} – ${f1(o('contours-tls')?.maxZ, 'm')}`],
    ],
  },
  {
    id: 'segment', data: `${AUTO}; ${ALS}`,
    intro: 'The thinned terrestrial scan, its published tree ids replaced by what **Stems to trees** finds at its defaults; and the helicopter-borne scan segmented by the two airborne methods, **Top-down** (Li 2012) and **Crowns from canopy**. The forest pass finds every tree in the scan, also the saplings and the trees outside the plot the published segmentation leaves out — it marks those at the edge and the understory.',
    runs: ['thin-auto', 'ground-auto', 'forest-auto', 'li2012-als', 'chm-als'],
    results: (o) => {
      const r = o('forest-auto') ?? {};
      const wood = (r.stemPoints ?? 0) + (r.branchPoints ?? 0);
      return [
        ['Stems to trees: trees', `${sp(r.treeCount)} (${sp(r.edgeTrees)} at the edge of the data, ${sp(r.understoryTrees)} understory)`],
        ['Stems to trees: stems found · fitted with a circle', `${sp(r.seeds)} · ${sp((r.seeds ?? 0) - (r.seedsWithoutCircle ?? 0))}`],
        ['Stems to trees: wood share', `${Math.round((wood / Math.max(1, wood + (r.leafPoints ?? 0))) * 100)} %`],
        ['Stems to trees: time', `${f1(r.seconds, 's')}`],
        ['Top-down (Li 2012), airborne: trees', sp(o('li2012-als')?.treeCount)],
        ['Crowns from canopy, airborne: trees', sp(o('chm-als')?.treeCount)],
      ];
    },
  },
  {
    id: 'inventory-module', data: TLS,
    intro: `The stand of the published segmentation summed up in the tab: every tree measured afresh, then the figures a forester reports. ${LOW_OBJECTS}`,
    runs: [],
  },
  {
    id: 'metrics-module', data: TLS,
    intro: `Every tree of the published segmentation measured — height, the diameter at breast height (DBH), basal area and crown — the diameters refined by a RANSAC circle fit along each stem, and the stems modelled (QSM) for their volume and biomass. ${LOW_OBJECTS} ${STEM_MODELS}`,
    runs: ['trees-tls', 'stems-tls', 'qsm-tls', 'biomass-tls'],
    maxLines: 30,
    results: (o) => {
      const t: Array<Record<string, number>> = o('trees-tls') ?? [];
      const tall = t.filter((x) => x.treeId > 0 && x.height > 15);
      const dbh = finite(tall.map((x) => x.dbh * 100));
      const h = finite(tall.map((x) => x.height));
      const src = (k: string, withDbh: boolean) => t.filter((x) => (x.dbhSource as unknown as string) === k && (typeof x.dbh === 'number') === withDbh).length;
      const bio = o('biomass-tls')?.totals ?? {};
      const left: Array<Record<string, number>> = o('qsm-tls')?.rejected ?? [];
      const leftVol = left.reduce((a, r) => a + (r.stemVolume ?? 0), 0);
      return [
        ['Trees measured', sp(t.filter((x) => x.treeId > 0).length)],
        ['DBH: RANSAC · algebraic · not a stem · no fit', `${sp(src('stemFit', true))} · ${sp(src('metrics', true))} · ${sp(src('rejected', false))} · ${sp(src('metrics', false))}`],
        ['Trees taller than 15 m: DBH, median (range)', `${f1(median(dbh))} cm (${f1(dbh[0])} – ${f1(dbh[dbh.length - 1])} cm)`],
        ['… height, median (range)', `${f1(median(h))} m (${f1(h[0])} – ${f1(h[h.length - 1])} m)`],
        ['Stem volume (QSM)', `${f1(o('qsm-tls')?.totalStemVolume)} ± ${pm(o('qsm-tls')?.totalStemVolumeStd)} m³ over ${sp(o('qsm-tls')?.trees?.length)} stems`],
        ['Stem models left out: not a stem', `${sp(left.length)}, ${f1(leftVol, 'm³')} they would have added`],
        ['Biomass · carbon (as Scots pine)', `${f1((bio.biomass ?? NaN) / 1000)} t ± ${f1((bio.biomassStd ?? NaN) / 1000)} · ${f1((bio.carbon ?? NaN) / 1000)} t`],
      ];
    },
  },
  {
    id: 'stems', data: TLS,
    intro: 'The command line\'s counterpart of the panel\'s calipers: a RANSAC circle fitted along every stem, where the breast-height band holds one. The widest circle (69 cm) is on a 13 m object under a 3 m crown — not a stem — and the measurements turn it down (see [the Metrics tab](help:metrics-module)).',
    runs: ['stems-tls'],
    maxLines: 24,
    results: (o) => {
      const s: Array<Record<string, number>> = o('stems-tls') ?? [];
      const ok = s.filter((x) => typeof x.dbh === 'number');
      const d = finite(ok.map((x) => x.dbh * 100));
      const rmse = finite(ok.map((x) => x.rmse * 100));
      return [
        ['Stems fitted', `${sp(ok.length)} of ${sp(s.length)}`],
        ['DBH, median (range)', `${f1(median(d))} cm (${f1(d[0])} – ${f1(d[d.length - 1])} cm)`],
        ['Circle fit error, median', `${f2(median(rmse))} cm`],
      ];
    },
  },
  {
    id: 'taper', data: TLS,
    intro: `Every stem of the plot modelled as a stack of fitted circles (the stem\'s taper), its volume with a 95 % interval. ${STEM_MODELS}`,
    runs: ['qsm-tls'],
    maxLines: 30,
    results: (o) => {
      const q = o('qsm-tls') ?? {};
      return [
        ['Stems modelled · left out, not a stem', `${sp(q.trees?.length)} · ${sp(q.rejected?.length)}`],
        ['Stem volume, the stems modelled', `${f1(q.totalStemVolume)} ± ${pm(q.totalStemVolumeStd)} m³`],
        ['Slice height · fewest points a slice', `${f2(q.sliceHeight, 'm')} · ${sp(q.minPointsPerSlice)}`],
      ];
    },
  },
  {
    id: 'plotbound', data: TLS,
    intro: `A circular plot boundary fitted to the stems, and the per-hectare figures inside it, trees on the boundary counted by the share of their crown inside. ${LOW_OBJECTS} ${STEM_MODELS}`,
    runs: ['plot-tls'],
    maxLines: 30,
    results: (o) => {
      const p = o('plot-tls') ?? {};
      return [
        ['Boundary', `circle of ${f1(p.boundary?.radius, 'm')} radius, ${f2(p.areaHa, 'ha')}`],
        ['Trees inside · on the boundary', `${sp(p.nFullyIn)} · ${sp(p.nPartial)}`],
        ['Stems per hectare', sp(p.stemsPerHa)],
        ['Stem volume per hectare (QSM)', f1(p.stemVolumePerHa, 'm³/ha')],
        ['Basal area per hectare', f1(p.basalAreaPerHa, 'm²/ha')],
      ];
    },
  },
  {
    id: 'qc', data: TLS,
    intro: 'Every tree of the published segmentation measured, then checked against the rest of the plot and against its stem model. The critical ones come first: the nine low objects whose breast-height circle is not a stem, and five trees the band missed.',
    runs: ['qc-tls'],
    results: (o) => {
      const r = o('qc-tls') ?? {};
      const codes = new Map<string, number>();
      for (const f of r.flags ?? []) codes.set(`${f.severity}: ${f.code}`, (codes.get(`${f.severity}: ${f.code}`) ?? 0) + 1);
      return [
        ['Trees checked · flagged', `${sp(r.treeCount)} · ${sp(r.flaggedTrees)}`],
        ['Critical · warning · info', `${sp(r.critical)} · ${sp(r.warnings)} · ${sp(r.info)}`],
        ...[...codes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]): [string, string] => [k, sp(v)]),
      ];
    },
  },
  {
    id: 'pointqc', data: TLS,
    intro: 'Every point of every tree checked with the panel\'s defaults: isolated points found by their neighbours within a radius that grows with height, and the verdicts written into a `point_quality` column. The trees together hold 234 million points, more than the 4 GB the check may gather at once, so it ran in batches of trees, the trees of a batch side by side on every core: 2½ minutes, 3.4 GB at most. Two stages had nothing to work on in this scan, and the output says why: its intensity is 0 on every point, so the reflectance band could tell none apart, and it has no scan-position column, so the wind stage stood down.',
    runs: ['pointqc-tls'],
    maxLines: 30,
    results: (o) => {
      const q = o('pointqc-tls') ?? {};
      return [
        ['Trees · points checked', `${sp(q.trees?.length)} · ${sp(q.nEvaluated)}`],
        ['Isolated points removed', `${sp(q.nRemovedOutlier)} (${((q.nRemovedOutlier / Math.max(1, q.nEvaluated)) * 100).toFixed(2)} %)`],
        ['Removed by reflectance · by wind', `${sp(q.nRemovedReflectance)} · ${sp(q.nRemovedWind)}`],
        ['Written to', `the \`${q.columnWritten}\` column`],
      ];
    },
  },
  {
    id: 'density', data: ALS,
    intro: 'The height statistics of the airborne returns over the plot, and the same as twelve maps of 2 m cells.',
    runs: ['density-als'],
    results: (o) => {
      const d = o('density-als') ?? {};
      return [
        ['Returns above 0.2 m', sp(d.plotCount)],
        ['Mean height · standard deviation', `${f1(d.plotMean, 'm')} · ${f1(d.plotSd, 'm')}`],
        ['Height percentiles 25 · 50 · 75 · 90 · 95', `${f1(d.plotP25)} · ${f1(d.plotP50)} · ${f1(d.plotP75)} · ${f1(d.plotP90)} · ${f1(d.plotP95, 'm')}`],
        ['Canopy cover (first returns above 2 m)', `${Math.round((d.plotCanopyCover ?? NaN) * 100)} %`],
        ['Maps', `${d.cols} × ${d.rows} cells of ${f1(d.cellSize, 'm')}`],
      ];
    },
  },
  {
    id: 'thinning', data: TLS,
    intro: `A low thinning to 18 m²/ha planned at the defaults: strip roads 20 m apart, then the smallest and suppressed trees first. The 14 trees with no diameter — the nine low objects whose breast-height circle is not a stem, and five the band missed — are left out of the plan; the rest stand at 22 m²/ha, and the plan takes out the trees in the roads and a few small ones.`,
    runs: ['thinning-tls'],
    maxLines: 30,
    results: (o) => {
      const t = o('thinning-tls') ?? {};
      return [
        ['Basal area before · target', `${f1(t.baBefore)} · ${f1(t.targetBaPerHa, 'm²/ha')}`],
        ['Trees taken out · kept · without a diameter', `${sp(t.nSelected)} · ${sp(t.nKept)} · ${sp(t.nNoDbh)}`],
        ['Volume out · its value', `${f1(t.volRemoved, 'm³')} · ${sp(t.revenue)} ${t.currency ?? ''}`],
      ];
    },
  },
  {
    id: 'bucking', data: TLS,
    intro: `Every modelled stem cut into logs by the default Nordic assortments — sawlog, pulpwood and energy wood, each with its lengths, smallest top diameter and price. ${STEM_MODELS} The panel warns of the short models above its totals.`,
    runs: ['bucking-tls'],
    maxLines: 30,
    results: (o) => {
      const b = o('bucking-tls')?.totals ?? {};
      const cur = o('bucking-tls')?.currency ?? '€';
      return [
        ['Sawlog', `${f1(b.perClass?.saw, 'm³')} · ${sp(b.revenuePerClass?.saw)} ${cur}`],
        ['Pulpwood', `${f1(b.perClass?.pulp, 'm³')} · ${sp(b.revenuePerClass?.pulp)} ${cur}`],
        ['Energy wood', `${f1(b.perClass?.energy, 'm³')} · ${sp(b.revenuePerClass?.energy)} ${cur}`],
        ['Left over (tops, stumps)', f1(b.waste, 'm³')],
        ['In all', `${f1(b.totalVol, 'm³')} · ${sp(b.totalRev)} ${cur}`],
      ];
    },
  },
  {
    id: 'tst', data: BOTH,
    intro: 'The published segmentation of the 2021 terrestrial scan carried to the 2023 helicopter-borne scan: every reference tree modelled as a skeleton of points 2 cm apart, then every point of the target near a skeleton given that tree\'s id. Points far from every skeleton — the ground, and the trees outside the published plot — stay unlabelled.',
    runs: ['skeletons-tls', 'transfer-als'],
    results: (o) => {
      const s = o('skeletons-tls') ?? {};
      const t = o('transfer-als') ?? {};
      return [
        ['Skeletons', `${sp(s.treeCount)} trees, ${sp(s.pointCount)} points`],
        ['Target points labelled', `${sp(t.transferredCount)} of ${sp(t.targetEligibleCount)} above the ground`],
        ['… as stem · as branch', `${sp(t.stemCount)} · ${sp(t.branchCount)}`],
        ['Left unlabelled', sp(t.unclassifiedCount)],
      ];
    },
  },
  {
    id: 'register', data: `Evo plot 1001 · terrestrial scan, 2021, its published segmentation; ${ALS_AUTO}`,
    intro: 'How far the helicopter-borne scan sits from the terrestrial one, from the trees: the 65 reference skeletons matched to the stems and crowns of the airborne scan, first coarsely and then finely, east, north and a turn about the vertical. The two scans agree to a few centimetres, so the target needs no moving; the offset is kept beside it.',
    runs: ['align-als'],
    results: (o) => {
      const a = o('align-als') ?? {};
      const cm = (v: number) => (v * 100).toFixed(1);
      return [
        ['Trees matched', `${sp(a.matchedTrees)} of ${sp(a.treeCount)}`],
        ['Offset east · north', `${cm(a.dx)} · ${cm(a.dy)} cm`],
        ['Turn about the vertical', `${f2((a.theta * 180) / Math.PI)}°`],
        ['Fit error (RMSE)', `${cm(a.rmse)} cm`],
      ];
    },
  },
  {
    id: 'finereg', data: BOTH,
    intro: 'How far the helicopter-borne scan sits from the terrestrial one, in all six degrees of freedom: a point-to-plane fit from coarse to fine, with standard errors from the residuals and from blocks of the plot left out in turn. Here the two agree to a few centimetres, so nothing needs moving.',
    runs: ['register-als'],
    maxLines: 30,
    results: (o) => {
      const r = o('register-als') ?? {};
      const rep = typeof r.report === 'string' ? JSON.parse(r.report) : r.report ?? {};
      const cm = (v: number) => (v * 100).toFixed(1);
      const tr: number[] = rep.translation ?? [];
      const se: number[] = rep.translationStdErrBlocks ?? [];
      return [
        ['Offset x · y · z', `${tr.map(cm).join(' · ')} cm (± ${se.map(cm).join(' · ')} cm)`],
        ['Rotation about the vertical', `${f2(rep.rotationDeg?.[2])}°`],
        ['Fit error (RMSE) · median', `${cm(rep.rmse)} · ${cm(rep.medianAbs)} cm`],
        ['Overlap · inliers', `${Math.round((rep.overlapFraction ?? NaN) * 100)} % · ${sp(rep.inliers)} points`],
        ['Constrained', rep.wellConstrained ? `well; weakest ${rep.weakest}` : `poorly; weakest ${rep.weakest}`],
      ];
    },
  },
  {
    id: 'growth', data: BOTH,
    intro: 'The trees of the two scans paired, two years apart, by the tree ids the skeleton transfer carried over. Across two sensors only the heights compare, and even they partly differ by what each sensor sees of the tops: the helicopter-borne scan holds too few stem points for a diameter, so the diameter and volume columns of this run are not growth. Between two scans from the ground, every column is.',
    runs: ['trees-als', 'growth'],
    hide: ['trees-als'],
    maxLines: 30,
    results: (o) => {
      const g = o('growth') ?? {};
      return [
        ['Trees paired', `${sp(g.n)} of ${sp(g.referenceTrees)}, within ${f1(g.searchRadius, 'm')}`],
        ['Height change, mean', `${f2(g.meanDh, 'm')} in ${g.years} years (${f2(g.meanHeightGrowthMPerYear, 'm')} a year)`],
        ['Cut since · new trees', `${sp(g.harvestedCount)} · ${sp(g.ingrowthCount)}`],
      ];
    },
  },
  {
    id: 'crosssensor', data: `Evo plot 1001 · terrestrial scan, 2021, its published segmentation; ${ALS_AUTO}`,
    intro: 'The trees the airborne segmentation found on its own (**Top-down**, Li 2012) paired with the reference trees of the terrestrial scan: how many of the plot\'s trees the helicopter-borne scan finds, by diameter class, and a stem-volume model fitted on the pairs. The airborne-only trees are mostly ones the published segmentation leaves unlabelled — the forest pass finds 129 trees in the same scan — and some crowns split in two. The small trees under the canopy are not seen from above, and the low objects with no diameter are in no class.',
    runs: ['cross-sensor'],
    maxLines: 30,
    results: (o) => {
      const c = o('cross-sensor') ?? {};
      const ov = typeof c.overall === 'string' ? JSON.parse(c.overall) : c.overall ?? {};
      const by = (typeof c.bySize === 'string' ? JSON.parse(c.bySize) : c.bySize ?? []) as Array<Record<string, number | null>>;
      const pct = (v: unknown) => (typeof v === 'number' ? `${Math.round(v * 100)} %` : '—');
      return [
        ['Reference trees · airborne trees', `${sp(c.tlsTrees)} · ${sp(c.alsTrees)}`],
        ['Paired · reference only · airborne only', `${sp(c.nMatched)} · ${sp(c.nTlsOnly)} · ${sp(c.nAlsOnly)}`],
        ['Found (recall) · right (precision)', `${pct(ov.recall)} · ${pct(ov.precision)}`],
        ...by.filter((b) => (b.nReference ?? 0) > 0).map((b): [string, string] => [`DBH ${b.dbhLow !== null ? Math.round((b.dbhLow ?? 0) * 100) : 0}${b.dbhHigh !== null ? `–${Math.round((b.dbhHigh ?? 0) * 100)}` : '+'} cm: found`, `${sp(b.truePositives)} of ${sp(b.nReference)} (${pct(b.recall)})`]),
        ['Volume model', String(c.modelDescription ?? '—')],
      ];
    },
  },
  {
    id: 'm3c2', data: BOTH,
    intro: 'How far the surface of the 2023 scan lies from the 2021 one, along the surface normal at core points of the reference. The two scans are of different sensors, from the ground and from the air, so much of what differs is what each could see — not change; between two scans of one kind, the significant distances are change.',
    runs: ['m3c2'],
    results: (o) => {
      const m = o('m3c2') ?? {};
      return [
        ['Core points · with a distance', `${sp(m.coreCount)} · ${sp(m.definedCount)}`],
        ['Distance, median · mean ± sd', `${f2(m.medianDistance, 'm')} · ${f2(m.meanDistance)} ± ${f2(m.stdDistance, 'm')}`],
        ['Beyond the level of detection', `${sp(m.significantCount)} (${Math.round((m.significantCount / Math.max(1, m.definedCount)) * 100)} %), with a registration error of ${f2(m.regError, 'm')}`],
      ];
    },
  },
  {
    id: 'report', data: TLS,
    intro: `Everything measured on the plot, written into one HTML file: the stand figures, the tree list, the stem models and biomass. ${LOW_OBJECTS} ${STEM_MODELS}`,
    runs: ['report-tls'],
    results: (o) => {
      const r = o('report-tls') ?? {};
      const s = typeof r.summary === 'string' ? JSON.parse(r.summary) : r.summary ?? {};
      return [
        ['Written', `${(r.bytes / 1024).toFixed(0)} kB, one file`],
        ['Mean DBH · mean height', `${f1(s.meanDbh * 100, 'cm')} · ${f1(s.meanHeight, 'm')}`],
        ['Biomass · CO₂ equivalent', `${f1(s.biomassKg / 1000, 't')} · ${f1(s.co2eKg / 1000, 't')}`],
      ];
    },
  },
];
