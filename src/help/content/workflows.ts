import type { HelpTopic } from '../types';

// Workflows: step-by-step recipes that string the panels together, each a
// numbered procedure with the decisions along the way. The panel pages
// say what every control does; these say in what order to use them.

export const TOPICS: HelpTopic[] = [
  {
    id: 'workflow-segment-plot',
    title: 'From a plot to reviewed trees',
    group: 'workflows',
    summary: 'Ground, trees, a quality check and a tree-by-tree review: the whole road from an imported plot to a segmentation you can trust.',
    keywords: ['segment', 'segmentation', 'workflow', 'recipe', 'trees', 'forest pass', 'CHM', 'watershed', 'review', 'QC', 'tree id', 'puiden erottelu', 'segmentointi', 'tutorial'],
    related: ['ground', 'segment', 'qc', 'review', 'selection', 'saving', 'workflow-measure-trees', 'workflow-qsm-biomass'],
    body: `From a freshly imported plot to trees you can trust: the ground classified, every tree given its own **tree id** (on a terrestrial or mobile scan also its stem, branches and leaves labelled), the doubtful trees checked one by one, and the result saved. Plan an hour or two for a plot of a few hundred trees; most of it goes into the review.

You need a project with the plot imported — see [Opening data](help:opening-data). Choose the right **Scanner** in the import dialog: the forest pass tunes itself to a mobile or handheld scan (**MLS**).

> A segmentation run writes straight to the dataset. It asks first, replaces every tree id, cannot be undone with [[edit.undo]], and drops hand edits made to the tree ids before it. So: segment first, correct by hand afterwards, and save often with [[file.save]].

## 1. Classify the ground

1. Open **Terrain** in the **EDIT** group of the activity bar.
2. Under **1 · Ground points**, pick the filter: **Morphological** (PMF) for fairly even ground, **Cloth** (CSF) for slopes and rough terrain. Keep **Cell size** at 0.5 m for a plot.
3. Press **Find the ground**. The ground turns light grey. The classes are written into the dataset and survive a restart.
4. Check it: the Look **Terrain & classes** in [Display](help:display) shows the classes. If stumps or boulders came out as ground, or ground on a slope was missed, run the other filter.
5. Under **2 · Terrain models**, press **Make terrain models**. The terrain model gives every height in the program its zero, and the canopy route below works on the CHM. The rasters are written to the dataset's \`terrain/\` folder as \`.asc\` and georeferenced \`.tif\`.

More on the settings in [Terrain](help:ground).

## 2. Decide how to find the trees

All the methods are in the list at the top of the **Auto-segment** panel in the **EDIT** group ([Auto-segment](help:segment)).

| Your cloud | Pick | What it does |
|---|---|---|
| Terrestrial, mobile or handheld: the stems show | **Stems to trees** (*recommended*) | finds the stems, grows each tree from its stem, labels stem, branch and leaf |
| From a drone or an aircraft: crowns, few stems | **Crowns from canopy** (CHM watershed) | finds treetops on the canopy height model and grows a crown from each |
| A dense terrestrial scan, as an alternative | **Tree isolation** (treeiso) | the treeiso method of Xi and Hopkinson (2022) |
| A point cloud segmented from the top down | **Top-down** (Li 2012) | the method of Li et al. (2012) |

Most terrestrial and mobile plots go the first way (3a), clouds from above the second (3b).

## 3a. The forest pass: stems first, then trees

1. Pick **Stems to trees**. The defaults suit most plots: **Voxel** 0.04 m with **Also label stem, branch and leaf** ticked, and under **More options** **Ground cut** 0.25 m, **Edge buffer** 2 m, **Understory below** 2 m and **Use the scanner's reflectance**.
2. Press **Find stems and trees** and confirm. The stems are found as circles in thin slices above the ground and from the flow of every branch down to them; then each tree is grown from its stem over the wood, and the foliage goes with the branch it hangs from.
3. Read **Correct the stems**: green stems were fitted, amber ones found from the flow only, blue ones added by you.
4. Correct the stems. Choose a click mode and click in the view: **Add** a missed stem, **Delete** a false one (a stump, a shrub), **Merge** the stems of one tree (click the one to keep first), **Pick** to see a stem with the others of its tree. **Own tree** makes the picked stem a tree of its own. Under *pairs may be one tree* each pair has **Look** and **Merge**.
5. Press **Re-grow trees**. The graph is kept, so this takes seconds. Repeat steps 4 and 5 until the stems are right.
6. Check the stems as a field crew would: **Review stems one by one** shows each stem from above in a thin slab at breast height, with **doubtful stems first** ticked. Mark a stem **OK ▶**, or **Move**, **Radius**, **Fit**, **Add** or **Delete** it there. [[forestReview.end]] ends the review.
7. On a mobile scan, **Review near-tie branches** lists the branches the pass nearly gave to another tree, the largest first. Keep each where it is, or move it to the other tree.

The pass flags trees at the edge of the data and low understory trees; a flag never removes a tree. Its stems, trees and report are kept in the dataset's \`forest/\` folder, and [Tree review](help:review) shows the flags of the selected tree.

## 3b. Tree crowns: the CHM watershed

1. Pick **Crowns from canopy**. The defaults suit boreal stands: **Lowest tree** 2 m, **Cell size** 0.5 m, and under **More options** **Smoothing** 1 cell and a treetop window of **Crown radius** 1.5 m that grows by **…per metre of height** 0.05 m, up to **Largest radius** 5 m.
2. Press **Find crowns** and confirm. The panel reports how many trees it found.
3. Judge the result in the **Tree review** Look. One tree cut in two: raise **Smoothing** or the crown radius. Small trees missed: lower **Lowest tree** or the crown radius. Each run replaces the last.

## 4. Find the trees most likely to be wrong

1. Open **QC flags** in the **ANALYSE** group and press **Measure and check the trees**. It measures every tree (height, DBH, crown) and flags the suspect ones: no stem fit, under- or over-segmented crowns, odd slenderness, height outliers, sparse trees.
2. Filter with **Show** — by severity (**critical**, **warning**, **info**) — and **Checks**. Choose the **Order**: **Worst first** to triage the plot, **By tree** to see one tree's flags together.
3. Press **Colour the trees by flag** to colour each tree by its worst flag: red critical, amber warning, blue info, green none.
4. Click a row to isolate that tree in the view.

More in [QC flags](help:qc).

## 5. Review the trees one by one

1. Open **Tree review** and press **Scan trees**. Every tree is listed with its point count, height and footprint.
2. Narrow the list. Tick **QC-flagged only** to sweep the flagged trees, or **DBH missing (no stem fit)**; the chips **todo**, **⚑** and **✓** show what is left, flagged and done.
3. Step with **‹** and **›** (or [[review.prev]] and [[review.next]]). Each tree is isolated and framed; **Show other trees nearby** and **Show unassigned (id 0) nearby** bring its surroundings back.
4. Fix what is wrong — the ways are listed below.
5. Press **✓ Reviewed** when the tree is right, or **⚑ Flag** to come back to it. Both move on to the next tree. The marks are kept in \`review.json\` beside the dataset.
6. Set the tree's **Species** while it is in front of you: the biomass uses it, and trees left without one get the fallback species.

### Fixing a tree

Switch to editing with [[mode.toggle]] first. In Edit mode a left-drag selects, Shift+drag still rotates, and Shift+click picks the tree id under the cursor.

- **Points of one tree belong to another** — lasso them, Shift+click the tree they belong to, and press [[edit.assign]].
- **Grey, unassigned points left round the stem** — with **Show unassigned (id 0) nearby** on, press **Select visible grey**, then **Assign →**. Narrow the margin and the height band first if too much shows.
- **Two trees in one** — lasso one of them and press **Split off lassoed points → new tree**.
- **One tree in two pieces** — turn on **merge** above the list, click the pieces to fold in, type the id to keep (the active tree id by default), and press **Merge into tree N**. A merge stays reversible from the list below it.
- **Crowns grown into each other** — **Show other trees nearby**, then **Pull apart** draws chosen neighbours aside (the picture only), so a wrong branch stands out.

The panel's own keys work while it is open: [[review.prev]] and [[review.next]] step, [[review.ok]] marks reviewed, [[review.flag]] flags. They do only that: with a tree selected, R marks it and leaves any selected points as they are, though R is *Reset selection to 0* ([[edit.reset]]) elsewhere. With no tree selected, R resets the selection as usual. The keys can be changed in [Keyboard shortcuts](help:keys). More in [Tree review](help:review) and [Selecting points](help:selection).

## 6. Save and check again

1. Save with [[file.save]] or **Save** in [History](help:history). The point edits go to \`patches.bin\` beside the dataset; review marks, species and merges are written as you make them.
2. In **QC flags**, press **Measure again**. A merge or a split renumbers trees, and the panel warns when its measurements no longer match the cloud.
3. Repeat the review on what is still flagged, until the flags left are ones you have judged.

> Tick **Autosave edits (2 min)** in History if you work long sessions: it protects against a crash or a power cut.

## Where to go next

- Measure the trees by hand or all at once: [Measuring trees](help:workflow-measure-trees).
- Stem volume, biomass and carbon: [Stem volume, biomass and carbon](help:workflow-qsm-biomass).
- A later scan of the same plot: carry this segmentation over with [Two scans of one plot](help:workflow-two-epochs).
- Hand the result on: [Exporting everything](help:workflow-export).`,
  },
  {
    id: 'workflow-measure-trees',
    title: 'Measuring trees by hand and automatically',
    group: 'workflows',
    summary: 'Which tool measures what: calipers for stems and branches, heights, lines and areas by hand, and DBH, height and crown for every tree at once.',
    keywords: ['measure', 'DBH', 'diameter', 'height', 'caliper', 'd6', 'taper', 'branch', 'survey', 'click-to-measure', 'mittaus', 'rinnankorkeusläpimitta', 'pituus', 'läpimitta', 'oksa'],
    related: ['stems', 'branches', 'caliper', 'treehandle', 'height', 'survey', 'metrics-module', 'validation', 'workflow-segment-plot'],
    body: `PointCloudLabeler measures trees two ways. **By hand**, as in the field: you put the calipers on a stem or a branch, click the root and the top of a tree, or draw a line on the ground, and you see exactly what was measured. **Automatically**, for every segmented tree at once: the Metrics tab fits each stem and gives DBH, height and crown for the whole plot. Use the hand tools to check the automatic numbers on the trees that matter, and where the scan is too thin for a fit.

## Pick the tool

| You want | Use | What it needs |
|---|---|---|
| A diameter at any height, quickly | [Virtual caliper](help:caliper): **Pick a point on a stem** | nothing: no segmentation |
| DBH, height, lean and crown of one tree in one click | [Click-to-measure-tree](help:treehandle): **Pick a stem** | nothing: no segmentation |
| DBH, d6, a taper series, height and stem length, kept on record | [Stems](help:stems) | a tree isolated in Tree review |
| A branch's base diameter and length | [Branches](help:branches) | a tree isolated in Tree review |
| The height between two points (a root and a top) | [Height](help:height): **Pick two points** | nothing |
| A straight 3D distance | the measure tool, [[mode.measure]] | nothing |
| Lengths, areas, contours, volumes, profiles | [Survey](help:survey) | the ground classified, for contours and volumes |
| DBH, height and crown of every tree | the [Metrics tab](help:metrics-module): **Measure the trees** | trees segmented, ground classified |
| Per-hectare figures for the plot | [Plot boundary](help:plotbound) | the per-tree metrics |

All the hand tools are in the **MEASURE** group of the activity bar, except Branches, which is in **EDIT**.

## A stem by hand: the Stems panel

1. Isolate the tree in [Tree review](help:review); all of its points are then loaded.
2. Open **Stems**. Choose which **Points** to measure on: **Whole tree**, **Stem-labelled** (after the forest pass, Tree Skeleton Transfer or leaf–wood separation), or **Cut stem** cut out with **Lasso**.
3. Check the **Ground** line. Heights are measured from the classified ground under the stem; with no ground class, from the stem's lowest point. Use **Click the ground** to click the ground beside the stem instead.
4. Under **2 · Diameter**, press **DBH 1.3 m** or **d6 6 m**, type **Another height**, or press **Pick height** and click the stem. The panel draws the section with the caliper jaws closed on it. Turn the jaws, or drag a jaw onto the bark where stray points sit outside it.
5. Press **Save as DBH**, **Save as d6** or **Save as other**.
6. For the taper, set **Taper series from** and **every**, and press **Read series**: a diameter every step up the stem, each saved at its height.
7. Under **3 · Height and length**, press **Tree height** for the height from the ground to the highest point, and **Follow the stem** or **Click along the stem** for the stem's length.
8. At the top of **Stems measured**, **Stems CSV** gives DBH, d6 and height per stem; **Readings CSV** every reading with its height above ground.

The stem is followed up from its foot by circles fitted to thin slabs, so the section lands on the stem even where a branch leaves it. Everything is kept in \`branches.json\` in the dataset folder.

## A branch by hand: the Branches panel

1. With the tree isolated, open **Branches**, press **Lasso**, draw round one branch and press **New branch from selection**. The branch keeps its colour from then on.
2. **Section at base** reads the base diameter at the base offset from the end nearer the stem (or **Pick section** to choose the place); **Save as base diameter**.
3. **Click along the branch** from base to tip, or **Follow the branch**, or **Straight** for the chord; **Save as branch length**.
4. Export **Branches CSV** (one row per branch) or **Measurements CSV** (one row per reading).

## Quick readings

- **Virtual caliper** — **Pick a point on a stem**, then click a stem anywhere. You get the diameter in a thin slab at that height, its fit error and how much of the stem's circumference was seen (1.0 all round, 0.5 one side).
- **Click-to-measure-tree** — **Pick a stem**, then click any point on a stem. One click gives DBH at 1.3 m above the ground, total height, lean and its bearing, and crown radius, and draws the stem's centre line in the view.
- **Height** — **Pick two points** and click the two ends in either order. The panel gives the height difference, the straight and horizontal distance and the angle; a scale stands in the view. Type a note, press **Keep**, and **Save as CSV** saves the kept readings.

Each of these keeps a list you can save as CSV. The list stays for the session: close the panel and open it again on the same dataset and it is there, but it is not saved with the dataset.

## Every tree at once: the Metrics tab

1. Segment and review the trees first ([From a plot to reviewed trees](help:workflow-segment-plot)).
2. Open the **Metrics** tab, pick the **Dataset**, and press **Measure the trees**. The defaults, under **More options**: **Breast band from** / **to** 1.2–1.4 m, **Crown cell** 0.25 m, **DTM cell** 0.5 m. Each tree gets its height above the ground, DBH from a circle fitted in the breast-height band (or the forest pass's own stem circle, where that is newer), basal area, crown area and diameter, and stem position.
3. Where stems lean or branches crowd breast height, press **Refine the diameters** (step 2 of the tab): circles in thin slices along the stem's own axis, the DBH read at 1.3 m. The refined value replaces the first one everywhere.
4. See the result on the trees: the colour mode **Tree metrics** in [Display](help:display) paints each tree by **Height**, **DBH**, **Crown**, **Lean** or **QC flag**; the Look **Stand map (DBH)** does it in one click.
5. Press **Export CSV…** for the table.

## Check against the field

Measure a few trees by hand and compare. With a crew's tally, [Field validation](help:validation) matches their trees to yours and reports the bias and the RMSE of DBH and height. Trees the automatic fit missed show as *DBH missing* in Tree review and as critical flags in [QC flags](help:qc).

> The measuring tools work in the **Measuring (parallel)** Look: a parallel projection ([[view.ortho]]) keeps the scale true everywhere on screen.

Next: [Stem volume, biomass and carbon](help:workflow-qsm-biomass) or [From trees to an inventory report](help:workflow-inventory-report).`,
  },
  {
    id: 'workflow-qsm-biomass',
    title: 'Stem volume, biomass and carbon',
    group: 'workflows',
    summary: 'Per-tree metrics, a quantitative structure model (QSM) of every stem with a confidence interval, then biomass, carbon and CO₂-equivalent with their uncertainty.',
    keywords: ['QSM', 'TreeQSM', 'volume', 'stem volume', 'biomass', 'carbon', 'CO2', 'CO2e', 'uncertainty', 'confidence interval', 'wood density', 'runkotilavuus', 'biomassa', 'hiili', 'puuntiheys'],
    related: ['metrics-module', 'review', 'qc', 'bucking', 'report', 'workflow-segment-plot', 'workflow-inventory-report', 'glossary'],
    body: `A quantitative structure model (QSM) describes each tree as a chain of fitted cylinders. From it PointCloudLabeler reads the stem volume, with a 95 % confidence interval that says how well the stem was seen, and from the volume the woody biomass, carbon and CO₂-equivalent, each with its own interval. Everything is in the **Metrics** tab ([Metrics](help:metrics-module)).

Before you start you need the trees segmented and reviewed ([From a plot to reviewed trees](help:workflow-segment-plot)) and the ground classified. Labels for leaf help: when the cloud carries leaf labels (from the forest pass with **Also label stem, branch and leaf**, or **Leaf and wood** in Auto-segment), the QSM is fitted to the wood only, and the leaves still count towards the tree's height. A cloud without them is modelled from all its points.

## 1. Measure the trees

1. Open the **Metrics** tab and pick the **Dataset**.
2. Under **1 · Measure every tree**, press **Measure the trees**. Every tree gets height (its highest point above the terrain model), DBH (a circle fitted in the 1.2–1.4 m band), basal area, crown area and diameter, and stem position.
3. Optional: under **2 · Refine the diameters**, press **Refine the diameters**. Defaults, under **More options**: **Stem band from** / **to** 1–3 m, **Inlier tol.** 0.03 m, **Iterations** 600, **Min inliers** 12. A tree keeps its first DBH when too few slices agree on a stem.

## 2. Fit the stem QSM

1. Go to **3 · Stem volume**. Defaults, under **More options**: **Slice height** 0.25 m, **Min points / slice** 15, **Min tree height** 3 m (shorter trees are skipped).
2. Decide whether to model the branches too (the table below).
3. Press the button. Each stem is cut into horizontal slices, a circle fitted to each, and the volumes between them summed. The per-slice fit errors give the stem volume's 95 % interval, and each slice records how much of the circle was seen (12 sectors).
4. Read the line under the button: the stem volume with its 95 % CI, the number of trees, and with branches the branch volume and the total.

| You want | Choose | The button reads |
|---|---|---|
| The stem only | leave **Fit branches** unticked | **Model the stems** |
| A fast branch volume, no hierarchy | tick **Fit branches**, then **Simple**; **Branch voxel** 0.10 m under **More options** | **Model stems and branches** |
| A full model with branch order and parent–child links | tick **Fit branches**, then **TreeQSM** (Raumonen 2013) | **Model stems and branches (TreeQSM)** |

TreeQSM has no cover size to set: it fits eight models over a range of cover sizes and keeps the one whose cylinders sit closest to the points. The branch volume counts the branches only, so the stem is not counted twice in the total.

The result is cached in \`qsm.json\` beside the dataset, so reopening the project does not recompute it.

## 3. Check the model

1. Press **Show tubes**: every tree's cylinders appear in the editor's view — green measured all round, yellow from one side, orange corrected, red a gap bridged with no points.
2. In the table, **Conf.** is the mean share of the stem's circumference seen (1.0 fully encircled). Low values on most trees mean the stems were seen from one side only; another scan position helps more than any setting.
3. In [QC flags](help:qc), *QSM log* marks a tree whose stem thickens markedly upwards or whose branch volume is mostly bridged gaps, and *height–DBH curve* a tree far off the curve fitted to the plot's own trees.

## 4. Give the trees their species

Biomass needs the wood density of each tree's species. In [Tree review](help:review), set a tree's **Species**, or narrow the list with the filters and press **Assign → N trees** to give the shown trees one species at once. The assignments are kept in \`species.json\`. Trees without one use the fallback species below.

## 5. Biomass and carbon

Step **4 · Biomass and carbon** fills in once a QSM exists.

1. Choose the **Fallback species** for unassigned trees, or **Custom…** and type your own values.
2. Under **More options**, check **Wood density** (basic density, kg/m³), **Density ±1σ**, **Carbon fraction** and **Branch vol. ±** (the relative uncertainty of branch volume, 25 % by default).
3. Read the plot totals: **Σ biomass**, **Σ carbon** and **Σ CO₂e**, each ± its 95 % CI, and **Fallback trees**: how many trees fell back to the default species.

| Fallback species | Wood density | Carbon fraction |
|---|---|---|
| Scots pine | 400 ± 25 kg/m³ | 0.50 |
| Norway spruce | 385 ± 25 kg/m³ | 0.50 |
| Birch | 490 ± 30 kg/m³ | 0.50 |
| Aspen | 400 ± 30 kg/m³ | 0.50 |
| Oak | 650 ± 40 kg/m³ | 0.48 |

Woody biomass = density × (stem + branch volume); carbon = biomass × carbon fraction; CO₂e = carbon × 44/12. The intervals combine, in quadrature, the QSM's stem-volume interval, the branch-volume uncertainty, and each species' density and carbon-fraction errors. The values you set are remembered on this computer and shared with the [Report](help:report).

## 6. Take the results with you

- **Export CSV** writes every column of the table: metrics, the RANSAC DBH, stem volume and its CI, branch and total volume, biomass, carbon and CO₂e with their CIs.
- **Export .qsm** writes into the dataset's \`qsm/\` folder one \`.qsm\` file per tree and a \`forest.qsf\` manifest (an open format other QSM software reads), \`trees.obj\` with one object per tree for 3D software (shifted near the origin; the shift is in \`trees_origin.txt\`), and \`trees.ply\` in world coordinates, coloured by quality.
- **Open .qsm…** draws a \`.qsm\` or \`.qsf\` from other software as tubes beside the cloud, to compare.

> Log assortments come from the same QSM: [Stem bucking](help:bucking) cuts every modelled stem into sawlog, pulpwood and energy wood.

Next: [From trees to an inventory report](help:workflow-inventory-report).`,
  },
  {
    id: 'workflow-two-epochs',
    title: 'Two scans of one plot',
    group: 'workflows',
    summary: 'Put two clouds of one plot on each other, carry the corrected segmentation across with Tree Skeleton Transfer, then measure growth and surface change.',
    keywords: ['epoch', 'time series', 'multitemporal', 'registration', 'co-registration', 'ICP', 'TST', 'skeleton transfer', 'growth', 'increment', 'M3C2', 'change detection', 'kasvu', 'muutos', 'rekisteröinti'],
    related: ['register', 'finereg', 'tst', 'growth', 'm3c2', 'second-window', 'crosssensor', 'workflow-segment-plot'],
    body: `Two scans of the same plot — two years apart, or a terrestrial scan and a drone flight over it — seldom sit on each other, and segmenting the second by hand repeats work already done. This recipe registers the two clouds, carries the corrected segmentation of the first onto the second through the trees' skeletons, so tree 17 is tree 17 in both, and then measures what changed. The tools are in the **COMPARE** group.

Throughout, the **reference** (or *baseline*) is the cloud taken to be right — usually the earlier one, segmented and reviewed — and the **target** (or *moving* cloud) is the one that moves and receives the labels.

## 1. Prepare both clouds

1. Import both into one project; each becomes its own dataset ([Opening data](help:opening-data)).
2. In each, classify the ground and compute the terrain rasters in [Terrain](help:ground). The registration, the growth and the height options of the transfer use them.
3. Segment and review the reference completely ([From a plot to reviewed trees](help:workflow-segment-plot)). Every correction made here is carried over.
4. See how far apart they are: in [Layers](help:layers), **+ scene** adds the other dataset to the view as an overlay; or open the [second window](help:second-window) with the cameras linked in **world**.

## 2. Build the reference's skeletons

1. Open **Tree Skeleton Transfer** ([TST](help:tst)) with the reference open.
2. Under **1 · The two clouds**, choose the reference as the **Baseline**. Under **2 · Build the skeletons**, press **Build skeletons for** the reference. A TreeQSM is fitted to every tree; the skeletons are kept in \`skeletons.bin\` beside the dataset. A stopped build resumes from the trees already done.

## 3. Register: coarse, then fine

Decide by how far off the target is:

| The target is | Use |
|---|---|
| metres off, or tens of metres (a handheld GNSS, a local scanner frame) | **Cloud registration**, then Fine registration |
| centimetres off, the two otherwise georeferenced | **Fine registration** alone, starting **As they stand** |
| at an unknown heading and offset | Fine registration, starting from **Stem maps** or **Surface features** |

**Cloud registration** ([Cloud registration](help:register)):

1. **1 · The two clouds**: the **Reference** is the cloud with skeletons; the **Target** is the cloud that is off.
2. **2 · Measure the offset**: set **Search radius** (30 m by default; how far the skeletons may have to move), keep **Allow a small rotation (up to ±3°)** ticked, and press **Measure the offset**. The skeletons are voted onto the target's stems and crowns and refined tree by tree. Read how far the target **is off by**, **Stems matched**, **Their RMSE** and **Confidence**.
3. **3 · Check it by eye**: draw the skeletons over the target, or the two side by side under one camera.
4. **4 · Move the target**: **Move** the target by the measured offset. This is a lossless georeference shift: no point is rewritten, and **Undo the move** (under **More options**) shifts it back. A rotation is not applied by the shift; it stays in the stored measurement, which the transfer uses.

**Fine registration** ([Fine registration](help:finereg)), for the last centimetres in six degrees of freedom:

1. **1 · The two clouds**: pick the **Reference** and the **Moving** dataset.
2. **2 · Where the fit starts**: **As they stand** after Cloud registration; otherwise **Stems and crowns** (needs the ground in both), **Stem maps**, **Surface features**, **Stored skeleton alignment** or **An offset you know**.
3. **3 · Measure**: keep the defaults (**Freedom** Full · 6, **Finest cell** 5 cm, and **More options** as they are) and press **Measure**. Nothing moves yet. Read the error bars, **A moved point's uncertainty**, and the constraint line under the headline: a flat field constrains only height and tilt, and the panel says so.
4. **4 · Write the moved copy**: **Write** the moved copy. A new dataset is written beside the source with every label kept; the source is never touched. Use the copy as the target from now on.

## 4. Transfer the labels

1. Back in Tree Skeleton Transfer, under **1 · The two clouds**, pick the **Target**.
2. If the panel says *The two clouds are not in the same height*, set the **Baseline** and **Target** heights under **More options** of **4 · Transfer the labels** to **Above its ground** for the side in elevation (it needs the ground class).
3. Press **Transfer the labels to …** and confirm. A target point within **Max distance** of a skeleton takes that tree's id and its stem or branch class; with **Label points beyond the distance too** ticked (the default), a point farther out still takes the nearest tree's id, without a class, so a leafy crown stays with its tree. The target's existing labels are replaced.
4. **5 · Compare side by side** shows baseline and target under one camera, with **Save view** to come back to the same view later.
5. Open the target and review it with [Tree review](help:review): new trees, fallen trees and points too far from any skeleton need your eye.

## 5. Measure the change

**Tree growth** ([Tree growth](help:growth)) — per tree, with the later epoch open:

1. Choose the **Earlier** scan. Both must be segmented and have the terrain model.
2. Set **Years between** (5 by default); under **More options**, **Match radius** (1.5 m) and **Form factor** (0.50; the volume growth is basal area × height × form factor, not a QSM volume).
3. Press **Measure growth**. Read **Matched trees**, **Mean Δ DBH**, **Mean Δ height**, **Volume growth**, **Harvested or fallen** and **New trees**.
4. **Colour trees by Δ DBH** or **Colour trees by Δ height** shows it on the trees; **Export CSV…** saves the table.

**M3C2 change detection** ([M3C2](help:m3c2)) — for the surfaces, tree or not:

1. With the later epoch open, pick the **Earlier** scan.
2. After a fine registration, press **Use the registration's error** so the level of detection counts the registration's own uncertainty (otherwise **Registration error** is 20 mm).
3. Press **Measure the change**. The mean, median and standard deviation of change, and the share that is **Significant** at 95 %, appear in the panel; the change map is a layer in [Layers](help:layers). Positive means the open cloud lies above the earlier one.

> A drone or aircraft cloud over a terrestrial plot? [ALS ↔ TLS join](help:crosssensor) matches the crowns from above to the stems from the ground and reports the detection rate by diameter class.

Both results also go into the [Report](help:report).`,
  },
  {
    id: 'workflow-inventory-report',
    title: 'From trees to an inventory report',
    group: 'workflows',
    summary: 'Plot boundary and expansion factors, the stand summary, density metrics, log bucking and a thinning plan, gathered into one self-contained report.',
    keywords: ['inventory', 'stand', 'plot', 'per hectare', 'expansion factor', 'basal area', 'density', 'bucking', 'thinning', 'report', 'HTML', 'PDF', 'inventointi', 'koeala', 'metsikkö', 'harvennus', 'apteeraus', 'raportti'],
    related: ['plotbound', 'inventory-module', 'density', 'bucking', 'thinning', 'report', 'workflow-qsm-biomass', 'command-line'],
    body: `Per-tree numbers become an inventory once they are tied to an area. This recipe sets the plot's boundary and edge correction, reads the stand summary, adds canopy density, log assortments and a thinning plan, and writes it all as one report.

Before you start you need the trees segmented and reviewed ([From a plot to reviewed trees](help:workflow-segment-plot)) and their metrics computed in the **Metrics** tab. For volumes, log assortments and biomass you also need the stem QSM ([Stem volume, biomass and carbon](help:workflow-qsm-biomass)).

Each dataset is one plot. For a stand measured on several plots, import each plot as its own dataset into the same project and go through the steps below for each; to run the same steps over many plots unattended, see [Command line and automation](help:command-line).

## 1. Set the plot boundary

1. Open **Plot boundary** in the **MEASURE** group ([Plot boundary](help:plotbound)).
2. Choose **Circle** — type the **Centre** and **Radius**, press **Pick the centre in the view**, or **Fit to the trees** — or **Rectangle** — type **X** and **Y** min and max, or **Fit to the trees**.
3. Press **Apply boundary**. It is saved beside the dataset as \`plot.json\`, and the Report, the Thinning simulator and the Inventory tab all read it.
4. Choose the edge correction under **2 · Edge correction** (the table below). The Inventory tab, the Thinning simulator and the report count boundary trees the same way.
5. Read **Stems / ha**, **Basal area / ha**, **Lorey's mean H** and, with a QSM, **Stem volume / ha** with its 95 % interval.

| Edge correction | A tree near the boundary counts |
|---|---|
| **None** | 1 if its stem centre is inside, 0 if not. Fast, but biased |
| **Halfcount** | 0.5 within the buffer you set |
| **Crown area** | the share of its crown disc inside the plot. The most defensible in mixed stands |

Each tree stands for its weight divided by the plot area in hectares — its expansion factor, the number of trees per hectare it represents. A 0.05 ha plot gives a whole tree an expansion factor of 20.

## 2. The stand summary

1. Open the **Inventory** tab ([Inventory](help:inventory-module)), pick the **Dataset** and press **Analyse the stand**.
2. Read the cards — **Trees**, **Stems/ha**, **Mean height**, **Dominant height**, **Mean DBH**, **Basal/ha** — then the DBH and height distributions, the DBH × height scatter and the tree map.
3. Check **Stand area** on the left: per-hectare figures use the plot boundary when one is set, otherwise the dataset's bounding box, which overstates the area of an irregular plot.

## 3. Canopy density

1. Open **Density metrics** in the **ANALYSE** group ([Density metrics](help:density)). It needs the terrain model.
2. Keep **Cell size** 2 m, **Lowest return** 0.2 m and **Canopy from** 2 m, or set your own, and press **Compute the metrics**.
3. Twelve height-above-ground rasters are written to the dataset's \`density/\` folder (\`.asc\` and \`.tif\`) and can colour the ground; the **Plot summary** adds Lorey's mean height, dominant height and plot basal area. **Export CSV** saves it, and the report takes the summary from here.

## 4. Log assortments

1. Open **Stem bucking** ([Stem bucking](help:bucking)). It needs the stem QSM.
2. Under **1 · Your market**, set **Stump height** (0.10 m) and the **Currency**, and check the assortments: Sawlog to a 16 cm top, Pulpwood to 7 cm, Energy to 5 cm, each with its log lengths and price per m³. Your table is kept for every project, and [Stem taper](help:taper) uses it too.
3. Read **2 · Plot totals** and **Total revenue**; **Export CSV** gives the logs per tree. Stump, logs and residue add up to the QSM's stem volume.

## 5. A thinning plan

1. Open **Thinning simulator** ([Thinning simulator](help:thinning)); press **Measure the trees** if it asks.
2. Under **1 · Target**, set the **Basal area to leave** (18 m²/ha by default) and **Which trees go first**: low thinning, quality, mixed or high thinning.
3. Under **2 · Strip roads**, set the **Heading** and the **Spacing** (20 m); **Width and reach** holds the **Width** (4 m) and the **Boom reach** (10 m).
4. Read **3 · The plan** — **Basal area**, **Trees**, **Volume removed**, **Revenue (est.)** — and press **Export the harvest list (CSV)**. The plan is advice only: nothing in the cloud changes.

## 6. Write the report

1. Open **Report** in the **ANALYSE** group ([Report](help:report)).
2. Fill in **Project name** and **Description**; under **More options**, above the button, check the **Plot area**, the **Fallback species** and the currency.
3. Under **2 · What goes in**, each part says whether its data is there — tree measurements, stem volume, biomass, density metrics, field validation, tree growth, M3C2, stem taper. Compute what is missing in its panel first.
4. Press **Save the report…** for one self-contained \`.html\` file, or **Preview**. To get a PDF, print the HTML from the browser.

> The report states where its plot area came from — a measured boundary, a bounding box or your own figure — and every per-hectare number divides by it. With the boundary, it also counts only the trees inside it, with your edge correction. Set the boundary first.`,
  },
  {
    id: 'workflow-tiles',
    title: 'Tiled data: tiles as one cloud and back',
    group: 'workflows',
    summary: 'Import LAS/LAZ tiles as one cloud, segment and correct across the tile borders, and write the same files back with tree ids — or cut any dataset into tiles on a grid.',
    keywords: ['tiles', 'tiled', 'tile', 'buffer', 'overlap', 'seam', 'grid', 'large area', 'blocks', 'block size', 'source tiles', 'tile map', 'export tiles', 'tiilet', 'tiili'],
    related: ['opening-data', 'segment', 'review', 'layers', 'workflow-export', 'tst', 'file-formats'],
    body: `Large areas are often delivered as square tiles, each with a buffer that reaches into its neighbours. On a tile border a branch can be in one file and its stem in the next, so a segmentation is hard to correct one tile at a time. PointCloudLabeler imports the tiles as **one cloud**: segmentation, Tree review, edits and the label transfer see one cloud, and a branch keeps its stem's tree id whichever tile it is in. Export writes the same files back.

## Import the tiles as one cloud

1. Open several LAS/LAZ files — Ctrl- or Shift-click them in the **File…** dialog, or drop them on the window — or a folder of them ([Opening data](help:opening-data)). PointCloudLabeler asks: **One cloud from the tiles** or **Each on its own**.
2. Choose **One cloud from the tiles**. The import dialog, **Import N tiles as one cloud**, has a **Tiles** section; the columns are read from the first file, and every tile must have each column you pick (their order in the files may differ).
3. **Overlapping buffers**:

| Choice | Use it when |
|---|---|
| **one copy of a point both tiles have** (default) | the buffers are exact copies of the neighbour's points: a point at exactly the same place is kept once, and the copy is remembered so the export writes it back |
| **each tile's own square** | the buffers are not exact copies (normalised or thinned tile by tile): each tile keeps only its own square. Give the **Tile size** the tiles were cut on, or leave it empty to use the middle of each overlap as the border |
| **keep every copy** | you want every point of every file, copies included |

4. Tick **Each tile was segmented on its own** when the tiles already carry tree ids from another program that numbered each tile from 1: the ids are made distinct, and trees cut at a seam are joined (as merges you can see and undo in [Tree review](help:review)).
5. Press **Import**. One dataset is made, on the grid of the first file.

A single LAS/LAZ can be imported the same way: tick **Keep as a tile** under **More options**.

Each point remembers its tile and its place in its file (12 bytes a point), as the columns \`source_tile\` and \`source_index\`. Colour by \`source_tile\` in [Display](help:display) to see the tile borders.

## Work across the borders

- **Layers** shows **Source tiles (N)**: the tile map, each file's extent drawn over the cloud with its number and name (**tile names on the map** hides them). With **each tile's own square** the extents are dim and the squares bright.
- [Segment](help:segment) runs over the whole cloud, so a tree on a border gets one id. For an area too large for one run, **Block size** splits it into blocks with a **Block margin** around each (at least the widest crown); a tree belongs to the block its stem stands in, so it keeps one id across the block borders. With 0 the program chooses blocks only when one run would not fit.
- The **tile chips** under the block settings grow only the chosen tiles again: their trees are found with the points around them as the margin, a tree found where it was keeps its id, and the rest of the cloud is not touched.
- Tree review, the editing tools and [Tree Skeleton Transfer](help:tst) work as on any dataset. The target of a transfer may be tiled differently from the source.

## Write the tiles back

For a dataset imported from tiles, **File → Export…** asks what to export: **One file**, or **Back to the N source tiles**. Choose the latter, tick the tiles to write (**all** / **none**), the **Format** (**As each source**, LAS or LAZ) and whether to write **The dataset’s classification**, and press **Export … tiles…**, which asks for a folder.

- Each file is written under its own name: the same points in the same order, every field as it was, with \`tree_id\` and \`semantic_class\` added as Extra Bytes. A file that already has those columns gets the values in its own columns.
- Points deleted in the editor are left out. A buffer copy left out at the import gets what its twin got.
- Nothing is cut to fit a file. When a file's own \`tree_id\` column is too narrow for the dataset's ids, it stays in the file, byte for byte, as \`tree_id_in_file\`, and the ids go in a new \`tree_id\`. A LAS 1.2 tile whose points the editor gave a class above 31 is written as LAS 1.4. The export says when either happened.
- The export reads the saved dataset — save first. It never writes into the folder of the source files, and never over a file unless asked. If the source files moved, the command line takes their new folder (\`sourceDir\`).

## Cut any dataset into tiles

The **Export cloud** dialog's **More options → Tiles → Split into tiles on a grid** writes one file for every grid cell with points: give the **size**, a **buffer** (points that far past a square go into that file too), an **origin** (empty: a multiple of the size) and the **names** pattern — \`{name}\`, \`{x}\` \`{y}\` (lower-left corner, metres), \`{col}\` \`{row}\`. Every other option of the dialog applies to each file. This works for any dataset, not only one imported from tiles.

From the command line or a script these are \`dataset.importTiles\`, \`export.tiles\` and \`export.grid\` ([Command line](help:command-line)).`,
  },
  {
    id: 'workflow-export',
    title: 'Exporting everything',
    group: 'workflows',
    summary: 'Every way out of PointCloudLabeler: point clouds as LAS, LAZ, text, PLY or E57, tables as CSV, rasters as GeoTIFF, survey drawings, QSM files, reports and video.',
    keywords: ['export', 'save as', 'LAS', 'LAZ', 'E57', 'PLY', 'CSV', 'GeoTIFF', 'DXF', 'GeoJSON', 'QSM', 'video', 'MP4', 'coordinate system', 'CRS', 'EPSG', 'vienti'],
    related: ['file-formats', 'saving', 'history', 'survey', 'ground', 'metrics-module', 'report', 'viewtools', 'figures-module', 'tst'],
    body: `Most results are files already: a panel writes them beside the dataset, or a button asks where to save. This page lists every way out. For what each format holds, see [File formats](help:file-formats).

## The point cloud: File → Export…

The cloud with every edit — tree ids, stem / branch / leaf labels, classes, deadwood and any extra columns — leaves through one dialog, **Export cloud**. Open it from **File → Export…** or **Export cloud…** in [History](help:history). It saves your edits first.

1. **Format**: **LAS**, **LAZ** (compressed), **Text**, **PLY** or **E57**. For LAS and LAZ, the **Version**: **1.2** for older tools, **1.4** for every class code. A cloud LAS 1.2 cannot hold is written as 1.4 and the export says so. Text asks for the **Delimiter** and a **header line**; PLY can be **ascii**.
2. **Columns**: the line says what goes in — X Y Z and the returns always, then tree ids, stem / branch / leaf, classification, intensity, the deadwood ids, the standard fields (GPS time, colour, scan angle and the other fields of the record) and every extra column. **Choose…** unticks any of them.
3. **Points**: when the Filters panel has a filter on, tick **Only what the view filters show** to export just that; the dialog lists what applies.
4. **More options**, closed until you need them:
   - **Precision**: **Native** (exact) or rounded to **1 mm**, **1 cm** or **10 cm**.
   - **Heights**: **Height above ground instead of elevation** (**DTM cell** sets the terrain grid), or a geoid conversion of ellipsoidal heights.
   - **System**: **Same as source**, or a coordinate system by EPSG code or name, or a proj4 string, to reproject. Height above ground and reprojecting cannot be combined. The source is the dataset's coordinate system, or the project's when the dataset records none; a LAS or LAZ states it either way.
   - **Tiles**: **Split into tiles on a grid** (see below).
5. Press **Export…** and choose where to save.

| Choice | What you get |
|---|---|
| **LAS 1.2** | point formats 0–3; the coordinate system as GeoTIFF keys; class names for codes 0–31. Classification has five bits and the scan angle whole degrees, so a cloud with a class above 31, a finer scan angle, near-infrared, the overlap flag or a scanner channel is written as LAS 1.4 instead — nothing is lost — and the export says so |
| **LAS 1.4** | point formats 6–8; the coordinate system as OGC WKT, with the vertical datum joined when one is recorded (systems WKT cannot express keep GeoTIFF keys); class names for every code |
| **TXT** | one row per point: x y z, intensity, returns, class, then every column by name; **delimiter** space, tab, comma or semicolon; optional **header line** |
| **PLY** | one typed vertex property per column; binary little-endian, or **ascii** |
| **E57** | one point cloud: position, intensity, colour, time and returns as standard attributes, every other column under an extension a reader may ignore |

The tree id and the semantic label travel as Extra Bytes columns named \`tree_id\` and \`semantic_class\`, so reading the file back into PointCloudLabeler restores them. Other programs see them as extra scalar fields. Every other column goes out in the type the dataset keeps it in — a float, or a double for times, ids and other values a float cannot hold exactly — so no value is rounded on the way out.

## Rasters

- [Terrain](help:ground) writes \`dtm\`, \`dsm\` and \`chm\` into the dataset's \`terrain/\` folder, each as an ESRI ASCII grid (\`.asc\`) and a georeferenced GeoTIFF (\`.tif\`) that opens straight in QGIS or ArcGIS. **Normalize · height above ground** there exports the cloud with Z as the height above ground.
- [Density metrics](help:density) writes twelve rasters to \`density/\`, also as \`.asc\` and \`.tif\`.
- A GeoTIFF states the dataset's coordinate system, or the project's when the dataset records none.

## Tables (CSV)

| Where | Button | Rows |
|---|---|---|
| Metrics tab | **Export CSV** | one per tree: metrics, QSM volume and CI, biomass, carbon, CO₂e |
| QC flags | **Export CSV** | every flag, every severity |
| Stems | **Stems CSV**, **Readings CSV** | one per stem; one per diameter reading |
| Branches | **Branches CSV**, **Measurements CSV** | one per branch; one per reading |
| Height, Virtual caliper, Click-to-measure-tree | **CSV** | the kept readings |
| Tree growth, Stem taper, ALS ↔ TLS join | **Export CSV** | one per tree or section |
| Density metrics, Stem bucking | **Export CSV** | the plot summary; logs per tree |
| Thinning simulator | **Export the harvest list (CSV)** | the trees to remove |

## Survey outputs

[Survey](help:survey) writes into the dataset folder: lines and areas as GeoJSON, DXF and CSV (**Save the line (GeoJSON, DXF, CSV)**) in \`survey/\`; contour lines as GeoJSON and DXF in \`terrain/\`; volume difference rasters (GeoTIFF) with a JSON summary; ortho images as PNG with a world file and as GeoTIFF; profiles as CSV, SVG and DXF; meshes as PLY and optionally OBJ, STL and DXF in \`mesh/\`; and points as DXF, a layer per class (**Write DXF**). Each tool adds its own ending to the **File name** (\`survey_volume.tif\`, \`survey_profile.dxf\`, …), and a run never replaces a file: it takes the next free name.

## Models, skeletons, reports, images and video

- **QSM** — **Export .qsm** in the Metrics tab writes \`.qsm\` files with a \`forest.qsf\` manifest, \`trees.obj\` and \`trees.ply\` into the dataset's \`qsm/\` folder ([Stem volume, biomass and carbon](help:workflow-qsm-biomass)).
- **Skeletons** — [Tree Skeleton Transfer](help:tst) exports the skeletons as TXT, CSV, PLY, LAS or LAZ, for the whole plot or one file per tree, and side-by-side images of a comparison.
- **Report** — **Save the report…** in [Report](help:report): one self-contained HTML file; print it to PDF from a browser.
- **Figures** — the [Figures tab](help:figures-module) renders publication images (PNG) with a specification beside each, so an image can be made again.
- **Video** — in [Views & video](help:viewtools), under **Animation**, pick a fly-through, a slice or a time lapse, tick **Record as a video** and play it: saved as MP4 where the system can encode it, otherwise WebM.

## New datasets

[Subset / extract](help:subset) and Fine registration's moved copy write new datasets inside the project rather than files: open them like any other, or export them as above.

## Tiles

The dialog's **More options → Tiles → Split into tiles on a grid** writes one file for every grid cell with points, with a buffer if you want one. A dataset imported from tiles can also go **Back to the source tiles**: the same files, written again with the tree ids. See [Tiled data](help:workflow-tiles).

> A file you send on contains whatever the export put in it — the coordinates, the tree ids, any extra columns. Untick what the recipient should not get.`,
  },
];
