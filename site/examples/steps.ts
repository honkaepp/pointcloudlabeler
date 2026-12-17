// The command-line runs behind the site's examples, in the order they
// have to run: the Evo demo plot (doi:10.5281/zenodo.22810788) taken
// from the two files to a measured, checked, compared plot.
//
// Three datasets in one project:
//   tls2021       the terrestrial scan with the tree segmentation it was
//                 published with — the reference the measuring, checking
//                 and comparing examples read;
//   tls2021-auto  the same scan thinned to one point per 2 cm (Layers →
//                 Thin out), for the automatic segmentation to find the
//                 trees again — it replaces the labels it carries;
//   als2023       the helicopter-borne scan two years later, its trees
//                 carried over from tls2021 by the skeleton transfer;
//   als2023-auto  the same scan imported again, its trees found by the
//                 airborne segmentations — the independent view of the
//                 plot the ALS ↔ TLS join compares with the reference.

export interface CliStep {
  /** A name for the run's kept output. */
  key: string;
  /** The arguments, after `pointcloudlabeler`. */
  args: string[];
  /** Stop everything when it fails (the steps after it need it). */
  required?: boolean;
}

/** The tree-id column of the published terrestrial scan. */
export const TLS_TREE_ID = 'tree_id';

const TLS = 'evo/octrees/tls2021';
const AUTO = 'evo/octrees/tls2021-auto';
const ALS = 'evo/octrees/als2023';
const ALS_AUTO = 'evo/octrees/als2023-auto';

export const CLI_STEPS: CliStep[] = [
  { key: 'project-create', args: ['project', 'create', '--folder', 'evo', '--name', 'Evo plot 1001', '--epsg', '3067'], required: true },
  { key: 'import-tls', args: ['dataset', 'import', '--src-path', 'Evo_TLS_2021_1001.laz', '--project-folder', 'evo', '--name', 'tls2021', '--scanner-type', 'tls', '--tree-id-extra-name', TLS_TREE_ID], required: true },
  { key: 'import-als', args: ['dataset', 'import', '--src-path', 'Evo_HeliALS-TW_2023_1001.laz', '--project-folder', 'evo', '--name', 'als2023', '--scanner-type', 'als'], required: true },
  { key: 'import-als-auto', args: ['dataset', 'import', '--src-path', 'Evo_HeliALS-TW_2023_1001.laz', '--project-folder', 'evo', '--name', 'als2023-auto', '--scanner-type', 'als'], required: true },
  { key: 'thin-auto', args: ['dataset', 'downsample', '--src-dir', TLS, '--name', 'tls2021-auto', '--voxel-size', '0.02', '--scanner-type', 'tls'], required: true },
  { key: 'info-tls', args: ['dataset', 'info', '--octree-dir', TLS] },
  { key: 'info-als', args: ['dataset', 'info', '--octree-dir', ALS] },

  // the ground, and what is built on it
  { key: 'ground-tls', args: ['ground', 'classify', '--octree-dir', TLS], required: true },
  { key: 'ground-auto', args: ['ground', 'classify', '--octree-dir', AUTO], required: true },
  { key: 'ground-als', args: ['ground', 'classify', '--octree-dir', ALS, '--method', 'csf'], required: true },
  { key: 'ground-als-auto', args: ['ground', 'classify', '--octree-dir', ALS_AUTO, '--method', 'csf'], required: true },
  { key: 'terrain-tls', args: ['ground', 'terrain', '--octree-dir', TLS] },
  { key: 'terrain-als', args: ['ground', 'terrain', '--octree-dir', ALS] },
  { key: 'normalize-tls', args: ['ground', 'normalize', '--octree-dir', TLS] },
  { key: 'contours-tls', args: ['ground', 'contours', '--octree-dir', TLS, '--interval', '0.5'] },

  // finding the trees
  { key: 'forest-auto', args: ['segment', 'forest', '--octree-dir', AUTO] },
  // the airborne ones on their own copy; the last run's trees stay in it
  { key: 'chm-als', args: ['segment', 'chm', '--octree-dir', ALS_AUTO] },
  { key: 'li2012-als', args: ['segment', 'li2012', '--octree-dir', ALS_AUTO] },

  // measuring the reference trees
  { key: 'trees-tls', args: ['metrics', 'trees', '--octree-dir', TLS] },
  { key: 'stems-tls', args: ['metrics', 'stems', '--octree-dir', TLS] },
  { key: 'trees-auto', args: ['metrics', 'trees', '--octree-dir', AUTO] },
  { key: 'qsm-tls', args: ['metrics', 'qsm', '--octree-dir', TLS] },
  { key: 'volumes-tls', args: ['metrics', 'volumes', '--octree-dir', TLS] },
  { key: 'biomass-tls', args: ['metrics', 'biomass', '--octree-dir', TLS] },
  { key: 'plot-tls', args: ['metrics', 'plot', '--octree-dir', TLS, '--fit', 'circular'] },

  // checking them
  { key: 'qc-tls', args: ['qc', 'flags', '--octree-dir', TLS] },
  // the Point QC panel's defaults, as it sends them, on every tree of
  // the plot: more than the memory it is given holds at once, so it runs
  // in batches of trees
  { key: 'pointqc-tls', args: ['qc', 'points', '--octree-dir', TLS, '--params', JSON.stringify({
    reflMin: -20, reflMax: 5, outlierMethod: 'radius', outlierKnn: 8, outlierStdMult: 3, outlierMinNeighbors: 3,
    outlierRadiusMin: 0.04, outlierRadiusMax: 0.12, windRadiusMin: 0.03, windRadiusMax: 0.1, windMinOtherScansLow: 2,
    windMinOtherScansHigh: 1, hLow: 0.6, hHigh: 0.75, nStrata: 5, minTreePoints: 50, dtmCell: 0.5, writeColumn: true,
  })] },

  // the stand
  { key: 'density-als', args: ['metrics', 'density', '--octree-dir', ALS] },
  { key: 'thinning-tls', args: ['metrics', 'thinning', '--octree-dir', TLS] },
  { key: 'bucking-tls', args: ['metrics', 'bucking', '--octree-dir', TLS] },

  // two clouds of the plot
  { key: 'skeletons-tls', args: ['transfer', 'build-skeletons', '--baseline-dir', TLS] },
  // the offset from the skeletons, onto the copy (it is stored beside the target)
  { key: 'align-als', args: ['transfer', 'align', '--baseline-dir', TLS, '--target-dir', ALS_AUTO] },
  { key: 'register-als', args: ['change', 'register', '--reference-dir', TLS, '--moving-dir', ALS] },
  { key: 'transfer-als', args: ['transfer', 'run', '--baseline-dir', TLS, '--target-dir', ALS] },
  { key: 'trees-als', args: ['metrics', 'trees', '--octree-dir', ALS] },
  { key: 'growth', args: ['change', 'growth', '--reference-dir', TLS, '--octree-dir', ALS, '--years', '2'] },
  { key: 'cross-sensor', args: ['change', 'cross-sensor', '--tls-dir', TLS, '--als-dir', ALS_AUTO] },
  { key: 'm3c2', args: ['change', 'm3c2', '--reference-dir', TLS, '--octree-dir', ALS] },

  // what leaves the program
  { key: 'report-tls', args: ['export', 'report', '--octree-dir', TLS, '--out-path', 'evo/report.html', '--project-name', 'Evo plot 1001'] },
];
