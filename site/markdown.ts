// The Markdown the documentation site is written in, rendered to HTML.
//
// Two kinds of source go through it: the topics of the in-app user guide
// (src/help — a small Markdown with no HTML in it, see markdown.ts there)
// and the repository's own documents (docs/TUTORIAL.md, docs/HEADLESS.md,
// docs/OPERATIONS.md — GitHub's Markdown: fenced code, `<kbd>`, images).
// Small on purpose, like the guide's renderer: what these files use and
// nothing more.

export interface Heading { level: number; id: string; text: string }

export interface RenderOptions {
  /** Rewrites a link target (help:topic → its page, a docs/ path → the
   *  page made of that document). Returning null leaves it as it is. */
  link?: (href: string) => string | null;
  /** Rewrites an image source. */
  image?: (src: string) => string;
  /** Lets the few inline tags the repository's documents use through
   *  (`<kbd>`, `<br>`, `<sub>`, `<sup>`, `<a id>`). Off for the guide's
   *  topics, which never carry HTML. */
  allowHtml?: boolean;
  /** Heading levels to give ids and list in `headings` (2 and 3). */
  tocLevels?: number[];
  /** Turns a level-2/3 `> ` block into a tip box (the guide's tips). */
  tips?: boolean;
}

export interface Rendered { html: string; headings: Heading[] }

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** A heading's id: lower case, words joined by hyphens. */
export function slug(text: string): string {
  return text.toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/g, '')
    .replace(/[`*_[\]()]/g, '')
    .replace(/[^a-z0-9\u00c0-\u024f]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';
}

const SAFE_TAG = /^<\/?(kbd|br|sub|sup|b|i|em|strong|code)\s*\/?>|^<a id="[A-Za-z0-9_-]+"><\/a>/;

/** One line (or a paragraph's lines joined) as HTML. */
export function renderInline(s: string, o: RenderOptions = {}): string {
  let out = '';
  let i = 0;
  const n = s.length;
  while (i < n) {
    const c = s[i];
    // code span
    if (c === '`') {
      let ticks = 1;
      while (s[i + ticks] === '`') ticks++;
      const fence = '`'.repeat(ticks);
      const end = s.indexOf(fence, i + ticks);
      if (end > 0) {
        out += `<code>${escapeHtml(s.slice(i + ticks, end).trim())}</code>`;
        i = end + ticks;
        continue;
      }
    }
    // backslash escape
    if (c === '\\' && i + 1 < n && /[\\`*_[\]()#+\-.!|<>]/.test(s[i + 1])) {
      out += escapeHtml(s[i + 1]);
      i += 2;
      continue;
    }
    // inline HTML the documents use
    if (c === '<') {
      const rest = s.slice(i);
      const auto = /^<(https?:\/\/[^>\s]+)>/.exec(rest);
      if (auto) {
        out += `<a href="${escapeHtml(auto[1])}">${escapeHtml(auto[1])}</a>`;
        i += auto[0].length;
        continue;
      }
      if (o.allowHtml) {
        const tag = SAFE_TAG.exec(rest);
        if (tag) { out += tag[0]; i += tag[0].length; continue; }
      }
    }
    // image / link
    if ((c === '!' && s[i + 1] === '[') || c === '[') {
      const isImg = c === '!';
      const open = isImg ? i + 1 : i;
      const close = matching(s, open, '[', ']');
      if (close > 0 && s[close + 1] === '(') {
        const pclose = matching(s, close + 1, '(', ')');
        if (pclose > 0) {
          const text = s.slice(open + 1, close);
          const target = s.slice(close + 2, pclose).trim().split(/\s+/)[0];
          if (isImg) {
            const src = o.image ? o.image(target) : target;
            out += `<img src="${escapeHtml(src)}" alt="${escapeHtml(stripMarks(text))}" loading="lazy">`;
          } else {
            const href = (o.link && o.link(target)) ?? target;
            const ext = /^https?:/.test(href);
            out += `<a href="${escapeHtml(href)}"${ext ? ' rel="noopener"' : ''}>${renderInline(text, o)}</a>`;
          }
          i = pclose + 1;
          continue;
        }
      }
    }
    // bold, italic
    if (c === '*' || c === '_') {
      const dbl = s[i + 1] === c;
      const mark = dbl ? c + c : c;
      const startOk = s[i + mark.length] !== undefined && !/\s/.test(s[i + mark.length]);
      const prev = i > 0 ? s[i - 1] : ' ';
      const wordInside = c === '_' && /[A-Za-z0-9]/.test(prev);
      if (startOk && !wordInside) {
        const end = findClose(s, i + mark.length, mark);
        if (end > 0) {
          const inner = renderInline(s.slice(i + mark.length, end), o);
          out += dbl ? `<strong>${inner}</strong>` : `<em>${inner}</em>`;
          i = end + mark.length;
          continue;
        }
      }
    }
    out += escapeHtml(c);
    i++;
  }
  return out;
}

function matching(s: string, at: number, open: string, close: string): number {
  let depth = 0;
  for (let k = at; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === '`') { const e = s.indexOf('`', k + 1); if (e > 0) { k = e; continue; } }
    if (s[k] === open) depth++;
    else if (s[k] === close) { depth--; if (depth === 0) return k; }
  }
  return -1;
}

function findClose(s: string, from: number, mark: string): number {
  for (let k = from; k < s.length; k++) {
    if (s[k] === '`') { const e = s.indexOf('`', k + 1); if (e > 0) { k = e; continue; } }
    if (s.startsWith(mark, k) && !/\s/.test(s[k - 1])) {
      // `**` closes a bold, not an italic followed by another
      if (mark.length === 1 && s[k + 1] === mark && s[k - 1] !== mark) { k++; continue; }
      if (mark === '_' && /[A-Za-z0-9]/.test(s[k + 1] ?? '')) continue;
      return k;
    }
  }
  return -1;
}

function stripMarks(s: string): string {
  return s.replace(/[*_`]/g, '');
}

const isRule = (line: string) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line.trim());
const cells = (line: string) => {
  const t = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const out: string[] = [];
  let cur = '';
  let inCode = false;
  for (let k = 0; k < t.length; k++) {
    const ch = t[k];
    if (ch === '`') inCode = !inCode;
    if (ch === '\\' && t[k + 1] === '|') { cur += '|'; k++; continue; }
    if (ch === '|' && !inCode) { out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
};
const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const indentOf = (l: string) => /^\s*/.exec(l)![0].replace(/\t/g, '    ').length;

/** A document (or a guide topic's body) as HTML, with its headings. */
export function renderMarkdown(src: string, o: RenderOptions = {}): Rendered {
  const headings: Heading[] = [];
  const used = new Map<string, number>();
  const toc = o.tocLevels ?? [2, 3];
  const html = blocks(src.replace(/\r\n/g, '\n').split('\n'), o, headings, used, toc);
  return { html, headings };
}

function blocks(lines: string[], o: RenderOptions, headings: Heading[], used: Map<string, number>, toc: number[]): string {
  const out: string[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push(`<p>${renderInline(para.join(' ').trim(), o)}</p>`);
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (!t) { flush(); continue; }
    // fenced code
    const fence = /^(```+|~~~+)\s*([\w+-]*)/.exec(t);
    if (fence) {
      flush();
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      const lang = fence[2] ? ` class="language-${escapeHtml(fence[2])}"` : '';
      out.push(`<pre><code${lang}>${escapeHtml(dedent(body).join('\n'))}</code></pre>`);
      continue;
    }
    // heading
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(t);
    if (h) {
      flush();
      const level = h[1].length;
      const inner = renderInline(h[2], o);
      if (toc.includes(level)) {
        let id = slug(h[2]);
        const k = used.get(id) ?? 0;
        used.set(id, k + 1);
        if (k > 0) id = `${id}-${k + 1}`;
        headings.push({ level, id, text: stripTags(inner) });
        out.push(`<h${level} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true">#</a>${inner}</h${level}>`);
      } else {
        out.push(`<h${level}>${inner}</h${level}>`);
      }
      continue;
    }
    // an html line the documents carry (an anchor)
    if (o.allowHtml && /^<a id="[A-Za-z0-9_-]+"><\/a>$/.test(t)) { flush(); out.push(t); continue; }
    // block quote / tip
    if (/^>\s?/.test(t)) {
      flush();
      const q: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) q.push(lines[i++].trim().replace(/^>\s?/, ''));
      i--;
      const inner = blocks(q, o, [], used, []);
      out.push(o.tips ? `<aside class="tip">${inner}</aside>` : `<blockquote>${inner}</blockquote>`);
      continue;
    }
    // table
    if (t.startsWith('|') && i + 1 < lines.length && isRule(lines[i + 1])) {
      flush();
      const head = cells(t);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(cells(lines[i++]));
      i--;
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${renderInline(c, o)}</th>`).join('')}</tr></thead><tbody>${
        rows.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c, o)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    // list
    const m = LIST.exec(line);
    if (m && !(para.length && /^\d+[.)]$/.test(m[2]) && m[2] !== '1.' && m[2] !== '1)')) {
      flush();
      const base = indentOf(line);
      const ordered = /\d/.test(m[2]);
      const items: string[][] = [];
      while (i < lines.length) {
        const l = lines[i];
        const lm = LIST.exec(l);
        if (lm && indentOf(l) === base && /\d/.test(lm[2]) === ordered) { items.push([lm[3]]); i++; continue; }
        if (!l.trim()) {
          // a blank line ends the list unless the next line goes on with it
          const next = lines[i + 1];
          if (next !== undefined && (indentOf(next) > base || (LIST.test(next) && indentOf(next) === base && /\d/.test(LIST.exec(next)![2]) === ordered))) {
            items[items.length - 1].push(''); i++; continue;
          }
          break;
        }
        if (indentOf(l) > base) { items[items.length - 1].push(l.slice(Math.min(indentOf(l), base + 2))); i++; continue; }
        // a lazy continuation of the item's paragraph
        if (!LIST.test(l) && !/^(#|>|\||```)/.test(l.trim())) { items[items.length - 1].push(l.trim()); i++; continue; }
        break;
      }
      i--;
      const tag = ordered ? 'ol' : 'ul';
      const start = ordered && /^\d+/.exec(m[2]) && Number(/^\d+/.exec(m[2])![0]) !== 1 ? ` start="${Number(/^\d+/.exec(m[2])![0])}"` : '';
      out.push(`<${tag}${start}>${items.map((it) => {
        const nested = it.length > 1 && it.slice(1).some((x) => LIST.test(x) || x.trim().startsWith('```') || x === '');
        if (!nested) return `<li>${renderInline(it.join(' ').trim(), o)}</li>`;
        const inner = blocks(it, o, [], used, []);
        // a single paragraph stays inline
        return `<li>${inner.replace(/^<p>([\s\S]*?)<\/p>/, '$1')}</li>`;
      }).join('')}</${tag}>`);
      continue;
    }
    // horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { flush(); out.push('<hr>'); continue; }
    para.push(t);
  }
  flush();
  return out.join('\n');
}

function dedent(lines: string[]): string[] {
  const ind = Math.min(...lines.filter((l) => l.trim()).map(indentOf), 99);
  return lines.map((l) => l.slice(Math.min(ind, indentOf(l))));
}

export function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
}
