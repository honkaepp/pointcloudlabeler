// The user guide: one set of topics behind three surfaces — the Help
// centre inside the application (HelpCenter.tsx), the "?" in every
// panel's title bar (the topic whose `panel` is that panel), and the
// guide on GitHub, docs/USER-GUIDE.md, generated from the same topics
// (guide.ts; help.test.ts keeps the file in step). A topic is written
// once and read the same in all three places.

import type { PanelId } from '../components/shell/OctreeShellContext';

/** The guide's chapters, in reading order. */
export const HELP_GROUPS = [
  { id: 'start', title: 'Getting started' },
  { id: 'editor', title: 'The editor' },
  { id: 'view', title: 'Seeing the cloud' },
  { id: 'edit', title: 'Editing and segmenting' },
  { id: 'measure', title: 'Measuring' },
  { id: 'analyse', title: 'Quality, metrics and reports' },
  { id: 'compare', title: 'Two clouds' },
  { id: 'modules', title: 'Data, Inventory, Metrics and Figures' },
  { id: 'workflows', title: 'Workflows' },
  { id: 'reference', title: 'Reference' },
  { id: 'troubleshooting', title: 'Troubleshooting' },
] as const;

export type HelpGroupId = typeof HELP_GROUPS[number]['id'];

export interface HelpTopic {
  /** Stable, lower case, a-z 0-9 and '-'. A panel's topic uses the
   *  panel's id, so the "?" finds it and links stay short. */
  id: string;
  title: string;
  group: HelpGroupId;
  /** One sentence: what this is for. Shown under the title, in search
   *  results and in the guide's table of contents. */
  summary: string;
  /** The text, in the small Markdown the renderer reads (markdown.tsx):
   *  `## heading`, paragraphs, `- ` and `1. ` lists, `| tables |`,
   *  `**bold**`, `*italic*`, `` `code` ``, `[text](https://…)`,
   *  `[text](help:topic-id)` to another topic, and `[[action.id]]` for
   *  a keyboard shortcut — drawn with the user's own binding in the
   *  application and the default one in the guide. */
  body: string;
  /** The floating panel this topic documents: its "?" opens it. */
  panel?: PanelId;
  /** Extra words search should find the topic by. */
  keywords?: string[];
  /** Topics to read next (ids). */
  related?: string[];
}
