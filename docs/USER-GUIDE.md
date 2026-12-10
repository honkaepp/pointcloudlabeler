<!-- Generated from the in-app user guide (src/help) by `npm run docs:guide`.
     Edit the topics there; this file is rewritten from them. -->

# PointCloudLabeler user guide

This is the guide PointCloudLabeler shows under **Help → User Guide**, with the
<kbd>Shift+?</kbd> key, and behind the **?** in the title bar of every panel. For a
first walk through a plot from import to biomass, see the
[tutorial](TUTORIAL.md); for the command line, the HTTP API and the MCP server,
[HEADLESS.md](HEADLESS.md) and the generated [operation reference](OPERATIONS.md).

![The user guide inside PointCloudLabeler: chapters on the left, a workflow page with its table of tools on the right](images/user-guide.png)

## Contents

- **Getting started**
  - [PointCloudLabeler at a glance](#overview) — What PointCloudLabeler is for, how a plot goes from a raw cloud to per-tree numbers, and what it needs.
  - [Your first plot, step by step](#first-steps) — From a point cloud to a per-tree CSV in ten steps, with your own data or the demo plot from Zenodo.
  - [Projects](#projects) — A project is one folder holding your clouds, edits and results; how to make, open, rename and move one.
  - [Opening data](#opening-data) — One door for every file — point clouds, folders, .zip archives, PTX scans and projects — and what the import dialog asks.
- **The editor**
  - [The editor window](#editor-layout) — The tab bar, the top bar, the activity bar on the left, floating panels, the 3D view with its legend and gizmos, and the status bar.
  - [Moving around the cloud](#navigation) — Mouse controls, preset views, perspective and parallel projection, the scale bar, north arrow and gizmo, and how much of the cloud is drawn.
  - [Selecting points](#selection) — Camera and Edit mode, the lasso, rectangle and polygon, visible or through, adding and removing, and what to do with a selection.
  - [Tree ids and labels](#labels) — What a point can carry — tree id, stem/branch/leaf label, deadwood id, ASPRS class — and how to set each one and see it.
  - [Saving, undo and where edits live](#saving) — Edits are kept beside the dataset in patches.bin; how saving, autosave, undo, redo and the History panel work.
  - [The command palette](#command-palette) — Find and run any command, panel, colour mode, look, survey tool or help page by typing a few letters of its name.
  - [The second window](#second-window) — Open another dataset in a window beside the editor, with the cameras and colour modes linked, to compare trees, epochs or processings.
- **Seeing the cloud**
  - [Display](#display) — How the points are drawn: looks, colour modes and ramps, the colour range, legend, lighting and shading, point size, heights, point budget and appearance.
  - [Filters](#filters) — Hiding points without deleting them: by tree id, class, semantic label, deadwood, intensity, return, extra column or an X/Y/Z extent — and how scene clouds follow.
  - [Layers](#layers) — The scene and the datasets: rasters, analysis layers, other clouds, meshes, trajectories and feature files over the cloud, the coordinate system, and the project files.
  - [Views & video](#viewtools) — Saved camera views, the X-ray view, and animations — fly-through, slice through and time lapse — recorded as a video if you like.
  - [Cross-section slab](#slab) — A thin slab through the cloud at any height or orientation — breast-height bands, stand profiles, stem sections — with a true-scale section view stepped through the plot.
  - [Scan inspection](#scaninspect) — A spherical panorama of the cloud from any viewpoint, and hidden point removal: the view reduced to what that viewpoint can see.
- **Editing and segmenting**
  - [Tools](#tools) — The editing panel: camera or edit mode, measuring a distance, the selection tools, and giving the selection a tree id, a stem/branch/leaf label or a deadwood id — or deleting it.
  - [History](#history) — Undo and redo, saving your edits, autosave, baking edits into the dataset, and exporting the cloud with every edit applied.
  - [Auto-segment](#segment) — Finding the trees automatically — the forest pass from the stems, CHM watershed, tree isolation, Li 2012 — plus leaf–wood separation and fallen-log detection.
  - [Terrain](#ground) — Classifying the ground with PMF or CSF, terrain models — DTM, DSM, CHM and their derivatives — a height-above-ground column, and a normalised export.
  - [Tree review](#review) — Checking the segmentation tree by tree: the list with filters and a map, each tree isolated with its surroundings, fixing, merging and splitting, review marks and species.
  - [Branches](#branches) — Cutting branches out of a tree by hand and measuring them as in the field — base diameter with calipers, and length — kept in branches.json and exported as CSV.
  - [Subset / extract](#subset) — Making a new dataset from the points inside X/Y/Z, intensity, tree id, class and extra-column ranges, with every edit applied first.
- **Measuring**
  - [Survey](#survey) — Measure lines and areas, draw contour lines, compute cut-and-fill volumes and voxel change, and make ortho images, section profiles, meshes and DXF files.
  - [Height between two points](#height) — Click two points, such as a tree's root and its top, and read the height and the straight and horizontal distance between them on a scale drawn in the view.
  - [Virtual caliper](#caliper) — Click a stem at any height and read its diameter from a circle fitted to a thin slice of points, with a coverage figure that says how much of the stem was seen.
  - [Click-to-measure-tree](#treehandle) — One click on a stem gives the tree's DBH, height, ground elevation, crown radius and crown base, lean and its direction, and a fitted stem centreline.
  - [Stems](#stems) — Measure a tree's stem as in the field: calipers at DBH, d6 or any height above the ground, a taper series, tree height and stem length, saved in branches.json.
  - [Stem centerlines](#centerline) — Trace the stem axis of every segmented tree as a 3D polyline with its length and lean, using the trunk part of a TreeQSM reconstruction.
  - [Stem taper](#taper) — Click a stem to get its diameter profile from the stump upward, DBH, height and stem volume, and a log-bucking table by the assortments it shares with Stem bucking.
  - [Plot boundary](#plotbound) — Set a circular or rectangular plot boundary, saved as plot.json, and get edge-corrected stems, basal area, Lorey's height and volume per hectare.
- **Quality, metrics and reports**
  - [QC flags](#qc) — Flags the trees whose measurements look wrong (missing DBH, fused or fragmented crowns, odd slenderness, outliers) so you know which trees to fix first.
  - [Point QC](#pointqc) — Labels every point of every tree as kept, or removed for reflectance, as an outlier or as moved by wind, in a point_quality column you can colour, filter and export.
  - [Rescan advisor](#rescan) — A plan view of how well the scans saw each stem, and where one more scan position would cover the most poorly seen trees, exported as CSV or GPX.
  - [Field validation](#validation) — Compares the DBH and height the program measured with your own caliper and hypsometer readings, tree by tree, and reports bias, RMSE and R².
  - [Density metrics](#density) — Height statistics of the returns above ground (mean, percentiles, canopy cover, return density) for the whole plot and as rasters, plus Lorey's mean height and dominant height.
  - [Stem bucking](#bucking) — Cuts each modelled stem into sawlogs, pulpwood and energy wood by your own lengths, top diameters and prices, and totals the volume and value for the plot.
  - [Thinning simulator](#thinning) — Lays out strip roads and picks the trees to remove until the stand reaches your target basal area, with removed volume, an estimated revenue and a harvest list.
  - [One-click report](#report) — Collects what has been measured for the dataset into one self-contained HTML report (tables, charts and methods) that opens in any browser and prints to PDF.
- **Two clouds**
  - [Cloud registration](#register) — Put two clouds of one plot on each other: match one cloud's tree skeletons to the other's stems and crowns, then move it by a lossless georeference shift.
  - [Fine registration](#finereg) — Register two datasets of one plot in up to six degrees of freedom with robust ICP, see the error bar of every parameter, and write the moved cloud as a new dataset.
  - [M3C2 change detection](#m3c2) — Measure signed surface change from an earlier epoch to the open cloud along local normals, with a 95 % level of detection that separates real change from noise.
  - [Tree growth](#growth) — Compare two epochs tree by tree: pair the stems by position and report DBH, height and volume increment, harvested or fallen trees and ingrowth.
  - [Tree Skeleton Transfer](#tst) — Carry tree ids and stem and branch labels from a segmented baseline scan to another scan of the same plot, through the baseline's QSM tree skeletons.
  - [ALS ↔ TLS join](#crosssensor) — Match trees found in an airborne scan to stems measured from the ground, report detection rate by diameter class, and export TLS stem volume beside ALS metrics.
- **Data, Inventory, Metrics and Figures**
  - [The Data tab](#data-tab) — Scanner files in E57, PTX/PTS and ASCII: list their scans, crop and merge them into one LAS/LAZ, and co-register scan positions.
  - [The Inventory tab](#inventory-module) — A stand summary of one dataset: trees, stems and basal area per hectare, mean and dominant height, the distributions and a tree map.
  - [The Metrics tab](#metrics-module) — Every tree of a dataset measured — height, DBH, basal area, crown — with refined stem fits, stem and branch volume (QSM), biomass and carbon, and the per-tree CSV.
  - [The Figures tab](#figures-module) — Images for print taken from the data: single frames, before-and-after pairs, two-dataset comparisons and the QC list, composed into one figure.
- **Workflows**
  - [From a plot to reviewed trees](#workflow-segment-plot) — Ground, trees, a quality check and a tree-by-tree review: the whole road from an imported plot to a segmentation you can trust.
  - [Measuring trees by hand and automatically](#workflow-measure-trees) — Which tool measures what: calipers for stems and branches, heights, lines and areas by hand, and DBH, height and crown for every tree at once.
  - [Stem volume, biomass and carbon](#workflow-qsm-biomass) — Per-tree metrics, a quantitative structure model (QSM) of every stem with a confidence interval, then biomass, carbon and CO₂-equivalent with their uncertainty.
  - [Two scans of one plot](#workflow-two-epochs) — Put two clouds of one plot on each other, carry the corrected segmentation across with Tree Skeleton Transfer, then measure growth and surface change.
  - [From trees to an inventory report](#workflow-inventory-report) — Plot boundary and expansion factors, the stand summary, density metrics, log bucking and a thinning plan, gathered into one self-contained report.
  - [Tiled data: tiles as one cloud and back](#workflow-tiles) — Import LAS/LAZ tiles as one cloud, segment and correct across the tile borders, and write the same files back with tree ids — or cut any dataset into tiles on a grid.
  - [Exporting everything](#workflow-export) — Every way out of PointCloudLabeler: point clouds as LAS, LAZ, text, PLY or E57, tables as CSV, rasters as GeoTIFF, survey drawings, QSM files, reports and video.
- **Reference**
  - [Keyboard shortcuts](#keys) — Every keyboard shortcut in the editor, and how to change one: click it in the Keyboard shortcuts panel and press the new keys.
  - [File formats](#file-formats) — What PointCloudLabeler reads and writes — point clouds, layers, rasters, drawings, meshes, QSMs — and what is in a project and a dataset folder.
  - [Command line and automation](#command-line) — The headless binary: the same analyses as a command line, a terminal console, an HTTP API and an MCP server, for scripts, servers and batch runs over many plots.
  - [Your data and privacy](#data-and-privacy) — Nothing leaves your computer: where your projects, settings, the recent list and the crash and memory logs are kept, and what the application remembers on this machine.
  - [Glossary](#glossary) — The words of forest laser scanning and of this program, in plain language: DBH, CHM, QSM, TLS, octree, EDL, M3C2, ICP, TST, expansion factor and more.
- **Troubleshooting**
  - [Linux: the window stays blank](#trouble-linux-blank-window) — The window opens, the menu works, but the page stays empty: what PointCloudLabeler already sets on Linux, what to try next, and what to report.
  - [The view is slow or choppy](#trouble-slow-view) — Turning and zooming lags: the point budget, point size and lighting, the second window, the right GPU on a laptop, and software rendering in virtual machines.
  - [An import fails or looks wrong](#trouble-import) — The file is not offered or not opened, lands in the wrong place, has wrong columns, the wrong scanner type, several scans, or runs out of memory.
  - [The window went blank or the app closed](#trouble-crash-logs) — Where the crash log and the memory log are, what the notices after a crash mean, how to get the view back, and what to send in an issue.
  - [Resetting settings, layout and tours](#trouble-reset) — Put shortcuts, panels, the display and the tours back as they started — one at a time, or all at once with Reset all preferences — or clear the recent projects.

## Getting started

<a id="overview"></a>

### PointCloudLabeler at a glance

*What PointCloudLabeler is for, how a plot goes from a raw cloud to per-tree numbers, and what it needs.*

PointCloudLabeler is a desktop editor for laser-scanned forest plots. It takes a point cloud from a terrestrial, mobile or handheld scanner, a drone or a low-flying aircraft, and turns it into **segmented, checked trees** and their **measurements**: height, DBH, crown, stem volume, biomass and carbon. The algorithms do the bulk of the work; every result stays in your hands to inspect and correct in the 3D view.

#### The road of a plot

1. **Project** — a folder that holds everything for one site or campaign. See [Projects](#projects).
2. **Open data** — drop a cloud on the window. It is converted once into a streaming octree, so even hundreds of millions of points move smoothly. See [Opening data](#opening-data).
3. **Ground and trees** — classify the ground in **Terrain**, then find the trees in **Auto-segment**. See [Terrain](#ground) and [Auto-segment](#segment).
4. **Review** — **QC** ranks the trees most likely to be wrong and **Tree review** walks through them; you fix them with the lasso and a tree id. See [Tree review](#review) and [Selecting points](#selection).
5. **Measure** — calipers, heights, stems, branches, sections and survey tools, each a panel in the **Measure** group. See [Measuring trees](#workflow-measure-trees).
6. **Metrics and inventory** — the **Metrics** tab measures every tree, fits stem models (QSM) and turns volume into biomass and carbon with its uncertainty; **Inventory** sums a plot per hectare. See [The Metrics tab](#metrics-module) and [The Inventory tab](#inventory-module).
7. **Export** — a per-tree CSV, the cloud as LAS or LAZ with your tree ids and labels, rasters, survey drawings, QSM files and figures. See [Exporting](#workflow-export).

Two clouds of the same plot — two years, or two sensors — can be registered on each other, compared, and given the same tree ids: see the **Two clouds** chapter, starting with [Cloud registration](#register) and [Two epochs](#workflow-two-epochs).

#### The parts of the program

The tabs along the top are **Editor** (the 3D view and all its panels, see [The editor window](#editor-layout)), **Data** (scanner projects in E57, PTX and text, and co-registration, see [The Data tab](#data-tab)), **Inventory**, **Metrics** and **Figures** (images for a paper, see [The Figures tab](#figures-module)). The same analyses also run without a window, from a script or a server: see [Command line](#command-line).

#### What it needs

- A 64-bit Windows or Linux computer with a graphics card that draws 3D. macOS builds from source.
- Disk space in the project folder: every imported cloud is written there once more, as its octree.
- Memory is not the limit. The view streams from disk and draws at most a set number of points (4 million by default), so a plot larger than the computer's memory still opens.
- For tree metrics, a cloud whose ground is classified and whose trees are segmented. Both are done inside the program.

#### It runs offline

Everything runs on your computer. PointCloudLabeler never connects to the network: no account, no upload, no update check. Your data stays in your project folder. See [Data and privacy](#data-and-privacy).

> New here? [Your first plot, step by step](#first-steps) goes from a cloud to a per-tree CSV in ten steps, and <kbd>Shift+?</kbd> opens this guide from anywhere in the program.

See also: [Your first plot, step by step](#first-steps) · [Projects](#projects) · [Opening data](#opening-data) · [The editor window](#editor-layout) · [Your data and privacy](#data-and-privacy) · [Glossary](#glossary)

<a id="first-steps"></a>

### Your first plot, step by step

*From a point cloud to a per-tree CSV in ten steps, with your own data or the demo plot from Zenodo.*

This takes one plot from a raw cloud to a table of trees. Each step names the panel to use and links to its page for the details. Most of the time goes to the computer working: the conversion, the ground and the segmentation take minutes each on a typical plot.

#### Data to practise on

A demo dataset is on Zenodo: [doi.org/10.5281/zenodo.22810788](https://doi.org/10.5281/zenodo.22810788). It holds two clouds of one forest plot in Evo, Finland: a 2021 terrestrial scan with a corrected tree segmentation (1.1 GB), and a 2023 helicopter-borne scan of the same plot (58 MB). Start with the terrestrial scan; the second cloud is for [Two epochs](#workflow-two-epochs). A LAS, LAZ, E57, PLY or text cloud of your own works the same way.

#### Step by step

1. **Open the cloud.** On the welcome screen press **File…** under **Open data**, or drop the file anywhere on the window. With no project open, the **New project** dialog comes up, named after the file and placed where your last project was. Check the **Location** and press **Create project**. See [Projects](#projects).
2. **Answer the import dialog.** Set the **Scanner**: **TLS** for a scan from a tripod, **MLS** for a mobile or handheld one. If the file already carries tree ids, **Labels** says which column holds them — a column with a familiar name (`tree_id`, `instance`…) is found for you; in a text file it is under **Fields**. Press **Import**. See [Opening data](#opening-data).
3. **Wait for the conversion.** The cloud is converted once into the project — a few minutes for a typical plot — and opens in the editor. The first time a cloud opens, a short tour of the editor starts; you can stop it at any time, and **Help → Take the Tour** runs it again.
4. **Look around.** Left-drag rotates, right-drag pans, the wheel zooms, <kbd>F1</kbd> looks straight down. In the **Display** panel try a **Look** such as *Canopy height* or *Tree review*. See [Moving around the cloud](#navigation) and [Display](#display).
5. **Classify the ground.** Open **Terrain** in the EDIT group, choose **PMF** for fairly flat ground or **CSF** for hilly ground, and press **Classify ground**. Press **Compute DTM · DSM · CHM** there too if you want the terrain rasters. Every height later is measured from this ground. See [Terrain](#ground).
6. **Find the trees.** Open **Auto-segment**. For a terrestrial or mobile scan, use the **Forest — stems to trees** drawer and press **Find stems and trees**; for a cloud seen from above, use **Tree crowns** (CHM watershed). A run replaces every tree id, so skip it on a cloud that already carries a segmentation you want to keep. See [Auto-segment](#segment).
7. **Review the trees.** Open **QC** for the trees most likely to be wrong, and **Tree review** to step through them one by one. To fix one, switch to Edit mode with <kbd>Space</kbd>, lasso the wrong points, and press <kbd>A</kbd> to give them the active tree id; <kbd>N</kbd> starts a new tree and <kbd>Ctrl+Z</kbd> undoes. See [QC](#qc), [Tree review](#review), [Selecting points](#selection) and [Tree ids and labels](#labels).
8. **Save.** Press <kbd>Ctrl+S</kbd>. The edits are kept beside the dataset, and the other tabs read what is saved. See [Saving, undo and where edits live](#saving).
9. **Measure every tree.** Open the **Metrics** tab, pick the dataset and press **Compute metrics**. For better diameters open **Stem fit · RANSAC** and press **Refine DBH (RANSAC)**; for volume open **Stem QSM · taper + volume** and press **Compute QSM**; then check the species in **Biomass & carbon**. See [The Metrics tab](#metrics-module).
10. **Export the table.** Press **Export CSV** above the table. The file has one row per tree: height, DBH and how it was measured, basal area, crown, the stem's position and lean, and — once computed — stem volume, biomass, carbon and CO₂e with their 95 % intervals.

#### Where to go next

- A stand summary per hectare: [The Inventory tab](#inventory-module) and [Report](#report).
- The cloud with your tree ids, as LAS or LAZ: [Exporting](#workflow-export).
- The segmentation and its review in more depth: [Segmenting a plot](#workflow-segment-plot).
- Stem volume and biomass in more depth: [QSM to biomass](#workflow-qsm-biomass).

> Lost? <kbd>Ctrl+K</kbd> finds any command by name, and the **?** in a panel's title bar opens that panel's page.

See also: [Opening data](#opening-data) · [The editor window](#editor-layout) · [From a plot to reviewed trees](#workflow-segment-plot) · [The Metrics tab](#metrics-module) · [Exporting everything](#workflow-export) · [PointCloudLabeler at a glance](#overview)

<a id="projects"></a>

### Projects

*A project is one folder holding your clouds, edits and results; how to make, open, rename and move one.*

A **project** is a folder on disk. It holds everything for one site or campaign: the converted clouds, your edits to them, what the panels compute, and the project's settings. Everything PointCloudLabeler writes for a project goes inside that folder, so copying or backing up the folder takes all of it along. The files you open are only read, never changed, and stay where they are.

#### What is in the folder

| In the project folder | What it is |
|---|---|
| `project.json` | The project's name, coordinate system (taken for a dataset that records none) and notes. It is what makes a folder a project. |
| `project.db` | A small database of trees, plots and forest metrics. |
| `octrees/` | One folder per imported cloud — a **dataset** — with everything about that cloud. |
| `imports/` | What was unpacked from a .zip you opened. |
| `preprocessing/` | The scanner files listed in the **Data** tab and their scan poses. |

A dataset's folder holds the converted points (`octree.bin`, `hierarchy.bin`, `metadata.json`), your saved edits (`patches.bin`), and what the panels write beside them — for example `plot.json` (the plot boundary), `branches.json` (Branches), `stems.json` (the RANSAC stem fits), `qsm.json` (the stem models), `species.json` and `review.json` (Tree review), and the folders `forest/`, `terrain/`, `qsm/`, `survey/` and `layers/`. Each panel's page says what it writes. A dataset is named after its file, with spaces and unusual characters turned into `_`.

#### Starting a project

- **From the data.** Open or drop a cloud with no project open: the **New project** dialog comes up already named after the data and placed where your last project was. Press **Create project** and the data goes on into it. See [Opening data](#opening-data).
- **Empty.** Press **New empty project** on the welcome screen, or choose **Project → New Project…**.

The **New project** dialog asks:

| Field | What it does | Default |
|---|---|---|
| **Name** | The project's name, which is also its folder's name. | the data's name |
| **Location** | The folder the project folder is made in (**Browse…**). The full path of the new folder shows below it. | where the last project was made |
| **Coordinate system** | The project's recorded system, from a list of presets, **Other EPSG code…** or **Not set**. Optional. | your last choice; at first EPSG:3067 ETRS89 / TM35FIN with N2000 heights |
| **+ Add notes** | Free text: plot, campaign, sensor. | empty |

**Create project** makes the folder and opens it. A name may be up to 100 characters, must not contain the characters Windows forbids in a folder name (`< > : " / \ | ? *`), must not end in a dot and must not be a reserved device name such as CON or NUL; the dialog says what is wrong before you press anything.

#### Opening and closing

- The welcome screen lists **RECENT · PROJECTS**: click one to open it. ✎ renames it, ✕ takes it off the list (the folder stays). A project that was moved shows as *missing*: press **Locate…** and pick the folder where it is now, and the list follows.
- **Open project** on the welcome screen, or **Project → Open Project…**, opens a project folder; **Project → Recent Projects** lists the last eight.
- Opening or dropping a project folder through **Open data** opens it too.
- **File → Close Project** returns to the welcome screen.

One project is open at a time, and every tab works on it. A project renamed in your file manager opens under its new name.

#### Renaming

Click the project's name at the left of the tab bar, choose **Project → Rename Project…**, or press ✎ beside a recent project. The folder is renamed on disk together with the name; saved views, layers and the paths kept inside the project follow it, and the editor reopens the cloud it had open. The rename is refused, with the reason, while the open cloud has unsaved edits, while a conversion or an unpacking is running, or while another program — a file manager window, a terminal, a sync client — holds a file in the folder.

#### Datasets

Each cloud you import becomes a dataset. The editor's start view shows the recent ones; the **Layers** panel lists them all, opens one, shows another beside it, or deletes one — which removes its folder from disk, after asking. See [Layers](#layers).

#### The project coordinate system

The coordinate system of the project says where its data lies. It does not move or reproject any points, and each dataset keeps the coordinate system its file carried, which the **Layers** panel shows and lets you set. A dataset that records none is taken to be in the project's: the **Layers** panel shows it as the project's, and LAS and LAZ exports, the GeoTIFFs of Terrain and Density metrics and Survey's files state it, and an export can reproject from it. A dataset's own coordinate system always comes first. Change the project's record later in the header of the **Data** tab (**Project coordinate system** → **change**). To reproject data, export it with a target coordinate system: see [Exporting](#workflow-export).

See also: [Opening data](#opening-data) · [The Data tab](#data-tab) · [Layers](#layers) · [Saving, undo and where edits live](#saving) · [File formats](#file-formats)

<a id="opening-data"></a>

### Opening data

*One door for every file — point clouds, folders, .zip archives, PTX scans and projects — and what the import dialog asks.*

There is one way in for data, whatever it is and wherever you are in the program:

- **Open data** — **File…** or **Folder…** on the welcome screen, **Open data…** or **Open folder…** on the editor's start view, **Open data…** in the **Layers** panel and in the **Data** tab, **Open file** at the top of the left bar, **File → Open Data…**, or <kbd>O</kbd> in the editor.
- **Drag and drop** — drop files or a folder anywhere on the window. The window says *Drop to open* while you drag.

With no project open, a project is made first: the **New project** dialog comes up named after the data, and the data goes on into the project when you press **Create project**. See [Projects](#projects).

#### Where each thing goes

| You open | It goes to |
|---|---|
| LAS, LAZ, E57, PLY, or text (TXT, XYZ, CSV and the like) | The editor's import dialog, then the conversion. Several files are imported one after another. |
| A .zip of point clouds | Unpacked into the project's `imports/` folder — a notice shows the progress and can **Stop** it — then imported as above. |
| A PTX file | The **Data** tab's PTX panel, which keeps its scan positions for co-registration. See [The Data tab](#data-tab). |
| A PointCloudLabeler project folder | Opened. |
| A folder | Whatever it holds, by these same rules. |
| A trajectory, scan positions, a stems CSV, a GeoJSON or shapefile region, a mesh, a raster grid or a QSM | A layer drawn over the open cloud. See [Layers](#layers). |

One kind of thing is opened at a time: a project, or an archive, or clouds, or a PTX. Anything left over is named in a notice, *Opened one thing at a time*; open it afterwards. A file PointCloudLabeler does not read is reported together with the list of what it does read.

#### The import dialog

**Import cloud** names the file, its format, how many points it has and its size. Most files need two answers — the scanner, and whether to use labels already in the file — and the rest starts at a sensible choice, one click away.

- **Scanner** — **TLS**, **MLS**, **ULS**, **ALS** or **Other** (the default, unless the file says). It is stored with the dataset. Choose **MLS** for a mobile or handheld scan: the forest pass in [Auto-segment](#segment) tunes itself to it.
- **Labels** (LAS and LAZ) — when the file carries tree ids, stem / branch / leaf labels or deadwood ids in its own columns, **Use the labels in the file** is ticked and the columns found by name are listed (`tree_id`, `instance`, `semantic`, `classification`, `standing_deadwood`…). **Change…** picks other columns, or *— none —* for what the file lacks. Untick it to import the cloud unsegmented.
- **Columns** — how many of the file's other columns come along, and the first of them. **Choose…** shows them all, with **all** and **none**: the Extra Bytes (species, amplitude, reflectance, pulse width…) and the standard LAS fields the base record does not keep — GPS time, colour, near-infrared, `point_source_id` (the scan position or flight line), scan angle, user data and the flags. All but the flags and the scan angle start ticked. X, Y, Z, intensity, classification and the returns always come along. Every column carried can be coloured by, filtered on and written back on export.
- **More options** — **Deadwood columns** (on: two id columns, 8 bytes a point, for labelling dead trees; they can be added later in Auto-segment) and, for one LAS or LAZ file, **Keep as a tile** (see [Tiled data](#workflow-tiles)).
- **Dataset** — the name the dataset gets: the file's, or the folder's for tiles. Change it here. Beside it, about how much disk the dataset takes.
- A point format with waveform packets gets a warning: the waveforms are not imported.

**Text, PLY and E57** ask for two more things:

- **Position** — the **X**, **Y** and **Z** columns; three different ones are required. **Show the first rows** shows the start of the file to check them against.
- **Fields** — the fields recognised by name (intensity, colour, classification, gps_time, tree_id, semantic, the returns, point_source_id, scan_angle, user_data, nir and the deadwood ids). **Change…** picks other columns. A file with no tree_id column imports unsegmented.
- **Columns** — the columns no field uses, carried exactly under their own names. A reflectance column belongs here. A column that fills a field can be ticked as well, to keep it exact beside the scaled one.
- An E57 file is read whole: every scan with its pose applied, in one dataset, the **scan** column numbering the scans. To choose scans or crop first, use [The Data tab](#data-tab).

Press **Import** to convert, or **Cancel**.

#### The conversion

The cloud is converted once into an **octree**: its points sorted into tiles and levels of detail, in its own folder under `octrees/` in the project, so that the editor reads from disk only what the view needs. The folder is named after the file. Your source file is not changed or moved. For a typical plot of 50 to 200 million points this takes a few minutes. The progress shows in the bar above the status bar, whose **Cancel** stops the conversion and removes what it had written, and at the right end of the tab bar, where a click brings you back to it. When it finishes, the status line says how many points were converted — with the range of tree ids found, and a warning when that range looks cut off by a too-small column type in the file — and the cloud opens.

> The conversion is slow only once. After it, opening the dataset from the **Layers** panel or the start view is quick.

#### A dataset of that name already there

When the project already has a dataset under the file's name, the import asks before it converts: **Keep both** (the default) imports the file under a new name beside it (`plot_2`); **Replace** rebuilds that dataset, deleting its saved edits, tree merges, review marks, species, plot boundary and branches; **Cancel** imports nothing. Nothing is ever replaced without this question. See [An import fails or looks wrong](#trouble-import).

#### Several clouds

Pick several files in the file dialog (Ctrl- or Shift-click), drop several, or open a folder of them, and they are imported one after another: each shows its own dialog, and the next starts when the previous conversion is done. Each becomes a dataset of its own. Several LAS/LAZ files first ask **One cloud from the tiles** or **Each on its own**: tiles of one area can come in as one cloud and go back out as the same files — see [Tiled data](#workflow-tiles). To work on two of them side by side, see [The second window](#second-window); to merge or crop them, [Subset / extract](#subset).

See also: [Projects](#projects) · [The Data tab](#data-tab) · [Layers](#layers) · [File formats](#file-formats) · [An import fails or looks wrong](#trouble-import) · [The editor window](#editor-layout)

## The editor

<a id="editor-layout"></a>

### The editor window

*The tab bar, the top bar, the activity bar on the left, floating panels, the 3D view with its legend and gizmos, and the status bar.*

The **Editor** tab is where a cloud is viewed, edited and measured. From the top of the window down:

#### The tab bar

Across the very top: the project's name (click it to rename the project, see [Projects](#projects)), the tabs **Editor**, **Data**, **Inventory**, **Metrics** and **Figures**, the **⧉ Second window** button with its **▾** menu (see [The second window](#second-window)), and at the right any running job — a conversion, an unpacking — with its progress. Click a job to go to its tab. Each tab keeps its state while you are in another.

#### The top bar

- The project and dataset names, with **•** after them while there are unsaved edits, and the dataset's point count. *working…* shows while a long job runs.
- The mode chip, **CAMERA** or **EDIT**: what a left-drag in the view does. Click it or press <kbd>Space</kbd>. See [Selecting points](#selection).
- **Search…** opens the [command palette](#command-palette), as does <kbd>Ctrl+K</kbd>.
- **? Help** opens this guide, as does <kbd>Shift+?</kbd>.
- **✕ Close** closes the dataset and returns to the start view, asking first if edits are unsaved.

With no dataset open the view shows the start view: **Open data…**, **Open folder…** and the project's recent datasets.

#### The activity bar

The bar on the left opens the panels: click an icon to open its panel, click it again to close it. The button at its top, **Open file**, opens data (<kbd>O</kbd>). The panels are in five groups, each under a header that folds it:

| Group | Panels |
|---|---|
| **VIEW** | Display, Filters, Layers, Views & video, Cross-section slab, Scan inspection |
| **EDIT** | Tools, History, Auto-segment, Terrain, Tree review, Branches, Subset / extract |
| **MEASURE** | Survey, Height, Virtual caliper, Click-to-measure-tree, Stems, Stem centerline extraction, Stem taper, Plot boundary + expansion factors |
| **ANALYSE** | QC, Point QC, Rescan advisor, Field-data validation, Forestry density metrics, Stem bucking, Thinning simulator, One-click report |
| **COMPARE** | Cloud registration, Fine registration, M3C2, Tree growth, Tree Skeleton Transfer, ALS ↔ TLS join |

**Keyboard shortcuts** sits at the bottom of the bar (see [Keyboard shortcuts](#keys)). VIEW and EDIT start open and the others folded; the bar remembers what you fold. A folded group's header lights up while one of its panels is open, and **Filters** shows how many filters are on.

The bar starts **wide**, each tool's name beside its icon. **«** at its top narrows it to icons only, for more room; **»** brings the names back, and the bar remembers. Hovering an icon tells what it does either way. Most panels are also in the **Tools** and **View** menus and in the command palette.

#### Floating panels

The panels float over the view. Each has a title bar:

- **Drag** the title bar to move the panel. It stays where you put it, also the next time.
- The **caret** at its left, or a double-click on the title, folds the panel down to its title bar; its settings are kept.
- **?** opens the panel's own page in this guide.
- **✕** hides the panel; the activity bar opens it again.

A long panel scrolls inside itself. Only **Tools** is open when the editor starts. A panel left off the edge of a smaller screen is pulled back into view.

#### The view

The cloud fills the rest of the window; see [Moving around the cloud](#navigation). On it:

- **The colour legend**, bottom left, says what the colours mean in the current colour mode — and works as a control. In **Class** and **Semantic** modes click an entry to hide those points, **Alt**-click to show only them. In a ramp mode (height, intensity, X, Y, an extra column, a tree measurement) click either end to type a value, or press **Auto** (stretch over the loaded points, the weakest and strongest 2 % left out) or **Reset**. In **Tree id** mode it shows the active tree's highlight and the grey of unassigned points. Switch it off in **Display → Colour → Colour legend**.
- **Bottom right**: the scale bar, the north arrow, the **Persp / Parallel** switch and the axis gizmo (X east, Y north, Z up).
- **At the top**: a note when heights are drawn above the ground, and a warning when the dataset is read-only in this window.

#### The status bar

| Field | Shows |
|---|---|
| **cursor** | X, Y and Z of the point under the mouse, once the mouse rests. |
| **visible** | Points drawn now / points loaded. |
| **nodes** | Octree nodes drawn / loaded, and (+n) still loading. |
| **selection** | Selected points, or *none*; *partial — zoom in* when a shape reached further than one pass reads. |
| **filters** | Shown while filters are on; click it to open **Filters**. |
| **total** | The dataset's points and tiles. |
| **fps** | Frames drawn per second. |

While a run rewrites the dataset, *● rewriting dataset — editing paused* shows at its left and editing waits. Above the status bar a banner shows an import's or export's progress and result; an export can be cancelled there. Notices — a finished job, a file that could not be opened — appear at the bottom right.

> If the view feels slow, lower the point budget in **Display → Performance**. See [A slow view](#trouble-slow-view).

See also: [Moving around the cloud](#navigation) · [Selecting points](#selection) · [The command palette](#command-palette) · [Display](#display) · [Keyboard shortcuts](#keys) · [The second window](#second-window)

<a id="navigation"></a>

### Moving around the cloud

*Mouse controls, preset views, perspective and parallel projection, the scale bar, north arrow and gizmo, and how much of the cloud is drawn.*

#### The mouse

| To | Camera mode | Edit mode |
|---|---|---|
| Rotate | Left-drag | Shift + left-drag |
| Pan | Right-drag | Right-drag |
| Zoom | Wheel, toward the cursor | Wheel, toward the cursor |
| Zoom by dragging | Middle-drag (perspective) | Middle-drag (perspective) |
| Make a tree the active one | Shift + click on it | Shift + click on it |

The view turns about the point you press on: each left press drops the pivot onto the surface under the cursor, so a rotation spins around what you are looking at rather than a far-off centre. Zoom has no limit — you can fly into a stem. In Edit mode a plain left-drag selects instead of rotating (see [Selecting points](#selection)); <kbd>Space</kbd> switches between the two modes.

#### Preset views

- <kbd>F1</kbd> looks straight down, <kbd>F2</kbd> looks north from the south side, and <kbd>F3</kbd> looks west from the east side. Each frames the whole cloud.
- Click an axis of the **gizmo** in the bottom-right corner to look along it: **Z** from above, **Y** from the south, **X** from the east.
- <kbd>I</kbd> shows only the active tree and <kbd>H</kbd> hides the points no tree owns; see [Filters](#filters).

To keep a camera position and come back to it, use **Saved views** in **Views & video** — see [Views & video](#viewtools). **Tree review** frames each tree for you as you step through them.

#### Perspective and parallel

**Persp / Parallel** in the bottom-right corner, or <kbd>5</kbd>, switches the projection.

- **Perspective** is the natural view: nearer things look larger.
- **Parallel** (orthographic) draws everything at one scale, whatever its distance — for sections, profiles and judging sizes by eye. The switch keeps the scale at the pivot, so the picture does not jump. The wheel zooms toward the cursor here too.

The **scale bar** beside the gizmo shows a round length. In a parallel view it holds everywhere; in perspective it holds only at the pivot and is marked **≈**. The **north arrow** points to grid north as the view sees it, and fades when you look straight along north.

#### A quick distance

<kbd>M</kbd>, or **Measure** in the **Tools** panel, measures between two clicked points: the 3D distance with its horizontal and vertical parts. A drag still turns the view, a third click starts a new measurement, and <kbd>M</kbd> again ends it. While it is on, nothing is selected. For heights, stems, lines and areas, use the **Measure** group: see [Height](#height) and [Survey](#survey).

#### How much is drawn

The cloud streams from disk as an octree: coarse levels of detail far away and finer ones near the camera, loaded as you move. The **point budget** caps how many points are drawn at once — 4 million by default, 1 to 100 million under **Display → Performance**. Raise it on a strong graphics card for a denser picture; lower it if the view stutters. The status bar shows the points drawn and loaded and the nodes still loading. Only the picture is thinned: metrics, automatic runs and exports read every point from disk, and a selection reaches points not yet drawn (see [Selecting points](#selection)).

> Every key here can be changed in [Keyboard shortcuts](#keys); this guide always shows your own.

See also: [Selecting points](#selection) · [Views & video](#viewtools) · [Display](#display) · [Filters](#filters) · [Keyboard shortcuts](#keys) · [The view is slow or choppy](#trouble-slow-view)

<a id="selection"></a>

### Selecting points

*Camera and Edit mode, the lasso, rectangle and polygon, visible or through, adding and removing, and what to do with a selection.*

Most edits work on a **selection**: the points you have drawn a shape around. Selected points are painted in the selection colour until you act on them or clear them.

#### Camera and Edit mode

A left-drag in the view either turns the camera or selects, depending on the mode:

- **Camera** — left-drag rotates; nothing can be selected.
- **Edit** — left-drag draws a selection shape. Shift + left-drag still rotates, right-drag pans and the wheel zooms, so the camera is always within reach.

Switch with <kbd>Space</kbd>, with the **CAMERA / EDIT** chip in the top bar, or under **Mode** in the **Tools** panel. In either mode, Shift + click on a point makes its tree the **active** tree id (in a deadwood colour mode, its deadwood id). While **Measure** is on, nothing is selected.

#### Shapes

Choose the shape under **Tools → Selection**:

- **Lasso** (the default) — hold the left button and draw freely; release to close the shape.
- **Rect** — drag a rectangle.
- **Poly** — click corner by corner. Finish by clicking the first corner again, by double-clicking, or with Enter or Space; Backspace or Delete takes back the last corner.

<kbd>Esc</kbd> clears the selection. While a shape is being drawn, its keys are its own: Esc drops the shape and leaves the selection as it was, and Space, Enter, Backspace and Delete act on the polygon only — they do not also switch the mode or delete points.

#### Visible or through

The second switch decides how deep a shape reaches:

- **Visible** (the default) — only the front surface: the points nearest you at each spot on the screen, within about 60 cm of the nearest one. The stem you see is selected; the stem behind it is not.
- **Through** — every point inside the shape, at any depth. Use it on an isolated tree, or from the side on a thin slab.

Points hidden by [Filters](#filters) are never selected, so isolate a tree first (<kbd>I</kbd>) and a lasso cannot catch its neighbours. A shape also reaches the points not yet loaded at the current level of detail, up to about 12 million points or 4,000 nodes in one pass; past that the status bar says *partial — zoom in*, and the far part is not selected.

#### Adding and removing

Each new shape **adds** to the selection, so you can build one up from several. Hold **Alt** as you start a shape to **remove** its points from the selection instead; its outline turns red. The status bar shows how many points are selected.

#### What you can do with a selection

| Action | How |
|---|---|
| Give it the active tree id | <kbd>A</kbd>, or **Assign** in **Tools** |
| Set it back to unassigned (tree id 0) | <kbd>R</kbd>, or **Reset** |
| Label it stem, branch or leaf | <kbd>1</kbd>, <kbd>2</kbd>, <kbd>4</kbd>; <kbd>0</kbd> removes the label |
| Label it as standing or laying deadwood | **Assign** under **Tools → Deadwood** |
| Delete it | <kbd>Del</kbd>, or **Delete** under **Tools → Points**: hidden from the view and left out of every export and analysis; **Restore** brings it back |
| Split it off as a new tree | **Tree review**; see [Tree review](#review) |
| Make it a branch or a stem to measure | **New branch from selection** in [Branches](#branches); **Cut stem from selection** in [Stems](#stems) |
| Just clear it | <kbd>Esc</kbd>, or **Deselect** |

Assign, Reset and the labels clear the selection once they apply, so you see the result. <kbd>Ctrl+Z</kbd> brings back both the old labels and the selection, ready for the right button. Nothing here touches your source file; see [Saving, undo and where edits live](#saving).

> A typical fix: switch to Edit, lasso the points that belong to another tree, make that tree the active one (Shift + click one of its points, or type its id in **Tools → Tree id**) and press <kbd>A</kbd>. More in [Tree ids and labels](#labels).

See also: [Tree ids and labels](#labels) · [Moving around the cloud](#navigation) · [Filters](#filters) · [Tree review](#review) · [Saving, undo and where edits live](#saving) · [Keyboard shortcuts](#keys)

<a id="labels"></a>

### Tree ids and labels

*What a point can carry — tree id, stem/branch/leaf label, deadwood id, ASPRS class — and how to set each one and see it.*

Every point can carry several labels, independently of each other: a point can belong to tree 12, be labelled stem, and be classified as high vegetation all at once.

| Label | Values | Set by | Seen in colour mode |
|---|---|---|---|
| **Tree id** | 0 = unassigned; 1, 2, 3 … one per tree | Auto-segment, Tree review, Tools | **Tree id** |
| **Semantic** | 1 stem, 2 branch, 4 leaf, or unlabelled | Auto-segment, the RANSAC stem fit, Tools | **Semantic** |
| **Deadwood** | a standing id and a laying id; 0 = none | Auto-segment (laying), Tools | **Standing dead**, **Laying dead** |
| **Classification** | the ASPRS class: 2 ground, 3–5 vegetation, 7 noise … | the source file, Terrain | **Class** |

Change the colour mode in the **Display** panel, or press <kbd>T</kbd> for tree ids. What the **Tools** panel edits follows the colour mode: its **Edit** switch — **Tree id**, **Semantic**, **Deadwood** — sets both at once, so what you edit is always what you see.

#### Tree ids

A tree id is a whole number. **0 means unassigned**: points no tree owns, drawn grey. In **Tree id** mode every tree gets a colour of its own, and the **active tree** — the id the tools give — is drawn in the highlight colour (magenta by default; change it with **highlight** under **Tools → Tree id**).

- Set the active id with the stepper under **Tools → Tree id**, or Shift + click a point of the tree.
- <kbd>N</kbd>, or **+ New**, makes the active id the next unused one, for a tree that has none yet.
- Select points and press <kbd>A</kbd> (**Assign**) to give them the active id, or <kbd>R</kbd> (**Reset**) to set them back to 0.
- **Reset every tree_id** clears the whole segmentation, after asking. It is written to disk at once and empties the undo history.

<kbd>H</kbd> hides the grey points and <kbd>I</kbd> shows the active tree alone.

#### Stem, branch and leaf

The semantic label tells wood from foliage: **1 stem, 2 branch, 4 leaf**. The codes mean the same everywhere — the forest pass and the **Leaf–wood** drawer in Auto-segment, the RANSAC stem fit in the Metrics tab, the keys, and the `semantic_class` column of an export. In **Semantic** mode stems are brown, branches tan and leaves green.

To label by hand, choose **Semantic** under **Tools → Edit**, select points and press **Stem**, **Branch** or **Leaf**, or **Unlabel** to remove the label. The keys <kbd>1</kbd>, <kbd>2</kbd>, <kbd>4</kbd> and <kbd>0</kbd> do the same in any colour mode; in **Semantic** mode <kbd>A</kbd> labels stem and <kbd>R</kbd> removes the label. Leaf labels matter later: the QSM fits stems and branches to the wood only. (Among your saved edits a removed label is stored as code 3, "cleared"; it is not a class, and an export writes such a point as unlabelled, 0.)

#### Deadwood

A dataset imported with **Create standing & laying deadwood columns**, or given them later in **Auto-segment**, carries two more ids: **standing** deadwood (snags and dead standing trees) and **laying** deadwood (fallen logs). Choose **Deadwood** under **Tools → Edit**, pick **Standing** or **Laying**, set the id (**+ New** gives the next unused one), select a trunk or a log and press **Assign**; **Clear** sets the selection back to none. Shift + click an existing one to make it active again. Laying deadwood can also be detected in **Auto-segment**. The two export as the `standing_deadwood` and `laying_deadwood` columns.

#### Classification

The ASPRS classification comes with the file: 2 ground, 3, 4 and 5 low, medium and high vegetation, 6 building, 7 noise, 9 water, 0 unassigned. **Terrain** writes class 2 when it classifies the ground, and everything that measures height above the ground needs it ([Terrain](#ground)). In **Class** mode and in the class chips of **Filters**, each class has its colour.

When a LAS file names its classes (in a Classification Lookup record), the names come along: the legend and the filter chips show them, a named code outside the ASPRS list gets a chip and a colour of its own, and an export writes the names back. The classification is a column of its own, separate from the semantic label, so stem, branch and leaf never overwrite your classes.

See also: [Selecting points](#selection) · [Auto-segment](#segment) · [Tree review](#review) · [Filters](#filters) · [Display](#display) · [Terrain](#ground)

<a id="saving"></a>

### Saving, undo and where edits live

*Edits are kept beside the dataset in patches.bin; how saving, autosave, undo, redo and the History panel work.*

Editing never changes your source file, and it does not rewrite the converted cloud either. Every edit you make by hand — a tree id, a stem / branch / leaf label, a deadwood id, a deleted point — is kept as a small overlay: in memory at first, on disk once you save.

#### Where edits live

| What | Where |
|---|---|
| Tree ids, labels and deletions made by hand | In memory until saved, then `patches.bin` in the dataset's folder under `octrees/` |
| Automatic runs (ground, segmentation, leaf–wood …) | Written into the dataset by the run itself, when it finishes |
| What panels produce (plot boundary, branches, stem fits, QSM, species, review marks, layers, survey) | Their own files beside the dataset, written as you work |
| Your source LAS, LAZ, E57 … | Never changed |

A **•** after the dataset's name in the top bar means there are unsaved edits.

#### Saving

Press <kbd>Ctrl+S</kbd>, choose **File → Save**, or press **Save edits** in the **History** panel. The button says what happened: *Saving…*, *Saved · 12 s ago*, or *Save failed* in red, with the reason — click it to try again. A save writes only when something changed.

**Save before you turn to another tab.** The **Metrics**, **Inventory** and **Figures** tabs, the reports and the exports read the dataset as it is on disk, so an edit not yet saved is not in their numbers. (**Export cloud** saves first by itself.)

Opening another dataset, closing this one, or closing the window with unsaved edits asks first; say no, save, and go on.

#### Autosave

**Autosave edits (2 min)** in the **History** panel saves in the background once edits have sat unsaved for two minutes — protection against a crash or a power cut. It is **off** by default, because with it on, closing without saving no longer throws an exploratory session away. The choice is remembered.

#### Undo and redo

<kbd>Ctrl+Z</kbd> undoes the last edit and <kbd>Ctrl+Shift+Z</kbd> does it again; they are also **Undo** and **Redo** in the **History** panel and the **Edit** menu. One assign, one label or one delete is one step, however many points it touched. Undoing an assign also brings the selection back, so a wrong button is quickly put right.

- The history keeps the last 100 steps (fewer when they are huge: up to 50 million points in all).
- Saving does **not** clear it: you can undo past a save, and save again.
- Closing or reloading the dataset clears it.
- A few actions are not on it: **Reset every tree_id** and the other whole-cloud resets, automatic runs that rewrite the dataset (ground classification, segmentation), and **Bake edits to disk**. The resets and the bake ask before they run.

#### The History panel

The **History** panel holds **Undo**, **Redo**, **Save edits**, the autosave switch, **Bake edits to disk** and **Export cloud**. After a long correction session, **Bake edits to disk** folds the saved tree id and semantic corrections into the converted cloud and shrinks `patches.bin`; deletions stay in the overlay. It saves first, cannot be undone, and resets the undo history. See [History](#history).

#### While a run rewrites the dataset

During a run that changes the dataset itself — classifying the ground, segmenting, baking — editing is paused and the status bar says *rewriting dataset — editing paused*. An edit made then would be lost when the dataset reloads, so the tools wait until the run is done.

#### One dataset in two windows

A dataset open in both the editor and the [second window](#second-window) can be changed only in the window that opened it first. In the other it is **read-only**: a note at the top says so, Edit mode stays off, and nothing is saved there — no edits, measurements or panel results. Make the change in the first window.

See also: [History](#history) · [Selecting points](#selection) · [Tree ids and labels](#labels) · [The second window](#second-window) · [Exporting everything](#workflow-export) · [Projects](#projects)

<a id="command-palette"></a>

### The command palette

*Find and run any command, panel, colour mode, look, survey tool or help page by typing a few letters of its name.*

The command palette runs anything in the editor by its name, without hunting through menus and panels. Press <kbd>Ctrl+K</kbd> or click **Search…** in the top bar; **View → Command Palette…** opens it too.

#### Using it

1. Type a few letters of what you want — *dbh*, *slab*, *top view*, *save*. The letters only need to appear in that order, so *trv* finds *Toggle Tree review panel*.
2. Move through the list with the arrow keys or the mouse; the first match is highlighted.
3. Press Enter or click to run the command. Escape, or a click outside the palette, closes it.

A command's keyboard shortcut is shown at its right, as you have it set in [Keyboard shortcuts](#keys). Commands that cannot run right now — most of them before a dataset is open — are left out of the list.

#### What it lists

| Group | Commands |
|---|---|
| **File** | Open data; Export cloud (LAS / LAZ / TXT / PLY / E57); Save edits |
| **Edit** | Undo, Redo; Assign active id to selection; Reset selection to 0; Switch to edit / camera mode; Measure distance; Clear selection; New tree id |
| **Panels** | *Toggle … panel* for every panel, and *Keyboard shortcuts…* |
| **Colour** | *Colour by* height, intensity, classification, tree id, semantic or flat; *Colour trees by* Height, DBH, Crown, Lean, QC flag, Δ DBH or Δ height |
| **Looks** | *Look: …* for every built-in look and every look you saved |
| **View** | Top, Front and Side view; Eye-Dome lighting on or off; Perspective or Parallel projection; X-ray view on / off; Views & video |
| **Survey** | *Survey:* measure a polyline or an area, contour lines, volume, voxel change, ortho image, section profile, triangle mesh, export points as DXF |
| **Filters** | Clear all filters (saying how many are on); Hide or Show unassigned points; Isolate tree *n* or Show all trees |
| **Help** | User guide; Take the editor tour; Welcome tour; *Help: …* for every page of this guide |
| **Settings** | Reset panel layout; Reset all preferences… (see [Resetting settings, layout and tours](#trouble-reset)) |

The **Help** entries make the palette a quick way into this guide: type *help sel* and press Enter to read about selecting points. Each page is found by the words of its title, its summary and its keywords.

#### Good to know

- A command whose words change with the state says what it will do now: *Switch to edit mode* or *Switch to camera mode*, *Isolate tree 12* or *Show all trees*.
- Colours, looks and panels are only a few letters away: *int* for intensity, *canopy* for the *Canopy height* look, *slab* for the cross-section slab.
- The palette belongs to the editor. The other tabs have their own buttons.

> The palette knows commands, not data. To go to a tree by its id, use **Tree review** or the stepper under **Tools → Tree id**.

See also: [Keyboard shortcuts](#keys) · [The editor window](#editor-layout) · [Display](#display) · [Survey](#survey) · [Filters](#filters)

<a id="second-window"></a>

### The second window

*Open another dataset in a window beside the editor, with the cameras and colour modes linked, to compare trees, epochs or processings.*

The second window is a full copy of the editor beside the first, with a dataset of its own: another year of the plot, another sensor, another processing — or another tree of the same cloud. Every panel, colour mode and measuring tool works in it, and it can go on a second screen.

#### Opening it

- Click **⧉ Second window** at the right of the tab bar, or choose **View → Second Window…**. The window opens beside the editor on its start view, with the project's recent datasets and **Open data…**; open a dataset there.
- Or click **▾** beside the button and pick a dataset under **Open in the second window** to open it there directly.

A project must be open. The editor takes the left half of the screen and the second window the right; **⇆ side by side** puts them back like that after you have moved them. Once the window is open, the button shows how the two are linked (for example *⧉ orbit · colours*), and a click brings the window forward.

#### Linking the two

The strip along the top of the second window, and the **▾** menu in the editor, hold the link:

| Control | What it does | Default |
|---|---|---|
| **camera off** | Each window has its own camera. | |
| **camera orbit** | Turning and zooming one window turns and zooms the other the same way, each about its own centre: two trees side by side, seen from the same direction and distance. | on |
| **camera world** | Both windows use the same camera in map coordinates: two epochs or two processings of the same place, seen from exactly the same spot. | |
| **colours** | A colour mode chosen in one window is chosen in the other. | on |
| **⇆ side by side** | Puts the editor on the left half of its screen and the second window on the right. | |
| **✕ close** | Closes the second window. | |

Whichever window you move leads, and the other follows. The link is remembered. Closing the editor closes the second window too.

> **world** lines up only clouds that are in the same coordinates. Register them first if they are not: see [Cloud registration](#register) and [Fine registration](#finereg).

#### One dataset in both windows

A dataset can be open in both windows, but only the window that opened it first may change it. In the other a note at the top says *Read-only here: this dataset is open in the … window too*. Edit mode stays off there, and edits, measurements and panel results are not saved — two windows writing the same files would overwrite each other's work. Make changes in the window that opened the dataset first.

#### Good uses

- Two years of a plot with **camera world** and the same colour mode: see what grew, fell or was cut. See also [Tree growth](#growth) and [Two epochs](#workflow-two-epochs).
- A terrestrial and an airborne cloud of the same plot, after registration.
- Two trees of one plot side by side with **camera orbit**, to compare them by eye.

To show a second cloud in the *same* view instead, add it as an overlay with **+ scene** in the [Layers](#layers) panel. Read this guide in the editor window: the second window does not show it.

See also: [Cloud registration](#register) · [Fine registration](#finereg) · [Tree growth](#growth) · [Layers](#layers) · [Saving, undo and where edits live](#saving) · [Two scans of one plot](#workflow-two-epochs)

## Seeing the cloud

<a id="display"></a>

### Display

*How the points are drawn: looks, colour modes and ramps, the colour range, legend, lighting and shading, point size, heights, point budget and appearance.*

The **Display** panel decides how the open cloud is drawn. Nothing in it changes your data: colours, shading and heights are a way of looking, and every edit, measurement and export uses the points as stored. It is the first panel of the **VIEW** group in the activity bar.

The panel folds into sections: **Looks**, **Colour**, **Lighting & shading**, **Points**, **Heights**, **Performance** and **Appearance**. Click a section's header to fold or unfold it. A folded header still says what the section is set to (for example *Height · Forest* or *no EDL*), and the panel remembers which sections you keep open.

#### When to use it

- To see the plot as canopy heights, by intensity, tree by tree, by class, or by stem, branch and leaf label.
- Before editing: colour by **Tree id** to edit tree ids, by **Semantic** to edit stem/branch/leaf labels. The [Tools](#tools) panel edits what the colour mode shows.
- When the view is slow, or too sparse: the point budget and the point size.

#### Looks: a whole display in one click

A look sets the colour mode, the ramp and its range, the shading, the lighting, the point size, the heights and the projection together. It never changes the filters or the point budget.

| Look | What it shows |
|---|---|
| **Canopy height** | Height above the ground in Viridis, eye-dome lighting, lightly shaded by intensity |
| **Intensity** | The return strength in grey, stretched over its 2–98 % |
| **Tree review** | A colour per tree, unlabelled points grey, shaded so stems and branches read |
| **Stand map (DBH)** | Every tree in one colour by its DBH (measure the trees once, see *Tree metrics* below) |
| **Stems & wood** | Stem, branch and leaf labels, shaded |
| **Terrain & classes** | Classes (ground, vegetation, noise …) with strong eye-dome lighting |
| **Deadwood** | Standing deadwood over the grey cloud; only when the dataset has deadwood columns |
| **Measuring (parallel)** | A parallel projection at true scale, heights above ground in Turbo |

**+ Save the display as a look…** keeps the display as it is now under a name of your own, on this computer; × beside one of your looks forgets it. The [command palette](#command-palette) lists every look as *Look: …*.

#### Colour

**Colour by** picks what the colours mean:

| Mode | Colours by |
|---|---|
| **Height** | Z, or height above the ground (see *Heights* below) |
| **X (east)**, **Y (north)** | Easting, northing |
| **Intensity** | The return strength |
| **Class** | The classification code: ground, vegetation, noise … |
| **Tree id** | One colour per tree; the active tree highlighted |
| **Tree metrics** | One colour per tree, by a measurement of it |
| **Semantic** | Stem, branch and leaf labels |
| **Return number**, **Returns per pulse** | The return of each point and how many returns its pulse had |
| **Standing dead**, **Laying dead** | Deadwood labels; only with deadwood columns |
| **Flat** | One grey |

Any other numeric columns your file carried — reflectance, deviation, height above ground and so on — are listed under **Extras** with their range; click one to colour by it. <kbd>T</kbd> switches to **Tree id** at once; the other modes are in the command palette, and you can give each a key of its own in [Keyboard shortcuts](#keys).

**Tree metrics** adds a **Trees by** choice: **Height**, **DBH**, **Crown**, **Lean**, **QC flag** (critical, warning, info or no flag) and, once two epochs are paired in [Tree growth](#growth), **Δ DBH** and **Δ height**. The trees must be measured once: press **Measure the trees** (a pass over the whole cloud; the other panels then have the numbers too), **Measure again** after the segmentation changes, or ↻ to pick up measurements another panel has made. A tree without a measurement is drawn grey.

##### Ramp and range

For the continuous modes the panel offers a **Ramp** — Forest (the default), Viridis, Plasma, Magma, Inferno, Cividis, Turbo, Ocean, Spectral, RdYlGn, Grayscale, or **Custom** with two colours you pick. For heights, coordinates, intensity, extra columns and tree measurements it also shows the **Range**: a histogram of the loaded points with the part the ramp spans.

- Drag either end on the histogram, or type the two values (metres for heights and coordinates).
- **Auto 2–98 %** cuts the weakest and strongest 2 % of the values, so a few very strong returns no longer take the whole ramp. Use it on intensity and reflectance.
- **Full** spans every loaded value, **Reset** gives back the cloud's own range, ↻ reads the histogram again once more of the cloud has loaded.

The range is kept for each colour mode separately. If **Intensity** shows a note that no cloud-wide intensity range is recorded (older imports), press **Compute intensity range** once; otherwise each tile is scaled on its own and the colours can band at tile edges.

**Unlabelled colour** (in the Tree id, Tree metrics, Semantic and deadwood modes) is the colour of points without a label; **reset** gives back the default grey. **Colour legend** (on by default) shows the scale in the lower-left corner of the view. The legend is also a control: click a class or semantic swatch to hide those points (Alt-click shows only them), type the ramp's ends, or press **Auto** or **Reset**.

#### Lighting & shading

- **Eye-Dome lighting** (off by default) darkens edges by depth so shapes read in 3D; **strength** runs 0.1–3 (default 1.5). The command palette has *Enable Eye-Dome lighting* too.
- **Shade by intensity** lays the return strength over any colour mode: weak returns darker, strong ones brighter, so stems and branches read inside tree and class colours. Switched on, its **strength** starts at 0.6 (0.1–1). It uses the intensity range, so if the shading looks flat, stretch the range under **Colour by → Intensity** first.

#### Points, heights, performance and appearance

| Setting | What it does | Default |
|---|---|---|
| **Point size** | The size of every point on screen, 1–8 px | 1 px |
| **Heights** | **As stored**, or **Above ground**: every view draws each point at its height over the classified ground under it, so a plot on a slope stands on a flat floor | As stored |
| **height colour runs over** | With colour by Height: **Stored z** (the terrain shows in the colours) or **Above ground** (each tree coloured by its own height) | Stored z |
| **Point budget** | The most points drawn at once, 1–100 M | 4 M |
| **Appearance** | **Dark** or **White**, for the whole application; white is the background the Figures module renders on. **Reset** puts the **Panel layout** back, or **All preferences…** ([Resetting settings, layout and tours](#trouble-reset)) | Dark |

**Above ground** needs a ground classification ([Terrain](#ground)); without one the cloud is drawn as stored and the view says so. It changes only the picture: coordinates, edits and exports stay as stored.

#### Tips and pitfalls

- The colour mode also decides what the editing keys write: <kbd>A</kbd> gives a tree id in **Tree id** colours, a deadwood id in a deadwood mode and the stem label in **Semantic**; in Height or Class colours it does nothing. See [Tools](#tools).
- A slow view: lower the **Point budget**. A sparse view: raise the **Point size**. See [The view is slow](#trouble-slow-view).
- Raising the budget helps only as far as your graphics card has memory; the panel does not stop you going past it.
- On a slope, colour by an extra column such as `height_above_ground` (made in [Terrain](#ground)) or switch **Heights** to **Above ground** to read the understorey.

> A look is quicker than setting five sections by hand: start from **Tree review** or **Canopy height** and adjust from there.

See also: [Filters](#filters) · [Layers](#layers) · [Views & video](#viewtools) · [Tools](#tools) · [Terrain](#ground) · [The view is slow or choppy](#trouble-slow-view)

<a id="filters"></a>

### Filters

*Hiding points without deleting them: by tree id, class, semantic label, deadwood, intensity, return, extra column or an X/Y/Z extent — and how scene clouds follow.*

The **Filters** panel hides points from view without touching them. A point is drawn only when it passes every active filter. Hidden points are not deleted, not changed and not written anywhere: switch a filter off, or press **Clear**, and they are back at once. Hidden points also cannot be selected, so filters are the way to edit one part of a dense cloud without catching the rest.

The header says how many filters are on (*3 active*) and **Clear** switches them all off. While filters are on, a line counts the points shown, for example *812,400 / 2,904,113 loaded pts shown (28.0 %)*. It counts what is loaded now, not the whole file.

#### When to use it

- Hide the ground, noise or low vegetation; show only labelled wood.
- Show one tree, or a range of tree ids, to check or edit it.
- Clip the cloud to a box or a height range to see under the canopy.
- Keep only the points with a strong return, or with a given value in an extra column.

#### The filters

| Section | What it hides | Notes |
|---|---|---|
| **Tree id** | **Hide unassigned (id ≤ 0)**: points no tree owns. **Isolate one tree**: type an id, or **← active** for the active tree; **off** ends it. **Id range**: keep ids from min to max; leave max empty for "and up" | <kbd>H</kbd> and <kbd>I</kbd> switch the first two |
| **Classification** | Click a class to hide it, click again to show it: Ground, Low veg, Med veg, High veg, Building, Noise, Water, Unassigned | Class names the file carried are used, and extra named classes get a chip of their own |
| **Semantic** | Unlabelled, Stem, Branch, Leaf | Hide Unlabelled to see only labelled wood |
| **Deadwood** | **Hide standing dead**, **Hide laying dead**, **Only deadwood** | Only deadwood does nothing on a dataset without deadwood columns |
| **Intensity** | Keeps a range of raw intensity values | Raw stored 16-bit values; the useful range depends on the scanner |
| **Returns** | Return numbers unset and 1–7 | Hide 2–7 to keep first returns (the canopy top), hide 1 to see under it; many terrestrial scans write 0 (unset) everywhere |
| **Extra column** | Keeps a range of one numeric extra column, with a slider | Shown only when the dataset has extra columns |
| **Extent** | **X (east)**, **Y (north)**, **Z (elev)**: a box in the dataset's coordinates, each axis with a slider | An empty field is open on that side |

On the class, semantic and return chips, Alt-click (⌥-click on a Mac) shows only that one — every other code is hidden, including codes without a chip — and Alt-clicking it again shows everything. **invert** swaps hidden and shown.

#### Extent and height

The **Z (elev)** range is absolute elevation. On flat ground that is fine; on a slope a Z range cuts the plot at a slant. To keep, say, only the 0–2 m understorey on a slope, add a height-above-ground column in [Terrain](#ground) (**Add height-above-ground column**) and set its range under **Extra column**.

Each slider shows the dataset's own bounds. Dragging an end to the edge leaves that side open; drag both ends to the edges, clear both fields or press **off** to switch the axis off.

#### Isolating a tree

**Isolate one tree** here, or <kbd>I</kbd> (which isolates the active tree, and shows everything again when pressed a second time), simply shows that id alone. [Tree review](#review) isolates more thoroughly: it also loads every point of the tree in full detail at any zoom, keeps a *margin* round it — 2 m in every direction by default — inside which nearby unassigned points and other trees can be shown, and adds a height band. Typing an id here drops that neighbourhood, so use Tree review when you want to work on a tree's surroundings.

#### Filters other panels set

Some tools filter the view the same way while they are open, and give back what was there when they close: the plane slab of the [Cross-section slab](#slab) panel and of **Slice through** in [Views & video](#viewtools), the stem review of the forest pass, and the hidden point removal of [Scan inspection](#scaninspect). They are not counted in the header, and **Clear** does not switch them off — close their panel instead.

#### Clouds in the scene follow

A dataset added to the scene from [Layers](#layers) (**+ scene**) has two switches on its row there:

- **sync extent** (on by default) clips it with this panel's **Extent** too, so a height or box filter cuts both clouds at the same place.
- **sync filters** mirrors every filter of this panel onto it: hide unassigned, the isolated tree, the id range, the hidden classes and the extent. Tree ids and classes of another cloud seldom mean the same, so it is off by default.

With both off, the scene cloud shows whole.

#### Presets

Under **Presets**, **save** stores the current filters under a name, the list puts a preset back, and **delete** removes the selected one. A preset keeps the general filters — hidden classes, semantic labels and returns, deadwood, the id, intensity, extra-column and X/Y/Z ranges — but not the isolated tree, the slab or the viewpoint tools, which belong to one dataset and session.

#### Tips and pitfalls

- Filters never delete. To leave points out of every export, select them and press **Delete** in [Tools](#tools); to make a smaller dataset, use [Subset / extract](#subset).
- Drew round points but nothing was selected? Hidden points cannot be selected — check the header for active filters.
- <kbd>H</kbd> is the quickest way to see what the segmentation has not covered: switch it on and off.
- Ranges are in the active dataset's coordinates, so a preset with an X/Y/Z box saved on one plot may hide everything on another.

> A filter left on is the most common reason for "points missing". The activity bar and the status bar show a mark while any filter is active.

See also: [Display](#display) · [Tree review](#review) · [Cross-section slab](#slab) · [Layers](#layers) · [Subset / extract](#subset) · [Tools](#tools)

<a id="layers"></a>

### Layers

*The scene and the datasets: rasters, analysis layers, other clouds, meshes, trajectories and feature files over the cloud, the coordinate system, and the project files.*

The **Layers** panel lists everything drawn in the view and every dataset of the project. The upper part, **Scene**, is what is on screen now; the lower part, **Datasets**, is every cloud the project holds. Each row of the scene has an eye to show or hide it and ✕ to take it off the view.

#### When to use it

- Show the DTM, the CHM or another raster from [Terrain](#ground), or a layer an analysis drew.
- Put a second dataset of the same plot into the view, or switch the dataset you edit.
- Open a trajectory, scan positions, a stem map, a region outline or a mesh over the cloud.
- Record the coordinate system and the height datum of the data.
- Make a cleaned or thinned copy of the cloud, or merge two clouds into one.

#### Scene

| Row | What it is | Controls |
|---|---|---|
| The active cloud | The dataset you edit (*active · editable*) | eye |
| **Coordinate system** | The recorded coordinate system; when the dataset records none, the project's (*· project's*), or *not set* | pick one from the list, or **Other (proj4 string)…**; **Apply** |
| **Height** | The vertical datum: **Ellipsoidal (GNSS)** or **Orthometric (national height system)**, with a label, a geoid model and a vertical EPSG code | **Apply**; ✕ clears |
| **Geodetic data** | A folder of datum-shift (`.gsb`) and geoid (`.gtx`) grid files | **Browse…**; ✕ |
| Scene clouds | Other datasets added with **+ scene**; read-only | eye, tint, colour mode, **sync filters**, **sync extent**, **→ active**, ✕ |
| Rasters | DTM, DSM, CHM and the terrain derivatives | eye, opacity, **wire**, **save**, ✕ |
| Analysis layers | What tools drew: M3C2 change maps, stem centrelines, taper profiles, skeletons and so on | eye, **save**, ✕ |
| Trajectories, meshes, feature files | Layers opened from files | eye, ✕ |
| Source tiles (N) | The tile map of a dataset imported from tiles: each file's extent with its number and name; **tile names on the map** hides the names ([Tiled data](#workflow-tiles)) | eye |

**Coordinate system** and **Height** only *record* what the data already is. They never move a point or change a Z value — and a wrong record makes every later conversion wrong. A dataset that records no coordinate system is taken to be in the project's ([Projects](#projects)): the row shows it, the picker starts on it, and exports, GeoTIFFs and survey files state it; **Apply** records it on the dataset. Datum-shift and geoid grids are national data products you download yourself; point **Geodetic data** at their folder and the row lists what it found.

A raster's or analysis layer's **save** keeps it with the dataset, in its `layers/` folder; it comes back, hidden, the next time the dataset is opened. ✕ on a saved layer asks before it deletes the saved file. After [Terrain](#ground) computes the rasters, the CHM is shown and the others are listed hidden.

#### Other clouds in the scene

Under **Datasets**, **+ scene** adds a dataset to the view as a read-only overlay (**✓ in scene** takes it away again). Its row colours it **flat** in a tint you pick, or by **height**, **intensity**, **class**, **tree_id** or one of its extra columns. **sync extent** (on) clips it with the [Filters](#filters) panel's X/Y/Z extent; **sync filters** mirrors every filter onto it. **→ active** makes it the cloud you edit (you are asked about unsaved edits first). The clouds must share the coordinate system; [register](#register) them first if they do not.

#### Layers from files

**+ File…** opens a file as a layer over the cloud — or drop the file on the window. A point cloud (LAS, LAZ, E57) goes to the import instead. What a file is follows from its name:

| File | Drawn as |
|---|---|
| `_traj.txt`, `_traj_map.txt`, `_frames.txt`, `_odometry.txt`, `traj.txt`, `trajectory.txt` | a trajectory line, start and end marked |
| `_scan_positions.csv` | scan positions, with their names |
| `_targets.csv`, `_stops.csv` | targets; a `diameter` column as a circle |
| `_stems.csv`, `_trees.csv` | stem circles at breast height |
| `.geojson`, `.shp` | a region outline |
| `.asc` (ESRI ASCII grid) | a raster surface |
| `.obj`, `.stl`, `_tubes.ply`, `trees.ply` | a mesh |
| `_pad.ply` | voxel centres |
| `.qsm`, `.qsf` | a QSM, as tubes |

A CSV needs `x` and `y` (or `easting` and `northing`) columns; a point with no height is drawn as a pin through the cloud. The project remembers which of its files were shown and shows them again when you reopen it. See [File formats](#file-formats).

**Project files** (with a project open) lists the files in the project's `imports/` folder, folder by folder. ● and ○ show or hide a layer file; a point cloud has **Import** (convert it into a dataset) or **Open** (when that is done); a QSM has **Show**. **all files** lists every other file too, ↻ lists again.

#### Clean / downsample → new dataset

Makes a cleaned or thinned copy of the active cloud. The original is kept and the copy appears under **Datasets**.

| Method | What it does | Settings (default) |
|---|---|---|
| **SOR** | Removes points whose mean distance to their *k* nearest neighbours is above the cloud's mean plus a multiple of its standard deviation | **k** 8 (4–32), **σ × mult** 1.0 (0.5–3.0) |
| **Radius** | Removes points with fewer than **min N** neighbours within **radius** | radius 0.05 m, min N 3 |
| **Voxel** | Keeps one point per voxel, the one nearest the voxel's centre of mass | voxel 0.05 m |

Type a name (the default adds `_sor`, `_radius` or `_voxel` and the size to the cloud's name) and press **Clean → new dataset** or **Downsample → new dataset**. The result line says how many points were kept.

#### Merge primary + overlay → new dataset

With a cloud in the scene, **Merge into new dataset** writes the active cloud and the overlay (pick which, if there are several) into one new dataset. Both must share the coordinate system. A new `source` column says where each point came from (0 the active cloud, 1 the overlay), so you can colour by it; other extra columns are dropped, while tree id, intensity, class, return and semantic labels come along.

#### Datasets

**Open data…** imports a new cloud (see [Opening data](#opening-data)); a file whose name a dataset already has asks whether to keep both or replace it. Click a dataset to open it as the active cloud; its row shows its points, scanner type and tiles. The bin deletes the dataset's folder from the project, after asking.

#### Tips and pitfalls

- The eye hides a layer and keeps it; ✕ takes it off the list; ✕ on a saved layer also deletes its file.
- A scene cloud is read-only: every tool acts on the active cloud. Use **→ active** to edit the other.
- The skeletons of [Tree Skeleton Transfer](#tst) are only taken off the view by ✕; that panel deletes their file.
- The **+ File…** picker offers what can be shown: the layer files above, ESRI ASCII grids (`.asc`) among them, and point clouds. A `.json` is a report, not a layer, and is not offered.

See also: [Terrain](#ground) · [Opening data](#opening-data) · [File formats](#file-formats) · [Cloud registration](#register) · [Filters](#filters) · [Subset / extract](#subset) · [Projects](#projects)

<a id="viewtools"></a>

### Views & video

*Saved camera views, the X-ray view, and animations — fly-through, slice through and time lapse — recorded as a video if you like.*

**Views & video** keeps camera positions and makes animations of the open dataset: a fly-through along views you set, a slab moved through the cloud, or several datasets of the same place one after another. Any animation can be recorded as a video file. Open a dataset first; the panel is in the **VIEW** group.

#### X-ray

**X-ray view** draws the cloud without depth: every point adds a little light, so dense structure — stems, walls, the edge of the ground — shows through the canopy. **strength** (0.01–0.5, default 0.12) sets how much one point adds. Eye-dome lighting is switched off while X-ray is on. A dark background and fewer, larger points ([Display](#display) → **Point size**) read like a radiograph. The command palette has *X-ray view on / off*.

#### Saved views

Type a name, or leave the suggested *View 1*, and press **Save view**: the camera and its projection (◇ perspective, ▭ parallel) are kept for this dataset on this computer. Click a saved view to go back to it, double-click it to rename it, **update** to replace it with the current camera, ✕ to delete it.

#### Fly-through

1. Move the view to where the film should start and press **Add view**.
2. Move again and **Add view**, as many times as you like. The numbered buttons go back to each view; **Remove last** and **Clear** edit the list.
3. Set **seconds** (default 12) and press **Play**: the camera flies through the views in order along a smooth curve.

**Loop** repeats until you press **Stop**. A fly-through needs at least two views; the views belong to the open dataset and are forgotten when you open another.

#### Slice through

A slab moved across the whole cloud. **Direction**: upward (horizontal slices), eastward, northward or toward a bearing (then give **bearing (°)**); **thickness (m)** (0.5) and **seconds** (15). **Play** runs it. It uses the plane slab of the [Filters](#filters) and puts back whatever was there when it ends.

#### Time lapse

Tick two or more datasets of the project and press **Play**: they are shown one after another, in the order you ticked them, **seconds each** (3) apiece. They must share the coordinate system — [register](#register) them first if needed. Datasets not already in the scene are added for the animation and taken away after.

#### Recording a video

1. Tick **Record a video of the next animation**.
2. Play a fly-through, a slice or a time lapse. The progress line shows *● rec*; **stop** ends it early.
3. When it ends, choose where to save the video: MP4 where the system can encode it, otherwise WebM.

**Loop** does not repeat while recording. Keep the window on screen while the animation plays. Saving a video needs the desktop application.

#### Settings

| Setting | What it does | Default |
|---|---|---|
| X-ray **strength** | How much light one point adds | 0.12 |
| Fly-through **seconds** | Length of the whole flight | 12 |
| Slice **thickness (m)** | Thickness of the moving slab | 0.5 m |
| Slice **seconds** | Length of the slice | 15 |
| Time lapse **seconds each** | Time each dataset is shown | 3 |

#### Tips and pitfalls

- Switch to a parallel projection with <kbd>5</kbd> before saving a view for a figure: the saved view keeps the projection.
- For one cross-section rather than a film, use the [Cross-section slab](#slab).
- Saved views live on this computer; they do not travel with the dataset.

See also: [Cross-section slab](#slab) · [Display](#display) · [Moving around the cloud](#navigation) · [The Figures tab](#figures-module) · [Cloud registration](#register)

<a id="slab"></a>

### Cross-section slab

*A thin slab through the cloud at any height or orientation — breast-height bands, stand profiles, stem sections — with a true-scale section view stepped through the plot.*

The **Cross-section slab** shows only the points within a thin slab: horizontal for a breast-height band or a canopy layer, vertical for a profile across the stand, or at any bearing and tilt. Everything outside the slab is hidden, not deleted, and the slab works together with the other filters — an isolated tree, hide unassigned, the extent.

#### When to use it

- Look at the stems at breast height: diameters, missed stems, two stems under one id.
- Draw a vertical profile across the plot to see the canopy layers.
- Cut a section across a leaning stem, or along a slope.

#### Step by step

1. Press **Show cross-section slab**; it reads **Slab on — cross-section live** while it is active. ↗ frames the slab in the view.
2. Choose the **Orientation**: **Horizontal**, **N–S vertical**, **E–W vertical** or **Custom** (a **Bearing** from north and a **Tilt** from horizontal give the direction the slab faces).
3. Drag the position slider to move the slab, and **Half-height** to set its thickness. The slab is twice the half-height thick.
4. Press **Section view**: the camera looks straight along the slab in a parallel projection, so the cross-section is at true scale.
5. Step the slab through the plot by its own thickness with ◀ and ▶ — or <kbd>[</kbd> and <kbd>]</kbd> while the slab is on (change them in [Keyboard shortcuts](#keys)).

#### Settings

| Setting | What it does | Default |
|---|---|---|
| **Orientation** | Which way the slab lies | Horizontal |
| **Anchor mode** (horizontal only) | **Absolute Z** reads the position as elevation; **Above ground** as height above the ground model under one spot (see below) | Absolute Z |
| Position slider | Z, height above ground, X, Y or distance, by orientation | the middle of the cloud |
| **Half-height** | Half the slab's thickness, 1–200 cm | 5 cm |
| **Bearing**, **Tilt** | Custom only: the compass bearing (0 = north) and the tilt above horizontal of the slab's facing | 0°, 0° |

**Presets** set everything in one click: **DBH band (1.30 m ± 5 cm)**, **Stump (0 m ± 30 cm)**, **Mid-canopy (10 m ± 20 cm)**, **N–S vertical (mid-plot)** and **E–W vertical (mid-plot)** (both ± 15 cm). The first three are above ground.

#### Heights above ground

**Above ground** counts from the ground model — the classified ground (class 2) from [Terrain](#ground) — under one spot: the centre of the view when you choose the mode or a preset. The panel says where the spot is and the ground's elevation there. A horizontal slab is level, so on a slope it is at its height only near that spot; uphill it runs lower on the stems, downhill higher. Put the spot by the trees you are looking at:

- **Ground at view centre** reads the ground again under the centre of the view.
- **Pick a spot**, then click in the view — a stem cut by the slab, say: the ground is read under the click, not at its height.

Where the ground model has no ground under the spot, the panel counts from the model's median ground level and says so. A dataset without a ground classification has no ground model: the panel says so in yellow and counts from the dataset's lowest point, which on a slope puts the 1.30 m band off breast height. Classify the ground in [Terrain](#ground), then press **Ground at view centre** to read the new model.

#### Tips and pitfalls

- On a slope a level slab cuts the trees at different heights above their own ground. For a band that follows the ground everywhere, filter the `height_above_ground` column (made in [Terrain](#ground)) in [Filters](#filters); the panel points to it when the dataset has the column. For stem diameters at a height above the ground, use the [Stems](#stems) panel, which reads the ground under each stem.
- Closing the panel takes the slab away and puts back whatever slab was there before.
- The slab is not counted among the [Filters](#filters) panel's active filters, and its **Clear** leaves the slab on.
- **Slice through** in [Views & video](#viewtools) moves the same kind of slab across the cloud as an animation.

> For a breast-height check: **DBH band**, then **Section view**, then step with ◀ ▶. Colour by **Tree id** to see which stem went to which tree.

See also: [Views & video](#viewtools) · [Filters](#filters) · [Stems](#stems) · [Virtual caliper](#caliper) · [Tree review](#review) · [Moving around the cloud](#navigation)

<a id="scaninspect"></a>

### Scan inspection

*A spherical panorama of the cloud from any viewpoint, and hidden point removal: the view reduced to what that viewpoint can see.*

**Scan inspection** answers "what can be seen from here?". Pick a viewpoint — usually where a scanner stood — and the panel renders a spherical panorama of the cloud from it. **Hidden Point Removal** (HPR) then hides, in the 3D view, every point the viewpoint cannot see because something nearer is in the way. Use it to check what one scan position captured, or to get a flat reference picture of a 3D scene.

#### When to use it

- Scan QC: which stems and which side of them did a scan position actually reach?
- Planning a re-scan: where are the shadows behind stems and shrubs? See also the [Rescan advisor](#rescan).
- A panorama image of a plot for a report.

#### Step by step

1. Press **Pick viewpoint**, then click a point in the view (press the button again to cancel). The viewpoint's coordinates are shown.
2. The panorama is computed at once: sky at the top, the full 360° around. Choose the **Colour** — **Range** (distance from the viewpoint), **Intensity**, **Class**, **Tree id** or **Semantic** — and the **Res**, **1024 × 512** or **2048 × 1024**. It is computed again when you change either.
3. Read the line under the image: how many points contributed, the range of distances in metres, and the range of the colour values.
4. **Save PNG** saves the panorama exactly as shown, named like `panorama-range-1024x512.png`.
5. Press **Enable Hidden Point Removal**: the 3D view now shows only the points visible from the viewpoint. **Tolerance** keeps points at nearly the same distance visible together; tighten it for stricter hiding.

#### Settings

| Setting | What it does | Default |
|---|---|---|
| **Colour** | What the panorama is coloured by | Range |
| **Res** | Panorama size in pixels | 1024 × 512 |
| **Tolerance** | How far behind the nearest point in a direction a point may lie and still show, 1–50 cm | 5 cm |

#### What you get

- The panorama in the panel, and a PNG file when you save it.
- While HPR is on, the view reduced to what the viewpoint sees. Nothing is deleted or changed.

#### Tips and pitfalls

- The viewpoint is a point you click on the cloud. To look from a scanner position, click the point nearest where the scanner stood; scan positions opened as a layer in [Layers](#layers) make it easy to find.
- HPR is a filter of its own: closing the panel switches it off and puts back what was there before. The [Filters](#filters) panel does not count it and its **Clear** does not end it.
- The panorama is computed from the dataset itself, so it does not depend on how much of the cloud the view has loaded.

See also: [Filters](#filters) · [Layers](#layers) · [Rescan advisor](#rescan) · [Point QC](#pointqc)

## Editing and segmenting

<a id="tools"></a>

### Tools

*The editing panel: camera or edit mode, measuring a distance, the selection tools, and giving the selection a tree id, a stem/branch/leaf label or a deadwood id — or deleting it.*

The **Tools** panel is where points are selected and labelled. What it edits follows the colour mode: in **Tree id** colours you give points a tree id, in **Semantic** colours a stem, branch or leaf label, in a deadwood colour mode a deadwood id. Every change is an edit you can undo with <kbd>Ctrl+Z</kbd>; save with <kbd>Ctrl+S</kbd> (see [History](#history)). For the ideas behind the labels, see [Labels](#labels).

#### Mode

- **Camera** / **Edit** decides what a left-drag does: in Camera it rotates the view, in Edit it draws a selection. <kbd>Space</kbd> switches between them. In Edit mode Shift+drag still rotates, and Shift+click picks the id of the point under the cursor as the active id.
- **Measure** (<kbd>M</kbd>) gives the 3D distance between two points you click. Dragging still rotates; Esc clears the measurement and leaves the selection alone; <kbd>M</kbd> again ends it. For lines, areas and heights see [Survey](#survey) and [Height](#height).

#### Selection

| Control | What it does |
|---|---|
| **Lasso** | Draw freely round the points |
| **Rect** | Drag a rectangle |
| **Poly** | Click the corners; double-click, or click the first corner again, to close |
| **Visible** | Select only the front surface you see |
| **Through** | Select every point under the shape through the whole depth, including points not loaded yet |

Each new shape adds to the selection; hold Alt while you draw to take points away. <kbd>Esc</kbd> or **Deselect** clears it. Hidden points (see [Filters](#filters)) are never selected, so isolate a tree first to edit only its points. Selection is off in Camera mode, and the panel says so. More in [Selecting points](#selection).

#### Edit

**Tree id**, **Semantic** and — when the dataset has deadwood columns — **Deadwood** switch the colour mode and the section shown below. In any other colour mode (height, intensity, class) the panel only says how to start.

##### Tree id

1. Set the active id with − and + or type it; **+ New** (<kbd>N</kbd>) takes the next unused id. Shift+click a tree in the view to make its id active.
2. Select the points.
3. **Assign** (<kbd>A</kbd>) gives them the active id; **Reset** (<kbd>R</kbd>) sets them back to 0, unassigned.

**highlight** sets the colour the active tree is drawn in (pink by default). **Reset every tree_id** sets every point of the cloud back to 0, after asking: it is saved at once and cannot be undone.

##### Semantic

Select points and press **Stem**, **Branch** or **Leaf** (<kbd>1</kbd>, <kbd>2</kbd>, <kbd>4</kbd>); **Unlabel** (<kbd>0</kbd>) removes the label. No active tree is needed, and it works on any visible tree. **Clear every semantic label** wipes the labels of the whole cloud, after asking; it is saved at once.

##### Deadwood

1. Pick **Standing** (dead standing trees) or **Laying** (fallen logs).
2. Set the active id; **+ New** takes the next free one in that channel. Shift+click an existing one to make it active and edit it again.
3. Select the dead tree or log and press **Assign**; **Clear** unlabels the selection.

The labels export as the `standing_deadwood` and `laying_deadwood` columns. **Reset every … deadwood id** wipes one channel of the whole cloud, after asking. To find fallen logs automatically, see [Auto-segment](#segment).

#### Points

**Delete** (<kbd>Del</kbd>) removes the selected points from the view and from every export, terrain model and analysis. **Restore** brings back deleted points inside the selection. Both are edits like any other: undoable, and never written into your original file.

#### Tips and pitfalls

- <kbd>A</kbd> follows the colour mode: a tree id in Tree id colours, a deadwood id in a deadwood mode, the stem label in Semantic. In Height or Class colours it does nothing.
- **Assign** overwrites earlier labels without asking; look at the colours first.
- The whole-cloud resets cannot be undone; **Assign**, **Reset** and **Delete** can.
- To fix one tree, start in [Tree review](#review): it isolates the tree with its surroundings and makes it the active id.

See also: [Selecting points](#selection) · [Tree ids and labels](#labels) · [History](#history) · [Display](#display) · [Filters](#filters) · [Tree review](#review) · [Auto-segment](#segment)

<a id="history"></a>

### History

*Undo and redo, saving your edits, autosave, baking edits into the dataset, and exporting the cloud with every edit applied.*

Edits in the editor — tree ids, stem/branch/leaf labels, deadwood ids, deleted points — are kept as a list of changes on top of the dataset. The **History** panel undoes and redoes them, saves them, and exports the cloud with them applied. Your original file is never changed.

#### The buttons

| Button | What it does |
|---|---|
| **Undo** / **Redo** | Step back or forward through the edits (<kbd>Ctrl+Z</kbd>, <kbd>Ctrl+Shift+Z</kbd>) |
| **Save edits** | Writes the edits to the dataset's edit file, `patches.bin` (<kbd>Ctrl+S</kbd>). It reads *Saving…*, *Saved · 12 s ago* or *Save failed*, and can always be pressed |
| **Autosave edits (2 min)** | When ticked, unsaved edits are saved by themselves once they have waited two minutes. Off by default |
| **Bake edits to disk** | Folds the tree-id and stem/branch/leaf corrections into the dataset itself and empties them from the edit file |
| **Export cloud** | Saves, then exports the cloud as LAS, LAZ, TXT, PLY or E57 with every edit and column |

#### Saving

Saving writes the edit file in the dataset folder, and the dataset opens with your edits the next time. If a save fails, the error is shown under the button; press it again to try again. With **Autosave** off only your own saves write anything, and closing without saving discards the session's edits — see [Saving your work](#saving).

#### Baking

A long correction session makes the edit file grow. **Bake edits to disk**, after asking:

1. saves the edits,
2. writes the tree-id and semantic corrections into the dataset,
3. clears them from the edit file.

Deleted points and deadwood labels stay in the edit file as they were. Baking clears the undo history and cannot be undone. The result line says how many corrections were baked and how many records are left in the edit file. If it reports edits that matched no point, nothing was dropped: the edit file was kept whole.

#### Exporting

**Export cloud** saves first and then asks for a file; every column the dataset carries, and every edit, goes along. Deleted points are left out. See [Exporting results](#workflow-export) and [File formats](#file-formats).

#### Tips and pitfalls

- The automatic runs — ground classification in [Terrain](#ground), the methods in [Auto-segment](#segment) — write straight into the dataset and are not on the undo list. The segmentation runs ask before they start.
- Merges made in [Tree review](#review) are listed in that panel, and undone there with ✕.
- Save before closing the application or switching datasets, or tick **Autosave**.

See also: [Saving, undo and where edits live](#saving) · [Tools](#tools) · [Exporting everything](#workflow-export) · [File formats](#file-formats) · [Keyboard shortcuts](#keys)

<a id="segment"></a>

### Auto-segment

*Finding the trees automatically — the forest pass from the stems, CHM watershed, tree isolation, Li 2012 — plus leaf–wood separation and fallen-log detection.*

**Auto-segment** finds the individual trees and gives every point of each tree its tree id. It also separates wood from leaves and finds fallen logs. Each method is a drawer in the panel: open one, check its settings, and run it.

Every method needs the **ground classified first**: run [Terrain](#ground) → **Classify ground** before anything here.

Every run replaces a whole column for the whole cloud — the tree ids, the stem/branch/leaf labels, or the laying-deadwood ids — and is saved into the dataset at once. It is not an edit: <kbd>Ctrl+Z</kbd> cannot take it back. The panel asks before it starts, and warns when the cloud already has tree ids. **Cancel** stops a run without changing anything, because the labels are written only at the end.

#### Which method?

| Method | Best for | Needs | Writes |
|---|---|---|---|
| **Forest — stems to trees** (recommended) | Terrestrial and mobile scans (TLS, MLS) that see the stems | Ground classified | Tree ids, and stem/branch/leaf |
| **Tree crowns** (CHM watershed) | Clouds seen from above (airborne), open stands | Ground classified | Tree ids |
| **Tree isolation** (cut-pursuit, TLS) | Dense TLS/MLS where crowns interlock | Ground classified, noise removed | Tree ids |
| **Li 2012** (top-down) | Point clouds where suppressed trees stand under dominant ones | Ground classified | Tree ids |
| **Leaf–wood** | A wood-only cloud for QSM and biomass | Ground classified | Stem/branch/leaf |
| **Laying deadwood** | Fallen logs | Ground classified, deadwood columns | Laying-deadwood ids |

After a tree segmentation, open [Tree review](#review) and press **Scan trees** to list and check the trees. The whole route is in [Segmenting a plot](#workflow-segment-plot).

#### The forest pass: stems to trees

The **Forest — stems to trees** drawer (open by default) finds the stems — circles in thin slices above the ground, and the flow of every branch down to them — then grows each tree from its stem over the wood; foliage goes with the branch it hangs from. Because it starts from the stems, interlocking crowns are cut where their wood meets, not where a canopy model happens to dip. Wood and leaf come from the local shape of the points, what each carries down to the ground and, when the cloud has a Reflectance column, the scanner's reflectance.

1. Classify the ground in [Terrain](#ground).
2. Open **Forest — stems to trees** and check the settings.
3. Press **Find stems and trees** and confirm.
4. Read the result: trees, stems fitted, stems found from the flow only, the wood share, merged stems, pairs to check, and the time. A second line counts the trees at the edge and in the understory.
5. Correct the stems (below) and press **Re-grow trees**.

| Setting | What it does | Default |
|---|---|---|
| **Voxel** | The working resolution, 0.02–0.2 m. 4 cm keeps thin branches; 5–6 cm is faster on large or sparse clouds | 0.04 m |
| **Ground cut** | Points lower than this above the ground stay out, so grass and litter do not join stems together; stem feet below it still get their tree | 0.25 m |
| **Edge buffer** | Trees this close to the edge of the data are flagged *edge* (seen from one side) — flagged, not removed | 2 m |
| **Understory below** | Trees lower than this are flagged *understory* | 2 m |
| **Use reflectance** | Blends the Reflectance column into the wood call; greyed out when there is none | on |
| **Write stem / branch / leaf** | Also writes the semantic labels, so a QSM models the wood only | on |
| **Block size** | Splits a large area into blocks of this side, each run with **Block margin** around it; a tree belongs to the block its stem stands in, so it keeps one id across the borders. 0: one run, or blocks of a size the data allow when one run would not fit | 0 |
| **Block margin** | The points around a block (or the chosen tiles) the run sees: at least the widest crown | 10 m |

On a dataset imported from tiles, chips under the block settings name the tiles: tick some and the button becomes **Find stems and trees in N tiles**, which grows only their trees again with the points around them as margin — a tree found where it was keeps its id, and the rest of the cloud is not touched. See [Tiled data](#workflow-tiles).

The stems, the trees and the run's report are kept in the dataset's `forest/` folder. [Tree review](#review) shows what the forest pass says about the selected tree: at the edge, understory, no stem circle, may be one tree with another.

##### Correcting the stems

After a run the drawer's **Stems** box counts the stems: green fitted with a circle, amber found from the flow only, blue added by you. While the panel is open, **show** draws each in the view as a short pin from the ground to breast height with the stem's circle there — the ring's size is its diameter; the picked tree's stems run up to the top of what each claims. Closing the panel takes the markers off the view. Choose a click mode and click in the view; click the mode's button again to move the view.

- **Pick** shows a stem and the other stems of its tree. Under it, **Look** frames and isolates the tree, **Own tree** makes the stem a tree of its own, **Delete** removes it.
- **Add** adds a stem where you click — anywhere up a missed stem.
- **Merge**: click the stem to keep, then the stems that belong to the same tree.
- **Delete**: click a false stem — a stump, a shrub.

Under *pairs may be one tree* the run lists trees it suspects are one, each with **Look** and **Merge**. **Save stems** keeps your changes; **Re-grow trees** saves them and grows every tree again in seconds, because the run's graph is kept.

##### Review stems one by one

**Review stems one by one** goes through the stems from straight above, in a thin horizontal slab 1.3 m above each stem's own ground, in a parallel view coloured by tree, with the stem's circle drawn at its radius. With **doubtful stems first** ticked, the stems worth a look come first — found from the flow only, added by hand, without a diameter, very thin or very thick, leaning, sharing a tree, or suggested for a merge — and the reason is shown.

- **OK ▶** marks the stem right and goes on; ◀ and ▶ move without marking.
- **Move** puts the centre where you click; **Radius** makes the circle pass through the bark you click; **Add** adds a stem; **Fit** fits the circle with the [virtual caliper](#caliper); **Delete** removes the stem. Clicks land on the slab's plane, so you can click the middle of a hollow stem.
- **view** sets the width shown (1.5, 3, 6 or 12 m) and **slab ±** its thickness (2.5, 5 or 10 cm). **Re-centre** goes back to the stem.
- A stem measured by hand keeps its circle when the trees are re-grown; **Measure on re-grow** hands it back to the forest pass.
- **End review** puts the view back as it was. Each button's tooltip names its key; they are listed, and can be changed, in [Keyboard shortcuts](#keys): <kbd>Enter</kbd> for **OK ▶**, <kbd>ArrowLeft</kbd> and <kbd>ArrowRight</kbd> to move, <kbd>M</kbd>, <kbd>R</kbd>, <kbd>A</kbd>, <kbd>F</kbd> and <kbd>Del</kbd> for the tools, <kbd>Esc</kbd> to end a click mode and then the review. The review's keys come before the editor's: <kbd>Del</kbd> deletes the stem, never the selected points.

The marks are kept in `forest/seed_review.json`.

##### Review near-tie branches

When the run lists them (on mobile scans), **Review near-tie branches** goes through the branches the forest pass nearly gave to another tree, the largest first. **Right ▶** marks a branch right where it is, **Move to tree N** gives its points to the other tree (an ordinary edit: <kbd>Ctrl+Z</kbd> puts them back), **Look** frames it again, **End review** stops. Its keys: <kbd>Enter</kbd>, <kbd>M</kbd>, <kbd>L</kbd>, <kbd>ArrowLeft</kbd> / <kbd>ArrowRight</kbd> and <kbd>Esc</kbd>.

#### Tree crowns (CHM watershed)

Finds treetops on a canopy height model and grows a crown from each. It builds its own CHM, so you do not have to compute the rasters first.

| Setting | What it does | Default |
|---|---|---|
| **Cell size** | CHM resolution | 0.5 m |
| **Min tree height** | Tops below this are ignored | 2 m |
| **Smoothing** | Blur that suppresses false tops, in cells; 0 = off | 1 |
| **Crown radius** | Smallest search window for a treetop | 1.5 m |
| **…per height** | The window grows this much per metre of height | 0.05 m/m |
| **Max crown radius** | Cap on the window | 5 m |

Press **Segment trees**. A suppressed tree under a taller crown is not a top on the CHM and is missed; use the forest pass or Li 2012 there.

#### Tree isolation (cut-pursuit, TLS)

Bottom-up segmentation for dense terrestrial or mobile scans, better than the CHM crowns where canopies interlock and the understorey hides. Remove the noise first — **Clean** in [Layers](#layers) or [Point QC](#pointqc) — as the method cannot recover from it. The main settings: **Voxel size** 0.1 m (the reference method uses 0.05 m: finer keeps interlocking crowns apart but is slower), **λ superpoints** 1.0, **λ segments** 20, **Occlusion gap** 2.0 m (the largest gap taken as occlusion within one tree), **Min tree pts** 20. **Stage parameters** holds the rest, with **Reset to reference defaults**. Press **Isolate trees**.

#### Li 2012 (point cloud, top-down)

Walks the points from the highest down and grows each into the nearest tree. There is no canopy raster, so a suppressed stem under a dominant tree can still be found. Settings: **Voxel size** 0.5 m, **dt1 (below Zu)** 1.5 m, **dt2 (above Zu)** 2 m, **Zu** 15 m, **LM window** 2 m, **Min height** 2 m, **Min tree pts** 30, **DTM cell** 0.5 m. The voxel must stay well below dt1 and dt2; the panel warns when it is not, because almost every point would then become a tree of its own. Press **Segment (Li 2012)**. To compare detectors against ground-based trees, use [ALS ↔ TLS join](#crosssensor).

#### Leaf–wood

Labels every point stem, branch or leaf from the shape of its neighbourhood: planar wood is stem, linear wood is branch, scattered points are leaf. It overwrites the stem/branch/leaf labels.

| Setting | What it does | Default |
|---|---|---|
| **Search radius** | Neighbourhood size, at branch scale | 0.06 m |
| **Min neighbours** | With fewer, a point is leaf | 8 |
| **Min linearity** | Branch test; higher is stricter | 0.6 |
| **Min planarity** | Trunk-surface test | 0.55 |
| **Max scatter** | Foliage veto; lower is stricter wood | 0.35 |
| **Smoothing** | Majority-vote clean-up passes; 0 = off | 2 |

Press **Separate leaf / wood**. The result gives the wood and leaf points and the wood share; colour by **Semantic** to see it. A clean wood set feeds [QSM and biomass](#workflow-qsm-biomass).

#### Laying deadwood

Finds fallen logs near the ground: points that are locally linear with a near-horizontal axis, clustered into separate trunks. It is a start for the **Deadwood** tool in [Tools](#tools). Settings: **Ground cell** 0.5 m; **Height min** and **Height max** 0.05–1.5 m above the ground; **Search radius** 0.4 m (larger than a trunk's diameter); **Min linearity** 0.6; **Max axis tilt** 0.4 (about 24° from horizontal — steeper counts as standing); **Cluster gap** 0.3 m; **Min log points** 20; **Min log length** 0.6 m. Press **Detect deadwood**. A dataset imported without deadwood columns shows **Add deadwood columns** instead, which adds them in place (8 bytes per point) without a new import.

#### Tips and pitfalls

- Without a ground classification every method fails or gives nonsense. Classify first and check it.
- A run replaces the previous result for the whole cloud, hand corrections of that column included. Settle on a method before you start correcting by hand.
- Re-grow after correcting stems instead of running the forest pass again: it keeps the graph and your stems.
- Trying several methods on one plot? Check each result and [export](#workflow-export) the one worth keeping before running the next.

See also: [Terrain](#ground) · [Tree review](#review) · [From a plot to reviewed trees](#workflow-segment-plot) · [Tools](#tools) · [Virtual caliper](#caliper) · [ALS ↔ TLS join](#crosssensor) · [Stem volume, biomass and carbon](#workflow-qsm-biomass) · [Point QC](#pointqc)

<a id="ground"></a>

### Terrain

*Classifying the ground with PMF or CSF, terrain models — DTM, DSM, CHM and their derivatives — a height-above-ground column, and a normalised export.*

The **Terrain** panel finds the bare ground and builds terrain models from it. Classifying the ground comes first for almost everything else: tree segmentation, per-tree metrics, heights above the ground and the DTM all need it. The panel is in the **EDIT** group.

#### Step by step

1. Pick the **Algorithm**: **PMF** (Progressive Morphological Filter) or **CSF** (Cloth Simulation Filter).
2. Check **Cell size** and **Tolerance** — 0.5 m and 0.2 m suit plot-scale terrestrial and mobile scans — and the method's own settings.
3. Press **Classify ground · PMF** (or **· CSF**). The ground points get class 2 and the view switches to **Class** colours.
4. Look at the result from the side. Not right? Change the settings and classify again: every run starts from scratch.
5. Under **Terrain models**, choose the **DSM method** and press **Compute DTM · DSM · CHM**.
6. If you need it, add a height-above-ground column or export a normalised cloud.

#### Ground settings

| Setting | What it does | Default |
|---|---|---|
| **Cell size** | Raster (PMF) or cloth (CSF) resolution; also the cell of the terrain models | 0.5 m |
| **Tolerance** | Height above the bare earth still counted as ground | 0.2 m |
| **Slope budget** (PMF) | The rise over run the terrain may have; 0.2 is about 11°. Raise it on steep ground | 0.2 |
| **Initial threshold** (PMF, Advanced) | The smallest object the first window removes | 0.3 m |
| **Max threshold** (PMF, Advanced) | Cap so the large windows do not take canopy back in. At the defaults it never binds, so raise **Slope budget** first | 2.5 m |
| **Max window** (PMF, Advanced) | Width of the largest opening; it must be wider than the widest crown | 20 m |
| **Rigidity** (CSF) | Cloth stiffness 1–4: 1 for steep relief, 4 for flat ground | 2 |

PMF is the standard bare-earth filter. CSF lets a stiff cloth settle onto the terrain from below and bridges canopy and buildings, which helps on complex relief. The classification is written into the dataset at once and is not an undoable edit. **Cancel** stops a run without changing anything.

#### Terrain models

**Compute DTM · DSM · CHM** saves your edits (deleted points are left out), then writes the rasters at the **Cell size** into the dataset's `terrain/` folder, each as an ESRI ASCII grid (`.asc`) and a GeoTIFF (`.tif`) that opens straight in QGIS or ArcGIS.

- **DTM** — the ground surface, from the class-2 points.
- **DSM** — the top surface. **p2r** takes the highest point per cell (fast); **pit-free** fills small canopy gaps so they do not show as pits in the CHM.
- **CHM** — canopy height: each point's height above the DTM, highest per cell, so it is right on slopes.

The panel reports the grid size, the highest CHM value and the DTM's range. The rasters appear in [Layers](#layers): the CHM shown, the others hidden, together with slope, aspect, TPI, filled DEM, flow accumulation, wetness index (TWI), streams, plan and profile curvature, ruggedness (TRI), heat load index (HLI) and hillshades, all computed from the DTM. Each is labelled with the classifier and the DSM method, so a PMF and a CSF CHM can sit side by side.

#### Height above ground

- **Add height-above-ground column** adds a `height_above_ground` column (4 bytes per point) computed from the classified ground. Z stays as it was, so exports keep the real elevations. The view then colours by it, and you can filter on it under **Extra column** in [Filters](#filters). Points with no ground beneath them get no height, and the panel says how many. If such a column already exists — imported or made before — use **Colour by it**, or **Reset column** to compute it again.
- **Export normalized cloud…** writes a copy (LAS, LAZ, TXT, PLY or E57) whose Z is the height above the ground. Points with no ground beneath them are left out, and the panel says how many.
- For the picture only, [Display](#display) → **Heights** → **Above ground** draws every point at its height above the ground without changing anything.

#### Reset

**Clear ground** sets every class-2 point back to unclassified; **Clear all** does that for every class. Use it when a classification that came with the file is in the way.

#### Tips and pitfalls

- Canopy or shrubs left as ground: widen **Max window** past the widest crown, or lower **Tolerance**. Hilltops or banks shaved off: raise **Slope budget**, or try CSF with a lower **Rigidity**.
- The terrain models and the height column read the classification as it is when you press the button: classify again, then compute again.
- Hide the ground afterwards with the **Classification** chips in [Filters](#filters).

See also: [Auto-segment](#segment) · [Layers](#layers) · [Display](#display) · [Filters](#filters) · [From a plot to reviewed trees](#workflow-segment-plot) · [Density metrics](#density)

<a id="review"></a>

### Tree review

*Checking the segmentation tree by tree: the list with filters and a map, each tree isolated with its surroundings, fixing, merging and splitting, review marks and species.*

**Tree review** walks through the segmented trees one at a time. It lists every tree id in the cloud; picking one isolates it, loads every one of its points in full detail and flies the camera to it, so you can fix it with the [Tools](#tools) panel — lasso stray points into it or out of it, split it, merge it with another — then mark it reviewed and go on. It needs tree ids: from [Auto-segment](#segment), a tree_id column the file brought, or ids you assigned.

#### Step by step

1. Press **Scan trees**. It saves your edits, then counts every tree in the whole cloud — point counts and footprints, not only what is loaded.
2. Click a tree in the list, type an id under *go to tree id…* and press **Go**, or step with ‹ and › (<kbd>ArrowLeft</kbd> and <kbd>ArrowRight</kbd> do the same). The tree becomes the active id, is isolated and framed.
3. Switch on **Show unassigned (id 0) nearby** and **Show other trees nearby** to see what lies round it.
4. Fix it, in **Tree id** colours: lasso points and press <kbd>A</kbd> to give them this tree's id, or **Reset** in [Tools](#tools) to unassign them; split or merge (below).
5. Press **✓ Reviewed** (<kbd>R</kbd>), or **⚑ Flag** (<kbd>F</kbd>) to come back to it later. The next tree opens by itself.

> While a tree is selected here, the panel's keys come first and do only their own thing: <kbd>R</kbd> marks the tree and leaves the selected points alone, even though R is also the editor's *Reset selection to 0* (<kbd>R</kbd>) by default. Unassign with the Tools panel's **Reset**, or give one of the two another key in [Keyboard shortcuts](#keys). With no tree selected, the keys are the editor's again.
6. Save with <kbd>Ctrl+S</kbd> as you go.

#### The list

The line above the list counts the trees (*38 / 257 trees* while filters narrow it). The chips:

| Chip | What it does |
|---|---|
| **id**, **count** | Sort by id, or by point count, largest first |
| **filter** | Opens the search filters; shows how many are on |
| **map** | A plan of every tree, north up; click a dot to go to that tree. Two dots almost touching usually mean one tree split in two |
| **merge** | Merge mode (below) |
| **all**, **todo**, **⚑**, **✓** | Every tree, the ones not reviewed yet, the flagged ones, the reviewed ones |

Each row shows the tree's colour, its mark, its species, a QC dot when the checks flag it, and its points with height and footprint — or height and DBH once metrics are computed. The *unassigned* row holds every point no tree owns.

##### Search filters

Narrow the list to the trees worth a look, then step through only those with ‹ ›:

| Filter | Finds |
|---|---|
| **Tree id** | A range of ids ("check 120 to 140") |
| **Species** | One species, or the trees without one |
| **Points** | Fragments (for example max 500), or very large segments |
| **Height m**, **Footprint ⌀ m** | Stumps, saplings, suspicious giants — read from the scan, no metrics needed |
| **Strays suspected** | Trees whose box is far wider than their dense core: points scattered off the tree |
| **Neighbour m** | Max: trees standing very close to another, usually one tree split in two. Min: a cluster alone in a gap |
| **Density ≤ /m³** | Thin, cloud-like clusters |
| **DBH cm**, **Crown ⌀ m**, **Lean ≥ °** | Need metrics. A large lean is storm damage — or two trees merged into one |
| **DBH missing (no stem fit)** | Trees with no stem circle at breast height |
| **QC-flagged only** | Trees the [QC](#qc) checks flag |

**clear** switches every filter off. **Strays suspected** and **Neighbour m** need a recent **Re-scan trees**.

#### A tree and its surroundings

While a tree is isolated, a box of options opens:

- **Show unassigned (id 0) nearby** — the grey points no tree owns, round this tree. Pull the ones that belong into it.
- **Show other trees nearby** — the neighbours' points in their own colours, to see where one crown ends and the next begins. A list of the neighbours appears, nearest first: click one to show or hide it, **all** or **none**, or → to go to that tree instead.
- **Highlight strays outside the ring** (on) — this tree's points beyond the margin are drawn large and yellow, so a stray cluster ten metres off cannot hide. When points lie far outside the framed box, a note says so and **Frame all** frames every point of the tree.
- **margin** — how far the surroundings reach beyond the tree's box, in metres; 2 m by default, with no upper limit. Untick **same** to give each direction its own reach: W, E, S, N, ↓ (down) and ↑ (up).
- **Height band (above base)** — shows the nearby points only between two heights above the tree's base. Presets **stump** (0–0.5 m), **dbh** (1.0–1.6 m), **stem** (0–4 m), **crown** (5 m up) and **full**; drag either end of the slider. **…cut the isolated tree too** applies the band to the tree itself, making a true horizontal slice.
- **Depth-cue the grey background** (on, **strength** 70 %) — nearer grey points lighter, farther ones darker. It works in Tree id colours with the unassigned points shown.
- **Show all** ends the isolation.

The line *streamer · records … loaded … points … drawn* tells how much of the tree is loaded and drawn; it helps when part of a tree seems missing.

##### Taking in the grey points

With **Show unassigned (id 0) nearby** on, **Select visible grey** selects every grey point now on screen — narrow the margin and the height band first — and **Assign N →** gives them to the isolated tree. Save to keep it.

##### Pull apart

With other trees shown, **Pull apart · view only** draws chosen neighbours aside, so interleaved branches come apart. Click a neighbour's chip to move it aside or back, or **all**; give the distance (2 m) and the direction — **away** from the isolated tree, or **N**, **E**, **S**, **W**. **✥ drag** moves the pulled trees with a left-drag in the view; **reset** puts them back, as does going to another tree or closing the panel. Only the picture moves: lasso, assign and split act on the real points, and a point whose id you change is drawn at once where its new tree is. Filters, measurements and exports use the real coordinates.

#### Splitting and merging

- **Split**: with a tree isolated, lasso the part that is another tree and press **Split off lassoed points → new tree**. The part gets the next free id, is saved and is isolated so you can check it; the original keeps its id.
- **Merge**: press the **merge** chip, click the rows of the trees to merge, type the target id (the active tree by default) and press **Merge into tree N**. The merges are listed (*tree 12 → 8*); ✕ undoes one, **clear all** undoes every one. Merges are kept with the dataset, and the list is scanned again after each.

#### Metrics, flags and notes

**Compute metrics** measures every tree (it needs the ground classified) and shows a card for the selected tree: **Height**, **DBH**, **Basal area**, **Crown area**, **Crown ⌀**, **Points**, **Stem X**, **Stem Y** and **Base Z**. Under it come the distance to the nearest tree (*suspiciously close* under 1 m), the [QC](#qc) findings with what to do about each, and the forest pass's notes. Press **↻ recompute** after merges and splits.

#### Review marks and species

**✓ Reviewed** and **⚑ Flag** set a mark (press again to take it off) and jump to the next tree; *reviewed 38 / 257 · 8 flagged* shows the progress. Each button's tooltip names its key; the keys can be changed in [Keyboard shortcuts](#keys). **Species** sets the selected tree's species, which the biomass and carbon estimates use. To give a whole stand one species, narrow the list with the filters, pick the species above **Assign → N trees** and confirm. The marks are kept in `review.json` and the species in `species.json`, beside the dataset.

#### Tips and pitfalls

- The [Filters](#filters) panel still applies while you review; if a tree looks empty, check it.
- Re-scan after editing many trees: the counts, footprints and the **Strays** and **Neighbour** filters come from the scan.
- Edit in **Tree id** colours, or <kbd>A</kbd> writes something else (see [Tools](#tools)).
- The forest pass's stem-by-stem and branch reviews are in [Auto-segment](#segment); to measure branches of the isolated tree, open [Branches](#branches) or [Stems](#stems).

See also: [Auto-segment](#segment) · [Tools](#tools) · [Filters](#filters) · [QC flags](#qc) · [Branches](#branches) · [Stems](#stems) · [From a plot to reviewed trees](#workflow-segment-plot) · [Tree ids and labels](#labels)

<a id="branches"></a>

### Branches

*Cutting branches out of a tree by hand and measuring them as in the field — base diameter with calipers, and length — kept in branches.json and exported as CSV.*

The **Branches** panel measures branches by hand. You cut a branch's points out of an isolated tree, read its base diameter with virtual calipers — one reading, or two at right angles — and measure its length along the branch. Every branch and reading is kept in `branches.json` in the dataset folder and exports as CSV.

Start in [Tree review](#review) and isolate the tree: all of its points are then loaded, so a branch is cut and measured on every point it has.

#### Step by step

1. **Cut out.** Press **Lasso** (it switches to Edit mode with the lasso), draw round one branch's points, and press **New branch from selection**. The branch gets a colour of its own and keeps it in every colour mode and after a restart. **Add to active** and **Remove from active** correct it later.
2. **Base diameter.** With the branch active (click it in the list), press **Section at base**: a thin section is cut across the branch, the base offset in from the end nearer the stem. Or press **Pick section** and click where to read it.
3. The panel draws the section, looking along the branch, with the caliper jaws closed on it. **cross** takes two readings at right angles (the first turned to the narrowest direction) and their mean; **single** takes one. Turn the jaws with **Direction** (**narrowest** turns them back), move the section along the branch with −10, −2, +2 and +10 mm, or drag a jaw onto the bark by hand when the outermost points are stray returns (**snap jaws** closes them on the points again).
4. Press **Save as base diameter**, or **Save as other** for a reading elsewhere on the branch.
5. **Length.** **Click along the branch** from base to tip; press **Pause (to turn the view)** to move the view, then **Go on clicking**. **from base end** puts the base in as the first point; **undo point** and **clear** fix mistakes. Or press **Follow the branch** to follow its points from the base to the farthest point, or **Straight** for the straight line from end to end. Press **Save as branch length**.
6. Mark the branch done with ✓ in the list and go on to the next.

#### Settings

| Setting | What it does | Default |
|---|---|---|
| **cross** / **single** | Two readings at right angles and their mean, or one reading | cross |
| **Section thickness** | Thickness of the slice the diameter is read on, 2–50 mm | 10 mm |
| **Search radius** | How far from the section's centre its points are taken, 10–300 mm | 60 mm |
| **Axis from ±** | How much of the branch on either side is used to find its direction, 10–300 mm | 60 mm |
| **Base offset** | How far in from the base end **Section at base** cuts, 0–200 mm | 20 mm |
| **Ignore outermost** | Leaves this share of the outermost points out of the reading, 0–10 % | 0 % |
| **Path cell** | The step **Follow the branch** uses, 5–100 mm | 20 mm |

Under the section the panel shows the *circle fit* (the diameter of a circle fitted to the section), the *coverage* (how much of the round was seen) and the number of section points. Below 50 % coverage the branch was seen from one side: a reading across the seen side is sound, the one along it is not.

#### Keeping track

- **paint branches** draws every cut branch in its own colour; **all**, **hide cut** (hides the branches already cut, so what is left shows) and **only active** choose what is shown.
- **this tree** limits the list to the isolated tree's branches.
- Each row shows the branch's points, base diameter (Ø) and length; ✓ marks it done, ⌖ frames it, ✕ deletes the branch and its readings (its points stay in the cloud).
- The active branch has a name and a note you can edit, and ↻ reads its points again after more of the cloud has loaded.
- **also label the points branch (semantic 2)** gives the cut points the branch label too — an edit to the cloud, saved with it.

#### What you get

| Export | Contents |
|---|---|
| **Branches CSV** (`branches.csv`) | One row per branch: id, tree id, points, done, base diameter and its two readings in mm, length in m and how it was measured, the counts of readings, note |
| **Measurements CSV** (`branch-measurements.csv`) | One row per reading: kind, role, method, value and unit, height above ground, the two caliper readings, jaw angle, section settings, coverage, position and axis, time |
| **Active branch points**, **Listed branches' points** | x, y, z of the points, with the branch id and tree id |

`branches.json` is shared with the [Stems](#stems) panel, so the stem readings are in the same file and in the Branches CSV too.

#### Tips and pitfalls

- *The active branch has no loaded points*: isolate its tree in Tree review, or press ↻. The measure box says how many of the branch's points are loaded.
- Points that are not loaded are left out of the point exports, and the panel says how many.
- In Edit mode each lasso adds to the selection; hold Alt while drawing to take points away. Shift+drag rotates the view.

See also: [Tree review](#review) · [Stems](#stems) · [Virtual caliper](#caliper) · [Measuring trees by hand and automatically](#workflow-measure-trees) · [Tools](#tools)

<a id="subset"></a>

### Subset / extract

*Making a new dataset from the points inside X/Y/Z, intensity, tree id, class and extra-column ranges, with every edit applied first.*

**Subset / extract** builds a new dataset from part of the active cloud: the points inside the ranges you give. Edits, deleted points and merges are applied first, as in an export. The new dataset is a full dataset of the project — it appears in [Layers](#layers) → **Datasets** — and the original is untouched.

#### When to use it

- Cut a plot or a strip out of a large survey.
- Keep one tree, or a range of tree ids, as a dataset of its own.
- Extract only the ground points.
- Keep the points with a given intensity, or a given value in an extra column.

#### Step by step

1. Set the ranges. An empty bound is open on that side; with both empty the range is not used. **X**, **Y**, **Z** and the extra columns have sliders over their full range, and the view previews the X/Y/Z box while you set it.
2. Under **Classification**, untick the classes you do not want. Exactly those are left out; every other class, with or without a chip, is kept.
3. Type a name under **New dataset name**; the default is the cloud's name with `_subset`. A name a dataset in the project already has is refused rather than written over.
4. Press **Create subset cloud**. **Cancel** stops and removes the partial dataset.
5. When it reports *✓ N pts → "name"*, open the new dataset from [Layers](#layers).

#### Settings

| Section | Ranges |
|---|---|
| **Spatial (world units)** | **X**, **Y**, **Z**, in the dataset's coordinates |
| **Attributes** | **Intensity** (raw value), **tree_id** |
| **Classification** | A chip per class: Ground, Low veg, Med veg, High veg, Building, Noise, Water, Unassigned, Unclassified (class 1) and any class the file names. Untick one to drop that class; all ticked sends no constraint |
| **Extras** | One range per numeric extra column, such as reflectance or height above ground |

#### What you get

A new dataset, written beside the source in the project. Your edits and merges are already in it, and deleted points are left out.

#### Tips and pitfalls

- Unticking a class drops only that class: a class with no chip of its own is always kept. The line under the chips says which classes are dropped.
- **Z** is elevation. On a slope, add a height-above-ground column in [Terrain](#ground) and limit it under **Extras** instead.
- To hide points without making a new dataset, use [Filters](#filters). Closing this panel removes the preview box.

See also: [Filters](#filters) · [Layers](#layers) · [Exporting everything](#workflow-export) · [Terrain](#ground)

## Measuring

<a id="survey"></a>

### Survey

*Measure lines and areas, draw contour lines, compute cut-and-fill volumes and voxel change, and make ortho images, section profiles, meshes and DXF files.*

The **Survey** panel measures and maps the open dataset: lengths and areas you click in the view, contour lines of the ground, cut-and-fill volumes, voxel change against another scan, ortho images, section profiles, triangle meshes and DXF exports. Open it from the **MEASURE** group of the activity bar or **Tools ▶ Survey & Measure…**. The command palette (<kbd>Ctrl+K</kbd>) has a "Survey: …" command for each tab that opens it directly.

All tabs share one line that you click in the view. The tools run over the whole dataset on disk, not only what is drawn on screen, and write their files into the dataset's folder.

#### When to use it
- Distances, perimeters, plan areas and slopes on the plot.
- Contour lines of the ground for a map (needs the ground classified).
- The volume of a pile, a pit, a stump or a layer inside an area.
- What changed between two scans of the same place, voxel by voxel.
- Ortho images, section profiles, meshes and DXF for GIS and CAD.

#### The line every tab uses
1. Press **Pick points**. Each click in the view now adds a point on the cloud. The view cannot be turned while picking: press **Pause picking** to move around, then **Add points** to go on.
2. **Undo** removes the last point, **Clear** removes all of them.
3. Tick **Area (closed)** to join the last point to the first. Volume, Ortho, Mesh and Export limit themselves to the area; Profile cuts its section along the line.
4. **File name** names the files a tab writes, with the tab's own ending: `_line` or `_area` (Measure), `_volume`, `_ortho_top` or `_ortho_side`, `_profile`, `_mesh` and `_points` (Export). The default is `survey`, so Volume writes `survey_volume.tif`. Under the field each tab says where its files go: Mesh into `mesh/`, the others into `survey/` in the dataset's folder. A file of that name already there is kept: the new one gets `_2`, `_3`… Contours and Change do not use the name.

> Draw an area in the top view (<kbd>F1</kbd>) with parallel projection (<kbd>5</kbd>): the corners land where you see them.

#### The tabs
| Tab | What it does | Files written |
|---|---|---|
| **Measure** | 3D and plan length or perimeter, plan area, height range, rise | `survey/<name>_line` (or `_area`) `.geojson`, `.dxf`, `.csv` |
| **Contours** | Contour lines of the ground model, also drawn in the view | `terrain/contours_<interval>m.geojson`, `.dxf` (named by the interval) |
| **Volume** | Cut and fill between a surface and a reference inside the area | `survey/<name>_volume.tif`, `.json` |
| **Change** | Voxels new and gone against another dataset | `survey/voxel_change_gone.csv`, `voxel_change.json` |
| **Ortho** | A top or side ortho image | `survey/<name>_ortho_top.png` with `.pgw` and `.tif`, or `survey/<name>_ortho_side.png` with `.json` |
| **Profile** | A section along the line | `survey/<name>_profile.csv`, `.svg`, `.dxf` |
| **Mesh** | A 2.5D or closed 3D triangle mesh; meshes and trajectories shown in the view | `mesh/<name>_mesh.ply`, optionally `.obj`, `.stl`, `.dxf` |
| **Export** | The points as DXF, one layer per class | `survey/<name>_points.dxf` |

No file is ever replaced: when one of a run's files is already there, the run takes the next free name (`survey_volume_2.tif`), and the panel lists the files it wrote.

##### Measure
Two points make a distance; three or more with **Area (closed)** make an area. The panel shows **Length (3D)** and **Length (plan)** (for an area, **Perimeter**), **Area (plan)**, **Height range** and, for an open line, **Rise, first → last** in metres and degrees, with the x, y, z of every vertex. **Save line (GeoJSON, DXF, CSV)** writes the line with its measures. The GeoJSON carries the dataset's coordinate system when it is known, or the project's when the dataset records none; the CSV has one row per vertex.

##### Contours
Contour lines of a ground model built from the ground points (class 2), so classify the ground in [Terrain](#ground) first. **interval (m)** 0.5; **index every** 5 (every fifth line is a bold index line); **DTM cell (m)** 0.5; **smoothing** 2 (passes of a 3 × 3 mean over the ground model); **shortest (m)** 2 (shorter lines, small bumps and pits, are left out); **Only the area** (on when an area is drawn; the ground model outside the plot is extrapolated). **Draw contour lines** reports the number of lines and levels, the ground height range and the total length, and draws them in the view (**Show in the view**). The GeoJSON gives each line its `elevation` and whether it is an `index` line; the DXF has layers CONTOUR and CONTOUR_INDEX.

##### Volume
For each cell inside the area, the height of a **Surface** above or below a **Reference**. Surface: **top (highest point)** (default; a pile, a canopy), **lowest point**, **ground (class 2)** or **mean height**. Reference: **plane along the edge** (default; a plane fitted to the surface along the area's edge, for a pile on uneven ground), **level plane at…** a height you type in **plane z (m)**, **level at the lowest cell**, or **ground model (DTM)**. **cell (m)** 0.1. **classes**: only these classes make the surface, for example `1, 2`; empty means all. **Fill gaps** (on) gives an empty cell inside the area the mean of its neighbours, such as the shadowed side of a pile. **Whole dataset (no area)** works without an area. **Compute volume** reports **Above the reference (fill)**, **Below the reference (cut)** and **Net (fill − cut)** in m³, the **Area** and the share of it that had points, and the **Highest / deepest** cell. The `.tif` is a GeoTIFF of the height difference per cell; the `.json` holds the figures and the area.

##### Change
Compares this dataset with another scan of the same place in the project, voxel by voxel. The two must be in the same coordinates: register them first with [Cloud registration](#register) or [Fine registration](#finereg). **Compare with** picks the other dataset; **voxel (m)** 0.1; **points per voxel** 1 (a voxel with fewer points counts as empty); **Tolerate a voxel of offset** (on: a voxel is unchanged when the other scan has a point in it or in any of its 26 neighbours, which absorbs registration noise); **Write voxel_change column** (on). **Compare** reports **New (only here)**, **Gone (only there)** and **Unchanged** voxels with their volumes, and how many points are in new voxels. **Show the gone voxels (red)** draws the gone ones as red dots. With the column on, every point of this dataset gets `voxel_change` (1 = in a new voxel, 0 = unchanged) and the dataset reopens; colour by it in [Display](#display). The CSV lists the x, y, z of every gone voxel.

##### Ortho
**View**: **top (plan)** or **side (elevation)**. For a side view, **looking toward (°)** is the direction of view clockwise from grid north (0 = looking north), and **from (m)** / **to (m)** keep only the points that far in front of (negative) or behind the plane through the area's centre. **pixel (m)** 0.02. **Colour**: RGB colour (when the cloud has red, green and blue), **height** (default), **intensity**, **class** or any other column. **Relief shading** (on) lights the nearest surface from the upper left. **Only the area** (on). **Make the image** reports the image size and the share of pixels with a point. A top view is written as a PNG with a world file and an RGBA GeoTIFF; a side view as a PNG and a JSON describing its plane.

##### Profile
Cuts a section along the line (two points or more; bends are allowed). **corridor width (m)** 0.5: points this close to the line, half to each side, are in the section; the corridor is drawn in the view. **Vertical scale** 1 : 1, 2 ×, 5 × or 10 × for the drawing. **Cut the section** draws the points coloured by class with the ground line in brown, and gives the length, point count and height range. The CSV has one row per point: `station`, `offset`, `z`, `x`, `y`, `class`, `intensity`. The SVG is the drawing; the DXF has the line in plan (layer SECTION_LINE) and the ground in 3D (SECTION_GROUND).

##### Mesh
**Method**: **2.5D (height field)** (default; terrain, a pile, a roof: one height per cell) or **3D (closed surface)** (any shape: a stump, a rock, a stem section). **cell (m)** or **voxel (m)** 0.1. For 2.5D, **Height of a cell** (highest point by default, lowest point, ground or mean) and **Fill gaps** (on); for 3D, **points per voxel** 1. Both: **classes** (empty = all), **z from (m)** / **z to (m)** for a height window, **smoothing** 0 (smoothing passes that do not shrink the mesh), **decimate (m)** 0 (vertices closer than this merge), **Only the area** (on). Files: PLY always, **OBJ** (on), **STL** and **DXF** (3D faces; large). **Make the mesh** reports triangles and vertices, surface area, the enclosed volume of a closed 3D mesh, and the height range, and shows the mesh in the view.

**Meshes in the view** lists every mesh with visibility, colour, opacity and ✕. **Show a mesh file (OBJ, STL, PLY)…** shows a mesh from another program; it must be in this dataset's coordinate system. **Trajectories in the view**: **Show a trajectory (.txt)…** draws the path a mobile scanner walked, from a text file of `time x y z` lines, with the start and end marked.

##### Export
Writes the points as DXF point entities with one layer per class (`CLASS_2` and so on). **classes** (empty = all), **z from (m)** / **z to (m)**, **every n-th** 1, **at most** 5000000 points, **Only the area** (on). **Write DXF** reports the points per layer. A selection over the limit stops with a message: keep every n-th point or draw a smaller area, since CAD programs slow down past a few million points. LAS, LAZ, text, PLY and E57 are in **File ▶ Export…**.

#### Tips and pitfalls
- One **File name** serves every tab, and each tab adds its own ending, so two tabs never write the same file; running a tab again keeps the earlier files and numbers the new ones (`_2`, `_3`…). Delete files you no longer need from the dataset's folder.
- Contours, the **ground** surface and the **ground model (DTM)** reference need ground points (class 2): run [Terrain](#ground) first.
- A running tool shows a progress bar with **stop**. An error shows in red under the panel; ✕ dismisses it.
- Opening another dataset clears the line and the results; the settings stay.
- Save your edits (<kbd>Ctrl+S</kbd>) before **Change** with the column on: it rewrites the dataset's points and reopens it.
- For a quick straight distance without the panel, <kbd>M</kbd> toggles the distance measure in the view.

See also: [Height between two points](#height) · [Terrain](#ground) · [Display](#display) · [Layers](#layers) · [Cloud registration](#register) · [Exporting everything](#workflow-export) · [File formats](#file-formats)

<a id="height"></a>

### Height between two points

*Click two points, such as a tree's root and its top, and read the height and the straight and horizontal distance between them on a scale drawn in the view.*

The **Height** panel works like a hypsometer on the cloud: click two points and it gives the height between them, with a measuring scale standing in the view. It needs only an open dataset: no ground classification and no segmentation. Open it from the **MEASURE** group of the activity bar or **Tools ▶ Height Between Two Points…**.

#### When to use it
- Check a tree's height by eye: click its root and its top.
- The height of a crown base, a branch above the ground, a stump or a ditch.
- A quick check of a height another panel reports.

#### Step by step
1. Press **Pick two points**. The view cannot be turned while picking; Esc stops.
2. Click the first point (the root), then the second (the top). The order does not matter: the scale always stands on the lower point.
3. Read the height. The scale reaches the next full step above the higher point, so a 27.4 m tree reads on 0–30 m with lines every 5 m. Rings at each line are helper lines readable from any side, and the higher point is carried across onto the scale.
4. Not quite on the root? **First again** or **Second again** picks one end again and keeps the other. **Clear** removes both.
5. Type a **Note** (for example "tree 12, crown base") and press **Keep**. Repeat for other trees.
6. Press **CSV** to save the kept readings as `heights.csv`.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Step** | Distance between the scale's lines: Auto, or 0.5 to 20 m | Auto: the finest step giving at most eight intervals |
| **Ring radius** | Radius of the helper rings, 0–5 m; 0 is auto | Auto: a twentieth of the scale, between 0.3 and 3 m |
| **Helper rings** | Rings around the scale at each line | On |
| **Labels** | Numbers on the lines | On |

#### What you get
- The **height between the points** in large type, then **Straight line** (the 3D distance), **Horizontal**, **Angle from level** (90° is straight up), **Lower z** and **Higher z**.
- A small copy of the scale beside the numbers.
- **Kept**: your readings, newest first, each with height, distance and note.
- The CSV has one row per kept reading, oldest first: `height_m`, `distance_3d_m`, `horizontal_m`, `slope_deg`, the base and top x, y, z, and the note.

#### Tips and pitfalls
- The height is between the two clicked points, not above a ground model. Click the ground at the stem's foot, not a root flare or a stone.
- A click lands on the visible point under the cursor. Turn the view so the top is seen against the sky; isolating the tree (<kbd>I</kbd>) hides its neighbours.
- Kept readings are cleared when another dataset opens and are not saved with the dataset: press **CSV** first.
- For heights above the ground model of many trees, use [Click-to-measure-tree](#treehandle), [Stems](#stems) or the [Metrics module](#metrics-module).

See also: [Virtual caliper](#caliper) · [Click-to-measure-tree](#treehandle) · [Stems](#stems) · [Survey](#survey)

<a id="caliper"></a>

### Virtual caliper

*Click a stem at any height and read its diameter from a circle fitted to a thin slice of points, with a coverage figure that says how much of the stem was seen.*

The **Virtual caliper** reads a stem's diameter where you click it, as a caliper would at that height. It needs no tree segmentation and no ground classification, only an open dataset. Each reading comes with its fit error and a coverage figure, so a diameter from a stem seen from one side only shows as such. Open it from the **MEASURE** group of the activity bar.

#### When to use it
- A diameter on a stem that is not segmented yet.
- Spot checks against field calipers.
- Diameters at any height: a stump, below a fork, a top diameter.

#### Step by step
1. Adjust **Slab half-height** and **Search radius** if the defaults do not suit the stems.
2. Press **Pick stem point**. The button now says to click a stem in the viewport; press it again to cancel.
3. Click the stem at the height you want. The panel collects the points in a horizontal slice at that height within the search radius of the click, drops strays (a twig, a leaf, a neighbouring stem) and fits a circle.
4. The reading appears at the top of **Measurements**. Press **Pick stem point** again for the next one: each pick takes one click.
5. ↻ on a row fits that reading again with the current slider values, without clicking again. ✕ removes it.
6. **CSV** saves all readings as `caliper-measurements.csv`.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Slab half-height** | Half the thickness of the slice the circle is fitted to, 1–50 cm | 5 cm (a 10 cm slice) |
| **Search radius** | How far from the click points are taken, 5–250 cm. The panel shows the largest stem diameter it covers. | 50 cm |

#### What you get
- Each row: **z** (the slice's height in the dataset's coordinates, not above the ground), **Ø** the diameter in cm, **RMSE** of the circle fit in mm, **coverage**, **n**, the points used, and **rejected**, the points dropped as strays before the fit (yellow when they are half as many as the points used or more).
- Coverage is the share of 12 directions around the stem that have points. The row's edge is green at 83 % or more (ten directions), yellow from 50 %, red below.
- The CSV columns: `idx` (the row's place in the list, newest first), `z_m`, `diameter_cm`, `radius_m`, `rmse_mm`, `coverage`, `n_points`, `n_rejected` (the row's **rejected**), `center_x`, `center_y`.

#### Tips and pitfalls
- Coverage of 50 % means one side only, typical of a single scan position or a mobile pass along one side. Treat such a diameter with care.
- A high **rejected** count (`n_rejected` in the CSV) next to a plausible diameter means the click caught more than the stem: narrow the **Search radius** and press ↻.
- "Only N points landed in the slab": widen the slab or the radius, or click closer to the stem.
- z is not a height above the ground. For a diameter at a set height above the ground (DBH at 1.3 m, d6 at 6 m), use [Stems](#stems) or [Click-to-measure-tree](#treehandle).
- The readings stay in the panel for the session: close it and open it again on the same dataset and they are there; another dataset has a list of its own. They are not saved with the dataset and are gone when the application closes: save the CSV.

See also: [Stems](#stems) · [Click-to-measure-tree](#treehandle) · [Stem taper](#taper) · [Field validation](#validation)

<a id="treehandle"></a>

### Click-to-measure-tree

*One click on a stem gives the tree's DBH, height, ground elevation, crown radius and crown base, lean and its direction, and a fitted stem centreline.*

**Click-to-measure-tree** measures a whole tree from one click on its stem: DBH at 1.3 m above the ground, height, the ground elevation at the stem, crown radius, crown base height, lean and its direction, and a centreline drawn up the stem. It needs the ground classified (class 2), so run [Terrain](#ground) first, but no tree segmentation: it reads every point within a vertical cylinder around the click. Open it from the **MEASURE** group of the activity bar.

#### When to use it
- Quick figures for single trees on a plot that is not segmented yet.
- Checking a tree the segmentation got wrong.
- Finding leaning trees and the direction they lean.

#### Step by step
1. Classify the ground in [Terrain](#ground) if the dataset has no ground points.
2. Set **Search radius** wide enough for the crown if you want crown figures.
3. Press **Pick a stem** and click any point on the stem. "Measuring…" shows while the cloud is read.
4. A row "Tree 1" (2, 3 …) appears with its figures, and the stem's centreline is drawn in the view. Repeat for more trees.
5. **Hide line** / **Show line** takes the centrelines off the view and back; ✕ removes a tree.
6. **CSV** saves the list as `tree-handles.csv`.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius** | Radius of the cylinder around the click that is read, 50–500 cm. The DBH fit itself uses only points within 50 cm of the click. Widen it for very large stems or to take in more of the crown. | 150 cm |

#### What you get
- **Ø**: DBH in cm, from a circle fitted to a 10 cm slice at 1.3 m above the ground, with its **DBH coverage**. "—" when that slice had too few points.
- The height in m: the highest point in the cylinder above the ground under the click.
- **base z**: the ground elevation under the click.
- **crown r**: crown radius, the distance from the stem axis that 95 % of the crown points lie within.
- **crown base**: the lowest height at which the tree spreads wider than 1.6 times the stem radius; 0 when none is found.
- **lean** in degrees from vertical, and its direction: a compass point and bearing (N, NE …) when the dataset has a coordinate system, otherwise an angle marked "local". The value turns yellow at 5° and red at 10°.
- **chain**: the number of centreline circles fitted, one every 0.5 m from 1.3 m up.
- The CSV adds x, y and `dbh_rmse_mm`, and names the bearing column `lean_bearing_deg_from_north` or `lean_bearing_deg_local_frame`, so a file read later cannot be mistaken for the other.
- The centrelines are one layer, "Click-to-measure", in [Layers](#layers), where they can be hidden, saved with the dataset or removed.

#### Tips and pitfalls
- The height is the highest point inside the cylinder. A taller neighbour whose crown reaches into it raises the reading: narrow the radius in a dense stand.
- An error about missing ground or no ground model under the click means there are no ground points there: run [Terrain](#ground).
- A scan not yet in map coordinates has no north; its lean bearing is an angle in the cloud's own frame.
- The list stays in the panel for the session: close it and open it again on the same dataset and it is there. It is not saved with the dataset: save the CSV. The centreline layer is separate: opening the panel again does not draw it again once you have removed it in [Layers](#layers).
- For a fuller diameter profile and volume of one stem, use [Stem taper](#taper).

See also: [Virtual caliper](#caliper) · [Stem taper](#taper) · [Stem centerlines](#centerline) · [Terrain](#ground) · [Layers](#layers)

<a id="stems"></a>

### Stems

*Measure a tree's stem as in the field: calipers at DBH, d6 or any height above the ground, a taper series, tree height and stem length, saved in branches.json.*

The **Stems** panel measures one tree's stem with virtual calipers: a thin section is cut across the stem, perpendicular to its own axis, and read with jaws (one reading, or two at right angles) that you can turn and drag by hand. Diameters are taken at a height above the ground: DBH at 1.3 m, d6 at 6 m, any height you type or click, or a whole taper series. It also gives the tree's height and the stem's length. Everything is saved in `branches.json` beside the dataset as you go.

It works on one segmented tree: isolate it in [Tree review](#review), or in Edit mode Shift+click the tree to make its id active and press <kbd>I</kbd>. Heights are above the classified ground when the dataset has one. Open the panel from the **MEASURE** group or **Tools ▶ Stems…**.

#### When to use it
- DBH and d6 for volume functions, read and checked by eye on each tree.
- A taper series up a sample tree.
- A sample tree's height and stem length.
- Re-measuring a tree whose automatic DBH looks wrong.

#### Step by step
1. Isolate the tree. The panel shows **1 · Stem of tree N** and its point count; ↻ reads the points again after more of the cloud has streamed in.
2. Choose the **Points** to measure on: **whole tree** (the search radius and stem tracking keep the branches out), **stem-labelled** (only points labelled stem, for example after [Tree Skeleton Transfer](#tst)) or **cut stem**.
3. For a cut stem, press **Lasso** (Edit mode with the lasso), draw around the stem's points and press **Cut stem from selection**. **Add selection to the stem** and **Remove selection** adjust it. Tick **also label the cut points stem (semantic 1)** to write the label into the cloud as well.
4. Under **2 · Diameter**, press **DBH 1.3 m** or **d6 6 m**, type a height and press **at … m**, or press **Pick height** and click the stem. The ground is found on the first measurement and shown on the **Ground** line.
5. Check the section drawing. **Direction** turns the jaws and **narrowest** turns them to where the section is narrowest; drag a jaw to set it by hand; **Move along the stem** by 2 or 10 mm up or down; **snap jaws** closes them on the points again.
6. Press **Save as DBH**, **Save as d6** or **Save as other**. A new DBH (or d6) turns the previous one into "other".
7. For a taper series, set **Taper series from** and **every** (m) and press **Read series**. Every height up to a metre below the top is read with the jaws closed on the points and saved as "other" at its height; heights without enough stem points are skipped and counted.
8. Under **3 · Height and length**: **Tree height** goes from the ground to the highest of the points measured on; **Follow the stem** walks from the foot along the points to the farthest one; **Click along the stem** lets you click points up it (**Pause** to turn the view). Save with **Save as tree height** or **Save as stem length**, or **Save as other**.
9. Export with **Stems CSV** or **Readings CSV**.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **cross** / **single** | Two readings at right angles and their mean, or one reading | cross |
| **Section thickness** | Thickness of the section, 5–100 mm | 20 mm |
| **Search radius** | How far from the stem axis points are taken, 50–1500 mm | 400 mm |
| **Ignore outermost** | Share of points let outside each jaw (loose bark, noise), 0–10 % | 0 % |
| **Taper series from** / **every** | Lowest height and step of the series | 0.5 m / 1 m |
| **Path cell** | Grid size of the path **Follow the stem** walks, 10–200 mm | 50 mm |

#### Where the ground is
Heights are measured above the classified ground (class 2) under the stem's foot. With no ground class they are above the stem's lowest point; the **Ground** line says which. Press **pick** and click the ground beside the stem to set it by hand; **auto** goes back. Classify the ground in [Terrain](#ground) for heights you can trust.

#### What you get
- Under the section: **d1**, **d2** and **Ø** (their mean) in mm, the circle-fit diameter, the **coverage** and the number of section points. Below 50 % coverage the stem was seen from one side: the reading across the seen side is sound, the one along it is not.
- **Saved on …**: every reading of this stem, sorted by height (its taper), with **show** to redraw that section, buttons to make a reading the DBH or d6, and ✕. A primary length shows as **LEN**, others as **L**.
- **Stems (n)**: every stem measured in the dataset, with DBH and d6 in cm and height (h) or length (L) in m. ✓ marks it done, ⌖ frames the camera on it, ✕ deletes the record (its points stay). With no tree isolated, click a row to work on that stem.
- `branches.json` in the dataset folder keeps every stem and reading with where and how it was taken (section centre, axis, thickness, jaw direction, height above ground), so each number can be traced and shown again. It is written on every change.
- **Stems CSV** (`stems.csv`): one row per stem with `tree_id`, `dbh_mm`, `d6_mm`, `length_m`, `height_m`, the number of readings and the note.
- **Readings CSV** (`stem-measurements.csv`): one row per reading with its `role` (dbh, d6, other), `value` in mm or m, `height_above_ground_m`, `d1_mm`, `d2_mm`, coverage, section points and position: the stem's taper.

#### Tips and pitfalls
- The CSVs give diameters in millimetres; the panel's list of stems gives them in centimetres.
- For a stem length, measure on **stem-labelled** or **cut stem** points: on the whole tree **Follow the stem** may run out along a branch.
- Stems share `branches.json` with the [Branches](#branches) panel. Importing the source data again rebuilds the dataset and removes the file.
- Labelling cut points as stem is an edit to the cloud: save it (<kbd>Ctrl+S</kbd>).

See also: [Branches](#branches) · [Tree review](#review) · [Virtual caliper](#caliper) · [Stem taper](#taper) · [Tree Skeleton Transfer](#tst) · [Measuring trees by hand and automatically](#workflow-measure-trees)

<a id="centerline"></a>

### Stem centerlines

*Trace the stem axis of every segmented tree as a 3D polyline with its length and lean, using the trunk part of a TreeQSM reconstruction.*

**Stem centerlines** traces the trunk of every segmented tree as a polyline through fitted circles, and reports each stem's length and lean. It runs only the trunk part of a TreeQSM reconstruction, without the branches, so it is much quicker than a full QSM. It needs the trees segmented ([Auto-segment](#segment) or by hand) and the ground classified ([Terrain](#ground)). Open it from the **MEASURE** group of the activity bar.

#### When to use it
- Leaning, curved or forked stems, where one DBH slice does not describe the stem.
- Finding the most leaning trees on a plot.
- A first look at how well the stems were segmented, before a full QSM.

#### Step by step
1. Segment the trees, classify the ground and save (<kbd>Ctrl+S</kbd>).
2. Leave the settings at their defaults for a first run.
3. Press **Run centreline extraction**. The button shows the progress. **Cancel** stops between trees and keeps those already fitted.
4. Each tree appears under **Trees (n)** with its stem length, number of nodes and lean, and its polyline is drawn in the view.
5. **CSV** saves `stem-centerlines.csv`. **Clear** removes the result and its layer.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **PatchDiam1** | Size of the cover patches the stem is built from, 2–20 cm. Smaller resolves finer stem detail at the cost of more patches and time. | 8 cm (TreeQSM's own default) |
| **Min tree points** | Trees with fewer points are skipped, 0–2000. 0 attempts every tree. | 0 |

#### What you get
- Per tree: the tree id, the stem length in m along the polyline, the number of nodes, and the **lean** in degrees (yellow from 5°, red from 10°).
- The CSV: `tree_id`, `length_m`, `lean_deg`, `n_nodes`.
- A layer "Stem centrelines" named after the dataset in [Layers](#layers), where it can be hidden, saved with the dataset or removed.

#### Tips and pitfalls
- "No tree yielded a centreline": the cloud carries no tree ids, or no tree had enough points above the ground.
- On a large plot the run takes minutes; the progress shows how far it is, and a stopped run keeps what it fitted.
- Raising **Min tree points** skips small and partly hidden trees instead of attempting them.
- The result stays in the panel for the session, also when you close the panel while a run is going: open it again on the same dataset to see the result or the progress. It is not saved with the dataset: save the CSV, or the layer in [Layers](#layers).

See also: [Auto-segment](#segment) · [Terrain](#ground) · [Click-to-measure-tree](#treehandle) · [Stem taper](#taper) · [Layers](#layers) · [Stem volume, biomass and carbon](#workflow-qsm-biomass)

<a id="taper"></a>

### Stem taper

*Click a stem to get its diameter profile from the stump upward, DBH, height and stem volume, and a log-bucking table by the assortments it shares with Stem bucking.*

**Stem taper** measures a stem's diameter at regular heights from the stump up, from one click: its taper curve, DBH read from the curve, height, stem volume, and how the stem would buck into log assortments (apteeraus) — the same assortments as [Stem bucking](#bucking). It needs the ground classified ([Terrain](#ground)). It does not need tree segmentation and never edits the cloud. Open it from the **MEASURE** group of the activity bar.

#### When to use it
- Stem volume and assortments of a sample tree.
- A taper curve to compare with a taper model.
- Checking a stem whose automatic DBH looks wrong.

#### Step by step
1. Set **Search radius**, **Section spacing** and **Stump height**.
2. Press **Pick a stem** and click a point on the stem.
3. The panel finds the ground under the click and fits a circle to a 10 cm slice every section spacing from the stump height upward. It follows the stem as it leans and drops a section whose centre jumps more than 40 cm, which is a branch caught instead of the stem.
4. Read the figures, the taper drawing and the **Bucking (apteeraus)** table.
5. To cut by other rules, open **Assortments** and change a class's lengths, minimum top diameter or price, add a class or remove one. The bucking table follows at once, without measuring again.
6. **Export CSV** saves `stem-taper.csv`. **Hide overlay** / **Show overlay** takes the fitted profile off the view and back. **Clear** drops the measurement, its overlay and its entry in the Report.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius** | Radius of the cylinder around the click that is read, 40–500 cm | 100 cm |
| **Section spacing** | Height between fitted sections, 10–100 cm | 30 cm |
| **Stump height** | Height of the lowest section above the ground, 0–100 cm; the bucking's first cut is here too | 10 cm |
| **Assortments** | The log classes, in priority order: **lengths (m)** separated by commas (taken when you leave the field or press Enter), **min top** diameter in cm and the price per m³. The same table as [Stem bucking](#bucking), saved for every project. | Sawlog, Pulpwood, Energy (see [Stem bucking](#bucking)) |

#### What you get
- **DBH** in cm, read from the profile at 1.3 m above the ground; **Height** in m, the highest point in the cylinder above the ground; **Stem volume** in m³ and litres, summed as truncated cones between the fitted sections; the number of **Sections** and **Points**.
- The taper drawing: the stem's outline from the profile.
- **Bucking (apteeraus)**: logs cut from the stump height upward by the rules of [Stem bucking](#bucking): at every cut the first class in the table whose minimum top diameter a log can meet, cut to its longest length that meets it, and never above the highest fitted section. With the defaults that is Sawlog (3.7–5.5 m, 16 cm top), then Pulpwood (2.7–5.0 m, 7 cm), then Energy (2.0–5.0 m, 5 cm). Each class shows its number of logs, volume and value in the currency set in Stem bucking, then **Total merchantable** with its value and **Stump + top / waste**: the stump below the first cut and the measured stem above the last.
- The CSV: one row per section with `hag_m` (height above ground), `z_m`, `diameter_cm`, `rmse_mm`, `coverage` and `n_points`; DBH, height and stem volume are repeated on every row.
- The measurement is passed to the [Report](#report) panel, and the profile is a layer in [Layers](#layers). The report's taper table has a column for every class of the table, under its name, a class you added included.

#### Tips and pitfalls
- The volume covers the stem up to the highest section that could be fitted, usually below the crown top.
- One stem at a time: a new click replaces the previous measurement.
- The assortments are one table with [Stem bucking](#bucking): a change in either panel shows in both, and it stays across restarts. For many trees at once, use Stem bucking.
- A taller neighbour inside the search radius raises the height: narrow the radius in a dense stand.
- The measurement stays in the panel for the session: close it and open it again on the same dataset and it is there, with its entry in the Report. It is not saved with the dataset: export the CSV to keep it.

See also: [Stem bucking](#bucking) · [One-click report](#report) · [Click-to-measure-tree](#treehandle) · [Stems](#stems) · [Terrain](#ground)

<a id="plotbound"></a>

### Plot boundary

*Set a circular or rectangular plot boundary, saved as plot.json, and get edge-corrected stems, basal area, Lorey's height and volume per hectare.*

The **Plot boundary** panel defines the plot that per-hectare figures are divided by: a circle (centre and radius) or a rectangle, in the dataset's coordinates. It saves the boundary beside the dataset as `plot.json`, where the [Report](#report), the [Thinning simulator](#thinning) and the [Inventory module](#inventory-module) read it, so they all use the same plot area. It also shows per-hectare statistics with an edge correction for trees on the boundary, and those three count the trees inside the boundary with the same edge correction.

The statistics come from the per-tree metrics, so the trees must be segmented ([Auto-segment](#segment)) and the ground classified ([Terrain](#ground)). Stem volume per hectare appears once a QSM has been computed for the dataset. When the panel opens it loads the per-tree metrics, which can take a few seconds on a large plot. Open it from the **MEASURE** group of the activity bar.

#### When to use it
- Before a report: without a boundary, per-hectare figures fall back to an area estimated from the trees.
- A fixed-radius field plot: give its centre and radius.
- Comparing edge-correction methods on the same plot.

#### Step by step
1. Choose **Circular** or **Rectangular**.
2. Circular: type **Centre X**, **Y** and **Radius (m)**, or press **Pick centre from cloud** and click the plot centre (the centre stake, say). **Auto-fit** centres a circle on the trees and reaches the farthest stem. The area in hectares updates as you type.
3. Rectangular: type **X min / max** and **Y min / max**, or press **Auto-fit from tree bbox**.
4. Press **Apply boundary** (auto-fit applies at once). ↗ flies the camera to the plot; **Clear** removes the boundary.
5. Choose **Edge corr** and read the statistics.
6. Optionally press **Clip 3D viewport to plot extent** to limit the view to the plot.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Plot** | Circular or Rectangular | Circular |
| **Radius (m)** | The circle's radius | 15 |
| **Edge corr** | **None**: in or out by stem centre. **Halfcount**: trees inside but within the buffer of the edge count 0.5. **Crown area**: each tree counts by the share of its crown inside the plot. | Crown area |
| **Buffer (m)** | Width of the halfcount band, 0.1–3 m | 1.0 |

#### What you get
- A plan view, north up: trees as dots sized by DBH, green when fully inside, yellow when counted in part, grey outside; the boundary dashed.
- **Plot area** in hectares, and how many trees are fully in, partial and out.
- **Stems / ha**: the sum of the trees' weights divided by the area. **Basal area / ha** in m²/ha. **Lorey's mean H**: the basal-area-weighted mean height in m, over the trees with both a diameter and a height. With a QSM, **Stem volume / ha** in m³/ha with its 95 % confidence interval.
- `plot.json` beside the dataset, written whenever you apply, auto-fit or clear.

#### Tips and pitfalls
- Coordinates are the dataset's. In a cloud that is not georeferenced, take the centre from the cloud with **Pick centre from cloud** rather than typing field GNSS coordinates.
- The edge correction is a preference, not part of `plot.json`: it stays as you set it, for every dataset and after a restart, and the Report, the Thinning simulator and the Inventory tab count boundary trees with it.
- Clipping a circular plot limits the view to the circle's bounding square, not the circle. The clip is an X/Y range in [Filters](#filters).
- Auto-fit gives a plot just large enough for the stems; a field plot's own radius is usually the better choice.
- Crown area falls back to the stem centre for a tree with no crown area.

See also: [One-click report](#report) · [Thinning simulator](#thinning) · [The Inventory tab](#inventory-module) · [Density metrics](#density) · [The Metrics tab](#metrics-module) · [Filters](#filters)

## Quality, metrics and reports

<a id="qc"></a>

### QC flags

*Flags the trees whose measurements look wrong (missing DBH, fused or fragmented crowns, odd slenderness, outliers) so you know which trees to fix first.*

The **QC — flags** panel checks every segmented tree against the rest of the plot and lists the ones that look suspect: a stem with no diameter fit, two trees fused into one, a fragment of a crown, a diameter that does not fit the tree's height. Each row says which check fired, why, and what to do. Clicking a row isolates that tree in the view so you can fix it on the spot in [Tree review](#review).

It needs segmented trees ([Auto-segment](#segment)) and classified ground ([Terrain](#ground)), because height and DBH are measured above the ground surface; DBH is fitted over 1.2–1.4 m above ground. The four QSM checks appear only after a QSM has been computed in the [Metrics module](#metrics-module). The panel only reads: it never changes the cloud.

#### When to use it
- Straight after segmentation, to find the trees that need merging or splitting.
- After a QSM run, to find stems the scans saw from one side only.
- Before a report or an export, as a last check that every tree has a sensible DBH and height.

#### Step by step
1. Open **QC — flag suspect trees** in the **ANALYSE** group of the left bar.
2. Click **Compute metrics**. This measures every tree (height, DBH, crown) in one pass over the cloud, and saves your edits first. If another panel has already measured this cloud, the flags appear at once.
3. Read the summary line, for example *12/15 flags on 9 of 240 trees*: flags shown / all flags, on how many distinct trees.
4. Narrow the list with the severity chips (**critical**, **warn**, **info**; info is hidden at first) and the check chips (one per kind of flag, with its count; **all checks** shows them all again).
5. Choose **sort**: **severity** puts the worst first, to triage the plot; **tree** keeps a tree's flags together, to fix one tree at a time.
6. Click a row: the tree is isolated, made the active tree and framed in the view. Fix it, save (<kbd>Ctrl+S</kbd>), then click **Re-run metrics**.
7. Click **Show on trees** to colour every tree in the view by its worst flag: red critical, amber warning, blue info, green none.

#### The checks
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
| **QSM coverage** | warning | The QSM saw less than 50 % of the stem's circumference. | Add a scan position on the missing side; see [Rescan advisor](#rescan). |
| **QSM gaps** | warning | Fewer than half of the stem's slices could be fitted. | The volume interval will be wide; consider rescanning. |
| **QSM volume** | warning | Stem volume more than 4 robust σ above the plot median. | Probably a slice radius that ran away on a branch, a neighbour or noise. Click the tree's row in the Metrics tab to see its taper, fix the segmentation if a neighbour is in it, and re-run the QSM; a higher **Min points / slice** or a larger **Slice height** gives each slice more points. |

#### What you get
- The list itself, and the same flags as badges in [Tree review](#review).
- **CSV** saves `qc-flags.csv` with `tree_id, check, severity, reason, hint` for every flag, whatever the chips hide.
- **Show on trees** switches the [Display](#display) colour mode to *Tree metrics* with *QC flag*.

#### Tips and pitfalls
- A yellow note saying the metrics no longer match the cloud means trees were merged, split or re-segmented since they were measured: the ids in the list may point at other trees. Click **Re-run metrics**.
- **↻** re-reads the tree list and the QSM from disk without measuring again; it is what lets the panel notice that the metrics are out of date.
- A row that is dimmed has no known position; step to that id in Tree review instead.
- Closing the panel forgets its list; reopening shows it again only if the metrics are still valid.

See also: [Tree review](#review) · [Auto-segment](#segment) · [The Metrics tab](#metrics-module) · [Rescan advisor](#rescan) · [Display](#display)

<a id="pointqc"></a>

### Point QC

*Labels every point of every tree as kept, or removed for reflectance, as an outlier or as moved by wind, in a point_quality column you can colour, filter and export.*

**Point QC** checks the points of each segmented tree in three stages and writes the verdict for every point into a new column, `point_quality`. Nothing is deleted.

1. **Reflectance**: a return whose reflectance is outside the expected band is not wood or leaf, but a glint, a wet surface or a partial hit.
2. **Outlier**: a point with too few neighbours close by is a stray: multipath, a bird, rain or an edge return.
3. **Wind**: a branch that moved between scans appears in one scan only. A point whose neighbourhood holds too few points from other scan positions was measured while the tree moved.

Each stage looks only at the points the previous one kept. The search radii and the number of other scans required change with height inside each tree, because a crown is sparser than a stem and moves more.

It needs segmented trees; a cloud with no tree ids is taken as one tree. Classified ground ([Terrain](#ground)) is recommended: without it heights are measured from each tree's lowest point, and the result says so. The wind stage needs a scan-position id on every point, such as `point_source_id`; tick it under the extra columns when importing (see [Opening data](#opening-data)).

#### Step by step
1. Save your edits (<kbd>Ctrl+S</kbd>): the run works on the dataset as saved.
2. Open **Point QC — reflectance / outlier / wind** in the **ANALYSE** group.
3. Check the reflectance band and column, and choose the outlier method. Leave the rest at the defaults for a first run.
4. To try a few trees first, type their ids in **tree ids** (spaces or commas between them) and untick **write the point_quality column** for a report-only run.
5. Click **Run point QC**. **Cancel** stops it; nothing is written until the end.
6. Read the result and any notes. With the column written, colour the cloud by `point_quality` in [Display](#display), or keep a range of it in [Filters](#filters).

#### Settings
| Group | Setting | What it does | Default |
|---|---|---|---|
| Reflectance | **min**, **max** | The band to keep, in the column's units (dB for a reflectance column). | −20, 5 |
| Reflectance | **column** | Column holding reflectance. Blank: a column named `reflectance` (or `reflectance_db`, `refl`, `reflectivity`, `scalar_reflectance`), else intensity (0–65535). | blank |
| Outlier | **radius** or **density (kNN)** | Radius: a point with fewer than **min neighbours** within the radius is an outlier. Density: a point whose mean distance to its **k** nearest neighbours is more than **std ×** standard deviations above the tree's average is an outlier. | radius |
| Outlier | **r low (m)**, **r high (m)**, **min neighbours** | Radius low and high in the tree, and the neighbours required. | 0.04, 0.12, 3 |
| Outlier | **k**, **std ×** | For the density method. | 8, 3.0 |
| Wind | **r low (m)**, **r high (m)** | Neighbourhood radius low and high in the tree. | 0.03, 0.10 |
| Wind | **other scans low**, **other scans high** | How many other scan positions must have points in the neighbourhood, low and high in the tree. | 2, 1 |
| Wind | **scan-id column** | Column with the scan-position id. Blank: `point_source_id`, `pointcloud_id`, `scan_id` or `pointsourceid` if present. | blank |
| Height ramp | **h low**, **h high** | Where the ramp starts and ends, as fractions of each tree's own height (0 its lowest point, 1 its top). Below **h low** the low values apply, above **h high** the high values, linearly between. | 0.60, 0.75 |
| Height ramp | **strata** | The tree is cut into this many height bands; each band uses the ramp value at its middle. | 5 |
| Scope | **min points / tree** | Trees with fewer points are not evaluated. | 50 |
| Scope | **DTM cell (m)** | Cell size of the ground surface used for heights. | 0.5 |
| Scope | **tree ids** | Trees to process; blank means all. | blank |
| Scope | **write the point_quality column** | Off: report only, the dataset is not touched. | on |

**Reset** puts every field back to its default.

#### What you get
- The `point_quality` column: **1** kept, **2** reflectance, **3** outlier, **4** wind, **0** not evaluated (no tree id, deleted, or a tree below the size floor).
- A summary: trees and points evaluated; kept, reflectance, outlier and wind counts with their share of the evaluated points; how many were not evaluated; what was evaluated; and which columns the reflectance and scan ids came from.
- Notes when something limited the run: no ground, a dB-looking band tested against intensity, or no scan id (the wind stage did not run; the other two did).
- **By height decile (top first)**: kept points, outliers and wind points for each tenth of tree height. Outliers piling up in the top deciles mean the crown radius (**r high**) is too tight.
- **Remove the point_quality column** takes the column out of the dataset again. The labels are gone for good.

#### Tips and pitfalls
- A run limited to **tree ids** rewrites only those trees' points; every other point keeps the label an earlier run gave it. So a large dataset can be done a few trees at a time. A run with **tree ids** blank rewrites the whole column.
- If the note says the band looks like dB but intensity was used, almost every point falls outside it. Import the reflectance column, or set the band in intensity units.
- The wind stage only acts on trees that more than one scan position saw.

See also: [Display](#display) · [Filters](#filters) · [Opening data](#opening-data) · [Terrain](#ground) · [Auto-segment](#segment)

<a id="rescan"></a>

### Rescan advisor

*A plan view of how well the scans saw each stem, and where one more scan position would cover the most poorly seen trees, exported as CSV or GPX.*

The **Rescan advisor** answers two questions while you can still go back to the plot: which trees did the scans see poorly, and where should the next scanner position go? It draws a top-down map of the plot with every tree coloured by how much of its stem's circumference the scans covered, arrows pointing to the side each poorly seen stem was not seen from, and numbered suggested scan positions.

It reads the QSM, so first compute one in the [Metrics module](#metrics-module) (**Compute QSM**). The QSM divides each stem slice into twelve 30° sectors around the stem and notes which sectors hold points. A tree's **confidence** is the share of sectors seen, averaged up the stem with the thicker slices counting more: 100 % means seen all round.

#### When to use it
- In the field, before packing up, to decide whether one more scan is worth it and where.
- In the office, to see why some trees have wide volume intervals or *QSM coverage* flags in [QC](#qc).

#### Step by step
1. Compute the QSM, then open **Rescan advisor — coverage heatmap** in the **ANALYSE** group. If the panel was already open, click **Refresh**.
2. Read the summary line: number of trees, **mean conf** (mean coverage) and how many trees are **shadowed**.
3. Move **Shadow <** to set which trees count as shadowed, and **Cluster radius** to set how close suggestions must be to merge.
4. Read the green numbered crosshairs on the map; the small **+N** beside each is how many shadowed trees it would relight. The list under **Suggested next scan positions** gives their coordinates.
5. Click a tree dot on the map, or a row under **Worst-covered trees**, to isolate that tree in the view.
6. Save the positions with **CSV**, or choose the coordinate system and click **GPX**.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Shadow <** | Trees with coverage below this are shadowed (a tree exactly at it is not): they get an arrow and propose a scan position. 30–95 %. | 70 % |
| **Cluster radius** | Proposed positions closer than this are merged into one. 1–10 m. | 3.0 m |
| **shadow arrows** | Draw the arrows. | on |
| **rescan spots** | Draw the suggested positions. | on |
| GPX coordinate system | The system the cloud's coordinates are in: the one recorded for the dataset, ETRS-TM35FIN (EPSG:3067), or a UTM zone (1–60, N or S). | the recorded one, else **not set** |

#### What you get
- **Map**: north up, with a scale bar. Dots run from red (low coverage) through yellow (50 %) to green (seen all round); bigger dots are thicker trees. The yellow arrow points from a shadowed tree towards its widest run of unseen sectors; a longer arrow means a wider gap.
- **Suggested positions**: each shadowed tree proposes a point a few metres out on its unseen side (18 % of the plot's diagonal, between 2 and 8 m); proposals within the cluster radius are merged into their average. Positions that relight the most trees come first.
- **Worst-covered trees**: up to 20 shadowed trees, worst first, with coverage, DBH and the width of the gap in degrees.
- `rescan-positions.csv`: first the positions (`idx, x, y, trees_relit`), then a blank line and every shadowed tree (`tree_id, x, y, confidence, shadow_azimuth_deg, gap_width_deg`). Coordinates are in the cloud's own system, not GPS. The azimuth is in degrees counter-clockwise from the +X (east) axis, not a compass bearing.
- `rescan-positions.gpx`: one waypoint per position, named *Scan 1*, *Scan 2* and so on, in WGS84 latitude and longitude, for a handheld GPS or a phone.

#### Tips and pitfalls
- **GPX** stays disabled until a coordinate system is chosen. The program cannot detect it, and the wrong one puts the waypoints far from the plot. Record the dataset's system in [Layers](#layers) and it is picked automatically.
- With an older QSM the per-sector data is missing: the colours still work, but arrows and positions need the QSM computed again.
- Coverage says how much of the circumference was seen, not how densely. A suggestion is a starting point: check the sight lines on site.

See also: [The Metrics tab](#metrics-module) · [QC flags](#qc) · [Layers](#layers) · [Stem volume, biomass and carbon](#workflow-qsm-biomass)

<a id="validation"></a>

### Field validation

*Compares the DBH and height the program measured with your own caliper and hypsometer readings, tree by tree, and reports bias, RMSE and R².*

The **Field validation** panel checks the program's measurements against trees you measured in the field. Load a table of field trees with their positions; the panel pairs each field tree with a segmented tree and reports how far the two disagree, for DBH and for height, with a scatter plot.

It needs segmented trees with per-tree metrics, which need classified ground. When the panel opens it uses metrics another panel has already measured, or measures the trees itself; if there are none, click **Compute metrics**. The diameter compared is the best one available: the RANSAC diameter where **Refine DBH (RANSAC)** has been run in the [Metrics module](#metrics-module), otherwise the circle fitted over 1.2–1.4 m above ground.

#### The field file
- A text table (`.csv`, `.txt` or `.tsv`), one tree per row. The separator (semicolon, tab, comma or space), a header row and a decimal comma are detected.
- **X** and **Y** are required, in the same projected coordinate system as the cloud (for example UTM or ETRS-TM35FIN), not latitude and longitude.
- **DBH** in centimetres and **Height** in metres are optional; so are **Species** and a **Field id**. A 0 or an empty cell means "not measured" and is left out.
- Columns are matched by name where possible: `x`, `easting`, `gps_x`; `y`, `northing`, `gps_y`; `dbh`, `diameter`, `d13`, `d_cm`, `lapimitta`; `height`, `h`, `pituus`; `species`, `puulaji`; `id`, `tree`, `puunumero`.

For example, a header `id;x;y;dbh;height` and a row `12;385120,4;6672301,9;24,7;18,2`.

#### Step by step
1. Open **Field-data validation** in the **ANALYSE** group.
2. Click **Load field CSV…** and pick the file. The line above the dropdowns shows the row count, the separator, whether a header was found and whether a decimal comma was detected.
3. Check the dropdowns: **X (easting)**, **Y (northing)**, **DBH (cm)**, **Height (m)**, **Species**, **Field id**.
4. Set **Search radius**: how far apart a field tree and a segmented tree may stand and still be paired (0.5–6 m, default 2 m).
5. Read the match line: *matched*, *field unmatched* (no tree within the radius) and *not claimed* (segmented trees with no field partner).
6. Switch between **DBH** and **Height** to see each one's figures and scatter plot.
7. Click **CSV** to save the pairs.

#### How trees are paired
Each field tree gets at most one segmented tree and the other way round, by the position of the stem base. Of all pairs closer than the search radius, the panel takes the combination with the smallest total distance, so one tree cannot take a partner another tree needed.

#### What the numbers mean
| Figure | Meaning |
|---|---|
| **Bias** | Mean of (program − caliper). Positive means the program overestimates. In cm for DBH, m for height. |
| **RMSE** | Root mean square of the differences about the 1:1 line; it includes the bias. |
| **R²** | Share of the variation explained by the fitted line; 1 is all of it. |
| **Linear fit** | Program ≈ slope × caliper + intercept. Slope 1 and intercept 0 is perfect agreement. |
| **Pairs** | Matched trees measured on both sides: the trees every figure rests on. |

A yellow note counts matched pairs left out because one side had no usable value. The scatter plot puts the field value across and the program's up — DBH in centimetres, height in metres — with the dashed 1:1 line and the green fitted line. Below it are up to 50 unmatched field rows.

#### What you get
- `field-validation.csv`: one row per matched pair, then one per unmatched field tree: `field_id, field_x, field_y, caliper_dbh_cm, pointcloudlabeler_dbh_cm, dbh_diff_cm, hyp_height_m, pointcloudlabeler_height_m, height_diff_m, match_distance_m, status` (`matched` or `unmatched`).
- The DBH figures go into the [report](#report) as its field-validation section, until you open another dataset.

#### Tips and pitfalls
- Many unmatched trees usually means the coordinates are in another system or shifted. Compare a few positions in the view before widening the radius.
- Keep the radius below the usual distance between neighbouring trees, or neighbours get paired.
- Closing the panel forgets the loaded file.

See also: [The Metrics tab](#metrics-module) · [One-click report](#report) · [QC flags](#qc) · [File formats](#file-formats) · [From trees to an inventory report](#workflow-inventory-report)

<a id="density"></a>

### Density metrics

*Height statistics of the returns above ground (mean, percentiles, canopy cover, return density) for the whole plot and as rasters, plus Lorey's mean height and dominant height.*

The **Density metrics** panel computes the classical area-based forestry metrics of the point cloud: how the heights of the returns above the ground are spread, how dense the returns are, and how much of the ground the canopy covers. It gives one summary for the whole plot, and the same statistics as twelve raster maps.

It needs classified ground, because every height is measured above a ground surface built from the ground points: run [Terrain](#ground) first. Trees need not be segmented; when they are, the panel adds Lorey's mean height, dominant height and the plot's basal area from the per-tree metrics.

#### When to use it
- To feed area-based (ABA) models or compare plots with lidR-style metrics.
- To map canopy height, gaps and canopy cover across a plot.

#### Step by step
1. Open **Forestry density metrics** in the **ANALYSE** group.
2. Set **Cell size (m)**, **Min height (m)** and **Canopy threshold (m)**.
3. Click **Compute density metrics**. **Cancel** stops the run; nothing is written until the end.
4. Read the **Plot summary**, and click **Export CSV** to save it.
5. Open [Layers](#layers): the twelve rasters are listed there, hidden. Switch one on to colour the ground by it.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Cell size (m)** | Size of a raster cell, 0.5–10 m. | 2.00 |
| **Min height (m)** | Returns lower than this above the ground are left out, 0–3 m. Ground points are always left out. | 0.20 |
| **Canopy threshold (m)** | Height above ground that counts as canopy, for canopy cover, 0.5–10 m. | 2.00 |

#### What the numbers mean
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

#### What you get
- A `density` folder inside the dataset's folder with each raster as an ASCII grid (`.asc`) and a GeoTIFF (`.tif`): `height_mean`, `height_sd`, `height_cv`, `height_skew`, `height_kurt`, `height_p25`, `height_p50`, `height_p75`, `height_p90`, `height_p95`, `density` and `canopy_cover`. A new run overwrites them.
- `density_metrics.csv` from **Export CSV**: `metric, value, unit` rows for the settings, every plot figure and, when available, the per-tree figures.

#### Tips and pitfalls
- The per-tree part measures the trees when the panel opens, unless another panel already has; on a large cloud this takes a while.
- Small cells hold few returns each, which makes the per-cell skewness, kurtosis and top percentiles noisy.
- The plot summary stays when you close the panel, until you open another dataset, and the [report](#report) takes it from here; a later **Run density now** in the report replaces it there.

See also: [Terrain](#ground) · [Layers](#layers) · [One-click report](#report) · [Plot boundary](#plotbound) · [The Metrics tab](#metrics-module)

<a id="bucking"></a>

### Stem bucking

*Cuts each modelled stem into sawlogs, pulpwood and energy wood by your own lengths, top diameters and prices, and totals the volume and value for the plot.*

The **Stem bucking** panel simulates how a harvester would cut each tree into logs (apteeraus). Starting at the stump it takes the first assortment in the list whose minimum top diameter a log can meet, cuts the longest allowed length that meets it, and moves up the stem. You get the volume and value of every assortment for each tree and for the plot.

It reads the stem taper from the QSM, so compute a QSM first in the [Metrics module](#metrics-module). Logs are cut only where the QSM actually fitted the stem. Under a closed canopy the upper stem is often unseen, and nothing is sold from there.

#### When to use it
- To estimate the timber value of a plot, or of single trees.
- To try another market's assortments or prices.

#### Step by step
1. Compute the QSM, then open **Stem bucking (log assortments)** in the **ANALYSE** group.
2. Set **Stump height (m)** and the **Currency**.
3. Edit the assortment table to match your market. The results update as you type.
4. Read **Plot totals**.
5. Click a tree under **Per tree — sorted by revenue** to see its stem profile and isolate it in the view.
6. Click **Export CSV** to save the per-tree results.

#### Settings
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

The order of the rows is the priority. **+ Add class** adds a row at the end (*Custom*, 5 cm, 3.0 m, 10 per m³); **✕** removes a row; **Reset to Nordic defaults** restores the table. The table and the stump height are saved as preferences, for every project: they stay when the panel closes and after a restart. [Stem taper](#taper) cuts its stem with the same table, and a change in either panel shows in both. The tree you picked in the list also stays picked while the panel is closed.

#### What you get
- **Plot totals**: number of trees, the **measured stem** volume (the QSM's stem volume) and the **logged** volume in m³; a coloured bar and one row per assortment with its volume, share of the measured stem and revenue; **Waste**, the stump plus the measured stem above the last cut; and **Total revenue**.
- A yellow note counts stems fitted to less than 80 % of the tree's height. Their upper logs are missing, so their volume and value are too low.
- **Stem profile** of the selected tree: the measured outline, the logs as coloured bands with their lengths, and the stump as a dashed line. The line below gives the number of logs, the height, how high the stem was fitted, the revenue and the waste in litres.
- `bucking.csv`: one row per tree with `tree_id, height_m, measured_top_m, stem_volume_m3`, each assortment's volume and revenue (`saw_m3`, `pulp_m3`, `energy_m3` and so on), `stump_m3, residue_m3, waste_m3` and the total revenue. Revenue columns end in the currency's letters when it is written in letters (`saw_revenue_` and then, say, `sek`), or are just `revenue` when it is a symbol.

#### Tips and pitfalls
- Logs, stump and waste are measured on the same taper as the QSM's stem volume, so they add up to it.
- The cutting is greedy, from the stump up with the most valuable assortment first, like a harvester without an optimiser; it does not search for the most valuable cutting pattern. Branch wood is not included.
- For one stem measured by hand, see [Stem taper](#taper), which cuts it with this same table.

See also: [The Metrics tab](#metrics-module) · [Thinning simulator](#thinning) · [Stem taper](#taper) · [One-click report](#report) · [Stem volume, biomass and carbon](#workflow-qsm-biomass)

<a id="thinning"></a>

### Thinning simulator

*Lays out strip roads and picks the trees to remove until the stand reaches your target basal area, with removed volume, an estimated revenue and a harvest list.*

The **Thinning simulator** (harvennus) plans a thinning of the plot. You set the basal area to leave and the strip-road layout; the panel removes the trees standing in the roads, then picks more trees within the harvester's boom reach, in the order your strategy gives, until the target is met. Nothing in the cloud is changed: it is a plan to look at and export.

It needs segmented trees with per-tree metrics (position and DBH; heights need classified ground). When the panel opens it uses metrics another panel has already measured, or measures the trees itself; if there are none, click **Compute per-tree metrics**. Optional: a QSM from the [Metrics module](#metrics-module) gives measured volumes and adds taper reversals to the stem-quality term, species set in [Tree review](#review) give species-specific volumes, and a plot drawn in [Plot boundary](#plotbound) gives an exact plot area and limits the plan to the trees inside it.

#### Step by step
1. Open **Thinning simulator (harvennus)** in the **ANALYSE** group.
2. Set **Target BA (m²/ha)**, the basal area to leave standing.
3. Check **Plot area (ha)**. With **auto** ticked it is the defined plot boundary, or else the rectangle around the trees; the note beside it says which. With the boundary, trees outside it are left out of the plan and trees on its edge count toward the basal area with the edge correction set in [Plot boundary](#plotbound). Untick **auto** to type your own area; every tree then counts whole.
4. Choose a **Strategy**, set the **Price** and the **Species (default)**.
5. Under **Strip roads (ajourat)**, set the heading, spacing, width and boom reach.
6. Read the plan view and the figures. Click a tree on the plan, or in the **Removed** list, to isolate it in the view.
7. Click **Export removed CSV** for the harvest list.

#### Settings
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

##### Strategies
Every tree in reach gets a score, and the highest scores are removed first:
- **Low thinning — small + suppressed out**: 70 % small diameter, 30 % stem quality.
- **Quality — defective stems first (lean, taper)**: 80 % stem quality, 20 % small diameter.
- **Mixed — quality + small (50/50)**: half each.
- **High thinning — large overstorey out**: 70 % large diameter, 30 % stem quality.

"Stem quality" is the stem defects the program measures: a **lean** beyond 5° from vertical (from the per-tree metrics; a full defect from 10°), and, with a QSM, a **taper reversal** — the stem thickening upward, as at a fork, a burl or a heavy whorl. The worse of the two counts. How well the scans saw a stem is not a defect and is not scored. It is not a grading of the wood either: rot, sweep and branchiness are not measured. With neither a lean nor a QSM on any tree, its share goes to the diameter term, and the panel says so.

#### What you get
- **Plan view**: roads as yellow bands with dashed centrelines, and the trees coloured **in road** (red), **selected** (light red), **keep** (green) and **unreachable** (grey, beyond boom reach). Bigger dots are thicker trees.
- **Basal area (m²/ha)** before, after and removed; **Trees** before, after and removed, split into in roads, selected and unreachable.
- **Volume** removed in m³, with where it came from: measured by the QSM, the national volume function, or a form factor (basal area × height × 0.5).
- **Revenue (est.)**: removed volume × price.
- The **Removed** list, largest DBH first (up to 200 shown; the CSV has all).
- `thinning-removed.csv`: `tree_id`, `reason` (`road` or `selected`), `x, y, dbh_cm, height_m, ba_m2, volume_m3`, `volume_source` (`qsm`, `laasasenaho`, `formFactor` or `none`) and `confidence` (QSM coverage, 0–1).

#### Tips and pitfalls
- Trees without a DBH fit have no basal area: they are in none of the figures and not in the harvest list. A yellow note counts them; fix them with [QC flags](#qc) or **Refine DBH (RANSAC)**.
- *Target not reached* means every tree in reach is already selected: lower the road spacing, raise the boom reach or relax the target.
- Without a plot boundary every tree in the cloud counts toward the basal area. If the cloud reaches beyond the plot, set the boundary in [Plot boundary](#plotbound), or crop the cloud ([Subset](#subset)).
- The same inputs always give the same plan. For a value split by assortment, see [Stem bucking](#bucking).

See also: [Stem bucking](#bucking) · [Plot boundary](#plotbound) · [Tree review](#review) · [The Metrics tab](#metrics-module) · [QC flags](#qc)

<a id="report"></a>

### One-click report

*Collects what has been measured for the dataset into one self-contained HTML report (tables, charts and methods) that opens in any browser and prints to PDF.*

The **Report** panel gathers what the other panels have computed for the open dataset and writes it as a single `.html` file: headline figures, distributions, a plot map, a per-tree table, and a methods section with references and the program version. Every chart is drawn inside the file, so it looks the same on any computer, and you can print it to PDF from a web browser.

Only per-tree metrics are required (segmented trees and classified ground); the panel measures the trees when it opens if no other panel has. Every other section appears only when its analysis has been run.

#### Step by step
1. Open **One-click report (HTML / PDF)** in the **ANALYSE** group. *Gathering analytics* shows while it loads.
2. Fill in **Project name** (taken from the dataset name) and, if you like, a **Description** such as the location and date.
3. Check **Plot area (ha)**. With **auto** ticked it is the defined plot boundary, or else the rectangle around the trees; the note says which. Untick **auto** to type your own. The line below it says which trees the per-hectare figures count.
4. Choose the **Fallback species** and set the **Unit price** and currency.
5. Look at **Report sections**: a filled dot means the section will be in the report, and the note says what is missing. Density metrics are the last run of the [Density metrics](#density) panel on this dataset; with none, click **Run density now (DTM required)**.
6. Click **Download report** and choose where to save it; the file is named after the project, `<project name>-report.html`. **Open preview** shows the same report inside the program; **Close** or Esc closes it, and its **Download report** saves it.
7. For a PDF, open the file in a web browser and print it to PDF.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Project name** | Title on the cover and in the file name. | dataset name |
| **Description** | One or two short lines under the title. | empty |
| **Plot area (ha)**, **auto** | The area every per-hectare figure divides by. | auto |
| **Fallback species** | Wood density for trees with no species set in [Tree review](#review); the line below shows its basic density (kg/m³) and carbon fraction. **Custom density (set in Metrics)** uses your own figure. Shared with the Metrics module. | as in Metrics |
| **Unit price** | One mixed-grade price per m³ for the revenue line; the currency is shared with Stem bucking and the Thinning simulator. | 35 |
| **Run density now** | Computes density metrics with 2 m cells, 0.2 m minimum height and a 2 m canopy threshold. | — |

#### What the report contains
- **Cover**: project name, date, the coordinate system (the one recorded for the dataset, else the project's, else *not set*) and description.
- **Plot at a glance**: stems per hectare, mean DBH ± SD, Lorey's mean height and dominant height (the mean height of the 100 thickest trees per hectare), basal area per hectare and in total; then the plot area and where it came from, which trees the per-hectare figures count, tree counts, median DBH (and how many diameters come from the RANSAC stem fit), mean height and mean crown area.
- **Volume · biomass · carbon** (with a QSM): stem volume per hectare with its 95 % interval, mean QSM coverage, above-stump biomass and CO₂-equivalent per hectare with 95 % intervals, and the species mix, including how many trees used the fallback density.
- **Revenue estimate** (with a QSM): the unit price × stem volume per hectare. Branch wood is not priced.
- **Field-data validation**: matched stems, DBH bias, RMSE and R² from [Field validation](#validation).
- **Tree growth** and **M3C2 surface change**, from the [Tree growth](#growth) and [M3C2](#m3c2) panels.
- **Point-cloud density metrics**, from the Density metrics panel or **Run density now**.
- **Distributions**: DBH and height histograms and a DBH × height scatter plot.
- **Plot map** of the trees.
- **Per-tree** table of 50 trees: by stem volume with a QSM (DBH, height, volume, 95 % interval, coverage), else by DBH (DBH, height, basal area, crown area).
- **Stem taper measurements** from the [Stem taper](#taper) panel: DBH, height and stem volume, and the volume in every assortment class of the shared table.
- **Methodology**: the methods and references behind the figures.

#### Tips and pitfalls
- The report reads results; it does not compute them. Run the QSM and the other analyses first.
- Field validation, Tree growth, M3C2 and Stem taper hand their results to the report only while the dataset stays open; opening another dataset withdraws them. Tree growth and Stem taper keep their results for the session and hand them over again when you open their panel on the dataset again; run the others again.
- A density run in the [Density metrics](#density) panel is picked up while the dataset stays open; a later run there, or **Run density now** here, replaces it.
- With the plot area from a boundary, the per-hectare figures (stems, basal area, stem volume, biomass, CO₂, revenue) count the trees inside it with the edge correction chosen in [Plot boundary](#plotbound) — the figures that panel shows. Without a boundary, or with an area you typed, every segmented tree is divided by the area, and the report says so: if the cloud reaches beyond the plot, set a boundary or crop the cloud first ([Subset](#subset)).
- **↻** reloads the results, for example after a new QSM run.

See also: [The Metrics tab](#metrics-module) · [Field validation](#validation) · [Density metrics](#density) · [Plot boundary](#plotbound) · [From trees to an inventory report](#workflow-inventory-report) · [Command line and automation](#command-line)

## Two clouds

<a id="register"></a>

### Cloud registration

*Put two clouds of one plot on each other: match one cloud's tree skeletons to the other's stems and crowns, then move it by a lossless georeference shift.*

Two scans of one plot (a terrestrial plot and an airborne flight over it, or two years of terrestrial scans) are often georeferenced with different instruments and can stand metres apart, tens of metres when a plot centre came from a handheld GNSS under the canopy. Every tool that pairs two clouds ([Tree Skeleton Transfer](#tst), [Tree growth](#growth), [M3C2](#m3c2), the [ALS ↔ TLS join](#crosssensor)) assumes they sit on each other, and none can tell a misregistration from real change. **Cloud registration** measures the horizontal offset and removes it.

It matches the **reference** cloud's tree skeletons to the **target** cloud's stems and crown tops. The reference is taken to be right; the target is the one that moves. You need:
- two datasets of the same plot in one project;
- skeletons of the reference, built in [Tree Skeleton Transfer](#tst), step 1 (which needs the reference's trees segmented);
- a ground classification (class 2) on the target, whose trees are read as height above the ground ([Terrain](#ground)).

Open it from the **COMPARE** group of the activity bar or **Tools ▶ Cloud Registration…**.

#### When to use it
- Before any two-cloud tool, when the two do not sit on each other.
- To fix a plot whose position came from a handheld GNSS.
- To move a cloud by a known offset, losslessly.

#### Step by step
1. **1. Reference and target**: choose the **Reference** (the cloud with skeletons; the list shows how many each dataset has) and the **Target** (the cloud that is off). When the reference has no skeletons, **Open TST** takes you to build them.
2. **2. Measure**: set **Search radius (m)** and **allow a small rotation**, then press **Measure**. The run reads the skeletons and the target, votes for the shift and refines it tree by tree. **Cancel** stops it; the result is written only at the end. Nothing moves yet.
3. Read the result. It is stored beside the target as `skeleton_alignment.json`.
4. **3. Check**: with **through the alignment** ticked, open the target and press **Show skeletons on the target**: the skeletons should stand on its stems. **Compare side by side** shows both clouds under one camera. **Hide** takes the skeletons off.
5. **4. Apply**: press the move button, which names the target and the shift. The target's georeference moves by the inverse of the measured offset. No point is rewritten, so it is lossless and immediate. The open cloud's edits are saved first, and it reopens in its new place.
6. **Undo the move** shifts it back. **Forget** deletes the stored measurement; the target stays where it is.
7. Already know the offset (from a GNSS log or a survey)? Type **By hand: east (m)** and **north (m)** and press **Move by hand**.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius (m)** | How far the skeletons may have to move to reach the target's trees, 2–300 m. 30 m covers a plot centre from a handheld GNSS. | 30 |
| **allow a small rotation** | Also look for a rotation of up to ±3°, in quarter-degree steps, and refine it. Off: translation only. | On |
| **through the alignment** | Draw the skeletons where the measurement puts them. Off: where they were built, which shows the offset itself. | On |

#### What you get
- **Target is off by**: east, north and the total, in metres.
- **Rotation** in degrees, and what it amounts to at the plot's edge in cm.
- **Stems matched after the fit**, and the **RMSE of the matched stems** in cm.
- **Confidence**: "unambiguous", "likely — check it in Compare first", or "a guess — check it before moving anything".
- **Coarse vote → fine fit**: how far the refinement moved from the first vote.
- After a move, the shift is recorded in the target's metadata, and the panel says how far it has moved in total since import.

#### Tips and pitfalls
- The shift is horizontal. Heights are matched by each cloud's own ground where the tools need them.
- A georeference shift cannot rotate. A measured rotation is not applied to the target; the panel shows how many centimetres it amounts to at the plot's edge. It stays in the stored measurement, and [Tree Skeleton Transfer](#tst) takes the skeletons through it, in its transfer and its Compare. For a full fit with rotation and tilt, follow with [Fine registration](#finereg).
- A move is undone by the opposite shift, so moving is safe to try.
- When one cloud is in elevation and the other normalised to height above ground, the Compare aligns their heights for the check.

See also: [Fine registration](#finereg) · [Tree Skeleton Transfer](#tst) · [M3C2 change detection](#m3c2) · [Tree growth](#growth) · [ALS ↔ TLS join](#crosssensor) · [Two scans of one plot](#workflow-two-epochs)

<a id="finereg"></a>

### Fine registration

*Register two datasets of one plot in up to six degrees of freedom with robust ICP, see the error bar of every parameter, and write the moved cloud as a new dataset.*

**Fine registration** puts one dataset onto another from their surfaces: a coarse-to-fine series of ICP fits with a robust weight, in up to six degrees of freedom (three shifts and three rotations). Unlike [Cloud registration](#register) it can rotate and tilt and needs no skeletons, and it reports the standard error of every parameter and whether the geometry fixed each direction at all. The **reference** is taken to be right; the **moving** dataset is written, moved, as a new dataset. The source is never touched.

You need two datasets of one plot in the project, and a start close enough for the fit: either they already lie within about a metre of each other, or one of the starting points below finds it. Open it from the **COMPARE** group or **Tools ▶ Fine Registration…**.

#### When to use it
- Two epochs or two sensors that need to agree to the millimetre before [M3C2](#m3c2) or growth.
- After a [Cloud registration](#register) shift, to add the rotation and tilt it cannot carry.
- Two clouds with no shared georeference at all (start from stem maps or surface features).

#### Step by step
1. **1. Reference and moving**: **Moving** defaults to the open dataset. Choose the **Reference**.
2. **2. Start**: choose where the fit begins (see the table below).
3. **3. Measure**: leave **Objective** and **Freedom** at their defaults unless you have a reason, and press **Measure**. The open cloud's edits are saved first. **Cancel** stops; a stopped measurement changes nothing. Nothing moves.
4. Read the result. When the **Constraint** line is not green, check that direction by eye before going on.
5. **4. Apply**: type the **Name of the moved copy** (default: the moving dataset's name plus "registered") and press the **Write …** button. **Clear** drops the measurement.

##### Starting points
| Start | Use it when |
|---|---|
| **As they stand** (default) | The clouds already lie within reach of each other: two georeferenced epochs, or a plot after the Cloud registration shift. |
| **Automatic coarse search by stems and crowns** | Off by up to tens of metres and a few degrees. **Search radius (m)** 30 (1–500) and **Yaw ± (°)** 5 (180 for an unknown heading). Both clouds need a ground classification. |
| **The stored skeleton alignment** | Cloud registration has measured this pair: its stored result, inverted. |
| **A manual offset** | You know it: **East**, **North**, **Up** in m and **Yaw** in degrees, counter-clockwise from above about the moving cloud's centre. |
| **Global search by surface features** | Any heading and offset, no ground classification: surface-shape histograms paired across the two clouds. **Feature cell (m)** 0.3 (0.15 for thin stems). A start only. |
| **Stem maps** | Any heading and offset, no skeletons and no segmentation: the stems at breast height in both clouds, matched pair by pair by spacing and thickness. Uses the forest pass's stems where it has run, otherwise finds stems 0.8–2.2 m above the ground (needs a ground classification). Best for ground-based scans. |

#### Settings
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

#### What you get
- **Move at the cloud's centre**, then **east**, **north**, **up** and **Roll · pitch · yaw**, each ± its standard error. **Error bars** says how they were found: a spatial block jackknife where there are enough blocks, otherwise from independent residuals; the larger is quoted.
- **A moved point's uncertainty**: the combined error at the cloud's typical radius. The [M3C2](#m3c2) panel offers it as its registration error.
- **Rotation at the plot's edge**, **Residual RMS · median · robust σ** and **Inliers · overlap**.
- **Constraint**: green "every direction constrained"; yellow "weakly constrained along …"; red "unconstrained — … was chosen, not measured". A flat field without stems fixes height and tilt and nothing else.
- For the searching starts: what the feature search, the stem maps (stems paired, the runner-up and a verdict) or the coarse search found.
- A histogram of the final residuals with zero marked, and under **levels** the figures of each pyramid level.
- After **Write**: a new dataset beside the source with every point moved onto a fresh grid a tenth of the source's own step. Deleted points are left out; tree ids, labels and every extra column are kept; the coordinate system, species and review are copied; the transform and the fit's figures are recorded under `registration` in its metadata. It appears in [Layers](#layers), and removing it undoes the move.

#### Tips and pitfalls
- The moved copy is a rewrite: a moved point is off every grid, so each coordinate lands on a new one, a tenth of the source's step (0.1 mm for a millimetre cloud) — well inside what the source resolves.
- "Nothing to move — under half a millimetre": the two already agree.
- With **Stem maps**, a runner-up close to the number of stems paired (a planted grid, rows) means the positions alone did not decide; check the result by eye.
- Clouds from above the canopy see few stems: start them with the automatic coarse search instead.
- The measurement stays in the panel for the session, with the two clouds it was taken on and the copy's name, also when you close the panel while it runs: open it again on the same dataset and it is there, ready to write. Change either cloud and the write button asks you to measure that pair first. The registration error handed to M3C2 stays until you **Clear** it.

See also: [Cloud registration](#register) · [M3C2 change detection](#m3c2) · [Layers](#layers) · [Two scans of one plot](#workflow-two-epochs)

<a id="m3c2"></a>

### M3C2 change detection

*Measure signed surface change from an earlier epoch to the open cloud along local normals, with a 95 % level of detection that separates real change from noise.*

**M3C2** (Lague, Brodu and Leroux 2013) measures how far the open cloud's surface lies from a reference epoch's, along the local surface normal, at a grid of core points. Each distance comes with a 95 % level of detection built from the roughness of both clouds and the registration error, so real change (growth, sway, a fallen tree) is told apart from noise. Positive values mean the open cloud lies above the reference, as growth does. It is a measurement only: nothing is written into the cloud.

You need two datasets of the same place in the project, already registered on each other with [Cloud registration](#register) or [Fine registration](#finereg); otherwise the whole plot reads as change. Open the later epoch, then open M3C2 from the **COMPARE** group or **Tools ▶ M3C2 Change Detection…**.

#### When to use it
- Surface change between two scans: crown growth, lost branches, fallen or removed trees.
- Checking that two registered epochs agree where nothing should have changed.

#### Step by step
1. Open the later epoch.
2. Under **Reference epoch**, choose the earlier ("before") dataset. The panel shows the pair as reference → open cloud.
3. Check the **Scales**. After a Fine registration measurement, **Use the registration's error** sets **Reg. error** from it.
4. Press **Compute M3C2**. The button shows the stage: reading the reference, reading the active cloud, comparing. **Cancel** stops; the core points already compared are kept.
5. Read the figures and the histogram. **Show 3D overlay** paints the change on the cloud.
6. **Clear** drops the result, the change map and the Report entry.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Decimation** | Both clouds are thinned to this voxel size first, 2–50 cm | 10 cm |
| **Normal scale** | Diameter of the neighbourhood each normal is fitted to, 20–300 cm | 100 cm |
| **Projection scale** | Diameter of the cylinder along the normal whose points are compared, 5–200 cm | 50 cm |
| **Max depth** | How far along the normal, each way, the cylinder reaches, 50–1000 cm | 300 cm |
| **Reg. error** | The registration error, added to every level of detection, 0–100 mm | 20 mm |
| **Core spacing** | Spacing of the core points where change is evaluated, 10–200 cm. Finer is slower: 10 cm on a large plot takes hours. | 50 cm |

#### What you get
- **Mean change**, **Median** and **Std dev** in cm (signed: red for growth or higher, blue for loss or lower).
- **Significant**: the share of core points whose change is larger than their level of detection.
- **Core points**: how many got a distance, of all; the rest are undefined (no overlap, one cloud had no points there).
- A histogram of the distances, scaled to the 95th percentile of their size.
- **Show 3D overlay** / **Hide 3D overlay**: the change map painted on the active cloud. Each run is a new layer in [Layers](#layers), named after the two epochs and the core spacing, where it can be saved with the dataset or removed.
- The headline figures go to the [Report](#report).

#### Tips and pitfalls
- A uniform offset over the whole plot is a registration error, not growth: register the epochs first.
- The projection scale must hold several points of each cloud; sparse airborne data needs a larger one.
- Start with a coarse core spacing to see the pattern, then refine where it matters.
- For change per tree (DBH, height, harvested and new trees), use [Tree growth](#growth).

See also: [Fine registration](#finereg) · [Cloud registration](#register) · [Tree growth](#growth) · [One-click report](#report) · [Layers](#layers) · [Two scans of one plot](#workflow-two-epochs)

<a id="growth"></a>

### Tree growth

*Compare two epochs tree by tree: pair the stems by position and report DBH, height and volume increment, harvested or fallen trees and ingrowth.*

**Tree growth** measures every tree in two epochs, pairs the stems by position, and reports each tree's increment in DBH, height and volume, the trees that are gone (harvested or fallen) and the new ones (ingrowth). It is the per-tree companion of [M3C2](#m3c2), which measures change point by point. It never edits either cloud.

Both epochs must be in the project, segmented into trees ([Auto-segment](#segment)), with the ground classified ([Terrain](#ground)), and registered on each other ([Cloud registration](#register)); otherwise the stems will not pair. Open the later epoch, then open the panel from the **COMPARE** group or **Tools ▶ Tree Growth…**.

#### When to use it
- Remeasured plots: increments per tree and per year.
- Finding harvested, fallen and new trees between two scans.
- Colouring the trees in the view by how much they grew.

#### Step by step
1. Open the later epoch.
2. Under **Reference epoch**, choose the earlier dataset.
3. Set **Interval** to the years between the scans.
4. Press **Compute growth**. The open cloud's edits are saved; then each epoch is measured in turn, with its progress. **Cancel** stops the measurement that is running.
5. Read the summary and the map. Changing **Match radius** pairs the trees again at once, and **Form factor** recomputes the volumes, without measuring again.
6. Press **Colour trees by Δ DBH** or **by Δ height** to colour the trees in the view by their growth.
7. **Export CSV** saves `tree-growth.csv`. **Clear** drops the result and its Report entry.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Interval** | Years between the epochs, 0.5–30; turns increments into yearly rates | 5 yr |
| **Match radius** | Largest distance between a tree's stem base in the two epochs for them to pair, 0.5–6 m | 1.5 m |
| **Form factor** | f in volume = basal area × height × f, 0.30–0.70 | 0.50 |

#### What you get
- **Matched trees** (and how many have a DBH in both), **Mean ΔDBH** (cm, and cm per year), **Mean ΔHeight** (m, and m per year) and **Σ Volume incr.** (m³, and per year, over the pairs with a stem fit in both epochs).
- **Harvested / fallen**: trees of the reference with no partner now, and their volume. **Ingrowth / new**: trees now with no partner before.
- A plan map, north up: green dots grew, red shrank, sized by current DBH; ✕ marks a harvested tree at its old place and + a new one.
- **Per-tree increment (by ΔDBH)**: the 60 largest increments, and the ids, positions, DBH and height of harvested and new trees.
- The CSV: one row per tree with `status` (grown, harvested or ingrowth), both tree ids, x and y, DBH before and now and their difference in cm, heights and their difference in m, and form-factor volumes in m³.
- **Colour trees by Δ DBH** sets [Display](#display) to colour by tree metric: red shrank, green grew; unmatched trees show as not measured.
- The summary goes to the [Report](#report).

#### Tips and pitfalls
- Volume here is a form-factor estimate (basal area × height × f), not a QSM volume: consistent over a stand, coarser for a single tree.
- A tree whose stem could not be fitted in one epoch has no DBH difference and no volume, and is left out of those means rather than counted as zero.
- Trees pair by stem base, the one place a leaning or swaying stem does not move.
- Almost nothing matched, with many trees both harvested and new: the epochs are not registered.
- The result and its settings stay in the panel for the session, also when you close the panel while it measures: open it again on the same dataset and it is there, and goes to the [Report](#report) from then on. It is not saved with the dataset: export the CSV to keep it.

See also: [M3C2 change detection](#m3c2) · [Cloud registration](#register) · [Display](#display) · [One-click report](#report) · [Auto-segment](#segment) · [Two scans of one plot](#workflow-two-epochs)

<a id="tst"></a>

### Tree Skeleton Transfer

*Carry tree ids and stem and branch labels from a segmented baseline scan to another scan of the same plot, through the baseline's QSM tree skeletons.*

**Tree Skeleton Transfer (TST)** labels a new scan of a plot from an earlier one. The trees of a segmented **baseline** are reconstructed with TreeQSM, each cylinder model is sampled into a skeleton of points, and every point of the **target** scan takes the tree id and class (stem or branch) of its nearest skeleton point. A plot segmented and corrected once can then label every later epoch without segmenting it again.

The method is Honkanen et al. (2026), "Transferring instance and semantic segmentation across terrestrial laser scanning time series", ISPRS Open Journal of Photogrammetry and Remote Sensing 21:100147, doi:10.1016/j.ophoto.2026.100147. The panel's defaults are the published method's own.

You need:
- two datasets of the plot in the project;
- the baseline segmented into trees, and preferably checked in [Tree review](#review);
- the target classified for ground ([Terrain](#ground)): points close to the ground are left out;
- the two clouds registered on each other ([Cloud registration](#register)).

Open it from the **COMPARE** group or **Tools ▶ Tree Skeleton Transfer…**.

#### Step by step
1. **1. Build skeletons**: choose the **Baseline dataset**. It does not have to be the open one; on a large plot, open a small dataset to leave memory for the build. Press **Build skeletons for …**. This is the slow step: seconds to minutes per tree. **Cancel** keeps every finished tree, and building again with the same settings resumes. The skeletons are saved as `skeletons.bin` beside the baseline and reused by every later transfer.
2. **2. View skeletons in viewport**: choose a dataset and a colour (**tree id**, **class** or **radius**) and press **Load + show**. **Hide · show cloud** brings the cloud back; **Clear cache** deletes that dataset's `skeletons.bin`. Export the skeleton as **TXT**, **CSV**, **PLY**, **LAS** or **LAZ**, all trees or one, optionally **one file per tree**.
3. **3. Transfer labels to target**: choose the **Target dataset**. If the panel warns that the two clouds are not in the same height (one in elevation, one normalised), set **baseline height** or **target height** to "height above its ground surface" for the side in elevation. Check **Max NN distance** and **Ground threshold**, press **Transfer … → …** and confirm. When [Cloud registration](#register) has a measurement stored beside the target, taken from this baseline, **take the skeletons through the stored registration** (on) moves the skeletons onto the target's trees before matching: the whole offset before the target is moved, the rotation a move cannot carry after it.
4. **4. Compare**: press **Open compare** to see the baseline and the target side by side under one camera, through the stored registration as the transfer was. Colour both by **tree id**, **class**, **classification**, **height**, **intensity** or a column; tick **hide unlabelled (tree id 0)**, **align heights** or **skeleton over the target**. Save camera views and **Export figures…** for a publication. **Close compare** returns to the open cloud.

#### Settings
##### Build (step 1)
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

##### Transfer (step 3)
| Setting | What it does | Default |
|---|---|---|
| **Max NN distance** | A target point this close to a skeleton point takes its tree and its class (stem or branch), 5–100 cm | 30 cm |
| **Ground threshold** | Target points lower than this above their ground are left unlabelled, 0–100 cm | 20 cm |
| **label points beyond the threshold** | On: a farther point still takes the nearest tree, with no class, so a leaf-on crown belongs to its tree. Off: it gets no tree. | On |
| **take the skeletons through the stored registration** | Shown when Cloud registration stored a measurement beside the target from this baseline: the skeletons are moved by it (its shift and rotation) before matching, and the Compare draws through it too. Off: matched where they were built. | On |

#### What you get
- `skeletons.bin` beside the baseline; when a build finishes, also `qsm_cylinders.csv` (every TreeQSM cylinder of every tree, in world coordinates) for other software. A build's progress is logged in `skeletons.log`.
- After a transfer: **✓ Transferred** with the share of target points labelled; the baseline trees and skeleton points used; counts of **stem**, **branch** and **not wood** points (beyond the distance); and the points **outside the skeleton's outline**, left unlabelled.
- The target's tree ids and semantic classes (1 stem, 2 branch, 0 none) replaced on disk. An open target is coloured by tree id.
- Saved views in `compare_views.json` beside the target. Figures as `compare_<time>_source.png` and `_target.png`, optionally `_side-by-side.png`, with a `.json` of the camera, colour mode, datasets and point counts; 2400 × 1800 px per pane by default.

#### Tips and pitfalls
- A transfer replaces every tree id and semantic class in the target, is saved at once and cannot be undone with <kbd>Ctrl+Z</kbd>. Keep a copy of a target whose labels you need.
- Step 3 reuses the cached skeletons as they are: changing step 1's settings does nothing until you build again or clear the cache. Without a cache, the transfer builds one first and takes as long as step 1.
- A partial cache from a stopped build labels only its trees; build again to complete it.
- 0 % transferred usually means the two clouds are in different height frames, or not registered.
- Every segmentation error in the baseline is copied to the target: fix the baseline first.
- The baseline is never a target: it already carries the labels.

See also: [Cloud registration](#register) · [Auto-segment](#segment) · [Tree review](#review) · [Stems](#stems) · [Two scans of one plot](#workflow-two-epochs) · [Terrain](#ground)

<a id="crosssensor"></a>

### ALS ↔ TLS join

*Match trees found in an airborne scan to stems measured from the ground, report detection rate by diameter class, and export TLS stem volume beside ALS metrics.*

The **ALS ↔ TLS join** pairs the trees found in an airborne scan (ALS) with the stems measured in a ground-based scan (TLS or MLS) of the same plot. It gives one row per tree, with the ground-based stem volume beside the airborne height and crown, and shows how well the airborne data detects trees of each size. Use the table to fit a model that predicts stem volume from airborne metrics.

Both datasets must be in the project, segmented into trees, with the ground classified, and registered on each other ([Cloud registration](#register)). For stem volumes, run a QSM on the ground-based dataset first ([QSM and biomass](#workflow-qsm-biomass)). Open the panel from the **COMPARE** group of the activity bar.

#### When to use it
- Building a training table of ALS metrics and TLS stem volumes.
- Finding which tree sizes the airborne data misses.
- Estimating the volume of trees the ground scan missed.

#### Step by step
1. Choose **ALS (airborne)** and **TLS / MLS (ground)**. They must be different datasets.
2. Set **Search radius (m)** and **Matching**.
3. Press **Measure and join**. The open cloud's edits are saved; then each dataset's trees are measured in turn, and the stem volumes read. **Cancel** stops the measurement that is running.
4. Changing the radius or the matching pairs the trees again at once. **Re-measure both** reads the clouds again; **Clear** drops the join (nothing was written).
5. **Export CSV** saves `als_tls_joined.csv`.

#### Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius (m)** | Largest distance between an airborne tree position (from the crown) and a ground-based one (from the stem), 0.5–6 m. Leaning or lopsided crowns put them metres apart. | 2.5 |
| **Matching** | **Optimal (Hungarian)** pairs the trees to make the best matches overall. **Greedy nearest** is what most papers report, for a like-for-like number; it finds fewer pairs. | Optimal |

#### What you get
- A tally bar: trees seen by **both sensors**, **TLS only — missed by ALS**, and **ALS only**.
- **Recall** (the share of ground-measured stems the airborne data found), **Precision** (the share of airborne detections that are real stems) and **F1**.
- **Detection rate by diameter class**: recall in classes 5–15, 15–25, 25–35, 35–45 and 45+ cm of the ground-measured DBH, with the number of stems in each. A class with no stems is drawn as a line, not a zero.
- **Volume for the trees TLS missed**: a log-log model of stem volume on airborne height and crown area, fitted on the matched trees, with its cross-validated error. Tick **Add … predicted trees to the plot total** to add predictions for the airborne-only trees; the table shows them in brackets.
- The table and the CSV: `detection`, `separation_m`, the TLS tree id, DBH (m), height and stem volume (m³), and the ALS tree id, height, crown area, crown diameter and DBH estimate. A missing value is an empty cell, never 0.

#### Tips and pitfalls
- One overall detection rate averages a sensor that sees nearly every large stem with one that sees few small ones: read the bars by class.
- Predictions outside the range the model was fitted on are flagged. The trees the ground scan missed are the small and hidden ones, so treat their volume as an estimate.
- "No stem volumes": run the stem QSM on the ground-based dataset first.
- Choosing the same dataset on both sides makes every tree match itself.
- The join and its settings stay in the panel for the session, also when you close the panel while it measures: open it again on the same dataset and it is there, as long as the same two datasets are picked. It is not saved with the dataset: export the CSV to keep it.

See also: [Cloud registration](#register) · [Stem volume, biomass and carbon](#workflow-qsm-biomass) · [The Metrics tab](#metrics-module) · [Auto-segment](#segment) · [Field validation](#validation)

## Data, Inventory, Metrics and Figures

<a id="data-tab"></a>

### The Data tab

*Scanner files in E57, PTX/PTS and ASCII: list their scans, crop and merge them into one LAS/LAZ, and co-register scan positions.*

The **Data** tab is for scanner data that is not yet one registered cloud. A LAS, LAZ, PLY, E57 or text cloud you can use as it is does not need it: open it with **Open data…** and it goes straight to the editor (see [Opening data](#opening-data)). Use this tab to choose scans from a multi-scan file, crop them to the plot, merge them into one LAS or LAZ, or align scan positions to each other first.

#### The header

- **Open data…** and **Folder…** — the same door as everywhere else. A PTX file opened anywhere in the program comes to this tab.
- **Project coordinate system** — the system recorded for the project; **change** picks a preset, **Other EPSG code…** or **Not set**. It moves no points. A dataset that records no coordinate system of its own is taken to be in this one, and its exports and rasters say so; see [Projects](#projects).

#### E57 files

1. Press **+ Import E57 file**, pick the file with **Browse…**, give it an optional **Display name**, and press **Import**. The file is read for its scan positions and stays where it is; the list remembers it with the project.
2. Select the file on the left. On the right: its path, its number of scan positions, and its coordinate metadata if it carries any.
3. Under **Scan positions**, tick the scans to use (all are ticked at first; **Select all** / **Select none**). Each row gives the scan's name, its points in millions and tags: **I** intensity, **RGB** colour, **sph** spherical coordinates only. The total is shown below the list.
4. Optionally fill **Crop bbox**: X, Y and Z minimum and maximum, in the file's shared world frame after each scan's pose. Leave a field empty to keep that axis whole.
5. Press **Export region to LAS / LAZ** and choose where to save; the name offered is `<name>_crop.laz`. Each selected scan is read, its pose applied, cropped and merged into the one file.
6. Open that file with **Open data…** to bring it into the editor.

**Remove** forgets the file in this list; the .e57 itself stays on disk.

#### PTX / PTS files

The same steps with **+ Import PTX / PTS**: the file's **Scan sections** are listed, ticked, optionally cropped and merged with **Export region to LAS / LAZ**. A PTX keeps each scan's pose, so its scans can be co-registered below before you export.

#### ASCII point clouds

For a text file (.xyz, .csv, .txt, .asc) to turn into LAS or LAZ. **+ Import ASCII file** works out the delimiter, whether the first line is a header, the columns and a rough point count. Under **Column mapping**, pick the **X**, **Y** and **Z** columns (required) and, where the file has them, **Intensity**, **Red**, **Green**, **Blue**, **Classification** and **Time (GPS time)**; *— skip —* leaves one out. The mapping is saved as you change it. **Preview** shows the first lines, **Crop bbox** limits the area, and **Convert to LAS / LAZ** writes the file.

> Opening a text file directly with **Open data…** keeps every one of its columns; converting it here keeps only the fields above.

#### Co-registration

When the scans of a project do not sit on each other, align their **scan positions** here before you export them. It works on the scans of the E57 and PTX files listed above; **Refresh** reads them again.

1. Pick the **Source (move this)** scan and the **Target (anchor)** scan.
2. Fill at least three **Tie points**: in each row the same physical point, its **Source world XYZ** and its **Target world XYZ**. **+ Add row** adds a row; **Load CSV** and **Save CSV** read and write them. Or press **🎯 Auto-match spheres** to detect sphere targets (7.5 or 14.5 cm radius) in both scans and fill the rows from the matched centres.
3. Press **Solve**. The new pose (a 4 × 4 matrix), each tie's **Residual** and the **RMSE** appear — green under 5 cm, red over 20 cm. Remove a tie with a large residual and solve again.
4. Press **Apply pose to source** to keep the pose.
5. Optionally refine it with **ICP fine-refinement**, which reads the scans' real points: **Method** **Point-to-point** (the default) or **Point-to-plane** (converges faster on stems, walls and ground), **Max iters** 30, **Max corr. dist (m)** 0.5. **Run ICP**, check the RMSE, then **Apply ICP pose to source**.
6. **3 · Multi-Station Adjustment** adjusts every scan at once from the sphere targets and flat patches they share. **Preserve roll + pitch** (on) trusts the scanner's levelling and solves only heading and position. **Run MSA over n scans** reports whether it converged, the RMSE before → after in millimetres, and for each scan its spheres, its shift (**Δ trans**, mm) and its turn (**Δ rot**, mrad); **Apply to n scans** keeps the result.

The poses are written to the project's records of those files, under `preprocessing/` in the project folder; the scanner files themselves are never changed. Export the scans again (step 5 under E57) to get the registered cloud. **Parameters**, folded at the bottom, holds every threshold of the sphere and plane detection, the matching, the adjustment and ICP, with **Reset** back to the defaults.

> To put two whole datasets already in the editor on each other — two epochs, two sensors — use [Cloud registration](#register) and [Fine registration](#finereg) instead.

See also: [Opening data](#opening-data) · [Projects](#projects) · [Cloud registration](#register) · [Fine registration](#finereg) · [File formats](#file-formats) · [An import fails or looks wrong](#trouble-import)

<a id="inventory-module"></a>

### The Inventory tab

*A stand summary of one dataset: trees, stems and basal area per hectare, mean and dominant height, the distributions and a tree map.*

The **Inventory** tab sums one dataset's trees into the figures a forester reports for a plot — how many trees, how dense, how tall and how thick — with the distributions and a map behind them. It uses the same per-tree measurements as [The Metrics tab](#metrics-module) and writes nothing.

#### What it needs

- The ground classified ([Terrain](#ground)): heights are measured from it.
- The trees segmented and reviewed ([Auto-segment](#segment), [Tree review](#review)).
- Your edits **saved** in the editor: the tab reads the dataset as it is on disk.
- For true per-hectare figures, a **plot boundary** ([Plot boundary](#plotbound)). Without one, the dataset's bounding rectangle is taken as the area — a rough estimate that overstates the area of a round or irregular plot.

#### Step by step

1. Open the **Inventory** tab and choose the **Dataset**; the list gives each one's point count. Below it: the scanner type, the number of tiles and, after a run, the stand area and where it came from (*plot boundary* or *bbox estimate*).
2. Press **Analyze inventory**. Every tree is measured afresh in one pass over the whole cloud, so allow a minute or more on a large plot.
3. Read the cards and the charts.

#### What you get

| Card | Meaning |
|---|---|
| **Trees** | The segmented trees (tree ids above 0). |
| **Stems/ha** | Trees per hectare of the stand area; below it, which area was used. With a plot boundary, the trees inside it, a tree on the edge counted with the edge correction set in [Plot boundary](#plotbound); otherwise every tree. |
| **Mean height** | Mean tree height, m: each tree's highest point above the ground at the tree, over the trees with a height. |
| **Dominant height** | Top height, m: the mean height of the 100 thickest trees per hectare of the stand area, over the trees with a DBH and a height (inside the plot boundary when one is set); below it, how many trees. The same figure as in the Density metrics panel and the report. |
| **Mean DBH** | Mean diameter at breast height, cm, over the trees a diameter could be fitted to (*n/N fit*). |
| **Basal/ha** | Basal area per hectare, m², counted like **Stems/ha**, with the total of every tree below it (Σ). |

Below the cards:

- **DBH distribution** and **Height distribution** — histograms of the trees.
- **DBH × height** — the plot's height–diameter relation. A point far from the others is often a segmentation error worth a look in **Tree review**.
- **Tree map** — every tree at the base of its stem, the dot sized by its DBH and coloured by it, or, with **color** set to *species*, by the species assigned in [Tree review](#review) (grey for none).

Each diameter is the best the dataset has: the forest pass's stem circle where that is newer than the tree labels, the RANSAC stem fit where it was run in the Metrics tab, and otherwise the circle fitted over 1.2–1.4 m above the ground. A tree without a diameter (its stem too thin, hidden or crowded to fit) counts in **Trees** and **Stems/ha** but not in the diameter figures.

#### Tips and pitfalls

- The figures change only when you press **Analyze inventory** again — after editing trees, save and analyse again.
- *No DBH fits* in the DBH chart: check that the ground is classified, and try **Refine DBH (RANSAC)** in the Metrics tab.
- Stems/ha far too low on a round plot: the bounding rectangle was used. Draw the plot boundary.
- To turn these figures into a document, use [Report](#report); to compare them with field measurements, [Field validation](#validation); for density measures of the cloud itself, [Density metrics](#density). The whole route is in [Inventory to report](#workflow-inventory-report).

See also: [The Metrics tab](#metrics-module) · [One-click report](#report) · [Plot boundary](#plotbound) · [Density metrics](#density) · [From trees to an inventory report](#workflow-inventory-report) · [Field validation](#validation)

<a id="metrics-module"></a>

### The Metrics tab

*Every tree of a dataset measured — height, DBH, basal area, crown — with refined stem fits, stem and branch volume (QSM), biomass and carbon, and the per-tree CSV.*

The **Metrics** tab measures every segmented tree of a dataset in one pass and puts the results in a table: height, DBH, basal area and crown, and — when you ask for them — a refined stem fit, a stem model (QSM) with stem and branch volume, and biomass, carbon and CO₂e with their uncertainty. **Export CSV** writes the whole table.

#### What it needs

- **The ground classified** — every height is measured from a ground model built from class 2. See [Terrain](#ground).
- **The trees segmented** — tree ids above 0. See [Auto-segment](#segment) and [Tree review](#review).
- **Edits saved** — the tab reads the dataset as saved on disk, so press <kbd>Ctrl+S</kbd> in the editor first.
- Optional: stem, branch and leaf labels (the forest pass, or **Leaf–wood**). The diameter is then fitted to stem points first, and the QSM leaves the leaves out. Species set per tree in **Tree review**: biomass then uses each tree's own wood density.

#### Step by step

1. Open the **Metrics** tab and pick the **Dataset**.
2. Check the **Parameters** and press **Compute metrics**. A bar shows the progress; **Cancel** stops without writing anything. The table fills, with summary cards above it.
3. For better diameters, open **Stem fit · RANSAC** and press **Refine DBH (RANSAC)**.
4. For volume, open **Stem QSM · taper + volume**, tick **Fit branches** if you want branch volume too, and press **Compute QSM**.
5. With a QSM computed, **Biomass & carbon** appears: check the fallback species and its density.
6. Press **Export CSV**.

#### Per-tree metrics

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

#### Stem fit · RANSAC

Refines the diameter where branches, a neighbour or undergrowth pull the plain circle off. It cuts the stem band into thin slices, fits a circle to each with RANSAC, runs a straight axis — which may lean — through them, and reads the diameter at 1.3 m. A tree keeps its first diameter when too few slices agree on a stem, or when the fit would be thicker than a fifteenth of the tree's height (a circle through a shrub's crown). Compute metrics first.

| Setting | What it does | Default |
|---|---|---|
| **Stem band** | The heights above ground used for the fit. | 1.0 … 3.0 m |
| **Inlier tol.** | How far from the circle a point may lie and still count as bark. | 0.03 m |
| **Iterations** | RANSAC tries per tree. | 600 |
| **Min inliers** | With fewer bark points the tree's DBH stays unfitted (—). | 12 |
| **Label stem points (semantic = stem)** | Also labels the fitted points as stem (1), written straight into the dataset; reopen it in the editor to see them. | off |

A refined DBH has a green dot in the table and `ransac` in the CSV's `dbh_method`, and a **Stem inliers** column appears. The fits are saved beside the dataset (`stems.json`), so the reports, the per-hectare figures, the growth comparison, the validation and every export use the refined diameter too.

#### Stem QSM · taper + volume

A quantitative structure model: the stem as a stack of fitted circles, its taper and its volume. The stem is cut into horizontal slices, a circle fitted to each, and the volume summed as cone frustums between them. Each slice records how much of the stem's circumference was seen (in 12 sectors), and each circle's error is carried through to a 95 % confidence interval on the volume. Points labelled leaf (4) are left out of the fit but still count for the tree's height.

| Setting | What it does | Default |
|---|---|---|
| **Slice height** | The thickness of each slice; smaller follows the taper more finely but is noisier. | 0.25 m |
| **Min points / slice** | A slice with fewer points is skipped (counted as rejected). | 15 |
| **Min tree height** | Shorter trees — shrubs, regrowth — are skipped. | 3 m |
| **Fit branches** | Models the branches too. | off |
| **Method** | **Simple (one cylinder / component)** — fast, no hierarchy, with a **Branch voxel** of 0.10 m; or **TreeQSM (Raumonen 2013)** — cover sets, a branch hierarchy and cylinder chains. TreeQSM tries eight cover sizes and keeps the best, so it has nothing to set. | Simple |

The button reads **Compute QSM (stem)**, **(stem + branches)** or **(TreeQSM)** after what will run; **Cancel QSM** stops without writing. The result is kept beside the dataset (`qsm.json`) and comes back when you reopen the tab. Under the button: **Σ stem volume** with its 95 % interval, and with branches **Σ branch volume**, the number of branches and the total. Branch volume counts the branches only, so the stem is never counted twice.

New columns: **Stem vol m³**, **± 95 % CI**, with branches **Branch m³** and **Total m³**, and **Conf.** — how completely the stem was seen, 0–100 %: green from 80 %, yellow 55–80 %, red below (seen from one side). Click a row to show that tree's taper under it.

Three buttons turn the model into files and tubes:

- **Show tubes** draws every tree's cylinders in the editor's view: green measured all round, yellow seen from one side, orange radius corrected, red a gap bridged with no points.
- **Export .qsm** writes the dataset's `qsm/` folder: a `.qsm` file per tree with a `forest.qsf` manifest (an open format other QSM software reads), `trees.obj` with one object per tree for 3D software (coordinates near the origin; the shift is in `trees_origin.txt`), and `trees.ply` in world coordinates, coloured by quality.
- **Open .qsm…** opens a `.qsm` or `.qsf` from other software as tubes beside the cloud, to compare.

The **QC** panel flags trees whose stem model looks wrong — a stem that thickens upward, much of the volume bridged; see [QC](#qc).

#### Biomass & carbon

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

The uncertainty combines each tree's QSM volume interval with its density and carbon-fraction errors, in quadrature, into 95 % intervals. **Species mix** counts the trees of each assigned species. A yellow note — and the **Fallback trees** card — says how many trees used the fallback density: a plot that is mostly fallback is not a species-aware estimate. A second row of cards gives **Σ stem vol**, **Σ biomass**, **Σ carbon** and **Σ CO₂e**, in kg or in t above 1,000 kg. The settings are shared with the [Report](#report) panel and remembered.

#### Export CSV

**Export CSV** writes the table, in its current sort order, one row per tree, to a file you name (offered as `<dataset>_tree_metrics.csv`):

| Columns | Meaning |
|---|---|
| `tree_id`, `points` | The tree and its point count. |
| `height_m`, `dbh_m`, `dbh_method` | Height and DBH in metres; how the DBH was measured, `ransac` or `algebraic`. |
| `basal_area_m2`, `crown_area_m2`, `crown_diameter_m` | Basal area and crown. |
| `stem_inliers`, `stem_rmse_m` | The RANSAC fit, where it was run. |
| `base_x`, `base_y`, `base_z`, `lean_deg` | The stem's base position and its lean. |
| `qsm_stem_volume_m3`, `qsm_stem_volume_std_m3`, `qsm_stem_volume_ci95_m3` | Stem volume, its σ and its 95 % half-width. |
| `qsm_branch_volume_m3`, `qsm_branch_count`, `qsm_total_volume_m3` | When branches were fitted. |
| `qsm_confidence`, `qsm_completeness`, `qsm_accepted_slices`, `qsm_rejected_slices` | How completely the stem was seen, how much of its height was modelled, and the slices used and skipped. |
| `biomass_kg`, `biomass_ci95_kg`, `carbon_kg`, `carbon_ci95_kg`, `co2e_kg`, `co2e_ci95_kg` | Biomass, carbon and CO₂e with their 95 % half-widths. |
| `tqsm_…` | With TreeQSM: its own attributes — volumes in litres, lengths, areas, crown measures, branch counts. |

The QSM and biomass columns appear only after a QSM run. Note that the CSV gives the DBH in metres while the table shows centimetres.

#### Tips and pitfalls

- **DBH —** on many trees: the breast band missed the stem (a gap, an occlusion, branches). Try **Refine DBH (RANSAC)**, a wider **Breast band**, or check the ground classification.
- **Conf.** under 50 % on most trees: the stems were seen from one side only; more scan positions help.
- The table is the result of the last run. After editing trees, save in the editor and press **Compute metrics** again.
- For one tree at a time in the 3D view, see [Click-to-measure-tree](#treehandle), [Stems](#stems) and [Stem taper](#taper). The whole route from a segmented plot to biomass is in [QSM to biomass](#workflow-qsm-biomass).

See also: [The Inventory tab](#inventory-module) · [Stem volume, biomass and carbon](#workflow-qsm-biomass) · [Tree review](#review) · [QC flags](#qc) · [One-click report](#report) · [Stems](#stems)

<a id="figures-module"></a>

### The Figures tab

*Images for print taken from the data: single frames, before-and-after pairs, two-dataset comparisons and the QC list, composed into one figure.*

The **Figures** tab makes images for a paper, a thesis or a report from the data itself rather than from a screenshot. A screenshot is too coarse for print, its type too small, and two screenshots never quite line up. Here a frame of the cloud is rendered at the pixel size you choose, with every point its view needs; the QC list is laid out at a width you choose and rendered at a pixel ratio you choose; and the cameras come from the data and are held between shots, so a pair lines up to the pixel. Beside every image a specification is written that takes it again. The tab only reads: it never changes a dataset.

#### Before you start

- Choose a **Folder** — nothing is written without one — and a **Name**: every file starts with it.
- **Save** your edits in the editor. A frame shows the dataset as it is on disk.
- Every setting is remembered, also between sessions: the folder, the name, and a frame held for a pair.

#### Where the images go

| Setting | What it does | Default |
|---|---|---|
| **Folder** | Where the images and their specifications are written (**Choose…**). | none |
| **Name** | The start of every file name, as in `figure_oblique.png`. | figure |
| **Rendered on** | **white**, the usual choice for print, or **dark**. | white |
| **Frame size** | Width and height in pixels, and the point budget for a frame. | 2400 × 1800 px, 24 M points |
| **Points coloured** | **by tree** (tree ids) or **by class** (stem, branch, leaf). | by tree |
| **Unlabelled in** | The colour of points with no label: a swatch or any colour. A darker tone often reads better on white. | the viewer's grey |
| **Heights** | **Matched** draws a cloud in elevation at its height above the ground when the other is normalised; **As stored** takes each file's heights; **Above ground** draws every cloud above its ground (needs a ground classification). | Matched |

The first frame that needs a cloud's ground surface builds it in one pass over the cloud — minutes on a large plot — and keeps it on disk, so later frames start at once.

#### A single frame

Pick the **Dataset** and a **Direction**: **Oblique** (from the south-east, 25° up), **Side elevation** (level, from the south) or **Plan (top-down)** (north up) — or any bearing and angle above the horizon, where 0° puts the camera north of the subject and 90° east. **Unlabelled**: **shown** or **hidden**. Under **One tree only**, tick **isolate** and give the **tree id** and a margin (1 m). **Take the frame** writes `<name>_<view>.png`, with `_tree<id>` when one tree is isolated.

#### A pair from one camera — before and after an edit

1. Press **1 · Take "before"**.
2. Go to the editor, make the edit and **save it** — the frame is rendered from the saved dataset, so an unsaved edit would not show.
3. Come back and press **2 · Take "after" + compose**.

The first frame's camera is held, even across a restart, so the two register, and `<name>_pair.png` is composed straight away. **forget it** drops a held frame.

#### Two datasets, one camera per row

Choose the **Left** and **Right** datasets, the **Row 1** direction (by default side elevation, unlabelled hidden) and, if you like, a **second row** (by default oblique). Both columns of a row share one camera, derived from the box the two clouds share, so an object stands in the same place on both sides and an inherited tree id has the same colour. **isolate, in both columns** cuts the same tree id from each. **Distance** sets how far the camera stands, as a multiple of the fitted distance: 1 fills the frame, 2 stands twice as far. **Take the 1 × 2 comparison** (or 2 × 2) writes `<name>_comparison.png`.

#### A panel

The **QC** list ([QC](#qc)) drawn as a figure. Pick the **Dataset** and the **Checks** to include. The three QSM checks and the missing-DBH check start hidden, because on airborne data they fire on nearly every tree; **Read the counts** shows how many trees each check flags, **all checks** includes every one and **reset** goes back. Under **Layout**, the width in CSS px (480) sets the printed type size and the pixel ratio (4×) the dpi, for a printed width (8 cm) and a number of rows (6); the line below says the dpi and type size that gives. **Take the panel** writes `<name>_qc_panel.png` and `<name>_qc_panel.svg`.

#### Compose what has been taken

Every frame and panel taken this session joins a list. Set the **Grid** — columns (2), gutter (70 px), margin (40 px) and printed width (16 cm) — and, if you like, a **Shared crop**: one rectangle cut from every rendered frame alike, so their registration survives (panels are never cropped). **Compose them** writes `<name>_composed.png`, and the line above it says whether it reaches 300 dpi at that width. **remove** takes one image off the list, **Clear the list** all of them.

#### What is written

Each run writes, beside its images, a record (`.json`) of what was rendered — the camera, the points drawn, the frame's width and height in metres, the program version — and a specification (`.spec.json`). **Load a specification…** puts an image's settings back into the controls; press the section's button to take it again, for example after the data changed. The log at the bottom names each step, how long it took and what was written.

> Journals ask for about 300 dpi for a rendered cloud and 500 dpi for an image with type in it; the tab checks both and says when a figure falls short.

See also: [QC flags](#qc) · [Views & video](#viewtools) · [The second window](#second-window) · [One-click report](#report) · [Two scans of one plot](#workflow-two-epochs)

## Workflows

<a id="workflow-segment-plot"></a>

### From a plot to reviewed trees

*Ground, trees, a quality check and a tree-by-tree review: the whole road from an imported plot to a segmentation you can trust.*

From a freshly imported plot to trees you can trust: the ground classified, every tree given its own **tree id** (on a terrestrial or mobile scan also its stem, branches and leaves labelled), the doubtful trees checked one by one, and the result saved. Plan an hour or two for a plot of a few hundred trees; most of it goes into the review.

You need a project with the plot imported — see [Opening data](#opening-data). Choose the right **Scanner** in the import dialog: the forest pass tunes itself to a mobile or handheld scan (**MLS**).

> A segmentation run writes straight to the dataset. It asks first, replaces every tree id, cannot be undone with <kbd>Ctrl+Z</kbd>, and drops hand edits made to the tree ids before it. So: segment first, correct by hand afterwards, and save often with <kbd>Ctrl+S</kbd>.

#### 1. Classify the ground

1. Open **Terrain** in the **EDIT** group of the activity bar.
2. Pick the filter: **PMF** for fairly even ground, **CSF** for slopes and rough terrain. Keep **Cell size** at 0.5 m for a plot.
3. Press **Classify ground · PMF** (or **· CSF**). The ground turns light grey. The classes are written into the dataset and survive a restart.
4. Check it: the Look **Terrain & classes** in [Display](#display) shows the classes. If stumps or boulders came out as ground, or ground on a slope was missed, run the other filter.
5. Press **Compute DTM · DSM · CHM**. The terrain model gives every height in the program its zero, and the canopy route below works on the CHM. The rasters are written to the dataset's `terrain/` folder as `.asc` and georeferenced `.tif`.

More on the settings in [Terrain](#ground).

#### 2. Decide how to find the trees

All the methods are drawers of the **Auto-segment** panel in the **EDIT** group ([Auto-segment](#segment)).

| Your cloud | Use the drawer | What it does |
|---|---|---|
| Terrestrial, mobile or handheld: the stems show | **Forest — stems to trees** (*recommended*) | finds the stems, grows each tree from its stem, labels stem, branch and leaf |
| From a drone or an aircraft: crowns, few stems | **Tree crowns** (CHM watershed) | finds treetops on the canopy height model and grows a crown from each |
| A dense terrestrial scan, as an alternative | **Tree isolation** (cut-pursuit, TLS) | the treeiso method of Xi and Hopkinson (2022) |
| A point cloud segmented from the top down | **Li 2012** | the method of Li et al. (2012) |

Most terrestrial and mobile plots go the first way (3a), clouds from above the second (3b).

#### 3a. The forest pass: stems first, then trees

1. Open the **Forest — stems to trees** drawer. The defaults suit most plots: **Voxel** 0.04 m, **Ground cut** 0.25 m, **Edge buffer** 2 m, **Understory below** 2 m, with **Use reflectance** and **Write stem / branch / leaf** ticked.
2. Press **Find stems and trees** and confirm. The stems are found as circles in thin slices above the ground and from the flow of every branch down to them; then each tree is grown from its stem over the wood, and the foliage goes with the branch it hangs from.
3. Read the **Stems** box: green stems were fitted, amber ones found from the flow only, blue ones added by you.
4. Correct the stems. Choose a click mode and click in the view: **Add** a missed stem, **Delete** a false one (a stump, a shrub), **Merge** the stems of one tree (click the one to keep first), **Pick** to see a stem with the others of its tree. **Own tree** makes the picked stem a tree of its own. Under *pairs may be one tree* each pair has **Look** and **Merge**.
5. Press **Re-grow trees**. The graph is kept, so this takes seconds. Repeat steps 4 and 5 until the stems are right.
6. Check the stems as a field crew would: **Review stems one by one** shows each stem from above in a thin slab at breast height, with **doubtful stems first** ticked. Mark a stem **OK ▶**, or **Move**, **Radius**, **Fit**, **Add** or **Delete** it there. <kbd>Esc</kbd> ends the review.
7. On a mobile scan, **Review near-tie branches** lists the branches the pass nearly gave to another tree, the largest first. Keep each where it is, or move it to the other tree.

The pass flags trees at the edge of the data and low understory trees; a flag never removes a tree. Its stems, trees and report are kept in the dataset's `forest/` folder, and [Tree review](#review) shows the flags of the selected tree.

#### 3b. Tree crowns: the CHM watershed

1. Open the **Tree crowns** drawer. The defaults suit boreal stands: **Cell size** 0.5 m, **Min tree height** 2 m, **Smoothing** 1 cell, and a treetop window of **Crown radius** 1.5 m that grows by **…per height** 0.05 m per metre of height, up to **Max crown radius** 5 m.
2. Press **Segment trees** and confirm. The panel reports how many trees it found.
3. Judge the result in the **Tree review** Look. One tree cut in two: raise **Smoothing** or the crown radius. Small trees missed: lower **Min tree height** or the crown radius. Each run replaces the last.

#### 4. Find the trees most likely to be wrong

1. Open **QC — flags** in the **ANALYSE** group and press **Compute metrics**. It measures every tree (height, DBH, crown) and flags the suspect ones: no stem fit, under- or over-segmented crowns, odd slenderness, height outliers, sparse trees.
2. Filter with the chips — by severity (**critical**, **warn**, **info**) and by check. Sort by **severity** to triage the plot, by **tree** to see one tree's flags together.
3. Press **Show on trees** to colour each tree by its worst flag: red critical, amber warning, blue info, green none.
4. Click a row to isolate that tree in the view.

More in [QC — flags](#qc).

#### 5. Review the trees one by one

1. Open **Tree review** and press **Scan trees**. Every tree is listed with its point count, height and footprint.
2. Narrow the list. Tick **QC-flagged only** to sweep the flagged trees, or **DBH missing (no stem fit)**; the chips **todo**, **⚑** and **✓** show what is left, flagged and done.
3. Step with **‹** and **›** (or <kbd>ArrowLeft</kbd> and <kbd>ArrowRight</kbd>). Each tree is isolated and framed; **Show other trees nearby** and **Show unassigned (id 0) nearby** bring its surroundings back.
4. Fix what is wrong — the ways are listed below.
5. Press **✓ Reviewed** when the tree is right, or **⚑ Flag** to come back to it. Both move on to the next tree. The marks are kept in `review.json` beside the dataset.
6. Set the tree's **Species** while it is in front of you: the biomass uses it, and trees left without one get the fallback species.

##### Fixing a tree

Switch to editing with <kbd>Space</kbd> first. In Edit mode a left-drag selects, Shift+drag still rotates, and Shift+click picks the tree id under the cursor.

- **Points of one tree belong to another** — lasso them, Shift+click the tree they belong to, and press <kbd>A</kbd>.
- **Grey, unassigned points left round the stem** — with **Show unassigned (id 0) nearby** on, press **Select visible grey**, then **Assign →**. Narrow the margin and the height band first if too much shows.
- **Two trees in one** — lasso one of them and press **Split off lassoed points → new tree**.
- **One tree in two pieces** — turn on **merge** above the list, click the pieces to fold in, type the id to keep (the active tree id by default), and press **Merge into tree N**. A merge stays reversible from the list below it.
- **Crowns grown into each other** — **Show other trees nearby**, then **Pull apart** draws chosen neighbours aside (the picture only), so a wrong branch stands out.

The panel's own keys work while it is open: <kbd>ArrowLeft</kbd> and <kbd>ArrowRight</kbd> step, <kbd>R</kbd> marks reviewed, <kbd>F</kbd> flags. They do only that: with a tree selected, R marks it and leaves any selected points as they are, though R is *Reset selection to 0* (<kbd>R</kbd>) elsewhere. With no tree selected, R resets the selection as usual. The keys can be changed in [Keyboard shortcuts](#keys). More in [Tree review](#review) and [Selecting points](#selection).

#### 6. Save and check again

1. Save with <kbd>Ctrl+S</kbd> or **Save** in [History](#history). The point edits go to `patches.bin` beside the dataset; review marks, species and merges are written as you make them.
2. In **QC — flags**, press **Re-run metrics**. A merge or a split renumbers trees, and the panel warns when its metrics no longer match the cloud.
3. Repeat the review on what is still flagged, until the flags left are ones you have judged.

> Tick **Autosave edits (2 min)** in History if you work long sessions: it protects against a crash or a power cut.

#### Where to go next

- Measure the trees by hand or all at once: [Measuring trees](#workflow-measure-trees).
- Stem volume, biomass and carbon: [Stem volume, biomass and carbon](#workflow-qsm-biomass).
- A later scan of the same plot: carry this segmentation over with [Two scans of one plot](#workflow-two-epochs).
- Hand the result on: [Exporting everything](#workflow-export).

See also: [Terrain](#ground) · [Auto-segment](#segment) · [QC flags](#qc) · [Tree review](#review) · [Selecting points](#selection) · [Saving, undo and where edits live](#saving) · [Measuring trees by hand and automatically](#workflow-measure-trees) · [Stem volume, biomass and carbon](#workflow-qsm-biomass)

<a id="workflow-measure-trees"></a>

### Measuring trees by hand and automatically

*Which tool measures what: calipers for stems and branches, heights, lines and areas by hand, and DBH, height and crown for every tree at once.*

PointCloudLabeler measures trees two ways. **By hand**, as in the field: you put the calipers on a stem or a branch, click the root and the top of a tree, or draw a line on the ground, and you see exactly what was measured. **Automatically**, for every segmented tree at once: the Metrics tab fits each stem and gives DBH, height and crown for the whole plot. Use the hand tools to check the automatic numbers on the trees that matter, and where the scan is too thin for a fit.

#### Pick the tool

| You want | Use | What it needs |
|---|---|---|
| A diameter at any height, quickly | [Virtual caliper](#caliper): **Pick stem point** | nothing: no segmentation |
| DBH, height, lean and crown of one tree in one click | [Click-to-measure-tree](#treehandle): **Pick a stem** | nothing: no segmentation |
| DBH, d6, a taper series, height and stem length, kept on record | [Stems](#stems) | a tree isolated in Tree review |
| A branch's base diameter and length | [Branches](#branches) | a tree isolated in Tree review |
| The height between two points (a root and a top) | [Height](#height): **Pick two points** | nothing |
| A straight 3D distance | the measure tool, <kbd>M</kbd> | nothing |
| Lengths, areas, contours, volumes, profiles | [Survey](#survey) | the ground classified, for contours and volumes |
| DBH, height and crown of every tree | the [Metrics tab](#metrics-module): **Compute metrics** | trees segmented, ground classified |
| Per-hectare figures for the plot | [Plot boundary](#plotbound) | the per-tree metrics |

All the hand tools are in the **MEASURE** group of the activity bar, except Branches, which is in **EDIT**.

#### A stem by hand: the Stems panel

1. Isolate the tree in [Tree review](#review); all of its points are then loaded.
2. Open **Stems**. Choose which points to measure on: **whole tree**, **stem-labelled** (after the forest pass, Tree Skeleton Transfer or leaf–wood separation), or **cut stem** cut out with **Lasso**.
3. Check the ground. Heights are measured from the classified ground under the stem; with no ground class, from the stem's lowest point. Use **pick** to click the ground beside the stem instead.
4. Press **DBH 1.3 m** or **d6 6 m**, type any height, or press **Pick height** and click the stem. The panel draws the section with the caliper jaws closed on it. Turn the jaws, or drag a jaw onto the bark where stray points sit outside it.
5. Press **Save as DBH**, **Save as d6** or **Save as other**.
6. For the taper, set **Taper series from** and **m every**, and press **Read series**: a diameter every step up the stem, each saved at its height.
7. Press **Tree height** for the height from the ground to the highest point, and **Follow the stem** or **Click along the stem** for the stem's length.
8. Under **Export**, **Stems CSV** gives DBH, d6 and height per stem; **Readings CSV** every reading with its height above ground.

The stem is followed up from its foot by circles fitted to thin slabs, so the section lands on the stem even where a branch leaves it. Everything is kept in `branches.json` in the dataset folder.

#### A branch by hand: the Branches panel

1. With the tree isolated, open **Branches**, press **Lasso**, draw round one branch and press **New branch from selection**. The branch keeps its colour from then on.
2. **Section at base** reads the base diameter at the base offset from the end nearer the stem (or **Pick section** to choose the place); **Save as base diameter**.
3. **Click along the branch** from base to tip, or **Follow the branch**, or **Straight** for the chord; **Save as branch length**.
4. Export **Branches CSV** (one row per branch) or **Measurements CSV** (one row per reading).

#### Quick readings

- **Virtual caliper** — **Pick stem point**, then click a stem anywhere. You get the diameter in a thin slab at that height, its fit error and how much of the stem's circumference was seen (1.0 all round, 0.5 one side).
- **Click-to-measure-tree** — **Pick a stem**, then click any point on a stem. One click gives DBH at 1.3 m above the ground, total height, lean and its bearing, and crown radius, and draws the stem's centre line in the view.
- **Height** — **Pick two points** and click the two ends in either order. The panel gives the height difference, the straight and horizontal distance and the angle; a scale stands in the view. Type a **Note**, press **Keep**, and **CSV** saves the kept readings.

Each of these keeps a list you can save as CSV. The list stays for the session: close the panel and open it again on the same dataset and it is there, but it is not saved with the dataset.

#### Every tree at once: the Metrics tab

1. Segment and review the trees first ([From a plot to reviewed trees](#workflow-segment-plot)).
2. Open the **Metrics** tab, pick the **Dataset**, and press **Compute metrics**. The defaults: **Crown cell** 0.25 m, **DTM cell** 0.5 m, **Breast band** 1.2–1.4 m. Each tree gets its height above the ground, DBH from a circle fitted in the breast-height band (or the forest pass's own stem circle, where that is newer), basal area, crown area and diameter, and stem position.
3. Where stems lean or branches crowd breast height, open **Stem fit · RANSAC** and press **Refine DBH (RANSAC)**: circles in thin slices along the stem's own axis, the DBH read at 1.3 m. The refined value replaces the first one everywhere.
4. See the result on the trees: the colour mode **Tree metrics** in [Display](#display) paints each tree by **Height**, **DBH**, **Crown**, **Lean** or **QC flag**; the Look **Stand map (DBH)** does it in one click.
5. Press **Export CSV** for the table.

#### Check against the field

Measure a few trees by hand and compare. With a crew's tally, [Field validation](#validation) matches their trees to yours and reports the bias and the RMSE of DBH and height. Trees the automatic fit missed show as *DBH missing* in Tree review and as critical flags in [QC — flags](#qc).

> The measuring tools work in the **Measuring (parallel)** Look: a parallel projection (<kbd>5</kbd>) keeps the scale true everywhere on screen.

Next: [Stem volume, biomass and carbon](#workflow-qsm-biomass) or [From trees to an inventory report](#workflow-inventory-report).

See also: [Stems](#stems) · [Branches](#branches) · [Virtual caliper](#caliper) · [Click-to-measure-tree](#treehandle) · [Height between two points](#height) · [Survey](#survey) · [The Metrics tab](#metrics-module) · [Field validation](#validation) · [From a plot to reviewed trees](#workflow-segment-plot)

<a id="workflow-qsm-biomass"></a>

### Stem volume, biomass and carbon

*Per-tree metrics, a quantitative structure model (QSM) of every stem with a confidence interval, then biomass, carbon and CO₂-equivalent with their uncertainty.*

A quantitative structure model (QSM) describes each tree as a chain of fitted cylinders. From it PointCloudLabeler reads the stem volume, with a 95 % confidence interval that says how well the stem was seen, and from the volume the woody biomass, carbon and CO₂-equivalent, each with its own interval. Everything is in the **Metrics** tab ([Metrics](#metrics-module)).

Before you start you need the trees segmented and reviewed ([From a plot to reviewed trees](#workflow-segment-plot)) and the ground classified. Labels for leaf help: when the cloud carries leaf labels (from the forest pass with **Write stem / branch / leaf**, or the **Leaf–wood** drawer of Auto-segment), the QSM is fitted to the wood only, and the leaves still count towards the tree's height. A cloud without them is modelled from all its points.

#### 1. Measure the trees

1. Open the **Metrics** tab and pick the **Dataset**.
2. Press **Compute metrics**. Every tree gets height (its highest point above the terrain model), DBH (a circle fitted in the 1.2–1.4 m band), basal area, crown area and diameter, and stem position.
3. Optional: open **Stem fit · RANSAC** and press **Refine DBH (RANSAC)**. Defaults: **Stem band** 1–3 m, **Inlier tol.** 0.03 m, **Iterations** 600, **Min inliers** 12. A tree keeps its first DBH when too few slices agree on a stem.

#### 2. Fit the stem QSM

1. Open **Stem QSM · taper + volume**. Defaults: **Slice height** 0.25 m, **Min points / slice** 15, **Min tree height** 3 m (shorter trees are skipped).
2. Decide whether to model the branches too (the table below).
3. Press the button. Each stem is cut into horizontal slices, a circle fitted to each, and the volumes between them summed. The per-slice fit errors give the stem volume's 95 % interval, and each slice records how much of the circle was seen (12 sectors).
4. Read the line under the buttons: **Σ stem volume** with its 95 % CI, the number of trees, and with branches the **Σ branch volume** and the total.

| You want | Choose | The button reads |
|---|---|---|
| The stem only | leave **Fit branches** unticked | **Compute QSM (stem)** |
| A fast branch volume, no hierarchy | tick **Fit branches**, then **Simple (one cylinder / component)**; **Branch voxel** 0.10 m | **Compute QSM (stem + branches)** |
| A full model with branch order and parent–child links | tick **Fit branches**, then **TreeQSM (Raumonen 2013)** | **Compute QSM (TreeQSM)** |

TreeQSM has no cover size to set: it fits eight models over a range of cover sizes and keeps the one whose cylinders sit closest to the points. The branch volume counts the branches only, so the stem is not counted twice in the total.

The result is cached in `qsm.json` beside the dataset, so reopening the project does not recompute it.

#### 3. Check the model

1. Press **Show tubes**: every tree's cylinders appear in the editor's view — green measured all round, yellow from one side, orange corrected, red a gap bridged with no points.
2. In the table, **Conf.** is the mean share of the stem's circumference seen (1.0 fully encircled). Low values on most trees mean the stems were seen from one side only; another scan position helps more than any setting.
3. In [QC — flags](#qc), *QSM log* marks a tree whose stem thickens markedly upwards or whose branch volume is mostly bridged gaps, and *height–DBH curve* a tree far off the curve fitted to the plot's own trees.

#### 4. Give the trees their species

Biomass needs the wood density of each tree's species. In [Tree review](#review), set a tree's **Species**, or narrow the list with the filters and press **Assign → N trees** to give the shown trees one species at once. The assignments are kept in `species.json`. Trees without one use the fallback species below.

#### 5. Biomass and carbon

The **Biomass & carbon** section appears once a QSM exists.

1. Choose the **Fallback species** for unassigned trees, or **Custom…** and type your own values.
2. Check **Wood density** (basic density, kg/m³), **Density ±1σ**, **Carbon fraction** and **Branch vol. ±** (the relative uncertainty of branch volume, 25 % by default).
3. Read the plot totals: **Σ biomass**, **Σ carbon** and **Σ CO₂e**, each ± its 95 % CI, and **Fallback trees**: how many trees fell back to the default species.

| Fallback species | Wood density | Carbon fraction |
|---|---|---|
| Scots pine | 400 ± 25 kg/m³ | 0.50 |
| Norway spruce | 385 ± 25 kg/m³ | 0.50 |
| Birch | 490 ± 30 kg/m³ | 0.50 |
| Aspen | 400 ± 30 kg/m³ | 0.50 |
| Oak | 650 ± 40 kg/m³ | 0.48 |

Woody biomass = density × (stem + branch volume); carbon = biomass × carbon fraction; CO₂e = carbon × 44/12. The intervals combine, in quadrature, the QSM's stem-volume interval, the branch-volume uncertainty, and each species' density and carbon-fraction errors. The values you set are remembered on this computer and shared with the [Report](#report).

#### 6. Take the results with you

- **Export CSV** writes every column of the table: metrics, the RANSAC DBH, stem volume and its CI, branch and total volume, biomass, carbon and CO₂e with their CIs.
- **Export .qsm** writes into the dataset's `qsm/` folder one `.qsm` file per tree and a `forest.qsf` manifest (an open format other QSM software reads), `trees.obj` with one object per tree for 3D software (shifted near the origin; the shift is in `trees_origin.txt`), and `trees.ply` in world coordinates, coloured by quality.
- **Open .qsm…** draws a `.qsm` or `.qsf` from other software as tubes beside the cloud, to compare.

> Log assortments come from the same QSM: [Stem bucking](#bucking) cuts every modelled stem into sawlog, pulpwood and energy wood.

Next: [From trees to an inventory report](#workflow-inventory-report).

See also: [The Metrics tab](#metrics-module) · [Tree review](#review) · [QC flags](#qc) · [Stem bucking](#bucking) · [One-click report](#report) · [From a plot to reviewed trees](#workflow-segment-plot) · [From trees to an inventory report](#workflow-inventory-report) · [Glossary](#glossary)

<a id="workflow-two-epochs"></a>

### Two scans of one plot

*Put two clouds of one plot on each other, carry the corrected segmentation across with Tree Skeleton Transfer, then measure growth and surface change.*

Two scans of the same plot — two years apart, or a terrestrial scan and a drone flight over it — seldom sit on each other, and segmenting the second by hand repeats work already done. This recipe registers the two clouds, carries the corrected segmentation of the first onto the second through the trees' skeletons, so tree 17 is tree 17 in both, and then measures what changed. The tools are in the **COMPARE** group.

Throughout, the **reference** (or *baseline*) is the cloud taken to be right — usually the earlier one, segmented and reviewed — and the **target** (or *moving* cloud) is the one that moves and receives the labels.

#### 1. Prepare both clouds

1. Import both into one project; each becomes its own dataset ([Opening data](#opening-data)).
2. In each, classify the ground and compute the terrain rasters in [Terrain](#ground). The registration, the growth and the height options of the transfer use them.
3. Segment and review the reference completely ([From a plot to reviewed trees](#workflow-segment-plot)). Every correction made here is carried over.
4. See how far apart they are: in [Layers](#layers), **+ scene** adds the other dataset to the view as an overlay; or open the [second window](#second-window) with the cameras linked in **world**.

#### 2. Build the reference's skeletons

1. Open **Tree Skeleton Transfer** ([TST](#tst)) with the reference open.
2. Under **1. Build skeletons**, check the **Baseline dataset** and press **Build skeletons for** the reference. A TreeQSM is fitted to every tree; the skeletons are kept in `skeletons.bin` beside the dataset. A stopped build resumes from the trees already done.

#### 3. Register: coarse, then fine

Decide by how far off the target is:

| The target is | Use |
|---|---|
| metres off, or tens of metres (a handheld GNSS, a local scanner frame) | **Cloud registration**, then Fine registration |
| centimetres off, the two otherwise georeferenced | **Fine registration** alone, starting **As they stand** |
| at an unknown heading and offset | Fine registration, starting from **Stem maps** or **Global search by surface features** |

**Cloud registration** ([Cloud registration](#register)):

1. **1. Reference and target**: the reference is the cloud with skeletons; the target is the cloud that is off.
2. **2. Measure**: set **Search radius (m)** (30 m by default; how far the skeletons may have to move), keep **allow a small rotation** ticked, and press **Measure**. The skeletons are voted onto the target's stems and crowns and refined tree by tree. Read **Target is off by**, **Stems matched after the fit**, the RMSE and **Confidence**.
3. **3. Check**: draw the skeletons over the target, or the two side by side under one camera.
4. **4. Apply**: **Move** the target by the measured offset. This is a lossless georeference shift: no point is rewritten, and **Undo the move** shifts it back. A rotation is not applied by the shift; it stays in the stored measurement, which the transfer uses.

**Fine registration** ([Fine registration](#finereg)), for the last centimetres in six degrees of freedom:

1. **1. Reference and moving**: pick the two datasets.
2. **2. Start**: **As they stand** after Cloud registration; otherwise **Automatic coarse search by stems and crowns** (needs the ground in both), **Stem maps — where the stems stand, how thick they are**, **Global search by surface features**, **The stored skeleton alignment** or **A manual offset**.
3. **3. Measure**: keep the defaults (**Objective** symmetric, **Freedom** full, **Finest cell (cm)** 5) and press **Measure**. Nothing moves yet. Read the error bars, **A moved point's uncertainty**, and **Constraint**: a flat field constrains only height and tilt, and the panel says so.
4. **4. Apply**: **Write** the moved copy. A new dataset is written beside the source with every label kept; the source is never touched. Use the copy as the target from now on.

#### 4. Transfer the labels

1. Back in Tree Skeleton Transfer, under **3. Transfer labels to target**, pick the **Target dataset**.
2. If the panel says *The two clouds are not in the same height*, set **baseline height** and **target height** to the height above the ground surface (both need the ground class).
3. Press **Transfer** and confirm. A target point within **Max NN distance** of a skeleton takes that tree's id and its stem or branch class; with **label points beyond the threshold** ticked (the default), a point farther out still takes the nearest tree's id, without a class, so a leafy crown stays with its tree. The target's existing labels are replaced.
4. **4. Compare** shows baseline and target side by side under one camera, with **Save view** to come back to the same view later.
5. Open the target and review it with [Tree review](#review): new trees, fallen trees and points too far from any skeleton need your eye.

#### 5. Measure the change

**Tree growth** ([Tree growth](#growth)) — per tree, with the later epoch open:

1. Choose the **Reference epoch** (the earlier dataset). Both must be segmented and have the terrain model.
2. Set **Interval** (years; 5 by default), **Match radius** (1.5 m) and **Form factor** (0.50; the volume increment is basal area × height × form factor, not a QSM volume).
3. Press **Compute growth**. Read **Matched trees**, **Mean ΔDBH**, **Mean ΔHeight**, **Σ Volume incr.**, **Harvested / fallen** and **Ingrowth / new**.
4. **Colour trees by Δ DBH** or **by Δ height** shows it on the trees; **Export CSV** saves the table.

**M3C2 change detection** ([M3C2](#m3c2)) — for the surfaces, tree or not:

1. With the later epoch open, pick the reference epoch.
2. After a fine registration, press **Use the registration's error** so the level of detection counts the registration's own uncertainty (otherwise **Reg. error** is 0.02 m).
3. Press **Compute M3C2**. The mean, median and standard deviation of change, and the share that is **Significant** at 95 %, appear in the panel; the change map is a layer in [Layers](#layers). Positive means the open cloud lies above the reference.

> A drone or aircraft cloud over a terrestrial plot? [ALS ↔ TLS join](#crosssensor) matches the crowns from above to the stems from the ground and reports the detection rate by diameter class.

Both results also go into the [Report](#report).

See also: [Cloud registration](#register) · [Fine registration](#finereg) · [Tree Skeleton Transfer](#tst) · [Tree growth](#growth) · [M3C2 change detection](#m3c2) · [The second window](#second-window) · [ALS ↔ TLS join](#crosssensor) · [From a plot to reviewed trees](#workflow-segment-plot)

<a id="workflow-inventory-report"></a>

### From trees to an inventory report

*Plot boundary and expansion factors, the stand summary, density metrics, log bucking and a thinning plan, gathered into one self-contained report.*

Per-tree numbers become an inventory once they are tied to an area. This recipe sets the plot's boundary and edge correction, reads the stand summary, adds canopy density, log assortments and a thinning plan, and writes it all as one report.

Before you start you need the trees segmented and reviewed ([From a plot to reviewed trees](#workflow-segment-plot)) and their metrics computed in the **Metrics** tab. For volumes, log assortments and biomass you also need the stem QSM ([Stem volume, biomass and carbon](#workflow-qsm-biomass)).

Each dataset is one plot. For a stand measured on several plots, import each plot as its own dataset into the same project and go through the steps below for each; to run the same steps over many plots unattended, see [Command line and automation](#command-line).

#### 1. Set the plot boundary

1. Open **Plot boundary + expansion factors** in the **MEASURE** group ([Plot boundary](#plotbound)).
2. Choose **Circular** — type the centre and **Radius (m)**, press **Pick centre from cloud**, or **Auto-fit** — or **Rectangular** — type **X min / max** and **Y min / max**, or **Auto-fit from tree bbox**.
3. Press **Apply boundary**. It is saved beside the dataset as `plot.json`, and the Report, the Thinning simulator and the Inventory tab all read it.
4. Choose the edge correction under **Edge corr** (the table below). The Inventory tab, the Thinning simulator and the report count boundary trees the same way.
5. Read **Stems / ha**, **Basal area / ha**, **Lorey's mean H** and, with a QSM, **Stem volume / ha** with its 95 % interval.

| Edge correction | A tree near the boundary counts |
|---|---|
| **None** | 1 if its stem centre is inside, 0 if not. Fast, but biased |
| **Halfcount** | 0.5 within the buffer you set |
| **Crown area** | the share of its crown disc inside the plot. The most defensible in mixed stands |

Each tree stands for its weight divided by the plot area in hectares — its expansion factor, the number of trees per hectare it represents. A 0.05 ha plot gives a whole tree an expansion factor of 20.

#### 2. The stand summary

1. Open the **Inventory** tab ([Inventory](#inventory-module)), pick the **Dataset** and press **Analyze inventory**.
2. Read the cards — **Trees**, **Stems/ha**, **Mean height**, **Dominant height**, **Mean DBH**, **Basal/ha** — then the DBH and height distributions, the DBH × height scatter and the tree map.
3. Check the line under the cards: per-hectare figures use the plot boundary when one is set, otherwise the dataset's bounding box, which overstates the area of an irregular plot.

#### 3. Canopy density

1. Open **Forestry density metrics** in the **ANALYSE** group ([Density metrics](#density)). It needs the terrain model.
2. Keep **Cell size (m)** 2, **Min height (m)** 0.2 and **Canopy threshold (m)** 2, or set your own, and press **Compute density metrics**.
3. Twelve height-above-ground rasters are written to the dataset's `density/` folder (`.asc` and `.tif`) and can colour the ground; the **Plot summary** adds Lorey's mean height, dominant height and plot basal area. **Export CSV** saves it, and the report takes the summary from here.

#### 4. Log assortments

1. Open **Stem bucking (log assortments)** ([Stem bucking](#bucking)). It needs the stem QSM.
2. Set **Stump height (m)** (0.10) and the **Currency**, and check the assortments: Sawlog to a 16 cm top, Pulpwood to 7 cm, Energy to 5 cm, each with its log lengths and price per m³. Your table is kept for every project, and [Stem taper](#taper) uses it too.
3. Read the **Plot totals** and **Total revenue**; **Export CSV** gives the logs per tree. Stump, logs and residue add up to the QSM's stem volume.

#### 5. A thinning plan

1. Open **Thinning simulator (harvennus)** ([Thinning simulator](#thinning)); press **Compute per-tree metrics** if it asks.
2. Set **Target BA (m²/ha)** (18 by default) and the **Strategy**: low thinning, quality, mixed or high thinning.
3. Set the **Strip roads (ajourat)**: **Heading (°)**, **Spacing (m)** 20, **Width (m)** 4, and the **Boom reach (m)** 10.
4. Read what is removed — **Basal area (m²/ha)**, **Trees**, **Volume**, **Revenue (est.)** — and **Export removed CSV**. The plan is advice only: nothing in the cloud changes.

#### 6. Write the report

1. Open **One-click report (HTML / PDF)** in the **ANALYSE** group ([Report](#report)).
2. Fill in **Project name** and **Description**; check **Plot area (ha)**, the **Fallback species** and the currency.
3. Under **Report sections**, each section says whether its data is there — per-tree metrics, QSM volume, biomass, density metrics, field validation, tree growth, M3C2, stem taper. Compute what is missing in its panel first.
4. Press **Download report** for one self-contained `.html` file, or **Open preview**. To get a PDF, print the HTML from the browser.

> The report states where its plot area came from — a measured boundary, a bounding box or your own figure — and every per-hectare number divides by it. With the boundary, it also counts only the trees inside it, with your edge correction. Set the boundary first.

See also: [Plot boundary](#plotbound) · [The Inventory tab](#inventory-module) · [Density metrics](#density) · [Stem bucking](#bucking) · [Thinning simulator](#thinning) · [One-click report](#report) · [Stem volume, biomass and carbon](#workflow-qsm-biomass) · [Command line and automation](#command-line)

<a id="workflow-tiles"></a>

### Tiled data: tiles as one cloud and back

*Import LAS/LAZ tiles as one cloud, segment and correct across the tile borders, and write the same files back with tree ids — or cut any dataset into tiles on a grid.*

Large areas are often delivered as square tiles, each with a buffer that reaches into its neighbours. On a tile border a branch can be in one file and its stem in the next, so a segmentation is hard to correct one tile at a time. PointCloudLabeler imports the tiles as **one cloud**: segmentation, Tree review, edits and the label transfer see one cloud, and a branch keeps its stem's tree id whichever tile it is in. Export writes the same files back.

#### Import the tiles as one cloud

1. Open several LAS/LAZ files — Ctrl- or Shift-click them in the **File…** dialog, or drop them on the window — or a folder of them ([Opening data](#opening-data)). PointCloudLabeler asks: **One cloud from the tiles** or **Each on its own**.
2. Choose **One cloud from the tiles**. The import dialog, **Import N tiles as one cloud**, has a **Tiles** section; the columns are read from the first file, and every tile must have each column you pick (their order in the files may differ).
3. **Overlapping buffers**:

| Choice | Use it when |
|---|---|
| **one copy of a point both tiles have** (default) | the buffers are exact copies of the neighbour's points: a point at exactly the same place is kept once, and the copy is remembered so the export writes it back |
| **each tile's own square** | the buffers are not exact copies (normalised or thinned tile by tile): each tile keeps only its own square. Give the **Tile size** the tiles were cut on, or leave it empty to use the middle of each overlap as the border |
| **keep every copy** | you want every point of every file, copies included |

4. Tick **Each tile was segmented on its own** when the tiles already carry tree ids from another program that numbered each tile from 1: the ids are made distinct, and trees cut at a seam are joined (as merges you can see and undo in [Tree review](#review)).
5. Press **Import**. One dataset is made, on the grid of the first file.

A single LAS/LAZ can be imported the same way: tick **Keep as a tile** under **More options**.

Each point remembers its tile and its place in its file (12 bytes a point), as the columns `source_tile` and `source_index`. Colour by `source_tile` in [Display](#display) to see the tile borders.

#### Work across the borders

- **Layers** shows **Source tiles (N)**: the tile map, each file's extent drawn over the cloud with its number and name (**tile names on the map** hides them). With **each tile's own square** the extents are dim and the squares bright.
- [Segment](#segment) runs over the whole cloud, so a tree on a border gets one id. For an area too large for one run, **Block size** splits it into blocks with a **Block margin** around each (at least the widest crown); a tree belongs to the block its stem stands in, so it keeps one id across the block borders. With 0 the program chooses blocks only when one run would not fit.
- The **tile chips** under the block settings grow only the chosen tiles again: their trees are found with the points around them as the margin, a tree found where it was keeps its id, and the rest of the cloud is not touched.
- Tree review, the editing tools and [Tree Skeleton Transfer](#tst) work as on any dataset. The target of a transfer may be tiled differently from the source.

#### Write the tiles back

For a dataset imported from tiles, **File → Export…** asks what to export: **One file**, or **Back to the N source tiles**. Choose the latter, tick the tiles to write (**all** / **none**), the **Format** (**As each source**, LAS or LAZ) and whether to write **The dataset’s classification**, and press **Export … tiles…**, which asks for a folder.

- Each file is written under its own name: the same points in the same order, every field as it was, with `tree_id` and `semantic_class` added as Extra Bytes. A file that already has those columns gets the values in its own columns.
- Points deleted in the editor are left out. A buffer copy left out at the import gets what its twin got.
- Nothing is cut to fit a file. When a file's own `tree_id` column is too narrow for the dataset's ids, it stays in the file, byte for byte, as `tree_id_in_file`, and the ids go in a new `tree_id`. A LAS 1.2 tile whose points the editor gave a class above 31 is written as LAS 1.4. The export says when either happened.
- The export reads the saved dataset — save first. It never writes into the folder of the source files, and never over a file unless asked. If the source files moved, the command line takes their new folder (`sourceDir`).

#### Cut any dataset into tiles

The **Export cloud** dialog's **More options → Tiles → Split into tiles on a grid** writes one file for every grid cell with points: give the **size**, a **buffer** (points that far past a square go into that file too), an **origin** (empty: a multiple of the size) and the **names** pattern — `{name}`, `{x}` `{y}` (lower-left corner, metres), `{col}` `{row}`. Every other option of the dialog applies to each file. This works for any dataset, not only one imported from tiles.

From the command line or a script these are `dataset.importTiles`, `export.tiles` and `export.grid` ([Command line](#command-line)).

See also: [Opening data](#opening-data) · [Auto-segment](#segment) · [Tree review](#review) · [Layers](#layers) · [Exporting everything](#workflow-export) · [Tree Skeleton Transfer](#tst) · [File formats](#file-formats)

<a id="workflow-export"></a>

### Exporting everything

*Every way out of PointCloudLabeler: point clouds as LAS, LAZ, text, PLY or E57, tables as CSV, rasters as GeoTIFF, survey drawings, QSM files, reports and video.*

Most results are files already: a panel writes them beside the dataset, or a button asks where to save. This page lists every way out. For what each format holds, see [File formats](#file-formats).

#### The point cloud: File → Export…

The cloud with every edit — tree ids, stem / branch / leaf labels, classes, deadwood and any extra columns — leaves through one dialog, **Export cloud**. Open it from **File → Export…** or **Export cloud** in [History](#history). It saves your edits first.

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

The tree id and the semantic label travel as Extra Bytes columns named `tree_id` and `semantic_class`, so reading the file back into PointCloudLabeler restores them. Other programs see them as extra scalar fields. Every other column goes out in the type the dataset keeps it in — a float, or a double for times, ids and other values a float cannot hold exactly — so no value is rounded on the way out.

#### Rasters

- [Terrain](#ground) writes `dtm`, `dsm` and `chm` into the dataset's `terrain/` folder, each as an ESRI ASCII grid (`.asc`) and a georeferenced GeoTIFF (`.tif`) that opens straight in QGIS or ArcGIS. **Normalize · height above ground** there exports the cloud with Z as the height above ground.
- [Density metrics](#density) writes twelve rasters to `density/`, also as `.asc` and `.tif`.
- A GeoTIFF states the dataset's coordinate system, or the project's when the dataset records none.

#### Tables (CSV)

| Where | Button | Rows |
|---|---|---|
| Metrics tab | **Export CSV** | one per tree: metrics, QSM volume and CI, biomass, carbon, CO₂e |
| QC — flags | **CSV** | every flag, every severity |
| Stems | **Stems CSV**, **Readings CSV** | one per stem; one per diameter reading |
| Branches | **Branches CSV**, **Measurements CSV** | one per branch; one per reading |
| Height, Virtual caliper, Click-to-measure-tree | **CSV** | the kept readings |
| Tree growth, Stem taper, ALS ↔ TLS join | **Export CSV** | one per tree or section |
| Density metrics, Stem bucking | **Export CSV** | the plot summary; logs per tree |
| Thinning simulator | **Export removed CSV** | the trees to remove |

#### Survey outputs

[Survey](#survey) writes into the dataset folder: lines and areas as GeoJSON, DXF and CSV (**Save line (GeoJSON, DXF, CSV)**) in `survey/`; contour lines as GeoJSON and DXF in `terrain/`; volume difference rasters (GeoTIFF) with a JSON summary; ortho images as PNG with a world file and as GeoTIFF; profiles as CSV, SVG and DXF; meshes as PLY and optionally OBJ, STL and DXF in `mesh/`; and points as DXF, a layer per class (**Write DXF**). Each tab adds its own ending to the **File name** (`survey_volume.tif`, `survey_profile.dxf`, …), and a run never replaces a file: it takes the next free name.

#### Models, skeletons, reports, images and video

- **QSM** — **Export .qsm** in the Metrics tab writes `.qsm` files with a `forest.qsf` manifest, `trees.obj` and `trees.ply` into the dataset's `qsm/` folder ([Stem volume, biomass and carbon](#workflow-qsm-biomass)).
- **Skeletons** — [Tree Skeleton Transfer](#tst) exports the skeletons as TXT, CSV, PLY, LAS or LAZ, for the whole plot or one file per tree, and side-by-side images of a comparison.
- **Report** — **Download report** in [Report](#report): one self-contained HTML file; print it to PDF from a browser.
- **Figures** — the [Figures tab](#figures-module) renders publication images (PNG) with a specification beside each, so an image can be made again.
- **Video** — in [Views & video](#viewtools), **Record a video of the next animation**, then play a fly-through, a slice or a time lapse: saved as MP4 where the system can encode it, otherwise WebM.

#### New datasets

[Subset / extract](#subset) and Fine registration's moved copy write new datasets inside the project rather than files: open them like any other, or export them as above.

#### Tiles

The dialog's **More options → Tiles → Split into tiles on a grid** writes one file for every grid cell with points, with a buffer if you want one. A dataset imported from tiles can also go **Back to the source tiles**: the same files, written again with the tree ids. See [Tiled data](#workflow-tiles).

> A file you send on contains whatever the export put in it — the coordinates, the tree ids, any extra columns. Untick what the recipient should not get.

See also: [File formats](#file-formats) · [Saving, undo and where edits live](#saving) · [History](#history) · [Survey](#survey) · [Terrain](#ground) · [The Metrics tab](#metrics-module) · [One-click report](#report) · [Views & video](#viewtools) · [The Figures tab](#figures-module) · [Tree Skeleton Transfer](#tst)

## Reference

<a id="keys"></a>

### Keyboard shortcuts

*Every keyboard shortcut in the editor, and how to change one: click it in the Keyboard shortcuts panel and press the new keys.*

Every keyboard shortcut in the editor can be changed. The **Keyboard shortcuts** panel, behind the keyboard icon at the bottom of the left bar (with a dataset open), lists every action with its key. The table below shows your own keys too: change one, and it changes here.

Shortcuts with Ctrl on Windows and Linux use ⌘ (Command) on macOS: the program stores them as one "mod" key, so the same shortcut works on both. On macOS keys are shown as symbols, such as ⌘⇧Z. A dash (—) means the action has no key; you can still give it one, or run it from the [command palette](#command-palette).

Shortcuts are ignored while you type in a text box, a number field or a dropdown, so typing a value never runs an action.

#### All shortcuts
##### File
| Action | Key | Notes |
|---|---|---|
| Open data (point clouds, archives, PTX) | <kbd>O</kbd> | See [Opening data](#opening-data). |
| Save edits | <kbd>Ctrl+S</kbd> | See [Saving](#saving). |
| Export cloud | <kbd>unbound</kbd> | LAS, LAZ, TXT, PLY or E57. |

##### Edit
| Action | Key | Notes |
|---|---|---|
| Assign active id to selection | <kbd>A</kbd> | Follows the colour mode: tree id, standing or lying deadwood id, or the stem label in semantic mode. |
| Reset selection to 0 | <kbd>R</kbd> | Unassigns or unlabels the selected points. |
| New tree id | <kbd>N</kbd> | Makes one more than the highest loaded id the active id. |
| Delete selected points | <kbd>Del</kbd> | They can be restored. |
| Restore deleted in selection | <kbd>unbound</kbd> | Brings deleted points in the selection back. |
| Clear selection | <kbd>Esc</kbd> | |
| Undo | <kbd>Ctrl+Z</kbd> | See [History](#history). |
| Redo | <kbd>Ctrl+Shift+Z</kbd> | |
| Label selection as stem | <kbd>1</kbd> | Semantic labels, in any colour mode; Colour by semantic shows them. See [Labels](#labels). |
| Label selection as branch | <kbd>2</kbd> | |
| Label selection as leaf | <kbd>4</kbd> | |
| Remove semantic label | <kbd>0</kbd> | |

##### Mode
| Action | Key | Notes |
|---|---|---|
| Toggle camera / edit | <kbd>Space</kbd> | See [Selecting points](#selection). |
| Toggle measure | <kbd>M</kbd> | Click two points to measure between them. |
| Command palette | <kbd>Ctrl+K</kbd> | Every command and panel by name. |
| User guide (Help) | <kbd>Shift+?</kbd> | The **?** in a panel's title bar opens that panel's page. |

##### View
| Action | Key | Notes |
|---|---|---|
| Top view | <kbd>F1</kbd> | |
| Front view | <kbd>F2</kbd> | |
| Side view | <kbd>F3</kbd> | |
| Toggle Eye-Dome lighting | <kbd>unbound</kbd> | Edge shading that brings out shape. |
| Perspective / parallel projection | <kbd>5</kbd> | Parallel keeps true scale everywhere. |

##### Filter
| Action | Key | Notes |
|---|---|---|
| Toggle hide unassigned | <kbd>H</kbd> | Hides points with no tree id. |
| Isolate active tree | <kbd>I</kbd> | Shows only the active tree; press again to show all. |

##### Colour
| Action | Key | Notes |
|---|---|---|
| Colour by tree id | <kbd>T</kbd> | See [Display](#display). |
| Colour by height | <kbd>unbound</kbd> | |
| Colour by intensity | <kbd>unbound</kbd> | |
| Colour by classification | <kbd>unbound</kbd> | |
| Colour by semantic | <kbd>unbound</kbd> | |
| Colour flat | <kbd>unbound</kbd> | |

#### Keys of a panel

These keys work only while their panel or review is open, and there they come before the keys above: one key press does one thing. So a panel key may share its key with an editor shortcut on purpose — R marks a tree reviewed while [Tree review](#review) has a tree selected, and resets the selection to 0 elsewhere. When the panel has nothing to do with the key (no tree selected, say), the key goes on to the editor's shortcut.

##### Tree review
While the [Tree review](#review) panel is open (not while **merge** is on).

| Action | Key | Notes |
|---|---|---|
| Previous tree | <kbd>ArrowLeft</kbd> | |
| Next tree | <kbd>ArrowRight</kbd> | |
| ✓ Reviewed, then the next tree | <kbd>R</kbd> | With a tree selected; pressing it on a marked tree takes the mark off. |
| ⚑ Flag, then the next tree | <kbd>F</kbd> | With a tree selected; again takes the flag off. |

##### Stem & branch review
While the stem review or the branch review of the forest pass runs ([Auto-segment](#segment)).

| Action | Key | Notes |
|---|---|---|
| Previous stem / branch | <kbd>ArrowLeft</kbd> | |
| Next stem / branch, without marking | <kbd>ArrowRight</kbd> | |
| It is right: mark it and go on | <kbd>Enter</kbd> | **OK ▶** of the stem review, **Right ▶** of the branch review. |
| End the review | <kbd>Esc</kbd> | In the stem review it first ends a click mode. |

##### Stem review
| Action | Key | Notes |
|---|---|---|
| Move: click the centre of the stem | <kbd>M</kbd> | Press again to leave the click mode. |
| Radius: click on the bark | <kbd>R</kbd> | |
| Add: click a stem that has none | <kbd>A</kbd> | |
| Fit the circle (virtual caliper) | <kbd>F</kbd> | |
| Delete the stem | <kbd>Del</kbd> | Deletes the stem, never the selected points. |

##### Branch review
| Action | Key | Notes |
|---|---|---|
| Move the branch to the other tree | <kbd>M</kbd> | An ordinary edit: <kbd>Ctrl+Z</kbd> takes it back. |
| Look at the branch again | <kbd>L</kbd> | |

##### Cross-section slab
While the slab of the [Cross-section slab](#slab) panel is on.

| Action | Key | Notes |
|---|---|---|
| Step the slab back one thickness | <kbd>[</kbd> | Down, for a horizontal slab. |
| Step the slab on one thickness | <kbd>]</kbd> | Up, for a horizontal slab. |

Some keys are fixed and not in the list: while a selection shape is being drawn, Enter or Space finishes a polygon, Backspace or Delete takes back its last corner and Esc drops the shape; Esc also clears a distance measurement and ends a click mode (picking a point, editing stems, dragging trees apart). Each takes the key for itself, so the editor's shortcut on the same key does not run as well.

#### Changing a shortcut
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

Mouse gestures are fixed and not in this list: left-drag rotates, right-drag pans and the wheel zooms; in Edit mode Shift+drag rotates and Shift+click picks a tree id. See [Navigation](#navigation).

See also: [The command palette](#command-palette) · [Moving around the cloud](#navigation) · [Selecting points](#selection) · [Tree ids and labels](#labels) · [The editor window](#editor-layout)

<a id="file-formats"></a>

### File formats

*What PointCloudLabeler reads and writes — point clouds, layers, rasters, drawings, meshes, QSMs — and what is in a project and a dataset folder.*

Everything you open goes through one door — **File → Open Data…**, the **Open data** buttons, <kbd>O</kbd> in the editor, or a drop anywhere on the window — and where it goes follows from its name. Point clouds go to the import, other files open as layers over the cloud ([Opening data](#opening-data)). Point clouds leave through **File → Export…**; everything else is written by the panel that made it ([Exporting everything](#workflow-export)).

#### Point clouds

| Format | Extensions | Read | Written |
|---|---|---|---|
| LAS / LAZ | `.las` `.laz` | LAS 1.0–1.4, point formats 0–10 | LAS 1.2 (point formats 0–3) or LAS 1.4 (6–8) |
| E57 | `.e57` | every scan, poses applied | one point cloud |
| PLY | `.ply` | the vertex properties | binary little-endian or ascii |
| Text | `.txt` `.xyz` `.csv` `.pts` `.tsv` `.dat` | columns by header name or mapped by hand | one row per point |
| PTX | `.ptx` | in the Data tab's PTX importer | — |
| Archive | `.zip` | unpacked into the project's `imports/` folder, then opened | — |

**LAS and LAZ.** The record's own fields come in as columns under reserved names where the point format carries them: `gps_time` (kept as a 64-bit number, so a pulse's time survives to the microsecond), `red`, `green`, `blue`, `nir`, `point_source_id`, `scan_angle`, `user_data` and the flags. Every scalar **Extra Bytes** dimension comes in as a column under its own name, kept exactly: as a float when every value of it is one (8- and 16-bit integers, floats), otherwise — 32- and 64-bit integers, doubles, scaled values — as a double; columns already holding tree ids, semantic labels or deadwood ids can be mapped to those in the import dialog. The coordinate system is read from GeoTIFF keys or OGC WKT, with a vertical part kept as the dataset's vertical datum. Class names from the file's Classification Lookup record are kept and shown in the legend and filters.

On export, the tree id, the semantic label, the deadwood ids and every ticked numeric column go out as Extra Bytes under their names (`tree_id`, `semantic_class`, …), and the standard fields back into the record, in a point format with room for them. LAS 1.2 writes the coordinate system as GeoTIFF keys and holds class codes 0–31; a cloud with a higher code, a scan angle between whole degrees, near-infrared, the overlap flag or a scanner channel is written as LAS 1.4 instead, so nothing is lost. LAS 1.4 writes the coordinate system as OGC WKT and keeps every class code. Class names are written back.

**E57.** The editor's import reads every scan of the file in the world frame (poses applied), cartesian or spherical, with intensity and colour as recorded and each scan's index as `point_source_id`. To pick scans, crop or register scan positions first, use the E57 importer of the [Data tab](#data-tab). An exported E57 is one point cloud with position, intensity, colour, time and returns as standard attributes and every other column in an extension other readers may ignore.

**Text.** Columns are recognised by their header names — x, y, z, intensity, red, green, blue, classification, GPS time, tree id, semantic and others — or numbered `column_1 … column_N` when there is no header, and can be mapped by hand in the import dialog's **Position** and **Fields** (**Change…**). The delimiter is detected. Every other column is carried exactly, under its own name; a reflectance stays its own column and is never taken for the intensity. A text export writes one row per point — x y z, intensity, returns, class, then every column by name — with a **delimiter** of space, tab, comma or semicolon and an optional **header line**.

**PTX and PTS** are structured scanner files: open them in the [Data tab](#data-tab), which lists the scan positions, registers them and exports a combined LAS or LAZ for the editor. The Data tab's XYZ importer also takes `.asc` point files.

#### Layers over the cloud

These open as layers, not as point clouds ([Layers](#layers)):

| File | Drawn as |
|---|---|
| `_traj.txt`, `_traj_map.txt`, `_frames.txt`, `_odometry.txt`, `traj.txt`, `trajectory.txt` | a trajectory: a line, start and end marked |
| `_scan_positions.csv` | scan positions with their names |
| `_targets.csv`, `_stops.csv` | targets with their names; a `diameter` column as a circle |
| `_stems.csv`, `_trees.csv` | stems: a circle at breast height (`ground_z` + 1.3 m, `dbh_cm`) |
| `.geojson`, `.shp` | a region outline |
| `.asc` (ESRI ASCII grid) | a raster surface in a colour ramp |
| `.obj`, `.stl`, `_tubes.ply`, `trees.ply` | a mesh |
| `_pad.ply` | voxel centres |
| `.qsm`, `.qsf` | a QSM, as tubes |

A point table needs `x` and `y` (or `easting` and `northing`) in its header; a point without a height is drawn as a pin through the cloud.

#### Rasters, drawings, meshes and other outputs

| Format | Written by | Read back |
|---|---|---|
| GeoTIFF `.tif` | Terrain, Density metrics, Survey (volume differences, ortho images) | no — use the `.asc` twin |
| ESRI ASCII grid `.asc` | Terrain, Density metrics | as a raster layer |
| GeoJSON `.geojson` | Survey: lines, areas, contour lines | as a region outline |
| DXF `.dxf` | Survey: lines, contours, profiles, meshes, points by class | no |
| CSV `.csv` | the per-tree and per-reading tables of many panels | as layers (names above), a crew's tally in Field validation |
| OBJ, STL, PLY meshes | Survey's Mesh tab; the QSM export | as meshes |
| `.qsm` + `.qsf` | **Export .qsm** in the Metrics tab | **Open .qsm…**, or as a layer |
| PNG + `.pgw` world file | Survey ortho images; Figures (PNG) | no |
| SVG | Survey profiles | no |
| GPX | Rescan advisor: positions as waypoints | no |
| HTML | the Report | no |
| MP4 or WebM | Views & video | no |

A GeoTIFF, a LAS or LAZ export and Survey's GeoJSON state the dataset's coordinate system, or the project's when the dataset records none.

#### The project folder

| Path | Holds |
|---|---|
| `project.json` | the project's name, coordinate system (taken for a dataset that records none) and notes; it is what makes a folder a project |
| `project.db` | the project's database |
| `octrees/<dataset>/` | one folder per dataset (below) |
| `imports/` | what was unpacked from a `.zip` |
| `preprocessing/` | the Data tab's scanner projects; the source files themselves are never changed |

#### A dataset folder

A dataset is a streaming octree with its sidecar files beside it. Copy or move the whole folder, never single files.

| File | Holds |
|---|---|
| `metadata.json` | bounds, offset and scale, coordinate system, the list of columns, scanner type |
| `octree.bin`, `hierarchy.bin` | the points with all their columns, and the octree's index |
| `patches.bin` | your saved edits, kept on top of the points until baked in (History) |
| `treemap.json` | tree merges from Tree review |
| `review.json` | review marks: reviewed or flagged |
| `species.json` | the species of each tree |
| `plot.json` | the plot boundary |
| `branches.json` | branches and stems measured by hand |
| `stems.json` | the RANSAC stem fits of the Metrics tab |
| `qsm.json`, `qsm/` | the QSM cache; the exported QSM files |
| `skeletons.bin`, `qsm_cylinders.csv` | the tree skeletons for Tree Skeleton Transfer, and their cylinders for other software |
| `skeleton_alignment.json` | Cloud registration's measurement |
| `compare_views.json` | the saved views of Tree Skeleton Transfer's comparison |
| `forest/` | the forest pass: its stems (`seeds.json`), trees, suggestions, report and the stem review's marks (`seed_review.json`) |
| `terrain/`, `terrain.bin` | DTM, DSM, CHM and contour lines; a cache of the ground grid |
| `density/` | the density rasters |
| `survey/`, `mesh/` | Survey's outputs |
| `layers/` | analysis layers saved with the dataset, such as an M3C2 change map |

> Importing a file whose name matches a dataset already in the project asks first. **Keep both** (the default) imports it under a new name beside it (`plot_2`); **Replace** rebuilds that dataset, and its `patches.bin`, `treemap.json`, `review.json`, `species.json`, `plot.json` and `branches.json` are deleted with the old points; **Cancel** imports nothing. On the command line, `dataset import` refuses unless given `--if-exists keep` or `--if-exists replace`.

See also: [Opening data](#opening-data) · [Exporting everything](#workflow-export) · [Projects](#projects) · [Layers](#layers) · [The Data tab](#data-tab) · [Your data and privacy](#data-and-privacy)

<a id="command-line"></a>

### Command line and automation

*The headless binary: the same analyses as a command line, a terminal console, an HTTP API and an MCP server, for scripts, servers and batch runs over many plots.*

The analyses behind the panels — import, ground classification, terrain, segmentation, per-tree metrics, stem fits and QSMs, QC, review verdicts, skeleton transfer, registration, change detection, exports and the report — also run with no window at all: on a compute server, over SSH, from a script or from another program. They are in a separate program, the **headless binary** `pointcloudlabeler`, which needs no graphics, GTK or web view.

The installers do not include it: build it from the source code, with Rust 1.77 or newer, by running `cargo build --release -p pointcloudlabeler` in the `src-tauri` folder of the repository. The result is `target/release/pointcloudlabeler` (`pointcloudlabeler.exe` on Windows).

Every command is one **operation**: the same pass a desktop panel runs, with the panel's defaults, reading and writing the same project and dataset files. `pointcloudlabeler ops list` prints them all.

#### Four ways in

| Surface | Start it with | For |
|---|---|---|
| Command line | `pointcloudlabeler <group> <operation> --flags` | shells, scripts, pipelines, batch runs |
| Console | `pointcloudlabeler tui` | a terminal session, locally or over SSH |
| HTTP API | `pointcloudlabeler serve` | other programs; listens on `127.0.0.1:7878` |
| MCP server | `pointcloudlabeler mcp`, or `/mcp` on the API | AI assistants that speak the Model Context Protocol |

#### The command line

A short session, one plot from the file to the exports:

1. `pointcloudlabeler project new --folder ./evo --name "Evo 2023"`
2. `pointcloudlabeler dataset import --src-path ./plot1001.laz --project-folder ./evo --scanner-type tls`
3. `pointcloudlabeler ground classify --octree-dir ./evo/octrees/plot1001`
4. `pointcloudlabeler ground terrain --octree-dir ./evo/octrees/plot1001 --cell-size 0.5`
5. `pointcloudlabeler segment chm --octree-dir ./evo/octrees/plot1001 --min-height 3`
6. `pointcloudlabeler metrics qsm --octree-dir ./evo/octrees/plot1001`
7. `pointcloudlabeler qc flags --octree-dir ./evo/octrees/plot1001`
8. `pointcloudlabeler export las --octree-dir ./evo/octrees/plot1001 --out-path ./plot1001.laz`

- `--help` at any level lists the groups, the operations and every parameter with its default.
- Results come out as JSON on standard output, so a tool such as `jq` can read them; progress goes to standard error (`--quiet` silences it).
- The exit status is 0 for a result, 1 when the operation failed, 2 for a usage error.
- `pointcloudlabeler run cancel --stage <stage>` from another terminal stops a long run at its next check; it keeps what it finished, as a panel's Stop button does. A stopped `dataset import` (stage `import`) removes the partial dataset.
- `dataset import` never writes over a dataset of the same name: it refuses, unless given `--if-exists keep` (a new name beside it) or `--if-exists replace`.

#### Many plots overnight: recipes

A **recipe** is a JSON file with a list of plots and a list of steps; `pointcloudlabeler recipe example > recipe.json` writes one to edit. `pointcloudlabeler recipe run recipe.json --report report.json` runs every step on every plot, one plot after another, and reports each step's outcome and time. Placeholders such as `{{plot}}`, `{{plotName}}`, `{{project}}` and `{{dataset}}` are filled per plot. A failing step ends that plot's run and the next plot starts, unless the step is marked optional.

#### The console

`pointcloudlabeler tui` shows the project's datasets, the operations, a form for the chosen operation's parameters, and the run with its progress and result. After `qc flags` the result is a table of flagged trees, and keys record each tree's verdict (ok, flag, cleared) into the same `review.json` Tree review writes.

#### The HTTP API and the MCP server

- `pointcloudlabeler serve` listens on `127.0.0.1:7878`; it never connects anywhere. On any other address it refuses to start without a token (`--token`, or the `POINTCLOUDLABELER_API_TOKEN` environment variable), and every request must then carry it.
- `POST /api/ops/<name>` runs an operation with the JSON body as its parameters; with `?async=1` it starts a job whose progress streams from `/api/jobs/<id>/events`. `GET /api/openapi.json` describes the whole API.
- The MCP server offers every operation as a tool, its name with the dot as an underscore (`segment_chm`, `qc_flags`), over standard input and output (`pointcloudlabeler mcp`) or over HTTP at `/mcp` on the API.

An operation runs with the permissions of the process on the machine where it runs, and takes paths on that machine. Expose the API beyond your own computer only with a token and on a network you trust.

#### Things to know

- **One process per dataset.** Do not run a headless operation on a dataset the desktop application has open with unsaved edits: save them first, or close the dataset.
- **What needs eyes stays in the window.** Lassoing, splitting a crown by hand, the reviews and figures are not operations.
- **The same files.** A dataset processed from the command line opens in the desktop application as if its panels had done the work, and the other way round.

#### Read more

The full description of the surfaces is `docs/HEADLESS.md`, and every operation with every parameter is `docs/OPERATIONS.md`, both in the source repository on GitHub (github.com/honkaepp/pointcloudlabeler). `pointcloudlabeler ops describe <operation>` prints one operation's parameters from the binary itself.

See also: [From trees to an inventory report](#workflow-inventory-report) · [Your data and privacy](#data-and-privacy) · [File formats](#file-formats) · [Glossary](#glossary)

<a id="data-and-privacy"></a>

### Your data and privacy

*Nothing leaves your computer: where your projects, settings, the recent list and the crash and memory logs are kept, and what the application remembers on this machine.*

PointCloudLabeler works entirely on your computer. It does not connect to the internet at all: there is no account, no sign-in, no telemetry, no usage statistics, no crash upload, no update check and no automatic update. Your point clouds, measurements and logs stay where they are written until you send them somewhere yourself. Even a web address in this guide, such as the demo dataset's, is not opened by the program: **copy link** beside it copies it for your own browser.

The headless API server ([Command line and automation](#command-line)) only listens; it never reaches out either.

#### Where your work is

Everything about your data is in the **project folder** you chose: the clouds as streaming octrees, your edits, review marks, species, measurements, terrain rasters, QSMs and the outputs of the panels ([File formats](#file-formats) lists them). Exports go wherever you save them. Back up, copy or archive a project by copying its folder. A project renamed in your file manager keeps its place in the recent list; one moved elsewhere shows as *missing* until you press **Locate…** ([Projects](#projects)).

#### Where the application keeps its own files

A few files of the program's own sit in your user profile, in a folder named after the application's identifier, `fi.honkaepp.pointcloudlabeler`:

| System | Settings, recent projects and logs | The web view's storage |
|---|---|---|
| Windows | `%APPDATA%\fi.honkaepp.pointcloudlabeler` | `%LOCALAPPDATA%\fi.honkaepp.pointcloudlabeler` |
| Linux | `~/.config/fi.honkaepp.pointcloudlabeler` | `~/.local/share/fi.honkaepp.pointcloudlabeler` |
| macOS | `~/Library/Application Support/fi.honkaepp.pointcloudlabeler` | kept by the system's web view |

In the first folder:

| File | Holds |
|---|---|
| `settings.json` | your preferences (below) |
| `recentProjects.json` | the recent projects: their folders, up to twelve |
| `crash.log` | errors and crashes, one line each, and on Linux the graphics settings chosen at start |
| `memory.log` | how much memory the application used: a line a minute while a run is going, one every ten minutes otherwise |

Uninstalling the application leaves these files and your projects in place.

#### What the application remembers on this computer

The interface runs in the system's web view, and keeps small conveniences in its storage: where you put each panel, which activity-bar groups are folded and whether the bar shows names, which Display sections are open, the Looks you saved, saved views per dataset, which tours you have seen, the second window's links, which layers each project showed, where the last project was made and its coordinate system, and the Figures tab's settings.

Preferences that should survive a reset of the web view are also copied to `settings.json`: the point size, how heights are shown, the theme, the colour column and ramp, autosave, your keyboard shortcuts, filter presets, the currency, the wood density and carbon fraction behind the biomass, the geodetic data folder, and a few other editing and display choices. None of this describes your data, and none of it leaves the computer. To start from defaults, see [Resetting settings, layout and tours](#trouble-reset).

#### Sending files to someone

- A project folder holds every dataset, edit and review mark in it. To share one plot's result, export what is needed instead ([Exporting everything](#workflow-export)).
- An export holds what you ticked: the coordinates in their real coordinate system, the tree ids, the extra columns. Untick what the recipient should not get, or choose a coarser **Coordinate precision**.
- `crash.log` and `memory.log` contain file paths, which can show your user name and folder names. Read them before attaching them to a public issue ([The window went blank or the app closed](#trouble-crash-logs)).

See also: [Projects](#projects) · [File formats](#file-formats) · [The window went blank or the app closed](#trouble-crash-logs) · [Resetting settings, layout and tours](#trouble-reset) · [Command line and automation](#command-line)

<a id="glossary"></a>

### Glossary

*The words of forest laser scanning and of this program, in plain language: DBH, CHM, QSM, TLS, octree, EDL, M3C2, ICP, TST, expansion factor and more.*

The words this guide and the program use, grouped by subject.

#### Trees and their measurements

| Term | Meaning |
|---|---|
| **DBH** | Diameter at breast height: the stem's diameter 1.3 m above the ground (*rinnankorkeusläpimitta*). The Metrics tab fits it in the 1.2–1.4 m band; the Stems panel reads it at 1.3 m |
| **d6** | The stem's diameter 6 m above the ground; with DBH and height it describes the stem's form, as in some Finnish stem volume models |
| **Basal area** | The stem's cross-section at breast height, π × (DBH/2)², in m². Summed per hectare it is the stand's basal area (m²/ha, *pohjapinta-ala*) |
| **Tree height** | From the ground under the tree to its highest point |
| **Lorey's mean height** | The mean height of the trees weighted by their basal area |
| **Dominant height** | Top height: the mean height of the 100 thickest trees per hectare — 100 × the plot area in hectares, rounded, at least one — over the trees with both a DBH and a height. The same in the Inventory tab, the Density metrics panel and the report |
| **Crown area, crown diameter** | The crown's footprint seen from above, counted in cells, and the diameter of a circle of that area |
| **Lean** | How far the stem leans from vertical, and in which direction |
| **Taper** | How the stem's diameter shrinks with height: a series of diameters up the stem |
| **Stem volume** | The volume of the stem from the ground up, summed from slices of the QSM; or, without a QSM, from a volume function or basal area × height × form factor |
| **Form factor** | The ratio of a stem's volume to a cylinder of its basal area and height; 0.50 by default in Tree growth |
| **Biomass, carbon, CO₂e** | Woody biomass = basic wood density × wood volume; carbon = biomass × carbon fraction (about 0.5); CO₂-equivalent = carbon × 44/12 |
| **Bucking** | Cutting a stem into logs of set lengths and minimum top diameters: sawlog, pulpwood, energy wood (*apteeraus*) |
| **Understory, edge trees** | Trees lower than a set height, or near the edge of the data; the forest pass flags them and never removes them |

#### Plots and stands

| Term | Meaning |
|---|---|
| **Plot** | The measured area; in PointCloudLabeler one dataset (*koeala*) |
| **Plot boundary** | The circle or rectangle that defines the plot's area, saved as `plot.json` |
| **Expansion factor** | How many trees per hectare one measured tree stands for: its weight divided by the plot area in hectares. A tree on a 0.05 ha plot stands for 20 trees per hectare |
| **Edge correction** | How trees near the boundary are weighted: **None** (in or out by the stem centre), **Halfcount** (0.5 near the edge) or **Crown area** (the share of the crown inside). Set in Plot boundary; the report, the Thinning simulator and the Inventory tab use it too |
| **Per hectare** | A plot sum divided by the plot area: stems/ha, m²/ha, m³/ha |
| **Thinning** | Removing part of the trees to a target basal area, along strip roads (*harvennus*, *ajourat*) |

#### Ground and canopy rasters

| Term | Meaning |
|---|---|
| **DTM** | Digital terrain model: the bare ground's elevation, from the points classified as ground |
| **DSM** | Digital surface model: the elevation of the top surface, canopy included |
| **CHM** | Canopy height model: DSM − DTM, the height of the canopy above the ground |
| **Pit-free CHM** | A CHM built in layers so that small gaps in the canopy do not show as pits |
| **PMF, CSF** | The two ground filters: the Progressive Morphological Filter (fairly even ground) and the Cloth Simulation Filter (slopes, rough terrain) |
| **Height above ground** | A point's height over the DTM below it; **Normalise** writes it as Z |
| **GeoTIFF, ASCII grid** | The two raster files the terrain is written as, `.tif` and `.asc` |

#### Scanners and data

| Term | Meaning |
|---|---|
| **TLS** | Terrestrial laser scanning: a scanner on a tripod, one or several positions |
| **MLS** | Mobile laser scanning: a scanner carried, worn or driven through the plot, handheld included |
| **ULS** | UAV laser scanning: from a drone |
| **ALS** | Airborne laser scanning: from an aircraft or a helicopter |
| **Point cloud** | The scanner's measurements: points with x, y, z and columns such as intensity |
| **Intensity, reflectance** | How strongly a point returned the laser pulse; a reflectance is a calibrated measure of it, kept as its own column |
| **Classification** | A point's class code in the ASPRS scheme; class 2 is ground |
| **Extra Bytes** | Extra columns of a LAS file, each with its own name; tree ids and labels travel in them |
| **CRS, EPSG** | The coordinate reference system, often named by its EPSG code |
| **Scan position** | One place a terrestrial scanner stood; `point_source_id` says which scan a point came from |

#### Segmentation and labels

| Term | Meaning |
|---|---|
| **Segmentation** | Dividing the cloud into trees: each point gets the id of the tree it belongs to |
| **Tree id** | The number of a point's tree (the `tree_id` column); 0 means unassigned |
| **Active tree id** | The id <kbd>A</kbd> gives the selection |
| **Semantic labels** | What a point is part of: 1 stem, 2 branch, 4 leaf, 0 unlabelled (the `semantic_class` column) |
| **Forest pass** | The segmentation that finds the stems first and grows each tree from its stem, labelling stem, branch and leaf |
| **CHM watershed** | The segmentation that finds treetops on the CHM and grows a crown from each |
| **Leaf–wood separation** | Labelling points wood or leaf from the local shape of the points |
| **Deadwood** | Standing and laying dead trees, kept in their own id columns |
| **QC flag** | A sign that a tree may be wrongly segmented or measured: critical, warning or info |

#### Models and comparison

| Term | Meaning |
|---|---|
| **QSM** | Quantitative structure model: a tree described as fitted cylinders, giving its stem and branch volume |
| **TreeQSM** | The QSM method of Raumonen et al. (2013), with branch order and parent–child links |
| **Skeleton** | The centre lines of a tree's stem and branches, taken from its QSM |
| **TST** | Tree Skeleton Transfer: labels carried from a segmented cloud to another cloud of the same plot through the trees' skeletons |
| **Registration** | Putting two clouds of one place on each other |
| **Georeference shift** | Moving a whole dataset by changing its offset, without rewriting a point; undone by the opposite shift |
| **ICP** | Iterative closest point: registration that pairs each point with the nearest in the other cloud and solves the best rigid motion, again and again |
| **Stem map** | Where the stems stand and how thick they are; two stem maps can be matched to register two clouds |
| **Epoch** | One scan of a plot at one time |
| **M3C2** | Multiscale Model to Model Cloud Comparison (Lague et al. 2013): the signed distance between two clouds along the local surface normal, with a level of detection that separates real change from noise |
| **Level of detection** | The smallest change that is significant at 95 %, given the roughness and the registration error |
| **RANSAC** | A robust fit that tries many random small samples and keeps the model most points agree with; refines DBH |
| **Confidence interval (CI)** | The range the true value lies in with 95 % probability, given the stated errors |

#### In the application

| Term | Meaning |
|---|---|
| **Project** | A folder holding datasets, edits and outputs |
| **Dataset** | One point cloud of a project, as a streaming octree with its files |
| **Octree** | The cloud cut into nested cubes, each level a sparser sample, so the view loads only what it needs |
| **LOD** | Level of detail: the sparser levels far away, the dense ones near the camera |
| **Point budget** | The most points drawn at once (Display → Performance; 4 million by default) |
| **EDL** | Eye-Dome Lighting: shading by depth that outlines shapes; Display → Lighting & shading |
| **Look** | A whole display setting for one job, applied in one click |
| **Parallel projection** | A view without perspective, true to scale everywhere; <kbd>5</kbd> |
| **Slab** | A thin slice of the cloud between two parallel planes |
| **Isolate** | Show one tree alone; <kbd>I</kbd> |
| **HPR** | Hidden point removal: showing only what a scanner at one position could see (Scan inspection) |
| **Patches, bake** | Saved edits are kept beside the points in `patches.bin`; **Bake edits to disk** folds them into the points |

See also: [PointCloudLabeler at a glance](#overview) · [Tree ids and labels](#labels) · [File formats](#file-formats) · [Stem volume, biomass and carbon](#workflow-qsm-biomass) · [From trees to an inventory report](#workflow-inventory-report)

## Troubleshooting

<a id="trouble-linux-blank-window"></a>

### Linux: the window stays blank

*The window opens, the menu works, but the page stays empty: what PointCloudLabeler already sets on Linux, what to try next, and what to report.*

On Linux the window is a WebKitGTK web view, and on some machines WebKitGTK draws nothing into it: the window opens, the menu works, the page stays blank. PointCloudLabeler sets what is known to fix this before WebKitGTK starts, so it should not happen. Which machine needs what changes with drivers and WebKitGTK versions, though, so here is what it does and what else to try.

#### What the application already does

At start it looks at the machine and sets these environment variables — only where the variable is not set already; a value you set always wins:

| The machine | Set at start |
|---|---|
| NVIDIA's proprietary driver | `WEBKIT_DISABLE_DMABUF_RENDERER=1` |
| NVIDIA's driver on a Wayland session | also `__NV_DISABLE_EXPLICIT_SYNC=1` |
| No GPU render node (`/dev/dri/renderD*`): a virtual machine, a remote desktop, a container | `WEBKIT_DISABLE_DMABUF_RENDERER=1` |
| Intel or AMD with Mesa | nothing: WebKitGTK's faster default |

What it decided is printed on the terminal at start, as a line beginning `[graphics]`, and written to the crash log, `~/.config/fi.honkaepp.pointcloudlabeler/crash.log`, as a `linux-graphics` line.

#### What to try, in this order

Open a terminal and start the application from it, each time with one more setting (`pointcloudlabeler-editor` is the command the Linux packages install):

1. `POINTCLOUDLABELER_GRAPHICS=safe pointcloudlabeler-editor` — turns WebKitGTK's DMA-BUF renderer off on any machine.
2. `GDK_BACKEND=x11 pointcloudlabeler-editor` — on a Wayland session, runs the window under XWayland.
3. `WEBKIT_DISABLE_COMPOSITING_MODE=1 pointcloudlabeler-editor` — the last resort: no accelerated compositing at all. The window shows, but the 3D view may be slow or missing.

The settings can be combined, for example `POINTCLOUDLABELER_GRAPHICS=safe GDK_BACKEND=x11 pointcloudlabeler-editor`. Once one works, put it in the launcher's command or in your shell profile so it applies every time.

`POINTCLOUDLABELER_GRAPHICS` takes three values: `auto` (or unset) applies the table above; `safe` turns the DMA-BUF renderer off everywhere; `default` sets nothing and leaves WebKitGTK as it is — try it if the automatic choice made things worse. An unknown value counts as `auto`.

#### In a virtual machine

Turn on 3D acceleration in the virtual machine's settings. Without it there is no GPU render node: the application sets the safe renderer by itself and the 3D view still works, drawn by the processor (software OpenGL), but slowly. See [The view is slow or choppy](#trouble-slow-view).

#### What to report

If none of this helps, open an issue on the project's GitHub page (github.com/honkaepp/pointcloudlabeler/issues) with:

- the `[graphics]` line from the terminal or the crash log;
- your distribution and its version;
- the desktop session, X11 or Wayland (`echo $XDG_SESSION_TYPE` tells);
- the GPU, the driver and its version;
- which of the settings above you tried, and what each did;
- the version of PointCloudLabeler (Help → About).

> A window that went blank later, after working, is a different problem: see [The window went blank or the app closed](#trouble-crash-logs).

See also: [The view is slow or choppy](#trouble-slow-view) · [The window went blank or the app closed](#trouble-crash-logs) · [Your data and privacy](#data-and-privacy)

<a id="trouble-slow-view"></a>

### The view is slow or choppy

*Turning and zooming lags: the point budget, point size and lighting, the second window, the right GPU on a laptop, and software rendering in virtual machines.*

The status bar at the bottom of the editor says how the view is doing: **visible** points drawn of those loaded, the octree **nodes**, and **fps**, the frames drawn per second. Turning feels smooth from about 30 fps. If it is far lower, work down this list.

#### Quick fixes, in order

1. **Lower the point budget.** In [Display](#display) → **Performance**, the **Point budget** slider caps how many points are drawn at once: 4 million by default, from 1 to 100 million. Halving it roughly halves the work; the view still streams in detail where you look.
2. **Point size back to 1 px.** In Display → **Points**, larger points fill many more pixels.
3. **Lighting off.** Eye-Dome lighting (Display → **Lighting & shading**) and the **X-ray view** ([Views & video](#viewtools)) are extra passes over every frame.
4. **One cloud at a time.** The [second window](#second-window) runs a whole second editor on the same GPU, and an overlay cloud added with **+ scene** in [Layers](#layers) adds its points to the view. Close what you are not using.
5. **Fewer trees in full detail.** In Tree review, an isolated tree is loaded at full detail; with **Show other trees nearby** and a wide margin, so are its neighbours. Narrow the margin, or show **none** of the neighbours.
6. **Let a run finish.** Segmentation, a QSM or a skeleton build keeps the processor busy, and the view can stutter until it ends.

#### Laptops with two graphics processors (Windows)

PointCloudLabeler asks Windows for the high-performance GPU when it starts. If a laptop still draws on its integrated graphics, choose the GPU for it yourself: in Windows **Settings → System → Display → Graphics**, add PointCloudLabeler, set it to **High performance**, and restart it. Plug the laptop in: on battery, most laptops slow the GPU down. Keep the graphics driver up to date.

#### Virtual machines and remote desktops

Without a GPU, the 3D view is drawn by the processor (software rendering). It works, but slowly. Turn on 3D acceleration in the virtual machine's settings, and use a small point budget (1–2 million). A remote desktop session often has no GPU either; where you can, run PointCloudLabeler on the machine you sit at, or use the headless binary on the remote one ([Command line and automation](#command-line)).

#### Linux

On Intel and AMD graphics with Mesa, WebKitGTK uses its fast path. With NVIDIA's proprietary driver, or after `POINTCLOUDLABELER_GRAPHICS=safe`, a slower but dependable path is used, and `WEBKIT_DISABLE_COMPOSITING_MODE=1` slows the view a lot. Use those only when the window is blank otherwise ([Linux: the window stays blank](#trouble-linux-blank-window)).

#### A big plot

Hundreds of millions of points are fine: the octree loads only what the view needs. What costs is how much is drawn. Two things help besides the budget: [Filters](#filters) hide what you do not need (nothing is deleted), and a [Cross-section slab](#slab) shows a slice instead of the whole plot.

> If the view goes dark with **The graphics context was lost**, press **Recreate the view** and lower the point budget. See [The window went blank or the app closed](#trouble-crash-logs).

See also: [Display](#display) · [The second window](#second-window) · [Views & video](#viewtools) · [Linux: the window stays blank](#trouble-linux-blank-window) · [The window went blank or the app closed](#trouble-crash-logs) · [Glossary](#glossary)

<a id="trouble-import"></a>

### An import fails or looks wrong

*The file is not offered or not opened, lands in the wrong place, has wrong columns, the wrong scanner type, several scans, or runs out of memory.*

Most import problems are one of the few below. The import dialog itself is described in [Opening data](#opening-data), and what each format brings in in [File formats](#file-formats).

#### The file is not imported

- **It is not a point cloud.** A trajectory, scan positions, stems, a GeoJSON or shapefile region, an ESRI ASCII grid (`.asc`), a mesh or a QSM opens as a layer over the cloud, and a notice says *is a layer*. Look for it in [Layers](#layers).
- **It is a PTX.** PTX files go to the [Data tab](#data-tab), which registers the scan positions and exports a LAS or LAZ for the editor.
- **No project is open.** The **New project** dialog comes first, named after the data; press Enter and the import goes on.
- **The open cloud has unsaved edits.** The new dataset is built but not opened, and a notice says so. Save (<kbd>Ctrl+S</kbd>), then open it from the datasets list in [Layers](#layers).
- **Several files at once** are imported one after another; each waits for the dialog of the one before it.

#### The cloud is in the wrong place, or two clouds do not overlap

- **The coordinate system.** A dataset keeps the coordinate system its file declares. If the file had none, or the wrong one, set it in [Layers](#layers) → **Coordinate system** and press **Apply**: this records the system and moves no point. **File → Export…** can then reproject.
- **Local coordinates.** A scan in the scanner's own frame, next to one in map coordinates, can be kilometres apart. Put them together with [Cloud registration](#register) and [Fine registration](#finereg), or register the scan positions in the [Data tab](#data-tab) before the import.
- **Large coordinates** (map coordinates in the millions of metres) are no problem: a dataset stores an offset and a scale, and keeps the file's precision.
- **Degrees or feet.** PointCloudLabeler measures in metres. A cloud in latitude and longitude, or in feet, must be reprojected to a metric system before the import, or every distance and diameter will be wrong.

#### The columns came in wrong

- **Text, PLY and E57 files:** check **Position** (which columns are X, Y and Z) and **Fields** (intensity, classification, tree id, semantic label and the others — **Change…**) in the import dialog. Names in a header line are matched automatically; a text file without a header has numbered columns, which you map by hand. **Show the first rows** shows what each column holds.
- **Tree ids and labels already in a LAS or LAZ file:** under **Labels**, tick **Use the labels in the file** and check the columns (**Change…**). In a text file, map them under **Fields**.
- **A suspicious tree id range.** After the import the status line gives the tree ids found. *looks saturated — check source column type* means the ids stop at 255 or 65 535: the program that wrote the file stored them in too small a number type, and many trees share one id. Export them again from that program with a wider type.
- **Extra columns missing:** under **Columns**, **Choose…** and **all** carry every numeric column along.

#### The scanner type

The **Scanner** asked in the import dialog — **TLS**, **MLS**, **ULS**, **ALS** or **Other** — tunes the forest pass (mobile scans get their own branch model and the near-tie review). It is set at import and shown in the Layers panel's dataset list; to change it, import the file again and choose **Replace** (see below — what Replace deletes).

#### An E57 with several scans

The editor's import reads every scan of the E57 into one dataset, with each scan's pose applied and its index kept as `point_source_id` (Point QC's wind filter uses it). To leave scans out, crop to an area, or register the scan positions first, use the E57 importer of the [Data tab](#data-tab) and open its combined LAS or LAZ.

#### Memory, disk and time

The import builds a streaming octree on disk and holds only a bounded part of the cloud in memory at a time; a plot of 50–200 million points takes a few minutes. A running import shows at the right end of the module bar, where a click takes you to it, and in the bar above the status line, whose **Cancel** stops it: what it had written is removed (a dataset being replaced stays as it was if the build had not begun). Make sure the disk holding the project has room for the dataset. If the machine runs short of memory during an import, close other programs and the second window, and check `memory.log` ([The window went blank or the app closed](#trouble-crash-logs)).

#### Importing the same file again

A dataset is named after its file. When a dataset of that name is already in the project, the import asks before it converts anything:

- **Keep both** (the default) imports the file under a new name beside it (`plot_2`, shown as *plot (2)*); the dataset that was there stays as it is.
- **Replace** rebuilds that dataset from the file. The dataset open in the editor cannot be replaced: open another one first.
- **Cancel** imports nothing.

> **Replace** deletes the dataset's saved edits, tree merges, review marks, species, plot boundary and hand-measured branches and stems with the old points, and they cannot be brought back. Keep both if you are not sure.

The question comes up however the file comes in: a drop, **Open data…**, a folder of tiles, a `.zip`, or a cloud opened from the Layers panel. The command line's `dataset import` refuses instead, unless given `--if-exists keep` or `--if-exists replace`.

See also: [Opening data](#opening-data) · [File formats](#file-formats) · [Layers](#layers) · [The Data tab](#data-tab) · [Cloud registration](#register) · [Fine registration](#finereg) · [The window went blank or the app closed](#trouble-crash-logs)

<a id="trouble-crash-logs"></a>

### The window went blank or the app closed

*Where the crash log and the memory log are, what the notices after a crash mean, how to get the view back, and what to send in an issue.*

PointCloudLabeler writes what goes wrong to a log on your computer, and says so on screen when it recovers. Nothing is sent anywhere: you decide what to send.

#### Where the logs are

| System | Folder |
|---|---|
| Windows | `%APPDATA%\fi.honkaepp.pointcloudlabeler` |
| Linux | `~/.config/fi.honkaepp.pointcloudlabeler` |
| macOS | `~/Library/Application Support/fi.honkaepp.pointcloudlabeler` |

On Windows, type `%APPDATA%` in the File Explorer's address bar to get there.

- `crash.log` has one line per event: the time (in seconds since 1970), the version and the kind, then the message. A `panic` line is the application failing; `renderer-…` an error the interface caught; `webview` (Windows) the interface's own process dying, with the reason; `linux-graphics` the graphics settings chosen at start on Linux.
- `memory.log` has a line a minute while a run is going and one every ten minutes otherwise: the memory still free on the machine and what the application holds — on Windows also each of the web view's processes — so a run that grew until memory ran out can be seen.

#### "The interface was reloaded…" (Windows)

When the process that draws the interface dies — most often because it ran out of memory — PointCloudLabeler reloads the page and shows a notice at the top, for example *The interface was reloaded at 14:32 because its renderer process exited: it ran out of memory.*, with where it was logged. Press **Dismiss** to close it.

- The application itself kept running: a skeleton build or a transfer that was going continued, and its checkpoints are kept.
- Edits made since the last save were in the page and are lost. **Autosave edits (2 min)** in [History](#history) keeps that loss small.
- If the notice says the browser process exited, restart PointCloudLabeler.

#### "The graphics context was lost"

The view goes dark with this message when the graphics driver was reset — on Windows usually because one frame took too long while the processor was busy. Only the view died: background runs go on, and your edits are kept.

1. Press **Recreate the view**: a new graphics context for the same cloud, with every panel as it was.
2. If it goes dark again, press **Reload the application**: the interface restarts and reopens the same cloud.
3. Then lower the point budget in [Display](#display) → **Performance** ([The view is slow or choppy](#trouble-slow-view)).

#### "Something crashed"

An error screen with the message and its details means a part of the interface failed. **Try to recover** draws it again and keeps the loaded cloud and your edits in memory: save at once with <kbd>Ctrl+S</kbd>. **Reload PointCloudLabeler** starts the interface fresh; unsaved edits are lost. The error is written to `crash.log`.

#### The window closed

Open `crash.log` and look at its last lines for a `panic`, and at the end of `memory.log` for the memory just before. Saved edits are safe in the project; reopen it from the recent list.

#### A blank window at start (Linux)

See [Linux: the window stays blank](#trouble-linux-blank-window).

#### What to send in an issue

Open an issue on the project's GitHub page (github.com/honkaepp/pointcloudlabeler/issues) with:

1. The version — Help → About, or the `v…` on every line of `crash.log`.
2. The operating system and its version, the GPU and its driver; on Linux, X11 or Wayland.
3. What you were doing: which panel or run, and the size of the dataset (the status bar shows the points).
4. The last lines of `crash.log`, and of `memory.log` around the time it happened.
5. Whether it happens again, and whether a smaller point budget changes it.

> The logs contain file paths, which can show your user name and folder names. Read them, and shorten what you do not want public, before you attach them.

See also: [Linux: the window stays blank](#trouble-linux-blank-window) · [The view is slow or choppy](#trouble-slow-view) · [Your data and privacy](#data-and-privacy) · [Saving, undo and where edits live](#saving) · [History](#history)

<a id="trouble-reset"></a>

### Resetting settings, layout and tours

*Put shortcuts, panels, the display and the tours back as they started — one at a time, or all at once with Reset all preferences — or clear the recent projects.*

Everything can be put back from inside the application: one thing at a time, the panel layout with **Reset panel layout**, or every preference at once with **Reset all preferences…**. Renaming two folders while PointCloudLabeler is closed remains the fallback, for when the application does not get that far. Your projects are not touched by any of it.

#### Keyboard shortcuts

Open **Keyboard shortcuts** at the bottom of the activity bar, or **Help → Keyboard Shortcuts** ([Keyboard shortcuts](#keys)). Beside each action, **↺** restores its default and **✕** unbinds it; **Reset all to defaults** restores every one.

#### The tours

- **Help → Take the Tour** runs the editor tour when a cloud is open, and the welcome tour otherwise. The tours run in the main window; the second window has the guide but not the tours.
- The [command palette](#command-palette) (<kbd>Ctrl+K</kbd>) has both: **Welcome tour** and **Take the editor tour**.
- The welcome tour's last slide has a box that decides whether the editor tour starts by itself the first time a cloud is open.

#### Panels and the activity bar

- Drag a panel by its title bar to move it; click the title to fold it. Each panel remembers where you left it.
- A panel dragged off the screen comes back inside the window when the window is resized — on a smaller screen too.
- **«** narrows the activity bar to icons and **»** brings the names back; a group's header folds the group.
- **Reset panel layout** puts every panel back where it first opens, unfolded, and the activity bar and the [Display](#display) sections as they were at first. It is in the [command palette](#command-palette) (<kbd>Ctrl+K</kbd>), under **Display → Appearance → Reset → Panel layout** and in the menu bar under **View → Reset Panel Layout**, and works at once without asking.

#### The display

- A **Look** in [Display](#display) sets the whole display for one job in one click — colours, range, shading, point size, projection — which is the quickest way back from a muddled view.
- Under **Colour**, **Reset** puts the colour range back; the legend in the view has **Reset** too.
- **Appearance** switches between the dark and the white theme.

#### The recent projects

- On the welcome screen, **✕** beside a project removes it from the list; the project itself stays where it is.
- To clear the whole list, close PointCloudLabeler and delete `recentProjects.json` from the settings folder (below).

#### Every preference at once

**Reset all preferences…** — in the [command palette](#command-palette), **Display → Appearance → Reset → All preferences…**, or the menu bar's **Help → Reset All Preferences…**, also from the welcome screen — puts every preference back as after a fresh install: the keyboard shortcuts, your Looks, saved views and filter presets, the panel layout, the theme and the display choices, autosave, the currency and biomass defaults, the geodetic data folder, and the tours, which run again.

- It says what it resets and asks first. Then the window reloads, and the dataset that was open opens again.
- With unsaved edits it does nothing but ask you to save them (or undo them) first, because the reload would lose them.
- It empties the copy in `settings.json` too, so the old values do not come back at the next start.
- Your projects, their datasets, edits, review marks and exports are not touched, nor the recent projects list and the logs.

#### Starting from defaults by hand

When the application does not start far enough to use the reset — or to start completely afresh, the recent projects list included — close PointCloudLabeler and rename both folders below (renaming keeps a copy you can return to). The application makes them again at the next start, and the welcome tour runs again.

| System | Settings folder | Web view storage |
|---|---|---|
| Windows | `%APPDATA%\fi.honkaepp.pointcloudlabeler` | `%LOCALAPPDATA%\fi.honkaepp.pointcloudlabeler` |
| Linux | `~/.config/fi.honkaepp.pointcloudlabeler` | `~/.local/share/fi.honkaepp.pointcloudlabeler` |

On macOS the settings folder is `~/Library/Application Support/fi.honkaepp.pointcloudlabeler`; the web view's storage is kept by the system there.

Both are needed: `settings.json` in the first keeps a copy of the main preferences, and the second keeps the rest; either one alone restores the other's values. The settings folder also holds `recentProjects.json` and the logs — take `crash.log` out first if you still need it. What each folder holds is in [Your data and privacy](#data-and-privacy).

> Your projects, their datasets, edits, review marks and exports are all in the project folders, and none of the above touches them.

See also: [Keyboard shortcuts](#keys) · [Display](#display) · [The editor window](#editor-layout) · [Projects](#projects) · [Your data and privacy](#data-and-privacy) · [The command palette](#command-palette)
