// The Two clouds chapter: one page per panel of the activity bar's
// COMPARE group — registration, change, growth, label transfer and the
// airborne/ground-based join. Each page is written from the panel's own
// source: its labels, defaults, units and the files it writes.

import type { HelpTopic } from '../types';

export const TOPICS: HelpTopic[] = [
  // -------------------------------------------------------------------
  {
    id: 'register',
    panel: 'register',
    group: 'compare',
    title: 'Cloud registration',
    summary: 'Put two clouds of one plot on each other: match one cloud\'s tree skeletons to the other\'s stems and crowns, then move it by a lossless georeference shift.',
    keywords: ['registration', 'rekisteröinti', 'co-registration', 'align', 'alignment', 'offset', 'shift', 'siirto', 'georeference', 'georeferointi', 'GNSS', 'epochs', 'skeleton_alignment.json'],
    related: ['finereg', 'tst', 'm3c2', 'growth', 'crosssensor', 'workflow-two-epochs'],
    body: `Two scans of one plot (a terrestrial plot and an airborne flight over it, or two years of terrestrial scans) are often georeferenced with different instruments and can stand metres apart, tens of metres when a plot centre came from a handheld GNSS under the canopy. Every tool that pairs two clouds ([Tree Skeleton Transfer](help:tst), [Tree growth](help:growth), [M3C2](help:m3c2), the [ALS ↔ TLS join](help:crosssensor)) assumes they sit on each other, and none can tell a misregistration from real change. **Cloud registration** measures the horizontal offset and removes it.

It matches the **reference** cloud's tree skeletons to the **target** cloud's stems and crown tops. The reference is taken to be right; the target is the one that moves. You need:
- two datasets of the same plot in one project;
- skeletons of the reference, built in [Tree Skeleton Transfer](help:tst), step 1 (which needs the reference's trees segmented);
- a ground classification (class 2) on the target, whose trees are read as height above the ground ([Terrain](help:ground)).

Open it from the **COMPARE** group of the activity bar or **Tools ▶ Cloud Registration…**.

## When to use it
- Before any two-cloud tool, when the two do not sit on each other.
- To fix a plot whose position came from a handheld GNSS.
- To move a cloud by a known offset, losslessly.

## Step by step
1. **1. Reference and target**: choose the **Reference** (the cloud with skeletons; the list shows how many each dataset has) and the **Target** (the cloud that is off). When the reference has no skeletons, **Open TST** takes you to build them.
2. **2. Measure**: set **Search radius (m)** and **allow a small rotation**, then press **Measure**. The run reads the skeletons and the target, votes for the shift and refines it tree by tree. **Cancel** stops it; the result is written only at the end. Nothing moves yet.
3. Read the result. It is stored beside the target as \`skeleton_alignment.json\`.
4. **3. Check**: with **through the alignment** ticked, open the target and press **Show skeletons on the target**: the skeletons should stand on its stems. **Compare side by side** shows both clouds under one camera. **Hide** takes the skeletons off.
5. **4. Apply**: press the move button, which names the target and the shift. The target's georeference moves by the inverse of the measured offset. No point is rewritten, so it is lossless and immediate. The open cloud's edits are saved first, and it reopens in its new place.
6. **Undo the move** shifts it back. **Forget** deletes the stored measurement; the target stays where it is.
7. Already know the offset (from a GNSS log or a survey)? Type **By hand: east (m)** and **north (m)** and press **Move by hand**.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius (m)** | How far the skeletons may have to move to reach the target's trees, 2–300 m. 30 m covers a plot centre from a handheld GNSS. | 30 |
| **allow a small rotation** | Also look for a rotation of up to ±3°, in quarter-degree steps, and refine it. Off: translation only. | On |
| **through the alignment** | Draw the skeletons where the measurement puts them. Off: where they were built, which shows the offset itself. | On |

## What you get
- **Target is off by**: east, north and the total, in metres.
- **Rotation** in degrees, and what it amounts to at the plot's edge in cm.
- **Stems matched after the fit**, and the **RMSE of the matched stems** in cm.
- **Confidence**: "unambiguous", "likely — check it in Compare first", or "a guess — check it before moving anything".
- **Coarse vote → fine fit**: how far the refinement moved from the first vote.
- After a move, the shift is recorded in the target's metadata, and the panel says how far it has moved in total since import.

## Tips and pitfalls
- The shift is horizontal. Heights are matched by each cloud's own ground where the tools need them.
- A georeference shift cannot rotate. A measured rotation is not applied to the target; the panel shows how many centimetres it amounts to at the plot's edge. It stays in the stored measurement, and [Tree Skeleton Transfer](help:tst) takes the skeletons through it, in its transfer and its Compare. For a full fit with rotation and tilt, follow with [Fine registration](help:finereg).
- A move is undone by the opposite shift, so moving is safe to try.
- When one cloud is in elevation and the other normalised to height above ground, the Compare aligns their heights for the check.`,
  },

  // -------------------------------------------------------------------
  {
    id: 'finereg',
    panel: 'finereg',
    group: 'compare',
    title: 'Fine registration',
    summary: 'Register two datasets of one plot in up to six degrees of freedom with robust ICP, see the error bar of every parameter, and write the moved cloud as a new dataset.',
    keywords: ['ICP', 'fine registration', 'hienorekisteröinti', 'rekisteröinti', 'point-to-plane', 'GICP', 'six degrees of freedom', '6DOF', 'error bars', 'standard error', 'stem map', 'FPFH', 'alignment'],
    related: ['register', 'm3c2', 'layers', 'workflow-two-epochs'],
    body: `**Fine registration** puts one dataset onto another from their surfaces: a coarse-to-fine series of ICP fits with a robust weight, in up to six degrees of freedom (three shifts and three rotations). Unlike [Cloud registration](help:register) it can rotate and tilt and needs no skeletons, and it reports the standard error of every parameter and whether the geometry fixed each direction at all. The **reference** is taken to be right; the **moving** dataset is written, moved, as a new dataset. The source is never touched.

You need two datasets of one plot in the project, and a start close enough for the fit: either they already lie within about a metre of each other, or one of the starting points below finds it. Open it from the **COMPARE** group or **Tools ▶ Fine Registration…**.

## When to use it
- Two epochs or two sensors that need to agree to the millimetre before [M3C2](help:m3c2) or growth.
- After a [Cloud registration](help:register) shift, to add the rotation and tilt it cannot carry.
- Two clouds with no shared georeference at all (start from stem maps or surface features).

## Step by step
1. **1. Reference and moving**: **Moving** defaults to the open dataset. Choose the **Reference**.
2. **2. Start**: choose where the fit begins (see the table below).
3. **3. Measure**: leave **Objective** and **Freedom** at their defaults unless you have a reason, and press **Measure**. The open cloud's edits are saved first. **Cancel** stops; a stopped measurement changes nothing. Nothing moves.
4. Read the result. When the **Constraint** line is not green, check that direction by eye before going on.
5. **4. Apply**: type the **Name of the moved copy** (default: the moving dataset's name plus "registered") and press the **Write …** button. **Clear** drops the measurement.

### Starting points
| Start | Use it when |
|---|---|
| **As they stand** (default) | The clouds already lie within reach of each other: two georeferenced epochs, or a plot after the Cloud registration shift. |
| **Automatic coarse search by stems and crowns** | Off by up to tens of metres and a few degrees. **Search radius (m)** 30 (1–500) and **Yaw ± (°)** 5 (180 for an unknown heading). Both clouds need a ground classification. |
| **The stored skeleton alignment** | Cloud registration has measured this pair: its stored result, inverted. |
| **A manual offset** | You know it: **East**, **North**, **Up** in m and **Yaw** in degrees, counter-clockwise from above about the moving cloud's centre. |
| **Global search by surface features** | Any heading and offset, no ground classification: surface-shape histograms paired across the two clouds. **Feature cell (m)** 0.3 (0.15 for thin stems). A start only. |
| **Stem maps** | Any heading and offset, no skeletons and no segmentation: the stems at breast height in both clouds, matched pair by pair by spacing and thickness. Uses the forest pass's stems where it has run, otherwise finds stems 0.8–2.2 m above the ground (needs a ground classification). Best for ground-based scans. |

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Objective** | **symmetric** (uses both clouds' normals and converges from further), **point-to-plane**, **plane-to-plane (GICP)** or **point-to-point** | symmetric |
| **Freedom** | **6 — full**; **4 — levelled** (shifts and yaw: a levelled instrument stays level); **3 — translation** | 6 — full |
| **Finest cell (cm)** | The finest thinning; the coarser levels are 2, 4 and 8 times it. 2 cm for the last refinement. | 5 |
| **Reach (m)** | How far a pair of points may be apart at the coarsest level, halved per level. Make it larger than the start is off. | 1.0 |
| **Kernel** (more settings) | The robust weight: Welsch, Cauchy, Tukey or none | Welsch |
| **Levels**, **Iterations / level** | Pyramid levels (1–8) and the most iterations on each | 4, 50 |
| **Normal k**, **Normal angle (°)** | Neighbours for the normals; pairs whose normals disagree by more are dropped | 16, 45 |
| **Noise floor (mm)** | The robust scale never shrinks below this: the instruments' noise | 2 |
| **Points / level** | At most this many points per cloud and level; more are thinned | 1000000 |

## What you get
- **Move at the cloud's centre**, then **east**, **north**, **up** and **Roll · pitch · yaw**, each ± its standard error. **Error bars** says how they were found: a spatial block jackknife where there are enough blocks, otherwise from independent residuals; the larger is quoted.
- **A moved point's uncertainty**: the combined error at the cloud's typical radius. The [M3C2](help:m3c2) panel offers it as its registration error.
- **Rotation at the plot's edge**, **Residual RMS · median · robust σ** and **Inliers · overlap**.
- **Constraint**: green "every direction constrained"; yellow "weakly constrained along …"; red "unconstrained — … was chosen, not measured". A flat field without stems fixes height and tilt and nothing else.
- For the searching starts: what the feature search, the stem maps (stems paired, the runner-up and a verdict) or the coarse search found.
- A histogram of the final residuals with zero marked, and under **levels** the figures of each pyramid level.
- After **Write**: a new dataset beside the source with every point moved onto a fresh grid a tenth of the source's own step. Deleted points are left out; tree ids, labels and every extra column are kept; the coordinate system, species and review are copied; the transform and the fit's figures are recorded under \`registration\` in its metadata. It appears in [Layers](help:layers), and removing it undoes the move.

## Tips and pitfalls
- The moved copy is a rewrite: a moved point is off every grid, so each coordinate lands on a new one, a tenth of the source's step (0.1 mm for a millimetre cloud) — well inside what the source resolves.
- "Nothing to move — under half a millimetre": the two already agree.
- With **Stem maps**, a runner-up close to the number of stems paired (a planted grid, rows) means the positions alone did not decide; check the result by eye.
- Clouds from above the canopy see few stems: start them with the automatic coarse search instead.
- The measurement stays in the panel for the session, with the two clouds it was taken on and the copy's name, also when you close the panel while it runs: open it again on the same dataset and it is there, ready to write. Change either cloud and the write button asks you to measure that pair first. The registration error handed to M3C2 stays until you **Clear** it.`,
  },

  // -------------------------------------------------------------------
  {
    id: 'm3c2',
    panel: 'm3c2',
    group: 'compare',
    title: 'M3C2 change detection',
    summary: 'Measure signed surface change from an earlier epoch to the open cloud along local normals, with a 95 % level of detection that separates real change from noise.',
    keywords: ['M3C2', 'change detection', 'muutostunnistus', 'change', 'muutos', 'growth', 'kasvu', 'epoch', 'distance', 'level of detection', 'LoD', 'blowdown', 'multi-temporal'],
    related: ['finereg', 'register', 'growth', 'report', 'layers', 'workflow-two-epochs'],
    body: `**M3C2** (Lague, Brodu and Leroux 2013) measures how far the open cloud's surface lies from a reference epoch's, along the local surface normal, at a grid of core points. Each distance comes with a 95 % level of detection built from the roughness of both clouds and the registration error, so real change (growth, sway, a fallen tree) is told apart from noise. Positive values mean the open cloud lies above the reference, as growth does. It is a measurement only: nothing is written into the cloud.

You need two datasets of the same place in the project, already registered on each other with [Cloud registration](help:register) or [Fine registration](help:finereg); otherwise the whole plot reads as change. Open the later epoch, then open M3C2 from the **COMPARE** group or **Tools ▶ M3C2 Change Detection…**.

## When to use it
- Surface change between two scans: crown growth, lost branches, fallen or removed trees.
- Checking that two registered epochs agree where nothing should have changed.

## Step by step
1. Open the later epoch.
2. Under **Reference epoch**, choose the earlier ("before") dataset. The panel shows the pair as reference → open cloud.
3. Check the **Scales**. After a Fine registration measurement, **Use the registration's error** sets **Reg. error** from it.
4. Press **Compute M3C2**. The button shows the stage: reading the reference, reading the active cloud, comparing. **Cancel** stops; the core points already compared are kept.
5. Read the figures and the histogram. **Show 3D overlay** paints the change on the cloud.
6. **Clear** drops the result, the change map and the Report entry.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Decimation** | Both clouds are thinned to this voxel size first, 2–50 cm | 10 cm |
| **Normal scale** | Diameter of the neighbourhood each normal is fitted to, 20–300 cm | 100 cm |
| **Projection scale** | Diameter of the cylinder along the normal whose points are compared, 5–200 cm | 50 cm |
| **Max depth** | How far along the normal, each way, the cylinder reaches, 50–1000 cm | 300 cm |
| **Reg. error** | The registration error, added to every level of detection, 0–100 mm | 20 mm |
| **Core spacing** | Spacing of the core points where change is evaluated, 10–200 cm. Finer is slower: 10 cm on a large plot takes hours. | 50 cm |

## What you get
- **Mean change**, **Median** and **Std dev** in cm (signed: red for growth or higher, blue for loss or lower).
- **Significant**: the share of core points whose change is larger than their level of detection.
- **Core points**: how many got a distance, of all; the rest are undefined (no overlap, one cloud had no points there).
- A histogram of the distances, scaled to the 95th percentile of their size.
- **Show 3D overlay** / **Hide 3D overlay**: the change map painted on the active cloud. Each run is a new layer in [Layers](help:layers), named after the two epochs and the core spacing, where it can be saved with the dataset or removed.
- The headline figures go to the [Report](help:report).

## Tips and pitfalls
- A uniform offset over the whole plot is a registration error, not growth: register the epochs first.
- The projection scale must hold several points of each cloud; sparse airborne data needs a larger one.
- Start with a coarse core spacing to see the pattern, then refine where it matters.
- For change per tree (DBH, height, harvested and new trees), use [Tree growth](help:growth).`,
  },

  // -------------------------------------------------------------------
  {
    id: 'growth',
    panel: 'growth',
    group: 'compare',
    title: 'Tree growth',
    summary: 'Compare two epochs tree by tree: pair the stems by position and report DBH, height and volume increment, harvested or fallen trees and ingrowth.',
    keywords: ['growth', 'kasvu', 'increment', 'DBH increment', 'läpimitan kasvu', 'height growth', 'pituuskasvu', 'harvested', 'hakkuu', 'ingrowth', 'uudet puut', 'epochs', 'remeasurement', 'Δ DBH'],
    related: ['m3c2', 'register', 'display', 'report', 'segment', 'workflow-two-epochs'],
    body: `**Tree growth** measures every tree in two epochs, pairs the stems by position, and reports each tree's increment in DBH, height and volume, the trees that are gone (harvested or fallen) and the new ones (ingrowth). It is the per-tree companion of [M3C2](help:m3c2), which measures change point by point. It never edits either cloud.

Both epochs must be in the project, segmented into trees ([Auto-segment](help:segment)), with the ground classified ([Terrain](help:ground)), and registered on each other ([Cloud registration](help:register)); otherwise the stems will not pair. Open the later epoch, then open the panel from the **COMPARE** group or **Tools ▶ Tree Growth…**.

## When to use it
- Remeasured plots: increments per tree and per year.
- Finding harvested, fallen and new trees between two scans.
- Colouring the trees in the view by how much they grew.

## Step by step
1. Open the later epoch.
2. Under **Reference epoch**, choose the earlier dataset.
3. Set **Interval** to the years between the scans.
4. Press **Compute growth**. The open cloud's edits are saved; then each epoch is measured in turn, with its progress. **Cancel** stops the measurement that is running.
5. Read the summary and the map. Changing **Match radius** pairs the trees again at once, and **Form factor** recomputes the volumes, without measuring again.
6. Press **Colour trees by Δ DBH** or **by Δ height** to colour the trees in the view by their growth.
7. **Export CSV** saves \`tree-growth.csv\`. **Clear** drops the result and its Report entry.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Interval** | Years between the epochs, 0.5–30; turns increments into yearly rates | 5 yr |
| **Match radius** | Largest distance between a tree's stem base in the two epochs for them to pair, 0.5–6 m | 1.5 m |
| **Form factor** | f in volume = basal area × height × f, 0.30–0.70 | 0.50 |

## What you get
- **Matched trees** (and how many have a DBH in both), **Mean ΔDBH** (cm, and cm per year), **Mean ΔHeight** (m, and m per year) and **Σ Volume incr.** (m³, and per year, over the pairs with a stem fit in both epochs).
- **Harvested / fallen**: trees of the reference with no partner now, and their volume. **Ingrowth / new**: trees now with no partner before.
- A plan map, north up: green dots grew, red shrank, sized by current DBH; ✕ marks a harvested tree at its old place and + a new one.
- **Per-tree increment (by ΔDBH)**: the 60 largest increments, and the ids, positions, DBH and height of harvested and new trees.
- The CSV: one row per tree with \`status\` (grown, harvested or ingrowth), both tree ids, x and y, DBH before and now and their difference in cm, heights and their difference in m, and form-factor volumes in m³.
- **Colour trees by Δ DBH** sets [Display](help:display) to colour by tree metric: red shrank, green grew; unmatched trees show as not measured.
- The summary goes to the [Report](help:report).

## Tips and pitfalls
- Volume here is a form-factor estimate (basal area × height × f), not a QSM volume: consistent over a stand, coarser for a single tree.
- A tree whose stem could not be fitted in one epoch has no DBH difference and no volume, and is left out of those means rather than counted as zero.
- Trees pair by stem base, the one place a leaning or swaying stem does not move.
- Almost nothing matched, with many trees both harvested and new: the epochs are not registered.
- The result and its settings stay in the panel for the session, also when you close the panel while it measures: open it again on the same dataset and it is there, and goes to the [Report](help:report) from then on. It is not saved with the dataset: export the CSV to keep it.`,
  },

  // -------------------------------------------------------------------
  {
    id: 'tst',
    panel: 'tst',
    group: 'compare',
    title: 'Tree Skeleton Transfer',
    summary: 'Carry tree ids and stem and branch labels from a segmented baseline scan to another scan of the same plot, through the baseline\'s QSM tree skeletons.',
    keywords: ['TST', 'skeleton', 'label transfer', 'segmentation transfer', 'segmentointi', 'time series', 'aikasarja', 'epochs', 'tree_id', 'semantic', 'TreeQSM', 'QSM', 'skeletons.bin', 'compare view', 'figures'],
    related: ['register', 'segment', 'review', 'stems', 'workflow-two-epochs', 'ground'],
    body: `**Tree Skeleton Transfer (TST)** labels a new scan of a plot from an earlier one. The trees of a segmented **baseline** are reconstructed with TreeQSM, each cylinder model is sampled into a skeleton of points, and every point of the **target** scan takes the tree id and class (stem or branch) of its nearest skeleton point. A plot segmented and corrected once can then label every later epoch without segmenting it again.

The method is Honkanen et al. (2026), "Transferring instance and semantic segmentation across terrestrial laser scanning time series", ISPRS Open Journal of Photogrammetry and Remote Sensing 21:100147, doi:10.1016/j.ophoto.2026.100147. The panel's defaults are the published method's own.

You need:
- two datasets of the plot in the project;
- the baseline segmented into trees, and preferably checked in [Tree review](help:review);
- the target classified for ground ([Terrain](help:ground)): points close to the ground are left out;
- the two clouds registered on each other ([Cloud registration](help:register)).

Open it from the **COMPARE** group or **Tools ▶ Tree Skeleton Transfer…**.

## Step by step
1. **1. Build skeletons**: choose the **Baseline dataset**. It does not have to be the open one; on a large plot, open a small dataset to leave memory for the build. Press **Build skeletons for …**. This is the slow step: seconds to minutes per tree. **Cancel** keeps every finished tree, and building again with the same settings resumes. The skeletons are saved as \`skeletons.bin\` beside the baseline and reused by every later transfer.
2. **2. View skeletons in viewport**: choose a dataset and a colour (**tree id**, **class** or **radius**) and press **Load + show**. **Hide · show cloud** brings the cloud back; **Clear cache** deletes that dataset's \`skeletons.bin\`. Export the skeleton as **TXT**, **CSV**, **PLY**, **LAS** or **LAZ**, all trees or one, optionally **one file per tree**.
3. **3. Transfer labels to target**: choose the **Target dataset**. If the panel warns that the two clouds are not in the same height (one in elevation, one normalised), set **baseline height** or **target height** to "height above its ground surface" for the side in elevation. Check **Max NN distance** and **Ground threshold**, press **Transfer … → …** and confirm. When [Cloud registration](help:register) has a measurement stored beside the target, taken from this baseline, **take the skeletons through the stored registration** (on) moves the skeletons onto the target's trees before matching: the whole offset before the target is moved, the rotation a move cannot carry after it.
4. **4. Compare**: press **Open compare** to see the baseline and the target side by side under one camera, through the stored registration as the transfer was. Colour both by **tree id**, **class**, **classification**, **height**, **intensity** or a column; tick **hide unlabelled (tree id 0)**, **align heights** or **skeleton over the target**. Save camera views and **Export figures…** for a publication. **Close compare** returns to the open cloud.

## Settings
### Build (step 1)
| Setting | What it does | Default |
|---|---|---|
| **Skeleton spacing** | Distance between skeleton points along each cylinder, 5–100 mm | 20 mm |
| **PatchDiam1 (cover size)** | TreeQSM cover-patch size, 2–20 cm | 8 cm |
| **Min tree points** | Trees with fewer points are skipped, 0–2000 | 0 (every tree) |
| **Ground threshold** | Baseline points this close to the ground are left out before reconstructing; above 0 it needs the baseline's ground classified | 0 cm |
| **QSM models per tree** | Reconstructions per tree, 1–8; more takes that many times longer | 1 |
| **leave out gap-spanning cylinders** | Skip cylinders that bridge a gap rather than fit points, so a stray cluster does not become a long fake branch | On |
| **leave out far fragments before reconstructing** | Points of a tree id standing 12 m or more from the rest of the tree are left out | On |
| **Max tree points** | Trees above this many thousand points are thinned first; 0 sets the cap from the memory available | 0 |

### Transfer (step 3)
| Setting | What it does | Default |
|---|---|---|
| **Max NN distance** | A target point this close to a skeleton point takes its tree and its class (stem or branch), 5–100 cm | 30 cm |
| **Ground threshold** | Target points lower than this above their ground are left unlabelled, 0–100 cm | 20 cm |
| **label points beyond the threshold** | On: a farther point still takes the nearest tree, with no class, so a leaf-on crown belongs to its tree. Off: it gets no tree. | On |
| **take the skeletons through the stored registration** | Shown when Cloud registration stored a measurement beside the target from this baseline: the skeletons are moved by it (its shift and rotation) before matching, and the Compare draws through it too. Off: matched where they were built. | On |

## What you get
- \`skeletons.bin\` beside the baseline; when a build finishes, also \`qsm_cylinders.csv\` (every TreeQSM cylinder of every tree, in world coordinates) for other software. A build's progress is logged in \`skeletons.log\`.
- After a transfer: **✓ Transferred** with the share of target points labelled; the baseline trees and skeleton points used; counts of **stem**, **branch** and **not wood** points (beyond the distance); and the points **outside the skeleton's outline**, left unlabelled.
- The target's tree ids and semantic classes (1 stem, 2 branch, 0 none) replaced on disk. An open target is coloured by tree id.
- Saved views in \`compare_views.json\` beside the target. Figures as \`compare_<time>_source.png\` and \`_target.png\`, optionally \`_side-by-side.png\`, with a \`.json\` of the camera, colour mode, datasets and point counts; 2400 × 1800 px per pane by default.

## Tips and pitfalls
- A transfer replaces every tree id and semantic class in the target, is saved at once and cannot be undone with [[edit.undo]]. Keep a copy of a target whose labels you need.
- Step 3 reuses the cached skeletons as they are: changing step 1's settings does nothing until you build again or clear the cache. Without a cache, the transfer builds one first and takes as long as step 1.
- A partial cache from a stopped build labels only its trees; build again to complete it.
- 0 % transferred usually means the two clouds are in different height frames, or not registered.
- Every segmentation error in the baseline is copied to the target: fix the baseline first.
- The baseline is never a target: it already carries the labels.`,
  },

  // -------------------------------------------------------------------
  {
    id: 'crosssensor',
    panel: 'crosssensor',
    group: 'compare',
    title: 'ALS ↔ TLS join',
    summary: 'Match trees found in an airborne scan to stems measured from the ground, report detection rate by diameter class, and export TLS stem volume beside ALS metrics.',
    keywords: ['ALS', 'TLS', 'MLS', 'airborne', 'lentolaserkeilaus', 'maastolaserkeilaus', 'cross-sensor', 'join', 'detection rate', 'recall', 'precision', 'F1', 'Hungarian', 'volume model', 'als_tls_joined.csv'],
    related: ['register', 'workflow-qsm-biomass', 'metrics-module', 'segment', 'validation'],
    body: `The **ALS ↔ TLS join** pairs the trees found in an airborne scan (ALS) with the stems measured in a ground-based scan (TLS or MLS) of the same plot. It gives one row per tree, with the ground-based stem volume beside the airborne height and crown, and shows how well the airborne data detects trees of each size. Use the table to fit a model that predicts stem volume from airborne metrics.

Both datasets must be in the project, segmented into trees, with the ground classified, and registered on each other ([Cloud registration](help:register)). For stem volumes, run a QSM on the ground-based dataset first ([QSM and biomass](help:workflow-qsm-biomass)). Open the panel from the **COMPARE** group of the activity bar.

## When to use it
- Building a training table of ALS metrics and TLS stem volumes.
- Finding which tree sizes the airborne data misses.
- Estimating the volume of trees the ground scan missed.

## Step by step
1. Choose **ALS (airborne)** and **TLS / MLS (ground)**. They must be different datasets.
2. Set **Search radius (m)** and **Matching**.
3. Press **Measure and join**. The open cloud's edits are saved; then each dataset's trees are measured in turn, and the stem volumes read. **Cancel** stops the measurement that is running.
4. Changing the radius or the matching pairs the trees again at once. **Re-measure both** reads the clouds again; **Clear** drops the join (nothing was written).
5. **Export CSV** saves \`als_tls_joined.csv\`.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius (m)** | Largest distance between an airborne tree position (from the crown) and a ground-based one (from the stem), 0.5–6 m. Leaning or lopsided crowns put them metres apart. | 2.5 |
| **Matching** | **Optimal (Hungarian)** pairs the trees to make the best matches overall. **Greedy nearest** is what most papers report, for a like-for-like number; it finds fewer pairs. | Optimal |

## What you get
- A tally bar: trees seen by **both sensors**, **TLS only — missed by ALS**, and **ALS only**.
- **Recall** (the share of ground-measured stems the airborne data found), **Precision** (the share of airborne detections that are real stems) and **F1**.
- **Detection rate by diameter class**: recall in classes 5–15, 15–25, 25–35, 35–45 and 45+ cm of the ground-measured DBH, with the number of stems in each. A class with no stems is drawn as a line, not a zero.
- **Volume for the trees TLS missed**: a log-log model of stem volume on airborne height and crown area, fitted on the matched trees, with its cross-validated error. Tick **Add … predicted trees to the plot total** to add predictions for the airborne-only trees; the table shows them in brackets.
- The table and the CSV: \`detection\`, \`separation_m\`, the TLS tree id, DBH (m), height and stem volume (m³), and the ALS tree id, height, crown area, crown diameter and DBH estimate. A missing value is an empty cell, never 0.

## Tips and pitfalls
- One overall detection rate averages a sensor that sees nearly every large stem with one that sees few small ones: read the bars by class.
- Predictions outside the range the model was fitted on are flagged. The trees the ground scan missed are the small and hidden ones, so treat their volume as an estimate.
- "No stem volumes": run the stem QSM on the ground-based dataset first.
- Choosing the same dataset on both sides makes every tree match itself.
- The join and its settings stay in the panel for the session, also when you close the panel while it measures: open it again on the same dataset and it is there, as long as the same two datasets are picked. It is not saved with the dataset: export the CSV to keep it.`,
  },
];
