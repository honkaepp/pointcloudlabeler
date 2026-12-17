// The site's pictures: for each page, the steps that bring the
// application to what the picture shows, and how it is cropped. Steps
// are the remote control's (src/testing/siteShots.ts): open a dataset,
// show panels, set the display, press a button by its name.
//
// The datasets are the project's (site/examples/steps.ts): tls2021 (the
// terrestrial scan, with its published segmentation), tls2021-auto (the
// same, thinned, segmented by the forest pass) and als2023 (the
// helicopter-borne scan).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ShotStep } from '../../src/testing/siteShots';

export interface Shot {
  /** The page (guide topic id, or `home`). */
  id: string;
  file: string;
  /** What part of the window: `view` (a panel and the cloud), `window`
   *  (all of it), `tab` (a tab below the tab bar). */
  crop: 'view' | 'window' | 'tab';
  /** A crop of its own, [x, y, width, height] in CSS pixels. */
  box?: [number, number, number, number];
  alt: string;
  caption: string;
  /** What the picture shows, when it is not the dataset its steps open
   *  ('' for a picture of the program alone). */
  data?: string;
  /** Milliseconds to let the view settle (tiles stream in) before the picture. */
  settle?: number;
  steps: (project: string) => ShotStep[];
}

const ds = (project: string, name: string) => `${project}/octrees/${name}`;

/** The plot from the ground to the treetops, a little inside its edges
 *  so it fills the view — from the command-line runs' outputs. */
function plotBox(project: string, name: string): { min: [number, number, number]; max: [number, number, number] } | null {
  const als = name.startsWith('als');
  try {
    const read = (k: string) => JSON.parse(readFileSync(join(project, '..', 'outputs', `${k}.json`), 'utf8')).output;
    const bb = read(als ? 'info-als' : 'info-tls').metadata.boundingBox as { min: number[]; max: number[] };
    const t = read(als ? 'terrain-als' : 'terrain-tls') as { dtmMin: number; dtmMax: number; chmMax: number };
    const inset = 0.12 * (bb.max[0] - bb.min[0]);
    return {
      min: [bb.min[0] + inset, bb.min[1] + inset, t.dtmMin],
      max: [bb.max[0] - inset, bb.max[1] - inset, t.dtmMax + t.chmMax],
    };
  } catch {
    return null;
  }
}

/** The editor with `name` open, the panels `panels` and nothing else,
 *  the whole plot in view and loaded. */
function editor(project: string, name: string, panels: string[], display: Record<string, unknown> = {}): ShotStep[] {
  const box = plotBox(project, name);
  return [
    { do: 'module', id: 'editor' },
    { do: 'dataset', dir: ds(project, name) },
    { do: 'filters', patch: { isolateTreeId: null, isolateBox: null, isolateAnchor: null, hiddenClasses: [] } },
    { do: 'tools', patch: { activeTreeId: 0 } },
    { do: 'viewtools', patch: { xray: false } },
    // a budget for the whole plot at once: a picture waits for it
    { do: 'display', patch: { colorMode: 'height', pointBudget: 16_000_000, ...display } },
    { do: 'panels', open: panels },
    ...(box ? [{ do: 'frame', min: box.min, max: box.max } as ShotStep] : []),
    { do: 'loaded' },
    { do: 'wait', ms: 1000 },
  ];
}

/** A large tree of the plot, from the command-line runs kept
 *  beside the project (site/examples/run-cli.ts): its id and where it
 *  stands, for the pictures of one tree. */
export function bigTree(project: string): { id: number; x: number; y: number; z: number; h: number } {
  try {
    const run = JSON.parse(readFileSync(join(project, '..', 'outputs', 'trees-tls.json'), 'utf8'));
    // a tall tree, its diameter believable, and not so many points
    // that the view takes minutes to load all of them: the thickest of
    // those above 20 m with under 3 million points
    const trees = (run.output as Array<Record<string, number>>).filter((t) => t.treeId > 0 && Number.isFinite(t.dbh) && t.dbh < 0.8 && t.height > 20 && t.count < 3_000_000);
    trees.sort((a, b) => b.dbh - a.dbh);
    const t = trees[0];
    return { id: t.treeId, x: t.x, y: t.y, z: t.baseZ, h: t.height };
  } catch {
    return { id: 1, x: 0, y: 0, z: 0, h: 20 };
  }
}

/** One tree on its own, framed. */
function isolate(project: string, half = 4): ShotStep[] {
  const t = bigTree(project);
  const min: [number, number, number] = [t.x - half, t.y - half, t.z];
  const max: [number, number, number] = [t.x + half, t.y + half, t.z + t.h];
  return [
    { do: 'filters', patch: { isolateTreeId: t.id, isolateBox: [min, max], isolateAnchor: [t.x, t.y, t.z + t.h / 2] } },
    { do: 'tools', patch: { activeTreeId: t.id } },
    { do: 'frame', min, max },
    { do: 'loaded' },
  ];
}

/** A tab, with the terrestrial scan the open dataset. */
const tab = (project: string, id: string): ShotStep[] => [
  { do: 'module', id: 'editor' }, { do: 'dataset', dir: ds(project, 'tls2021') }, { do: 'wait', ms: 1500 },
  { do: 'module', id }, { do: 'wait', ms: 1500 },
];

export const SHOTS: Shot[] = [
  // ---------------------------------------------------------- home, start
  {
    id: 'home', file: 'home.webp', crop: 'view', box: [540, 276, 700, 640], settle: 8000,
    alt: 'The Evo plot\'s terrestrial scan in the editor, each tree in its own colour',
    caption: 'Plot 1001 in Evo, Finland: 438 million points of a terrestrial scan, each tree in its own colour.',
    steps: (p) => editor(p, 'tls2021', [], { colorMode: 'tree_id' }),
  },
  {
    id: 'editor-layout', file: 'editor-layout.webp', crop: 'window', settle: 6000,
    alt: 'The whole editor window: the tab bar, the activity bar, the Tools panel, the cloud and the status bar',
    caption: 'The editor with the Evo plot open: the tab bar at the top, the activity bar on the left, the **Tools** panel over the cloud, the status bar at the bottom.',
    steps: (p) => editor(p, 'tls2021', ['tools'], { colorMode: 'tree_id' }),
  },
  // ------------------------------------------------------------------ view
  {
    id: 'display', file: 'display.webp', crop: 'view',
    alt: 'The Display panel, the plot coloured by tree id',
    caption: 'The **Display** panel: the plot coloured by **Tree id**.',
    steps: (p) => editor(p, 'tls2021', ['display'], { colorMode: 'tree_id' }),
  },
  {
    id: 'filters', file: 'filters.webp', crop: 'view',
    alt: 'The Filters panel with the ground class hidden: the trees stand on nothing',
    caption: 'The **Filters** panel with the **Ground** class hidden: the ground points are gone, and the grey left near the floor is what the ground filter did not take for ground.',
    steps: (p) => [...editor(p, 'tls2021', ['filters'], { colorMode: 'tree_id' }), { do: 'click', text: 'Ground', within: 'filters' },
      { do: 'waitText', text: '1 active', within: 'filters', timeout: 10_000 }],
  },
  {
    id: 'layers', file: 'layers.webp', crop: 'view',
    alt: 'The Layers panel listing the scene and the project\'s datasets',
    caption: 'The **Layers** panel: what the view shows, and the datasets of the Evo project.',
    steps: (p) => editor(p, 'tls2021', ['layers'], { colorMode: 'tree_id' }),
  },
  {
    id: 'viewtools', file: 'viewtools.webp', crop: 'view',
    alt: 'The Views & video panel with the X-ray view on',
    caption: '**Views & video**: saved views, the **X-ray view** (on here) and the animations.',
    steps: (p) => [...editor(p, 'tls2021', ['viewtools']), { do: 'click', text: 'X-ray view', within: 'viewtools' }],
  },
  {
    id: 'scaninspect', file: 'scaninspect.webp', crop: 'view',
    alt: 'The Scan inspection panel beside the plot',
    caption: 'The **Scan inspection** panel: pick a viewpoint to see the plot as a scanner standing there saw it.',
    steps: (p) => editor(p, 'tls2021', ['scaninspect']),
  },
  // ------------------------------------------------------------------ edit
  {
    id: 'tools', file: 'tools.webp', crop: 'view',
    alt: 'The Tools panel beside the plot coloured by tree id',
    caption: 'The **Tools** panel: the mode, the selection tools and the labels, in the order they are used.',
    steps: (p) => editor(p, 'tls2021', ['tools'], { colorMode: 'tree_id' }),
  },
  {
    id: 'history', file: 'history.webp', crop: 'view',
    alt: 'The History panel beside the plot',
    caption: 'The **History** panel: undo, redo, save and export.',
    steps: (p) => editor(p, 'tls2021', ['history'], { colorMode: 'tree_id' }),
  },
  {
    id: 'segment', file: 'segment.webp', crop: 'view', settle: 6000,
    alt: 'The Auto-segment panel beside the plot, every tree the forest pass found in its own colour',
    caption: 'The trees **Stems to trees** found on the thinned Evo plot, each in its own colour, its stems marked.',
    steps: (p) => editor(p, 'tls2021-auto', ['segment'], { colorMode: 'tree_id' }),
  },
  {
    id: 'labels', file: 'labels.webp', crop: 'view', settle: 6000,
    alt: 'The plot coloured stem, branch and leaf',
    caption: 'Stem, branch and leaf as the forest pass labelled them on the Evo plot.',
    steps: (p) => editor(p, 'tls2021-auto', [], { colorMode: 'semantic' }),
  },
  {
    id: 'ground', file: 'ground.webp', crop: 'view',
    alt: 'The Terrain panel beside the plot coloured by class: the ground points brown, the rest grey',
    caption: 'The **Terrain** panel on the Evo plot, the cloud coloured by class: the ground points the morphological filter found in brown, everything else grey.',
    steps: (p) => editor(p, 'tls2021', ['ground'], { colorMode: 'classification' }),
  },
  {
    id: 'review', file: 'review.webp', crop: 'view', settle: 6000,
    alt: 'Tree review with one tree of the plot isolated, the list of trees beside it',
    caption: '**Tree review** with one of the Evo trees isolated, the list of the plot\'s 65 trees beside it.',
    steps: (p) => [...editor(p, 'tls2021', ['review'], { colorMode: 'tree_id' }),
      { do: 'click', text: 'Scan trees', within: 'review' }, { do: 'waitText', text: 'Re-scan trees', within: 'review', timeout: 600_000 },
      { do: 'fill', label: 'go to tree id…', value: String(bigTree(p).id), within: 'review' }, { do: 'click', text: 'Go', within: 'review' },
      { do: 'waitText', text: `3 · Tree ${bigTree(p).id}`, within: 'review' }],
  },
  {
    id: 'branches', file: 'branches.webp', crop: 'view', settle: 5000,
    alt: 'The Branches panel beside one isolated tree',
    caption: 'The **Branches** panel beside one isolated Evo tree, ready to cut a branch out with the lasso.',
    steps: (p) => [...editor(p, 'tls2021', ['branches'], { colorMode: 'tree_id' }), ...isolate(p)],
  },
  {
    id: 'subset', file: 'subset.webp', crop: 'view',
    alt: 'The Subset / extract panel beside the plot',
    caption: 'The **Subset / extract** panel: the area, the points and the new dataset, in three steps.',
    steps: (p) => editor(p, 'tls2021', ['subset'], { colorMode: 'tree_id' }),
  },
  // --------------------------------------------------------------- measure
  {
    id: 'survey', file: 'survey.webp', crop: 'view',
    alt: 'The Survey panel with its eight tools, the plot coloured by class',
    caption: 'The **Survey** panel: its eight tools — measure, contours, volume, change, ortho, profile, mesh and DXF — beside the plot coloured by class.',
    steps: (p) => editor(p, 'tls2021', ['survey'], { colorMode: 'classification' }),
  },
  {
    id: 'height', file: 'height.webp', crop: 'view',
    alt: 'The Height panel beside one tree',
    caption: 'The **Height** panel beside one Evo tree: click its root and its top.',
    steps: (p) => [...editor(p, 'tls2021', ['height'], { colorMode: 'tree_id' }), ...isolate(p)],
  },
  {
    id: 'caliper', file: 'caliper.webp', crop: 'view',
    alt: 'The Virtual caliper panel beside one tree',
    caption: 'The **Virtual caliper** beside one Evo tree: click its stem at any height.',
    steps: (p) => [...editor(p, 'tls2021', ['caliper'], { colorMode: 'tree_id' }), ...isolate(p)],
  },
  {
    id: 'treehandle', file: 'treehandle.webp', crop: 'view',
    alt: 'The Click-to-measure-tree panel beside the plot',
    caption: '**Click-to-measure-tree**: one click on a stem measures the whole tree.',
    steps: (p) => [...editor(p, 'tls2021', ['treehandle'], { colorMode: 'tree_id' }), ...isolate(p)],
  },
  {
    id: 'stems', file: 'stems.webp', crop: 'view',
    alt: 'The Stems panel beside one isolated tree',
    caption: 'The **Stems** panel with one Evo tree isolated: its DBH, d6, a taper series, the height and the stem\'s length, a click each.',
    steps: (p) => [...editor(p, 'tls2021', ['stems'], { colorMode: 'tree_id' }), ...isolate(p)],
  },
  {
    id: 'centerline', file: 'centerline.webp', crop: 'view',
    alt: 'The Stem centerlines panel beside the plot',
    caption: 'The **Stem centerlines** panel, ready to trace a line up every segmented stem of the plot, with its length and lean.',
    steps: (p) => editor(p, 'tls2021', ['centerline'], { colorMode: 'tree_id' }),
  },
  {
    id: 'taper', file: 'taper.webp', crop: 'view',
    alt: 'The Stem taper panel beside one tree',
    caption: 'The **Stem taper** panel beside one Evo tree: click the stem to get its diameter profile and logs.',
    steps: (p) => [...editor(p, 'tls2021', ['taper'], { colorMode: 'tree_id' }), ...isolate(p)],
  },
  {
    id: 'plotbound', file: 'plotbound.webp', crop: 'view',
    alt: 'The Plot boundary panel with the plan of the Evo trees',
    caption: 'The **Plot boundary** panel: the Evo trees on a plan, the boundary and the per-hectare figures.',
    steps: (p) => [...editor(p, 'tls2021', ['plotbound'], { colorMode: 'tree_id' }),
      { do: 'waitGone', text: 'Loading per-tree metrics', within: 'plotbound', timeout: 900_000 },
      { do: 'click', text: 'Fit to the trees', within: 'plotbound' }, { do: 'wait', ms: 1500 },
      { do: 'click', text: 'Apply boundary', within: 'plotbound' }, { do: 'wait', ms: 4000 }],
  },
  // --------------------------------------------------------------- analyse
  {
    id: 'qc', file: 'qc.webp', crop: 'view', settle: 4000,
    alt: 'QC flags listing the trees whose measurements look wrong, worst first',
    caption: '**QC flags** on the Evo plot: every tree checked against the rest of the plot and its stem model, the flags counted by check and the trees listed worst first.',
    steps: (p) => [...editor(p, 'tls2021', ['qc'], { colorMode: 'tree_id' }),
      { do: 'waitText', text: 'Colour the trees by flag', within: 'qc', timeout: 900_000 }],
  },
  {
    id: 'pointqc', file: 'pointqc.webp', crop: 'view',
    alt: 'The Point QC panel beside one of the trees the example checks',
    caption: 'The **Point QC** panel beside one of the ten Evo trees the example below checks: the reflectance band, how outliers are found, and which trees.',
    steps: (p) => [...editor(p, 'tls2021', ['pointqc'], { colorMode: 'tree_id' }), ...isolate(p)],
  },
  {
    id: 'rescan', file: 'rescan.webp', crop: 'view', settle: 4000,
    alt: 'The Rescan advisor: how well each stem of the Evo plot was seen',
    caption: 'The **Rescan advisor** on the Evo plot: how well each stem was seen, and where one more scan would see the most.',
    steps: (p) => editor(p, 'tls2021', ['rescan'], { colorMode: 'tree_id' }),
  },
  {
    id: 'validation', file: 'validation.webp', crop: 'view',
    alt: 'The Field validation panel',
    caption: '**Field validation**: load a table of field-measured trees to compare with.',
    steps: (p) => editor(p, 'tls2021', ['validation'], { colorMode: 'tree_id' }),
  },
  {
    id: 'density', file: 'density.webp', crop: 'view',
    alt: 'The Density metrics panel beside the helicopter-borne scan',
    caption: '**Density metrics** beside the helicopter-borne scan of the plot.',
    steps: (p) => editor(p, 'als2023', ['density']),
  },
  {
    id: 'bucking', file: 'bucking.webp', crop: 'view', settle: 4000,
    alt: 'The Stem bucking panel with the Evo plot\'s logs and their value',
    caption: '**Stem bucking**: the Evo plot\'s modelled stems cut into logs by the market\'s lengths and prices.',
    steps: (p) => editor(p, 'tls2021', ['bucking'], { colorMode: 'tree_id' }),
  },
  {
    id: 'thinning', file: 'thinning.webp', crop: 'view', settle: 4000,
    alt: 'The Thinning simulator with strip roads drawn across the Evo plot',
    caption: 'The **Thinning simulator** on the Evo plot: strip roads, and the trees to take out to reach the basal area to leave.',
    steps: (p) => [...editor(p, 'tls2021', ['thinning'], { colorMode: 'tree_id' }), { do: 'waitText', text: '3 · The plan', within: 'thinning', timeout: 900_000 }],
  },
  {
    id: 'report', file: 'report.webp', crop: 'view',
    alt: 'The Report panel listing what goes into the report',
    caption: 'The **Report** panel: what has been measured for the Evo plot, into one HTML file.',
    steps: (p) => editor(p, 'tls2021', ['report'], { colorMode: 'tree_id' }),
  },
  // --------------------------------------------------------------- compare
  {
    id: 'register', file: 'register.webp', crop: 'view',
    alt: 'The Cloud registration panel with the two Evo scans chosen',
    caption: '**Cloud registration** with the two scans of the Evo plot: the terrestrial one as the reference, the helicopter-borne one to move.',
    steps: (p) => editor(p, 'tls2021', ['register'], { colorMode: 'tree_id' }),
  },
  {
    id: 'finereg', file: 'finereg.webp', crop: 'view',
    alt: 'The Fine registration panel',
    caption: '**Fine registration**: the two clouds, where the fit starts, and the measurement with its error bars.',
    steps: (p) => editor(p, 'tls2021', ['finereg'], { colorMode: 'tree_id' }),
  },
  {
    id: 'm3c2', file: 'm3c2.webp', crop: 'view',
    alt: 'The M3C2 panel with the 2021 and 2023 scans',
    caption: '**M3C2** with the 2023 scan open and the 2021 scan as the earlier one.',
    steps: (p) => editor(p, 'als2023', ['m3c2']),
  },
  {
    id: 'growth', file: 'growth.webp', crop: 'view',
    alt: 'The Tree growth panel with the 2021 and 2023 scans',
    caption: '**Tree growth** between the 2021 and 2023 scans of the Evo plot.',
    steps: (p) => editor(p, 'als2023', ['growth'], { colorMode: 'tree_id' }),
  },
  {
    id: 'tst', file: 'tst.webp', crop: 'view', settle: 5000,
    alt: 'The helicopter-borne scan with the tree ids the skeleton transfer carried over from the terrestrial scan',
    caption: 'The 2023 helicopter-borne scan with the tree ids **Tree Skeleton Transfer** carried over from the 2021 terrestrial scan.',
    steps: (p) => editor(p, 'als2023', ['tst'], { colorMode: 'tree_id' }),
  },
  {
    id: 'crosssensor', file: 'crosssensor.webp', crop: 'view',
    alt: 'The ALS ↔ TLS join panel with the two Evo scans',
    caption: 'The **ALS ↔ TLS join** panel with the two scans of the Evo plot.',
    steps: (p) => editor(p, 'als2023', ['crosssensor'], { colorMode: 'tree_id' }),
  },
  // last of the editor's: its view from above stays for the pictures after it
  {
    id: 'slab', file: 'slab.webp', crop: 'view', settle: 5000,
    alt: 'The Cross-section slab at breast height seen from above: the stems as small rings, the rising ground as a grey band',
    caption: 'The **Cross-section slab** at breast height (1.30 m ± 5 cm) seen from above: the stems as small rings, low branches around some of them, and a grey band where the sloping ground rises into the level slab.',
    steps: (p) => [...editor(p, 'tls2021', ['slab'], { colorMode: 'tree_id' }),
      { do: 'click', text: 'DBH band (1.30 m ± 5 cm)', within: 'slab' }, { do: 'view', preset: 'top' }, { do: 'loaded' }],
  },
  // ------------------------------------------------------------------ tabs
  {
    id: 'data-tab', file: 'data-tab.webp', crop: 'tab', data: '',
    alt: 'The Data tab with its importers for scanner files',
    caption: 'The **Data** tab: E57, PTX and text files of a scanner, their scans picked, cropped and merged.',
    steps: (p) => tab(p, 'preprocessing'),
  },
  {
    id: 'inventory-module', file: 'inventory.webp', crop: 'tab', settle: 3000,
    alt: 'The Inventory tab with the Evo plot\'s stand figures, distributions and tree map',
    caption: 'The **Inventory** tab on the Evo plot: the stand figures, the diameter and height distributions, the height–diameter relation and the tree map. The nine low objects whose breast-height circle is not a stem are in no diameter figure: see the example below.',
    steps: (p) => [...tab(p, 'inventory'), { do: 'select', value: ds(p, 'tls2021') }, { do: 'wait', ms: 1000 },
      { do: 'click', text: 'Analyse the stand' }, { do: 'wait', ms: 2000 }, { do: 'waitText', text: 'Tree map', timeout: 900_000 }],
  },
  {
    id: 'metrics-module', file: 'metrics.webp', crop: 'tab', settle: 3000,
    alt: 'The Metrics tab with every tree of the Evo plot measured',
    caption: 'The **Metrics** tab: every tree of the Evo plot measured, in a table to sort and export.',
    steps: (p) => [...tab(p, 'metrics'), { do: 'select', value: ds(p, 'tls2021') }, { do: 'wait', ms: 1000 },
      { do: 'click', text: 'Measure the trees' }, { do: 'wait', ms: 2000 }, { do: 'waitGone', text: 'Measuring every tree', timeout: 900_000 }],
  },
  {
    id: 'figures-module', file: 'figures.webp', crop: 'tab', data: '',
    alt: 'The Figures tab',
    caption: 'The **Figures** tab: images for print, rendered from the data.',
    steps: (p) => tab(p, 'figures'),
  },
];
