// The examples on the site's pages: a feature run on the Evo demo plot —
// pictures of it in the application, what it found, and the same on the
// command line with its real output. One JSON file per page under
// site/examples (its `id` is the guide topic's, `op:<group.name>` for an
// operation, or `home`); the pictures under site/examples/img. Written
// by site/examples/run.ts, never by hand, so they can be made again for
// each version.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { escapeHtml, renderInline, renderMarkdown } from './markdown';

export interface ExampleImage {
  file: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
}

export interface ExampleRun {
  /** The command, as typed. */
  cmd: string;
  /** What it printed (shortened by the runner where it is long). */
  output: string;
  seconds?: number;
}

export interface Example {
  id: string;
  /** The data it ran on, e.g. "Evo plot 1001 · TLS 2021 · 55.3 M points". */
  data: string;
  /** What was done, in the guide's Markdown. */
  intro?: string;
  images?: ExampleImage[];
  /** What it found: label, value. */
  results?: Array<[string, string]>;
  cli?: ExampleRun[];
  /** The application version the example was made with. */
  version?: string;
}

export function loadExamples(dir: string): Map<string, Example> {
  const out = new Map<string, Example>();
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.json')) continue;
    const ex = JSON.parse(readFileSync(join(dir, name), 'utf8')) as Example;
    out.set(ex.id, ex);
  }
  return out;
}

const rel = (from: string, to: string) => relative(dirname(from), to).replace(/\\/g, '/');

export interface ExampleOptions {
  /** Resolves the intro's links (help:…, docs). */
  link?: (href: string) => string | null;
  /** Shown within an operation's entry: a smaller heading, no anchor. */
  inline?: boolean;
  /** The first picture already heads the page: not shown again. */
  heroShown?: boolean;
}

/** The example section's heading: a picture of the program alone is not an example on data. */
export const exampleTitle = (ex: Example) => (ex.data ? 'Example on real data' : 'In the application');

/** The example section of a page at `from`. */
export function renderExample(ex: Example, from: string, opts: ExampleOptions = {}): string {
  const parts: string[] = [];
  parts.push(opts.inline
    ? `<div class="example inline"><h3>${exampleTitle(ex)}</h3>`
    : `<section class="example" id="example"><h2><a class="anchor" href="#example" aria-hidden="true">#</a>${exampleTitle(ex)}</h2>`);
  if (ex.data) parts.push(`<p class="ex-data"><span class="badge">Data</span> ${renderInline(ex.data)}${ex.version ? ` · made with version ${escapeHtml(ex.version)}` : ''}</p>`);
  if (ex.intro) parts.push(`<div class="prose">${renderMarkdown(ex.intro, { allowHtml: true, link: opts.link }).html}</div>`);
  for (const img of (ex.images ?? []).slice(opts.heroShown ? 1 : 0)) {
    parts.push(`<figure><img src="${escapeHtml(rel(from, `examples/${img.file}`))}" alt="${escapeHtml(img.alt)}" loading="lazy"${img.width ? ` width="${img.width}" height="${img.height}"` : ''}>${img.caption ? `<figcaption>${renderInline(img.caption)}</figcaption>` : ''}</figure>`);
  }
  if (ex.results?.length) {
    parts.push(`<div class="table-wrap"><table class="results"><thead><tr><th>What it found</th><th></th></tr></thead><tbody>${
      ex.results.map(([k, v]) => `<tr><td>${renderInline(k)}</td><td class="num">${renderInline(v)}</td></tr>`).join('')}</tbody></table></div>`);
  }
  const label = opts.inline || !(ex.images?.length || ex.results?.length) ? 'On the command line' : 'The same on the command line';
  for (const run of ex.cli ?? []) {
    parts.push(`<div class="run"><div class="run-head"><span>${label}</span>${run.seconds !== undefined ? `<span>${formatSeconds(run.seconds)}</span>` : ''}</div><pre class="cmd"><code><span class="prompt">$ </span>${escapeHtml(run.cmd)}</code></pre><pre class="out"><code>${escapeHtml(run.output)}</code></pre></div>`);
  }
  parts.push(opts.inline ? '</div>' : '</section>');
  return parts.join('\n');
}

function formatSeconds(s: number): string {
  if (s < 1) return 'under a second';
  if (s < 90) return `${Math.round(s)} s`;
  return `${(s / 60).toFixed(1)} min`;
}
