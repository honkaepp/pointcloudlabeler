// The small Markdown the user guide is written in, parsed into blocks
// and inline runs. Small on purpose: what a topic needs and nothing a
// renderer could get wrong — no HTML passes through, so a topic can
// never inject markup into the application.
//
// Blocks:  ## heading · ### subheading · paragraphs (blank-line separated)
//          - bullet list · 1. numbered list · | table | rows | · > a tip
// Inline:  **bold** · *italic* · `code` · [text](https://…)
//          [text](help:topic-id) · [[action.id]] (a keyboard shortcut)

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'bold'; c: Inline[] }
  | { t: 'italic'; c: Inline[] }
  | { t: 'code'; v: string }
  | { t: 'link'; href: string; c: Inline[] }
  | { t: 'key'; action: string };

export type Block =
  | { t: 'h'; level: 2 | 3; c: Inline[] }
  | { t: 'p'; c: Inline[] }
  | { t: 'ul'; items: Inline[][] }
  | { t: 'ol'; items: Inline[][] }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] }
  | { t: 'tip'; c: Inline[] };

const INLINE = /\[\[([a-zA-Z_.]+)\]\]|`([^`]+)`|\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of s.matchAll(INLINE)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ t: 'text', v: s.slice(last, i) });
    if (m[1] !== undefined) out.push({ t: 'key', action: m[1] });
    else if (m[2] !== undefined) out.push({ t: 'code', v: m[2] });
    else if (m[3] !== undefined) out.push({ t: 'bold', c: parseInline(m[3]) });
    else if (m[4] !== undefined) out.push({ t: 'italic', c: parseInline(m[4]) });
    else if (m[5] !== undefined) out.push({ t: 'link', href: m[6], c: parseInline(m[5]) });
    last = i + m[0].length;
  }
  if (last < s.length) out.push({ t: 'text', v: s.slice(last) });
  return out;
}

const cells = (line: string) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => parseInline(c.trim()));
const isRule = (line: string) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line.trim());

export function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ t: 'p', c: parseInline(para.join(' ')) });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) { flush(); continue; }
    const h = /^(#{2,3})\s+(.*)$/.exec(trimmed);
    if (h) { flush(); out.push({ t: 'h', level: h[1].length as 2 | 3, c: parseInline(h[2]) }); continue; }
    if (/^>\s?/.test(trimmed)) {
      flush();
      const tip: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) tip.push(lines[i++].trim().replace(/^>\s?/, ''));
      i--;
      out.push({ t: 'tip', c: parseInline(tip.join(' ')) });
      continue;
    }
    const bullet = /^[-*]\s+/;
    const num = /^\d+[.)]\s+/;
    if (bullet.test(trimmed) || num.test(trimmed)) {
      flush();
      const ordered = num.test(trimmed);
      const re = ordered ? num : bullet;
      const items: string[] = [];
      while (i < lines.length) {
        const l = lines[i].trim();
        if (re.test(l)) items.push(l.replace(re, ''));
        else if (l && /^\s{2,}/.test(lines[i]) && items.length) items[items.length - 1] += ' ' + l; // continuation
        else break;
        i++;
      }
      i--;
      out.push(ordered ? { t: 'ol', items: items.map(parseInline) } : { t: 'ul', items: items.map(parseInline) });
      continue;
    }
    if (trimmed.startsWith('|') && i + 1 < lines.length && isRule(lines[i + 1])) {
      flush();
      const head = cells(trimmed);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(cells(lines[i++]));
      i--;
      out.push({ t: 'table', head, rows });
      continue;
    }
    para.push(trimmed);
  }
  flush();
  return out;
}

/** The plain text of inline runs (search, titles). */
export function inlineText(c: Inline[], key: (action: string) => string = (a) => a): string {
  return c.map((n) => {
    switch (n.t) {
      case 'text': case 'code': return n.v;
      case 'key': return key(n.action);
      default: return inlineText(n.c, key);
    }
  }).join('');
}

/** Every `[[action]]` and `help:` link in a body, for the tests. */
export function references(src: string): { actions: string[]; topics: string[] } {
  const actions: string[] = [];
  const topics: string[] = [];
  const walk = (c: Inline[]) => c.forEach((n) => {
    if (n.t === 'key') actions.push(n.action);
    else if (n.t === 'link') { if (n.href.startsWith('help:')) topics.push(n.href.slice(5)); walk(n.c); }
    else if (n.t === 'bold' || n.t === 'italic') walk(n.c);
  });
  for (const b of parseBlocks(src)) {
    if (b.t === 'h' || b.t === 'p' || b.t === 'tip') walk(b.c);
    else if (b.t === 'ul' || b.t === 'ol') b.items.forEach(walk);
    else if (b.t === 'table') { b.head.forEach(walk); b.rows.forEach((r) => r.forEach(walk)); }
  }
  return { actions, topics };
}
