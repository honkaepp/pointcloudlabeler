import { describe, expect, it } from 'vitest';
import { renderInline, renderMarkdown, slug } from './markdown';

describe('the site\'s Markdown', () => {
  it('renders inline marks, code and links', () => {
    expect(renderInline('**bold** and *it* with `a<b`')).toBe('<strong>bold</strong> and <em>it</em> with <code>a&lt;b</code>');
    expect(renderInline('[Terrain](help:ground)', { link: (h) => h.replace('help:', '') + '.html' })).toBe('<a href="ground.html">Terrain</a>');
    expect(renderInline('<https://doi.org/10.5281/x>')).toContain('href="https://doi.org/10.5281/x"');
    expect(renderInline('snake_case_name stays')).toBe('snake_case_name stays');
  });

  it('lets only the documents\' few tags through', () => {
    expect(renderInline('<kbd>Shift</kbd>+<kbd>?</kbd>', { allowHtml: true })).toBe('<kbd>Shift</kbd>+<kbd>?</kbd>');
    expect(renderInline('<kbd>x</kbd>')).toBe('&lt;kbd&gt;x&lt;/kbd&gt;');
    expect(renderInline('<script>alert(1)</script>', { allowHtml: true })).not.toContain('<script>');
  });

  it('renders headings with ids, tables, lists, code and tips', () => {
    const r = renderMarkdown([
      '## Step by step', '', '1. One', '2. Two', '', '| A | B |', '|---|---|', '| `x` | **y** |', '',
      '```bash', 'pointcloudlabeler ground classify', '```', '', '> A tip.', '', '### Step by step',
    ].join('\n'), { tips: true });
    expect(r.html).toContain('<h2 id="step-by-step">');
    expect(r.html).toContain('<ol><li>One</li><li>Two</li></ol>');
    expect(r.html).toContain('<td><code>x</code></td><td><strong>y</strong></td>');
    expect(r.html).toContain('<pre><code class="language-bash">pointcloudlabeler ground classify</code></pre>');
    expect(r.html).toContain('<aside class="tip"><p>A tip.</p></aside>');
    expect(r.headings.map((h) => h.id)).toEqual(['step-by-step', 'step-by-step-2']);
  });

  it('keeps nested lists and continuation lines in their item', () => {
    const r = renderMarkdown('- **Ground cut**: 0.25 m. Grass\n  and litter.\n- Two\n  - nested');
    expect(r.html).toContain('<li><strong>Ground cut</strong>: 0.25 m. Grass and litter.</li>');
    expect(r.html).toContain('<ul><li>nested</li></ul>');
  });

  it('makes plain ids', () => {
    expect(slug('3 · Height above ground')).toBe('3-height-above-ground');
    expect(slug('`project.create`')).toBe('project-create');
  });
});
