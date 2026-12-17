// The Measuring chapter: one page per panel of the activity bar's
// MEASURE group. Each page is written from the panel's own source —
// its labels, defaults, units and the files it writes.

import type { HelpTopic } from '../types';

export const TOPICS: HelpTopic[] = [
  // -------------------------------------------------------------------
  {
    id: 'survey',
    panel: 'survey',
    group: 'measure',
    title: 'Survey',
    summary: 'Measure lines and areas, draw contour lines, compute cut-and-fill volumes and voxel change, and make ortho images, section profiles, meshes and DXF files.',
    keywords: [
      'measure', 'distance', 'length', 'area', 'perimeter', 'slope', 'contour', 'contour lines', 'korkeuskäyrät', 'isoline',
      'volume', 'cut and fill', 'stockpile', 'pile', 'kasa', 'tilavuus', 'change detection', 'voxel', 'ortho', 'orthophoto',
      'ortokuva', 'GeoTIFF', 'world file', 'profile', 'section', 'cross section', 'poikkileikkaus', 'transect', 'mesh',
      'triangulate', 'PLY', 'OBJ', 'STL', 'DXF', 'CAD', 'GeoJSON', 'trajectory', 'mittaus',
    ],
    related: ['height', 'ground', 'display', 'layers', 'register', 'workflow-export', 'file-formats'],
    body: `The **Survey** panel measures and maps the open dataset: lengths and areas you click in the view, contour lines of the ground, cut-and-fill volumes, voxel change against another scan, ortho images, section profiles, triangle meshes and DXF files. Open it from the **MEASURE** group of the activity bar or **Tools ▶ Survey & Measure…**. The command palette ([[view.palette]]) has a "Survey: …" command for each tool that opens it directly.

Pick the tool from the eight buttons at the top: **Measure**, **Contours**, **Volume**, **Change**, **Ortho**, **Profile**, **Mesh** and **DXF**. Under them, **1 · Line** (or **1 · Area**) is the line you click in the view, which every tool but Change uses, and **2 · …** the tool itself: its main settings, the rest under **More options** (the line beside it says what is changed there), where its files go, the button that runs it and, under the button, what came of it. The tools run over the whole dataset on disk, not only what is drawn on screen, and write their files into the dataset's folder.

## When to use it
- Distances, perimeters, plan areas and slopes on the plot.
- Contour lines of the ground for a map (needs the ground classified).
- The volume of a pile, a pit, a stump or a layer inside an area.
- What changed between two scans of the same place, voxel by voxel.
- Ortho images, section profiles, meshes and DXF for GIS and CAD.

## 1 · The line
1. Press **Pick points**. Each click in the view now adds a point on the cloud. The view cannot be turned while picking: press **Pause picking** to move around, then **Add points** to go on.
2. **Undo** removes the last point, **Clear** removes all of them.
3. Tick **Area (closed)** to join the last point to the first. Volume needs an area (or **Whole dataset**); Contours, Ortho, Mesh and DXF can limit themselves to it with **Only inside the area**; Profile cuts its section along the line.

The section's line says what the tool does with it: needed, or optional.

> Draw an area in the top view ([[view.top]]) with parallel projection ([[view.ortho]]): the corners land where you see them.

## Where the files go
Every tool but Contours and Change has a **File name** above its button, and says under it which files it writes: the name with the tool's own ending, \`_line\` or \`_area\` (Measure), \`_volume\`, \`_ortho_top\` or \`_ortho_side\`, \`_profile\`, \`_mesh\` and \`_points\` (DXF). The default is \`survey\`, so Volume writes \`survey_volume.tif\`. Mesh writes into \`mesh/\`, the others into \`survey/\` in the dataset's folder. One **File name** serves every tool.

| Tool | What it does | Files written |
|---|---|---|
| **Measure** | 3D and plan length or perimeter, plan area, height range, rise | \`survey/<name>_line\` (or \`_area\`) \`.geojson\`, \`.dxf\`, \`.csv\` |
| **Contours** | Contour lines of the ground model, also drawn in the view | \`terrain/contours_<interval>m.geojson\`, \`.dxf\` (named by the interval) |
| **Volume** | Cut and fill between a surface and a reference inside the area | \`survey/<name>_volume.tif\`, \`.json\` |
| **Change** | Voxels new and gone against another dataset | \`survey/voxel_change_gone.csv\`, \`voxel_change.json\` |
| **Ortho** | A top or side ortho image | \`survey/<name>_ortho_top.png\` with \`.pgw\` and \`.tif\`, or \`survey/<name>_ortho_side.png\` with \`.json\` |
| **Profile** | A section along the line | \`survey/<name>_profile.csv\`, \`.svg\`, \`.dxf\` |
| **Mesh** | A 2.5D or closed 3D triangle mesh; meshes and trajectories shown in the view | \`mesh/<name>_mesh.ply\`, optionally \`.obj\`, \`.stl\`, \`.dxf\` |
| **DXF** | The points as DXF, one layer per class | \`survey/<name>_points.dxf\` |

No file is ever replaced: when one of a run's files is already there, the run takes the next free name (\`survey_volume_2.tif\`), and the panel lists the files it wrote under the button.

## The tools

### Measure
Two points make a distance; three or more with **Area (closed)** make an area. **2 · Measures** shows **Length (3D)** and **Length (plan)** (for an area, **Perimeter**), **Area (plan)**, **Height range** and, for an open line, **Rise, first → last** in metres and degrees, updated as you click. **The points** opens the x, y, z of every vertex. **Save the line (GeoJSON, DXF, CSV)** (**Save the area …** for an area) writes the line with its measures. The GeoJSON carries the dataset's coordinate system when it is known, or the project's when the dataset records none; the CSV has one row per vertex.

### Contours
Contour lines of a ground model built from the ground points (class 2), so classify the ground in [Terrain](help:ground) first. **Interval** 0.5 m; **Only inside the area** (on when an area is drawn; the ground model outside the plot is extrapolated). Under **More options**: **Index line every** 5 (every fifth line is a bold index line); **Ground model cell** 0.5 m; **Smoothing** 2 passes of a 3 × 3 mean over the ground model; **Shortest line** 2 m (shorter lines, small bumps and pits, are left out). **Draw contour lines** reports the number of lines and levels, the ground height range and the total length, and draws them in the view (**Show in the view**). The GeoJSON gives each line its \`elevation\` and whether it is an \`index\` line; the DXF has layers CONTOUR and CONTOUR_INDEX.

### Volume
For each cell inside the area, the height of a **Surface** above or below a **Reference**. **Surface**: **Highest** (default; the highest point of a cell: a pile, a canopy), **Lowest**, **Ground** (the lowest ground point, class 2) or **Mean**. **Reference**: **Plane along the edge** (default; a plane fitted to the surface along the area's edge, for a pile on uneven ground), **Level plane at a height** you type in **Plane height (z)**, **Level at the lowest cell**, or **Ground model (DTM)**. **Whole dataset (no area)** works without an area. Under **More options**: **Cell** 0.1 m; **Classes**: only these classes make the surface, for example \`1, 2\`; empty means all; **Fill gaps** (on) gives an empty cell inside the area the mean of its neighbours, such as the shadowed side of a pile. Without an area the panel says so above the button, and the button waits. **Compute the volume** reports the **Net** volume, **Above the reference (fill)** and **Below the reference (cut)** in m³, the **Area** and the share of it that had points, and the **Highest / deepest** cell. The \`.tif\` is a GeoTIFF of the height difference per cell; the \`.json\` holds the figures and the area.

### Change
Compares this dataset with another scan of the same place in the project, voxel by voxel. The two must be in the same coordinates: register them first with [Cloud registration](help:register) or [Fine registration](help:finereg). **Compare with** picks the other dataset; **Voxel** 0.1 m; **Write a voxel_change column on the points** (on). Under **More options**: **Points per voxel** 1 (a voxel with fewer points counts as empty); **Tolerate a voxel of offset (registration noise)** (on: a voxel is unchanged when the other scan has a point in it or in any of its 26 neighbours). **Compare** reports **New (only here)**, **Gone (only there)** and **Unchanged** voxels with their volumes, and how many points are in new voxels. **Show the gone voxels (red)** draws the gone ones as red dots. With the column on, every point of this dataset gets \`voxel_change\` (1 = in a new voxel, 0 = unchanged) and the dataset reopens; colour by it in [Display](help:display). The CSV lists the x, y, z of every gone voxel.

### Ortho
**View**: **Top (plan)** or **Side (elevation)**. For a side view, **Looking toward** is the direction of view in degrees clockwise from grid north (0 = looking north). **Pixel** 0.02 m. **Colour**: RGB colour (when the cloud has red, green and blue), **height** (default), **intensity**, **class** or any other column. **Only inside the area** (on). Under **More options**: **Relief shading** (on) lights the nearest surface from the upper left; for a side view, **Depth** from / to keeps only the points that far in front of (negative) or behind the plane through the area's centre. **Make the image** reports the image size and the share of pixels with a point. A top view is written as a PNG with a world file and an RGBA GeoTIFF; a side view as a PNG and a JSON describing its plane.

### Profile
Cuts a section along the line (two points or more; bends are allowed). **Corridor width** 0.5 m: points this close to the line, half to each side, are in the section; the corridor is drawn in the view. **Vertical**: the vertical scale of the drawing, 1 : 1, 2 ×, 5 × or 10 ×. **Cut the section** draws the points coloured by class with the ground line in brown, and gives the length, point count and height range. The CSV has one row per point: \`station\`, \`offset\`, \`z\`, \`x\`, \`y\`, \`class\`, \`intensity\`. The SVG is the drawing; the DXF has the line in plan (layer SECTION_LINE) and the ground in 3D (SECTION_GROUND).

### Mesh
**Method**: **2.5D height field** (default; terrain, a pile, a roof: one height per cell) or **3D closed surface** (any shape: a stump, a rock, a stem section). **Cell** or **Voxel** 0.1 m. For 2.5D, **Height** of a cell: **Highest** (default), **Lowest**, **Ground** or **Mean**; for 3D, **Points per voxel** 1. **Only inside the area** (on). Under **More options**: **Classes** (empty = all), **Heights (z)** from / to for a height window, **Smoothing** 0 passes (they do not shrink the mesh), **Decimate** 0 m (vertices closer than this merge), **Fill gaps** (2.5D, on), and the files: PLY always, **OBJ** (on), **STL** and **DXF** (3D faces; large). **Make the mesh** reports triangles and vertices, surface area, the enclosed volume of a closed 3D mesh, and the height range, and shows the mesh in the view.

**Meshes in the view** lists every mesh with visibility, colour, opacity and ✕. **Show a mesh file (OBJ, STL, PLY)…** shows a mesh from another program; it must be in this dataset's coordinate system. **Trajectories in the view**: **Show a trajectory (.txt)…** draws the path a mobile scanner walked, from a text file of \`time x y z\` lines, with the start and end marked.

### DXF
Writes the points as DXF point entities with one layer per class (\`CLASS_2\` and so on). **Classes** (empty = all) and **Only inside the area** (on). Under **More options**: **Heights (z)** from / to, **Every n-th point** 1 and **At most** 5000000 points. **Write DXF** reports the points per layer. A selection over the limit stops with a message: keep every n-th point or draw a smaller area, since CAD programs slow down past a few million points. LAS, LAZ, text, PLY and E57 are in **File ▶ Export…**.

## Tips and pitfalls
- One **File name** serves every tool, and each tool adds its own ending, so two tools never write the same file; running a tool again keeps the earlier files and numbers the new ones (\`_2\`, \`_3\`…). Delete files you no longer need from the dataset's folder.
- Contours, the **Ground** surface and the **Ground model (DTM)** reference need ground points (class 2): run [Terrain](help:ground) first.
- A running tool fills its button with the progress; **Cancel** beside it stops the run. Another tool's button waits meanwhile, and a line under the panel says which tool is running, with **Stop it**. An error shows in red under the button; ✕ dismisses it.
- Opening another dataset clears the line and the results; the settings stay.
- Save your edits ([[file.save]]) before **Change** with the column on: it rewrites the dataset's points and reopens it. The panel says so above the button.
- For a quick straight distance without the panel, [[mode.measure]] toggles the distance measure in the view.`,
  },

  // -------------------------------------------------------------------
  {
    id: 'height',
    panel: 'height',
    group: 'measure',
    title: 'Height between two points',
    summary: 'Click two points, such as a tree\'s root and its top, and read the height and the straight and horizontal distance between them on a scale drawn in the view.',
    keywords: ['height', 'tree height', 'puun pituus', 'pituus', 'korkeus', 'hypsometer', 'clinometer', 'scale', 'ruler', 'crown base', 'distance', 'slope'],
    related: ['caliper', 'treehandle', 'stems', 'survey'],
    body: `The **Height** panel works like a hypsometer on the cloud: click two points and it gives the height between them, with a measuring scale standing in the view. It needs only an open dataset: no ground classification and no segmentation. Open it from the **MEASURE** group of the activity bar or **Tools ▶ Height Between Two Points…**.

## When to use it
- Check a tree's height by eye: click its root and its top.
- The height of a crown base, a branch above the ground, a stump or a ditch.
- A quick check of a height another panel reports.

## Step by step
1. Under **1 · Two points**, press **Pick two points**. The button now says which point to click; the view cannot be turned while picking, and **Cancel** or Esc stops.
2. Click the first point (the root), then the second (the top). The order does not matter: the scale always stands on the lower point.
3. Read the height. The scale reaches the next full step above the higher point, so a 27.4 m tree reads on 0–30 m with lines every 5 m. Rings at each line are helper lines readable from any side, and the higher point is carried across onto the scale.
4. Not quite on the root? **Click again: First point** or **Second point** picks one end again and keeps the other. **Clear** removes both. **Pick two new points** starts over.
5. Under **2 · Keep the reading**, type a note (for example "tree 12, crown base") and press **Keep**, or Enter. Repeat for other trees.
6. Press **Save as CSV** to save the kept readings as \`heights.csv\`.

## Settings
Under **The scale in the view**, whose line says how the scale is set:

| Setting | What it does | Default |
|---|---|---|
| **Step** | Distance between the scale's lines: **Auto**, or 0.5 to 20 m | Auto: the finest step giving at most eight intervals |
| **Ring radius** | Radius of the helper rings, 0–5 m; 0 is auto | Auto: a twentieth of the scale, between 0.3 and 3 m |
| **Helper rings at every line** | Rings around the scale at each line | On |
| **Labels on the lines** | Numbers on the lines | On |

## What you get
- The **height between the points** in large type, then **Straight line** (the 3D distance), **Horizontal**, **Angle from level** (90° is straight up), **Lower z** and **Higher z**.
- A small copy of the scale beside the numbers.
- The kept readings, newest first, each with height, distance and note, and ✕ to remove one.
- The CSV has one row per kept reading, oldest first: \`height_m\`, \`distance_3d_m\`, \`horizontal_m\`, \`slope_deg\`, the base and top x, y, z, and the note.

## Tips and pitfalls
- The height is between the two clicked points, not above a ground model. Click the ground at the stem's foot, not a root flare or a stone.
- A click lands on the visible point under the cursor. Turn the view so the top is seen against the sky; isolating the tree ([[filter.isolate]]) hides its neighbours.
- Kept readings are cleared when another dataset opens and are not saved with the dataset: press **Save as CSV** first.
- For heights above the ground model of many trees, use [Click-to-measure-tree](help:treehandle), [Stems](help:stems) or the [Metrics module](help:metrics-module).`,
  },

  // -------------------------------------------------------------------
  {
    id: 'caliper',
    panel: 'caliper',
    group: 'measure',
    title: 'Virtual caliper',
    summary: 'Click a stem at any height and read its diameter from a circle fitted to a thin slice of points, with a coverage figure that says how much of the stem was seen.',
    keywords: ['caliper', 'calliper', 'klupi', 'mittasakset', 'diameter', 'läpimitta', 'DBH', 'rinnankorkeusläpimitta', 'stem diameter', 'circle fit'],
    related: ['stems', 'treehandle', 'taper', 'validation'],
    body: `The **Virtual caliper** reads a stem's diameter where you click it, as a caliper would at that height. It needs no tree segmentation and no ground classification, only an open dataset. Each reading comes with its fit error and a coverage figure, so a diameter from a stem seen from one side only shows as such. Open it from the **MEASURE** group of the activity bar.

## When to use it
- A diameter on a stem that is not segmented yet.
- Spot checks against field calipers.
- Diameters at any height: a stump, below a fork, a top diameter.

## Step by step
1. Set **Search radius** if the default does not suit the stems: the line under it says how large a stem it covers.
2. Press **Pick a point on a stem**. The button now asks you to click the stem; **Cancel** (or the button again) stops waiting.
3. Click the stem at the height you want. The panel collects the points in a horizontal slice at that height within the search radius of the click, drops strays (a twig, a leaf, a neighbouring stem) and fits a circle.
4. The reading appears at the top of **Readings**, under the button. Press **Pick a point on a stem** again for the next one: each pick takes one click.
5. ↻ on a row fits that reading again with the current settings, without clicking again. ✕ removes it.
6. **Save as CSV** saves all readings as \`caliper-measurements.csv\`.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius** | How far from the click points are taken, 5–250 cm. The line under it gives the largest stem diameter it covers. | 50 cm |
| **Slice thickness** (More options) | The thickness of the slice the circle is fitted to, 2–100 cm: half of it above the click, half below | 10 cm |

## What you get
- Each row: **Ø** the diameter in cm, **at z** (the slice's height in the dataset's coordinates, not above the ground), the **fit error** of the circle (RMSE) in mm, **coverage**, the **points** used, and **rejected**, the points dropped as strays before the fit (yellow when they are half as many as the points used or more).
- Coverage is the share of 12 directions around the stem that have points. The row's edge is green at 83 % or more (ten directions), yellow from 50 %, red below.
- The CSV columns: \`idx\` (the row's place in the list, newest first), \`z_m\`, \`diameter_cm\`, \`radius_m\`, \`rmse_mm\`, \`coverage\`, \`n_points\`, \`n_rejected\` (the row's **rejected**), \`center_x\`, \`center_y\`.

## Tips and pitfalls
- Coverage of 50 % means one side only, typical of a single scan position or a mobile pass along one side. Treat such a diameter with care.
- A high **rejected** count (\`n_rejected\` in the CSV) next to a plausible diameter means the click caught more than the stem: narrow the **Search radius** and press ↻.
- "Only N points landed in the slab": make the slice thicker or the radius wider, or click closer to the stem.
- z is not a height above the ground. For a diameter at a set height above the ground (DBH at 1.3 m, d6 at 6 m), use [Stems](help:stems) or [Click-to-measure-tree](help:treehandle).
- The readings stay in the panel for the session: close it and open it again on the same dataset and they are there; another dataset has a list of its own. They are not saved with the dataset and are gone when the application closes: save the CSV.`,
  },

  // -------------------------------------------------------------------
  {
    id: 'treehandle',
    panel: 'treehandle',
    group: 'measure',
    title: 'Click-to-measure-tree',
    summary: 'One click on a stem gives the tree\'s DBH, height, ground elevation, crown radius and crown base, lean and its direction, and a fitted stem centreline.',
    keywords: ['DBH', 'rinnankorkeusläpimitta', 'tree height', 'pituus', 'crown base', 'latvusraja', 'crown radius', 'lean', 'kallistuma', 'bearing', 'centreline', 'centerline', 'single tree'],
    related: ['caliper', 'taper', 'centerline', 'ground', 'layers'],
    body: `**Click-to-measure-tree** measures a whole tree from one click on its stem: DBH at 1.3 m above the ground, height, the ground elevation at the stem, crown radius, crown base height, lean and its direction, and a centreline drawn up the stem. It needs the ground classified (class 2), so run [Terrain](help:ground) first, but no tree segmentation: it reads every point within a vertical cylinder around the click. Open it from the **MEASURE** group of the activity bar.

## When to use it
- Quick figures for single trees on a plot that is not segmented yet.
- Checking a tree the segmentation got wrong.
- Finding leaning trees and the direction they lean.

## Step by step
1. Classify the ground in [Terrain](help:ground) if the dataset has no ground points. An error about the ground links there.
2. Set **Search radius** wide enough for the crown if you want crown figures.
3. Press **Pick a stem** and click any point on the stem. The button says "Measuring the tree…" while the cloud is read; **Cancel** stops waiting for the click.
4. A row "Tree 1" (2, 3 …) appears under **Trees** with its figures, and the stem's centreline is drawn in the view. Repeat for more trees.
5. **Hide centrelines** / **Show centrelines** takes the centrelines off the view and back; ✕ removes a tree.
6. **Save as CSV** saves the list as \`tree-handles.csv\`.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius** | Radius of the cylinder around the click that is read, 50–500 cm. The DBH fit itself uses only points within 50 cm of the click. Widen it for very large stems or to take in more of the crown. | 150 cm |

## What you get
- **Ø**: DBH in cm, from a circle fitted to a 10 cm slice at 1.3 m above the ground, with its **DBH coverage**. "—" when that slice had too few points. The row's edge is green when the slice was seen all round, yellow from one side, red when barely seen.
- The height in m: the highest point in the cylinder above the ground under the click.
- **crown radius**: the distance from the stem axis that 95 % of the crown points lie within.
- **crown base**: the lowest height at which the tree spreads wider than 1.6 times the stem radius; 0 when none is found.
- **lean** in degrees from vertical, and its direction: a compass point and bearing (N, NE …) when the dataset has a coordinate system, otherwise an angle marked "local". The value turns yellow at 5° and red at 10°.
- **ground at z**: the ground elevation under the click; the number of **points** read.
- **centreline … circles**: the number of centreline circles fitted, one every 0.5 m from 1.3 m up.
- The CSV adds x, y and \`dbh_rmse_mm\`, and names the bearing column \`lean_bearing_deg_from_north\` or \`lean_bearing_deg_local_frame\`, so a file read later cannot be mistaken for the other.
- The centrelines are one layer, "Click-to-measure", in [Layers](help:layers), where they can be hidden, saved with the dataset or removed.

## Tips and pitfalls
- The height is the highest point inside the cylinder. A taller neighbour whose crown reaches into it raises the reading: narrow the radius in a dense stand.
- An error about missing ground or no ground model under the click means there are no ground points there: run [Terrain](help:ground).
- A scan not yet in map coordinates has no north; its lean bearing is an angle in the cloud's own frame.
- The list stays in the panel for the session: close it and open it again on the same dataset and it is there. It is not saved with the dataset: save the CSV. The centreline layer is separate: opening the panel again does not draw it again once you have removed it in [Layers](help:layers).
- For a fuller diameter profile and volume of one stem, use [Stem taper](help:taper).`,
  },

  // -------------------------------------------------------------------
  {
    id: 'stems',
    panel: 'stems',
    group: 'measure',
    title: 'Stems',
    summary: 'Measure a tree\'s stem as in the field: calipers at DBH, d6 or any height above the ground, a taper series, tree height and stem length, saved in branches.json.',
    keywords: [
      'stem', 'runko', 'DBH', 'rinnankorkeusläpimitta', 'd6', 'läpimitta 6 m', 'caliper', 'klupi', 'taper', 'kapeneminen',
      'tree height', 'pituus', 'stem length', 'sample tree', 'koepuu', 'branches.json',
    ],
    related: ['branches', 'review', 'caliper', 'taper', 'tst', 'workflow-measure-trees'],
    body: `The **Stems** panel measures one tree's stem with virtual calipers: a thin section is cut across the stem, perpendicular to its own axis, and read with jaws (one reading, or two at right angles) that you can turn and drag by hand. Diameters are taken at a height above the ground: DBH at 1.3 m, d6 at 6 m, any height you type or click, or a whole taper series. It also gives the tree's height and the stem's length. Everything is saved in \`branches.json\` beside the dataset as you go.

It works on one segmented tree: isolate it in [Tree review](help:review) (the panel links there), or in Edit mode Shift+click the tree to make its id active and press [[filter.isolate]]. Heights are above the classified ground when the dataset has one. Open the panel from the **MEASURE** group or **Tools ▶ Stems…**. The panel is in three numbered steps, in the order the work is done.

## When to use it
- DBH and d6 for volume functions, read and checked by eye on each tree.
- A taper series up a sample tree.
- A sample tree's height and stem length.
- Re-measuring a tree whose automatic DBH looks wrong.

## Step by step
1. Isolate the tree. **1 · The stem** shows the tree and its point count.
2. Choose the **Points** to measure on: **Whole tree** (the search radius and stem tracking keep the branches out), **Stem-labelled** (only points labelled stem, for example after [Tree Skeleton Transfer](help:tst)) or **Cut stem**.
3. For a cut stem, press **Lasso** (Edit mode with the lasso), draw around the stem's points and press **Cut stem from selection**. **Add selection to the stem** and **Remove selection** adjust it. Tick **Also label the cut points stem (semantic 1)** to write the label into the cloud as well.
4. Under **2 · Diameter**, press **DBH 1.3 m** or **d6 6 m**, type **Another height** and press **at … m**, or press **Pick height** and click the stem. The ground is found on the first measurement and shown on the **Ground** line of step 1.
5. Check the section drawing, with **Ø** and the jaws' readings above it. **Direction** turns the jaws and **narrowest** turns them to where the section is narrowest; drag a jaw to set it by hand; **Move along the stem** by 2 or 10 mm up or down; **snap jaws** closes them on the points again.
6. Press **Save as DBH**, **Save as d6** or **Save as other**. A new DBH (or d6) turns the previous one into "other". What was saved shows under the buttons.
7. For a taper series, set **Taper series from** and **every** (m) and press **Read series**. Every height up to a metre below the top is read with the jaws closed on the points and saved as "other" at its height; heights without enough stem points are skipped and counted.
8. Under **3 · Height and length**: **Tree height** goes from the ground to the highest of the points measured on; **Follow the stem** walks from the foot along the points to the farthest one; **Click along the stem** lets you click points up it (**Pause (to turn the view)**, then **Go on clicking**; **Clear** starts the clicks over). Save with **Save as tree height** or **Save as stem length**, or **Save as other**.
9. Export with **Stems CSV** or **Readings CSV**, at the top of **Stems measured**.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **cross** / **single** | Two readings at right angles and their mean, or one reading | cross |
| **Section thickness** (Diameter, More options) | Thickness of the section, 5–100 mm | 20 mm |
| **Search radius** (Diameter, More options) | How far from the stem axis points are taken, 50–1500 mm | 400 mm |
| **Ignore outermost** (Diameter, More options) | Share of points let outside each jaw (loose bark, noise), 0–10 % | 0 % |
| **Taper series from** / **every** | Lowest height and step of the series | 0.5 m / 1 m |
| **Path cell** (Height and length, More options) | Grid size of the path **Follow the stem** walks, 10–200 mm | 50 mm |

## Where the ground is
Heights are measured above the classified ground (class 2) under the stem's foot. With no ground class they are above the stem's lowest point; the **Ground** line says which. Press **Click the ground** and click the ground beside the stem to set it by hand; **Automatic** goes back. **Reload points** reads the tree's points again after more of the cloud has streamed in. Classify the ground in [Terrain](help:ground) for heights you can trust.

## What you get
- Above the section: **Ø** (the mean of the readings) and **d1**, **d2** in mm; under it the circle-fit diameter, the **coverage** and the number of section points. Below 50 % coverage the stem was seen from one side: the reading across the seen side is sound, the one along it is not.
- **Saved on …**: every reading of this stem, sorted by height (its taper), with **show** to redraw that section, buttons to make a reading the DBH or d6, and ✕. A primary length shows as **LEN**, others as **L**.
- **Stems measured (n)**: every stem measured in the dataset, with DBH and d6 in cm and height (h) or length (L) in m. ✓ marks it done, ⌖ frames the camera on it, ✕ deletes the record (its points stay). With no tree isolated, click a row to work on that stem.
- \`branches.json\` in the dataset folder keeps every stem and reading with where and how it was taken (section centre, axis, thickness, jaw direction, height above ground), so each number can be traced and shown again. It is written on every change.
- **Stems CSV** (\`stems.csv\`): one row per stem with \`tree_id\`, \`dbh_mm\`, \`d6_mm\`, \`length_m\`, \`height_m\`, the number of readings and the note.
- **Readings CSV** (\`stem-measurements.csv\`): one row per reading with its \`role\` (dbh, d6, other), \`value\` in mm or m, \`height_above_ground_m\`, \`d1_mm\`, \`d2_mm\`, coverage, section points and position: the stem's taper.

## Tips and pitfalls
- The CSVs give diameters in millimetres; the panel's list of stems gives them in centimetres.
- For a stem length, measure on **Stem-labelled** or **Cut stem** points: on the whole tree **Follow the stem** may run out along a branch.
- Stems share \`branches.json\` with the [Branches](help:branches) panel. Importing the source data again rebuilds the dataset and removes the file.
- Labelling cut points as stem is an edit to the cloud: save it ([[file.save]]).`,
  },

  // -------------------------------------------------------------------
  {
    id: 'centerline',
    panel: 'centerline',
    group: 'measure',
    title: 'Stem centerlines',
    summary: 'Trace the stem axis of every segmented tree as a 3D polyline with its length and lean, using the trunk part of a TreeQSM reconstruction.',
    keywords: ['centreline', 'centerline', 'keskilinja', 'stem axis', 'trunk', 'runko', 'lean', 'kallistuma', 'curved stem', 'TreeQSM', 'polyline'],
    related: ['segment', 'ground', 'treehandle', 'taper', 'layers', 'workflow-qsm-biomass'],
    body: `**Stem centerlines** traces the trunk of every segmented tree as a line through fitted circles up its centre, and reports each stem's length and lean. It runs only the trunk part of a TreeQSM reconstruction, without the branches, so it is much quicker than a full QSM. It needs the trees segmented ([Auto-segment](help:segment) or by hand) and the ground classified ([Terrain](help:ground)); the panel links to both. Open it from the **MEASURE** group of the activity bar.

## When to use it
- Leaning, curved or forked stems, where one DBH slice does not describe the stem.
- Finding the most leaning trees on a plot.
- A first look at how well the stems were segmented, before a full QSM.

## Step by step
1. Segment the trees, classify the ground and save ([[file.save]]).
2. Leave **More options** as they are for a first run.
3. Press **Trace the stems**. The button fills with the progress. **Cancel** stops between trees and keeps those already fitted.
4. Under the button, each tree appears under **Trees (n)** with its stem length, lean and number of nodes, and its line is drawn in the view.
5. **Save as CSV** saves \`stem-centerlines.csv\`. **Clear** removes the result and its layer.

## Settings
Both are under **More options**, whose line says when either is changed.

| Setting | What it does | Default |
|---|---|---|
| **Patch size** | Size of the cover patches the stem is built from (TreeQSM's PatchDiam1), 2–20 cm. Smaller resolves finer stem detail at the cost of more patches and time. | 8 cm (TreeQSM's own default) |
| **Fewest points** | Trees with fewer points are skipped, 0–2000. 0 (shown as "any") attempts every tree. | 0 |

## What you get
- Per tree: the tree id, the stem length in m along the line, the **lean** in degrees (yellow from 5°, red from 10°), and the number of nodes.
- The CSV: \`tree_id\`, \`length_m\`, \`lean_deg\`, \`n_nodes\`.
- A layer "Stem centrelines" named after the dataset in [Layers](help:layers), where it can be hidden, saved with the dataset or removed.

## Tips and pitfalls
- "No tree gave a centreline": the cloud carries no tree ids, or no tree had enough points above the ground.
- On a large plot the run takes minutes; the button shows how far it is, and a stopped run keeps what it fitted.
- Raising **Fewest points** skips small and partly hidden trees instead of attempting them.
- The result stays in the panel for the session, also when you close the panel while a run is going: open it again on the same dataset to see the result or the progress. It is not saved with the dataset: save the CSV, or the layer in [Layers](help:layers).`,
  },

  // -------------------------------------------------------------------
  {
    id: 'taper',
    panel: 'taper',
    group: 'measure',
    title: 'Stem taper',
    summary: 'Click a stem to get its diameter profile from the stump upward, DBH, height and stem volume, and a log-bucking table by the assortments it shares with Stem bucking.',
    keywords: ['taper', 'taper curve', 'kapenemiskäyrä', 'runkokäyrä', 'stem volume', 'runkotilavuus', 'bucking', 'apteeraus', 'sawlog', 'tukki', 'pulpwood', 'kuitupuu', 'assortment', 'DBH'],
    related: ['bucking', 'report', 'treehandle', 'stems', 'ground'],
    body: `**Stem taper** measures a stem's diameter at regular heights from the stump up, from one click: its taper curve, DBH read from the curve, height, stem volume, and how the stem would buck into log assortments (apteeraus) — the same assortments as [Stem bucking](help:bucking). It needs the ground classified ([Terrain](help:ground)). It does not need tree segmentation and never edits the cloud. Open it from the **MEASURE** group of the activity bar.

## When to use it
- Stem volume and assortments of a sample tree.
- A taper curve to compare with a taper model.
- Checking a stem whose automatic DBH looks wrong.

## Step by step
1. Set **Search radius**; **Section spacing** and **Stump height** are under **More options**.
2. Press **Pick a stem** and click a point on the stem. **Cancel** stops waiting for the click.
3. The panel finds the ground under the click and fits a circle to a 10 cm slice every section spacing from the stump height upward. It follows the stem as it leans and drops a section whose centre jumps more than 40 cm, which is a branch caught instead of the stem.
4. Under the button, read the figures with the stem's outline beside them, and the **Bucking (apteeraus)** table.
5. To cut by other rules, open **Assortments** and change a class's **lengths (m)**, **min top** diameter or price, add a class or remove one. The bucking table follows at once, without measuring again.
6. **Save as CSV** saves \`stem-taper.csv\`. **Hide the profile in the view** / **Show the profile in the view** takes the fitted profile off the view and back. **Clear** drops the measurement, its profile and its entry in the Report.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Search radius** | Radius of the cylinder around the click that is read, 40–500 cm | 100 cm |
| **Section spacing** (More options) | Height between fitted sections, 10–100 cm | 30 cm |
| **Stump height** (More options) | Height of the lowest section above the ground, 0–100 cm; the bucking's first cut is here too | 10 cm |
| **Assortments** | The log classes, in priority order: **lengths (m)** separated by commas (taken when you leave the field or press Enter), **min top** diameter in cm and the price per m³; **+ Add class** and **Reset to Nordic defaults**. The same table as [Stem bucking](help:bucking), saved for every project; its line names the classes. | Sawlog, Pulpwood, Energy (see [Stem bucking](help:bucking)) |

## What you get
- **DBH** in cm, read from the profile at 1.3 m above the ground; **Height** in m, the highest point in the cylinder above the ground; **Stem volume** in m³ and litres, summed as truncated cones between the fitted sections; the number of **Sections** and **Points**.
- The stem's outline from the profile, beside the figures.
- **Bucking (apteeraus)**: logs cut from the stump height upward by the rules of [Stem bucking](help:bucking): at every cut the first class in the table whose minimum top diameter a log can meet, cut to its longest length that meets it, and never above the highest fitted section. With the defaults that is Sawlog (3.7–5.5 m, 16 cm top), then Pulpwood (2.7–5.0 m, 7 cm), then Energy (2.0–5.0 m, 5 cm). Each class shows its number of logs, volume and value in the currency set in Stem bucking, then **Total merchantable** with its value and **Stump + top / waste**: the stump below the first cut and the measured stem above the last.
- The CSV: one row per section with \`hag_m\` (height above ground), \`z_m\`, \`diameter_cm\`, \`rmse_mm\`, \`coverage\` and \`n_points\`; DBH, height and stem volume are repeated on every row.
- The measurement is passed to the [Report](help:report) panel (the panel links there), and the profile is a layer in [Layers](help:layers). The report's taper table has a column for every class of the table, under its name, a class you added included.

## Tips and pitfalls
- The volume covers the stem up to the highest section that could be fitted, usually below the crown top.
- One stem at a time: a new click replaces the previous measurement.
- The assortments are one table with [Stem bucking](help:bucking): a change in either panel shows in both, and it stays across restarts. For many trees at once, use Stem bucking.
- A taller neighbour inside the search radius raises the height: narrow the radius in a dense stand.
- The measurement stays in the panel for the session: close it and open it again on the same dataset and it is there, with its entry in the Report. It is not saved with the dataset: save the CSV to keep it.`,
  },

  // -------------------------------------------------------------------
  {
    id: 'plotbound',
    panel: 'plotbound',
    group: 'measure',
    title: 'Plot boundary',
    summary: 'Set a circular or rectangular plot boundary, saved as plot.json, and get edge-corrected stems, basal area, Lorey\'s height and volume per hectare.',
    keywords: [
      'plot', 'koeala', 'boundary', 'plot radius', 'hectare', 'per hectare', 'hehtaari', 'expansion factor', 'edge correction',
      'reunakorjaus', 'stems per hectare', 'runkoluku', 'basal area', 'pohjapinta-ala', 'Lorey', 'plot.json',
    ],
    related: ['report', 'thinning', 'inventory-module', 'density', 'metrics-module', 'filters'],
    body: `The **Plot boundary** panel defines the plot that per-hectare figures are divided by: a circle (centre and radius) or a rectangle, in the dataset's coordinates. It saves the boundary beside the dataset as \`plot.json\`, where the [Report](help:report), the [Thinning simulator](help:thinning) and the [Inventory module](help:inventory-module) read it, so they all use the same plot area. It also shows per-hectare statistics with an edge correction for trees on the boundary, and those three count the trees inside the boundary with the same edge correction.

The statistics come from the per-tree metrics, so the trees must be segmented ([Auto-segment](help:segment)) and the ground classified ([Terrain](help:ground)). Stem volume per hectare appears once a QSM has been computed for the dataset. When the panel opens it loads the per-tree metrics, which can take a few seconds on a large plot. Open it from the **MEASURE** group of the activity bar. The panel is in three numbered steps.

## When to use it
- Before a report: without a boundary, per-hectare figures fall back to an area estimated from the trees.
- A fixed-radius field plot: give its centre and radius.
- Comparing edge-correction methods on the same plot.

## Step by step
1. Under **1 · The boundary**, choose **Circle** or **Rectangle**.
2. Circle: type the **Centre** X and Y and the **Radius** in m, or press **Pick the centre in the view** and click the plot centre (the centre stake, say). **Fit to the trees** centres a circle on the trees and reaches the farthest stem. The area in hectares updates as you type.
3. Rectangle: type **X** and **Y** min and max, or press **Fit to the trees**.
4. Press **Apply boundary** (**Fit to the trees** applies at once). The boundary is then described under the button, with **Fly to the plot**, **Clip the view to the plot** and **Clear the boundary**.
5. Under **2 · Edge correction**, choose how boundary trees count.
6. Read **3 · Per hectare**.

## Settings
| Setting | What it does | Default |
|---|---|---|
| **Circle** / **Rectangle** | The plot's shape | Circle |
| **Radius** | The circle's radius in m | 15 |
| **Edge correction** | **None**: in or out by stem centre. **Halfcount**: trees inside but within the buffer of the edge count 0.5. **Crown area**: each tree counts by the share of its crown inside the plot. | Crown area |
| **Buffer** | Width of the halfcount band, 0.1–3 m | 1.0 m |

## What you get
- A plan view, north up: trees as dots sized by DBH, green when fully inside, yellow when counted in part, grey outside; the boundary dashed. The section's line counts the trees in, partly in and out.
- **Plot area** in hectares.
- **Stems / ha**: the sum of the trees' weights divided by the area. **Basal area / ha** in m²/ha. **Lorey's mean H**: the basal-area-weighted mean height in m, over the trees with both a diameter and a height. With a QSM, **Stem volume / ha** in m³/ha with its 95 % confidence interval.
- \`plot.json\` beside the dataset, written whenever you apply, fit to the trees or clear.

## Tips and pitfalls
- Coordinates are the dataset's. In a cloud that is not georeferenced, take the centre from the cloud with **Pick the centre in the view** rather than typing field GNSS coordinates.
- The edge correction is a preference, not part of \`plot.json\`: it stays as you set it, for every dataset and after a restart, and the Report, the Thinning simulator and the Inventory tab count boundary trees with it.
- **Clip the view to the plot** limits a circular plot to the circle's bounding square, not the circle. The clip is an X/Y range in [Filters](help:filters).
- **Fit to the trees** gives a plot just large enough for the stems; a field plot's own radius is usually the better choice.
- Crown area falls back to the stem centre for a tree with no crown area.`,
  },
];
