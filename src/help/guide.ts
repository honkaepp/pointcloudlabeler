// docs/USER-GUIDE.md, written from the topics the application shows, so
// the guide on GitHub and the Help centre cannot say different things.
// help.test.ts compares the file with this; `npm run docs:guide`
// rewrites it after a topic changes.

import { HELP_GROUPS, type HelpTopic } from './types';
import { KEY_ACTIONS } from '../state/keybindings';

const KEY_WORD: Record<string, string> = { mod: 'Ctrl', shift: 'Shift', alt: 'Alt', Escape: 'Esc', Delete: 'Del', Space: 'Space' };

/** A default binding as the guide prints it ("mod+k" → "Ctrl+K"); macOS
 *  users read Ctrl as ⌘, which the reference topic says. */
export function chordText(chord: string): string {
  if (!chord) return 'unbound';
  return chord.split('+').map((p) => KEY_WORD[p] ?? (p.length === 1 ? p.toUpperCase() : p)).join('+');
}

const DEFAULT = new Map(KEY_ACTIONS.map((a) => [a.id as string, a.defaultChord]));

/** A topic body in GitHub's Markdown: shortcuts as keys, links to other
 *  topics as links within the page, headings one level under the topic. */
export function bodyForGuide(body: string): string {
  return body
    .replace(/\[\[([a-zA-Z_.]+)\]\]/g, (_, id: string) => `<kbd>${chordText(DEFAULT.get(id) ?? '')}</kbd>`)
    .replace(/\]\(help:([a-z0-9-]+)\)/g, '](#$1)')
    .replace(/^(\s*)### /gm, '$1##### ')
    .replace(/^(\s*)## /gm, '$1#### ');
}

export function renderGuide(topics: HelpTopic[]): string {
  const out: string[] = [];
  out.push('<!-- Generated from the in-app user guide (src/help) by `npm run docs:guide`.');
  out.push('     Edit the topics there; this file is rewritten from them. -->');
  out.push('');
  out.push('# PointCloudLabeler user guide');
  out.push('');
  out.push('This is the guide PointCloudLabeler shows under **Help → User Guide**, with the');
  out.push('<kbd>Shift+?</kbd> key, and behind the **?** in the title bar of every panel. For a');
  out.push('first walk through a plot from import to biomass, see the');
  out.push('[tutorial](TUTORIAL.md); for the command line, the HTTP API and the MCP server,');
  out.push('[HEADLESS.md](HEADLESS.md) and the generated [operation reference](OPERATIONS.md).');
  out.push('');
  out.push('![The user guide inside PointCloudLabeler: chapters on the left, a workflow page with its table of tools on the right](images/user-guide.png)');
  out.push('');
  out.push('## Contents');
  out.push('');
  for (const g of HELP_GROUPS) {
    const ts = topics.filter((t) => t.group === g.id);
    if (ts.length === 0) continue;
    out.push(`- **${g.title}**`);
    for (const t of ts) out.push(`  - [${t.title}](#${t.id}) — ${t.summary}`);
  }
  out.push('');
  const byId = new Map(topics.map((t) => [t.id, t]));
  for (const g of HELP_GROUPS) {
    const ts = topics.filter((t) => t.group === g.id);
    if (ts.length === 0) continue;
    out.push(`## ${g.title}`);
    out.push('');
    for (const t of ts) {
      out.push(`<a id="${t.id}"></a>`);
      out.push('');
      out.push(`### ${t.title}`);
      out.push('');
      out.push(`*${t.summary}*`);
      out.push('');
      out.push(bodyForGuide(t.body.trim()));
      out.push('');
      const rel = (t.related ?? []).map((id) => byId.get(id)).filter((r): r is HelpTopic => !!r);
      if (rel.length) {
        out.push(`See also: ${rel.map((r) => `[${r.title}](#${r.id})`).join(' · ')}`);
        out.push('');
      }
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
