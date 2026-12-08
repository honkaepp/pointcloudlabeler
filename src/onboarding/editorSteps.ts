// The editor tour's steps: what each part of the editor is for, pointed
// at in place. `target` is a CSS selector for the element to light up
// (the data-tour / data-panel / data-group attributes the shell carries);
// a step whose element is not on screen is passed over, and a step with
// no target is a card in the middle of the window.

export interface TourStep {
  target: string | null;
  title: string;
  /** The small Markdown of the user guide ([[action]] shows a key). */
  text: string;
  /** Where the card goes beside the element. */
  placement?: 'right' | 'left' | 'top' | 'bottom' | 'inside';
  /** The guide's page for more. */
  topic?: string;
}

export const EDITOR_STEPS: TourStep[] = [
  {
    target: null,
    title: 'A quick tour of the editor',
    text: 'Your cloud is open. A minute and a dozen steps show where everything is — **Next** to go on, **Esc** to stop at any time. Help → **Take the Tour** runs it again.',
  },
  {
    target: '[data-tour="activity-bar"]',
    placement: 'right',
    title: 'Every tool is a panel',
    text: 'Click an icon to open its panel, click it again to close it. The tools are grouped by what they are for — **View**, **Edit**, **Measure**, **Analyse**, **Compare** — and a group\'s header folds it.',
    topic: 'editor-layout',
  },
  {
    target: '[data-tour="activity-wide"]',
    placement: 'right',
    title: 'Names or icons',
    text: '**«** narrows the bar to icons only and gives the view more room; **»** brings the names back. Hovering an icon tells what it does either way.',
  },
  {
    target: '[data-tour="viewport"]',
    placement: 'inside',
    title: 'Moving around the cloud',
    text: '**Left-drag** rotates, **right-drag** pans, the **wheel** zooms. [[view.top]], [[view.front]] and [[view.side]] look straight down or across; [[view.ortho]] switches between perspective and a parallel (true-scale) view.',
    topic: 'navigation',
  },
  {
    target: '[data-panel-window="tools"]',
    placement: 'right',
    title: 'Camera or edit',
    text: '[[mode.toggle]] switches between moving the camera and editing. In **Edit** a drag selects points — lasso, rectangle or polygon — while **Shift+drag** still rotates and **Shift+click** picks a tree\'s id. [[edit.assign]] gives the selection the active id, [[edit.newTree]] starts a new tree, [[edit.undo]] undoes.',
    topic: 'selection',
  },
  {
    target: '[data-panel="display"]',
    placement: 'right',
    title: 'How the points look',
    text: '**Display** colours the points by height, tree, class, intensity or any column, sets the ramp and its range, the point size and eye-dome lighting. A **Look** sets the whole display for one job in one click.',
    topic: 'display',
  },
  {
    target: '[data-panel="filters"]',
    placement: 'right',
    title: 'Only what you need',
    text: '**Filters** hide classes, trees, heights or a box of the cloud — nothing is deleted. [[filter.isolate]] isolates the active tree and [[filter.hideUnassigned]] hides the points no tree owns.',
    topic: 'filters',
  },
  {
    target: '[data-panel="segment"]',
    placement: 'right',
    title: 'Find the trees',
    text: '**Auto-segment** finds the trees: the **forest pass** grows each tree from its stem and separates wood from leaf; the CHM watershed works from the canopy.',
    topic: 'segment',
  },
  {
    target: '[data-panel="review"]',
    placement: 'right',
    title: 'Check them one by one',
    text: '**Tree review** walks the trees, the suspect ones first: each is isolated with its neighbours, and you lasso, reassign or split until it is right, then mark it reviewed.',
    topic: 'review',
  },
  {
    target: '[data-group="measure"]',
    placement: 'right',
    title: 'Measure',
    text: 'Calipers for stems and branches, heights between two points, lines, areas, contours, volumes and sections — each a panel in the **Measure** group.',
    topic: 'workflow-measure-trees',
  },
  {
    target: '[data-tour="statusbar"]',
    placement: 'top',
    title: 'The status bar',
    text: 'What is under the cursor, how many points are drawn of how many loaded, the selection and the frame rate. If the view feels slow, lower the **point budget** in Display → Performance.',
  },
  {
    target: '[data-tour="module-tabs"]',
    placement: 'bottom',
    title: 'Beyond the editor',
    text: '**Data** imports scanner projects and registers clouds; **Inventory** summarises the trees of a dataset; **Metrics** measures every tree — DBH, height, crown, stem volume, biomass; **Figures** composes images for a paper.',
    topic: 'metrics-module',
  },
  {
    target: '[data-tour="palette"]',
    placement: 'bottom',
    title: 'Find anything by name',
    text: '[[view.palette]] or this box: every command, panel, colour mode and view, by typing a few letters of it.',
    topic: 'command-palette',
  },
  {
    target: '[data-tour="help"]',
    placement: 'bottom',
    title: 'Help is here',
    text: '[[help.open]] or this button opens the user guide; the **?** in any panel\'s title bar opens that panel\'s own page. That is the tour — happy editing.',
  },
];
