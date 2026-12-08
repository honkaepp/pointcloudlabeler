import type { HelpTopic } from '../types';

// The tabs beside the editor: Data (scanner projects and
// co-registration), Inventory (a stand summary), Metrics (every tree
// measured, QSM, biomass, the CSV) and Figures (images for print).

export const TOPICS: HelpTopic[] = [
  {
    id: 'data-tab',
    title: 'The Data tab',
    group: 'modules',
    summary: 'Scanner files in E57, PTX/PTS and ASCII: list their scans, crop and merge them into one LAS/LAZ, and co-register scan positions.',
    keywords: ['data', 'preprocessing', 'E57', 'PTX', 'PTS', 'XYZ', 'ASCII', 'scanner project', 'scan positions', 'merge scans', 'crop', 'co-registration', 'tie points', 'sphere targets', 'ICP', 'multi-station adjustment', 'MSA', 'registration', 'rekisteröinti', 'esikäsittely'],
    related: ['opening-data', 'projects', 'register', 'finereg', 'file-formats', 'trouble-import'],
    body: `The **Data** tab is for scanner data that is not yet one registered cloud. A LAS, LAZ, PLY, E57 or text cloud you can use as it is does not need it: open it with **Open data…** and it goes straight to the editor (see [Opening data](help:opening-data)). Use this tab to choose scans from a multi-scan file, crop them to the plot, merge them into one LAS or LAZ, or align scan positions to each other first.

## The header

- **Open data…** and **Folder…** — the same door as everywhere else. A PTX file opened anywhere in the program comes to this tab.
- **Project coordinate system** — the system recorded for the project; **change** picks a preset, **Other EPSG code…** or **Not set**. It moves no points. A dataset that records no coordinate system of its own is taken to be in this one, and its exports and rasters say so; see [Projects](help:projects).

## E57 files

1. Press **+ Import E57 file**, pick the file with **Browse…**, give it an optional **Display name**, and press **Import**. The file is read for its scan positions and stays where it is; the list remembers it with the project.
2. Select the file on the left. On the right: its path, its number of scan positions, and its coordinate metadata if it carries any.
3. Under **Scan positions**, tick the scans to use (all are ticked at first; **Select all** / **Select none**). Each row gives the scan's name, its points in millions and tags: **I** intensity, **RGB** colour, **sph** spherical coordinates only. The total is shown below the list.
4. Optionally fill **Crop bbox**: X, Y and Z minimum and maximum, in the file's shared world frame after each scan's pose. Leave a field empty to keep that axis whole.
5. Press **Export region to LAS / LAZ** and choose where to save; the name offered is \`<name>_crop.laz\`. Each selected scan is read, its pose applied, cropped and merged into the one file.
6. Open that file with **Open data…** to bring it into the editor.

**Remove** forgets the file in this list; the .e57 itself stays on disk.

## PTX / PTS files

The same steps with **+ Import PTX / PTS**: the file's **Scan sections** are listed, ticked, optionally cropped and merged with **Export region to LAS / LAZ**. A PTX keeps each scan's pose, so its scans can be co-registered below before you export.

## ASCII point clouds

For a text file (.xyz, .csv, .txt, .asc) to turn into LAS or LAZ. **+ Import ASCII file** works out the delimiter, whether the first line is a header, the columns and a rough point count. Under **Column mapping**, pick the **X**, **Y** and **Z** columns (required) and, where the file has them, **Intensity**, **Red**, **Green**, **Blue**, **Classification** and **Time (GPS time)**; *— skip —* leaves one out. The mapping is saved as you change it. **Preview** shows the first lines, **Crop bbox** limits the area, and **Convert to LAS / LAZ** writes the file.

> Opening a text file directly with **Open data…** keeps every one of its columns; converting it here keeps only the fields above.

## Co-registration

When the scans of a project do not sit on each other, align their **scan positions** here before you export them. It works on the scans of the E57 and PTX files listed above; **Refresh** reads them again.

1. Pick the **Source (move this)** scan and the **Target (anchor)** scan.
2. Fill at least three **Tie points**: in each row the same physical point, its **Source world XYZ** and its **Target world XYZ**. **+ Add row** adds a row; **Load CSV** and **Save CSV** read and write them. Or press **🎯 Auto-match spheres** to detect sphere targets (7.5 or 14.5 cm radius) in both scans and fill the rows from the matched centres.
3. Press **Solve**. The new pose (a 4 × 4 matrix), each tie's **Residual** and the **RMSE** appear — green under 5 cm, red over 20 cm. Remove a tie with a large residual and solve again.
4. Press **Apply pose to source** to keep the pose.
5. Optionally refine it with **ICP fine-refinement**, which reads the scans' real points: **Method** **Point-to-point** (the default) or **Point-to-plane** (converges faster on stems, walls and ground), **Max iters** 30, **Max corr. dist (m)** 0.5. **Run ICP**, check the RMSE, then **Apply ICP pose to source**.
6. **3 · Multi-Station Adjustment** adjusts every scan at once from the sphere targets and flat patches they share. **Preserve roll + pitch** (on) trusts the scanner's levelling and solves only heading and position. **Run MSA over n scans** reports whether it converged, the RMSE before → after in millimetres, and for each scan its spheres, its shift (**Δ trans**, mm) and its turn (**Δ rot**, mrad); **Apply to n scans** keeps the result.

The poses are written to the project's records of those files, under \`preprocessing/\` in the project folder; the scanner files themselves are never changed. Export the scans again (step 5 under E57) to get the registered cloud. **Parameters**, folded at the bottom, holds every threshold of the sphere and plane detection, the matching, the adjustment and ICP, with **Reset** back to the defaults.

> To put two whole datasets already in the editor on each other — two epochs, two sensors — use [Cloud registration](help:register) and [Fine registration](help:finereg) instead.`,
  },
  {
    id: 'inventory-module',
    title: 'The Inventory tab',
    group: 'modules',
    summary: 'A stand summary of one dataset: trees, stems and basal area per hectare, mean and dominant height, the distributions and a tree map.',
    keywords: ['inventory', 'stand', 'plot summary', 'stems per hectare', 'stem density', 'basal area', 'dominant height', 'mean height', 'DBH distribution', 'height distribution', 'tree map', 'per hectare', 'runkoluku', 'pohjapinta-ala', 'valtapituus', 'inventointi'],
    related: ['metrics-module', 'report', 'plotbound', 'density', 'workflow-inventory-report', 'validation'],
    body: `The **Inventory** tab sums one dataset's trees into the figures a forester reports for a plot — how many trees, how dense, how tall and how thick — with the distributions and a map behind them. It uses the same per-tree measurements as [The Metrics tab](help:metrics-module) and writes nothing.

## What it needs

- The ground classified ([Terrain](help:ground)): heights are measured from it.
- The trees segmented and reviewed ([Auto-segment](help:segment), [Tree review](help:review)).
- Your edits **saved** in the editor: the tab reads the dataset as it is on disk.
- For true per-hectare figures, a **plot boundary** ([Plot boundary](help:plotbound)). Without one, the dataset's bounding rectangle is taken as the area — a rough estimate that overstates the area of a round or irregular plot.

## Step by step

1. Open the **Inventory** tab and choose the **Dataset**; the list gives each one's point count. Below it: the scanner type, the number of tiles and, after a run, the stand area and where it came from (*plot boundary* or *bbox estimate*).
2. Press **Analyze inventory**. Every tree is measured afresh in one pass over the whole cloud, so allow a minute or more on a large plot.
3. Read the cards and the charts.

## What you get

| Card | Meaning |
|---|---|
| **Trees** | The segmented trees (tree ids above 0). |
| **Stems/ha** | Trees per hectare of the stand area; below it, which area was used. With a plot boundary, the trees inside it, a tree on the edge counted with the edge correction set in [Plot boundary](help:plotbound); otherwise every tree. |
| **Mean height** | Mean tree height, m: each tree's highest point above the ground at the tree, over the trees with a height. |
| **Dominant height** | Top height, m: the mean height of the 100 thickest trees per hectare of the stand area, over the trees with a DBH and a height (inside the plot boundary when one is set); below it, how many trees. The same figure as in the Density metrics panel and the report. |
| **Mean DBH** | Mean diameter at breast height, cm, over the trees a diameter could be fitted to (*n/N fit*). |
| **Basal/ha** | Basal area per hectare, m², counted like **Stems/ha**, with the total of every tree below it (Σ). |

Below the cards:

- **DBH distribution** and **Height distribution** — histograms of the trees.
- **DBH × height** — the plot's height–diameter relation. A point far from the others is often a segmentation error worth a look in **Tree review**.
- **Tree map** — every tree at the base of its stem, the dot sized by its DBH and coloured by it, or, with **color** set to *species*, by the species assigned in [Tree review](help:review) (grey for none).

Each diameter is the best the dataset has: the forest pass's stem circle where that is newer than the tree labels, the RANSAC stem fit where it was run in the Metrics tab, and otherwise the circle fitted over 1.2–1.4 m above the ground. A tree without a diameter (its stem too thin, hidden or crowded to fit) counts in **Trees** and **Stems/ha** but not in the diameter figures.

## Tips and pitfalls

- The figures change only when you press **Analyze inventory** again — after editing trees, save and analyse again.
- *No DBH fits* in the DBH chart: check that the ground is classified, and try **Refine DBH (RANSAC)** in the Metrics tab.
- Stems/ha far too low on a round plot: the bounding rectangle was used. Draw the plot boundary.
- To turn these figures into a document, use [Report](help:report); to compare them with field measurements, [Field validation](help:validation); for density measures of the cloud itself, [Density metrics](help:density). The whole route is in [Inventory to report](help:workflow-inventory-report).`,
  },
  {
    id: 'metrics-module',
    title: 'The Metrics tab',
    group: 'modules',
    summary: 'Every tree of a dataset measured — height, DBH, basal area, crown — with refined stem fits, stem and branch volume (QSM), biomass and carbon, and the per-tree CSV.',
    keywords: ['metrics', 'per-tree', 'tree metrics', 'DBH', 'diameter', 'height', 'basal area', 'crown', 'lean', 'RANSAC', 'stem fit', 'QSM', 'TreeQSM', 'stem volume', 'branch volume', 'taper', 'biomass', 'carbon', 'CO2', 'wood density', 'uncertainty', 'confidence interval', 'CSV', 'export', 'rinnankorkeusläpimitta', 'pituus', 'tilavuus', 'biomassa', 'hiili'],
    related: ['inventory-module', 'workflow-qsm-biomass', 'review', 'qc', 'report', 'stems'],
    body: `The **Metrics** tab measures every segmented tree of a dataset in one pass and puts the results in a table: height, DBH, basal area and crown, and — when you ask for them — a refined stem fit, a stem model (QSM) with stem and branch volume, and biomass, carbon and CO₂e with their uncertainty. **Export CSV** writes the whole table.

## What it needs

- **The ground classified** — every height is measured from a ground model built from class 2. See [Terrain](help:ground).
- **The trees segmented** — tree ids above 0. See [Auto-segment](help:segment) and [Tree review](help:review).
- **Edits saved** — the tab reads the dataset as saved on disk, so press [[file.save]] in the editor first.
- Optional: stem, branch and leaf labels (the forest pass, or **Leaf–wood**). The diameter is then fitted to stem points first, and the QSM leaves the leaves out. Species set per tree in **Tree review**: biomass then uses each tree's own wood density.

## Step by step

1. Open the **Metrics** tab and pick the **Dataset**.
2. Check the **Parameters** and press **Compute metrics**. A bar shows the progress; **Cancel** stops without writing anything. The table fills, with summary cards above it.
3. For better diameters, open **Stem fit · RANSAC** and press **Refine DBH (RANSAC)**.
4. For volume, open **Stem QSM · taper + volume**, tick **Fit branches** if you want branch volume too, and press **Compute QSM**.
5. With a QSM computed, **Biomass & carbon** appears: check the fallback species and its density.
6. Press **Export CSV**.

## Per-tree metrics

| Setting | What it does | Default |
|---|---|---|
| **Crown cell** | The grid cell for the crown footprint: finer is more faithful and slower. | 0.25 m |
| **DTM cell** | The cell of the ground model heights are measured from. | 0.5 m |
| **Breast band** | The heights above ground the DBH circle is fitted over, around 1.3 m. | 1.2 … 1.4 m |

For each tree the table gives:

- **Height** — the tree's highest point above the ground model at the tree, m.
- **DBH** — a circle (Taubin fit) through the points in the breast band, cm: through the tree's stem-labelled points when it has enough of them (a spruce's breast band is mostly branches), otherwise through all of them. Where the forest pass has run and its stems are newer than the tree labels, the forest pass's stem circle is used. A tree no circle fits shows **—**.
- **Basal** — basal area, π · (DBH / 2)², m².
- **Crown** — crown area: the grid cells the tree covers seen from above, m². **Crown ⌀** — the diameter of a circle of that area, m.
- **Points** — the tree's point count.

The CSV adds the stem's position at its base (the axis through two band circles, carried down to the ground) and its **lean** from vertical in degrees. The cards above the table show **Trees**, **Mean height**, **Mean DBH** (with how many trees had a fit, *n/N fit*), **Mean crown ⌀** and **Σ basal area**. Click a column header to sort by it, again to reverse.

> A different breast band changes this table only. The other panels — QC, Report, Inventory, Validation, Thinning, Tree growth — always measure over 1.2–1.4 m, so they agree with each other.

## Stem fit · RANSAC

Refines the diameter where branches, a neighbour or undergrowth pull the plain circle off. It cuts the stem band into thin slices, fits a circle to each with RANSAC, runs a straight axis — which may lean — through them, and reads the diameter at 1.3 m. A tree keeps its first diameter when too few slices agree on a stem, or when the fit would be thicker than a fifteenth of the tree's height (a circle through a shrub's crown). Compute metrics first.

| Setting | What it does | Default |
|---|---|---|
| **Stem band** | The heights above ground used for the fit. | 1.0 … 3.0 m |
| **Inlier tol.** | How far from the circle a point may lie and still count as bark. | 0.03 m |
| **Iterations** | RANSAC tries per tree. | 600 |
| **Min inliers** | With fewer bark points the tree's DBH stays unfitted (—). | 12 |
| **Label stem points (semantic = stem)** | Also labels the fitted points as stem (1), written straight into the dataset; reopen it in the editor to see them. | off |

A refined DBH has a green dot in the table and \`ransac\` in the CSV's \`dbh_method\`, and a **Stem inliers** column appears. The fits are saved beside the dataset (\`stems.json\`), so the reports, the per-hectare figures, the growth comparison, the validation and every export use the refined diameter too.

## Stem QSM · taper + volume

A quantitative structure model: the stem as a stack of fitted circles, its taper and its volume. The stem is cut into horizontal slices, a circle fitted to each, and the volume summed as cone frustums between them. Each slice records how much of the stem's circumference was seen (in 12 sectors), and each circle's error is carried through to a 95 % confidence interval on the volume. Points labelled leaf (4) are left out of the fit but still count for the tree's height.

| Setting | What it does | Default |
|---|---|---|
| **Slice height** | The thickness of each slice; smaller follows the taper more finely but is noisier. | 0.25 m |
| **Min points / slice** | A slice with fewer points is skipped (counted as rejected). | 15 |
| **Min tree height** | Shorter trees — shrubs, regrowth — are skipped. | 3 m |
| **Fit branches** | Models the branches too. | off |
| **Method** | **Simple (one cylinder / component)** — fast, no hierarchy, with a **Branch voxel** of 0.10 m; or **TreeQSM (Raumonen 2013)** — cover sets, a branch hierarchy and cylinder chains. TreeQSM tries eight cover sizes and keeps the best, so it has nothing to set. | Simple |

The button reads **Compute QSM (stem)**, **(stem + branches)** or **(TreeQSM)** after what will run; **Cancel QSM** stops without writing. The result is kept beside the dataset (\`qsm.json\`) and comes back when you reopen the tab. Under the button: **Σ stem volume** with its 95 % interval, and with branches **Σ branch volume**, the number of branches and the total. Branch volume counts the branches only, so the stem is never counted twice.

New columns: **Stem vol m³**, **± 95 % CI**, with branches **Branch m³** and **Total m³**, and **Conf.** — how completely the stem was seen, 0–100 %: green from 80 %, yellow 55–80 %, red below (seen from one side). Click a row to show that tree's taper under it.

Three buttons turn the model into files and tubes:

- **Show tubes** draws every tree's cylinders in the editor's view: green measured all round, yellow seen from one side, orange radius corrected, red a gap bridged with no points.
- **Export .qsm** writes the dataset's \`qsm/\` folder: a \`.qsm\` file per tree with a \`forest.qsf\` manifest (an open format other QSM software reads), \`trees.obj\` with one object per tree for 3D software (coordinates near the origin; the shift is in \`trees_origin.txt\`), and \`trees.ply\` in world coordinates, coloured by quality.
- **Open .qsm…** opens a \`.qsm\` or \`.qsf\` from other software as tubes beside the cloud, to compare.

The **QC** panel flags trees whose stem model looks wrong — a stem that thickens upward, much of the volume bridged; see [QC](help:qc).

## Biomass & carbon

This section appears once a QSM exists, and every number updates the moment you change a setting:

- **Woody biomass** = wood density × (stem + branch volume), kg.
- **Carbon** = biomass × carbon fraction; **CO₂e** = carbon × 44/12.

Each tree uses the density of **its own species**, set in **Tree review**. Trees without a species use the fallback:

| Setting | What it does | Default |
|---|---|---|
| **Fallback species** | Scots pine, Norway spruce, birch, aspen or oak — each with its source — or **Custom…** | Scots pine |
| **Wood density** | Basic density (oven-dry mass per green volume) of the fallback; editing it switches to Custom. | 400 kg/m³ |
| **Density ±1σ** | Natural variation in density, for the uncertainty. | 25 kg/m³ |
| **Carbon fraction** | Carbon per oven-dry mass, for the fallback. | 0.50 |
| **Branch vol. ±** | The relative uncertainty of branch volume, for every tree. | 25 % |

The uncertainty combines each tree's QSM volume interval with its density and carbon-fraction errors, in quadrature, into 95 % intervals. **Species mix** counts the trees of each assigned species. A yellow note — and the **Fallback trees** card — says how many trees used the fallback density: a plot that is mostly fallback is not a species-aware estimate. A second row of cards gives **Σ stem vol**, **Σ biomass**, **Σ carbon** and **Σ CO₂e**, in kg or in t above 1,000 kg. The settings are shared with the [Report](help:report) panel and remembered.

## Export CSV

**Export CSV** writes the table, in its current sort order, one row per tree, to a file you name (offered as \`<dataset>_tree_metrics.csv\`):

| Columns | Meaning |
|---|---|
| \`tree_id\`, \`points\` | The tree and its point count. |
| \`height_m\`, \`dbh_m\`, \`dbh_method\` | Height and DBH in metres; how the DBH was measured, \`ransac\` or \`algebraic\`. |
| \`basal_area_m2\`, \`crown_area_m2\`, \`crown_diameter_m\` | Basal area and crown. |
| \`stem_inliers\`, \`stem_rmse_m\` | The RANSAC fit, where it was run. |
| \`base_x\`, \`base_y\`, \`base_z\`, \`lean_deg\` | The stem's base position and its lean. |
| \`qsm_stem_volume_m3\`, \`qsm_stem_volume_std_m3\`, \`qsm_stem_volume_ci95_m3\` | Stem volume, its σ and its 95 % half-width. |
| \`qsm_branch_volume_m3\`, \`qsm_branch_count\`, \`qsm_total_volume_m3\` | When branches were fitted. |
| \`qsm_confidence\`, \`qsm_completeness\`, \`qsm_accepted_slices\`, \`qsm_rejected_slices\` | How completely the stem was seen, how much of its height was modelled, and the slices used and skipped. |
| \`biomass_kg\`, \`biomass_ci95_kg\`, \`carbon_kg\`, \`carbon_ci95_kg\`, \`co2e_kg\`, \`co2e_ci95_kg\` | Biomass, carbon and CO₂e with their 95 % half-widths. |
| \`tqsm_…\` | With TreeQSM: its own attributes — volumes in litres, lengths, areas, crown measures, branch counts. |

The QSM and biomass columns appear only after a QSM run. Note that the CSV gives the DBH in metres while the table shows centimetres.

## Tips and pitfalls

- **DBH —** on many trees: the breast band missed the stem (a gap, an occlusion, branches). Try **Refine DBH (RANSAC)**, a wider **Breast band**, or check the ground classification.
- **Conf.** under 50 % on most trees: the stems were seen from one side only; more scan positions help.
- The table is the result of the last run. After editing trees, save in the editor and press **Compute metrics** again.
- For one tree at a time in the 3D view, see [Click-to-measure-tree](help:treehandle), [Stems](help:stems) and [Stem taper](help:taper). The whole route from a segmented plot to biomass is in [QSM to biomass](help:workflow-qsm-biomass).`,
  },
  {
    id: 'figures-module',
    title: 'The Figures tab',
    group: 'modules',
    summary: 'Images for print taken from the data: single frames, before-and-after pairs, two-dataset comparisons and the QC list, composed into one figure.',
    keywords: ['figures', 'figure', 'image', 'publication', 'paper', 'print', 'dpi', 'screenshot', 'render', 'before and after', 'comparison', 'compose', 'PNG', 'SVG', 'kuva', 'julkaisu'],
    related: ['qc', 'viewtools', 'second-window', 'report', 'workflow-two-epochs'],
    body: `The **Figures** tab makes images for a paper, a thesis or a report from the data itself rather than from a screenshot. A screenshot is too coarse for print, its type too small, and two screenshots never quite line up. Here a frame of the cloud is rendered at the pixel size you choose, with every point its view needs; the QC list is laid out at a width you choose and rendered at a pixel ratio you choose; and the cameras come from the data and are held between shots, so a pair lines up to the pixel. Beside every image a specification is written that takes it again. The tab only reads: it never changes a dataset.

## Before you start

- Choose a **Folder** — nothing is written without one — and a **Name**: every file starts with it.
- **Save** your edits in the editor. A frame shows the dataset as it is on disk.
- Every setting is remembered, also between sessions: the folder, the name, and a frame held for a pair.

## Where the images go

| Setting | What it does | Default |
|---|---|---|
| **Folder** | Where the images and their specifications are written (**Choose…**). | none |
| **Name** | The start of every file name, as in \`figure_oblique.png\`. | figure |
| **Rendered on** | **white**, the usual choice for print, or **dark**. | white |
| **Frame size** | Width and height in pixels, and the point budget for a frame. | 2400 × 1800 px, 24 M points |
| **Points coloured** | **by tree** (tree ids) or **by class** (stem, branch, leaf). | by tree |
| **Unlabelled in** | The colour of points with no label: a swatch or any colour. A darker tone often reads better on white. | the viewer's grey |
| **Heights** | **Matched** draws a cloud in elevation at its height above the ground when the other is normalised; **As stored** takes each file's heights; **Above ground** draws every cloud above its ground (needs a ground classification). | Matched |

The first frame that needs a cloud's ground surface builds it in one pass over the cloud — minutes on a large plot — and keeps it on disk, so later frames start at once.

## A single frame

Pick the **Dataset** and a **Direction**: **Oblique** (from the south-east, 25° up), **Side elevation** (level, from the south) or **Plan (top-down)** (north up) — or any bearing and angle above the horizon, where 0° puts the camera north of the subject and 90° east. **Unlabelled**: **shown** or **hidden**. Under **One tree only**, tick **isolate** and give the **tree id** and a margin (1 m). **Take the frame** writes \`<name>_<view>.png\`, with \`_tree<id>\` when one tree is isolated.

## A pair from one camera — before and after an edit

1. Press **1 · Take "before"**.
2. Go to the editor, make the edit and **save it** — the frame is rendered from the saved dataset, so an unsaved edit would not show.
3. Come back and press **2 · Take "after" + compose**.

The first frame's camera is held, even across a restart, so the two register, and \`<name>_pair.png\` is composed straight away. **forget it** drops a held frame.

## Two datasets, one camera per row

Choose the **Left** and **Right** datasets, the **Row 1** direction (by default side elevation, unlabelled hidden) and, if you like, a **second row** (by default oblique). Both columns of a row share one camera, derived from the box the two clouds share, so an object stands in the same place on both sides and an inherited tree id has the same colour. **isolate, in both columns** cuts the same tree id from each. **Distance** sets how far the camera stands, as a multiple of the fitted distance: 1 fills the frame, 2 stands twice as far. **Take the 1 × 2 comparison** (or 2 × 2) writes \`<name>_comparison.png\`.

## A panel

The **QC** list ([QC](help:qc)) drawn as a figure. Pick the **Dataset** and the **Checks** to include. The three QSM checks and the missing-DBH check start hidden, because on airborne data they fire on nearly every tree; **Read the counts** shows how many trees each check flags, **all checks** includes every one and **reset** goes back. Under **Layout**, the width in CSS px (480) sets the printed type size and the pixel ratio (4×) the dpi, for a printed width (8 cm) and a number of rows (6); the line below says the dpi and type size that gives. **Take the panel** writes \`<name>_qc_panel.png\` and \`<name>_qc_panel.svg\`.

## Compose what has been taken

Every frame and panel taken this session joins a list. Set the **Grid** — columns (2), gutter (70 px), margin (40 px) and printed width (16 cm) — and, if you like, a **Shared crop**: one rectangle cut from every rendered frame alike, so their registration survives (panels are never cropped). **Compose them** writes \`<name>_composed.png\`, and the line above it says whether it reaches 300 dpi at that width. **remove** takes one image off the list, **Clear the list** all of them.

## What is written

Each run writes, beside its images, a record (\`.json\`) of what was rendered — the camera, the points drawn, the frame's width and height in metres, the program version — and a specification (\`.spec.json\`). **Load a specification…** puts an image's settings back into the controls; press the section's button to take it again, for example after the data changed. The log at the bottom names each step, how long it took and what was written.

> Journals ask for about 300 dpi for a rendered cloud and 500 dpi for an image with type in it; the tab checks both and says when a figure falls short.`,
  },
];
