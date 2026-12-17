import type { HelpTopic } from '../types';

// Getting started and the editor itself: what the program is for, the
// first plot, projects, the one door for data, and the parts of the
// editor every panel page takes for granted.

export const TOPICS: HelpTopic[] = [
  // ---------------------------------------------------------------- start
  {
    id: 'overview',
    title: 'PointCloudLabeler at a glance',
    group: 'start',
    summary: 'What PointCloudLabeler is for, how a plot goes from a raw cloud to per-tree numbers, and what it needs.',
    keywords: ['overview', 'introduction', 'about', 'what is', 'workflow', 'offline', 'requirements', 'system requirements', 'laserkeilaus', 'metsäinventointi'],
    related: ['first-steps', 'projects', 'opening-data', 'editor-layout', 'data-and-privacy', 'glossary'],
    body: `PointCloudLabeler is a desktop editor for laser-scanned forest plots. It takes a point cloud from a terrestrial, mobile or handheld scanner, a drone or a low-flying aircraft, and turns it into **segmented, checked trees** and their **measurements**: height, DBH, crown, stem volume, biomass and carbon. The algorithms do the bulk of the work; every result stays in your hands to inspect and correct in the 3D view.

## The road of a plot

1. **Project** — a folder that holds everything for one site or campaign. See [Projects](help:projects).
2. **Open data** — drop a cloud on the window. It is converted once into a streaming octree, so even hundreds of millions of points move smoothly. See [Opening data](help:opening-data).
3. **Ground and trees** — classify the ground in **Terrain**, then find the trees in **Auto-segment**. See [Terrain](help:ground) and [Auto-segment](help:segment).
4. **Review** — **QC** ranks the trees most likely to be wrong and **Tree review** walks through them; you fix them with the lasso and a tree id. See [Tree review](help:review) and [Selecting points](help:selection).
5. **Measure** — calipers, heights, stems, branches, sections and survey tools, each a panel in the **Measure** group. See [Measuring trees](help:workflow-measure-trees).
6. **Metrics and inventory** — the **Metrics** tab measures every tree, fits stem models (QSM) and turns volume into biomass and carbon with its uncertainty; **Inventory** sums a plot per hectare. See [The Metrics tab](help:metrics-module) and [The Inventory tab](help:inventory-module).
7. **Export** — a per-tree CSV, the cloud as LAS or LAZ with your tree ids and labels, rasters, survey drawings, QSM files and figures. See [Exporting](help:workflow-export).

Two clouds of the same plot — two years, or two sensors — can be registered on each other, compared, and given the same tree ids: see the **Two clouds** chapter, starting with [Cloud registration](help:register) and [Two epochs](help:workflow-two-epochs).

## The parts of the program

The tabs along the top are **Editor** (the 3D view and all its panels, see [The editor window](help:editor-layout)), **Data** (scanner projects in E57, PTX and text, and co-registration, see [The Data tab](help:data-tab)), **Inventory**, **Metrics** and **Figures** (images for a paper, see [The Figures tab](help:figures-module)). The same analyses also run without a window, from a script or a server: see [Command line](help:command-line).

## What it needs

- A 64-bit Windows or Linux computer with a graphics card that draws 3D. macOS builds from source.
- Disk space in the project folder: every imported cloud is written there once more, as its octree.
- Memory is not the limit. The view streams from disk and draws at most a set number of points (4 million by default), so a plot larger than the computer's memory still opens.
- For tree metrics, a cloud whose ground is classified and whose trees are segmented. Both are done inside the program.

## It runs offline

Everything runs on your computer. PointCloudLabeler never connects to the network: no account, no upload, no update check. Your data stays in your project folder. See [Data and privacy](help:data-and-privacy).

> New here? [Your first plot, step by step](help:first-steps) goes from a cloud to a per-tree CSV in ten steps, and [[help.open]] opens this guide from anywhere in the program.`,
  },
  {
    id: 'first-steps',
    title: 'Your first plot, step by step',
    group: 'start',
    summary: 'From a point cloud to a per-tree CSV in ten steps, with your own data or the demo plot from Zenodo.',
    keywords: ['getting started', 'tutorial', 'quick start', 'first time', 'beginner', 'demo', 'sample data', 'example', 'Zenodo', 'aloitus', 'opas'],
    related: ['opening-data', 'editor-layout', 'workflow-segment-plot', 'metrics-module', 'workflow-export', 'overview'],
    body: `This takes one plot from a raw cloud to a table of trees. Each step names the panel to use and links to its page for the details. Most of the time goes to the computer working: the conversion, the ground and the segmentation take minutes each on a typical plot.

## Data to practise on

A demo dataset is on Zenodo: [doi.org/10.5281/zenodo.22810788](https://doi.org/10.5281/zenodo.22810788). It holds two clouds of one forest plot in Evo, Finland: a 2021 terrestrial scan with a corrected tree segmentation (1.1 GB), and a 2023 helicopter-borne scan of the same plot (58 MB). Start with the terrestrial scan; the second cloud is for [Two epochs](help:workflow-two-epochs). A LAS, LAZ, E57, PLY or text cloud of your own works the same way.

## Step by step

1. **Open the cloud.** On the welcome screen press **File…** under **Open data**, or drop the file anywhere on the window. With no project open, the **New project** dialog comes up, named after the file and placed where your last project was. Check the **Location** and press **Create project**. See [Projects](help:projects).
2. **Answer the import dialog.** Set the **Scanner**: **TLS** for a scan from a tripod, **MLS** for a mobile or handheld one. If the file already carries tree ids, **Labels** says which column holds them — a column with a familiar name (\`tree_id\`, \`instance\`…) is found for you; in a text file it is under **Fields**. Press **Import**. See [Opening data](help:opening-data).
3. **Wait for the conversion.** The cloud is converted once into the project — a few minutes for a typical plot — and opens in the editor. The first time a cloud opens, a short tour of the editor starts; you can stop it at any time, and **Help → Take the Tour** runs it again.
4. **Look around.** Left-drag rotates, right-drag pans, the wheel zooms, [[view.top]] looks straight down. In the **Display** panel try a **Look** such as *Canopy height* or *Tree review*. See [Moving around the cloud](help:navigation) and [Display](help:display).
5. **Classify the ground.** Open **Terrain** in the EDIT group, choose **Morphological** for fairly flat ground or **Cloth** for hilly ground, and press **Find the ground**. Press **Make terrain models** there too if you want the terrain rasters. Every height later is measured from this ground. See [Terrain](help:ground).
6. **Find the trees.** Open **Auto-segment**. For a terrestrial or mobile scan, pick **Stems to trees** and press **Find stems and trees**; for a cloud seen from above, pick **Crowns from canopy** (CHM watershed). A run replaces every tree id, so skip it on a cloud that already carries a segmentation you want to keep. See [Auto-segment](help:segment).
7. **Review the trees.** Open **QC** for the trees most likely to be wrong, and **Tree review** to step through them one by one. To fix one, switch to Edit mode with [[mode.toggle]], lasso the wrong points, and press [[edit.assign]] to give them the active tree id; [[edit.newTree]] starts a new tree and [[edit.undo]] undoes. See [QC](help:qc), [Tree review](help:review), [Selecting points](help:selection) and [Tree ids and labels](help:labels).
8. **Save.** Press [[file.save]]. The edits are kept beside the dataset, and the other tabs read what is saved. See [Saving, undo and where edits live](help:saving).
9. **Measure every tree.** Open the **Metrics** tab, pick the dataset and press **Measure the trees**. For better diameters press **Refine the diameters**; for volume press **Model the stems** under **3 · Stem volume**; then check the species in **4 · Biomass and carbon**. See [The Metrics tab](help:metrics-module).
10. **Export the table.** Press **Export CSV** above the table. The file has one row per tree: height, DBH and how it was measured, basal area, crown, the stem's position and lean, and — once computed — stem volume, biomass, carbon and CO₂e with their 95 % intervals.

## Where to go next

- A stand summary per hectare: [The Inventory tab](help:inventory-module) and [Report](help:report).
- The cloud with your tree ids, as LAS or LAZ: [Exporting](help:workflow-export).
- The segmentation and its review in more depth: [Segmenting a plot](help:workflow-segment-plot).
- Stem volume and biomass in more depth: [QSM to biomass](help:workflow-qsm-biomass).

> Lost? [[view.palette]] finds any command by name, and the **?** in a panel's title bar opens that panel's page.`,
  },
  {
    id: 'projects',
    title: 'Projects',
    group: 'start',
    summary: 'A project is one folder holding your clouds, edits and results; how to make, open, rename and move one.',
    keywords: ['project folder', 'new project', 'open project', 'recent projects', 'rename project', 'move project', 'locate', 'coordinate system', 'EPSG', 'CRS', 'project.json', 'dataset', 'projekti', 'koordinaattijärjestelmä'],
    related: ['opening-data', 'data-tab', 'layers', 'saving', 'file-formats'],
    body: `A **project** is a folder on disk. It holds everything for one site or campaign: the converted clouds, your edits to them, what the panels compute, and the project's settings. Everything PointCloudLabeler writes for a project goes inside that folder, so copying or backing up the folder takes all of it along. The files you open are only read, never changed, and stay where they are.

## What is in the folder

| In the project folder | What it is |
|---|---|
| \`project.json\` | The project's name, coordinate system (taken for a dataset that records none) and notes. It is what makes a folder a project. |
| \`project.db\` | A small database of trees, plots and forest metrics. |
| \`octrees/\` | One folder per imported cloud — a **dataset** — with everything about that cloud. |
| \`imports/\` | What was unpacked from a .zip you opened. |
| \`preprocessing/\` | The scanner files listed in the **Data** tab and their scan poses. |

A dataset's folder holds the converted points (\`octree.bin\`, \`hierarchy.bin\`, \`metadata.json\`), your saved edits (\`patches.bin\`), and what the panels write beside them — for example \`plot.json\` (the plot boundary), \`branches.json\` (Branches), \`stems.json\` (the RANSAC stem fits), \`qsm.json\` (the stem models), \`species.json\` and \`review.json\` (Tree review), and the folders \`forest/\`, \`terrain/\`, \`qsm/\`, \`survey/\` and \`layers/\`. Each panel's page says what it writes. A dataset is named after its file, with spaces and unusual characters turned into \`_\`.

## Starting a project

- **From the data.** Open or drop a cloud with no project open: the **New project** dialog comes up already named after the data and placed where your last project was. Press **Create project** and the data goes on into it. See [Opening data](help:opening-data).
- **Empty.** Press **New empty project** on the welcome screen, or choose **Project → New Project…**.

The **New project** dialog asks:

| Field | What it does | Default |
|---|---|---|
| **Name** | The project's name, which is also its folder's name. | the data's name |
| **Location** | The folder the project folder is made in (**Browse…**). The full path of the new folder shows below it. | where the last project was made |
| **Coordinate system** | The project's recorded system, from a list of presets, **Other EPSG code…** or **Not set**. Optional. | your last choice; at first EPSG:3067 ETRS89 / TM35FIN with N2000 heights |
| **+ Add notes** | Free text: plot, campaign, sensor. | empty |

**Create project** makes the folder and opens it. A name may be up to 100 characters, must not contain the characters Windows forbids in a folder name (\`< > : " / \\ | ? *\`), must not end in a dot and must not be a reserved device name such as CON or NUL; the dialog says what is wrong before you press anything.

## Opening and closing

- The welcome screen lists **RECENT · PROJECTS**: click one to open it. ✎ renames it, ✕ takes it off the list (the folder stays). A project that was moved shows as *missing*: press **Locate…** and pick the folder where it is now, and the list follows.
- **Open project** on the welcome screen, or **Project → Open Project…**, opens a project folder; **Project → Recent Projects** lists the last eight.
- Opening or dropping a project folder through **Open data** opens it too.
- **File → Close Project** returns to the welcome screen.

One project is open at a time, and every tab works on it. A project renamed in your file manager opens under its new name.

## Renaming

Click the project's name at the left of the tab bar, choose **Project → Rename Project…**, or press ✎ beside a recent project. The folder is renamed on disk together with the name; saved views, layers and the paths kept inside the project follow it, and the editor reopens the cloud it had open. The rename is refused, with the reason, while the open cloud has unsaved edits, while a conversion or an unpacking is running, or while another program — a file manager window, a terminal, a sync client — holds a file in the folder.

## Datasets

Each cloud you import becomes a dataset. The editor's start view shows the recent ones; the **Layers** panel lists them all, opens one, shows another beside it, or deletes one — which removes its folder from disk, after asking. See [Layers](help:layers).

## The project coordinate system

The coordinate system of the project says where its data lies. It does not move or reproject any points, and each dataset keeps the coordinate system its file carried, which the **Layers** panel shows and lets you set. A dataset that records none is taken to be in the project's: the **Layers** panel shows it as the project's, and LAS and LAZ exports, the GeoTIFFs of Terrain and Density metrics and Survey's files state it, and an export can reproject from it. A dataset's own coordinate system always comes first. Change the project's record later in the header of the **Data** tab (**Project coordinate system** → **change**). To reproject data, export it with a target coordinate system: see [Exporting](help:workflow-export).`,
  },
  {
    id: 'opening-data',
    title: 'Opening data',
    group: 'start',
    summary: 'One door for every file — point clouds, folders, .zip archives, PTX scans and projects — and what the import dialog asks.',
    keywords: ['import', 'open file', 'drag and drop', 'drop', 'LAS', 'LAZ', 'E57', 'PLY', 'XYZ', 'CSV', 'TXT', 'PTX', 'zip', 'archive', 'tiles', 'octree', 'conversion', 'column mapping', 'extra bytes', 'scanner type', 'tuonti', 'avaa'],
    related: ['projects', 'data-tab', 'layers', 'file-formats', 'trouble-import', 'editor-layout'],
    body: `There is one way in for data, whatever it is and wherever you are in the program:

- **Open data** — **File…** or **Folder…** on the welcome screen, **Open data…** or **Open folder…** on the editor's start view, **Open data…** in the **Layers** panel and in the **Data** tab, **Open file** at the top of the left bar, **File → Open Data…**, or [[file.import]] in the editor.
- **Drag and drop** — drop files or a folder anywhere on the window. The window says *Drop to open* while you drag.

With no project open, a project is made first: the **New project** dialog comes up named after the data, and the data goes on into the project when you press **Create project**. See [Projects](help:projects).

## Where each thing goes

| You open | It goes to |
|---|---|
| LAS, LAZ, E57, PLY, or text (TXT, XYZ, CSV and the like) | The editor's import dialog, then the conversion. Several files are imported one after another. |
| A .zip of point clouds | Unpacked into the project's \`imports/\` folder — a notice shows the progress and can **Stop** it — then imported as above. |
| A PTX file | The **Data** tab's PTX panel, which keeps its scan positions for co-registration. See [The Data tab](help:data-tab). |
| A PointCloudLabeler project folder | Opened. |
| A folder | Whatever it holds, by these same rules. |
| A trajectory, scan positions, a stems CSV, a GeoJSON or shapefile region, a mesh, a raster grid or a QSM | A layer drawn over the open cloud. See [Layers](help:layers). |

One kind of thing is opened at a time: a project, or an archive, or clouds, or a PTX. Anything left over is named in a notice, *Opened one thing at a time*; open it afterwards. A file PointCloudLabeler does not read is reported together with the list of what it does read.

## The import dialog

**Import cloud** names the file, its format, how many points it has and its size. Most files need two answers — the scanner, and whether to use labels already in the file — and the rest starts at a sensible choice, one click away.

- **Scanner** — **TLS**, **MLS**, **ULS**, **ALS** or **Other** (the default, unless the file says). It is stored with the dataset. Choose **MLS** for a mobile or handheld scan: the forest pass in [Auto-segment](help:segment) tunes itself to it.
- **Labels** (LAS and LAZ) — when the file carries tree ids, stem / branch / leaf labels or deadwood ids in its own columns, **Use the labels in the file** is ticked and the columns found by name are listed (\`tree_id\`, \`instance\`, \`semantic\`, \`classification\`, \`standing_deadwood\`…). **Change…** picks other columns, or *— none —* for what the file lacks. Untick it to import the cloud unsegmented.
- **Columns** — how many of the file's other columns come along, and the first of them. **Choose…** shows them all, with **all** and **none**: the Extra Bytes (species, amplitude, reflectance, pulse width…) and the standard LAS fields the base record does not keep — GPS time, colour, near-infrared, \`point_source_id\` (the scan position or flight line), scan angle, user data and the flags. All but the flags and the scan angle start ticked. X, Y, Z, intensity, classification and the returns always come along. Every column carried can be coloured by, filtered on and written back on export.
- **More options** — **Deadwood columns** (on: two id columns, 8 bytes a point, for labelling dead trees; they can be added later in Auto-segment) and, for one LAS or LAZ file, **Keep as a tile** (see [Tiled data](help:workflow-tiles)).
- **Dataset** — the name the dataset gets: the file's, or the folder's for tiles. Change it here. Beside it, about how much disk the dataset takes.
- A point format with waveform packets gets a warning: the waveforms are not imported.

**Text, PLY and E57** ask for two more things:

- **Position** — the **X**, **Y** and **Z** columns; three different ones are required. **Show the first rows** shows the start of the file to check them against.
- **Fields** — the fields recognised by name (intensity, colour, classification, gps_time, tree_id, semantic, the returns, point_source_id, scan_angle, user_data, nir and the deadwood ids). **Change…** picks other columns. A file with no tree_id column imports unsegmented.
- **Columns** — the columns no field uses, carried exactly under their own names. A reflectance column belongs here. A column that fills a field can be ticked as well, to keep it exact beside the scaled one.
- An E57 file is read whole: every scan with its pose applied, in one dataset, the **scan** column numbering the scans. To choose scans or crop first, use [The Data tab](help:data-tab).

Press **Import** to convert, or **Cancel**.

## The conversion

The cloud is converted once into an **octree**: its points sorted into tiles and levels of detail, in its own folder under \`octrees/\` in the project, so that the editor reads from disk only what the view needs. The folder is named after the file. Your source file is not changed or moved. For a typical plot of 50 to 200 million points this takes a few minutes. The progress shows in the bar above the status bar, whose **Cancel** stops the conversion and removes what it had written, and at the right end of the tab bar, where a click brings you back to it. When it finishes, the status line says how many points were converted — with the range of tree ids found, and a warning when that range looks cut off by a too-small column type in the file — and the cloud opens.

> The conversion is slow only once. After it, opening the dataset from the **Layers** panel or the start view is quick.

## A dataset of that name already there

When the project already has a dataset under the file's name, the import asks before it converts: **Keep both** (the default) imports the file under a new name beside it (\`plot_2\`); **Replace** rebuilds that dataset, deleting its saved edits, tree merges, review marks, species, plot boundary and branches; **Cancel** imports nothing. Nothing is ever replaced without this question. See [An import fails or looks wrong](help:trouble-import).

## Several clouds

Pick several files in the file dialog (Ctrl- or Shift-click), drop several, or open a folder of them, and they are imported one after another: each shows its own dialog, and the next starts when the previous conversion is done. Each becomes a dataset of its own. Several LAS/LAZ files first ask **One cloud from the tiles** or **Each on its own**: tiles of one area can come in as one cloud and go back out as the same files — see [Tiled data](help:workflow-tiles). To work on two of them side by side, see [The second window](help:second-window); to merge or crop them, [Subset / extract](help:subset).`,
  },

  // --------------------------------------------------------------- editor
  {
    id: 'editor-layout',
    title: 'The editor window',
    group: 'editor',
    summary: 'The tab bar, the top bar, the activity bar on the left, floating panels, the 3D view with its legend and gizmos, and the status bar.',
    keywords: ['layout', 'window', 'interface', 'toolbar', 'sidebar', 'activity bar', 'panels', 'floating panel', 'status bar', 'legend', 'top bar', 'tabs', 'UI', 'käyttöliittymä'],
    related: ['navigation', 'selection', 'command-palette', 'display', 'keys', 'second-window'],
    body: `The **Editor** tab is where a cloud is viewed, edited and measured. From the top of the window down:

## The tab bar

Across the very top: the project's name (click it to rename the project, see [Projects](help:projects)), the tabs **Editor**, **Data**, **Inventory**, **Metrics** and **Figures**, the **⧉ Second window** button with its **▾** menu (see [The second window](help:second-window)), and at the right any running job — a conversion, an unpacking — with its progress. Click a job to go to its tab. Each tab keeps its state while you are in another.

## The top bar

- The open dataset's name and its point count, with **● unsaved** while there are unsaved edits (the project is named in the tab bar above). *working…* shows while a long job runs.
- The mode switch, **Camera** or **Edit**: what a left-drag in the view does. Click it or press [[mode.toggle]]. See [Selecting points](help:selection).
- **Search…** opens the [command palette](help:command-palette), as does [[view.palette]].
- **? Help** opens this guide, as does [[help.open]].
- **✕ Close** closes the dataset and returns to the start view, asking first if edits are unsaved.

With no dataset open the view shows the start view: **Open data…**, **Open folder…** and the project's datasets.

## The activity bar

The bar on the left opens the panels: click an icon to open its panel, click it again to close it. The button at its top, **Open file**, opens data ([[file.import]]). The panels are in five groups, each under a header that folds it:

| Group | Panels |
|---|---|
| **VIEW** | Display, Filters, Layers, Views & video, Cross-section slab, Scan inspection |
| **EDIT** | Tools, History, Auto-segment, Terrain, Tree review, Branches, Subset / extract |
| **MEASURE** | Survey, Height, Virtual caliper, Click-to-measure-tree, Stems, Stem centerlines, Stem taper, Plot boundary |
| **ANALYSE** | QC flags, Point QC, Rescan advisor, Field validation, Density metrics, Stem bucking, Thinning simulator, Report |
| **COMPARE** | Cloud registration, Fine registration, M3C2, Tree growth, Tree Skeleton Transfer, ALS ↔ TLS join |

**Keyboard shortcuts** sits at the bottom of the bar (see [Keyboard shortcuts](help:keys)). VIEW and EDIT start open and the others folded; the bar remembers what you fold. A folded group's header lights up while one of its panels is open, and **Filters** shows how many filters are on.

The bar starts **wide**, each tool's name beside its icon. **«** at its top narrows it to icons only, for more room; **»** brings the names back, and the bar remembers. Hovering an icon tells what it does either way. Most panels are also in the **Tools** and **View** menus and in the command palette.

## Floating panels

The panels float over the view. Each has a title bar:

- **Drag** the title bar to move the panel. It stays where you put it, also the next time. A panel you have not moved opens at the top of the view, beside the panels already open, where it does not cover them.
- The **caret** at its left, or a double-click on the title, folds the panel down to its title bar; its settings are kept.
- **?** opens the panel's own page in this guide.
- **✕** hides the panel; the activity bar opens it again.

A long panel scrolls inside itself. Only **Tools** is open when the editor starts. A panel left off the edge of a smaller screen is pulled back into view.

## The view

The cloud fills the rest of the window; see [Moving around the cloud](help:navigation). On it:

- **The colour legend**, bottom left, says what the colours mean in the current colour mode — and works as a control. In **Class** and **Semantic** modes click an entry to hide those points, **Alt**-click to show only them. In a ramp mode (height, intensity, X, Y, an extra column, a tree measurement) click either end to type a value, or press **Auto** (stretch over the loaded points, the weakest and strongest 2 % left out) or **Reset**. In **Tree id** mode it shows the active tree's highlight and the grey of unassigned points. Switch it off in **Display → Colour → Colour legend**.
- **Bottom right**: the scale bar, the north arrow, the **Persp / Parallel** switch and the axis gizmo (X east, Y north, Z up).
- **At the top**: a note when heights are drawn above the ground, and a warning when the dataset is read-only in this window.

## The status bar

| Field | Shows |
|---|---|
| **cursor** | X, Y and Z of the point under the mouse, once the mouse rests. |
| **drawn** | Points drawn now / points loaded. |
| **nodes** | Octree nodes drawn / loaded, and (+n) still loading. |
| **selection** | Selected points, or *none*; *partial — zoom in* when a shape reached further than one pass reads. |
| **filters** | Shown while filters are on; click it to open **Filters**. |
| **total** | The dataset's points, and the octree files they are in. |
| **fps** | Frames drawn per second. |

While a run rewrites the dataset, *● rewriting dataset — editing paused* shows at its left and editing waits. Above the status bar a banner shows an import's or export's progress and result; an export can be cancelled there. Notices — a finished job, a file that could not be opened — appear at the bottom right.

> If the view feels slow, lower the point budget in **Display → Performance**. See [A slow view](help:trouble-slow-view).`,
  },
  {
    id: 'navigation',
    title: 'Moving around the cloud',
    group: 'editor',
    summary: 'Mouse controls, preset views, perspective and parallel projection, the scale bar, north arrow and gizmo, and how much of the cloud is drawn.',
    keywords: ['navigate', 'navigation', 'rotate', 'orbit', 'pan', 'zoom', 'camera', 'mouse', 'top view', 'front view', 'side view', 'orthographic', 'parallel', 'perspective', 'scale bar', 'north arrow', 'gizmo', 'point budget', 'level of detail', 'LOD', 'distance', 'liikkuminen'],
    related: ['selection', 'viewtools', 'display', 'filters', 'keys', 'trouble-slow-view'],
    body: `## The mouse

| To | Camera mode | Edit mode |
|---|---|---|
| Rotate | Left-drag | Shift + left-drag |
| Pan | Right-drag | Right-drag |
| Zoom | Wheel, toward the cursor | Wheel, toward the cursor |
| Zoom by dragging | Middle-drag (perspective) | Middle-drag (perspective) |
| Make a tree the active one | Shift + click on it | Shift + click on it |

The view turns about the point you press on: each left press drops the pivot onto the surface under the cursor, so a rotation spins around what you are looking at rather than a far-off centre. Zoom has no limit — you can fly into a stem. In Edit mode a plain left-drag selects instead of rotating (see [Selecting points](help:selection)); [[mode.toggle]] switches between the two modes.

## Preset views

- [[view.top]] looks straight down, [[view.front]] looks north from the south side, and [[view.side]] looks west from the east side. Each frames the whole cloud.
- Click an axis of the **gizmo** in the bottom-right corner to look along it: **Z** from above, **Y** from the south, **X** from the east.
- [[filter.isolate]] shows only the active tree and [[filter.hideUnassigned]] hides the points no tree owns; see [Filters](help:filters).

To keep a camera position and come back to it, use **Saved views** in **Views & video** — see [Views & video](help:viewtools). **Tree review** frames each tree for you as you step through them.

## Perspective and parallel

**Persp / Parallel** in the bottom-right corner, or [[view.ortho]], switches the projection.

- **Perspective** is the natural view: nearer things look larger.
- **Parallel** (orthographic) draws everything at one scale, whatever its distance — for sections, profiles and judging sizes by eye. The switch keeps the scale at the pivot, so the picture does not jump. The wheel zooms toward the cursor here too.

The **scale bar** beside the gizmo shows a round length. In a parallel view it holds everywhere; in perspective it holds only at the pivot and is marked **≈**. The **north arrow** points to grid north as the view sees it, and fades when you look straight along north.

## A quick distance

[[mode.measure]], or **Measure a distance** in the **Tools** panel, measures between two clicked points: the 3D distance with its horizontal and vertical parts. A drag still turns the view, a third click starts a new measurement, and [[mode.measure]] again ends it. While it is on, nothing is selected. For heights, stems, lines and areas, use the **Measure** group: see [Height](help:height) and [Survey](help:survey).

## How much is drawn

The cloud streams from disk as an octree: coarse levels of detail far away and finer ones near the camera, loaded as you move. The **point budget** caps how many points are drawn at once — 4 million by default, 1 to 100 million under **Display → Performance**. Raise it on a strong graphics card for a denser picture; lower it if the view stutters. The status bar shows the points drawn and loaded and the nodes still loading. Only the picture is thinned: metrics, automatic runs and exports read every point from disk, and a selection reaches points not yet drawn (see [Selecting points](help:selection)).

> Every key here can be changed in [Keyboard shortcuts](help:keys); this guide always shows your own.`,
  },
  {
    id: 'selection',
    title: 'Selecting points',
    group: 'editor',
    summary: 'Camera and Edit mode, the lasso, rectangle and polygon, visible or through, adding and removing, and what to do with a selection.',
    keywords: ['select', 'selection', 'lasso', 'rectangle', 'rect', 'polygon', 'poly', 'edit mode', 'camera mode', 'deselect', 'through', 'visible', 'occlusion', 'alt', 'subtract', 'valinta', 'rajaus'],
    related: ['labels', 'navigation', 'filters', 'review', 'saving', 'keys'],
    body: `Most edits work on a **selection**: the points you have drawn a shape around. Selected points are painted in the selection colour until you act on them or clear them.

## Camera and Edit mode

A left-drag in the view either turns the camera or selects, depending on the mode:

- **Camera** — left-drag rotates; nothing can be selected.
- **Edit** — left-drag draws a selection shape. Shift + left-drag still rotates, right-drag pans and the wheel zooms, so the camera is always within reach.

Switch with [[mode.toggle]], with the **CAMERA / EDIT** chip in the top bar, or under **1 · Mode** in the **Tools** panel. In either mode, Shift + click on a point makes its tree the **active** tree id (in a deadwood colour mode, its deadwood id). While measuring, nothing is selected.

## Shapes

Choose the shape under **Tools → 2 · Select**:

- **Lasso** (the default) — hold the left button and draw freely; release to close the shape.
- **Rect** — drag a rectangle.
- **Poly** — click corner by corner. Finish by clicking the first corner again, by double-clicking, or with Enter or Space; Backspace or Delete takes back the last corner.

[[edit.clearSelection]] clears the selection. While a shape is being drawn, its keys are its own: Esc drops the shape and leaves the selection as it was, and Space, Enter, Backspace and Delete act on the polygon only — they do not also switch the mode or delete points.

## Visible or through

The second switch decides how deep a shape reaches:

- **Visible** (the default) — only the front surface: the points nearest you at each spot on the screen, within about 60 cm of the nearest one. The stem you see is selected; the stem behind it is not.
- **Through** — every point inside the shape, at any depth. Use it on an isolated tree, or from the side on a thin slab.

Points hidden by [Filters](help:filters) are never selected, so isolate a tree first ([[filter.isolate]]) and a lasso cannot catch its neighbours. A shape also reaches the points not yet loaded at the current level of detail, up to about 12 million points or 4,000 nodes in one pass; past that the status bar says *partial — zoom in*, and the far part is not selected.

## Adding and removing

Each new shape **adds** to the selection, so you can build one up from several. Hold **Alt** as you start a shape to **remove** its points from the selection instead; its outline turns red. The status bar shows how many points are selected.

## What you can do with a selection

| Action | How |
|---|---|
| Give it the active tree id | [[edit.assign]], or **Assign** in **Tools** |
| Set it back to unassigned (tree id 0) | [[edit.reset]], or **Reset** |
| Label it stem, branch or leaf | [[edit.semStem]], [[edit.semBranch]], [[edit.semLeaf]]; [[edit.semUnlabel]] removes the label |
| Label it as standing or lying deadwood | **Assign** under **Tools → 3 · Label → Deadwood** |
| Delete it | [[edit.delete]], or **Delete** under **Tools → Delete points**: hidden from the view and left out of every export and analysis; **Restore** brings it back |
| Split it off as a new tree | **Tree review**; see [Tree review](help:review) |
| Make it a branch or a stem to measure | **New branch from selection** in [Branches](help:branches); **Cut stem from selection** in [Stems](help:stems) |
| Just clear it | [[edit.clearSelection]], or **Deselect** |

Assign, Reset and the labels clear the selection once they apply, so you see the result. [[edit.undo]] brings back both the old labels and the selection, ready for the right button. Nothing here touches your source file; see [Saving, undo and where edits live](help:saving).

> A typical fix: switch to Edit, lasso the points that belong to another tree, make that tree the active one (Shift + click one of its points, or type its id under **Tools → 3 · Label**) and press [[edit.assign]]. More in [Tree ids and labels](help:labels).`,
  },
  {
    id: 'labels',
    title: 'Tree ids and labels',
    group: 'editor',
    summary: 'What a point can carry — tree id, stem/branch/leaf label, deadwood id, ASPRS class — and how to set each one and see it.',
    keywords: ['tree id', 'tree_id', 'label', 'labels', 'semantic', 'stem', 'branch', 'leaf', 'wood', 'deadwood', 'snag', 'log', 'classification', 'ASPRS', 'class names', 'unassigned', 'active tree', 'new tree', 'lahopuu', 'runko', 'oksa', 'lehvästö', 'luokitus'],
    related: ['selection', 'segment', 'review', 'filters', 'display', 'ground'],
    body: `Every point can carry several labels, independently of each other: a point can belong to tree 12, be labelled stem, and be classified as high vegetation all at once.

| Label | Values | Set by | Seen in colour mode |
|---|---|---|---|
| **Tree id** | 0 = unassigned; 1, 2, 3 … one per tree | Auto-segment, Tree review, Tools | **Tree id** |
| **Semantic** | 1 stem, 2 branch, 4 leaf, or unlabelled | Auto-segment, the RANSAC stem fit, Tools | **Semantic** |
| **Deadwood** | a standing id and a laying id; 0 = none | Auto-segment (laying), Tools | **Standing dead**, **Laying dead** |
| **Classification** | the ASPRS class: 2 ground, 3–5 vegetation, 7 noise … | the source file, Terrain | **Class** |

Change the colour mode in the **Display** panel, or press [[colour.tree_id]] for tree ids. What the **Tools** panel edits follows the colour mode: its **Edit** switch — **Tree id**, **Semantic**, **Deadwood** — sets both at once, so what you edit is always what you see.

## Tree ids

A tree id is a whole number. **0 means unassigned**: points no tree owns, drawn grey. In **Tree id** mode every tree gets a colour of its own, and the **active tree** — the id the tools give — is drawn in the highlight colour (magenta by default; change it with **Highlight colour** under **Tools → 3 · Label → More options**).

- Set the active id with the stepper under **Tools → 3 · Label**, or Shift + click a point of the tree.
- [[edit.newTree]], or **+ New**, makes the active id the next unused one, for a tree that has none yet.
- Select points and press [[edit.assign]] (**Assign**) to give them the active id, or [[edit.reset]] (**Reset**) to set them back to 0.
- **Reset every tree_id** clears the whole segmentation, after asking. It is written to disk at once and empties the undo history.

[[filter.hideUnassigned]] hides the grey points and [[filter.isolate]] shows the active tree alone.

## Stem, branch and leaf

The semantic label tells wood from foliage: **1 stem, 2 branch, 4 leaf**. The codes mean the same everywhere — the forest pass and **Leaf and wood** in Auto-segment, the RANSAC stem fit in the Metrics tab, the keys, and the \`semantic_class\` column of an export. In **Semantic** mode stems are brown, branches tan and leaves green.

To label by hand, choose **Semantic** under **Tools → 3 · Label**, select points and press **Stem**, **Branch** or **Leaf**, or **Unlabel** to remove the label. The keys [[edit.semStem]], [[edit.semBranch]], [[edit.semLeaf]] and [[edit.semUnlabel]] do the same in any colour mode; in **Semantic** mode [[edit.assign]] labels stem and [[edit.reset]] removes the label. Leaf labels matter later: the QSM fits stems and branches to the wood only. (Among your saved edits a removed label is stored as code 3, "cleared"; it is not a class, and an export writes such a point as unlabelled, 0.)

## Deadwood

A dataset imported with **Create standing & laying deadwood columns**, or given them later in **Auto-segment**, carries two more ids: **standing** deadwood (snags and dead standing trees) and **lying** deadwood (fallen logs). Choose **Deadwood** under **Tools → 3 · Label**, pick **Standing** or **Lying**, set the id (**+ New** gives the next unused one), select a trunk or a log and press **Assign**; **Clear** sets the selection back to none. Shift + click an existing one to make it active again. Lying deadwood can also be detected in **Auto-segment**. The two export as the \`standing_deadwood\` and \`laying_deadwood\` columns.

## Classification

The ASPRS classification comes with the file: 2 ground, 3, 4 and 5 low, medium and high vegetation, 6 building, 7 noise, 9 water, 0 unassigned. **Terrain** writes class 2 when it classifies the ground, and everything that measures height above the ground needs it ([Terrain](help:ground)). In **Class** mode and in the class chips of **Filters**, each class has its colour.

When a LAS file names its classes (in a Classification Lookup record), the names come along: the legend and the filter chips show them, a named code outside the ASPRS list gets a chip and a colour of its own, and an export writes the names back. The classification is a column of its own, separate from the semantic label, so stem, branch and leaf never overwrite your classes.`,
  },
  {
    id: 'saving',
    title: 'Saving, undo and where edits live',
    group: 'editor',
    summary: 'Edits are kept beside the dataset in patches.bin; how saving, autosave, undo, redo and the History panel work.',
    keywords: ['save', 'autosave', 'undo', 'redo', 'history', 'patches.bin', 'unsaved', 'bake', 'lost edits', 'read-only', 'tallenna', 'kumoa'],
    related: ['history', 'selection', 'labels', 'second-window', 'workflow-export', 'projects'],
    body: `Editing never changes your source file, and it does not rewrite the converted cloud either. Every edit you make by hand — a tree id, a stem / branch / leaf label, a deadwood id, a deleted point — is kept as a small overlay: in memory at first, on disk once you save.

## Where edits live

| What | Where |
|---|---|
| Tree ids, labels and deletions made by hand | In memory until saved, then \`patches.bin\` in the dataset's folder under \`octrees/\` |
| Automatic runs (ground, segmentation, leaf–wood …) | Written into the dataset by the run itself, when it finishes |
| What panels produce (plot boundary, branches, stem fits, QSM, species, review marks, layers, survey) | Their own files beside the dataset, written as you work |
| Your source LAS, LAZ, E57 … | Never changed |

A **•** after the dataset's name in the top bar means there are unsaved edits.

## Saving

Press [[file.save]], choose **File → Save**, or press **Save edits** in the **History** panel. The button says what happened: *Saving…*, *Saved · 12 s ago*, or *Save failed* in red, with the reason — click it to try again. A save writes only when something changed.

**Save before you turn to another tab.** The **Metrics**, **Inventory** and **Figures** tabs, the reports and the exports read the dataset as it is on disk, so an edit not yet saved is not in their numbers. (**Export cloud** saves first by itself.)

Opening another dataset, closing this one, or closing the window with unsaved edits asks first; say no, save, and go on.

## Autosave

**Autosave edits (2 min)** in the **History** panel saves in the background once edits have sat unsaved for two minutes — protection against a crash or a power cut. It is **off** by default, because with it on, closing without saving no longer throws an exploratory session away. The choice is remembered.

## Undo and redo

[[edit.undo]] undoes the last edit and [[edit.redo]] does it again; they are also **Undo** and **Redo** in the **History** panel and the **Edit** menu. One assign, one label or one delete is one step, however many points it touched. Undoing an assign also brings the selection back, so a wrong button is quickly put right.

- The history keeps the last 100 steps (fewer when they are huge: up to 50 million points in all).
- Saving does **not** clear it: you can undo past a save, and save again.
- Closing or reloading the dataset clears it.
- A few actions are not on it: **Reset every tree_id…** and the other whole-cloud resets, automatic runs that rewrite the dataset (ground classification, segmentation), and **Bake edits to disk…**. The resets and the bake ask before they run.

## The History panel

The **History** panel holds **Undo**, **Redo**, **Save edits**, the autosave switch and **Export cloud…**, and under **More options** **Bake edits to disk…**. After a long correction session, baking folds the saved tree id and semantic corrections into the converted cloud and shrinks \`patches.bin\`; deletions stay in the overlay. It saves first, cannot be undone, and resets the undo history. See [History](help:history).

## While a run rewrites the dataset

During a run that changes the dataset itself — classifying the ground, segmenting, baking — editing is paused and the status bar says *rewriting dataset — editing paused*. An edit made then would be lost when the dataset reloads, so the tools wait until the run is done.

## One dataset in two windows

A dataset open in both the editor and the [second window](help:second-window) can be changed only in the window that opened it first. In the other it is **read-only**: a note at the top says so, Edit mode stays off, and nothing is saved there — no edits, measurements or panel results. Make the change in the first window.`,
  },
  {
    id: 'command-palette',
    title: 'The command palette',
    group: 'editor',
    summary: 'Find and run any command, panel, colour mode, look, survey tool or help page by typing a few letters of its name.',
    keywords: ['command palette', 'search', 'find', 'find command', 'quick open', 'launcher', 'run command', 'komento', 'haku'],
    related: ['keys', 'editor-layout', 'display', 'survey', 'filters'],
    body: `The command palette runs anything in the editor by its name, without hunting through menus and panels. Press [[view.palette]] or click **Search…** in the top bar; **View → Command Palette…** opens it too.

## Using it

1. Type a few letters of what you want — *dbh*, *slab*, *top view*, *save*. The letters only need to appear in that order, so *trv* finds *Toggle Tree review panel*.
2. Move through the list with the arrow keys or the mouse; the first match is highlighted.
3. Press Enter or click to run the command. Escape, or a click outside the palette, closes it.

A command's keyboard shortcut is shown at its right, as you have it set in [Keyboard shortcuts](help:keys). Commands that cannot run right now — most of them before a dataset is open — are left out of the list.

## What it lists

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
| **Settings** | Reset panel layout; Reset all preferences… (see [Resetting settings, layout and tours](help:trouble-reset)) |

The **Help** entries make the palette a quick way into this guide: type *help sel* and press Enter to read about selecting points. Each page is found by the words of its title, its summary and its keywords.

## Good to know

- A command whose words change with the state says what it will do now: *Switch to edit mode* or *Switch to camera mode*, *Isolate tree 12* or *Show all trees*.
- Colours, looks and panels are only a few letters away: *int* for intensity, *canopy* for the *Canopy height* look, *slab* for the cross-section slab.
- The palette belongs to the editor. The other tabs have their own buttons.

> The palette knows commands, not data. To go to a tree by its id, use **Tree review** or the stepper under **Tools → 3 · Label**.`,
  },
  {
    id: 'second-window',
    title: 'The second window',
    group: 'editor',
    summary: 'Open another dataset in a window beside the editor, with the cameras and colour modes linked, to compare trees, epochs or processings.',
    keywords: ['second window', 'compare', 'comparison', 'side by side', 'two monitors', 'dual screen', 'linked camera', 'epochs', 'read-only', 'vertailu'],
    related: ['register', 'finereg', 'growth', 'layers', 'saving', 'workflow-two-epochs'],
    body: `The second window is a full copy of the editor beside the first, with a dataset of its own: another year of the plot, another sensor, another processing — or another tree of the same cloud. Every panel, colour mode and measuring tool works in it, and it can go on a second screen.

## Opening it

- Click **⧉ Second window** at the right of the tab bar, or choose **View → Second Window…**. The window opens beside the editor on its start view, with the project's recent datasets and **Open data…**; open a dataset there.
- Or click **▾** beside the button and pick a dataset under **Open in the second window** to open it there directly.

A project must be open. The editor takes the left half of the screen and the second window the right; **⇆ side by side** puts them back like that after you have moved them. Once the window is open, the button shows how the two are linked (for example *⧉ orbit · colours*), and a click brings the window forward.

## Linking the two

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

> **world** lines up only clouds that are in the same coordinates. Register them first if they are not: see [Cloud registration](help:register) and [Fine registration](help:finereg).

## One dataset in both windows

A dataset can be open in both windows, but only the window that opened it first may change it. In the other a note at the top says *Read-only here: this dataset is open in the … window too*. Edit mode stays off there, and edits, measurements and panel results are not saved — two windows writing the same files would overwrite each other's work. Make changes in the window that opened the dataset first.

## Good uses

- Two years of a plot with **camera world** and the same colour mode: see what grew, fell or was cut. See also [Tree growth](help:growth) and [Two epochs](help:workflow-two-epochs).
- A terrestrial and an airborne cloud of the same plot, after registration.
- Two trees of one plot side by side with **camera orbit**, to compare them by eye.

To show a second cloud in the *same* view instead, add it as an overlay with **+ scene** in the [Layers](help:layers) panel. Read this guide in the editor window: the second window does not show it.`,
  },
];
