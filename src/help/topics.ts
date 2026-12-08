// Every topic of the user guide, in reading order, and how to find one.

import { HELP_GROUPS, type HelpTopic } from './types';
import { inlineText, parseBlocks } from './markdown';
import { TOPICS as START } from './content/start';
import { TOPICS as VIEW_EDIT } from './content/panelsViewEdit';
import { TOPICS as MEASURE } from './content/panelsMeasure';
import { TOPICS as ANALYSE } from './content/panelsAnalyse';
import { TOPICS as COMPARE } from './content/panelsCompare';
import { TOPICS as MODULES } from './content/modules';
import { TOPICS as WORKFLOWS } from './content/workflows';
import { TOPICS as REFERENCE } from './content/reference';
import { TOPICS as TROUBLE } from './content/troubleshooting';

const GROUP_ORDER: Record<string, number> = Object.fromEntries(HELP_GROUPS.map((g, i) => [g.id, i]));

/** All topics, grouped in the guide's chapter order (stable within a
 *  chapter: the order the content files list them). */
export const ALL_TOPICS: HelpTopic[] = [
  ...START, ...VIEW_EDIT, ...MEASURE, ...ANALYSE, ...COMPARE, ...MODULES, ...WORKFLOWS, ...REFERENCE, ...TROUBLE,
].map((t, i) => ({ t, i }))
  .sort((a, b) => (GROUP_ORDER[a.t.group] - GROUP_ORDER[b.t.group]) || (a.i - b.i))
  .map(({ t }) => t);

const BY_ID = new Map(ALL_TOPICS.map((t) => [t.id, t]));

export function topicById(id: string | null | undefined): HelpTopic | null {
  return id ? BY_ID.get(id) ?? null : null;
}

/** The topic a panel's "?" opens. */
export function topicForPanel(panel: string): HelpTopic | null {
  return ALL_TOPICS.find((t) => t.panel === panel) ?? null;
}

/** A topic's plain text, for search. */
function plain(t: HelpTopic): string {
  const parts: string[] = [];
  for (const b of parseBlocks(t.body)) {
    if (b.t === 'h' || b.t === 'p' || b.t === 'tip') parts.push(inlineText(b.c));
    else if (b.t === 'ul' || b.t === 'ol') b.items.forEach((it) => parts.push(inlineText(it)));
    else if (b.t === 'table') { b.head.forEach((c) => parts.push(inlineText(c))); b.rows.forEach((r) => r.forEach((c) => parts.push(inlineText(c)))); }
  }
  return parts.join(' ');
}

const TEXT = new Map(ALL_TOPICS.map((t) => [t.id, plain(t).toLowerCase()]));

export interface SearchHit { topic: HelpTopic; score: number; excerpt: string }

/** Topics matching every word of `query`: the title counts most, then
 *  the keywords and the summary, then the text. */
export function searchTopics(query: string, topics: HelpTopic[] = ALL_TOPICS): SearchHit[] {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [];
  const hits: SearchHit[] = [];
  for (const t of topics) {
    const title = t.title.toLowerCase();
    const meta = `${t.summary} ${(t.keywords ?? []).join(' ')} ${t.id}`.toLowerCase();
    const text = TEXT.get(t.id) ?? plain(t).toLowerCase();
    let score = 0;
    let all = true;
    for (const w of words) {
      const s = (title.includes(w) ? 10 : 0) + (meta.includes(w) ? 4 : 0) + (text.includes(w) ? 1 : 0);
      if (s === 0) { all = false; break; }
      score += s;
    }
    if (!all) continue;
    const at = text.indexOf(words[0]);
    const excerpt = at < 0 ? t.summary : `${at > 40 ? '…' : ''}${text.slice(Math.max(0, at - 40), at + 80).trim()}…`;
    hits.push({ topic: t, score, excerpt });
  }
  return hits.sort((a, b) => b.score - a.score || a.topic.title.localeCompare(b.topic.title));
}
