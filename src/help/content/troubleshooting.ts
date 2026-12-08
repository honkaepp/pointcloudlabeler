import type { HelpTopic } from '../types';

// Troubleshooting: what to do when something does not work, what the
// application already does about it, and what to report.

export const TOPICS: HelpTopic[] = [
  {
    id: 'trouble-linux-blank-window',
    title: 'Linux: the window stays blank',
    group: 'troubleshooting',
    summary: 'The window opens, the menu works, but the page stays empty: what PointCloudLabeler already sets on Linux, what to try next, and what to report.',
    keywords: ['Linux', 'blank', 'white', 'black', 'empty window', 'WebKitGTK', 'Wayland', 'X11', 'NVIDIA', 'DMA-BUF', 'graphics', 'virtual machine', 'VM', 'Ubuntu', 'Fedora'],
    related: ['trouble-slow-view', 'trouble-crash-logs', 'data-and-privacy'],
    body: `On Linux the window is a WebKitGTK web view, and on some machines WebKitGTK draws nothing into it: the window opens, the menu works, the page stays blank. PointCloudLabeler sets what is known to fix this before WebKitGTK starts, so it should not happen. Which machine needs what changes with drivers and WebKitGTK versions, though, so here is what it does and what else to try.

## What the application already does

At start it looks at the machine and sets these environment variables — only where the variable is not set already; a value you set always wins:

| The machine | Set at start |
|---|---|
| NVIDIA's proprietary driver | \`WEBKIT_DISABLE_DMABUF_RENDERER=1\` |
| NVIDIA's driver on a Wayland session | also \`__NV_DISABLE_EXPLICIT_SYNC=1\` |
| No GPU render node (\`/dev/dri/renderD*\`): a virtual machine, a remote desktop, a container | \`WEBKIT_DISABLE_DMABUF_RENDERER=1\` |
| Intel or AMD with Mesa | nothing: WebKitGTK's faster default |

What it decided is printed on the terminal at start, as a line beginning \`[graphics]\`, and written to the crash log, \`~/.config/fi.honkaepp.pointcloudlabeler/crash.log\`, as a \`linux-graphics\` line.

## What to try, in this order

Open a terminal and start the application from it, each time with one more setting (\`pointcloudlabeler-editor\` is the command the Linux packages install):

1. \`POINTCLOUDLABELER_GRAPHICS=safe pointcloudlabeler-editor\` — turns WebKitGTK's DMA-BUF renderer off on any machine.
2. \`GDK_BACKEND=x11 pointcloudlabeler-editor\` — on a Wayland session, runs the window under XWayland.
3. \`WEBKIT_DISABLE_COMPOSITING_MODE=1 pointcloudlabeler-editor\` — the last resort: no accelerated compositing at all. The window shows, but the 3D view may be slow or missing.

The settings can be combined, for example \`POINTCLOUDLABELER_GRAPHICS=safe GDK_BACKEND=x11 pointcloudlabeler-editor\`. Once one works, put it in the launcher's command or in your shell profile so it applies every time.

\`POINTCLOUDLABELER_GRAPHICS\` takes three values: \`auto\` (or unset) applies the table above; \`safe\` turns the DMA-BUF renderer off everywhere; \`default\` sets nothing and leaves WebKitGTK as it is — try it if the automatic choice made things worse. An unknown value counts as \`auto\`.

## In a virtual machine

Turn on 3D acceleration in the virtual machine's settings. Without it there is no GPU render node: the application sets the safe renderer by itself and the 3D view still works, drawn by the processor (software OpenGL), but slowly. See [The view is slow or choppy](help:trouble-slow-view).

## What to report

If none of this helps, open an issue on the project's GitHub page (github.com/honkaepp/pointcloudlabeler/issues) with:

- the \`[graphics]\` line from the terminal or the crash log;
- your distribution and its version;
- the desktop session, X11 or Wayland (\`echo $XDG_SESSION_TYPE\` tells);
- the GPU, the driver and its version;
- which of the settings above you tried, and what each did;
- the version of PointCloudLabeler (Help → About).

> A window that went blank later, after working, is a different problem: see [The window went blank or the app closed](help:trouble-crash-logs).`,
  },
  {
    id: 'trouble-slow-view',
    title: 'The view is slow or choppy',
    group: 'troubleshooting',
    summary: 'Turning and zooming lags: the point budget, point size and lighting, the second window, the right GPU on a laptop, and software rendering in virtual machines.',
    keywords: ['slow', 'lag', 'choppy', 'stutter', 'fps', 'frame rate', 'performance', 'GPU', 'graphics card', 'laptop', 'point budget', 'virtual machine', 'remote desktop', 'hidas', 'nykii'],
    related: ['display', 'second-window', 'viewtools', 'trouble-linux-blank-window', 'trouble-crash-logs', 'glossary'],
    body: `The status bar at the bottom of the editor says how the view is doing: **visible** points drawn of those loaded, the octree **nodes**, and **fps**, the frames drawn per second. Turning feels smooth from about 30 fps. If it is far lower, work down this list.

## Quick fixes, in order

1. **Lower the point budget.** In [Display](help:display) → **Performance**, the **Point budget** slider caps how many points are drawn at once: 4 million by default, from 1 to 100 million. Halving it roughly halves the work; the view still streams in detail where you look.
2. **Point size back to 1 px.** In Display → **Points**, larger points fill many more pixels.
3. **Lighting off.** Eye-Dome lighting (Display → **Lighting & shading**) and the **X-ray view** ([Views & video](help:viewtools)) are extra passes over every frame.
4. **One cloud at a time.** The [second window](help:second-window) runs a whole second editor on the same GPU, and an overlay cloud added with **+ scene** in [Layers](help:layers) adds its points to the view. Close what you are not using.
5. **Fewer trees in full detail.** In Tree review, an isolated tree is loaded at full detail; with **Show other trees nearby** and a wide margin, so are its neighbours. Narrow the margin, or show **none** of the neighbours.
6. **Let a run finish.** Segmentation, a QSM or a skeleton build keeps the processor busy, and the view can stutter until it ends.

## Laptops with two graphics processors (Windows)

PointCloudLabeler asks Windows for the high-performance GPU when it starts. If a laptop still draws on its integrated graphics, choose the GPU for it yourself: in Windows **Settings → System → Display → Graphics**, add PointCloudLabeler, set it to **High performance**, and restart it. Plug the laptop in: on battery, most laptops slow the GPU down. Keep the graphics driver up to date.

## Virtual machines and remote desktops

Without a GPU, the 3D view is drawn by the processor (software rendering). It works, but slowly. Turn on 3D acceleration in the virtual machine's settings, and use a small point budget (1–2 million). A remote desktop session often has no GPU either; where you can, run PointCloudLabeler on the machine you sit at, or use the headless binary on the remote one ([Command line and automation](help:command-line)).

## Linux

On Intel and AMD graphics with Mesa, WebKitGTK uses its fast path. With NVIDIA's proprietary driver, or after \`POINTCLOUDLABELER_GRAPHICS=safe\`, a slower but dependable path is used, and \`WEBKIT_DISABLE_COMPOSITING_MODE=1\` slows the view a lot. Use those only when the window is blank otherwise ([Linux: the window stays blank](help:trouble-linux-blank-window)).

## A big plot

Hundreds of millions of points are fine: the octree loads only what the view needs. What costs is how much is drawn. Two things help besides the budget: [Filters](help:filters) hide what you do not need (nothing is deleted), and a [Cross-section slab](help:slab) shows a slice instead of the whole plot.

> If the view goes dark with **The graphics context was lost**, press **Recreate the view** and lower the point budget. See [The window went blank or the app closed](help:trouble-crash-logs).`,
  },
  {
    id: 'trouble-import',
    title: 'An import fails or looks wrong',
    group: 'troubleshooting',
    summary: 'The file is not offered or not opened, lands in the wrong place, has wrong columns, the wrong scanner type, several scans, or runs out of memory.',
    keywords: ['import', 'open', 'fails', 'error', 'coordinates', 'CRS', 'offset', 'wrong place', 'columns', 'mapping', 'scanner type', 'E57', 'scans', 'memory', 'disk', 'tree_id', 'tuonti'],
    related: ['opening-data', 'file-formats', 'layers', 'data-tab', 'register', 'finereg', 'trouble-crash-logs'],
    body: `Most import problems are one of the few below. The import dialog itself is described in [Opening data](help:opening-data), and what each format brings in in [File formats](help:file-formats).

## The file is not imported

- **It is not a point cloud.** A trajectory, scan positions, stems, a GeoJSON or shapefile region, an ESRI ASCII grid (\`.asc\`), a mesh or a QSM opens as a layer over the cloud, and a notice says *is a layer*. Look for it in [Layers](help:layers).
- **It is a PTX.** PTX files go to the [Data tab](help:data-tab), which registers the scan positions and exports a LAS or LAZ for the editor.
- **No project is open.** The **New project** dialog comes first, named after the data; press Enter and the import goes on.
- **The open cloud has unsaved edits.** The new dataset is built but not opened, and a notice says so. Save ([[file.save]]), then open it from the datasets list in [Layers](help:layers).
- **Several files at once** are imported one after another; each waits for the dialog of the one before it.

## The cloud is in the wrong place, or two clouds do not overlap

- **The coordinate system.** A dataset keeps the coordinate system its file declares. If the file had none, or the wrong one, set it in [Layers](help:layers) → **Coordinate system** and press **Apply**: this records the system and moves no point. **File → Export…** can then reproject.
- **Local coordinates.** A scan in the scanner's own frame, next to one in map coordinates, can be kilometres apart. Put them together with [Cloud registration](help:register) and [Fine registration](help:finereg), or register the scan positions in the [Data tab](help:data-tab) before the import.
- **Large coordinates** (map coordinates in the millions of metres) are no problem: a dataset stores an offset and a scale, and keeps the file's precision.
- **Degrees or feet.** PointCloudLabeler measures in metres. A cloud in latitude and longitude, or in feet, must be reprojected to a metric system before the import, or every distance and diameter will be wrong.

## The columns came in wrong

- **Text, PLY and E57 files:** check **Position** (which columns are X, Y and Z) and **Fields** (intensity, classification, tree id, semantic label and the others) in the import dialog. Names in a header line are matched automatically; a text file without a header has numbered columns, which you map by hand. The **First rows** preview shows what each column holds.
- **Tree ids and labels already in a LAS or LAZ file:** under **Pre-segmented columns**, tick **This file already carries tree_id / semantic / deadwood in extra columns** and pick the columns. In a text file, map them under **Fields**.
- **A suspicious tree id range.** After the import the status line gives the tree ids found. *looks saturated — check source column type* means the ids stop at 255 or 65 535: the program that wrote the file stored them in too small a number type, and many trees share one id. Export them again from that program with a wider type.
- **Extra columns missing:** under **Extra columns**, choose **all** to carry every numeric column along.

## The scanner type

The **Scanner type** asked in the import dialog — **Terrestrial (TLS)**, **Mobile (MLS)**, **UAV (ULS)**, **Aerial (ALS)** or other — tunes the forest pass (mobile scans get their own branch model and the near-tie review). It is set at import and shown in the Layers panel's dataset list; to change it, import the file again and choose **Replace** (see below — what Replace deletes).

## An E57 with several scans

The editor's import reads every scan of the E57 into one dataset, with each scan's pose applied and its index kept as \`point_source_id\` (Point QC's wind filter uses it). To leave scans out, crop to an area, or register the scan positions first, use the E57 importer of the [Data tab](help:data-tab) and open its combined LAS or LAZ.

## Memory, disk and time

The import builds a streaming octree on disk and holds only a bounded part of the cloud in memory at a time; a plot of 50–200 million points takes a few minutes. A running import shows at the right end of the module bar, where a click takes you to it, and in the bar above the status line, whose **Cancel** stops it: what it had written is removed (a dataset being replaced stays as it was if the build had not begun). Make sure the disk holding the project has room for the dataset. If the machine runs short of memory during an import, close other programs and the second window, and check \`memory.log\` ([The window went blank or the app closed](help:trouble-crash-logs)).

## Importing the same file again

A dataset is named after its file. When a dataset of that name is already in the project, the import asks before it converts anything:

- **Keep both** (the default) imports the file under a new name beside it (\`plot_2\`, shown as *plot (2)*); the dataset that was there stays as it is.
- **Replace** rebuilds that dataset from the file. The dataset open in the editor cannot be replaced: open another one first.
- **Cancel** imports nothing.

> **Replace** deletes the dataset's saved edits, tree merges, review marks, species, plot boundary and hand-measured branches and stems with the old points, and they cannot be brought back. Keep both if you are not sure.

The question comes up however the file comes in: a drop, **Open data…**, a folder of tiles, a \`.zip\`, or a cloud opened from the Layers panel. The command line's \`dataset import\` refuses instead, unless given \`--if-exists keep\` or \`--if-exists replace\`.`,
  },
  {
    id: 'trouble-crash-logs',
    title: 'The window went blank or the app closed',
    group: 'troubleshooting',
    summary: 'Where the crash log and the memory log are, what the notices after a crash mean, how to get the view back, and what to send in an issue.',
    keywords: ['crash', 'crashed', 'closed', 'blank', 'black', 'freeze', 'error', 'log', 'crash.log', 'memory.log', 'out of memory', 'renderer', 'graphics context', 'bug report', 'issue', 'kaatuminen'],
    related: ['trouble-linux-blank-window', 'trouble-slow-view', 'data-and-privacy', 'saving', 'history'],
    body: `PointCloudLabeler writes what goes wrong to a log on your computer, and says so on screen when it recovers. Nothing is sent anywhere: you decide what to send.

## Where the logs are

| System | Folder |
|---|---|
| Windows | \`%APPDATA%\\fi.honkaepp.pointcloudlabeler\` |
| Linux | \`~/.config/fi.honkaepp.pointcloudlabeler\` |
| macOS | \`~/Library/Application Support/fi.honkaepp.pointcloudlabeler\` |

On Windows, type \`%APPDATA%\` in the File Explorer's address bar to get there.

- \`crash.log\` has one line per event: the time (in seconds since 1970), the version and the kind, then the message. A \`panic\` line is the application failing; \`renderer-…\` an error the interface caught; \`webview\` (Windows) the interface's own process dying, with the reason; \`linux-graphics\` the graphics settings chosen at start on Linux.
- \`memory.log\` has a line a minute while a run is going and one every ten minutes otherwise: the memory still free on the machine and what the application holds — on Windows also each of the web view's processes — so a run that grew until memory ran out can be seen.

## "The interface was reloaded…" (Windows)

When the process that draws the interface dies — most often because it ran out of memory — PointCloudLabeler reloads the page and shows a notice at the top, for example *The interface was reloaded at 14:32 because its renderer process exited: it ran out of memory.*, with where it was logged. Press **Dismiss** to close it.

- The application itself kept running: a skeleton build or a transfer that was going continued, and its checkpoints are kept.
- Edits made since the last save were in the page and are lost. **Autosave edits (2 min)** in [History](help:history) keeps that loss small.
- If the notice says the browser process exited, restart PointCloudLabeler.

## "The graphics context was lost"

The view goes dark with this message when the graphics driver was reset — on Windows usually because one frame took too long while the processor was busy. Only the view died: background runs go on, and your edits are kept.

1. Press **Recreate the view**: a new graphics context for the same cloud, with every panel as it was.
2. If it goes dark again, press **Reload the application**: the interface restarts and reopens the same cloud.
3. Then lower the point budget in [Display](help:display) → **Performance** ([The view is slow or choppy](help:trouble-slow-view)).

## "Something crashed"

An error screen with the message and its details means a part of the interface failed. **Try to recover** draws it again and keeps the loaded cloud and your edits in memory: save at once with [[file.save]]. **Reload PointCloudLabeler** starts the interface fresh; unsaved edits are lost. The error is written to \`crash.log\`.

## The window closed

Open \`crash.log\` and look at its last lines for a \`panic\`, and at the end of \`memory.log\` for the memory just before. Saved edits are safe in the project; reopen it from the recent list.

## A blank window at start (Linux)

See [Linux: the window stays blank](help:trouble-linux-blank-window).

## What to send in an issue

Open an issue on the project's GitHub page (github.com/honkaepp/pointcloudlabeler/issues) with:

1. The version — Help → About, or the \`v…\` on every line of \`crash.log\`.
2. The operating system and its version, the GPU and its driver; on Linux, X11 or Wayland.
3. What you were doing: which panel or run, and the size of the dataset (the status bar shows the points).
4. The last lines of \`crash.log\`, and of \`memory.log\` around the time it happened.
5. Whether it happens again, and whether a smaller point budget changes it.

> The logs contain file paths, which can show your user name and folder names. Read them, and shorten what you do not want public, before you attach them.`,
  },
  {
    id: 'trouble-reset',
    title: 'Resetting settings, layout and tours',
    group: 'troubleshooting',
    summary: 'Put shortcuts, panels, the display and the tours back as they started — one at a time, or all at once with Reset all preferences — or clear the recent projects.',
    keywords: ['reset', 'defaults', 'restore', 'settings', 'preferences', 'layout', 'panel position', 'reset panel layout', 'reset all preferences', 'fresh install', 'keybindings', 'shortcuts', 'tour', 'recent projects', 'clear', 'palauta', 'asetukset'],
    related: ['keys', 'display', 'editor-layout', 'projects', 'data-and-privacy', 'command-palette'],
    body: `Everything can be put back from inside the application: one thing at a time, the panel layout with **Reset panel layout**, or every preference at once with **Reset all preferences…**. Renaming two folders while PointCloudLabeler is closed remains the fallback, for when the application does not get that far. Your projects are not touched by any of it.

## Keyboard shortcuts

Open **Keyboard shortcuts** at the bottom of the activity bar, or **Help → Keyboard Shortcuts** ([Keyboard shortcuts](help:keys)). Beside each action, **↺** restores its default and **✕** unbinds it; **Reset all to defaults** restores every one.

## The tours

- **Help → Take the Tour** runs the editor tour when a cloud is open, and the welcome tour otherwise. The tours run in the main window; the second window has the guide but not the tours.
- The [command palette](help:command-palette) ([[view.palette]]) has both: **Welcome tour** and **Take the editor tour**.
- The welcome tour's last slide has a box that decides whether the editor tour starts by itself the first time a cloud is open.

## Panels and the activity bar

- Drag a panel by its title bar to move it; click the title to fold it. Each panel remembers where you left it.
- A panel dragged off the screen comes back inside the window when the window is resized — on a smaller screen too.
- **«** narrows the activity bar to icons and **»** brings the names back; a group's header folds the group.
- **Reset panel layout** puts every panel back where it first opens, unfolded, and the activity bar and the [Display](help:display) sections as they were at first. It is in the [command palette](help:command-palette) ([[view.palette]]), under **Display → Appearance → Reset → Panel layout** and in the menu bar under **View → Reset Panel Layout**, and works at once without asking.

## The display

- A **Look** in [Display](help:display) sets the whole display for one job in one click — colours, range, shading, point size, projection — which is the quickest way back from a muddled view.
- Under **Colour**, **Reset** puts the colour range back; the legend in the view has **Reset** too.
- **Appearance** switches between the dark and the white theme.

## The recent projects

- On the welcome screen, **✕** beside a project removes it from the list; the project itself stays where it is.
- To clear the whole list, close PointCloudLabeler and delete \`recentProjects.json\` from the settings folder (below).

## Every preference at once

**Reset all preferences…** — in the [command palette](help:command-palette), **Display → Appearance → Reset → All preferences…**, or the menu bar's **Help → Reset All Preferences…**, also from the welcome screen — puts every preference back as after a fresh install: the keyboard shortcuts, your Looks, saved views and filter presets, the panel layout, the theme and the display choices, autosave, the currency and biomass defaults, the geodetic data folder, and the tours, which run again.

- It says what it resets and asks first. Then the window reloads, and the dataset that was open opens again.
- With unsaved edits it does nothing but ask you to save them (or undo them) first, because the reload would lose them.
- It empties the copy in \`settings.json\` too, so the old values do not come back at the next start.
- Your projects, their datasets, edits, review marks and exports are not touched, nor the recent projects list and the logs.

## Starting from defaults by hand

When the application does not start far enough to use the reset — or to start completely afresh, the recent projects list included — close PointCloudLabeler and rename both folders below (renaming keeps a copy you can return to). The application makes them again at the next start, and the welcome tour runs again.

| System | Settings folder | Web view storage |
|---|---|---|
| Windows | \`%APPDATA%\\fi.honkaepp.pointcloudlabeler\` | \`%LOCALAPPDATA%\\fi.honkaepp.pointcloudlabeler\` |
| Linux | \`~/.config/fi.honkaepp.pointcloudlabeler\` | \`~/.local/share/fi.honkaepp.pointcloudlabeler\` |

On macOS the settings folder is \`~/Library/Application Support/fi.honkaepp.pointcloudlabeler\`; the web view's storage is kept by the system there.

Both are needed: \`settings.json\` in the first keeps a copy of the main preferences, and the second keeps the rest; either one alone restores the other's values. The settings folder also holds \`recentProjects.json\` and the logs — take \`crash.log\` out first if you still need it. What each folder holds is in [Your data and privacy](help:data-and-privacy).

> Your projects, their datasets, edits, review marks and exports are all in the project folders, and none of the above touches them.`,
  },
];
