import type { HelpTopic } from '../types';

export const TOPICS: HelpTopic[] = [
  // ---------------------------------------------------------------- QC
  {
    id: 'qc',
    panel: 'qc',
    group: 'analyse',
    title: 'QC flags',
    summary: 'Flags the trees whose measurements look wrong (missing DBH, fused or fragmented crowns, odd slenderness, outliers) so you know which trees to fix first.',
    keywords: ['quality control', 'flags', 'anomaly', 'outlier', 'suspect trees', 'fused trees', 'under-segmented', 'over-segmented', 'show on trees', 'laadunvarmistus'],
    related: ['review', 'segment', 'metrics-module', 'rescan', 'display'],
    body: `The **QC — flags** panel checks every segmented tree against the rest of the plot and lists the ones that look suspect: a stem with no diameter fit, two trees fused into one, a fragment of a crown, a diameter that does not fit the tree's height. Each row says which check fired, why, and what to do. Clicking a row isolates that tree in the view so you can fix it on the spot in [Tree review](help:review).

It needs segmented trees ([Auto-segment](help:segment)) and classified ground ([Terrain](help:ground)), because height and DBH are measured above the ground surface; DBH is fitted over 1.2–1.4 m above ground. The four QSM checks appear only after a QSM has been computed in the [Metrics module](help:metrics-module). The panel only reads: it never changes the cloud.

## When to use it
- Straight after segmentation, to find the trees that need merging or splitting.
- After a QSM run, to find stems the scans saw from one side only.
- Before a report or an export, as a last check that every tree has a sensible DBH and height.

## Step by step
1. Open **QC — flag suspect trees** in the **ANALYSE** group of the left bar.
2. Click **Compute metrics**. This measures every tree (height, DBH, crown) in one pass over the cloud, and saves your edits first. If another panel has already measured this cloud, the flags appear at once.
3. Read the summary line, for example *12/15 flags on 9 of 240 trees*: flags shown / all flags, on how many distinct trees.
4. Narrow the list with the severity chips (**critical**, **warn**, **info**; info is hidden at first) and the check chips (one per kind of flag, with its count; **all checks** shows them all again).
5. Choose **sort**: **severity** puts the worst first, to triage the plot; **tree** keeps a tree's flags together, to fix one tree at a time.
6. Click a row: the tree is isolated, made the active tree and framed in the view. Fix it, save ([[file.save]]), then click **Re-run metrics**.
7. Click **Show on trees** to colour every tree in the view by its worst flag: red critical, amber warning, blue info, green none.

## The checks
"Robust σ" below is the plot's spread measured from the median absolute deviation, so a few bad trees do not hide the others.

| Check | Severity | Fires when | What to do |
|---|---|---|---|
| **no DBH fit** | critical | No circle could be fitted at breast height. Volume, basal area and biomass all depend on DBH. | Run **Refine DBH (RANSAC)** in the Metrics module, or check that the trunk is visible at 1.3 m. |
| **crown too big** | warning | Crown area more than 3 robust σ above the plot median (or over 3× the median when the crowns show no spread). | Probably two trees fused. Isolate it, lasso the half to peel off and use **Split off lassoed points → new tree** in Tree review. |
| **crown too small** | warning | Crown area under 15 % of the median and fewer than 10 % of the median point count. | A fragment of a neighbour's crown. Merge it into the right tree. |
| **slenderness** | warning | DBH ÷ height outside 0.3–4.0 cm per metre, which no real tree is. | The DBH fit caught a branch, or the height includes noise above the canopy. Check by eye. |
| **height–DBH curve** | warning | DBH over 1.6× or under 0.6× what the plot's own height–diameter curve gives for that height (needs 15 trees with both). | The stem fit caught a branch, a neighbour or a buttress, or the height is wrong (broken top, merged crown). |
| **tall outlier** | info | Height more than 4 robust σ above the plot median. | A real emergent tree, or a stray noise point in the crown. Inspect. |
| **short outlier** | info | Under 3 m and more than 3 robust σ below the median. | A shrub or seedling. Consider a higher **Min tree height** when segmenting. |
| **few points** | info | Fewer than 5 % of the median point count. | Occluded or far from the scanner; its metrics are noisier. |
| **QSM log** | warning | The QSM fit itself warned, for example a stem that thickens upwards. | Read the reason and check the stem. |
| **QSM coverage** | warning | The QSM saw less than 50 % of the stem's circumference. | Add a scan position on the missing side; see [Rescan advisor](help:rescan). |
| **QSM gaps** | warning | Fewer than half of the stem's slices could be fitted. | The volume interval will be wide; consider rescanning. |
| **QSM volume** | warning | Stem volume more than 4 robust σ above the plot median. | Probably a slice radius that ran away on a branch, a neighbour or noise. Click the tree's row in the Metrics tab to see its taper, fix the segmentation if a neighbour is in it, and re-run the QSM; a higher **Min points / slice** or a larger **Slice height** gives each slice more points. |

## What you get
- The list itself, and the same flags as badges in [Tree review](help:review).
- **CSV** saves \`qc-flags.csv\` with \`tree_id, check, severity, reason, hint\` for every flag, whatever the chips hide.
- **Show on trees** switches the [Display](help:display) colour mode to *Tree metrics* with *QC flag*.

## Tips and pitfalls
- A yellow note saying the metrics no longer match the cloud means trees were merged, split or re-segmented since they were measured: the ids in the list may point at other trees. Click **Re-run metrics**.
- **↻** re-reads the tree list and the QSM from disk without measuring again; it is what lets the panel notice that the metrics are out of date.
- A row that is dimmed has no known position; step to that id in Tree review instead.
- Closing the panel forgets its list; reopening shows it again only if the metrics are still valid.`,
  },

  // ----------------------------------------------------------- Point QC
  {
    id: 'pointqc',
    panel: 'pointqc',
    group: 'analyse',
    title: 'Point QC',
    summary: 'Labels every point of every tree as kept, or removed for reflectance, as an outlier or as moved by wind, in a point_quality column you can colour, filter and export.',
    keywords: ['noise', 'denoise', 'outlier removal', 'wind', 'reflectance', 'point_quality', 'filtering', 'scan position', 'kohina'],
    related: ['display', 'filters', 'opening-data', 'ground', 'segment'],
    body: `**Point QC** checks the points of each segmented tree in three stages and writes the verdict for every point into a new column, \`point_quality\`. Nothing is deleted.

1. **Reflectance**: a return whose reflectance is outside the expected band is not wood or leaf, but a glint, a wet surface or a partial hit.
2. **Outlier**: a point with too few neighbours close by is a stray: multipath, a bird, rain or an edge return.
3. **Wind**: a branch that moved between scans appears in one scan only. A point whose neighbourhood holds too few points from other scan positions was measured while the tree moved.

Each stage looks only at the points the previous one kept. The search radii and the number of other scans required change with height inside each tree, because a crown is sparser than a stem and moves more.

It needs segmented trees; a cloud with no tree ids is taken as one tree. Classified ground ([Terrain](help:ground)) is recommended: without it heights are measured from each tree's lowest point, and the result says so. The wind stage needs a scan-position id on every point, such as \`point_source_id\`; tick it under the extra columns when importing (see [Opening data](help:opening-data)).

## Step by step
1. Save your edits ([[file.save]]): the run works on the dataset as saved.
2. Open **Point QC — reflectance / outlier / wind** in the **ANALYSE** group.
3. Check the reflectance band and column, and choose the outlier method. Leave the rest at the defaults for a first run.
4. To try a few trees first, type their ids in **tree ids** (spaces or commas between them) and untick **write the point_quality column** for a report-only run.
5. Click **Run point QC**. **Cancel** stops it; nothing is written until the end.
6. Read the result and any notes. With the column written, colour the cloud by \`point_quality\` in [Display](help:display), or keep a range of it in [Filters](help:filters).

## Settings
| Group | Setting | What it does | Default |
|---|---|---|---|
| Reflectance | **min**, **max** | The band to keep, in the column's units (dB for a reflectance column). | −20, 5 |
| Reflectance | **column** | Column holding reflectance. Blank: a column named \`reflectance\` (or \`reflectance_db\`, \`refl\`, \`reflectivity\`, \`scalar_reflectance\`), else intensity (0–65535). | blank |
| Outlier | **radius** or **density (kNN)** | Radius: a point with fewer than **min neighbours** within the radius is an outlier. Density: a point whose mean distance to its **k** nearest neighbours is more than **std ×** standard deviations above the tree's average is an outlier. | radius |
| Outlier | **r low (m)**, **r high (m)**, **min neighbours** | Radius low and high in the tree, and the neighbours required. | 0.04, 0.12, 3 |
| Outlier | **k**, **std ×** | For the density method. | 8, 3.0 |
| Wind | **r low (m)**, **r high (m)** | Neighbourhood radius low and high in the tree. | 0.03, 0.10 |
| Wind | **other scans low**, **other scans high** | How many other scan positions must have points in the neighbourhood, low and high in the tree. | 2, 1 |
| Wind | **scan-id column** | Column with the scan-position id. Blank: \`point_source_id\`, \`pointcloud_id\`, \`scan_id\` or \`pointsourceid\` if present. | blank |
| Height ramp | **h low**, **h high** | Where the ramp starts and ends, as fractions of each tree's own height (0 its lowest point, 1 its top). Below **h low** the low values apply, above **h high** the high values, linearly between. | 0.60, 0.75 |
| Height ramp | **strata** | The tree is cut into this many height bands; each band uses the ramp value at its middle. | 5 |
| Scope | **min points / tree** | Trees with fewer points are not evaluated. | 50 |
| Scope | **DTM cell (m)** | Cell size of the ground surface used for heights. | 0.5 |
| Scope | **tree ids** | Trees to process; blank means all. | blank |
| Scope | **write the point_quality column** | Off: report only, the dataset is not touched. | on |

**Reset** puts every field back to its default.

## What you get
- The \`point_quality\` column: **1** kept, **2** reflectance, **3** outlier, **4** wind, **0** not evaluated (no tree id, deleted, or a tree below the size floor).
- A summary: trees and points evaluated; kept, reflectance, outlier and wind counts with their share of the evaluated points; how many were not evaluated; what was evaluated; and which columns the reflectance and scan ids came from.
- Notes when something limited the run: no ground, a dB-looking band tested against intensity, or no scan id (the wind stage did not run; the other two did).
- **By height decile (top first)**: kept points, outliers and wind points for each tenth of tree height. Outliers piling up in the top deciles mean the crown radius (**r high**) is too tight.
- **Remove the point_quality column** takes the column out of the dataset again. The labels are gone for good.

## Tips and pitfalls
- A run limited to **tree ids** rewrites only those trees' points; every other point keeps the label an earlier run gave it. So a large dataset can be done a few trees at a time. A run with **tree ids** blank rewrites the whole column.
- If the note says the band looks like dB but intensity was used, almost every point falls outside it. Import the reflectance column, or set the band in intensity units.
- The wind stage only acts on trees that more than one scan position saw.`,
  },

  // ------------------------------------------------------------- Rescan
  {
    id: 'rescan',
    panel: 'rescan',
    group: 'analyse',
    title: 'Rescan advisor',
    summary: 'A plan view of how well the scans saw each stem, and where one more scan position would cover the most poorly seen trees, exported as CSV or GPX.',
    keywords: ['coverage', 'occlusion', 'scan position', 'shadow', 'shadowed trees', 'GPX', 'heatmap', 'angular coverage', 'next scan', 'skannaus'],
    related: ['metrics-module', 'qc', 'layers', 'workflow-qsm-biomass'],
    body: `The **Rescan advisor** answers two questions while you can still go back to the plot: which trees did the scans see poorly, and where should the next scanner position go? It draws a top-down map of the plot with every tree coloured by how much of its stem's circumference the scans covered, arrows pointing to the side each poorly seen stem was not seen from, and numbered suggested scan positions.

It reads the QSM, so first compute one in the [Metrics module](help:metrics-module) (**Compute QSM**). The QSM divides each stem slice into twelve 30° sectors around the stem and notes which sectors hold points. A tree's **confidence** is the share of sectors seen, averaged up the stem with the thicker slices counting more: 100 % means seen all round.

## When to use it
- In the field, before packing up, to decide whether one more scan is worth it and where.
- In the office, to see why some trees have wide volume intervals or *QSM coverage* flags in [QC](help:qc).

## Step by step
1. Compute the QSM, then open **Rescan advisor — coverage heatmap** in the **ANALYSE** group. If the panel was already open, click **Refresh**.
2. Read the summary line: number of trees, **mean conf** (mean coverage) and how many trees are **shadowed**.
3. Move **Shadow <** to set which trees count as shadowed, and **Cluster radius** to set how close suggestions must be to merge.
4. Read the green numbered crosshairs on the map; the small **+N** beside each is how many shadowed trees it would relight. The list under **Suggested next scan positions** gives their coordinates.
5. Click a tree dot on the map, or a row under **Worst-covered trees**, to isolate that tree in the view.
6. Save the positions with **CSV**, or choose the coordinate system and click **GPX**.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Shadow <** | Trees with coverage below this are shadowed (a tree exactly at it is not): they get an arrow and propose a scan position. 30–95 %. | 70 % |
| **Cluster radius** | Proposed positions closer than this are merged into one. 1–10 m. | 3.0 m |
| **shadow arrows** | Draw the arrows. | on |
| **rescan spots** | Draw the suggested positions. | on |
| GPX coordinate system | The system the cloud's coordinates are in: the one recorded for the dataset, ETRS-TM35FIN (EPSG:3067), or a UTM zone (1–60, N or S). | the recorded one, else **not set** |

## What you get
- **Map**: north up, with a scale bar. Dots run from red (low coverage) through yellow (50 %) to green (seen all round); bigger dots are thicker trees. The yellow arrow points from a shadowed tree towards its widest run of unseen sectors; a longer arrow means a wider gap.
- **Suggested positions**: each shadowed tree proposes a point a few metres out on its unseen side (18 % of the plot's diagonal, between 2 and 8 m); proposals within the cluster radius are merged into their average. Positions that relight the most trees come first.
- **Worst-covered trees**: up to 20 shadowed trees, worst first, with coverage, DBH and the width of the gap in degrees.
- \`rescan-positions.csv\`: first the positions (\`idx, x, y, trees_relit\`), then a blank line and every shadowed tree (\`tree_id, x, y, confidence, shadow_azimuth_deg, gap_width_deg\`). Coordinates are in the cloud's own system, not GPS. The azimuth is in degrees counter-clockwise from the +X (east) axis, not a compass bearing.
- \`rescan-positions.gpx\`: one waypoint per position, named *Scan 1*, *Scan 2* and so on, in WGS84 latitude and longitude, for a handheld GPS or a phone.

## Tips and pitfalls
- **GPX** stays disabled until a coordinate system is chosen. The program cannot detect it, and the wrong one puts the waypoints far from the plot. Record the dataset's system in [Layers](help:layers) and it is picked automatically.
- With an older QSM the per-sector data is missing: the colours still work, but arrows and positions need the QSM computed again.
- Coverage says how much of the circumference was seen, not how densely. A suggestion is a starting point: check the sight lines on site.`,
  },

  // --------------------------------------------------------- Validation
  {
    id: 'validation',
    panel: 'validation',
    group: 'analyse',
    title: 'Field validation',
    summary: 'Compares the DBH and height the program measured with your own caliper and hypsometer readings, tree by tree, and reports bias, RMSE and R².',
    keywords: ['caliper', 'field data', 'ground truth', 'accuracy', 'bias', 'RMSE', 'R2', 'hypsometer', 'field plot', 'koealapuut', 'maastomittaus', 'rinnankorkeusläpimitta', 'lapimitta', 'pituus'],
    related: ['metrics-module', 'report', 'qc', 'file-formats', 'workflow-inventory-report'],
    body: `The **Field validation** panel checks the program's measurements against trees you measured in the field. Load a table of field trees with their positions; the panel pairs each field tree with a segmented tree and reports how far the two disagree, for DBH and for height, with a scatter plot.

It needs segmented trees with per-tree metrics, which need classified ground. When the panel opens it uses metrics another panel has already measured, or measures the trees itself; if there are none, click **Compute metrics**. The diameter compared is the best one available: the RANSAC diameter where **Refine DBH (RANSAC)** has been run in the [Metrics module](help:metrics-module), otherwise the circle fitted over 1.2–1.4 m above ground.

## The field file
- A text table (\`.csv\`, \`.txt\` or \`.tsv\`), one tree per row. The separator (semicolon, tab, comma or space), a header row and a decimal comma are detected.
- **X** and **Y** are required, in the same projected coordinate system as the cloud (for example UTM or ETRS-TM35FIN), not latitude and longitude.
- **DBH** in centimetres and **Height** in metres are optional; so are **Species** and a **Field id**. A 0 or an empty cell means "not measured" and is left out.
- Columns are matched by name where possible: \`x\`, \`easting\`, \`gps_x\`; \`y\`, \`northing\`, \`gps_y\`; \`dbh\`, \`diameter\`, \`d13\`, \`d_cm\`, \`lapimitta\`; \`height\`, \`h\`, \`pituus\`; \`species\`, \`puulaji\`; \`id\`, \`tree\`, \`puunumero\`.

For example, a header \`id;x;y;dbh;height\` and a row \`12;385120,4;6672301,9;24,7;18,2\`.

## Step by step
1. Open **Field-data validation** in the **ANALYSE** group.
2. Click **Load field CSV…** and pick the file. The line above the dropdowns shows the row count, the separator, whether a header was found and whether a decimal comma was detected.
3. Check the dropdowns: **X (easting)**, **Y (northing)**, **DBH (cm)**, **Height (m)**, **Species**, **Field id**.
4. Set **Search radius**: how far apart a field tree and a segmented tree may stand and still be paired (0.5–6 m, default 2 m).
5. Read the match line: *matched*, *field unmatched* (no tree within the radius) and *not claimed* (segmented trees with no field partner).
6. Switch between **DBH** and **Height** to see each one's figures and scatter plot.
7. Click **CSV** to save the pairs.

## How trees are paired
Each field tree gets at most one segmented tree and the other way round, by the position of the stem base. Of all pairs closer than the search radius, the panel takes the combination with the smallest total distance, so one tree cannot take a partner another tree needed.

## What the numbers mean
| Figure | Meaning |
|---|---|
| **Bias** | Mean of (program − caliper). Positive means the program overestimates. In cm for DBH, m for height. |
| **RMSE** | Root mean square of the differences about the 1:1 line; it includes the bias. |
| **R²** | Share of the variation explained by the fitted line; 1 is all of it. |
| **Linear fit** | Program ≈ slope × caliper + intercept. Slope 1 and intercept 0 is perfect agreement. |
| **Pairs** | Matched trees measured on both sides: the trees every figure rests on. |

A yellow note counts matched pairs left out because one side had no usable value. The scatter plot puts the field value across and the program's up — DBH in centimetres, height in metres — with the dashed 1:1 line and the green fitted line. Below it are up to 50 unmatched field rows.

## What you get
- \`field-validation.csv\`: one row per matched pair, then one per unmatched field tree: \`field_id, field_x, field_y, caliper_dbh_cm, pointcloudlabeler_dbh_cm, dbh_diff_cm, hyp_height_m, pointcloudlabeler_height_m, height_diff_m, match_distance_m, status\` (\`matched\` or \`unmatched\`).
- The DBH figures go into the [report](help:report) as its field-validation section, until you open another dataset.

## Tips and pitfalls
- Many unmatched trees usually means the coordinates are in another system or shifted. Compare a few positions in the view before widening the radius.
- Keep the radius below the usual distance between neighbouring trees, or neighbours get paired.
- Closing the panel forgets the loaded file.`,
  },

  // ------------------------------------------------------------ Density
  {
    id: 'density',
    panel: 'density',
    group: 'analyse',
    title: 'Density metrics',
    summary: "Height statistics of the returns above ground (mean, percentiles, canopy cover, return density) for the whole plot and as rasters, plus Lorey's mean height and dominant height.",
    keywords: ['area-based', 'ABA', 'lidR', 'FORTLS', 'percentiles', 'canopy cover', 'return density', 'height metrics', 'rasters', 'GeoTIFF', "Lorey's height", 'dominant height', 'latvuspeitto', 'valtapituus'],
    related: ['ground', 'layers', 'report', 'plotbound', 'metrics-module'],
    body: `The **Density metrics** panel computes the classical area-based forestry metrics of the point cloud: how the heights of the returns above the ground are spread, how dense the returns are, and how much of the ground the canopy covers. It gives one summary for the whole plot, and the same statistics as twelve raster maps.

It needs classified ground, because every height is measured above a ground surface built from the ground points: run [Terrain](help:ground) first. Trees need not be segmented; when they are, the panel adds Lorey's mean height, dominant height and the plot's basal area from the per-tree metrics.

## When to use it
- To feed area-based (ABA) models or compare plots with lidR-style metrics.
- To map canopy height, gaps and canopy cover across a plot.

## Step by step
1. Open **Forestry density metrics** in the **ANALYSE** group.
2. Set **Cell size (m)**, **Min height (m)** and **Canopy threshold (m)**.
3. Click **Compute density metrics**. **Cancel** stops the run; nothing is written until the end.
4. Read the **Plot summary**, and click **Export CSV** to save it.
5. Open [Layers](help:layers): the twelve rasters are listed there, hidden. Switch one on to colour the ground by it.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Cell size (m)** | Size of a raster cell, 0.5–10 m. | 2.00 |
| **Min height (m)** | Returns lower than this above the ground are left out, 0–3 m. Ground points are always left out. | 0.20 |
| **Canopy threshold (m)** | Height above ground that counts as canopy, for canopy cover, 0.5–10 m. | 2.00 |

## What the numbers mean
Every height figure is over the non-ground returns at or above **Min height**, in metres above the ground.

| Figure | Meaning |
|---|---|
| **Returns** | Returns used, in millions, and the return density in points per m² over the cells that hold returns. |
| **Mean ± SD** | Mean height and its standard deviation (sample, n − 1). |
| **Median (P50)**, **P25 → P95**, **P75 / P90** | Height percentiles: P90 is the height 90 % of returns are below. Interpolated as R does by default. |
| **Skew · Kurt** | Shape of the height distribution: skewness, and excess kurtosis (0 for a normal distribution), as lidR computes them. |
| **Canopy cover** | Share of first returns at or above the canopy threshold. A dataset without return numbers uses all returns, and the line says so. |
| **Lorey's mean height** | Mean tree height weighted by basal area, over the trees with both a DBH and a height. |
| **Dominant height** | Top height: the mean height of the 100 thickest trees per hectare, over the trees with both a DBH and a height. The hectares are the plot boundary's when one is set, else the rectangle around the trees; the note says how many trees and which area. The same figure as in the Inventory tab and the report. |
| **Plot basal area** | Sum of the trees' basal areas from DBH, in m² for the whole plot, not per hectare. |

Each raster cell holds the mean, SD, CV (SD ÷ mean), skewness, kurtosis, P25, P50, P75, P90, P95, the return density (points per m²) or the canopy cover (0–1) of the returns in that cell.

## What you get
- A \`density\` folder inside the dataset's folder with each raster as an ASCII grid (\`.asc\`) and a GeoTIFF (\`.tif\`): \`height_mean\`, \`height_sd\`, \`height_cv\`, \`height_skew\`, \`height_kurt\`, \`height_p25\`, \`height_p50\`, \`height_p75\`, \`height_p90\`, \`height_p95\`, \`density\` and \`canopy_cover\`. A new run overwrites them.
- \`density_metrics.csv\` from **Export CSV**: \`metric, value, unit\` rows for the settings, every plot figure and, when available, the per-tree figures.

## Tips and pitfalls
- The per-tree part measures the trees when the panel opens, unless another panel already has; on a large cloud this takes a while.
- Small cells hold few returns each, which makes the per-cell skewness, kurtosis and top percentiles noisy.
- The plot summary stays when you close the panel, until you open another dataset, and the [report](help:report) takes it from here; a later **Run density now** in the report replaces it there.`,
  },

  // ------------------------------------------------------------ Bucking
  {
    id: 'bucking',
    panel: 'bucking',
    group: 'analyse',
    title: 'Stem bucking',
    summary: 'Cuts each modelled stem into sawlogs, pulpwood and energy wood by your own lengths, top diameters and prices, and totals the volume and value for the plot.',
    keywords: ['apteeraus', 'log assortments', 'sawlog', 'pulpwood', 'energy wood', 'tukki', 'kuitu', 'energiapuu', 'timber value', 'price', 'currency', 'revenue'],
    related: ['metrics-module', 'thinning', 'taper', 'report', 'workflow-qsm-biomass'],
    body: `The **Stem bucking** panel simulates how a harvester would cut each tree into logs (apteeraus). Starting at the stump it takes the first assortment in the list whose minimum top diameter a log can meet, cuts the longest allowed length that meets it, and moves up the stem. You get the volume and value of every assortment for each tree and for the plot.

It reads the stem taper from the QSM, so compute a QSM first in the [Metrics module](help:metrics-module). Logs are cut only where the QSM actually fitted the stem. Under a closed canopy the upper stem is often unseen, and nothing is sold from there.

## When to use it
- To estimate the timber value of a plot, or of single trees.
- To try another market's assortments or prices.

## Step by step
1. Compute the QSM, then open **Stem bucking (log assortments)** in the **ANALYSE** group.
2. Set **Stump height (m)** and the **Currency**.
3. Edit the assortment table to match your market. The results update as you type.
4. Read **Plot totals**.
5. Click a tree under **Per tree — sorted by revenue** to see its stem profile and isolate it in the view.
6. Click **Export CSV** to save the per-tree results.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Stump height (m)** | Height of the first cut above the ground. | 0.10 |
| **Currency** | Symbol or code for prices and revenue, such as EUR, USD or kr. Shared with the Thinning simulator and the report, and kept for every project. | the euro sign |
| **lengths (m)** | The log lengths allowed for an assortment, separated by commas; taken when you leave the field or press Enter. | see below |
| **min top** | The smallest top-end diameter the assortment accepts, in cm. | see below |
| price per m³ | The price of one cubic metre; the column is headed with your currency. | see below |

The defaults are a Nordic softwood market:

| Assortment | Lengths (m) | Min top (cm) | Price per m³ |
|---|---|---|---|
| Sawlog | 3.7 to 5.5 in 0.3 m steps | 16 | 60 |
| Pulpwood | 2.7 to 4.8 in 0.3 m steps, and 5.0 | 7 | 30 |
| Energy | 2.0 to 5.0 in 0.5 m steps | 5 | 15 |

The order of the rows is the priority. **+ Add class** adds a row at the end (*Custom*, 5 cm, 3.0 m, 10 per m³); **✕** removes a row; **Reset to Nordic defaults** restores the table. The table and the stump height are saved as preferences, for every project: they stay when the panel closes and after a restart. [Stem taper](help:taper) cuts its stem with the same table, and a change in either panel shows in both. The tree you picked in the list also stays picked while the panel is closed.

## What you get
- **Plot totals**: number of trees, the **measured stem** volume (the QSM's stem volume) and the **logged** volume in m³; a coloured bar and one row per assortment with its volume, share of the measured stem and revenue; **Waste**, the stump plus the measured stem above the last cut; and **Total revenue**.
- A yellow note counts stems fitted to less than 80 % of the tree's height. Their upper logs are missing, so their volume and value are too low.
- **Stem profile** of the selected tree: the measured outline, the logs as coloured bands with their lengths, and the stump as a dashed line. The line below gives the number of logs, the height, how high the stem was fitted, the revenue and the waste in litres.
- \`bucking.csv\`: one row per tree with \`tree_id, height_m, measured_top_m, stem_volume_m3\`, each assortment's volume and revenue (\`saw_m3\`, \`pulp_m3\`, \`energy_m3\` and so on), \`stump_m3, residue_m3, waste_m3\` and the total revenue. Revenue columns end in the currency's letters when it is written in letters (\`saw_revenue_\` and then, say, \`sek\`), or are just \`revenue\` when it is a symbol.

## Tips and pitfalls
- Logs, stump and waste are measured on the same taper as the QSM's stem volume, so they add up to it.
- The cutting is greedy, from the stump up with the most valuable assortment first, like a harvester without an optimiser; it does not search for the most valuable cutting pattern. Branch wood is not included.
- For one stem measured by hand, see [Stem taper](help:taper), which cuts it with this same table.`,
  },

  // ----------------------------------------------------------- Thinning
  {
    id: 'thinning',
    panel: 'thinning',
    group: 'analyse',
    title: 'Thinning simulator',
    summary: 'Lays out strip roads and picks the trees to remove until the stand reaches your target basal area, with removed volume, an estimated revenue and a harvest list.',
    keywords: ['harvennus', 'harvennuksen simulaatio', 'basal area', 'pohjapinta-ala', 'strip roads', 'ajoura', 'ajourat', 'harvester', 'boom reach', 'low thinning', 'high thinning', 'harvest plan'],
    related: ['bucking', 'plotbound', 'review', 'metrics-module', 'qc'],
    body: `The **Thinning simulator** (harvennus) plans a thinning of the plot. You set the basal area to leave and the strip-road layout; the panel removes the trees standing in the roads, then picks more trees within the harvester's boom reach, in the order your strategy gives, until the target is met. Nothing in the cloud is changed: it is a plan to look at and export.

It needs segmented trees with per-tree metrics (position and DBH; heights need classified ground). When the panel opens it uses metrics another panel has already measured, or measures the trees itself; if there are none, click **Compute per-tree metrics**. Optional: a QSM from the [Metrics module](help:metrics-module) gives measured volumes and adds taper reversals to the stem-quality term, species set in [Tree review](help:review) give species-specific volumes, and a plot drawn in [Plot boundary](help:plotbound) gives an exact plot area and limits the plan to the trees inside it.

## Step by step
1. Open **Thinning simulator (harvennus)** in the **ANALYSE** group.
2. Set **Target BA (m²/ha)**, the basal area to leave standing.
3. Check **Plot area (ha)**. With **auto** ticked it is the defined plot boundary, or else the rectangle around the trees; the note beside it says which. With the boundary, trees outside it are left out of the plan and trees on its edge count toward the basal area with the edge correction set in [Plot boundary](help:plotbound). Untick **auto** to type your own area; every tree then counts whole.
4. Choose a **Strategy**, set the **Price** and the **Species (default)**.
5. Under **Strip roads (ajourat)**, set the heading, spacing, width and boom reach.
6. Read the plan view and the figures. Click a tree on the plan, or in the **Removed** list, to isolate it in the view.
7. Click **Export removed CSV** for the harvest list.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Target BA (m²/ha)** | Basal area to leave, 6–32. | 18 |
| **Plot area (ha)**, **auto** | The area every per-hectare figure divides by. | auto |
| **Strategy** | Which trees go first; see below. | Low thinning |
| **Price** | One mixed-grade price per m³ for the revenue estimate, with the currency (shared with Stem bucking and the report). | 35 |
| **Species (default)** | Species for trees with none set in Tree review. Pine, spruce and birch get the Finnish national volume function (Laasasenaho 1982). | Scots pine |
| **Heading (°)** | Direction of the roads, 0–180°, counter-clockwise from the X axis: 0 runs east–west, 90 north–south. | 0 |
| **Spacing (m)** | Distance between road centrelines, 10–40. | 20 |
| **Width (m)** | Road width, 2–6. Every tree within half of it from a centreline is removed. | 4 |
| **Boom reach (m)** | How far from a centreline the harvester reaches, 4–12. Trees beyond it stay. | 10 |

### Strategies
Every tree in reach gets a score, and the highest scores are removed first:
- **Low thinning — small + suppressed out**: 70 % small diameter, 30 % stem quality.
- **Quality — defective stems first (lean, taper)**: 80 % stem quality, 20 % small diameter.
- **Mixed — quality + small (50/50)**: half each.
- **High thinning — large overstorey out**: 70 % large diameter, 30 % stem quality.

"Stem quality" is the stem defects the program measures: a **lean** beyond 5° from vertical (from the per-tree metrics; a full defect from 10°), and, with a QSM, a **taper reversal** — the stem thickening upward, as at a fork, a burl or a heavy whorl. The worse of the two counts. How well the scans saw a stem is not a defect and is not scored. It is not a grading of the wood either: rot, sweep and branchiness are not measured. With neither a lean nor a QSM on any tree, its share goes to the diameter term, and the panel says so.

## What you get
- **Plan view**: roads as yellow bands with dashed centrelines, and the trees coloured **in road** (red), **selected** (light red), **keep** (green) and **unreachable** (grey, beyond boom reach). Bigger dots are thicker trees.
- **Basal area (m²/ha)** before, after and removed; **Trees** before, after and removed, split into in roads, selected and unreachable.
- **Volume** removed in m³, with where it came from: measured by the QSM, the national volume function, or a form factor (basal area × height × 0.5).
- **Revenue (est.)**: removed volume × price.
- The **Removed** list, largest DBH first (up to 200 shown; the CSV has all).
- \`thinning-removed.csv\`: \`tree_id\`, \`reason\` (\`road\` or \`selected\`), \`x, y, dbh_cm, height_m, ba_m2, volume_m3\`, \`volume_source\` (\`qsm\`, \`laasasenaho\`, \`formFactor\` or \`none\`) and \`confidence\` (QSM coverage, 0–1).

## Tips and pitfalls
- Trees without a DBH fit have no basal area: they are in none of the figures and not in the harvest list. A yellow note counts them; fix them with [QC flags](help:qc) or **Refine DBH (RANSAC)**.
- *Target not reached* means every tree in reach is already selected: lower the road spacing, raise the boom reach or relax the target.
- Without a plot boundary every tree in the cloud counts toward the basal area. If the cloud reaches beyond the plot, set the boundary in [Plot boundary](help:plotbound), or crop the cloud ([Subset](help:subset)).
- The same inputs always give the same plan. For a value split by assortment, see [Stem bucking](help:bucking).`,
  },

  // ------------------------------------------------------------- Report
  {
    id: 'report',
    panel: 'report',
    group: 'analyse',
    title: 'One-click report',
    summary: 'Collects what has been measured for the dataset into one self-contained HTML report (tables, charts and methods) that opens in any browser and prints to PDF.',
    keywords: ['HTML', 'PDF', 'print', 'inventory report', 'summary', 'export report', 'deliverable', 'raportti', 'inventointi'],
    related: ['metrics-module', 'validation', 'density', 'plotbound', 'workflow-inventory-report', 'command-line'],
    body: `The **Report** panel gathers what the other panels have computed for the open dataset and writes it as a single \`.html\` file: headline figures, distributions, a plot map, a per-tree table, and a methods section with references and the program version. Every chart is drawn inside the file, so it looks the same on any computer, and you can print it to PDF from a web browser.

Only per-tree metrics are required (segmented trees and classified ground); the panel measures the trees when it opens if no other panel has. Every other section appears only when its analysis has been run.

## Step by step
1. Open **One-click report (HTML / PDF)** in the **ANALYSE** group. *Gathering analytics* shows while it loads.
2. Fill in **Project name** (taken from the dataset name) and, if you like, a **Description** such as the location and date.
3. Check **Plot area (ha)**. With **auto** ticked it is the defined plot boundary, or else the rectangle around the trees; the note says which. Untick **auto** to type your own. The line below it says which trees the per-hectare figures count.
4. Choose the **Fallback species** and set the **Unit price** and currency.
5. Look at **Report sections**: a filled dot means the section will be in the report, and the note says what is missing. Density metrics are the last run of the [Density metrics](help:density) panel on this dataset; with none, click **Run density now (DTM required)**.
6. Click **Download report** and choose where to save it; the file is named after the project, \`<project name>-report.html\`. **Open preview** shows the same report inside the program; **Close** or Esc closes it, and its **Download report** saves it.
7. For a PDF, open the file in a web browser and print it to PDF.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Project name** | Title on the cover and in the file name. | dataset name |
| **Description** | One or two short lines under the title. | empty |
| **Plot area (ha)**, **auto** | The area every per-hectare figure divides by. | auto |
| **Fallback species** | Wood density for trees with no species set in [Tree review](help:review); the line below shows its basic density (kg/m³) and carbon fraction. **Custom density (set in Metrics)** uses your own figure. Shared with the Metrics module. | as in Metrics |
| **Unit price** | One mixed-grade price per m³ for the revenue line; the currency is shared with Stem bucking and the Thinning simulator. | 35 |
| **Run density now** | Computes density metrics with 2 m cells, 0.2 m minimum height and a 2 m canopy threshold. | — |

## What the report contains
- **Cover**: project name, date, the coordinate system (the one recorded for the dataset, else the project's, else *not set*) and description.
- **Plot at a glance**: stems per hectare, mean DBH ± SD, Lorey's mean height and dominant height (the mean height of the 100 thickest trees per hectare), basal area per hectare and in total; then the plot area and where it came from, which trees the per-hectare figures count, tree counts, median DBH (and how many diameters come from the RANSAC stem fit), mean height and mean crown area.
- **Volume · biomass · carbon** (with a QSM): stem volume per hectare with its 95 % interval, mean QSM coverage, above-stump biomass and CO₂-equivalent per hectare with 95 % intervals, and the species mix, including how many trees used the fallback density.
- **Revenue estimate** (with a QSM): the unit price × stem volume per hectare. Branch wood is not priced.
- **Field-data validation**: matched stems, DBH bias, RMSE and R² from [Field validation](help:validation).
- **Tree growth** and **M3C2 surface change**, from the [Tree growth](help:growth) and [M3C2](help:m3c2) panels.
- **Point-cloud density metrics**, from the Density metrics panel or **Run density now**.
- **Distributions**: DBH and height histograms and a DBH × height scatter plot.
- **Plot map** of the trees.
- **Per-tree** table of 50 trees: by stem volume with a QSM (DBH, height, volume, 95 % interval, coverage), else by DBH (DBH, height, basal area, crown area).
- **Stem taper measurements** from the [Stem taper](help:taper) panel: DBH, height and stem volume, and the volume in every assortment class of the shared table.
- **Methodology**: the methods and references behind the figures.

## Tips and pitfalls
- The report reads results; it does not compute them. Run the QSM and the other analyses first.
- Field validation, Tree growth, M3C2 and Stem taper hand their results to the report only while the dataset stays open; opening another dataset withdraws them. Tree growth and Stem taper keep their results for the session and hand them over again when you open their panel on the dataset again; run the others again.
- A density run in the [Density metrics](help:density) panel is picked up while the dataset stays open; a later run there, or **Run density now** here, replaces it.
- With the plot area from a boundary, the per-hectare figures (stems, basal area, stem volume, biomass, CO₂, revenue) count the trees inside it with the edge correction chosen in [Plot boundary](help:plotbound) — the figures that panel shows. Without a boundary, or with an area you typed, every segmented tree is divided by the area, and the report says so: if the cloud reaches beyond the plot, set a boundary or crop the cloud first ([Subset](help:subset)).
- **↻** reloads the results, for example after a new QSM run.`,
  },

  // --------------------------------------------------------------- Keys
  {
    id: 'keys',
    panel: 'keys',
    group: 'reference',
    title: 'Keyboard shortcuts',
    summary: 'Every keyboard shortcut in the editor, and how to change one: click it in the Keyboard shortcuts panel and press the new keys.',
    keywords: ['keybindings', 'hotkeys', 'shortcuts', 'rebind', 'keyboard', 'keys', 'reset shortcuts', 'pikanäppäimet', 'näppäinoikotiet'],
    related: ['command-palette', 'navigation', 'selection', 'labels', 'editor-layout'],
    body: `Every keyboard shortcut in the editor can be changed. The **Keyboard shortcuts** panel, behind the keyboard icon at the bottom of the left bar (with a dataset open), lists every action with its key. The table below shows your own keys too: change one, and it changes here.

Shortcuts with Ctrl on Windows and Linux use ⌘ (Command) on macOS: the program stores them as one "mod" key, so the same shortcut works on both. On macOS keys are shown as symbols, such as ⌘⇧Z. A dash (—) means the action has no key; you can still give it one, or run it from the [command palette](help:command-palette).

Shortcuts are ignored while you type in a text box, a number field or a dropdown, so typing a value never runs an action.

## All shortcuts
### File
| Action | Key | Notes |
|---|---|---|
| Open data (point clouds, archives, PTX) | [[file.import]] | See [Opening data](help:opening-data). |
| Save edits | [[file.save]] | See [Saving](help:saving). |
| Export cloud | [[file.export]] | LAS, LAZ, TXT, PLY or E57. |

### Edit
| Action | Key | Notes |
|---|---|---|
| Assign active id to selection | [[edit.assign]] | Follows the colour mode: tree id, standing or lying deadwood id, or the stem label in semantic mode. |
| Reset selection to 0 | [[edit.reset]] | Unassigns or unlabels the selected points. |
| New tree id | [[edit.newTree]] | Makes one more than the highest loaded id the active id. |
| Delete selected points | [[edit.delete]] | They can be restored. |
| Restore deleted in selection | [[edit.restore]] | Brings deleted points in the selection back. |
| Clear selection | [[edit.clearSelection]] | |
| Undo | [[edit.undo]] | See [History](help:history). |
| Redo | [[edit.redo]] | |
| Label selection as stem | [[edit.semStem]] | Semantic labels, in any colour mode; Colour by semantic shows them. See [Labels](help:labels). |
| Label selection as branch | [[edit.semBranch]] | |
| Label selection as leaf | [[edit.semLeaf]] | |
| Remove semantic label | [[edit.semUnlabel]] | |

### Mode
| Action | Key | Notes |
|---|---|---|
| Toggle camera / edit | [[mode.toggle]] | See [Selecting points](help:selection). |
| Toggle measure | [[mode.measure]] | Click two points to measure between them. |
| Command palette | [[view.palette]] | Every command and panel by name. |
| User guide (Help) | [[help.open]] | The **?** in a panel's title bar opens that panel's page. |

### View
| Action | Key | Notes |
|---|---|---|
| Top view | [[view.top]] | |
| Front view | [[view.front]] | |
| Side view | [[view.side]] | |
| Toggle Eye-Dome lighting | [[view.edl]] | Edge shading that brings out shape. |
| Perspective / parallel projection | [[view.ortho]] | Parallel keeps true scale everywhere. |

### Filter
| Action | Key | Notes |
|---|---|---|
| Toggle hide unassigned | [[filter.hideUnassigned]] | Hides points with no tree id. |
| Isolate active tree | [[filter.isolate]] | Shows only the active tree; press again to show all. |

### Colour
| Action | Key | Notes |
|---|---|---|
| Colour by tree id | [[colour.tree_id]] | See [Display](help:display). |
| Colour by height | [[colour.height]] | |
| Colour by intensity | [[colour.intensity]] | |
| Colour by classification | [[colour.classification]] | |
| Colour by semantic | [[colour.semantic]] | |
| Colour flat | [[colour.flat]] | |

## Keys of a panel

These keys work only while their panel or review is open, and there they come before the keys above: one key press does one thing. So a panel key may share its key with an editor shortcut on purpose — R marks a tree reviewed while [Tree review](help:review) has a tree selected, and resets the selection to 0 elsewhere. When the panel has nothing to do with the key (no tree selected, say), the key goes on to the editor's shortcut.

### Tree review
While the [Tree review](help:review) panel is open (not while **merge** is on).

| Action | Key | Notes |
|---|---|---|
| Previous tree | [[review.prev]] | |
| Next tree | [[review.next]] | |
| ✓ Reviewed, then the next tree | [[review.ok]] | With a tree selected; pressing it on a marked tree takes the mark off. |
| ⚑ Flag, then the next tree | [[review.flag]] | With a tree selected; again takes the flag off. |

### Stem & branch review
While the stem review or the branch review of the forest pass runs ([Auto-segment](help:segment)).

| Action | Key | Notes |
|---|---|---|
| Previous stem / branch | [[forestReview.prev]] | |
| Next stem / branch, without marking | [[forestReview.next]] | |
| It is right: mark it and go on | [[forestReview.ok]] | **OK ▶** of the stem review, **Right ▶** of the branch review. |
| End the review | [[forestReview.end]] | In the stem review it first ends a click mode. |

### Stem review
| Action | Key | Notes |
|---|---|---|
| Move: click the centre of the stem | [[stemReview.move]] | Press again to leave the click mode. |
| Radius: click on the bark | [[stemReview.radius]] | |
| Add: click a stem that has none | [[stemReview.add]] | |
| Fit the circle (virtual caliper) | [[stemReview.fit]] | |
| Delete the stem | [[stemReview.delete]] | Deletes the stem, never the selected points. |

### Branch review
| Action | Key | Notes |
|---|---|---|
| Move the branch to the other tree | [[branchReview.move]] | An ordinary edit: [[edit.undo]] takes it back. |
| Look at the branch again | [[branchReview.look]] | |

### Cross-section slab
While the slab of the [Cross-section slab](help:slab) panel is on.

| Action | Key | Notes |
|---|---|---|
| Step the slab back one thickness | [[slab.back]] | Down, for a horizontal slab. |
| Step the slab on one thickness | [[slab.forward]] | Up, for a horizontal slab. |

Some keys are fixed and not in the list: while a selection shape is being drawn, Enter or Space finishes a polygon, Backspace or Delete takes back its last corner and Esc drops the shape; Esc also clears a distance measurement and ends a click mode (picking a point, editing stems, dragging trees apart). Each takes the key for itself, so the editor's shortcut on the same key does not run as well.

## Changing a shortcut
1. Open **Keyboard shortcuts**.
2. Click the key button beside the action. It reads *press…*.
3. Press the new combination: hold Ctrl (⌘ on macOS), Shift or Alt and press the key. Pressing a modifier alone waits for the key; Esc cancels.
4. The new key works at once and is remembered. If another action live at the same time had that key, it loses it and shows —. A panel's key and an editor shortcut can keep one key between them: the panel's works while the panel is open, the editor's elsewhere.

- **✕** removes an action's key.
- **↺** restores that action's default; it is highlighted when the key differs from the default, and its tooltip names the default.
- **Reset all to defaults** asks first, then restores every shortcut.
- A key shared on purpose is shown under the action, as *also elsewhere: …* or *also in Tree review: …*.
- A red outline marks a key two actions live at the same time share. That can only come from an older settings file; give one of them another key.

> Esc cancels recording, so it cannot be recorded as a new key. To give **Clear selection** or **End the review** its Esc back, press its ↺.

Mouse gestures are fixed and not in this list: left-drag rotates, right-drag pans and the wheel zooms; in Edit mode Shift+drag rotates and Shift+click picks a tree id. See [Navigation](help:navigation).`,
  },
];
