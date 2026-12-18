import type { HelpTopic } from '../types';

// Seeing the cloud (VIEW) and Editing and segmenting (EDIT): one page per
// floating panel, `id` = `panel` = the panel's id.

export const TOPICS: HelpTopic[] = [
  // ---------------------------------------------------------------- view
  {
    id: 'display',
    panel: 'display',
    group: 'view',
    title: 'Display',
    summary: 'How the points are drawn: looks, colour modes and ramps, the colour range, legend, lighting and shading, point size, heights, point budget and appearance.',
    keywords: [
      'colour', 'color', 'colour mode', 'ramp', 'palette', 'legend', 'look', 'preset', 'stretch', 'histogram', 'range',
      'eye-dome lighting', 'EDL', 'shading', 'intensity', 'point size', 'point budget', 'performance', 'height above ground',
      'normalised height', 'dark', 'white', 'theme', 'tree metrics', 'DBH map', 'väritys', 'näyttö', 'värikartta',
    ],
    related: ['filters', 'layers', 'viewtools', 'tools', 'ground', 'trouble-slow-view'],
    body: `The **Display** panel decides how the open cloud is drawn. Nothing in it changes your data: colours, shading and heights are a way of looking, and every edit, measurement and export uses the points as stored. It is the first panel of the **VIEW** group in the activity bar.

Under a line on what it does, the panel folds into sections: **Looks**, **Colour**, **Lighting & shading**, **Points**, **Heights**, **Performance** and **Appearance**. Click a section's title to fold or unfold it. A folded section still says on the right what it is set to (for example *Height · Forest* or *no EDL*), and the panel remembers which sections you keep open.

## When to use it

- To see the plot as canopy heights, by intensity, tree by tree, by class, or by stem, branch and leaf label.
- Before editing: colour by **Tree id** to edit tree ids, by **Semantic** to edit stem/branch/leaf labels. The [Tools](help:tools) panel edits what the colour mode shows.
- When the view is slow, or too sparse: the point budget and the point size.

## Looks: a whole display in one click

A look sets the colour mode, the ramp and its range, the shading, the lighting, the point size, the heights and the projection together. It never changes the filters or the point budget. The look in use is lit; the section's line names it, or says *your own settings* when you have changed something since.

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

**+ Save the display as a look…** keeps the display as it is now under a name of your own, on this computer; × beside one of your looks forgets it. The [command palette](help:command-palette) lists every look as *Look: …*.

## Colour

**Colour by** picks what the colours mean, from a grid of tiles each with a sample of its colours:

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

Any other numeric columns your file carried — reflectance, deviation, height above ground and so on — are listed under **Other columns** with their range; click one to colour by it. [[colour.tree_id]] switches to **Tree id** at once; the other modes are in the command palette, and you can give each a key of its own in [Keyboard shortcuts](help:keys).

**Tree metrics** adds a **Trees by** choice: **Height**, **DBH**, **Crown**, **Lean**, **QC flag** (critical, warning, info or no flag) and, once two epochs are paired in [Tree growth](help:growth), **Δ DBH** and **Δ height**. The trees must be measured once: press **Measure the trees** (a pass over the whole cloud; the other panels then have the numbers too), **Measure again** after the segmentation changes, or ↻ to pick up measurements another panel has made. A tree without a measurement is drawn grey.

### Range and ramp

For heights, coordinates, intensity, other columns and tree measurements the panel shows the **Range**: a histogram of the loaded points with the part the ramp spans.

- Drag either end on the histogram, or type the two values (metres for heights and coordinates).
- **Auto 2–98 %** cuts the weakest and strongest 2 % of the values, so a few very strong returns no longer take the whole ramp. Use it on intensity and reflectance.
- **Full** spans every loaded value, **Reset** gives back the cloud's own range, ↻ reads the histogram again once more of the cloud has loaded.

The range is kept for each colour mode separately. If **Intensity** shows a note that no intensity range is recorded for the cloud (older imports), press **Compute intensity range** once — the button fills as it reads the cloud; otherwise each tile is scaled on its own and the colours can band at tile edges.

Under the range, the **Ramp** — Forest (the default), Viridis, Plasma, Magma, Inferno, Cividis, Turbo, Ocean, Spectral, RdYlGn, Grayscale, or **Custom** with two colours you pick.

**Palette** (in the Tree id mode) chooses the trees' colours, with a strip of the first twelve beside it: **Vivid** (bright hues round the colour wheel, a new one for every id — the default), **Distinct** (15 colours as unlike each other as colours go, none of them the selection red or the active pink), **Colour-blind safe** (the 7 Okabe–Ito colours) or **Muted** (soft colours, so the active tree, a selection and painted branches stand out). Every panel that shows a tree's colour follows it, and it is kept for the next time.

**Unlabelled colour** (in the Tree id, Tree metrics, Semantic and deadwood modes) is the colour of points without a label; **reset** gives back the default grey. **Tint by the nearest tree** (in the Tree id mode, on by default) draws each unlabelled point a little towards the colour of the tree nearest it — half way in the tree's own half-metre cells, less and less out to **Reach** (0.5–3 m, default 1.5 m) — so a cluster between two trees shows which it is closer to. Ground points and points farther than the reach stay plain. Only the colours change: no point gets a tree id. It is kept for the next time. **Colour legend** (on by default) shows the scale in the lower-left corner of the view. The legend is also a control: click a class or semantic swatch to hide those points (Alt-click shows only them), type the ramp's ends, or press **Auto** or **Reset**.

## Lighting & shading

- **Eye-Dome lighting** (off by default) darkens edges by depth so shapes read in 3D; **Strength** runs 0.1–3 (default 1.5). The command palette has *Enable Eye-Dome lighting* too.
- **Shade by intensity** lays the return strength over any colour mode: weak returns darker, strong ones brighter, so stems and branches read inside tree and class colours. Switched on, its **Strength** starts at 0.6 (0.1–1). It uses the intensity range, so if the shading looks flat, stretch the range under **Colour by → Intensity** first.

## Points, heights, performance and appearance

| Setting | What it does | Default |
|---|---|---|
| **Point size** | The size of every point on screen, 1–8 px | 1 px |
| **Heights** | **As stored**, or **Above ground**: every view draws each point at its height over the classified ground under it, so a plot on a slope stands on a flat floor | As stored |
| **Height colours run over** | With colour by Height: **Stored z** (the terrain shows in the colours) or **Above ground** (each tree coloured by its own height) | Stored z |
| **Point budget** | The most points drawn at once, 1–100 M | 4 M |
| **Appearance** | **Dark** or **White**, for the whole application; white is the background the Figures module renders on. Under **Reset**, **Panel layout** puts the panels back, **All preferences…** everything ([Resetting settings, layout and tours](help:trouble-reset)) | Dark |

**Above ground** needs a ground classification ([Terrain](help:ground)); without one the cloud is drawn as stored and the view says so. It changes only the picture: coordinates, edits and exports stay as stored.

## Tips and pitfalls

- The colour mode also decides what the editing keys write: [[edit.assign]] gives a tree id in **Tree id** colours, a deadwood id in a deadwood mode and the stem label in **Semantic**; in Height or Class colours it does nothing. See [Tools](help:tools).
- A slow view: lower the **Point budget**. A sparse view: raise the **Point size**. See [The view is slow](help:trouble-slow-view).
- Raising the budget helps only as far as your graphics card has memory; the panel does not stop you going past it.
- On a slope, colour by an extra column such as \`height_above_ground\` (made in [Terrain](help:ground)) or switch **Heights** to **Above ground** to read the understorey.

> A look is quicker than setting five sections by hand: start from **Tree review** or **Canopy height** and adjust from there.`,
  },

  {
    id: 'filters',
    panel: 'filters',
    group: 'view',
    title: 'Filters',
    summary: 'Hiding points without deleting them: by tree id, class, semantic label, an X/Y/Z extent, deadwood, intensity, return or extra column — presets, and how scene clouds follow.',
    keywords: [
      'filter', 'hide', 'show', 'isolate', 'clip', 'extent', 'box', 'height filter', 'Z range', 'elevation', 'class', 'classification',
      'ground', 'noise', 'unassigned', 'tree id range', 'returns', 'first return', 'intensity', 'solo', 'invert', 'preset',
      'sync extent', 'sync filters', 'suodatin', 'piilota', 'rajaus',
    ],
    related: ['display', 'review', 'slab', 'layers', 'subset', 'tools'],
    body: `The **Filters** panel hides points from view without touching them. A point is drawn only when it passes every active filter. Hidden points are not deleted, not changed and not written anywhere: switch a filter off, or press **Clear**, and they are back at once. Hidden points also cannot be selected, so filters are the way to edit one part of a dense cloud without catching the rest.

Under the panel's first line, a line says how many filters are on (*3 active*, or *No filters on*), with **Clear** to switch them all off. While filters are on, the next line counts the points shown, for example *812,400 of 2,904,113 loaded points shown (28.0 %)*. It counts what is loaded now, not the whole file.

## When to use it

- Hide the ground, noise or low vegetation; show only labelled wood.
- Show one tree, or a range of tree ids, to check or edit it.
- Clip the cloud to a box or a height range to see under the canopy.
- Keep only the points with a strong return, or with a given value in an extra column.

## The filters

The filters most work needs are in sight: **Trees**, **Classes** and **Semantic**. **Extent**, **More filters** and **Presets** fold; folded, each says on its line what is on inside it, and one with a filter on is open when the panel opens.

| Group | What it hides | Notes |
|---|---|---|
| **Trees** | **Hide unassigned (id ≤ 0)**: points no tree owns. **Isolate one tree**: type an id, or **← active** for the active tree. **Id range**: keep ids from min to max; leave max empty for "and up" | [[filter.hideUnassigned]] and [[filter.isolate]] switch the first two |
| **Classes** | Click a class to hide it, click again to show it: Ground, Low veg, Med veg, High veg, Building, Noise, Water, Unassigned | Class names the file carried are used, and extra named classes get a chip of their own |
| **Semantic** | Unlabelled, Stem, Branch, Leaf | Hide Unlabelled to see only labelled wood |
| **Extent** | **X (east)**, **Y (north)**, **Z (elev)**: a box in the dataset's coordinates, each axis with a slider | An empty field is open on that side |
| **More filters** → **Deadwood** | **Hide standing dead**, **Hide laying dead**, **Only deadwood** | Only deadwood does nothing on a dataset without deadwood columns |
| **More filters** → **Intensity** | Keeps a range of raw intensity values | Raw stored 16-bit values; the useful range depends on the scanner |
| **More filters** → **Returns** | Return numbers unset and 1–7 | Hide 2–7 to keep first returns (the canopy top), hide 1 to see under it; many terrestrial scans write 0 (unset) everywhere |
| **More filters** → **Extra column** | Keeps a range of one numeric extra column, with a slider | Shown only when the dataset has extra columns |

A filter that is on has **off** beside its name, which switches just that one off. On the class, semantic and return chips, Alt-click (⌥-click on a Mac) shows only that one — every other code is hidden, including codes without a chip — and Alt-clicking it again shows everything. **invert** swaps hidden and shown.

## Extent and height

The **Z (elev)** range is absolute elevation. On flat ground that is fine; on a slope a Z range cuts the plot at a slant. To keep, say, only the 0–2 m understorey on a slope, add a height-above-ground column in [Terrain](help:ground) (**Add height above ground**) and set its range under **More filters** → **Extra column**.

Each slider shows the dataset's own bounds. Dragging an end to the edge leaves that side open; drag both ends to the edges, clear both fields or press **off** to switch the axis off.

## Isolating a tree

**Isolate one tree** here, or [[filter.isolate]] (which isolates the active tree, and shows everything again when pressed a second time), simply shows that id alone. [Tree review](help:review) isolates more thoroughly: it also loads every point of the tree in full detail at any zoom, keeps a *margin* round it — 2 m in every direction by default — inside which nearby unassigned points and other trees can be shown, and adds a height band. Typing an id here drops that neighbourhood, so use Tree review when you want to work on a tree's surroundings.

## Filters other panels set

Some tools filter the view the same way while they are open, and give back what was there when they close: the plane slab of the [Cross-section slab](help:slab) panel and of **Slice through** in [Views & video](help:viewtools), the stem review of the forest pass, and the hidden point removal of [Scan inspection](help:scaninspect). They are not counted in the panel's line, and **Clear** does not switch them off — close their panel instead.

## Clouds in the scene follow

A dataset added to the scene from [Layers](help:layers) (**+ scene**) has two switches on its row there:

- **sync extent** (on by default) clips it with this panel's **Extent** too, so a height or box filter cuts both clouds at the same place.
- **sync filters** mirrors every filter of this panel onto it: hide unassigned, the isolated tree, the id range, the hidden classes and the extent. Tree ids and classes of another cloud seldom mean the same, so it is off by default.

With both off, the scene cloud shows whole.

## Presets

Under **Presets**, type a name and press **Save** to store the current filters; with no name typed, **Save** replaces the preset chosen in the list, after asking. Choosing a preset in the list puts it back, and **Delete** removes the chosen one. A preset keeps the general filters — hidden classes, semantic labels and returns, deadwood, the id, intensity, extra-column and X/Y/Z ranges — but not the isolated tree, the slab or the viewpoint tools, which belong to one dataset and session.

## Tips and pitfalls

- Filters never delete. To leave points out of every export, select them and press **Delete** in [Tools](help:tools); to make a smaller dataset, use [Subset / extract](help:subset).
- Drew round points but nothing was selected? Hidden points cannot be selected — check the panel's line for active filters.
- [[filter.hideUnassigned]] is the quickest way to see what the segmentation has not covered: switch it on and off.
- Ranges are in the active dataset's coordinates, so a preset with an X/Y/Z box saved on one plot may hide everything on another.

> A filter left on is the most common reason for "points missing". The activity bar and the status bar show a mark while any filter is active.`,
  },

  {
    id: 'layers',
    panel: 'layers',
    group: 'view',
    title: 'Layers',
    summary: 'The scene and the datasets: rasters, analysis layers, other clouds, meshes, trajectories and feature files over the cloud, the project files, the coordinate system, and a cleaned, thinned or merged copy.',
    keywords: [
      'layer', 'scene', 'raster', 'DTM', 'DSM', 'CHM', 'overlay', 'second cloud', 'add to scene', 'trajectory', 'mesh', 'shapefile',
      'GeoJSON', 'CSV', 'stem map', 'scan positions', 'ASCII grid', 'asc', 'CRS', 'EPSG', 'coordinate system', 'vertical datum',
      'geoid', 'NTv2', 'SOR', 'outlier removal', 'downsample', 'thin', 'voxel', 'merge clouds', 'project files', 'datasets',
      'taso', 'koordinaattijärjestelmä', 'harvennus pistepilvi',
    ],
    related: ['ground', 'opening-data', 'file-formats', 'register', 'filters', 'subset', 'projects'],
    body: `The **Layers** panel lists everything drawn in the view and every dataset of the project. It comes in parts, top to bottom: **Scene** (what is on screen now), **Datasets** (every cloud the project holds), **Project files**, then for the active dataset **Coordinates** and **New dataset from this one**. Each row of the scene has an eye to show or hide it and ✕ to take it off the view.

## When to use it

- Show the DTM, the CHM or another raster from [Terrain](help:ground), or a layer an analysis drew.
- Put a second dataset of the same plot into the view, or switch the dataset you edit.
- Open a trajectory, scan positions, a stem map, a region outline or a mesh over the cloud.
- Record the coordinate system and the height datum of the data.
- Make a cleaned or thinned copy of the cloud, or merge two clouds into one.

## Scene

| Row | What it is | Controls |
|---|---|---|
| The active cloud | The dataset you edit (*active · editable*) | eye |
| Scene clouds | Other datasets added with **+ scene**; read-only | eye, colour, colour mode, **sync filters**, **sync extent**, **→ active**, ✕ |
| Rasters | DTM, DSM, CHM and the terrain derivatives | eye, opacity, **wire**, **save**, ✕ |
| Analysis layers | What tools drew: M3C2 change maps, stem centrelines, taper profiles, skeletons and so on | eye, **save**, ✕ |
| Source tiles (N) | The tile map of a dataset imported from tiles: each file's extent with its number and name; **tile names on the map** hides the names ([Tiled data](help:workflow-tiles)) | eye |
| Trajectories, meshes, feature files | Layers opened from files | eye, ✕ |

A raster's or analysis layer's **save** keeps it with the dataset, in its \`layers/\` folder; it comes back, hidden, the next time the dataset is opened. ✕ on a saved layer asks before it deletes the saved file. After [Terrain](help:ground) computes the rasters, the CHM is shown and the others are listed hidden.

## Other clouds in the scene

Under **Datasets**, **+ scene** adds a dataset to the view as a read-only overlay (**✓ in scene** takes it away again). Its row colours it **flat** in a colour you pick (click the swatch), or by **height**, **intensity**, **class**, **tree_id** or one of its extra columns. **sync extent** (on) clips it with the [Filters](help:filters) panel's X/Y/Z extent; **sync filters** mirrors every filter onto it. **→ active** makes it the cloud you edit (you are asked about unsaved edits first). The clouds must share the coordinate system; [register](help:register) them first if they do not.

## Layers from files

**+ File…** at the top of **Scene** opens a file as a layer over the cloud — or drop the file on the window. A point cloud (LAS, LAZ, E57) goes to the import instead. What a file is follows from its name:

| File | Drawn as |
|---|---|
| \`_traj.txt\`, \`_traj_map.txt\`, \`_frames.txt\`, \`_odometry.txt\`, \`traj.txt\`, \`trajectory.txt\` | a trajectory line, start and end marked |
| \`_scan_positions.csv\` | scan positions, with their names |
| \`_targets.csv\`, \`_stops.csv\` | targets; a \`diameter\` column as a circle |
| \`_stems.csv\`, \`_trees.csv\` | stem circles at breast height |
| \`.geojson\`, \`.shp\` | a region outline |
| \`.asc\` (ESRI ASCII grid) | a raster surface |
| \`.obj\`, \`.stl\`, \`_tubes.ply\`, \`trees.ply\` | a mesh |
| \`_pad.ply\` | voxel centres |
| \`.qsm\`, \`.qsf\` | a QSM, as tubes |

A CSV needs \`x\` and \`y\` (or \`easting\` and \`northing\`) columns; a point with no height is drawn as a pin through the cloud. The project remembers which of its files were shown and shows them again when you reopen it. See [File formats](help:file-formats).

**Project files** (with a project open) lists the files in the project's \`imports/\` folder, folder by folder; click its title to fold it. ● and ○ show or hide a layer file; a point cloud has **Import** (convert it into a dataset) or **Open** (when that is done); a QSM has **Show**. **all files** lists every other file too, ↻ lists again.

## Datasets

**Open data…** imports a new cloud (see [Opening data](help:opening-data)); a file whose name a dataset already has asks whether to keep both or replace it. Click a dataset to open it as the active cloud; its row shows its points, scanner type and tiles. The bin deletes the dataset's folder from the project, after asking.

## Coordinates

These rows only *record* what the data already is. They never move a point or change a Z value — and a wrong record makes every later conversion wrong.

| Row | What it records | Controls |
|---|---|---|
| **Coordinate system** | The recorded coordinate system; when the dataset records none, the project's (*· project's*), or *not set* | pick one from the list, or **Other (proj4 string)…**; **Apply** |
| **Height** (under **Height and geodetic grids**) | The vertical datum: **Ellipsoidal** (GNSS) or **Orthometric** (a national height system), with a label, a geoid model and a vertical EPSG code | **Apply**; ✕ clears |
| **Geodetic data** (under **Height and geodetic grids**) | A folder of datum-shift (\`.gsb\`) and geoid (\`.gtx\`) grid files | **Browse…**; ✕ |

A dataset that records no coordinate system is taken to be in the project's ([Projects](help:projects)): the row shows it, the list starts on it, and exports, GeoTIFFs and survey files state it; **Apply** records it on the dataset. **Height and geodetic grids** folds; its line says the recorded height datum. Datum-shift and geoid grids are national data products you download yourself; point **Geodetic data** at their folder and the row lists what it found.

## New dataset from this one

Makes a copy of the active cloud — cleaned, thinned, or merged with a cloud of the scene. The original is kept and the copy appears under **Datasets**. Pick the method from the list; only its settings show.

| Method | What it does | Settings (default) |
|---|---|---|
| **Remove outliers** (SOR) | Removes points whose mean distance to their *k* nearest neighbours is above the cloud's mean plus a multiple of its standard deviation | **Neighbours** 8 (4–32), **Distance limit** 1.0 × σ (0.5–3.0) |
| **Remove isolated points** (radius) | Removes points with fewer than **Fewest neighbours** within **Radius** | radius 0.05 m, fewest 3 |
| **Thin out** (voxel) | Keeps one point per voxel, the one nearest the voxel's centre of mass | **Voxel** 0.05 m |
| **Merge with a scene cloud** | Writes the active cloud and a cloud of the scene (**Merge with**, if there are several) into one dataset | — |

Type a **Name of the new dataset** (the default adds \`_sor\`, \`_radius\` or \`_voxel\` and the size, or \`+\` and the other cloud's name, to the cloud's name) and press **Make the cleaned copy**, **Make the thinned copy** or **Merge into a new dataset**. The button fills as it works; the line under it says how many points were kept, or how many the merged dataset has.

A merge needs both clouds in the same coordinate system. A new \`source\` column says where each point came from (0 the active cloud, 1 the other), so you can colour by it; other extra columns are dropped, while tree id, intensity, class, return and semantic labels come along. **Merge with a scene cloud** is in the list only while a cloud is in the scene.

## Tips and pitfalls

- The eye hides a layer and keeps it; ✕ takes it off the list; ✕ on a saved layer also deletes its file.
- A scene cloud is read-only: every tool acts on the active cloud. Use **→ active** to edit the other.
- The skeletons of [Tree Skeleton Transfer](help:tst) are only taken off the view by ✕; that panel deletes their file.
- The **+ File…** picker offers what can be shown: the layer files above, ESRI ASCII grids (\`.asc\`) among them, and point clouds. A \`.json\` is a report, not a layer, and is not offered.`,
  },

  {
    id: 'viewtools',
    panel: 'viewtools',
    group: 'view',
    title: 'Views & video',
    summary: 'Saved camera views, the X-ray view, and animations — fly-through, slice through and time lapse — recorded as a video if you like.',
    keywords: [
      'saved view', 'camera', 'bookmark', 'x-ray', 'xray', 'transparent', 'animation', 'fly-through', 'flythrough', 'keyframe',
      'slice', 'time lapse', 'timelapse', 'epochs', 'video', 'record', 'MP4', 'WebM', 'movie', 'presentation', 'animaatio',
    ],
    related: ['slab', 'display', 'navigation', 'figures-module', 'register'],
    body: `**Views & video** keeps camera positions and makes animations of the open dataset: a fly-through along views you set, a slab moved through the cloud, or several datasets of the same place one after another. Any animation can be recorded as a video file. Open a dataset first; the panel is in the **VIEW** group.

The panel has three parts: **Saved views**, **X-ray** and **Animation**.

## Saved views

Type a name, or leave the suggested *View 1*, and press **Save view**: the camera and its projection (◇ perspective, ▭ parallel) are kept for this dataset on this computer. Click a saved view to go back to it, double-click it to rename it, **update** to replace it with the current camera, ✕ to delete it.

## X-ray

**X-ray view** draws the cloud without depth: every point adds a little light, so dense structure — stems, walls, the edge of the ground — shows through the canopy. **Strength** (0.01–0.5, default 0.12) sets how much one point adds. Eye-dome lighting is switched off while X-ray is on, and the panel says so. A dark background and fewer, larger points ([Display](help:display) → **Point size**) read like a radiograph. The command palette has *X-ray view on / off*.

## Animation

Pick the animation from the list — **Fly-through**, **Slice through** or **Time lapse** — and only its settings show. Under them, **Record as a video** and the button that plays it. While it plays the button fills with the progress, and **Stop** beside it ends it early.

### Fly-through

1. Move the view to where the film should start and press **Add view**.
2. Move again and **Add view**, as many times as you like. The numbered buttons after *Go to:* go back to each view; **Remove last** and **Clear** edit the list.
3. Set the **Length** (12 s by default) and press **Play the fly-through**: the camera flies through the views in order along a smooth curve.

**Loop until stopped** repeats until you press **Stop**. A fly-through needs at least two views; the views belong to the open dataset and are forgotten when you open another.

### Slice through

A slab moved across the whole cloud. **Direction**: **Upward** (horizontal slices), **Eastward**, **Northward** or **Bearing** (then give the **Bearing** in degrees from north); **Thickness** (0.5 m) and **Length** (15 s). **Play the slice** runs it. It uses the plane slab of the [Filters](help:filters) and puts back whatever was there when it ends.

### Time lapse

Tick two or more datasets of the project — the number beside each says its turn — and press **Play the time lapse**: they are shown one after another, in the order you ticked them, each for **Each shown for** (3 s). They must share the coordinate system — [register](help:register) them first if needed. Datasets not already in the scene are added for the animation and taken away after.

## Recording a video

1. Tick **Record as a video**.
2. Play a fly-through, a slice or a time lapse. The button reads *● Recording…*; **Stop** ends it early.
3. When it ends, choose where to save the video: MP4 where the system can encode it, otherwise WebM. The panel says where it was saved.

**Loop until stopped** does not repeat while recording. Keep the window on screen while the animation plays. Saving a video needs the desktop application.

## Settings

| Setting | What it does | Default |
|---|---|---|
| X-ray **Strength** | How much light one point adds | 0.12 |
| Fly-through **Length** | Length of the whole flight | 12 s |
| Slice **Thickness** | Thickness of the moving slab | 0.5 m |
| Slice **Length** | Length of the slice | 15 s |
| Time lapse **Each shown for** | Time each dataset is shown | 3 s |

## Tips and pitfalls

- Switch to a parallel projection with [[view.ortho]] before saving a view for a figure: the saved view keeps the projection.
- For one cross-section rather than a film, use the [Cross-section slab](help:slab).
- Saved views live on this computer; they do not travel with the dataset.`,
  },

  {
    id: 'slab',
    panel: 'slab',
    group: 'view',
    title: 'Cross-section slab',
    summary: 'A thin slab through the cloud at any height or orientation — breast-height bands, stand profiles, stem sections — with a true-scale section view stepped through the plot.',
    keywords: [
      'slab', 'cross-section', 'section', 'profile', 'slice', 'DBH band', 'breast height', 'stump', 'canopy layer', 'section view',
      'orthographic', 'plane', 'poikkileikkaus', 'rinnankorkeus', 'profiili',
    ],
    related: ['viewtools', 'filters', 'stems', 'caliper', 'review', 'navigation'],
    body: `The **Cross-section slab** shows only the points within a thin slab: horizontal for a breast-height band or a canopy layer, vertical for a profile across the stand, or at any bearing and tilt. Everything outside the slab is hidden, not deleted, and the slab works together with the other filters — an isolated tree, hide unassigned, the extent.

## When to use it

- Look at the stems at breast height: diameters, missed stems, two stems under one id.
- Draw a vertical profile across the plot to see the canopy layers.
- Cut a section across a leaning stem, or along a slope.

## Step by step

1. Press **Show the slab**; it reads **Slab on — click to hide it** while the slab is shown. ↗ beside it frames the slab in the view. A preset shows the slab too.
2. Under **1 · Place the slab**, pick a preset, or choose the **Orientation**: **Horizontal**, **N–S vertical**, **E–W vertical** or **Custom** (a **Bearing** from north and a **Tilt** from level give the direction the slab faces).
3. Drag the position slider to move the slab, and **Half-height** to set its thickness. The slab is twice the half-height thick; the line above the slider says both.
4. Under **2 · Look along it**, press **Section view**: the camera looks straight along the slab in a parallel projection, so the cross-section is at true scale.
5. Step the slab through the plot by its own thickness with ◀ and ▶ — or [[slab.back]] and [[slab.forward]] while the slab is on (change them in [Keyboard shortcuts](help:keys)).

## Settings

| Setting | What it does | Default |
|---|---|---|
| **Orientation** | Which way the slab lies | Horizontal |
| **Heights** (horizontal only) | **Absolute Z** reads the position as elevation; **Above ground** as height above the ground model under one spot (see below) | Absolute Z |
| Position slider | **Height above ground**, **Elevation (Z)**, **X (east)**, **Y (north)** or **Distance from the middle**, by orientation | the middle of the cloud |
| **Half-height** | Half the slab's thickness, 1–200 cm | 5 cm |
| **Bearing**, **Tilt** | Custom only: the compass bearing (0 = north) and the tilt above level of the slab's facing | 0°, 0° |

**Presets** set everything in one click: **DBH band (1.30 m ± 5 cm)**, **Stump (0 m ± 30 cm)**, **Mid-canopy (10 m ± 20 cm)**, **N–S vertical (mid-plot)** and **E–W vertical (mid-plot)** (both ± 15 cm). The first three are above ground.

## Heights above ground

**Above ground** counts from the ground model — the classified ground (class 2) from [Terrain](help:ground) — under one spot: the centre of the view when you choose it or a preset. The panel says where the spot is and the ground's elevation there. A horizontal slab is level, so on a slope it is at its height only near that spot; uphill it runs lower on the stems, downhill higher. Put the spot by the trees you are looking at:

- **Ground at view centre** reads the ground again under the centre of the view.
- **Pick a spot**, then click in the view — a stem cut by the slab, say: the ground is read under the click, not at its height.

Where the ground model has no ground under the spot, the panel counts from the model's median ground level and says so. A dataset without a ground classification has no ground model: the panel says so in yellow and counts from the dataset's lowest point, which on a slope puts the 1.30 m band off breast height. Classify the ground in [Terrain](help:ground), then press **Ground at view centre** to read the new model.

## Tips and pitfalls

- On a slope a level slab cuts the trees at different heights above their own ground. For a band that follows the ground everywhere, filter the \`height_above_ground\` column (made in [Terrain](help:ground)) in [Filters](help:filters) → **More filters**; the panel points to it when the dataset has the column. For stem diameters at a height above the ground, use the [Stems](help:stems) panel, which reads the ground under each stem.
- Closing the panel takes the slab away and puts back whatever slab was there before.
- The slab is not counted among the [Filters](help:filters) panel's active filters, and its **Clear** leaves the slab on.
- **Slice through** in [Views & video](help:viewtools) moves the same kind of slab across the cloud as an animation.

> For a breast-height check: **DBH band (1.30 m ± 5 cm)**, then **Section view**, then step with ◀ ▶. Colour by **Tree id** to see which stem went to which tree.`,
  },

  {
    id: 'scaninspect',
    panel: 'scaninspect',
    group: 'view',
    title: 'Scan inspection',
    summary: 'A spherical panorama of the cloud from any viewpoint, and hidden point removal: the view reduced to what that viewpoint can see.',
    keywords: [
      'panorama', 'spherical', 'equirectangular', 'viewpoint', 'scanner position', 'scan position', 'HPR', 'hidden point removal',
      'occlusion', 'visibility', 'line of sight', 'scan QC', 'PNG', 'näkyvyys', 'panoraama', 'katvealue',
    ],
    related: ['filters', 'layers', 'rescan', 'pointqc'],
    body: `**Scan inspection** answers "what can be seen from here?". Pick a viewpoint — usually where a scanner stood — and the panel renders a spherical panorama of the cloud from it. **Hidden Point Removal** (HPR) then hides, in the 3D view, every point the viewpoint cannot see because something nearer is in the way. Use it to check what one scan position captured, or to get a flat reference picture of a 3D scene.

## When to use it

- Scan QC: which stems and which side of them did a scan position actually reach?
- Planning a re-scan: where are the shadows behind stems and shrubs? See also the [Rescan advisor](help:rescan).
- A panorama image of a plot for a report.

## Step by step

The panel's three numbered parts are the steps.

1. **1 · Viewpoint**: press **Pick viewpoint**, then click a point in the view (press the button again to cancel). The viewpoint's coordinates are shown, and the button becomes **Pick another viewpoint**.
2. **2 · Panorama** is computed at once: sky at the top, the full 360° around. Choose the **Colour** — **Range** (distance from the viewpoint), **Intensity**, **Class**, **Tree id** or **Semantic** — and the **Size**, **1024 × 512** or **2048 × 1024**. It is computed again when you change either.
3. Read the line under the image: how many points were seen, the range of distances in metres, and the range of the colour values.
4. **Save PNG** saves the panorama exactly as shown, named like \`panorama-range-1024x512.png\`.
5. **3 · Hide what it cannot see**: press **Enable Hidden Point Removal**; the 3D view now shows only the points visible from the viewpoint, and the button says it is on. **Tolerance** keeps points at nearly the same distance visible together; tighten it for stricter hiding.

## Settings

| Setting | What it does | Default |
|---|---|---|
| **Colour** | What the panorama is coloured by | Range |
| **Size** | Panorama size in pixels | 1024 × 512 |
| **Tolerance** | How far behind the nearest point in a direction a point may lie and still show, 1–50 cm | 5 cm |

## What you get

- The panorama in the panel, and a PNG file when you save it.
- While HPR is on, the view reduced to what the viewpoint sees. Nothing is deleted or changed.

## Tips and pitfalls

- The viewpoint is a point you click on the cloud. To look from a scanner position, click the point nearest where the scanner stood; scan positions opened as a layer in [Layers](help:layers) make it easy to find.
- HPR is a filter of its own: closing the panel switches it off and puts back what was there before. The [Filters](help:filters) panel does not count it and its **Clear** does not end it.
- The panorama is computed from the dataset itself, so it does not depend on how much of the cloud the view has loaded.`,
  },

  // ---------------------------------------------------------------- edit
  {
    id: 'tools',
    panel: 'tools',
    group: 'edit',
    title: 'Tools',
    summary: 'The editing panel, in three steps: camera or edit mode (and measuring a distance), the selection tools, and giving the selection a tree id, a stem/branch/leaf label or a deadwood id — or deleting it.',
    keywords: [
      'edit', 'edit mode', 'camera mode', 'select', 'selection', 'lasso', 'rectangle', 'polygon', 'visible', 'through', 'assign',
      'tree id', 'new tree', 'semantic', 'stem', 'branch', 'leaf', 'label', 'deadwood', 'standing dead', 'laying dead', 'lying dead', 'log', 'highlight colour', 'deselect',
      'delete', 'restore', 'measure distance', 'ruler', 'muokkaus', 'valinta', 'lahopuu', 'maapuu', 'pystykelo', 'runko', 'oksa',
    ],
    related: ['selection', 'labels', 'history', 'display', 'filters', 'review', 'segment'],
    body: `The **Tools** panel is where points are selected and labelled. It reads in the order of the work: **1 · Mode**, **2 · Select**, **3 · Label**, and apart from them **Delete points**. What it labels follows the colour mode: in **Tree id** colours you give points a tree id, in **Semantic** colours a stem, branch or leaf label, in a deadwood colour mode a deadwood id. Every change is an edit you can undo with [[edit.undo]]; save with [[file.save]] (see [History](help:history)). For the ideas behind the labels, see [Labels](help:labels).

## 1 · Mode

- **Camera** / **Edit** decides what a left-drag does: in Camera it turns the view, in Edit it draws a selection. [[mode.toggle]] switches between them. In Edit mode Shift+drag still turns the view, and Shift+click a tree to make its id the active one. The line under the switch says what a drag does now.
- **Measure a distance** ([[mode.measure]]) gives the 3D distance between two points you click. Dragging still turns the view; Esc clears the measurement and leaves the selection alone; [[mode.measure]] again ends it. For lines, areas and heights see [Survey](help:survey) and [Height](help:height).

## 2 · Select

| Control | What it does |
|---|---|
| **Lasso** | Draw freely round the points |
| **Rect** | Drag a rectangle |
| **Poly** | Click the corners; double-click, or click the first corner again, to close |
| **Visible** | Select only the front surface you see |
| **Through** | Select every point under the shape through the whole depth, including points not loaded yet |

Each new shape adds to the selection; hold Alt while you draw to take points away. The line at the foot of the section counts the selected points; **Deselect** (or [[edit.clearSelection]]) clears them without changing any label. Hidden points (see [Filters](help:filters)) are never selected, so isolate a tree first to edit only its points. Selection is off in Camera mode and while measuring, and the panel says so. More in [Selecting points](help:selection).

## 3 · Label

**Tree id**, **Semantic** and — when the dataset has deadwood columns — **Deadwood** switch the colour mode and the controls under them. In any other colour mode (height, intensity, class) the panel only says how to start. Under each, **More options** holds the whole-cloud reset and, for tree ids and deadwood, the **Highlight colour**.

### Tree id

1. Set the active id with − and + or type it beside **Tree**; **+ New** ([[edit.newTree]]) takes the next unused id. Shift+click a tree in the view to make its id active.
2. Select the points.
3. **Assign** ([[edit.assign]]) gives them the active id; **Reset** ([[edit.reset]]) sets them back to 0, no tree.

**Attach to the nearest tree** (closed until you open it; nothing happens until you press its button) gives each selected **unlabelled** point the id of the tree nearest it, if one is within **Reach** (0.5–3 m, default 1.5 m) — the tree the Display panel's [tint](help:display) leans it towards, so the colours show what it will do; the reach is the tint's. Points that already have a tree are not touched; ground points and points farther from every tree are left, and the panel says how many. Selected points not yet drawn at full detail are read from the cloud, so a lasso takes all of its points. It is one edit: [[edit.undo]] undoes it and gives the selection back.

**More options → Highlight colour** sets the colour the active tree is drawn in (pink by default). **Reset every tree_id…** sets every point of the cloud back to 0, after asking: it is saved at once and cannot be undone.

### Semantic

Select points and press **Stem**, **Branch** or **Leaf** ([[edit.semStem]], [[edit.semBranch]], [[edit.semLeaf]]); **Unlabel** ([[edit.semUnlabel]]) removes the label. Each button shows its key. No active tree is needed, and it works on any tree you can see. **More options → Clear every semantic label…** wipes the labels of the whole cloud, after asking; it is saved at once.

### Deadwood

1. Pick **Standing** (dead standing trees) or **Lying** (fallen logs).
2. Set the active id beside **Id**; **+ New** takes the next free one in that channel. Shift+click an existing one to make it active and edit it again.
3. Select the dead tree or log and press **Assign**; **Clear** unlabels the selection.

The labels export as the \`standing_deadwood\` and \`laying_deadwood\` columns. **More options → Reset every standing deadwood id…** (or lying) wipes one channel of the whole cloud, after asking. To find fallen logs automatically, see [Auto-segment](help:segment).

## Delete points

**Delete** ([[edit.delete]]) removes the selected points from the view and from every export, terrain model and analysis. **Restore** brings back deleted points inside the selection. Both are edits like any other: undoable, and never written into your original file.

## Tips and pitfalls

- [[edit.assign]] follows the colour mode: a tree id in Tree id colours, a deadwood id in a deadwood mode, the stem label in Semantic. In Height or Class colours it does nothing.
- **Assign** overwrites earlier labels without asking; look at the colours first.
- The whole-cloud resets cannot be undone; **Assign**, **Reset**, **Attach to the nearest tree** and **Delete** can.
- **Attach to the nearest tree** decides by distance alone: a branch tip of one tree inside another's crown goes to whichever is nearer. Lasso one gap at a time and look at the colours before you press it.
- To fix one tree, start in [Tree review](help:review): it isolates the tree with its surroundings and makes it the active id.`,
  },

  {
    id: 'history',
    panel: 'history',
    group: 'edit',
    title: 'History',
    summary: 'Undo and redo, saving your edits, autosave, baking edits into the dataset, and exporting the cloud with every edit applied.',
    keywords: [
      'undo', 'redo', 'save', 'autosave', 'edits', 'patches', 'patches.bin', 'bake', 'export', 'LAS', 'LAZ', 'E57', 'PLY',
      'kumoa', 'tallenna', 'vienti',
    ],
    related: ['saving', 'tools', 'workflow-export', 'file-formats', 'keys'],
    body: `Edits in the editor — tree ids, stem/branch/leaf labels, deadwood ids, deleted points — are kept as a list of changes on top of the dataset. The **History** panel undoes and redoes them, saves them, and exports the cloud with them applied. Your original file is never changed.

## The panel, top to bottom

| Control | What it does |
|---|---|
| **Undo** / **Redo** | Step back or forward through the edits ([[edit.undo]], [[edit.redo]]) |
| **Save edits** | Writes the edits to the dataset's edit file, \`patches.bin\` ([[file.save]]). It reads *Saving…*, *Saved · 12 s ago* or *Save failed*, and can always be pressed |
| **Autosave edits (2 min)** | When ticked, unsaved edits are saved by themselves once they have waited two minutes. Off by default; the line under it says which way it is set |
| **Export cloud…** | Saves, then exports the cloud as LAS, LAZ, TXT, PLY or E57 with every edit and column |
| **More options → Bake edits to disk…** | Folds the tree-id and stem/branch/leaf corrections into the dataset itself and empties them from the edit file |

## Saving

Saving writes the edit file in the dataset folder, and the dataset opens with your edits the next time. If a save fails, the error is shown under the button; press it again to try again. With **Autosave** off only your own saves write anything, and closing without saving discards the session's edits — see [Saving your work](help:saving).

## Exporting

**Export cloud…** saves first and then asks for a file; every column the dataset carries, and every edit, goes along. Deleted points are left out. See [Exporting results](help:workflow-export) and [File formats](help:file-formats).

## Baking

A long correction session makes the edit file grow. **Bake edits to disk…**, under **More options**, after asking:

1. saves the edits,
2. writes the tree-id and semantic corrections into the dataset,
3. clears them from the edit file.

Deleted points and deadwood labels stay in the edit file as they were. Baking clears the undo history and cannot be undone. The result under the button says how many corrections were baked and how many records are left in the edit file. If it reports edits that matched no point, nothing was dropped: the edit file was kept whole.

## Tips and pitfalls

- The automatic runs — ground classification in [Terrain](help:ground), the methods in [Auto-segment](help:segment) — write straight into the dataset and are not on the undo list. The segmentation runs ask before they start.
- Merges made in [Tree review](help:review) are listed in that panel, and undone there with ✕.
- Save before closing the application or switching datasets, or tick **Autosave**.`,
  },

  {
    id: 'segment',
    panel: 'segment',
    group: 'edit',
    title: 'Auto-segment',
    summary: 'Finding the trees automatically — the forest pass from the stems, CHM watershed, tree isolation, Li 2012 — plus leaf–wood separation and fallen-log detection.',
    keywords: [
      'segmentation', 'segment', 'individual tree', 'tree detection', 'ITD', 'forest pass', 'stems', 'seeds', 'crowns', 'CHM',
      'watershed', 'treeiso', 'cut-pursuit', 'Li 2012', 'leaf wood separation', 'wood', 'leaf', 'deadwood', 'fallen logs', 'CWD',
      're-grow', 'stem review', 'near-tie branches', 'puiden tunnistus', 'yksittäiset puut', 'segmentointi', 'latvus', 'runko',
      'lahopuu', 'maapuu', 'lehti', 'puuaines',
    ],
    related: ['ground', 'review', 'workflow-segment-plot', 'tools', 'caliper', 'crosssensor', 'workflow-qsm-biomass', 'pointqc'],
    body: `**Auto-segment** finds the individual trees and gives every point of each tree its tree id. It also separates wood from leaves and finds fallen logs. Pick the method from the list at the top of the panel — each row says what scans it suits, and the line under the list when to take it. Only the chosen method's settings show: the main ones first, the rest under **More options**, whose line says which of them are not at their defaults. The method you used last is the one the panel opens with.

Every method needs the **ground classified first**: run [Terrain](help:ground) → **Find the ground** before anything here.

Every run replaces a whole column for the whole cloud — the tree ids, the stem/branch/leaf labels, or the laying-deadwood ids — and is saved into the dataset at once. It is not an edit: [[edit.undo]] cannot take it back. The panel says so above the button and asks before it starts, and warns when the cloud already has tree ids. **Cancel** stops a run without changing anything, because the labels are written only at the end.

## Which method?

| Method | Best for | Needs | Writes |
|---|---|---|---|
| **Stems to trees** (recommended) | Terrestrial and mobile scans (TLS, MLS) that see the stems | Ground classified | Tree ids, and stem/branch/leaf |
| **Crowns from canopy** (CHM watershed) | Clouds seen from above (airborne), open stands | Ground classified | Tree ids |
| **Tree isolation** (treeiso) | Dense TLS/MLS where crowns interlock | Ground classified, noise removed | Tree ids |
| **Top-down** (Li 2012) | Point clouds where suppressed trees stand under dominant ones | Ground classified | Tree ids |
| **Leaf and wood** | A wood-only cloud for QSM and biomass | Ground classified | Stem/branch/leaf |
| **Lying deadwood** | Fallen logs | Ground classified, deadwood columns | Laying-deadwood ids |

After a tree segmentation the panel links to [Tree review](help:review): press **Scan trees** there to list and check the trees. The whole route is in [Segmenting a plot](help:workflow-segment-plot).

## The forest pass: stems to trees

**Stems to trees** finds the stems — circles in thin slices above the ground, and the flow of every branch down to them — then grows each tree from its stem over the wood; foliage goes with the branch it hangs from. Because it starts from the stems, interlocking crowns are cut where their wood meets, not where a canopy model happens to dip. Wood and leaf come from the local shape of the points, what each carries down to the ground and, when the cloud has a Reflectance column, the scanner's reflectance.

1. Classify the ground in [Terrain](help:ground).
2. Pick **Stems to trees** and check the settings.
3. Press **Find stems and trees** and confirm.
4. Read the result: trees, stems fitted, stems found from the flow only, the wood share, merged stems, pairs to check, and the time. A second line counts the trees at the edge and in the understory.
5. Correct the stems (below) and press **Re-grow trees**.

| Setting | What it does | Default |
|---|---|---|
| **Voxel** | The working resolution, 0.02–0.2 m. 4 cm keeps thin branches; 5–6 cm is faster on large or sparse clouds | 0.04 m |
| **Ground cut** (More options) | Points lower than this above the ground stay out, so grass and litter do not join stems together; stem feet below it still get their tree | 0.25 m |
| **Edge buffer** (More options) | Trees this close to the edge of the data are flagged *edge* (seen from one side) — flagged, not removed | 2 m |
| **Understory below** (More options) | Trees lower than this are flagged *understory* | 2 m |
| **Use the scanner's reflectance** (More options) | Blends the Reflectance column into the wood call; greyed out when there is none | on |
| **Also label stem, branch and leaf** | Also writes the semantic labels, so a QSM models the wood only | on |
| **Block size** (More options) | Splits a large area into blocks of this side, each run with **Block margin** around it; a tree belongs to the block its stem stands in, so it keeps one id across the borders. 0: one run, or blocks of a size the data allow when one run would not fit | 0 |
| **Block margin** (More options) | The points around a block (or the chosen tiles) the run sees: at least the widest crown | 10 m |

On a dataset imported from tiles, **Only some tiles** lists the tiles: choose some and the button becomes **Find stems and trees in N tiles**, which grows only their trees again with the points around them as margin — a tree found where it was keeps its id, and the rest of the cloud is not touched. See [Tiled data](help:workflow-tiles).

The stems, the trees and the run's report are kept in the dataset's \`forest/\` folder. [Tree review](help:review) shows what the forest pass says about the selected tree: at the edge, understory, no stem circle, may be one tree with another.

### Correcting the stems

After a run, **Correct the stems** counts the stems: green fitted with a circle, amber found from the flow only, blue added by you. While the panel is open, **show** draws each in the view as a short pin from the ground to breast height with the stem's circle there — the ring's size is its diameter; the picked tree's stems run up to the top of what each claims. Closing the panel takes the markers off the view. Choose a click mode and click in the view; click the mode's button again to move the view.

- **Pick** shows a stem and the other stems of its tree. Under it, **Look** frames and isolates the tree, **Own tree** makes the stem a tree of its own, **Delete** removes it.
- **Add** adds a stem where you click — anywhere up a missed stem.
- **Merge**: click the stem to keep, then the stems that belong to the same tree.
- **Delete**: click a false stem — a stump, a shrub.

Under *pairs may be one tree* the run lists trees it suspects are one, each with **Look** and **Merge**. **Save stems** keeps your changes; **Re-grow trees** saves them and grows every tree again in seconds, because the run's graph is kept.

### Review stems one by one

**Review stems one by one** goes through the stems from straight above, in a thin horizontal slab 1.3 m above each stem's own ground, in a parallel view coloured by tree, with the stem's circle drawn at its radius. With **doubtful stems first** ticked, the stems worth a look come first — found from the flow only, added by hand, without a diameter, very thin or very thick, leaning, sharing a tree, or suggested for a merge — and the reason is shown.

- **OK ▶** marks the stem right and goes on; ◀ and ▶ move without marking.
- **Move** puts the centre where you click; **Radius** makes the circle pass through the bark you click; **Add** adds a stem; **Fit** fits the circle with the [virtual caliper](help:caliper); **Delete** removes the stem. Clicks land on the slab's plane, so you can click the middle of a hollow stem.
- **view** sets the width shown (1.5, 3, 6 or 12 m) and **slab ±** its thickness (2.5, 5 or 10 cm). **Re-centre** goes back to the stem.
- A stem measured by hand keeps its circle when the trees are re-grown; **Measure on re-grow** hands it back to the forest pass.
- **End review** puts the view back as it was. Each button's tooltip names its key; they are listed, and can be changed, in [Keyboard shortcuts](help:keys): [[forestReview.ok]] for **OK ▶**, [[forestReview.prev]] and [[forestReview.next]] to move, [[stemReview.move]], [[stemReview.radius]], [[stemReview.add]], [[stemReview.fit]] and [[stemReview.delete]] for the tools, [[forestReview.end]] to end a click mode and then the review. The review's keys come before the editor's: [[stemReview.delete]] deletes the stem, never the selected points.

The marks are kept in \`forest/seed_review.json\`.

### Review near-tie branches

When the run lists them (on mobile scans), **Review near-tie branches** goes through the branches the forest pass nearly gave to another tree, the largest first. **Right ▶** marks a branch right where it is, **Move to tree N** gives its points to the other tree (an ordinary edit: [[edit.undo]] puts them back), **Look** frames it again, **End review** stops. Its keys: [[forestReview.ok]], [[branchReview.move]], [[branchReview.look]], [[forestReview.prev]] / [[forestReview.next]] and [[forestReview.end]].

## Crowns from canopy (CHM watershed)

Finds treetops on a canopy height model and grows a crown from each. It builds its own CHM, so you do not have to compute the rasters first.

| Setting | What it does | Default |
|---|---|---|
| **Lowest tree** | Tops below this are not trees | 2 m |
| **Cell size** | The canopy model's resolution | 0.5 m |
| **Smoothing** (More options) | Blur that suppresses false tops, in cells; 0 = off | 1 |
| **Crown radius** (More options) | Smallest search window for a treetop | 1.5 m |
| **…per metre of height** (More options) | The window grows this much per metre of height | 0.05 m/m |
| **Largest radius** (More options) | Cap on the window | 5 m |

Press **Find crowns**. A suppressed tree under a taller crown is not a top on the CHM and is missed; use the forest pass or Li 2012 there.

## Tree isolation (treeiso)

Bottom-up segmentation for dense terrestrial or mobile scans, better than the CHM crowns where canopies interlock and the understorey hides. Remove the noise first — **Remove outliers** in [Layers](help:layers) or [Point QC](help:pointqc) — as the method cannot recover from it. The main settings: **Voxel** 0.1 m (the authors use 0.05 m: finer keeps interlocking crowns apart but is slower) and **Occlusion gap** 2.0 m (the widest gap still taken to be inside one tree). **More options** holds the rest — **λ1, clusters** 1.0, **λ2, segments** 20, **Fewest points** 20, and the stage parameters — with **Back to the paper's values**. Press **Isolate trees**.

## Top-down (Li 2012)

Walks the points from the highest down and grows each into the nearest tree. There is no canopy raster, so a suppressed stem under a dominant tree can still be found. Settings: **Lowest tree** 2 m, **Spacing below Zu** 1.5 m and **Spacing above Zu** 2 m; under **More options** **Zu** 15 m, **Voxel** 0.5 m, **Treetop window** 2 m, **Fewest points** 30 and **Ground cell** 0.5 m. The voxel must stay well below the spacings; when it does not, the panel says so and the button waits, because almost every point would become a tree of its own. Press **Find trees**. To compare detectors against ground-based trees, use [ALS ↔ TLS join](help:crosssensor).

## Leaf and wood

Labels every point stem, branch or leaf from the shape of its neighbourhood: planar wood is stem, linear wood is branch, scattered points are leaf. It overwrites the stem/branch/leaf labels.

| Setting | What it does | Default |
|---|---|---|
| **Search radius** | Neighbourhood size, at branch scale | 0.06 m |
| **Fewest neighbours** (More options) | With fewer, a point is leaf | 8 |
| **Linearity** (More options) | Branch test; higher is stricter | 0.6 |
| **Planarity** (More options) | Trunk-surface test | 0.55 |
| **Most scatter** (More options) | Foliage veto; lower is stricter wood | 0.35 |
| **Smoothing** (More options) | Majority-vote clean-up passes; 0 = off | 2 |

Press **Separate leaf and wood**. The result gives the wood and leaf points and the wood share; colour by **Semantic** to see it. A clean wood set feeds [QSM and biomass](help:workflow-qsm-biomass).

## Lying deadwood

Finds fallen logs near the ground: points that are locally linear with a near-horizontal axis, clustered into separate trunks. It is a start for the **Deadwood** tool in [Tools](help:tools). Settings: **From** and **to** 0.05–1.5 m above the ground, and **Shortest log** 0.6 m; under **More options** **Ground cell** 0.5 m, **Search radius** 0.4 m (larger than a trunk's diameter), **Linearity** 0.6, **Steepest axis** 0.4 (about 24° from level, shown beside it — steeper counts as standing), **Gap in a log** 0.3 m and **Fewest points** 20. Press **Find logs**. A dataset imported without deadwood columns shows **Add deadwood columns** instead, which adds them in place (8 bytes per point) without a new import.

## Tips and pitfalls

- Without a ground classification every method fails or gives nonsense. Classify first and check it.
- A run replaces the previous result for the whole cloud, hand corrections of that column included. Settle on a method before you start correcting by hand.
- Re-grow after correcting stems instead of running the forest pass again: it keeps the graph and your stems.
- Trying several methods on one plot? Check each result and [export](help:workflow-export) the one worth keeping before running the next.`,
  },

  {
    id: 'ground',
    panel: 'ground',
    group: 'edit',
    title: 'Terrain',
    summary: 'Classifying the ground with PMF or CSF, terrain models — DTM, DSM, CHM and their derivatives — a height-above-ground column, and a normalised export.',
    keywords: [
      'ground', 'ground classification', 'bare earth', 'PMF', 'CSF', 'cloth simulation', 'morphological filter', 'DTM', 'DEM',
      'DSM', 'CHM', 'canopy height model', 'pit-free', 'slope', 'aspect', 'TWI', 'hillshade', 'normalize', 'normalise',
      'height above ground', 'HAG', 'class 2', 'GeoTIFF', 'maanpinta', 'maastomalli', 'pintamalli', 'latvusmalli', 'korkeusmalli',
    ],
    related: ['segment', 'layers', 'display', 'filters', 'workflow-segment-plot', 'density'],
    body: `The **Terrain** panel finds the bare ground and builds terrain models from it. Classifying the ground comes first for almost everything else: tree segmentation, per-tree metrics, heights above the ground and the DTM all need it. The panel is in the **EDIT** group.

## Step by step

The panel has three parts, in the order they are done: **1 · Ground points**, **2 · Terrain models** and **3 · Height above ground**.

1. Under **1 · Ground points**, pick the method: **Morphological** (PMF, the Progressive Morphological Filter) or **Cloth** (CSF, the Cloth Simulation Filter). The line under it says when each is the one to take.
2. Check **Cell size** — 0.5 m suits a plot — and, under **More options**, the method's own settings.
3. Press **Find the ground**. The ground points get class 2 and the view switches to **Class** colours.
4. Look at the result from the side. Not right? Change the settings and run it again: every run starts from scratch.
5. Under **2 · Terrain models**, choose how the **Canopy** surface is made and press **Make terrain models**.
6. If you need it, add the height above ground under **3**, or export a copy with heights above ground.

## Ground settings

| Setting | What it does | Default |
|---|---|---|
| **Cell size** | Raster (PMF) or cloth (CSF) resolution; also the cell of the terrain models | 0.5 m |
| **Tolerance** (More options) | Height above the bare earth still counted as ground | 0.2 m |
| **Slope** (PMF, More options) | The rise over run the terrain may have; 0.2 is about 11°. Raise it on steep ground | 0.2 |
| **First threshold** (PMF, More options) | The smallest object the first window removes | 0.3 m |
| **Threshold cap** (PMF, More options) | Keeps the widest openings from taking canopy back. At the defaults it never binds, so raise **Slope** first | 2.5 m |
| **Widest opening** (PMF, More options) | Width of the largest opening; it must be wider than the widest crown | 20 m |
| **Rigidity** (CSF, More options) | Cloth stiffness 1–4: 1 for steep relief, 4 for flat ground | 2 |

PMF is the standard bare-earth filter. CSF lets a stiff cloth settle onto the terrain from below and bridges canopy and buildings, which helps on complex relief. The classification is written into the dataset at once and is not an undoable edit. **Cancel** stops a run without changing anything.

## Terrain models

**Make terrain models** saves your edits (deleted points are left out), then writes the rasters at the **Cell size** into the dataset's \`terrain/\` folder, each as an ESRI ASCII grid (\`.asc\`) and a GeoTIFF (\`.tif\`) that opens straight in QGIS or ArcGIS.

- **DTM** — the ground surface, from the class-2 points.
- **DSM** — the top surface. **Canopy** → **Highest point** takes the highest point per cell (fast, p2r); **Pit-free** fills small canopy gaps so they do not show as pits in the CHM.
- **CHM** — canopy height: each point's height above the DTM, highest per cell, so it is right on slopes.

The panel reports the grid size, the highest CHM value and the DTM's range. The rasters appear in [Layers](help:layers): the CHM shown, the others hidden, together with slope, aspect, TPI, filled DEM, flow accumulation, wetness index (TWI), streams, plan and profile curvature, ruggedness (TRI), heat load index (HLI) and hillshades, all computed from the DTM. Each is labelled with the classifier and the DSM method, so a PMF and a CSF CHM can sit side by side.

## Height above ground

- **Add height above ground** adds a \`height_above_ground\` column (4 bytes per point) computed from the classified ground. Z stays as it was, so exports keep the real elevations. The view then colours by it, and you can filter on it under **More filters** → **Extra column** in [Filters](help:filters). Points with no ground beneath them get no height, and the panel says how many. If such a column already exists — imported or made before — the panel names it, with **Colour by it**, and **Remove…** to compute it again.
- **Export a copy with heights above ground…** writes a copy (LAS, LAZ, TXT, PLY or E57) whose Z is the height above the ground. Points with no ground beneath them are left out, and the panel says how many.
- For the picture only, [Display](help:display) → **Heights** → **Above ground** draws every point at its height above the ground without changing anything.

## Starting over

Under **More options**, **Start over** has **Clear ground**, which sets every class-2 point back to unclassified, and **Clear all classes**, which does that for every class. Use it when a classification that came with the file is in the way.

## Tips and pitfalls

- Canopy or shrubs left as ground: widen **Widest opening** past the widest crown, or lower **Tolerance**. Hilltops or banks shaved off: raise **Slope**, or try CSF with a lower **Rigidity**.
- The terrain models and the height column read the classification as it is when you press the button: classify again, then compute again.
- Hide the ground afterwards with the **Classes** chips in [Filters](help:filters).`,
  },

  {
    id: 'review',
    panel: 'review',
    group: 'edit',
    title: 'Tree review',
    summary: 'Checking the segmentation tree by tree: the list with filters and a map, each tree isolated with its surroundings, fixing, merging and splitting, review marks and species.',
    keywords: [
      'tree review', 'review', 'check trees', 'QA', 'isolate', 'margin', 'height band', 'neighbours', 'strays', 'pull apart',
      'merge', 'split', 'over-segmentation', 'under-segmentation', 'species', 'flag', 'reviewed', 'scan trees', 're-scan',
      'plot map', 'metrics', 'tarkastus', 'puulaji', 'puiden tarkastus', 'yhdistä', 'jaa',
    ],
    related: ['segment', 'tools', 'filters', 'qc', 'branches', 'stems', 'workflow-segment-plot', 'labels'],
    body: `**Tree review** walks through the segmented trees one at a time. It lists every tree id in the cloud; picking one isolates it, loads every one of its points in full detail and flies the camera to it, so you can fix it with the [Tools](help:tools) panel — lasso stray points into it or out of it, split it, merge it with another — then mark it reviewed and go on. It needs tree ids: from [Auto-segment](help:segment), a tree_id column the file brought, or ids you assigned.

The panel reads in the order of the work: **1 · Scan the trees**, **2 · Go through the trees**, **3 · Tree N** (what is known of the selected tree), **4 · Around tree N** (what is shown round it) and **5 · Fix tree N**.

## Step by step

1. Press **Scan trees**. It saves your edits, then counts every tree in the whole cloud — point counts and footprints, not only what is loaded. Afterwards the button reads **Re-scan trees**.
2. Click a tree in the list, type an id under *go to tree id…* and press **Go**, or step with ‹ and › ([[review.prev]] and [[review.next]] do the same). The tree becomes the active id, is isolated and framed.
3. Under **4 · Around tree N**, switch on **Show unassigned (id 0) nearby** and **Show other trees nearby** to see what lies round it.
4. Fix it, in **Tree id** colours: lasso points and press [[edit.assign]] to give them this tree's id, or **Reset** in [Tools](help:tools) to unassign them; split or merge (below).
5. Press **✓ Reviewed** ([[review.ok]]), or **⚑ Flag** ([[review.flag]]) to come back to it later. The next tree opens by itself.

> While a tree is selected here, the panel's keys come first and do only their own thing: [[review.ok]] marks the tree and leaves the selected points alone, even though R is also the editor's *Reset selection to 0* ([[edit.reset]]) by default. Unassign with the Tools panel's **Reset**, or give one of the two another key in [Keyboard shortcuts](help:keys). With no tree selected, the keys are the editor's again.
6. Save with [[file.save]] as you go.

## Going through the trees

The line above the list counts the trees (*38 / 257 trees* while filters narrow it). The chips:

| Chip | What it does |
|---|---|
| **id**, **count** | Sort by id, or by point count, largest first |
| **filter** | Opens the search filters; shows how many are on |
| **map** | A plan of every tree, north up; click a dot to go to that tree. Two dots almost touching usually mean one tree split in two |
| **merge** | Merge mode (below) |
| **all**, **todo**, **⚑**, **✓** | Every tree, the ones not reviewed yet, the flagged ones, the reviewed ones |

Under the chips come *go to tree id…*, the ‹ › stepper with the selected tree, and **✓ Reviewed** and **⚑ Flag**, each showing its key. Each row of the list shows the tree's colour, its mark, its species, a QC dot when the checks flag it, and its points with height and footprint — or height and DBH once metrics are computed. The *unassigned* row holds every point no tree owns.

### Search filters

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
| **QC-flagged only** | Trees the [QC](help:qc) checks flag |

**clear** switches every filter off. **Strays suspected** and **Neighbour m** need a recent **Re-scan trees**.

## The selected tree

**3 · Tree N** sets the tree's **Species**, which the biomass and carbon estimates use. **Compute metrics** measures every tree (it needs the ground classified) and then shows a card for the selected tree: **Height**, **DBH**, **Basal area**, **Crown area**, **Crown ⌀**, **Points**, **Stem X**, **Stem Y** and **Base Z**. Under it come the distance to the nearest tree (*suspiciously close* under 1 m), the [QC](help:qc) findings with what to do about each, and the forest pass's notes. Press **↻ recompute** after merges and splits.

## A tree and its surroundings

While a tree is isolated, **4 · Around tree N** sets what is shown round it. **Show all** ends the isolation.

- **Show unassigned (id 0) nearby** — the grey points no tree owns, round this tree. Pull the ones that belong into it.
- **Show other trees nearby** — the neighbours' points in their own colours, to see where one crown ends and the next begins. A list of the neighbours appears, nearest first: click one to show or hide it, **all** or **none**, or → to go to that tree instead.
- **Highlight points apart from the tree** (on) — this tree's points outside the margin ring that are apart from it, with a gap of about a metre or more between them and the rest of the tree, are drawn large and yellow, so a stray cluster ten metres off cannot hide. A crown that runs on past the ring, joined to the tree by its own points, keeps the tree's colour. When points lie far outside the framed box, a note says so and **Frame all** frames every point of the tree.
- **Margin** — how far the surroundings reach beyond the tree's box, in metres; 2 m by default, with no upper limit. Untick **same** to give each direction its own reach: W, E, S, N, ↓ (down) and ↑ (up).
- **Height band (above base)** — shows the nearby points only between two heights above the tree's base. Presets **stump** (0–0.5 m), **dbh** (1.0–1.6 m), **stem** (0–4 m), **crown** (5 m up) and **full**; drag either end of the slider. **…cut the isolated tree too** applies the band to the tree itself, making a true horizontal slice.
- **More options → Depth-cue the grey background** (on, **strength** 70 %) — nearer grey points lighter, farther ones darker. It works in Tree id colours with the unassigned points shown.

Under **More options** too, the line *streamer · records … loaded … points … drawn* tells how much of the tree is loaded and drawn; it helps when part of a tree seems missing.

### Pull apart

With other trees shown, **Pull apart · view only** draws chosen neighbours aside, so interleaved branches come apart. Click a neighbour's chip to move it aside or back, or **all**; give the distance (2 m) and the direction — **away** from the isolated tree, or **N**, **E**, **S**, **W**. **✥ drag** moves the pulled trees with a left-drag in the view; **reset** puts them back, as does going to another tree or closing the panel. Only the picture moves: lasso, assign and split act on the real points, and a point whose id you change is drawn at once where its new tree is. Filters, measurements and exports use the real coordinates.

## Fixing: splitting, taking in, merging

**5 · Fix tree N** holds what the panel does for you; lassoing points into the tree or out of it is the [Tools](help:tools) panel's **Assign** and **Reset**.

- **Split**: lasso the part that is another tree and press **Split off lassoed points → new tree**. The part gets the next free id, is saved and is isolated so you can check it; the original keeps its id.
- **Take in the grey points** (with **Show unassigned (id 0) nearby** on): **Select visible grey** selects every grey point now on screen — narrow the margin and the height band first — and **Assign N →** gives them to the isolated tree. Save to keep it.
- **Merge**: press the **merge** chip, click the rows of the trees to merge, type the target id (the active tree by default) and press **Merge into tree N**. The merges are listed under the list (*tree 12 → 8*); ✕ undoes one, **clear all** undoes every one. Merges are kept with the dataset, and the list is scanned again after each.

## Review marks and species

**✓ Reviewed** and **⚑ Flag** set a mark (press again to take it off) and jump to the next tree; *reviewed 38 / 257 · 8 flagged* shows the progress. Each button's tooltip names its key; the keys can be changed in [Keyboard shortcuts](help:keys). To give a whole stand one species, narrow the list with the filters, open **Species for the listed trees** under the list, pick the species, press **Assign → N trees** and confirm. The marks are kept in \`review.json\` and the species in \`species.json\`, beside the dataset.

## Tips and pitfalls

- The [Filters](help:filters) panel still applies while you review; if a tree looks empty, check it.
- Re-scan after editing many trees: the counts, footprints and the **Strays** and **Neighbour** filters come from the scan.
- Edit in **Tree id** colours, or [[edit.assign]] writes something else (see [Tools](help:tools)).
- The forest pass's stem-by-stem and branch reviews are in [Auto-segment](help:segment); to measure branches of the isolated tree, open [Branches](help:branches) or [Stems](help:stems).`,
  },

  {
    id: 'branches',
    panel: 'branches',
    group: 'edit',
    title: 'Branches',
    summary: 'Cutting branches out of a tree by hand and measuring them as in the field — base diameter with calipers, and length — kept in branches.json and exported as CSV.',
    keywords: [
      'branch', 'branches', 'branch diameter', 'base diameter', 'caliper', 'cross caliper', 'branch length', 'polyline',
      'branches.json', 'CSV', 'oksa', 'oksan läpimitta', 'oksan pituus', 'oksaisuus', 'mittasakset',
    ],
    related: ['review', 'stems', 'caliper', 'workflow-measure-trees', 'tools'],
    body: `The **Branches** panel measures branches by hand. You cut a branch's points out of an isolated tree, read its base diameter with virtual calipers — one reading, or two at right angles — and measure its length along the branch. Every branch and reading is kept in \`branches.json\` in the dataset folder and exports as CSV.

Start in [Tree review](help:review) and isolate the tree: all of its points are then loaded, so a branch is cut and measured on every point it has. Until a tree is isolated the panel says so, with a link to Tree review.

The panel reads in the order of the work: **1 · Cut out**, **2 · Branches**, **3 · Base diameter**, **4 · Length** and **5 · Export**. Each step's result, or what went wrong, is shown under it.

## Step by step

1. **Cut out.** Press **Lasso** (it switches to Edit mode with the lasso), draw round one branch's points, and press **New branch from selection**. The branch gets a colour of its own and keeps it in every colour mode and after a restart. **Add to active** and **Remove from active** correct it later.
2. **Pick it.** Click the branch in the list under **2 · Branches** to make it the active one; its name and a note can be edited under the list.
3. **Base diameter.** Press **Section at base**: a thin section is cut across the branch, the base offset in from the end nearer the stem. Or press **Pick section** and click where to read it.
4. The panel draws the section, looking along the branch, with the caliper jaws closed on it. **Cross** takes two readings at right angles (the first turned to the narrowest direction) and their mean; **Single** takes one. Turn the jaws with **Direction** (**narrowest** turns them back), move the section along the branch with −10, −2, +2 and +10 mm, or drag a jaw onto the bark by hand when the outermost points are stray returns (**snap jaws** closes them on the points again).
5. Press **Save as base diameter**, or **Save as other** for a reading elsewhere on the branch.
6. **Length.** **Click along the branch** from base to tip; press **Pause (to turn the view)** to move the view, then **Go on clicking**. **From base end** puts the base in as the first point; **Undo point** and **Clear** fix mistakes. Or press **Follow the branch** to follow its points from the base to the farthest point, or **Straight** for the straight line from end to end. Press **Save as branch length**.
7. Mark the branch done with ✓ in the list and go on to the next.

## Settings

The section settings are under **More options** in **3 · Base diameter**, whose line names the ones not at their defaults; **Path cell** is under **More options** in **4 · Length**.

| Setting | What it does | Default |
|---|---|---|
| **Cross** / **Single** | Two readings at right angles and their mean, or one reading | Cross |
| **Section thickness** | Thickness of the slice the diameter is read on, 2–50 mm | 10 mm |
| **Search radius** | How far from the section's centre its points are taken, 10–300 mm | 60 mm |
| **Axis from ±** | How much of the branch on either side is used to find its direction, 10–300 mm | 60 mm |
| **Base offset** | How far in from the base end **Section at base** cuts, 0–200 mm | 20 mm |
| **Ignore outermost** | Leaves this share of the outermost points out of the reading, 0–10 % | 0 % |
| **Path cell** | The step **Follow the branch** uses, 5–100 mm | 20 mm |

Under the section the panel shows the *circle fit* (the diameter of a circle fitted to the section), the *coverage* (how much of the round was seen) and the number of section points. Below 50 % coverage the branch was seen from one side: a reading across the seen side is sound, the one along it is not.

## Keeping track

- **Paint branches** draws every cut branch in its own colour; **All**, **Hide cut** (hides the branches already cut, so what is left shows) and **Only active** choose what is shown.
- **Grey the tree under them** (on at first) draws the rest of a tree that has cut branches grey, so a branch's colour never sinks into its tree's. **Colours** chooses the branches' palette: **Bright** (twelve light colours clear of the selection red and the active pink), **Distinct** or **Colour-blind safe**. Both are kept for the next time.
- **This tree only** limits the list to the isolated tree's branches.
- Each row shows the branch's points, base diameter (Ø) and length; ✓ marks it done, ⌖ frames it, ✕ deletes the branch and its readings (its points stay in the cloud).
- The active branch has a name and a note you can edit, and ↻ reads its points again after more of the cloud has loaded.
- **Also label the points branch (semantic 2)** gives the cut points the branch label too — an edit to the cloud, saved with it.

## What you get

| Export | Contents |
|---|---|
| **Branches CSV** (\`branches.csv\`) | One row per branch: id, tree id, points, done, base diameter and its two readings in mm, length in m and how it was measured, the counts of readings, note |
| **Measurements CSV** (\`branch-measurements.csv\`) | One row per reading: kind, role, method, value and unit, height above ground, the two caliper readings, jaw angle, section settings, coverage, position and axis, time |
| **Active branch points**, **Listed branches' points** | x, y, z of the points, with the branch id and tree id |

\`branches.json\` is shared with the [Stems](help:stems) panel, so the stem readings are in the same file and in the Branches CSV too.

## Tips and pitfalls

- *The active branch has no loaded points*: isolate its tree in Tree review, or press ↻. The line beside the branch's name says how many of its points are loaded.
- Points that are not loaded are left out of the point exports, and the panel says how many.
- In Edit mode each lasso adds to the selection; hold Alt while drawing to take points away. Shift+drag rotates the view.`,
  },

  {
    id: 'subset',
    panel: 'subset',
    group: 'edit',
    title: 'Subset / extract',
    summary: 'Making a new dataset from the points inside X/Y/Z, intensity, tree id, class and extra-column ranges, with every edit applied first.',
    keywords: [
      'subset', 'extract', 'clip', 'crop', 'cut out', 'new dataset', 'bounding box', 'one tree', 'tree id range', 'ground points',
      'class', 'intensity', 'extra column', 'rajaus', 'leikkaa', 'irrota',
    ],
    related: ['filters', 'layers', 'workflow-export', 'ground'],
    body: `**Subset / extract** builds a new dataset from part of the active cloud: the points inside the ranges you give. Edits, deleted points and merges are applied first, as in an export. The new dataset is a full dataset of the project — it appears in [Layers](help:layers) → **Datasets** — and the original is untouched.

## When to use it

- Cut a plot or a strip out of a large survey.
- Keep one tree, or a range of tree ids, as a dataset of its own.
- Extract only the ground points.
- Keep the points with a given intensity, or a given value in an extra column.

## Step by step

The panel reads in three steps: **1 · Area**, **2 · Which points** and **3 · New dataset**.

1. Under **1 · Area**, set the **X**, **Y** and **Z** ranges, in the dataset's coordinates. An empty field is open on that side; with both empty the range is not used. Each has a slider over its full range, and the view previews the box while you set it.
2. Under **2 · Which points**, click the **Classes** you do not want. Exactly those are left out; every other class, with or without a chip, is kept. **More ranges** holds **Intensity**, **Tree id** and a range for each numeric extra column; its line names the ones set.
3. Under **3 · New dataset**, type a **Name**; the default is the cloud's name with \`_subset\`. A name a dataset in the project already has is refused rather than written over.
4. Press **Make the new dataset**. **Cancel** stops and removes the partial dataset.
5. When it reports the points in the new dataset, open it from [Layers](help:layers) — the link under the result opens that panel.

## Settings

| Where | Ranges |
|---|---|
| **1 · Area** | **X**, **Y**, **Z**, in the dataset's coordinates |
| **2 · Which points → Classes** | A chip per class: Ground, Low veg, Med veg, High veg, Building, Noise, Water, Unassigned, Unclassified (class 1) and any class the file names. Click one to leave that class out; with every class kept no constraint is sent |
| **2 · Which points → More ranges** | **Intensity** (raw value), **Tree id**, and one range per numeric extra column, such as reflectance or height above ground |

## What you get

A new dataset, written beside the source in the project. Your edits and merges are already in it, and deleted points are left out.

## Tips and pitfalls

- Leaving a class out drops only that class: a class with no chip of its own is always kept. The line under the chips says which classes are dropped.
- **Z** is elevation. On a slope, add a height-above-ground column in [Terrain](help:ground) and limit it under **More ranges** instead.
- To hide points without making a new dataset, use [Filters](help:filters). Closing this panel removes the preview box.`,
  },
];
