// The user guide: every panel has its page, every link and shortcut in
// it points at something real, and the tours light up elements that
// exist. (guide.test.ts keeps docs/USER-GUIDE.md in step with it.)

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBlocks, parseInline, references } from './markdown';
import { ALL_TOPICS, searchTopics, topicById, topicForPanel } from './topics';
import { HELP_GROUPS } from './types';
import { KEY_ACTIONS } from '../state/keybindings';
import { EDITOR_STEPS } from '../onboarding/editorSteps';
import { SLIDES } from '../onboarding/WelcomeTour';
import { bodyForGuide, chordText } from './guide';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');

/** Every PanelId in the shell's union. */
function panelIds(): string[] {
  const src = read('src/components/shell/OctreeShellContext.tsx');
  const m = /export type PanelId =([^;]+);/.exec(src);
  return [...(m?.[1] ?? '').matchAll(/'([a-z0-9]+)'/g)].map((x) => x[1]);
}

describe('the small Markdown', () => {
  it('reads inline runs', () => {
    expect(parseInline('a **b `c`** [d](help:x) [[mode.toggle]] *e*')).toEqual([
      { t: 'text', v: 'a ' },
      { t: 'bold', c: [{ t: 'text', v: 'b ' }, { t: 'code', v: 'c' }] },
      { t: 'text', v: ' ' },
      { t: 'link', href: 'help:x', c: [{ t: 'text', v: 'd' }] },
      { t: 'text', v: ' ' },
      { t: 'key', action: 'mode.toggle' },
      { t: 'text', v: ' ' },
      { t: 'italic', c: [{ t: 'text', v: 'e' }] },
    ]);
  });
  it('reads blocks: headings, lists, tables, tips, paragraphs', () => {
    const b = parseBlocks('## H\n\npara one\nstill one\n\n- a\n- b\n  more b\n\n1. x\n2. y\n\n| k | v |\n|---|---|\n| 1 | 2 |\n\n> tip');
    expect(b.map((x) => x.t)).toEqual(['h', 'p', 'ul', 'ol', 'table', 'tip']);
    expect(b[2]).toMatchObject({ t: 'ul', items: [[{ t: 'text', v: 'a' }], [{ t: 'text', v: 'b more b' }]] });
    expect(b[4]).toMatchObject({ t: 'table', rows: [[[{ t: 'text', v: '1' }], [{ t: 'text', v: '2' }]]] });
  });
  it('passes no HTML through', () => {
    expect(parseInline('<img src=x onerror=alert(1)>')).toEqual([{ t: 'text', v: '<img src=x onerror=alert(1)>' }]);
  });
  it('prints shortcuts and topic links for GitHub', () => {
    expect(chordText('mod+shift+z')).toBe('Ctrl+Shift+Z');
    expect(chordText('Space')).toBe('Space');
    expect(bodyForGuide('[[view.palette]] and [x](help:display)\n## Sub')).toBe('<kbd>Ctrl+K</kbd> and [x](#display)\n#### Sub');
  });
});

describe('the topics', () => {
  it('have unique ids and titles, a known chapter, a summary and a body', () => {
    const ids = ALL_TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const titles = ALL_TOPICS.map((t) => t.title.toLowerCase());
    expect(new Set(titles).size).toBe(titles.length);
    const groups = new Set<string>(HELP_GROUPS.map((g) => g.id));
    for (const t of ALL_TOPICS) {
      expect(t.id, t.id).toMatch(/^[a-z0-9-]+$/);
      expect(groups.has(t.group), `${t.id}: group ${t.group}`).toBe(true);
      expect(t.summary.length, `${t.id}: summary`).toBeGreaterThan(10);
      expect(t.summary.length, `${t.id}: summary is one sentence`).toBeLessThan(220);
      expect(t.body.trim().length, `${t.id}: body`).toBeGreaterThan(200);
    }
  });
  it('cover every panel, each by its own page', () => {
    const missing = panelIds().filter((id) => !topicForPanel(id));
    expect(missing, 'panels without a page in the user guide').toEqual([]);
    for (const t of ALL_TOPICS.filter((x) => x.panel)) expect(t.id, `${t.panel}'s page`).toBe(t.panel);
  });
  it('link only to topics that exist and name only real shortcuts', () => {
    const actions = new Set<string>(KEY_ACTIONS.map((a) => a.id));
    const bad: string[] = [];
    for (const t of ALL_TOPICS) {
      const r = references(t.body);
      for (const a of r.actions) if (!actions.has(a)) bad.push(`${t.id}: [[${a}]]`);
      for (const id of [...r.topics, ...(t.related ?? [])]) if (!topicById(id)) bad.push(`${t.id}: help:${id}`);
    }
    expect(bad).toEqual([]);
  });
  it('are found by search, title first', () => {
    const t = ALL_TOPICS[0];
    expect(searchTopics(t.title)[0]?.topic.id).toBe(t.id);
    expect(searchTopics('zzqqxx nothing')).toEqual([]);
  });
});

describe('the tours', () => {
  const src: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx$/.test(f) && !/\.test\./.test(f)) src.push(readFileSync(p, 'utf8'));
    }
  };
  walk(join(ROOT, 'src'));
  const all = src.join('\n');
  it('light up elements the shell carries', () => {
    for (const s of EDITOR_STEPS) {
      if (!s.target) continue;
      const m = /^\[data-([a-z-]+)="([a-z0-9-]+)"\]$/.exec(s.target);
      expect(m, s.target).toBeTruthy();
      const [, attr, value] = m!;
      // data-tour="x" literally, or data-panel / data-group / data-panel-window given by id
      const literal = all.includes(`data-${attr}="${value}"`);
      const byId = (attr === 'panel' || attr === 'panel-window') ? panelIds().includes(value)
        : attr === 'group' ? all.includes(`<ActivityGroup id="${value}"`) : false;
      expect(literal || byId, s.target).toBe(true);
    }
  });
  it('point to topics and keys that exist', () => {
    const actions = new Set<string>(KEY_ACTIONS.map((a) => a.id));
    for (const s of EDITOR_STEPS) {
      if (s.topic) expect(topicById(s.topic), s.topic).toBeTruthy();
      for (const a of references(s.text).actions) expect(actions.has(a), a).toBe(true);
    }
    for (const s of SLIDES) {
      if (s.help) expect(topicById(s.help.topic), s.help.topic).toBeTruthy();
      for (const a of references(s.text).actions) expect(actions.has(a), a).toBe(true);
    }
  });
  it('the welcome tour runs once, the editor tour after it, and both from Help', () => {
    const host = read('src/help/HelpHost.tsx');
    expect(host).toContain("if (tours && !tourSeen('welcome')) startTour('welcome');");
    expect(read('src/components/shell/EditorShell.tsx')).toContain('useEditorTourOnFirstCloud(!!octree && !compare);');
    const menu = read('src-tauri/src/menu.rs');
    expect(menu).toContain('item(app, "User Guide", "help-guide")');
    expect(menu).toContain('item(app, "Take the Tour", "help-tour")');
    expect(read('src/App.tsx')).toContain("const helpHost = <HelpHost tours={role === 'main'} />;");
    expect(read('src/App.tsx').match(/\{helpHost\}/g)?.length, 'the guide in every screen, the second window too').toBe(3);
  });
});

describe('the guide from the outside', () => {
  it('README and the tutorial link only to pages the guide has', () => {
    const bad: string[] = [];
    for (const f of ['README.md', 'docs/TUTORIAL.md']) {
      for (const m of read(f).matchAll(/USER-GUIDE\.md#([a-z0-9-]+)/g)) if (!topicById(m[1])) bad.push(`${f}: #${m[1]}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('the "?" of a panel', () => {
  it('is in every floating panel\'s title bar and opens its page', () => {
    const panel = read('src/components/shell/FloatingPanel.tsx');
    expect(panel).toContain('openHelp(topicForPanel(id)!.id)');
  });
  it('the left bar starts wide, with the names', () => {
    expect(read('src/components/shell/ActivityBar.tsx')).toContain("return localStorage.getItem(WIDE_KEY) !== '0';");
  });
});
