# PointCloudLabeler

**Tree segmentation, editing and label transfer for close-range forest point clouds.**

PointCloudLabeler is an open-source desktop application for tree-level
work on close-range laser scanning point clouds of forest plots,
whatever produced them: terrestrial, mobile and handheld scanners, and
low-altitude airborne lidar from UAVs or helicopters. It streams plots
of hundreds of millions of points from disk and puts the segmentation
itself in the user's hands. Individual trees are found with published
methods, or by a forest pass that finds the stems first and grows each
tree from its stem over the wood, labelling stem, branch and leaf. They
are then reviewed and corrected in the viewport with lasso, split and
merge on the full data — the stems one by one from above at breast
height, as in the field — guided by a quality-control engine that
ranks the trees most likely to be wrong and a review record of what was
checked and decided.

A corrected segmentation is transferred to any other cloud of the same
plot, whether a later epoch or a different sensor, through the trees'
skeletons, so tree identities stay stable across a time series and the
manual correction is done once. Per-tree metrics (height, DBH, taper,
stem volume with confidence intervals, biomass and carbon), terrain
rasters, survey measurements (lengths, areas, contours, volumes, ortho
images, profiles, meshes), side-by-side comparison of epochs in a
second window and exports to LAS/LAZ, CSV, GeoTIFF, DXF and open QSM
files complete the workflow. A Windows installer and Linux packages
(`.deb`, `.rpm`) are on the GitHub Releases page; macOS builds from
source.

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![DOI](https://zenodo.org/badge/1354385548.svg)](https://doi.org/10.5281/zenodo.22824704)

## Status

Version 0.2.0 is the current release: a Windows installer and Linux
packages on the [Releases](https://github.com/honkaepp/pointcloudlabeler/releases)
page, built from this repository. Development continues here. A scientific
article describing PointCloudLabeler is in preparation; a preprint is
on SSRN: <https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7602662>.

> **Licence**: the software is [GPL-3.0-or-later](LICENSE); the
> documentation is [CC BY 4.0](LICENSE-DOCS). Third-party assets
> PointCloudLabeler bundles or embeds keep their own licences,
> reproduced in
> [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md). See
> [Licence](#licence) for the full notice.

## See it work

A five-minute walk-through, no narration: a project, a 2021 terrestrial
scan and a 2023 helicopter scan of the same plot, ground and rasters,
the corrected segmentation carried from one cloud to the other through
the trees' skeletons, review with lasso and undo, Point QC and the QC
flags, and an export with every column along.

https://github.com/user-attachments/assets/9039feec-240b-492b-88a6-8d9d0574f95c

The same steps in text, with the parameter values, are in
[`docs/TUTORIAL.md`](docs/TUTORIAL.md); the full-size video is on the
[Releases](https://github.com/honkaepp/pointcloudlabeler/releases) page
beside the installer.

## Documentation

| Where | What it is |
| --- | --- |
| **[honkaepp.github.io/pointcloudlabeler](https://honkaepp.github.io/pointcloudlabeler/)** | The documentation site: every panel, tab and command-line operation on a page of its own, each feature run on the demo plot — a picture of it in the application, what it found, and the same on the command line with its real output — the workflows as articles, and search. Written from the guide below, so the two never disagree. |
| **Inside the application** | **Help → User Guide** (or <kbd>Shift</kbd>+<kbd>?</kbd>) opens the user guide: every panel and module, step-by-step workflows, a reference and troubleshooting, searchable, offline. The **?** in the title bar of every panel opens that panel's own page. The first start shows a short **welcome tour**, and the first cloud opened a guided **tour of the editor**; **Help → Take the Tour** runs them again. |
| [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md) | The same user guide on GitHub — generated from the topics the application shows, so the two never disagree. |
| [`docs/TUTORIAL.md`](docs/TUTORIAL.md) | One plot from raw LAZ to per-tree biomass, with the parameter values, on the [demo dataset](https://doi.org/10.5281/zenodo.22810788). |
| [`docs/HEADLESS.md`](docs/HEADLESS.md) · [`docs/OPERATIONS.md`](docs/OPERATIONS.md) | The application without its window: command line, console, HTTP API and MCP server, and the generated reference of every operation. |
| [Installation](#installation) · [Linux: a blank window](#linux-a-blank-window) | Windows installer, Linux packages, building from source, and what to do if the window stays blank on Linux. |

<table>
<tr>
<td width="34%"><img src="docs/images/welcome-tour.png" alt="The welcome tour's first slide"></td>
<td width="66%"><img src="docs/images/editor-tour.png" alt="The editor tour lighting up the activity bar, which starts wide with every tool's name"></td>
</tr>
<tr>
<td>The welcome tour, the first time the application opens.</td>
<td>The tour of the editor, the first time a cloud is open. The activity bar on the left starts wide, with the tools' names; <b>«</b> narrows it to icons.</td>
</tr>
</table>

![The user guide inside the application](docs/images/user-guide.png)

*The user guide inside the application: chapters and search on the left, here the page that says which tool measures what. Screenshots of a synthetic plot.*

Where to start in the guide:

- New to the program — [Your first plot, step by step](docs/USER-GUIDE.md#first-steps), then [The editor window](docs/USER-GUIDE.md#editor-layout).
- Segmenting a plot — [Segmenting a plot](docs/USER-GUIDE.md#workflow-segment-plot), [Auto-segment](docs/USER-GUIDE.md#segment), [Tree review](docs/USER-GUIDE.md#review).
- Measuring trees — [Measuring trees](docs/USER-GUIDE.md#workflow-measure-trees), [Stems](docs/USER-GUIDE.md#stems), [Branches](docs/USER-GUIDE.md#branches).
- Volumes and biomass — [QSM, volume and biomass](docs/USER-GUIDE.md#workflow-qsm-biomass), [Metrics](docs/USER-GUIDE.md#metrics-module).
- Exporting and the files involved — [Exporting everything](docs/USER-GUIDE.md#workflow-export), [File formats](docs/USER-GUIDE.md#file-formats), [Glossary](docs/USER-GUIDE.md#glossary).
- Something wrong — [the window stays blank on Linux](docs/USER-GUIDE.md#trouble-linux-blank-window), [the view is slow](docs/USER-GUIDE.md#trouble-slow-view), [an import fails](docs/USER-GUIDE.md#trouble-import), [the app closed](docs/USER-GUIDE.md#trouble-crash-logs), [resetting settings and tours](docs/USER-GUIDE.md#trouble-reset); questions and bug reports go to the [issues](https://github.com/honkaepp/pointcloudlabeler/issues).

## Features

### Editor
- One door for data: File ▶ Open Data…, the Open data buttons, or a
  file or folder dropped anywhere on the window. Point clouds go to the
  import (several one after another), a .zip of point clouds is
  unpacked into the project first, a PTX goes to its importer, a
  project folder opens, and trajectories, scan positions, stems,
  regions, rasters, meshes and QSMs open as layers over the cloud. With
  no project open, one is made for the data and named after it
- Projects renamed in place, folder and all, from the project name in
  the module bar; the recent list follows a project folder renamed or
  moved outside the program
- Out-of-core octree streaming — works on >100 M point plots without
  loading everything into RAM
- Per-point editing with overlays (tree IDs, semantic class — stem 1,
  branch 2, leaf 4 — deadwood channels, custom Extra Bytes from LAS)
- Lasso / rectangular / polygon selection that follows occlusion and
  the visible LOD
- Auto-segmentation: CHM-watershed individual-tree-crown delineation,
  laying-deadwood detection via PCA + DBSCAN
- **Forest pass — stems to trees**: the stems found first, as circles
  in thin slices above the ground and from the flow of every branch
  down to them, then each tree grown from its stem over the wood, the
  foliage going with the branch it hangs from; stem, branch and leaf
  written as semantic labels; trees at the data's edge and understory
  flagged, never removed; the stems corrected by a click (add, merge,
  delete, own tree) and every tree re-grown from them in seconds. Tuned
  and checked against hand-segmented mobile laser scanning reference
  plots and their field-measured diameters
- Stem review as in the field: the forest pass's stems one by one, from
  above in a thin slab at breast height in a parallel view, the doubtful
  first — moved, fitted with the virtual caliper, added or deleted
  there. On mobile scans, a review of the branches a tree nearly gave to
  its neighbour, largest first, each moved to the other tree with one
  key
- Tree review workflow with per-tree isolation, height-band slicing
  and "show neighbouring trees" context; neighbours pulled aside in the
  view (the picture only, the points keep their coordinates) so
  interleaved branches come apart, while lasso and set-id still work on
  what is seen
- Branches cut out by hand and measured as in the field: a branch's
  points lassoed into a branch of its own (painted in its colour from
  then on, so the branches already done stand out), its base diameter
  read with virtual calipers across a section perpendicular to the
  branch — one reading or two at right angles, the jaws draggable —
  and its length clicked along it or followed through its points;
  everything kept beside the dataset and exported as CSV
- Stems measured the same way: calipers across the stem at DBH (1.3 m),
  d6 or any height above the ground — the stem followed up from its
  foot by fitted circles, so a branch leaving it at that height is not
  taken for it — a taper series up the stem, the tree's height and the
  stem's length; on the whole tree, its stem-labelled points, or a stem
  cut out by hand

### Viewing and measuring
- **Looks**: a whole display for one job in one click — canopy height,
  intensity, tree review, stand map by DBH, stems and wood, terrain and
  classes, deadwood, measuring in parallel — and your own saved beside
  them; a Display panel in folding sections and an activity bar in
  folding groups
- A colour ramp stretched on a histogram of the loaded points (2–98 %
  in one click), intensity shading over any colour mode, and a legend
  that hides a class or shows it alone with a click
- Trees coloured one colour each by a measurement: height, DBH, crown,
  lean, QC flag, or growth since an earlier epoch
- Perspective or parallel projection, with a scale bar and a north
  arrow; a section view straight along the cross-section slab, stepped
  through the plot by its thickness; named views saved per dataset
- **Survey**: lengths, areas and heights of a clicked line; contour
  lines of the ground; cut-and-fill volumes; voxel change against
  another acquisition; top and side ortho images; section profiles;
  2.5D and closed 3D meshes; points as DXF
- **Height** between two points (a root and a top) on a scale drawn in
  the view, with helper rings that read from any side
- **Views & video**: X-ray view, fly-through, a slice moved through the
  cloud, a time lapse of epochs — each recorded as video
- A **second window** beside the editor with its own dataset and every
  panel, the two cameras and colour modes linked if wanted; a second
  cloud in the same view clipped by the same extent filter
- Layers from files: trajectories, scan positions, targets, stems
  (CSV), GeoJSON and shapefile regions, ESRI ASCII grids, meshes (OBJ,
  STL, PLY) and QSMs

### Preprocessing (the Data tab)
- Import of ASTM E2807 **E57**, Leica Cyclone **PTX / PTS**, and
  generic ASCII **XYZ / CSV / TXT** scans into editor-ready LAS / LAZ,
  with the scan positions and poses they carry
- Co-registration of scan positions across importers — tie points
  (Kabsch), sphere targets matched by RANSAC, point-to-point and
  point-to-plane ICP, and a multi-station adjustment over the whole
  set

### Analytics
- Ground classification (Progressive Morphological Filter; Cloth
  Simulation Filter)
- DTM / DSM / CHM raster generation (Khosravipour pit-free option) →
  ESRI ASCII grids + **georeferenced GeoTIFFs**
- Per-tree metrics: height, DBH (algebraic, the forest pass's
  breast-height circle, or a stem fit refined from circles in thin
  slices along a straight, possibly leaning axis, scored as a hollow
  stem with a thin bark shell), basal area, crown area, crown diameter,
  stem centroid
- **Quantitative Structure Model (QSM)**:
  - **Slice-based stem fit** with 12-sector angular-coverage
    confidence per slice and an analytical 95 % CI on stem volume
  - **TreeQSM v2** (Raumonen 2013): overlapping-ball cover sets,
    BFS-expanding seed selection (MaxBalls), trunk segmentation as a
    cover-graph walk, branch hierarchy with parent-child + branch
    order, iterative cylinder LSQ fit with MAD outlier rejection,
    monotonic taper enforcement
  - Fitted to the wood only where leaves are labelled; each cylinder's
    quality (seen all round, from one side, corrected, a bridged gap),
    QC flags from the QSM's log and from a height–DBH curve fitted to
    the plot's own trees
  - Written as open `.qsm` files with a `.qsf` manifest, an OBJ and a
    PLY of tubes, drawn as tubes in the view; a `.qsm` / `.qsf` from
    other QSM software opened beside the cloud
- **Cloud registration**: two clouds of one plot that do not sit on
  each other — a TLS plot and the ALS epoch over it — are put together
  from the reference's tree skeletons, voted onto the target's stems and
  crowns (shift over tens of metres plus a small rotation, refined tree
  by tree), checked side by side, and fixed by a lossless georeference
  shift that rewrites no point and is undone by the opposite shift
- **Every column of the LAS record**: GPS time (stored as an f64, so a
  pulse's time comes back to the microsecond), colour, near-infrared,
  scan angle, user data, point source id and the flags are imported as
  columns under their reserved names, coloured and filtered in the
  viewport, and written back where the record keeps them on export, in
  a point format with room for them — as imported, or as edited
- **Tiled data as one cloud**: LAS/LAZ tiles of one area imported as
  one dataset on one grid — the copies in overlapping buffers kept
  once, or each tile cut to its own square — so segmentation, Tree
  review and the label transfer see one cloud and a branch keeps its
  stem's tree id across a tile border; the forest pass in blocks for
  areas too large for one run, or again in chosen tiles only; the tile
  map drawn over the cloud; and the same files written back, point for
  point in their own order, with `tree_id` and `semantic_class`. Any
  dataset can also be cut into tiles on a grid, with a buffer
- **Text, PLY and E57 in and out**: the Editor imports a TXT / XYZ /
  CSV file (columns mapped by name, or by hand in the import dialog,
  every other column carried exact under its own name), a PLY (its
  vertex properties) and an E57 (every scan, poses applied, the scan
  index as the point source id) straight into a dataset, and exports a
  dataset as text, PLY or E57 with every column along — the same
  filters, normalisation and reprojection as a LAS export
- **Fine registration**: two datasets of one plot — two epochs, two
  sensors — put on each other in six degrees of freedom: symmetric
  point-to-plane ICP (Rusinkiewicz 2019; GICP, point-to-plane and
  point-to-point as choices) over a pyramid of decimations with a
  robust kernel, started from an automatic coarse search by stems and
  crowns, a global feature search (FPFH + RANSAC) from any heading, or
  the two clouds' stem maps — where the stems stand and how thick they
  are, matched pair by pair at any heading and offset, no skeletons —
  the translation and rotation with their standard errors from the
  covariance at the solution and from a spatial block jackknife, the
  observability of the fit (a flat field constrains height and tilt
  and nothing else, and the panel says so), and the registration error
  handed to M3C2; applied as a new, moved copy with every label kept,
  the source untouched
- **Biomass + carbon with uncertainty**: per-tree and plot totals,
  species-specific wood density presets (Repola 2006/2008; Kärkkäinen
  2007; Global Wood Density DB), uncertainty propagated in quadrature
  to CO₂-equivalent

### Export
- LAS / LAZ round-trip with Extra Bytes (tree_id, semantic_class,
  deadwood ids, height-above-ground, …); the same export as text
  (TXT / XYZ / CSV), PLY or E57, every column along
- LAS 1.2 with the coordinate system as GeoTIFF keys, or LAS 1.4 with
  it as OGC WKT (the vertical datum joined to it when one is recorded);
  class names from a file's Classification Lookup kept on import,
  shown in the legend and filters, and written back on export
- CSV with all per-tree metrics + QSM uncertainty fields
- GeoTIFF rasters with EPSG metadata
- Survey outputs: lines and areas as GeoJSON / DXF / CSV, contour
  lines, volume difference rasters, ortho images (PNG + world file,
  GeoTIFF), profiles (CSV / SVG / DXF), meshes (PLY / OBJ / STL / DXF)
- QSMs as `.qsm` + `.qsf`, OBJ and PLY; videos as MP4 or WebM

## Installation

### Pre-built binaries (Windows)

Download `PointCloudLabeler-<version>.zip` from the latest release:
<https://github.com/honkaepp/pointcloudlabeler/releases/latest>. The
zip holds the `.msi` installer, `INSTALL.txt`, the licences and the
Corresponding Source of the exact commit the installer was built from
(GPL-3 §6a). Extract it and run the `.msi`.

The installer is not code-signed yet, so Windows SmartScreen shows
"Windows protected your PC" on first run: choose **More info → Run
anyway**. To check the download first, compare its SHA-256 with the
digest the release page shows beside the asset:

```powershell
certutil -hashfile PointCloudLabeler-<version>.zip SHA256
```

### Pre-built packages (Linux)

The same release page has a `.deb` and an `.rpm` package for 64-bit
Linux, built on Ubuntu 22.04 so that they run on it and on everything
newer:

```bash
# Debian 12+, Ubuntu 22.04+ and their derivatives
sudo apt install ./PointCloudLabeler_<version>_amd64.deb

# Fedora 38+
sudo dnf install ./PointCloudLabeler-<version>-1.x86_64.rpm

pointcloudlabeler-editor     # or PointCloudLabeler in the applications menu
```

The package itself is called `point-cloud-labeler`: `sudo apt remove
point-cloud-labeler` or `sudo dnf remove point-cloud-labeler` uninstalls
it. Projects and settings stay where they are.

Both use the distribution's own WebKitGTK 4.1 and GTK 3, which the
package manager installs alongside. If the window opens blank, see
[Linux: a blank window](#linux-a-blank-window) below.

macOS has no installer yet; build from source below.

### From source

PointCloudLabeler is built with [Tauri 2](https://v2.tauri.app) (Rust backend,
React + Three.js frontend).

```bash
# Prerequisites:
#   - Rust 1.77+        (https://rustup.rs)
#   - Node.js 24+       (https://nodejs.org)
#   - Platform build tools:
#       Windows  Visual Studio Build Tools with the "Desktop development
#                with C++" workload — Rust's MSVC toolchain needs the
#                linker. WebView2 ships with Windows 11 and current
#                Windows 10; on an older machine install the Evergreen
#                runtime from Microsoft.
#       macOS    xcode-select --install
#       Linux    WebKitGTK 4.1 and GTK 3 with their headers — the
#                commands for each distribution are just below.
#
# Clone and run:
git clone https://github.com/honkaepp/pointcloudlabeler.git
cd pointcloudlabeler
npm install
npm run tauri dev          # development build with hot reload
npm run tauri build        # release build with installer
```

The first build takes 5–15 minutes depending on hardware. Subsequent
runs are incremental. For a build that matches a release exactly, use
`npm ci` rather than `npm install`: it installs what the lockfile pins.

On Windows the installer lands in
`src-tauri\target\release\bundle\msi\PointCloudLabeler_<version>_x64_en-US.msi`.
(The CI workflow overrides the bundle target to NSIS and produces an
`.exe` instead; a local build follows `tauri.conf.json`, which asks for
an `.msi`. Both install the same application.)

`npm run pack` then zips that MSI together with the install guide as
`PointCloudLabeler-<version>.zip`, ready to hand to someone else.

#### Linux

The system packages Tauri needs (tested on Ubuntu 24.04 with WebKitGTK
2.52; the lists for the other distributions follow the
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)):

```bash
# Debian 12+, Ubuntu 22.04+
sudo apt update
sudo apt install build-essential curl wget file patchelf libssl-dev \
  libgtk-3-dev libwebkit2gtk-4.1-dev libayatana-appindicator3-dev \
  librsvg2-dev libxdo-dev

# Fedora
sudo dnf install webkit2gtk4.1-devel openssl-devel curl wget file \
  libappindicator-gtk3-devel librsvg2-devel libxdo-devel patchelf
sudo dnf group install "c-development"

# Arch
sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl \
  appmenu-gtk-module libappindicator-gtk3 librsvg xdotool patchelf
```

Then Rust and Node as above, and:

```bash
npm ci
npm run tauri dev                 # run it from the source tree
npm run tauri:build:linux         # the .deb and the .rpm
```

The packages land in `src-tauri/target/release/bundle/deb/` and
`src-tauri/target/release/bundle/rpm/`; the bare binary is
`src-tauri/target/release/pointcloudlabeler-editor`. The
`Build Linux packages` workflow in `.github/workflows/` makes the same
two packages on GitHub's Ubuntu 22.04 runner.

#### Linux: a blank window

The window is a WebKitGTK web view, and on some machines WebKitGTK
draws nothing into it: the window opens, the menu works, the page stays
blank. PointCloudLabeler sets what is known to fix that before
WebKitGTK starts, so it should not happen — but which machine needs
what is a moving target, so here is what it does and what else to try.

What the application sets by itself (only where the variable is not
already set; a variable you set always wins):

| The machine | Set at start |
| --- | --- |
| NVIDIA's proprietary driver | `WEBKIT_DISABLE_DMABUF_RENDERER=1` |
| NVIDIA's driver on a Wayland session | also `__NV_DISABLE_EXPLICIT_SYNC=1` |
| No GPU render node (`/dev/dri/renderD*`): a virtual machine, a remote desktop | `WEBKIT_DISABLE_DMABUF_RENDERER=1` |
| Intel or AMD with Mesa | nothing — WebKitGTK's faster default |

What it decided is printed on start (`[graphics] …` on the terminal) and
written to `~/.config/fi.honkaepp.pointcloudlabeler/crash.log`.

If the window is still blank, try in this order, from a terminal:

```bash
POINTCLOUDLABELER_GRAPHICS=safe pointcloudlabeler-editor   # the DMA-BUF renderer off on any machine
GDK_BACKEND=x11 pointcloudlabeler-editor                   # a Wayland session: run under XWayland
WEBKIT_DISABLE_COMPOSITING_MODE=1 pointcloudlabeler-editor # last resort: no accelerated compositing,
                                                           # the 3D view may be slow or missing
```

(`POINTCLOUDLABELER_GRAPHICS=default` does the opposite: it sets nothing
and leaves WebKitGTK as it is.) In a virtual machine, turn on 3D
acceleration in its settings: without it the 3D view still works, drawn
by the CPU (software OpenGL), but slowly. If none of this helps, please
open an issue with the `[graphics]` line, your distribution, desktop
(X11 or Wayland), GPU and driver.

### Without a window: command line, console, API, MCP

The same analyses run with no window at all — on a compute server,
over SSH, from a script, from another program, or from an AI
assistant. The headless binary links no Tauri, GTK or WebKit:

```bash
cd src-tauri
cargo build --release -p pointcloudlabeler
# → target/release/pointcloudlabeler

pointcloudlabeler preprocess import --source-path plot1001.e57   # a scanner project; then register and export
pointcloudlabeler dataset import --src-path plot1001.laz --project-folder ./evo
pointcloudlabeler ground classify --octree-dir ./evo/octrees/plot1001
pointcloudlabeler segment chm --octree-dir ./evo/octrees/plot1001 --min-height 3
pointcloudlabeler qc flags --octree-dir ./evo/octrees/plot1001 | jq '.critical'
pointcloudlabeler metrics plot --octree-dir … --fit rectangular   # stems/ha, m²/ha, Lorey's H
pointcloudlabeler export report --octree-dir … --out-path plot1001.html   # the inventory report
pointcloudlabeler export csv --octree-dir … --out-path plot1001_trees.csv  # the per-tree table
pointcloudlabeler recipe run plots.json      # one recipe, many plots, overnight
pointcloudlabeler tui                        # the console interface
pointcloudlabeler serve                      # HTTP API on 127.0.0.1:7878, MCP on /mcp
pointcloudlabeler mcp                        # MCP server over stdio
```

Every subcommand is one operation of the **operation catalogue** —
about seventy, each the same Rust pass a desktop panel runs, with the
panel's defaults — and the command line, the console, the API and the
MCP tools are generated from it, so they always agree. See
[`docs/HEADLESS.md`](docs/HEADLESS.md) for the surfaces and
[`docs/OPERATIONS.md`](docs/OPERATIONS.md) for every operation and
parameter.

## Quick start

```
Project ▶ New Project…      # picks a folder; project metadata only
File ▶ Open Data…           # or drop it: LAS / LAZ / TXT / PLY / E57 / .zip → octree
Terrain ▶ Classify ground   # PMF or CSF, then the DTM / DSM / CHM rasters
Auto-segment ▶ Forest       # stems → trees; stem / branch / leaf (TLS / MLS)
Auto-segment ▶ Tree crowns  # or CHM-watershed individual-tree delineation
Metrics ▶ Compute           # per-tree height, DBH, basal area, …
Metrics ▶ Stem QSM          # taper + frustum stem volume + 95 % CI
Metrics ▶ Biomass & carbon  # density / carbon fraction → kg, kg CO₂e
Metrics ▶ Export CSV        # per-tree table including QSM uncertainty
```

A step-by-step tutorial is in [`docs/TUTORIAL.md`](docs/TUTORIAL.md),
and a demo dataset to follow it with — two clouds of one plot, a 2021
terrestrial scan with a corrected segmentation and a 2023 helicopter
scan, 1.2 GB — is on Zenodo: <https://doi.org/10.5281/zenodo.22810788>.

## Architecture

```
pointcloudlabeler/
├── src/              # React + Three.js frontend (TypeScript)
│   ├── three/        # WebGL renderer, LOD streaming, picking
│   ├── modules/      # Editor / Preprocessing / Inventory / Metrics / Figures
│   ├── components/   # Reusable panels (Tree review, Ground, …)
│   ├── metrics/      # Biomass + carbon (browser-side math)
│   └── persistence/  # File I/O, octree reader, project store
├── src-tauri/        # Rust backend
│   ├── src/commands/ # IPC commands: octree builder, importers,
│   │                 # QSM (slice + Raumonen 2013), terrain,
│   │                 # co-registration, GeoTIFF, exports
│   ├── src/ops/      # The operation catalogue: every analysis as a
│   │                 # named, typed, headless operation
│   └── src/headless/ # Command line, recipes, console, HTTP API, MCP
└── docs/             # User documentation
```

The Rust crate builds two binaries. The desktop application (feature
`gui`, the default) is the Tauri shell around the commands; the
headless binary (features `cli`, `tui`, `api`, `mcp` — `headless` for
all) is the operation catalogue behind a command line, a console, an
HTTP API and an MCP server, and links no Tauri, GTK or WebKit. The
analysis passes are shared; only the surfaces differ.

Each importer is a self-contained module under `commands/` with its
own UI panel under `components/preprocessing/`, and no importer touches
another's code path.

The QSM machinery lives in `commands/octree.rs` (slice-based stem
fitting, simple branch fit, biomass-ready output) and
`commands/treeqsm.rs` (Raumonen 2013 with overlapping balls + trunk
segmentation + branch hierarchy).

## Testing

```bash
cd src-tauri
cargo test --lib qsm        # the QSM math tests
cargo test --lib            # all backend tests, desktop build
cargo test --no-default-features --features headless   # the same, headless build, plus the surfaces
cd ..
npx tsc --noEmit            # frontend type check
npm test                    # frontend tests, including the source-pinning suites
```

The QSM test suite includes synthetic-data validation of the cone
frustum formula, analytical uncertainty propagation, angular-coverage
confidence, branch cylinder fitting, iterative LSQ on noisy data,
monotonic-taper enforcement, Y-tree hierarchy recovery, and
tilted-stem trunk segmentation.

## Citing PointCloudLabeler

A machine-readable citation is in [`CITATION.cff`](CITATION.cff), and
every release is archived on Zenodo: <https://doi.org/10.5281/zenodo.22824704>
resolves to the latest version, and each version has a DOI of its own
(v0.1.0: [10.5281/zenodo.22824705](https://doi.org/10.5281/zenodo.22824705)).
A scientific article is in preparation, with a preprint on SSRN:
<https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7602662>. Until the
article appears, please cite the Zenodo record of the version you used
and, for the method, the preprint.

If you use a specific algorithm in PointCloudLabeler, please also cite the
underlying reference. Every method below is implemented from its
publication, or ported from the authors' own code where the entry says
so; where this code departs from either, the entry and the module's own
header say how. A citation here is a statement about what the code
does, not a wish — the entries were re-checked against the publications
in 2026 and three of them changed as a result.

**Structure and volume**

- Raumonen et al. (2013) for the QSM algorithm — *Remote Sensing* 5(2):491–520
- Repola (2006, 2008) for Finnish biomass-from-volume conversion
- Taubin (1991) for the algebraic circle fit behind every diameter
  (DBH, QSM slices, taper, the virtual caliper)

**Segmentation**

- Xi & Hopkinson (2022) for treeiso individual-tree isolation —
  *Remote Sensing* 14(23):6116. All three stages are ported from the
  authors' reference implementation (`truebelief/artemis_treeiso`, MIT);
  see THIRD-PARTY-NOTICES.md
- Landrieu & Obozinski (2017) for the ℓ0 cut-pursuit optimiser treeiso
  is built on — *SIAM J. Imaging Sci.* 10(4)
- Li et al. (2012) for the top-down point-cloud tree segmentation —
  *PE&RS* 78(1):75–84
- Popescu & Wynne (2004) for the variable-window idea behind treetop
  detection — the window here is a user-set linear function of height,
  not their species-fitted quadratics

**Ground, terrain and canopy surfaces**

- Zhang et al. (2003) for the progressive morphological ground filter,
  implemented to its eq. 6
- Zhang et al. (2016) for the cloth-simulation ground filter — the idea,
  run as a 2.5D grid cloth over the min-Z surface rather than their 3D
  mass-spring cloth over the inverted cloud; see the module header
- Khosravipour et al. (2014) for the pit-free CHM's layered-maximum
  construction. Each partial layer is closed by a one-cell dilation
  where they interpolate a TIN, so pits wider than a cell survive
- Wang & Liu (2006) for depression filling in the terrain rasters
- Horn (1981) for slope and aspect; Zevenbergen & Thorne (1987) for
  curvature; Riley (1999) for the terrain ruggedness index;
  Weiss (2001) for the topographic position index;
  Beven & Kirkby (1979) for the topographic wetness index;
  McCune & Keon (2002) for the heat load index

**Registration, change detection and inspection**

- Kabsch (1976) for the closed-form point-set fit
- Besl & McKay (1992) point-to-point and Chen & Medioni (1991)
  point-to-plane ICP
- Kåsa (1976) / Coope (1993) for the algebraic sphere fit that seeds
  retro-target detection, refined to the geometric (maximum-likelihood)
  fit — a scanned target is a cap, and the algebraic fit alone reads a
  cap biased along the line of sight
- Lague et al. (2013) for M3C2 change detection —
  *ISPRS J. Photogramm.* 82:10–26
- Katz et al. (2007) for the hidden-point-removal *problem* the
  scan-inspection view addresses. The filter itself is a depth buffer
  over the viewpoint's angular bins, not Katz's spherical-inversion
  operator — the same question, a different answer near silhouettes
  and in sparse cloud

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). All contributors are expected
to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

Bug reports and feature requests welcome via
[GitHub issues](https://github.com/honkaepp/pointcloudlabeler/issues).

## Licence

Copyright (C) 2026 Eppu Honkanen

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.

`LICENSE` is the unmodified GPL-3.0 text as published by the Free
Software Foundation, and `LICENSE.txt` is the same file under the name
some journals and tools look for; the notice above is what applies it
to this work, because the licence text itself names no copyright
holder.

**What this means in practice.** You may use PointCloudLabeler for any purpose,
including commercially, and you may study, modify and redistribute it.
If you distribute it — modified or not — you must pass on the same
freedoms, which means shipping the corresponding source under the same
licence. Measurements PointCloudLabeler produces are yours; a stand table, a
report or a paper is not a derivative work of the program that computed
it.

The DOCUMENTATION is [CC BY 4.0](LICENSE-DOCS) instead, so that a
research paper, a course handout or a national forest-inventory manual
can quote and adapt it without inheriting a software licence.

Third-party components keep their own licences, reproduced in full in
[`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).

## Acknowledgements

PointCloudLabeler builds on a large pile of open scientific work — TreeQSM
(Raumonen et al.), lidR (Roussel et al.), 3D Forest (VUKOZ-OEL),
PDAL, GDAL, the LAS / LAZ specification (ASPRS / Hobu), ASTM E2807
(E57), and the Rust scientific software community (the `las`, `laz`,
`e57` crates).

Coordinate reference system support (`src-tauri/src/commands/crs.rs`)
embeds the EPSG Geodetic Parameter Registry, maintained by IOGP
(International Association of Oil & Gas Producers), via the
`epsg-index` dataset's ISC-licensed packaging of it. PointCloudLabeler is not
endorsed by or affiliated with IOGP or the epsg-index maintainers;
"EPSG" is a trademark of IOGP.
