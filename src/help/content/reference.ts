import type { HelpTopic } from '../types';

// Reference: the formats read and written, the headless binary, where
// things are stored, and the words the rest of the guide uses.

export const TOPICS: HelpTopic[] = [
  {
    id: 'file-formats',
    title: 'File formats',
    group: 'reference',
    summary: 'What PointCloudLabeler reads and writes — point clouds, layers, rasters, drawings, meshes, QSMs — and what is in a project and a dataset folder.',
    keywords: ['format', 'file', 'LAS', 'LAZ', 'E57', 'PLY', 'XYZ', 'TXT', 'CSV', 'PTX', 'zip', 'GeoTIFF', 'GeoJSON', 'shapefile', 'DXF', 'OBJ', 'STL', 'qsm', 'qsf', 'extra bytes', 'point format', 'folder', 'sidecar', 'tiedostomuoto'],
    related: ['opening-data', 'workflow-export', 'projects', 'layers', 'data-tab', 'data-and-privacy'],
    body: `Everything you open goes through one door — **File → Open Data…**, the **Open data** buttons, [[file.import]] in the editor, or a drop anywhere on the window — and where it goes follows from its name. Point clouds go to the import, other files open as layers over the cloud ([Opening data](help:opening-data)). Point clouds leave through **File → Export…**; everything else is written by the panel that made it ([Exporting everything](help:workflow-export)).

## Point clouds

| Format | Extensions | Read | Written |
|---|---|---|---|
| LAS / LAZ | \`.las\` \`.laz\` | LAS 1.0–1.4, point formats 0–10 | LAS 1.2 (point formats 0–3) or LAS 1.4 (6–8) |
| E57 | \`.e57\` | every scan, poses applied | one point cloud |
| PLY | \`.ply\` | the vertex properties | binary little-endian or ascii |
| Text | \`.txt\` \`.xyz\` \`.csv\` \`.pts\` \`.tsv\` \`.dat\` | columns by header name or mapped by hand | one row per point |
| PTX | \`.ptx\` | in the Data tab's PTX importer | — |
| Archive | \`.zip\` | unpacked into the project's \`imports/\` folder, then opened | — |

**LAS and LAZ.** The record's own fields come in as columns under reserved names where the point format carries them: \`gps_time\` (kept as a 64-bit number, so a pulse's time survives to the microsecond), \`red\`, \`green\`, \`blue\`, \`nir\`, \`point_source_id\`, \`scan_angle\`, \`user_data\` and the flags. Every scalar **Extra Bytes** dimension comes in as a column under its own name, kept exactly: as a float when every value of it is one (8- and 16-bit integers, floats), otherwise — 32- and 64-bit integers, doubles, scaled values — as a double; columns already holding tree ids, semantic labels or deadwood ids can be mapped to those in the import dialog. The coordinate system is read from GeoTIFF keys or OGC WKT, with a vertical part kept as the dataset's vertical datum. Class names from the file's Classification Lookup record are kept and shown in the legend and filters.

On export, the tree id, the semantic label, the deadwood ids and every ticked numeric column go out as Extra Bytes under their names (\`tree_id\`, \`semantic_class\`, …), and the standard fields back into the record, in a point format with room for them. LAS 1.2 writes the coordinate system as GeoTIFF keys and holds class codes 0–31; a cloud with a higher code, a scan angle between whole degrees, near-infrared, the overlap flag or a scanner channel is written as LAS 1.4 instead, so nothing is lost. LAS 1.4 writes the coordinate system as OGC WKT and keeps every class code. Class names are written back.

**E57.** The editor's import reads every scan of the file in the world frame (poses applied), cartesian or spherical, with intensity and colour as recorded and each scan's index as \`point_source_id\`. To pick scans, crop or register scan positions first, use the E57 importer of the [Data tab](help:data-tab). An exported E57 is one point cloud with position, intensity, colour, time and returns as standard attributes and every other column in an extension other readers may ignore.

**Text.** Columns are recognised by their header names — x, y, z, intensity, red, green, blue, classification, GPS time, tree id, semantic and others — or numbered \`column_1 … column_N\` when there is no header, and can be mapped by hand in the import dialog's **Position** and **Fields** (**Change…**). The delimiter is detected. Every other column is carried exactly, under its own name; a reflectance stays its own column and is never taken for the intensity. A text export writes one row per point — x y z, intensity, returns, class, then every column by name — with a **delimiter** of space, tab, comma or semicolon and an optional **header line**.

**PTX and PTS** are structured scanner files: open them in the [Data tab](help:data-tab), which lists the scan positions, registers them and exports a combined LAS or LAZ for the editor. The Data tab's XYZ importer also takes \`.asc\` point files.

## Layers over the cloud

These open as layers, not as point clouds ([Layers](help:layers)):

| File | Drawn as |
|---|---|
| \`_traj.txt\`, \`_traj_map.txt\`, \`_frames.txt\`, \`_odometry.txt\`, \`traj.txt\`, \`trajectory.txt\` | a trajectory: a line, start and end marked |
| \`_scan_positions.csv\` | scan positions with their names |
| \`_targets.csv\`, \`_stops.csv\` | targets with their names; a \`diameter\` column as a circle |
| \`_stems.csv\`, \`_trees.csv\` | stems: a circle at breast height (\`ground_z\` + 1.3 m, \`dbh_cm\`) |
| \`.geojson\`, \`.shp\` | a region outline |
| \`.asc\` (ESRI ASCII grid) | a raster surface in a colour ramp |
| \`.obj\`, \`.stl\`, \`_tubes.ply\`, \`trees.ply\` | a mesh |
| \`_pad.ply\` | voxel centres |
| \`.qsm\`, \`.qsf\` | a QSM, as tubes |

A point table needs \`x\` and \`y\` (or \`easting\` and \`northing\`) in its header; a point without a height is drawn as a pin through the cloud.

## Rasters, drawings, meshes and other outputs

| Format | Written by | Read back |
|---|---|---|
| GeoTIFF \`.tif\` | Terrain, Density metrics, Survey (volume differences, ortho images) | no — use the \`.asc\` twin |
| ESRI ASCII grid \`.asc\` | Terrain, Density metrics | as a raster layer |
| GeoJSON \`.geojson\` | Survey: lines, areas, contour lines | as a region outline |
| DXF \`.dxf\` | Survey: lines, contours, profiles, meshes, points by class | no |
| CSV \`.csv\` | the per-tree and per-reading tables of many panels | as layers (names above), a crew's tally in Field validation |
| OBJ, STL, PLY meshes | Survey's Mesh tab; the QSM export | as meshes |
| \`.qsm\` + \`.qsf\` | **Export .qsm** in the Metrics tab | **Open .qsm…**, or as a layer |
| PNG + \`.pgw\` world file | Survey ortho images; Figures (PNG) | no |
| SVG | Survey profiles | no |
| GPX | Rescan advisor: positions as waypoints | no |
| HTML | the Report | no |
| MP4 or WebM | Views & video | no |

A GeoTIFF, a LAS or LAZ export and Survey's GeoJSON state the dataset's coordinate system, or the project's when the dataset records none.

## The project folder

| Path | Holds |
|---|---|
| \`project.json\` | the project's name, coordinate system (taken for a dataset that records none) and notes; it is what makes a folder a project |
| \`project.db\` | the project's database |
| \`octrees/<dataset>/\` | one folder per dataset (below) |
| \`imports/\` | what was unpacked from a \`.zip\` |
| \`preprocessing/\` | the Data tab's scanner projects; the source files themselves are never changed |

## A dataset folder

A dataset is a streaming octree with its sidecar files beside it. Copy or move the whole folder, never single files.

| File | Holds |
|---|---|
| \`metadata.json\` | bounds, offset and scale, coordinate system, the list of columns, scanner type |
| \`octree.bin\`, \`hierarchy.bin\` | the points with all their columns, and the octree's index |
| \`patches.bin\` | your saved edits, kept on top of the points until baked in (History) |
| \`treemap.json\` | tree merges from Tree review |
| \`review.json\` | review marks: reviewed or flagged |
| \`species.json\` | the species of each tree |
| \`plot.json\` | the plot boundary |
| \`branches.json\` | branches and stems measured by hand |
| \`stems.json\` | the RANSAC stem fits of the Metrics tab |
| \`qsm.json\`, \`qsm/\` | the QSM cache; the exported QSM files |
| \`skeletons.bin\`, \`qsm_cylinders.csv\` | the tree skeletons for Tree Skeleton Transfer, and their cylinders for other software |
| \`skeleton_alignment.json\` | Cloud registration's measurement |
| \`compare_views.json\` | the saved views of Tree Skeleton Transfer's comparison |
| \`forest/\` | the forest pass: its stems (\`seeds.json\`), trees, suggestions, report and the stem review's marks (\`seed_review.json\`) |
| \`terrain/\`, \`terrain.bin\` | DTM, DSM, CHM and contour lines; a cache of the ground grid |
| \`density/\` | the density rasters |
| \`survey/\`, \`mesh/\` | Survey's outputs |
| \`layers/\` | analysis layers saved with the dataset, such as an M3C2 change map |

> Importing a file whose name matches a dataset already in the project asks first. **Keep both** (the default) imports it under a new name beside it (\`plot_2\`); **Replace** rebuilds that dataset, and its \`patches.bin\`, \`treemap.json\`, \`review.json\`, \`species.json\`, \`plot.json\` and \`branches.json\` are deleted with the old points; **Cancel** imports nothing. On the command line, \`dataset import\` refuses unless given \`--if-exists keep\` or \`--if-exists replace\`.`,
  },
  {
    id: 'command-line',
    title: 'Command line and automation',
    group: 'reference',
    summary: 'The headless binary: the same analyses as a command line, a terminal console, an HTTP API and an MCP server, for scripts, servers and batch runs over many plots.',
    keywords: ['command line', 'CLI', 'headless', 'terminal', 'batch', 'script', 'recipe', 'TUI', 'console', 'API', 'HTTP', 'REST', 'MCP', 'server', 'SSH', 'automation', 'komentorivi'],
    related: ['workflow-inventory-report', 'data-and-privacy', 'file-formats', 'glossary'],
    body: `The analyses behind the panels — import, ground classification, terrain, segmentation, per-tree metrics, stem fits and QSMs, QC, review verdicts, skeleton transfer, registration, change detection, exports and the report — also run with no window at all: on a compute server, over SSH, from a script or from another program. They are in a separate program, the **headless binary** \`pointcloudlabeler\`, which needs no graphics, GTK or web view.

The installers do not include it: build it from the source code, with Rust 1.77 or newer, by running \`cargo build --release -p pointcloudlabeler\` in the \`src-tauri\` folder of the repository. The result is \`target/release/pointcloudlabeler\` (\`pointcloudlabeler.exe\` on Windows).

Every command is one **operation**: the same pass a desktop panel runs, with the panel's defaults, reading and writing the same project and dataset files. \`pointcloudlabeler ops list\` prints them all.

## Four ways in

| Surface | Start it with | For |
|---|---|---|
| Command line | \`pointcloudlabeler <group> <operation> --flags\` | shells, scripts, pipelines, batch runs |
| Console | \`pointcloudlabeler tui\` | a terminal session, locally or over SSH |
| HTTP API | \`pointcloudlabeler serve\` | other programs; listens on \`127.0.0.1:7878\` |
| MCP server | \`pointcloudlabeler mcp\`, or \`/mcp\` on the API | AI assistants that speak the Model Context Protocol |

## The command line

A short session, one plot from the file to the exports:

1. \`pointcloudlabeler project new --folder ./evo --name "Evo 2023"\`
2. \`pointcloudlabeler dataset import --src-path ./plot1001.laz --project-folder ./evo --scanner-type tls\`
3. \`pointcloudlabeler ground classify --octree-dir ./evo/octrees/plot1001\`
4. \`pointcloudlabeler ground terrain --octree-dir ./evo/octrees/plot1001 --cell-size 0.5\`
5. \`pointcloudlabeler segment chm --octree-dir ./evo/octrees/plot1001 --min-height 3\`
6. \`pointcloudlabeler metrics qsm --octree-dir ./evo/octrees/plot1001\`
7. \`pointcloudlabeler qc flags --octree-dir ./evo/octrees/plot1001\`
8. \`pointcloudlabeler export las --octree-dir ./evo/octrees/plot1001 --out-path ./plot1001.laz\`

- \`--help\` at any level lists the groups, the operations and every parameter with its default.
- Results come out as JSON on standard output, so a tool such as \`jq\` can read them; progress goes to standard error (\`--quiet\` silences it).
- The exit status is 0 for a result, 1 when the operation failed, 2 for a usage error.
- \`pointcloudlabeler run cancel --stage <stage>\` from another terminal stops a long run at its next check; it keeps what it finished, as a panel's Stop button does. A stopped \`dataset import\` (stage \`import\`) removes the partial dataset.
- \`dataset import\` never writes over a dataset of the same name: it refuses, unless given \`--if-exists keep\` (a new name beside it) or \`--if-exists replace\`.

## Many plots overnight: recipes

A **recipe** is a JSON file with a list of plots and a list of steps; \`pointcloudlabeler recipe example > recipe.json\` writes one to edit. \`pointcloudlabeler recipe run recipe.json --report report.json\` runs every step on every plot, one plot after another, and reports each step's outcome and time. Placeholders such as \`{{plot}}\`, \`{{plotName}}\`, \`{{project}}\` and \`{{dataset}}\` are filled per plot. A failing step ends that plot's run and the next plot starts, unless the step is marked optional.

## The console

\`pointcloudlabeler tui\` shows the project's datasets, the operations, a form for the chosen operation's parameters, and the run with its progress and result. After \`qc flags\` the result is a table of flagged trees, and keys record each tree's verdict (ok, flag, cleared) into the same \`review.json\` Tree review writes.

## The HTTP API and the MCP server

- \`pointcloudlabeler serve\` listens on \`127.0.0.1:7878\`; it never connects anywhere. On any other address it refuses to start without a token (\`--token\`, or the \`POINTCLOUDLABELER_API_TOKEN\` environment variable), and every request must then carry it.
- \`POST /api/ops/<name>\` runs an operation with the JSON body as its parameters; with \`?async=1\` it starts a job whose progress streams from \`/api/jobs/<id>/events\`. \`GET /api/openapi.json\` describes the whole API.
- The MCP server offers every operation as a tool, its name with the dot as an underscore (\`segment_chm\`, \`qc_flags\`), over standard input and output (\`pointcloudlabeler mcp\`) or over HTTP at \`/mcp\` on the API.

An operation runs with the permissions of the process on the machine where it runs, and takes paths on that machine. Expose the API beyond your own computer only with a token and on a network you trust.

## Things to know

- **One process per dataset.** Do not run a headless operation on a dataset the desktop application has open with unsaved edits: save them first, or close the dataset.
- **What needs eyes stays in the window.** Lassoing, splitting a crown by hand, the reviews and figures are not operations.
- **The same files.** A dataset processed from the command line opens in the desktop application as if its panels had done the work, and the other way round.

## Read more

The full description of the surfaces is \`docs/HEADLESS.md\`, and every operation with every parameter is \`docs/OPERATIONS.md\`, both in the source repository on GitHub (github.com/honkaepp/pointcloudlabeler). \`pointcloudlabeler ops describe <operation>\` prints one operation's parameters from the binary itself.`,
  },
  {
    id: 'data-and-privacy',
    title: 'Your data and privacy',
    group: 'reference',
    summary: 'Nothing leaves your computer: where your projects, settings, the recent list and the crash and memory logs are kept, and what the application remembers on this machine.',
    keywords: ['privacy', 'offline', 'network', 'upload', 'telemetry', 'GDPR', 'settings', 'settings.json', 'recent', 'logs', 'crash.log', 'AppData', 'config', 'storage', 'tietosuoja', 'yksityisyys'],
    related: ['projects', 'file-formats', 'trouble-crash-logs', 'trouble-reset', 'command-line'],
    body: `PointCloudLabeler works entirely on your computer. It does not connect to the internet at all: there is no account, no sign-in, no telemetry, no usage statistics, no crash upload, no update check and no automatic update. Your point clouds, measurements and logs stay where they are written until you send them somewhere yourself. Even a web address in this guide, such as the demo dataset's, is not opened by the program: **copy link** beside it copies it for your own browser.

The headless API server ([Command line and automation](help:command-line)) only listens; it never reaches out either.

## Where your work is

Everything about your data is in the **project folder** you chose: the clouds as streaming octrees, your edits, review marks, species, measurements, terrain rasters, QSMs and the outputs of the panels ([File formats](help:file-formats) lists them). Exports go wherever you save them. Back up, copy or archive a project by copying its folder. A project renamed in your file manager keeps its place in the recent list; one moved elsewhere shows as *missing* until you press **Locate…** ([Projects](help:projects)).

## Where the application keeps its own files

A few files of the program's own sit in your user profile, in a folder named after the application's identifier, \`fi.honkaepp.pointcloudlabeler\`:

| System | Settings, recent projects and logs | The web view's storage |
|---|---|---|
| Windows | \`%APPDATA%\\fi.honkaepp.pointcloudlabeler\` | \`%LOCALAPPDATA%\\fi.honkaepp.pointcloudlabeler\` |
| Linux | \`~/.config/fi.honkaepp.pointcloudlabeler\` | \`~/.local/share/fi.honkaepp.pointcloudlabeler\` |
| macOS | \`~/Library/Application Support/fi.honkaepp.pointcloudlabeler\` | kept by the system's web view |

In the first folder:

| File | Holds |
|---|---|
| \`settings.json\` | your preferences (below) |
| \`recentProjects.json\` | the recent projects: their folders, up to twelve |
| \`crash.log\` | errors and crashes, one line each, and on Linux the graphics settings chosen at start |
| \`memory.log\` | how much memory the application used: a line a minute while a run is going, one every ten minutes otherwise |

Uninstalling the application leaves these files and your projects in place.

## What the application remembers on this computer

The interface runs in the system's web view, and keeps small conveniences in its storage: where you put each panel, which activity-bar groups are folded and whether the bar shows names, which Display sections are open, the Looks you saved, saved views per dataset, which tours you have seen, the second window's links, which layers each project showed, where the last project was made and its coordinate system, and the Figures tab's settings.

Preferences that should survive a reset of the web view are also copied to \`settings.json\`: the point size, how heights are shown, the theme, the colour column and ramp, autosave, your keyboard shortcuts, filter presets, the currency, the wood density and carbon fraction behind the biomass, the geodetic data folder, and a few other editing and display choices. None of this describes your data, and none of it leaves the computer. To start from defaults, see [Resetting settings, layout and tours](help:trouble-reset).

## Sending files to someone

- A project folder holds every dataset, edit and review mark in it. To share one plot's result, export what is needed instead ([Exporting everything](help:workflow-export)).
- An export holds what you ticked: the coordinates in their real coordinate system, the tree ids, the extra columns. Untick what the recipient should not get, or choose a coarser **Coordinate precision**.
- \`crash.log\` and \`memory.log\` contain file paths, which can show your user name and folder names. Read them before attaching them to a public issue ([The window went blank or the app closed](help:trouble-crash-logs)).`,
  },
  {
    id: 'glossary',
    title: 'Glossary',
    group: 'reference',
    summary: 'The words of forest laser scanning and of this program, in plain language: DBH, CHM, QSM, TLS, octree, EDL, M3C2, ICP, TST, expansion factor and more.',
    keywords: ['glossary', 'terms', 'definitions', 'abbreviations', 'DBH', 'd6', 'CHM', 'DTM', 'DSM', 'QSM', 'TLS', 'MLS', 'ULS', 'ALS', 'octree', 'LOD', 'EDL', 'M3C2', 'ICP', 'TST', 'HPR', 'sanasto', 'rinnankorkeusläpimitta', 'pohjapinta-ala', 'valtapituus'],
    related: ['overview', 'labels', 'file-formats', 'workflow-qsm-biomass', 'workflow-inventory-report'],
    body: `The words this guide and the program use, grouped by subject.

## Trees and their measurements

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

## Plots and stands

| Term | Meaning |
|---|---|
| **Plot** | The measured area; in PointCloudLabeler one dataset (*koeala*) |
| **Plot boundary** | The circle or rectangle that defines the plot's area, saved as \`plot.json\` |
| **Expansion factor** | How many trees per hectare one measured tree stands for: its weight divided by the plot area in hectares. A tree on a 0.05 ha plot stands for 20 trees per hectare |
| **Edge correction** | How trees near the boundary are weighted: **None** (in or out by the stem centre), **Halfcount** (0.5 near the edge) or **Crown area** (the share of the crown inside). Set in Plot boundary; the report, the Thinning simulator and the Inventory tab use it too |
| **Per hectare** | A plot sum divided by the plot area: stems/ha, m²/ha, m³/ha |
| **Thinning** | Removing part of the trees to a target basal area, along strip roads (*harvennus*, *ajourat*) |

## Ground and canopy rasters

| Term | Meaning |
|---|---|
| **DTM** | Digital terrain model: the bare ground's elevation, from the points classified as ground |
| **DSM** | Digital surface model: the elevation of the top surface, canopy included |
| **CHM** | Canopy height model: DSM − DTM, the height of the canopy above the ground |
| **Pit-free CHM** | A CHM built in layers so that small gaps in the canopy do not show as pits |
| **PMF, CSF** | The two ground filters: the Progressive Morphological Filter (fairly even ground) and the Cloth Simulation Filter (slopes, rough terrain) |
| **Height above ground** | A point's height over the DTM below it; **Normalise** writes it as Z |
| **GeoTIFF, ASCII grid** | The two raster files the terrain is written as, \`.tif\` and \`.asc\` |

## Scanners and data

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
| **Scan position** | One place a terrestrial scanner stood; \`point_source_id\` says which scan a point came from |

## Segmentation and labels

| Term | Meaning |
|---|---|
| **Segmentation** | Dividing the cloud into trees: each point gets the id of the tree it belongs to |
| **Tree id** | The number of a point's tree (the \`tree_id\` column); 0 means unassigned |
| **Active tree id** | The id [[edit.assign]] gives the selection |
| **Semantic labels** | What a point is part of: 1 stem, 2 branch, 4 leaf, 0 unlabelled (the \`semantic_class\` column) |
| **Forest pass** | The segmentation that finds the stems first and grows each tree from its stem, labelling stem, branch and leaf |
| **CHM watershed** | The segmentation that finds treetops on the CHM and grows a crown from each |
| **Leaf–wood separation** | Labelling points wood or leaf from the local shape of the points |
| **Deadwood** | Standing and laying dead trees, kept in their own id columns |
| **QC flag** | A sign that a tree may be wrongly segmented or measured: critical, warning or info |

## Models and comparison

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

## In the application

| Term | Meaning |
|---|---|
| **Project** | A folder holding datasets, edits and outputs |
| **Dataset** | One point cloud of a project, as a streaming octree with its files |
| **Octree** | The cloud cut into nested cubes, each level a sparser sample, so the view loads only what it needs |
| **LOD** | Level of detail: the sparser levels far away, the dense ones near the camera |
| **Point budget** | The most points drawn at once (Display → Performance; 4 million by default) |
| **EDL** | Eye-Dome Lighting: shading by depth that outlines shapes; Display → Lighting & shading |
| **Look** | A whole display setting for one job, applied in one click |
| **Parallel projection** | A view without perspective, true to scale everywhere; [[view.ortho]] |
| **Slab** | A thin slice of the cloud between two parallel planes |
| **Isolate** | Show one tree alone; [[filter.isolate]] |
| **HPR** | Hidden point removal: showing only what a scanner at one position could see (Scan inspection) |
| **Patches, bake** | Saved edits are kept beside the points in \`patches.bin\`; **Bake edits to disk…** (History → More options) folds them into the points |`,
  },
];
