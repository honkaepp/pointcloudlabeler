// The documentation site, written as static HTML from what the
// repository already holds, so it cannot say anything the application
// does not:
//
//   - the topics of the in-app user guide (src/help) — every panel, tab
//     and workflow, the same text the Help centre shows;
//   - docs/TUTORIAL.md and docs/HEADLESS.md, as articles;
//   - docs/OPERATIONS.md, the generated operation reference, as the
//     command line's pages;
//   - site/examples/*.json and their images: each feature run on the Evo
//     demo plot, what it found, and the same on the command line with its
//     real output (made by site/examples/run.ts).
//
//     npm run site:build        → site-dist/  (open site-dist/index.html)
//
// Every link is relative, so the pages work from a folder, a file:// URL
// or a GitHub Pages project path alike.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_TOPICS } from '../src/help/topics';
import { HELP_GROUPS, type HelpTopic } from '../src/help/types';
import { chordText } from '../src/help/guide';
import { KEY_ACTIONS } from '../src/state/keybindings';
import { escapeHtml, renderInline, renderMarkdown, slug, stripTags, type Heading } from './markdown';
import { exampleTitle, loadExamples, renderExample, type Example } from './examples';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'site-dist');
const REPO = 'https://github.com/honkaepp/pointcloudlabeler';
const VERSION: string = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const CONCEPT_DOI = /^doi:\s*(\S+)/m.exec(readFileSync(join(ROOT, 'CITATION.cff'), 'utf8'))?.[1] ?? '';
const DEFAULT_KEY = new Map(KEY_ACTIONS.map((a) => [a.id as string, a.defaultChord]));

// ---------------------------------------------------------------- pages

type Section = 'home' | 'get-started' | 'reference' | 'articles' | 'cli' | 'troubleshooting';

interface Page {
  path: string;            // site-relative, e.g. reference/ground.html
  section: Section;
  title: string;
  description: string;
  /** The page's body HTML (written with links relative to the page). */
  body: () => string;
  headings: Heading[];
  /** For search. */
  text: string;
  keywords?: string[];
}

const SECTIONS: Array<{ id: Section; title: string; path: string }> = [
  { id: 'get-started', title: 'Get started', path: 'get-started/index.html' },
  { id: 'reference', title: 'Reference', path: 'reference/index.html' },
  { id: 'articles', title: 'Articles', path: 'articles/index.html' },
  { id: 'cli', title: 'Command line', path: 'cli/index.html' },
  { id: 'troubleshooting', title: 'Troubleshooting', path: 'troubleshooting/index.html' },
];

/** Where a guide topic lives on the site. */
export function topicPath(t: HelpTopic): string {
  switch (t.group) {
    case 'start': case 'editor': return `get-started/${t.id}.html`;
    case 'workflows': return `articles/${t.id}.html`;
    case 'troubleshooting': return `troubleshooting/${t.id}.html`;
    default: return `reference/${t.id}.html`;
  }
}
function sectionOf(t: HelpTopic): Section {
  return topicPath(t).split('/')[0] as Section;
}

const TOPIC_BY_ID = new Map(ALL_TOPICS.map((t) => [t.id, t]));

/** A link from `from` to the site path `to`. */
function rel(from: string, to: string): string {
  const r = relative(dirname(from), to).replace(/\\/g, '/');
  return r || to.split('/').pop()!;
}

/** Link targets the sources use, as site links from `from`. */
function linker(from: string, opsPages: Map<string, string>) {
  return (href: string): string | null => {
    const help = /^help:([a-z0-9-]+)(#.*)?$/.exec(href);
    if (help) {
      const t = TOPIC_BY_ID.get(help[1]);
      return t ? rel(from, topicPath(t)) + (help[2] ?? '') : null;
    }
    if (href.startsWith('#')) {
      // the guide's in-page links are topic ids
      const t = TOPIC_BY_ID.get(href.slice(1));
      if (t) return rel(from, topicPath(t));
      return href;
    }
    const doc = /^(?:\.\.\/)?(?:docs\/)?(TUTORIAL|HEADLESS|OPERATIONS|USER-GUIDE)\.md(#.*)?$/.exec(href);
    if (doc) {
      const map: Record<string, string> = { TUTORIAL: 'articles/tutorial.html', HEADLESS: 'articles/headless.html', OPERATIONS: 'cli/index.html', 'USER-GUIDE': 'reference/index.html' };
      let anchor = doc[2] ?? '';
      if (doc[1] === 'USER-GUIDE' && anchor) {
        const t = TOPIC_BY_ID.get(anchor.slice(1));
        if (t) return rel(from, topicPath(t));
        anchor = '';
      }
      if (doc[1] === 'OPERATIONS' && anchor) {
        const op = opsPages.get(anchor.slice(1));
        if (op) return rel(from, op);
      }
      return rel(from, map[doc[1]]) + anchor;
    }
    const repoFile = /^(?:\.\.\/)?([A-Za-z0-9_./-]+\.(md|cff|txt|toml|json))(#.*)?$/.exec(href);
    if (repoFile && !/^https?:/.test(href)) return `${REPO}/blob/main/${repoFile[1].replace(/^\.\//, '')}${repoFile[3] ?? ''}`;
    return null;
  };
}

/** A guide topic body: its shortcuts as keys. */
function topicSource(body: string): string {
  return body.replace(/\[\[([a-zA-Z_.]+)\]\]/g, (_, id: string) => {
    const chord = chordText(DEFAULT_KEY.get(id) ?? '');
    return chord.split('+').map((k) => `<kbd>${k}</kbd>`).join('+');
  });
}

// ---------------------------------------------------- operation reference

interface OpGroup { name: string; intro: string; ops: Array<{ id: string; md: string }> }

/** docs/OPERATIONS.md, by group (a group named twice is one group). */
export function parseOperations(md: string): { intro: string; groups: OpGroup[] } {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const intro: string[] = [];
  const groups = new Map<string, OpGroup>();
  let g: OpGroup | null = null;
  let op: { id: string; md: string } | null = null;
  for (const line of lines) {
    if (line.startsWith('# ')) continue;
    if (line.startsWith('<!--')) continue;
    const gm = /^## (.+)$/.exec(line);
    if (gm) {
      const name = gm[1].trim();
      g = groups.get(name) ?? { name, intro: '', ops: [] };
      groups.set(name, g);
      op = null;
      continue;
    }
    const om = /^### `([^`]+)`/.exec(line);
    if (om && g) {
      op = { id: om[1], md: '' };
      g.ops.push(op);
      continue;
    }
    if (op) op.md += line + '\n';
    else if (g) g.intro += line + '\n';
    else intro.push(line);
  }
  return { intro: intro.join('\n').trim(), groups: [...groups.values()] };
}

// ------------------------------------------------------------- template

function layout(page: Page, pages: Page[]): string {
  const p = page.path;
  const nav = SECTIONS.map((s) => `<a href="${rel(p, s.path)}"${page.section === s.id ? ' aria-current="page"' : ''}>${s.title}</a>`).join('');
  const side = sidebar(page, pages);
  const toc = page.headings.filter((h) => h.level <= 3).length > 1
    ? `<nav class="toc" aria-label="On this page"><div class="toc-title">On this page</div>${page.headings.filter((h) => h.level <= 3)
      .map((h) => `<a class="l${h.level}" href="#${h.id}">${escapeHtml(h.text)}</a>`).join('')}</nav>`
    : '<nav class="toc"></nav>';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(page.title)}${page.section === 'home' ? '' : ' · PointCloudLabeler'}</title>
<meta name="description" content="${escapeHtml(page.description)}">
<link rel="icon" href="${rel(p, 'assets/icon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="${rel(p, 'assets/style.css')}">
<script defer src="${rel(p, 'assets/site.js')}" data-root="${rel(p, 'index.html').replace(/index\.html$/, '')}"></script>
</head>
<body class="${page.section}">
<header class="top">
  <a class="brand" href="${rel(p, 'index.html')}"><img src="${rel(p, 'assets/icon.svg')}" alt="" width="26" height="26"><span>PointCloudLabeler</span><span class="ver">${VERSION}</span></a>
  <button class="menu" aria-label="Menu" aria-expanded="false">☰</button>
  <nav class="sections">${nav}</nav>
  <div class="search"><input type="search" placeholder="Search the documentation" aria-label="Search" autocomplete="off"><div class="results" hidden></div></div>
  <a class="gh" href="${REPO}" aria-label="Source on GitHub" title="Source on GitHub">${GITHUB_SVG}</a>
</header>
<div class="page${side ? '' : ' wide'}">
${side ? `<nav class="side" aria-label="${escapeHtml(SECTIONS.find((s) => s.id === page.section)?.title ?? '')}">${side}</nav>` : ''}
<main>
${page.body()}
</main>
${page.section === 'home' ? '' : toc}
</div>
<footer>
  <div>PointCloudLabeler ${VERSION} · <a href="${REPO}">GitHub</a> · <a href="${REPO}/releases/latest">Download</a>${CONCEPT_DOI ? ` · <a href="https://doi.org/${CONCEPT_DOI}">doi:${CONCEPT_DOI}</a>` : ''}</div>
  <div>Software GPL-3.0-or-later · documentation CC BY 4.0. This site is written from the application's own user guide and operation catalogue.</div>
</footer>
</body>
</html>
`;
}

function sidebar(page: Page, pages: Page[]): string {
  const p = page.path;
  const link = (q: Page) => `<a href="${rel(p, q.path)}"${q.path === p ? ' aria-current="page"' : ''}>${escapeHtml(q.title)}</a>`;
  if (page.section === 'home') return '';
  if (page.section === 'reference') {
    const groups = HELP_GROUPS.filter((g) => ['view', 'edit', 'measure', 'analyse', 'compare', 'modules', 'reference'].includes(g.id));
    return [`<a href="${rel(p, 'reference/index.html')}"${p === 'reference/index.html' ? ' aria-current="page"' : ''}>All features</a>`,
      ...groups.map((g) => `<div class="side-group">${escapeHtml(groupTitle(g.id))}</div>${
        pages.filter((q) => q.section === 'reference' && TOPIC_BY_ID.get(q.path.split('/')[1].replace('.html', ''))?.group === g.id).map(link).join('')}`)].join('');
  }
  if (page.section === 'cli') {
    return pages.filter((q) => q.section === 'cli').map(link).join('');
  }
  const mine = pages.filter((q) => q.section === page.section);
  return mine.map(link).join('');
}

function groupTitle(g: string): string {
  return ({
    view: 'View', edit: 'Edit', measure: 'Measure', analyse: 'Analyse', compare: 'Compare two clouds',
    modules: 'The tabs', reference: 'Background',
  } as Record<string, string>)[g] ?? g;
}

const GITHUB_SVG = '<svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';

// ---------------------------------------------------------------- build

export function buildSite(out = OUT): { pages: number } {
  const examples = loadExamples(join(ROOT, 'site/examples'));
  const ops = parseOperations(readFileSync(join(ROOT, 'docs/OPERATIONS.md'), 'utf8'));
  const opsPages = new Map<string, string>();
  for (const g of ops.groups) for (const o of g.ops) opsPages.set(slug(o.id), `cli/${slug(g.name)}.html#${slug(o.id)}`);

  const pages: Page[] = [];

  // guide topics
  for (const t of ALL_TOPICS) {
    const path = topicPath(t);
    const r = renderMarkdown(topicSource(t.body), { link: linker(path, opsPages), tips: true, allowHtml: true });
    const ex = examples.get(t.id);
    // the example section, when it holds more than the picture that heads the page
    const section = !!ex && (!!ex.intro || !!ex.results?.length || !!ex.cli?.length || (ex.images?.length ?? 0) > 1);
    const headings = [...r.headings];
    if (section) headings.push({ level: 2, id: 'example', text: exampleTitle(ex!) });
    const related = (t.related ?? []).map((id) => TOPIC_BY_ID.get(id)).filter((x): x is HelpTopic => !!x);
    pages.push({
      path, section: sectionOf(t), title: t.title, description: t.summary, headings, keywords: t.keywords,
      text: searchText(r.html),
      body: () => [
        `<div class="kicker">${escapeHtml(groupLabel(t))}</div>`,
        `<h1>${escapeHtml(t.title)}</h1>`,
        `<p class="lead">${renderInline(t.summary)}</p>`,
        ex ? heroFigure(ex, path, section) : '',
        t.panel ? `<p class="where">In the application: the <strong>${escapeHtml(t.title)}</strong> panel, opened from the activity bar on the left of the Editor; its <strong>?</strong> opens this page's text there.</p>` : '',
        `<div class="prose">${r.html}</div>`,
        section ? renderExample(ex!, path, { link: linker(path, opsPages), heroShown: !!ex!.images?.length }) : '',
        related.length ? `<div class="related"><h2>See also</h2><ul>${related.map((x) => `<li><a href="${rel(path, topicPath(x))}">${escapeHtml(x.title)}</a> — ${renderInline(x.summary)}</li>`).join('')}</ul></div>` : '',
      ].join('\n'),
    });
  }

  // articles from docs/
  for (const [file, path, title, desc] of [
    ['docs/TUTORIAL.md', 'articles/tutorial.html', 'Tutorial: from raw LAZ to per-tree biomass', 'The whole workflow on the Evo demo plot: import, ground, trees, review, QSM and biomass.'],
    ['docs/HEADLESS.md', 'articles/headless.html', 'Without the window: command line, API and MCP', 'Running PointCloudLabeler from scripts: the command line, the console interface, the HTTP API and the MCP server.'],
  ] as const) {
    const md = readFileSync(join(ROOT, file), 'utf8').replace(/^# .*\n/, '');
    const r = renderMarkdown(md, { link: linker(path, opsPages), allowHtml: true, image: (src) => imageFromDocs(src, path) });
    pages.push({
      path, section: 'articles', title, description: desc, headings: r.headings, text: searchText(r.html),
      body: () => `<div class="kicker">Article</div><h1>${escapeHtml(title)}</h1><p class="lead">${escapeHtml(desc)}</p><div class="prose">${r.html}</div>`,
    });
  }

  // command line
  for (const g of ops.groups) {
    const path = `cli/${slug(g.name)}.html`;
    const parts: string[] = [];
    const headings: Heading[] = [];
    if (g.intro.trim()) parts.push(renderMarkdown(g.intro, { link: linker(path, opsPages), allowHtml: true }).html);
    for (const o of g.ops) {
      const id = slug(o.id);
      headings.push({ level: 2, id, text: o.id });
      const r = renderMarkdown(o.md, { link: linker(path, opsPages), allowHtml: true, tocLevels: [] });
      const ex = examples.get(`op:${o.id}`);
      parts.push(`<section class="op"><h2 id="${id}"><a class="anchor" href="#${id}" aria-hidden="true">#</a><code>${escapeHtml(o.id)}</code></h2>${r.html}${ex ? renderExample(ex, path, { link: linker(path, opsPages), inline: true }) : ''}</section>`);
    }
    pages.push({
      path, section: 'cli', title: `${g.name} operations`, description: `The ${g.name} operations: ${g.ops.map((o) => o.id).join(', ')}.`,
      headings, text: g.ops.map((o) => `${o.id} ${o.md}`).join(' '),
      body: () => `<div class="kicker">Command line</div><h1><code>${escapeHtml(g.name)}</code> operations</h1>${parts.join('\n')}`,
    });
  }

  // section indexes
  pages.push(indexPage('get-started/index.html', 'get-started', 'Get started', 'Install, open a plot and find your way round the editor.',
    ALL_TOPICS.filter((t) => t.group === 'start' || t.group === 'editor'), examples, [
      { title: 'Tutorial: from raw LAZ to per-tree biomass', path: 'articles/tutorial.html', summary: 'The whole workflow on the Evo demo plot, step by step.' },
    ]));
  pages.push(referenceIndex(examples));
  pages.push(indexPage('articles/index.html', 'articles', 'Articles', 'Whole jobs from start to finish, each tool in the order it is used.',
    ALL_TOPICS.filter((t) => t.group === 'workflows'), examples, [
      { title: 'Tutorial: from raw LAZ to per-tree biomass', path: 'articles/tutorial.html', summary: 'The whole workflow on the Evo demo plot: import, ground, trees, review, QSM and biomass.' },
      { title: 'Without the window: command line, API and MCP', path: 'articles/headless.html', summary: 'Running PointCloudLabeler from scripts and other programs.' },
    ]));
  pages.push(cliIndex(ops));
  pages.push(indexPage('troubleshooting/index.html', 'troubleshooting', 'Troubleshooting', 'When something does not work: what to check, and what the application already does about it.',
    ALL_TOPICS.filter((t) => t.group === 'troubleshooting'), examples, []));
  pages.push(homePage(examples));

  // order pages within a section as the sidebar shows them
  const order = (q: Page) => (q.path.endsWith('index.html') ? -1 : 0);
  pages.sort((a, b) => order(a) - order(b));

  // write
  rmSync(out, { recursive: true, force: true });
  for (const page of pages) {
    const file = join(out, page.path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, layout(page, pages));
  }
  // assets, images, search
  copyDir(join(ROOT, 'site/assets'), join(out, 'assets'));
  copyFileSync(join(ROOT, 'build/icon.svg'), join(out, 'assets/icon.svg'));
  copyDir(join(ROOT, 'docs/images'), join(out, 'images'));
  if (existsSync(join(ROOT, 'site/examples/img'))) copyDir(join(ROOT, 'site/examples/img'), join(out, 'examples'));
  writeFileSync(join(out, 'search.json'), JSON.stringify(pages.map((q) => ({
    t: q.title, u: q.path, s: q.description, k: (q.keywords ?? []).join(' '),
    h: q.headings.map((h) => h.text).join(' · '), x: q.text.replace(/\s+/g, ' ').slice(0, 1500),
  }))));
  writeFileSync(join(out, '.nojekyll'), '');
  return { pages: pages.length };
}

/** A page's words for search: tags become spaces, so the words of two
 *  elements never run together. */
function searchText(html: string): string {
  return stripTags(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function groupLabel(t: HelpTopic): string {
  const g = HELP_GROUPS.find((x) => x.id === t.group)!;
  if (['view', 'edit', 'measure', 'analyse', 'compare'].includes(t.group) && t.panel) return `Editor panel · ${groupTitle(t.group)}`;
  return g.title;
}

function imageFromDocs(src: string, from: string): string {
  const m = /(?:^|\/)images\/([^/]+)$/.exec(src);
  return m ? rel(from, `images/${m[1]}`) : src;
}

function heroFigure(ex: Example, from: string, linkToExample = true): string {
  const img = ex.images?.[0];
  if (!img) return '';
  const pic = `<img src="${escapeHtml(rel(from, `examples/${img.file}`))}" alt="${escapeHtml(img.alt)}" width="${img.width ?? ''}" height="${img.height ?? ''}">`;
  return `<figure class="hero">${linkToExample ? `<a href="#example">${pic}</a>` : pic}<figcaption>${renderInline(img.caption ?? img.alt)}</figcaption></figure>`;
}

function card(from: string, title: string, path: string, summary: string, ex?: Example): string {
  const thumb = ex?.images?.[0];
  return `<a class="card" href="${rel(from, path)}">${thumb ? `<img src="${escapeHtml(rel(from, `examples/${thumb.file}`))}" alt="" loading="lazy">` : ''}<span class="card-title">${escapeHtml(title)}</span><span class="card-text">${stripTags(renderInline(summary))}</span></a>`;
}

function indexPage(path: string, section: Section, title: string, lead: string, topics: HelpTopic[], examples: Map<string, Example>,
  extra: Array<{ title: string; path: string; summary: string }>): Page {
  return {
    path, section, title, description: lead, headings: [], text: lead,
    body: () => `<h1>${escapeHtml(title)}</h1><p class="lead">${escapeHtml(lead)}</p><div class="cards">${[
      ...topics.map((t) => card(path, t.title, topicPath(t), t.summary, examples.get(t.id))),
      ...extra.map((e) => card(path, e.title, e.path, e.summary)),
    ].join('')}</div>`,
  };
}

function referenceIndex(examples: Map<string, Example>): Page {
  const path = 'reference/index.html';
  const groups = ['view', 'edit', 'measure', 'analyse', 'compare', 'modules', 'reference'];
  const headings = groups.map((g) => ({ level: 2, id: g, text: groupTitle(g) }));
  return {
    path, section: 'reference', title: 'Reference', description: 'Every panel and tab of PointCloudLabeler: what it does, each setting, and an example on a real plot.',
    headings, text: 'Every panel and tab',
    body: () => `<h1>Reference</h1><p class="lead">Every panel of the Editor and every tab, in the groups the application puts them in: what each does, each setting with its default, and — where a plot can show it — the feature run on the Evo demo plot, with the same on the command line.</p>${
      groups.map((g) => `<h2 id="${g}"><a class="anchor" href="#${g}" aria-hidden="true">#</a>${escapeHtml(groupTitle(g))}</h2><p class="group-lead">${escapeHtml(GROUP_LEADS[g] ?? '')}</p><div class="ref-list">${
        ALL_TOPICS.filter((t) => t.group === g).map((t) => {
          const ex = examples.get(t.id);
          const img = ex?.images?.[0];
          return `<a class="ref-row" href="${rel(path, topicPath(t))}">${img ? `<img src="${escapeHtml(rel(path, `examples/${img.file}`))}" alt="" loading="lazy">` : '<span class="noimg"></span>'}<span><span class="ref-title">${escapeHtml(t.title)}</span><span class="ref-text">${stripTags(renderInline(t.summary))}</span></span></a>`;
        }).join('')}</div>`).join('')}`,
  };
}

const GROUP_LEADS: Record<string, string> = {
  view: 'Seeing the cloud: colours, filters, layers, views and sections. Nothing here changes the data.',
  edit: 'Selecting and labelling points, the automatic segmentation, the ground, and going through the trees.',
  measure: 'Measuring by hand in the view: distances, heights, stems, taper, the plot boundary.',
  analyse: 'Checks, metrics, plans and reports over the whole plot.',
  compare: 'Two clouds of one plot: putting them on each other, what changed, how the trees grew, carrying labels across.',
  modules: 'The tabs beside the Editor: scanner files, the stand inventory, per-tree metrics and figures for print.',
  reference: 'Keys, file formats, the command line, your data, and the words used.',
};

function cliIndex(ops: { intro: string; groups: OpGroup[] }): Page {
  const path = 'cli/index.html';
  const r = renderMarkdown(ops.intro, { allowHtml: true });
  return {
    path, section: 'cli', title: 'Command line', description: 'Every operation PointCloudLabeler runs without its window: the command line, the HTTP API and the MCP server.',
    headings: [], text: stripTags(r.html),
    body: () => `<h1>Command line</h1><div class="prose">${r.html}</div><p>Installing and starting the command line, the console interface, the HTTP API and the MCP server: <a href="${rel(path, 'articles/headless.html')}">Without the window</a>.</p><div class="cards">${
      ops.groups.map((g) => `<a class="card" href="${rel(path, `cli/${slug(g.name)}.html`)}"><span class="card-title"><code>${escapeHtml(g.name)}</code></span><span class="card-text">${g.ops.map((o) => escapeHtml(o.id.split('.').slice(1).join('.'))).join(' · ')}</span></a>`).join('')}</div>`,
  };
}

function homePage(examples: Map<string, Example>): Page {
  const path = 'index.html';
  const heroEx = examples.get('home');
  const hero = heroEx?.images?.[0];
  const features: Array<[string, string[]]> = [
    ['Find the trees', ['segment', 'ground', 'review', 'tools']],
    ['Measure them', ['stems', 'caliper', 'taper', 'metrics-module']],
    ['Check the work', ['qc', 'pointqc', 'validation', 'rescan']],
    ['Two clouds of one plot', ['tst', 'register', 'm3c2', 'growth']],
    ['For the stand', ['inventory-module', 'density', 'thinning', 'report']],
    ['See and show it', ['display', 'filters', 'viewtools', 'figures-module']],
  ];
  return {
    path, section: 'home', title: 'PointCloudLabeler — tree segmentation, editing and label transfer for forest point clouds',
    description: 'An open-source desktop application for tree-level work on close-range laser scanning point clouds of forest plots.',
    headings: [], text: 'PointCloudLabeler',
    body: () => `<section class="home-hero">
<div class="home-text">
<h1>PointCloudLabeler</h1>
<p class="tagline">Tree segmentation, editing and label transfer for close-range forest point clouds.</p>
<p>A desktop application for tree-level work on terrestrial, mobile, handheld and low-altitude airborne laser scans of forest plots. It streams plots of hundreds of millions of points from disk, finds the trees, lets you correct them on the full data, measures every tree and carries a corrected segmentation to any other cloud of the same plot.</p>
<p class="buttons"><a class="button primary" href="${REPO}/releases/latest">Download ${VERSION}</a><a class="button" href="get-started/index.html">Get started</a><a class="button" href="reference/index.html">Every feature</a></p>
<p class="small">Windows installer and Linux packages (.deb, .rpm); macOS builds from source. Free and open source (GPL-3.0). Everything runs on your computer; nothing is uploaded.</p>
</div>
${hero ? `<figure class="home-figure"><img src="examples/${escapeHtml(hero.file)}" alt="${escapeHtml(hero.alt)}"><figcaption>${renderInline(hero.caption ?? '')}</figcaption></figure>` : ''}
</section>
<section class="features">${features.map(([title, ids]) => `<div class="feature"><h2>${escapeHtml(title)}</h2><ul>${ids.map((id) => TOPIC_BY_ID.get(id)).filter((t): t is HelpTopic => !!t)
  .map((t) => `<li><a href="${topicPath(t)}">${escapeHtml(t.title)}</a> — ${stripTags(renderInline(t.summary))}</li>`).join('')}</ul></div>`).join('')}</section>
<section class="home-more">
<div><h2>Real data in every example</h2><p>The examples on these pages are run on the demo plot published with the software: plot 1001 in Evo, Finland, scanned from the ground in 2021 and from a helicopter in 2023 (<a href="https://doi.org/10.5281/zenodo.22810788">doi:10.5281/zenodo.22810788</a>). Each shows the tool in the application, what it found, and the same operation on the command line with its real output.</p></div>
<div><h2>Cite</h2><p>Honkanen, E., Yrttimaa, T., Kükenbrink, D. and Vastaranta, M. <em>PointCloudLabeler — Tree segmentation, editing and label transfer for close-range forest point clouds.</em> Version ${VERSION}. ${CONCEPT_DOI ? `<a href="https://doi.org/${CONCEPT_DOI}">doi:${CONCEPT_DOI}</a>` : ''}</p></div>
</section>`,
  };
}

function copyDir(from: string, to: string): void {
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    const a = join(from, name), b = join(to, name);
    if (statSync(a).isDirectory()) copyDir(a, b); else copyFileSync(a, b);
  }
}
