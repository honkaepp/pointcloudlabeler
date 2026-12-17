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

It matches the **Reference** cloud's tree skeletons to the **Target** cloud's stems and crown tops. The reference is taken to be right; the target is the one that moves. You need:
- two datasets of the same plot in one project;
- skeletons of the reference, built in [Tree Skeleton Transfer](help:tst), step 2 (which needs the reference's trees segmented);
- a ground classification (class 2) on the target, whose trees are read as height above the ground ([Terrain](help:ground)).

Open it from the **COMPARE** group of the activity bar or **Tools ▶ Cloud Registration…**.

## When to use it
- Before any two-cloud tool, when the two do not sit on each other.
- To fix a plot whose position came from a handheld GNSS.
- To move a cloud by a known offset, losslessly.

## Step by step
1. **1 · The two clouds**: choose the **Reference** (the cloud with skeletons; the list shows how many each dataset has) and the **Target** (the cloud that is off). When the reference has no skeletons yet, the panel says so, and **Open Tree Skeleton Transfer** takes you to build them.
2. **2 · Measure the offset**: set **Search radius** and **Allow a small rotation (up to ±3°)**, then press **Measure the offset**. The run reads the skeletons and the target, votes for the shift and refines it tree by tree; the button shows which, and its progress. **Cancel** stops it; the result is written only at the end. Nothing moves yet.
3. Read the result under the button. It is stored beside the target as \`skeleton_alignment.json\`.
4. **3 · Check it by eye**: with **Through the measured offset** ticked, open the target and press **Show skeletons**: the skeletons should stand on its stems. **Compare side by side** shows both clouds under one camera, and **Close the side-by-side view** returns. **Hide skeletons** takes them off.
5. **4 · Move the target**: press the move button, which names the target and the shift. The target's georeference moves by the inverse of the measured offset. No point is rewritten, so it is lossless and immediate. The open cloud's edits are saved first, and it reopens in its new place.
6. Under **More options**: **Undo the move** shifts it back; **Forget the measurement** deletes the stored measurement, and the target stays where it is. Already know the offset (from a GNSS log or a survey)? Type **East** and **North** and press **Move by hand**.
7. When the two sit on each other, the panel links on to [Fine registration](help:finereg) for the rotation and the last centimetres.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius** | How far the skeletons may have to move to reach the target's trees, 2–300 m. 30 m covers a plot centre from a handheld GNSS. | 30 m |
| **Allow a small rotation (up to ±3°)** | Also look for a rotation of up to ±3°, in quarter-degree steps, and refine it. Off: translation only. | On |
| **Through the measured offset** | Draw the skeletons where the measurement puts them. Off: where they were built, which shows the offset itself. | On |

## What you get
- **… is off by**: east, north and the total, in metres. **Measured** names the reference it was measured from and the target.
- **Rotation** in degrees, and what it amounts to at the plot's edge in cm.
- **Stems matched** after the fit, and **Their RMSE** in cm.
- **Confidence**: "unambiguous", "likely — check it in Compare first", or "a guess — check it before moving anything".
- **Vote → fit**: how far the refinement moved from the first vote.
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
    body: `**Fine registration** puts one dataset onto another from their surfaces: a coarse-to-fine series of ICP fits with a robust weight, in up to six degrees of freedom (three shifts and three rotations). Unlike [Cloud registration](help:register) it can rotate and tilt and needs no skeletons, and it reports the standard error of every parameter and whether the geometry fixed each direction at all. The **Reference** is taken to be right; the **Moving** dataset is written, moved, as a new dataset. The source is never touched.

You need two datasets of one plot in the project, and a start close enough for the fit: either they already lie within about a metre of each other, or one of the starting points below finds it. Open it from the **COMPARE** group or **Tools ▶ Fine Registration…**.

## When to use it
- Two epochs or two sensors that need to agree to the millimetre before [M3C2](help:m3c2) or growth.
- After a [Cloud registration](help:register) shift, to add the rotation and tilt it cannot carry.
- Two clouds with no shared georeference at all (start from stem maps or surface features).

## Step by step
1. **1 · The two clouds**: choose the **Reference** and the **Moving** dataset. **Moving** defaults to the open dataset.
2. **2 · Where the fit starts**: pick a start from the list (the table below). The line under the list says what it does and needs, and its own settings appear under it.
3. **3 · Measure**: leave **Freedom**, **Finest cell**, **Reach** and **More options** at their defaults unless you have a reason, and press **Measure**. The open cloud's edits are saved first. **Cancel** stops; a stopped measurement changes nothing. Nothing moves.
4. Read the result under the button. When the line under the headline is not green, check that direction by eye before going on.
5. **4 · Write the moved copy**: type the **Name of the copy** (default: the moving dataset's name plus "registered") and press the **Write …** button. **Clear the measurement** drops it.

### Starting points
| Start | Use it when |
|---|---|
| **As they stand** (default) | The clouds already lie within reach of each other: two georeferenced epochs, or a plot after the Cloud registration shift. |
| **Stored skeleton alignment** | Cloud registration has measured this pair: its stored result, inverted. |
| **Stems and crowns** | Off by up to tens of metres and a few degrees. **Search radius** 30 m (1–500) and **Heading ±** 5° (180 for an unknown heading). Both clouds need a ground classification. |
| **Stem maps** | Any heading and offset, no skeletons and no segmentation: the stems at breast height in both clouds, matched pair by pair by spacing and thickness. Uses the forest pass's stems where it has run, otherwise finds stems 0.8–2.2 m above the ground (needs a ground classification). Best for ground-based scans. |
| **Surface features** | Any heading and offset, no ground classification: surface-shape histograms paired across the two clouds. **Feature cell** 0.3 m (0.15 for thin stems). A start only. |
| **An offset you know** | You know it: **East**, **North**, **Up** in m and **Yaw** in degrees, counter-clockwise seen from above about the moving cloud's centre. |

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Freedom** | **Full · 6** (three shifts and three rotations); **Levelled · 4** (shifts and the heading: a levelled instrument stays level); **Shifts · 3** (no rotation) | Full · 6 |
| **Finest cell** | The finest thinning; the coarser levels are 2, 4 and 8 times it. 2 cm for the last refinement. | 5 cm |
| **Reach** | How far a pair of points may be apart at the coarsest level, halved per level. Make it larger than the start is off. | 1.0 m |
| **Objective** (More options) | **Symmetric** (uses both clouds' normals and converges from further), **Point–plane**, **Plane–plane** (GICP) or **Point–point** | Symmetric |
| **Weight** (More options) | The robust weight: **Welsch**, **Cauchy**, **Tukey** or **None** | Welsch |
| **Levels**, **Iterations per level** (More options) | Pyramid levels (1–8) and the most iterations on each | 4, 50 |
| **Normal neighbours**, **Normal angle** (More options) | Neighbours for the normals; pairs whose normals disagree by more are dropped | 16, 45° |
| **Noise floor** (More options) | The robust scale never shrinks below this: the instruments' noise | 2 mm |
| **Points per level** (More options) | At most this many points per cloud and level; more are thinned | 1000000 |

**Back to the defaults**, under **More options**, sets them all back. The line beside **More options** names those not at their defaults.

## What you get
- A headline saying how far the moving cloud is off, and under it the constraint: green "every direction constrained"; yellow "weakly constrained along …"; red "unconstrained — … was chosen, not measured". A flat field without stems fixes height and tilt and nothing else.
- **Fit** (converged or not, iterations, levels), then **East**, **North**, **Up**, **Roll**, **Pitch** and **Yaw**, each ± its standard error. **Error bars** says how they were found: a spatial block jackknife where there are enough blocks, otherwise from independent residuals; the larger is quoted.
- **A moved point's uncertainty**: the combined error at the cloud's typical radius. The [M3C2](help:m3c2) panel offers it as its registration error.
- **Rotation at the edge**, **Residual RMS · median · σ** and **Inliers · overlap**.
- For the searching starts: what the **Feature search**, the **Stem maps** (stems paired, the runner-up and a verdict) or the **Coarse search** found.
- A histogram of the final residuals with zero marked, and under **Each level** the figures of each pyramid level.
- After **Write**: a new dataset beside the source with every point moved onto a fresh grid a tenth of the source's own step. Deleted points are left out; tree ids, labels and every extra column are kept; the coordinate system, species and review are copied; the transform and the fit's figures are recorded under \`registration\` in its metadata. It appears in [Layers](help:layers), and removing it undoes the move. The panel links on to M3C2.

## Tips and pitfalls
- The moved copy is a rewrite: a moved point is off every grid, so each coordinate lands on a new one, a tenth of the source's step (0.1 mm for a millimetre cloud) — well inside what the source resolves.
- "Nothing to move — under half a millimetre": the two already agree.
- With **Stem maps**, a runner-up close to the number of stems paired (a planted grid, rows) means the positions alone did not decide; check the result by eye.
- Clouds from above the canopy see few stems: start them with **Stems and crowns** instead.
- The measurement stays in the panel for the session, with the two clouds it was taken on and the copy's name, also when you close the panel while it runs: open it again on the same dataset and it is there, ready to write. Change either cloud and the write button reads **Measure this pair first**. The registration error handed to M3C2 stays until you **Clear the measurement**.`,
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
    body: `**M3C2** (Lague, Brodu and Leroux 2013) measures how far the open cloud's surface lies from an earlier scan's, along the local surface direction (the normal), at a grid of core points. Each distance comes with a 95 % level of detection built from the roughness of both clouds and the registration error, so real change (growth, sway, a fallen tree) is told apart from noise. Positive values mean the open cloud lies above the earlier one, as growth does. It is a measurement only: nothing is written into either cloud.

You need two datasets of the same place in the project, already registered on each other with [Cloud registration](help:register) or [Fine registration](help:finereg); otherwise the whole plot reads as change. Open the later scan, then open M3C2 from the **COMPARE** group or **Tools ▶ M3C2 Change Detection…**.

## When to use it
- Surface change between two scans: crown growth, lost branches, fallen or removed trees.
- Checking that two registered epochs agree where nothing should have changed.

## Step by step
1. Open the later scan.
2. **1 · The two clouds**: choose the **Earlier** scan. **Later** is the open dataset; open the other one to measure the other way round. The panel links to the two registration panels.
3. **2 · Measure the change**: check **Core spacing** and **Registration error**. After a Fine registration measurement, **Use the registration's error** sets the registration error from it. The scales are under **More options**.
4. Press **Measure the change**. The button shows the stage — reading the earlier scan, reading the open cloud, comparing — and its progress. **Cancel** stops; the core points already compared are kept.
5. Read the figures and the histogram under the button. **Show the change map** paints the change on the cloud.
6. **Clear the result** drops the result, the change map and the Report entry.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Core spacing** | Spacing of the core points where change is measured, 10–200 cm. Finer is slower: 10 cm on a large plot takes hours. | 50 cm |
| **Registration error** | How well the two sit on each other, added to every level of detection, 0–100 mm | 20 mm |
| **Thinning** (More options) | Both clouds are thinned to this voxel size first, 2–50 cm | 10 cm |
| **Normal scale** (More options) | Diameter of the neighbourhood each normal is fitted to, 20–300 cm | 100 cm |
| **Projection scale** (More options) | Diameter of the cylinder along the normal whose points are compared, 5–200 cm | 50 cm |
| **Max depth** (More options) | How far along the normal, each way, the cylinder reaches, 50–1000 cm | 300 cm |

## What you get
- **Mean change**, **Median** and **Std dev** in cm (signed: red for growth or higher, blue for loss or lower).
- **Significant**: the share of core points whose change is larger than their level of detection.
- **Core points**: how many got a distance, of all; the rest are undefined (no overlap, one cloud had no points there).
- A histogram of the distances, scaled to the 95th percentile of their size.
- **Show the change map** / **Hide the change map**: the change painted on the open cloud. Each run is a new layer in [Layers](help:layers), named after the two scans and the core spacing, where it can be saved with the dataset or removed.
- The headline figures go to the [Report](help:report).

## Tips and pitfalls
- A uniform offset over the whole plot is a registration error, not growth: register the scans first.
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
    body: `**Tree growth** measures every tree in two scans, pairs the stems by position, and reports each tree's growth in DBH, height and volume, the trees that are gone (harvested or fallen) and the new ones (ingrowth). It is the per-tree companion of [M3C2](help:m3c2), which measures change point by point. It never edits either cloud.

Both scans must be in the project, segmented into trees ([Auto-segment](help:segment)), with the ground classified ([Terrain](help:ground)), and registered on each other ([Cloud registration](help:register)); otherwise the stems will not pair. Open the later scan, then open the panel from the **COMPARE** group or **Tools ▶ Tree Growth…**.

## When to use it
- Remeasured plots: growth per tree and per year.
- Finding harvested, fallen and new trees between two scans.
- Colouring the trees in the view by how much they grew.

## Step by step
1. Open the later scan.
2. **1 · The two clouds**: choose the **Earlier** scan. **Later** is the open dataset.
3. **2 · Measure growth**: set **Years between** the scans.
4. Press **Measure growth**. The open cloud's edits are saved; then each scan is measured in turn, the button showing which and its progress. **Cancel** stops the measurement that is running.
5. Read the summary and the map under the button. Under **More options**, changing **Match radius** pairs the trees again at once, and **Form factor** recomputes the volumes, without measuring again.
6. Press **Colour trees by Δ DBH** or **Colour trees by Δ height** to colour the trees in the view by their growth.
7. **Export CSV…** saves \`tree-growth.csv\`. **Clear the result** drops the result and its Report entry.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Years between** | Years between the scans, 0.5–30; turns each change into a yearly rate | 5 yr |
| **Match radius** (More options) | Largest distance between a tree's stem base in the two scans for them to pair, 0.5–6 m | 1.5 m |
| **Form factor** (More options) | f in volume = basal area × height × f, 0.30–0.70 | 0.50 |

## What you get
- **Matched trees** (and how many have a DBH in both), **Mean Δ DBH** (cm, and cm per year), **Mean Δ height** (m, and m per year) and **Volume growth** (m³, and per year, over the pairs with a stem fit in both scans).
- **Harvested or fallen**: trees of the earlier scan with no partner now, and their volume. **New trees**: trees now with no partner before.
- A plan map, north up: green dots grew, red shrank, sized by today's DBH; ✕ marks a harvested tree at its old place and + a new one.
- **Each tree, largest DBH growth first**: the 60 largest, and the ids, positions, DBH and height of harvested and new trees.
- The CSV: one row per tree with \`status\` (grown, harvested or ingrowth), both tree ids, x and y, DBH before and now and their difference in cm, heights and their difference in m, and form-factor volumes in m³.
- **Colour trees by Δ DBH** sets [Display](help:display) to colour by tree metric: red shrank, green grew; unmatched trees show as not measured.
- The summary goes to the [Report](help:report).

## Tips and pitfalls
- Volume here is a form-factor estimate (basal area × height × f), not a QSM volume: consistent over a stand, coarser for a single tree.
- A tree whose stem could not be fitted in one scan has no DBH difference and no volume, and is left out of those means rather than counted as zero.
- Trees pair by stem base, the one place a leaning or swaying stem does not move.
- Almost nothing matched, with many trees both harvested and new: the scans are not registered.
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
    body: `**Tree Skeleton Transfer (TST)** labels a new scan of a plot from an earlier one. The trees of a segmented **Baseline** are reconstructed with TreeQSM, each cylinder model is sampled into a skeleton of points, and every point of the **Target** scan takes the tree id and class (stem or branch) of its nearest skeleton point. A plot segmented and corrected once can then label every later scan without segmenting it again.

The method is Honkanen et al. (2026), "Transferring instance and semantic segmentation across terrestrial laser scanning time series", ISPRS Open Journal of Photogrammetry and Remote Sensing 21:100147, doi:10.1016/j.ophoto.2026.100147. The panel's defaults are the published method's own.

You need:
- two datasets of the plot in the project;
- the baseline segmented into trees, and preferably checked in [Tree review](help:review);
- the target classified for ground ([Terrain](help:ground)): points close to the ground are left out;
- the two clouds registered on each other ([Cloud registration](help:register)).

Open it from the **COMPARE** group or **Tools ▶ Tree Skeleton Transfer…**.

## Step by step
1. **1 · The two clouds**: choose the **Baseline** (the list says which datasets have skeletons) and the **Target**. The baseline does not have to be the open dataset; on a large plot, open a small one to leave memory for the build. The target is never the baseline, and a target that is not open picks up its labels the next time you open it.
2. **2 · Build the skeletons**: check **Skeleton spacing** and **Cover size (PatchDiam1)** — the rest is under **More options** — and press **Build skeletons for …**. This is the slow step: seconds to minutes per tree. **Cancel** keeps every finished tree, and building again with the same settings resumes. The skeletons are saved as \`skeletons.bin\` beside the baseline, reused by every later transfer, and shown in the view when the build ends. Once the baseline has its skeletons, the transfer's button is the main one.
3. **3 · Look at the skeletons** (optional): choose whose skeletons under **Of**, a **Colour** (**Tree id**, **Stem / branch** or **Radius**) and press **Show skeletons**. **Show the skeletons alone (hide the point cloud)** hides the cloud while they show; **Hide · show the cloud** brings it back. Under **Export or delete**, export them as **TXT**, **CSV**, **PLY**, **LAS** or **LAZ**, all trees or one under **Trees**, optionally **One file per tree, into a folder**; **Delete the skeletons of …** removes that dataset's \`skeletons.bin\`.
4. **4 · Transfer the labels**: check **Max distance**. When [Cloud registration](help:register) has a measurement stored beside the target, taken from this baseline, **Take the skeletons through the stored registration** (on) moves the skeletons onto the target's trees before matching: the whole offset before the target is moved, the rotation a move cannot carry after it. When the panel warns that the two clouds are not in the same height (one in elevation, one normalised), **More options** opens on the heights: set **Baseline** or **Target** to **Above its ground** for the side in elevation. Press **Transfer the labels to …** and confirm.
5. **5 · Compare side by side**: press **Open the side-by-side view** to see the baseline and the target under one camera, through the stored registration as the transfer was. Choose a **Colour** for both: **Tree id**, **Stem and branch**, **Classification**, **Height**, **Intensity** or a column both carry; tick **Hide unlabelled (tree id 0)**, **Align heights** or **Skeletons over the target**. Under **Saved views**, **Save view** keeps the camera and **Load** brings it back; under **Export figures**, **Export figures…** writes them for a publication. **Close it · back to the open cloud** returns.

## Settings
### Build (step 2)
| Setting | What it does | Default |
|---|---|---|
| **Skeleton spacing** | Distance between skeleton points along each cylinder, 5–100 mm | 20 mm |
| **Cover size (PatchDiam1)** | TreeQSM cover-patch size, 2–20 cm | 8 cm |
| **Min tree points** (More options) | Trees with fewer points are skipped, 0–2000 | 0 (every tree) |
| **Ground threshold** (More options) | Baseline points this close to the ground are left out before reconstructing; above 0 it needs the baseline's ground classified | 0 cm |
| **QSM models per tree** (More options) | Reconstructions per tree, 1–8; more takes that many times longer | 1 |
| **Max tree points** (More options) | Trees above this many thousand points are thinned first; 0 sets the cap from the memory available | 0 |
| **Leave out gap-spanning cylinders** (More options) | Skip cylinders that bridge a gap rather than fit points, so a stray cluster does not become a long fake branch | On |
| **Leave out far fragments before reconstructing** (More options) | Points of a tree id standing 12 m or more from the rest of the tree are left out | On |

### Transfer (step 4)
| Setting | What it does | Default |
|---|---|---|
| **Max distance** | A target point this close to a skeleton point (its nearest neighbour) takes its tree and its class (stem or branch), 5–100 cm | 30 cm |
| **Take the skeletons through the stored registration** | Shown when Cloud registration stored a measurement beside the target from this baseline: the skeletons are moved by it (its shift and rotation) before matching, and the Compare draws through it too. Off: matched where they were built. | On |
| **Ground threshold** (More options) | Target points lower than this above their ground are left unlabelled, 0–100 cm | 20 cm |
| **Label points beyond the distance too** (More options) | On: a farther point still takes the nearest tree, with no class, so a leaf-on crown belongs to its tree. Off: it gets no tree. | On |
| **Baseline**, **Target** heights (More options) | Which z each side is matched in: **As stored**, or **Above its ground** (needs that cloud's ground classified) | Guessed from each cloud's heights |

The line beside each **More options** names the settings not at the reference's values.

## What you get
- \`skeletons.bin\` beside the baseline; when a build finishes, also \`qsm_cylinders.csv\` (every TreeQSM cylinder of every tree, in world coordinates) for other software. A build's progress is logged in \`skeletons.log\`.
- After a transfer: **Transferred to … of the target**, the share of target points labelled; the baseline trees and skeleton points used; counts of **stem**, **branch** and **not wood** points (beyond the distance); and the points **outside the skeleton's outline**, left unlabelled. The panel links on to [Tree review](help:review).
- The target's tree ids and semantic classes (1 stem, 2 branch, 0 none) replaced on disk. An open target is coloured by tree id.
- Saved views in \`compare_views.json\` beside the target. Figures as \`compare_<time>_source.png\` and \`_target.png\`, optionally \`_side-by-side.png\`, with a \`.json\` of the camera, colour mode, datasets and point counts; 2400 × 1800 px per pane by default.

## Tips and pitfalls
- A transfer replaces every tree id and semantic class in the target, is saved at once and cannot be undone with [[edit.undo]]; the panel says so above the button. Keep a copy of a target whose labels you need.
- Step 4 reuses the skeletons as they are: changing step 2's settings does nothing until you build again or delete them. Without skeletons, the transfer builds them first and takes as long as step 2.
- Partial skeletons from a stopped build label only their trees; build again to complete them.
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
1. **1 · The two clouds**: choose the **Airborne** scan (ALS or ULS) and the **Ground** scan (TLS or MLS). They must be different datasets.
2. **2 · Join the trees**: set **Search radius** and **Matching** (**Best overall** or **Nearest first**).
3. Press **Measure and join**. The open cloud's edits are saved; then each dataset's trees are measured in turn, and the stem volumes read, the button showing which and its progress. **Cancel** stops the measurement that is running.
4. Changing the radius or the matching pairs the trees again at once. **Measure both again** reads the clouds again; **Clear the result** drops the join (nothing was written).
5. **Export CSV…** saves \`als_tls_joined.csv\`.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius** | Largest distance between an airborne tree position (from the crown) and a ground-based one (from the stem), 0.5–6 m. Leaning or lopsided crowns put them metres apart. | 2.5 m |
| **Matching** | **Best overall** (optimal assignment, the Hungarian method) pairs the trees to make the best matches overall. **Nearest first** (greedy) is what most papers report, for a like-for-like number; it finds fewer pairs. | Best overall |

## What you get
- A tally bar: trees seen by **both sensors**, **TLS only — missed by ALS**, and **ALS only**.
- **Recall** (the share of ground-measured stems the airborne data found), **Precision** (the share of airborne detections that are real stems) and **F1**.
- **Found, by diameter class**: recall in classes 5–15, 15–25, 25–35, 35–45 and 45+ cm of the ground-measured DBH, with the number of stems in each. A class with no stems is drawn as a line, not a zero.
- **Volume for the trees the ground scan missed**: a log-log model of stem volume on airborne height and crown area, fitted on the matched trees, with its cross-validated error. Tick **Add … predicted trees to the plot total** to add predictions for the airborne-only trees; the table shows them in brackets.
- **The table** and the CSV: \`detection\`, \`separation_m\`, the TLS tree id, DBH (m), height and stem volume (m³), and the ALS tree id, height, crown area, crown diameter and DBH estimate. A missing value is an empty cell, never 0.

## Tips and pitfalls
- One overall detection rate averages a sensor that sees nearly every large stem with one that sees few small ones: read the bars by class.
- Predictions outside the range the model was fitted on are flagged. The trees the ground scan missed are the small and hidden ones, so treat their volume as an estimate.
- "No stem volumes": run the stem QSM on the ground-based dataset first.
- Choosing the same dataset on both sides makes every tree match itself; the panel warns.
- The join and its settings stay in the panel for the session, also when you close the panel while it measures: open it again on the same dataset and it is there, as long as the same two datasets are picked. It is not saved with the dataset: export the CSV to keep it.`,
  },
];
