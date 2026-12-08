import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { stripComments } from '../../testing/sourceScan';
import {
  forgetKept, hasKept, panelScope, readKept, subscribeKept, updateKept,
} from './panelSession';

const read = (p: string) => stripComments(readFileSync(new URL(`../../../${p}`, import.meta.url), 'utf8'));

/** A closed floating panel is unmounted, so whatever it measured went
 *  with it: the caliper's readings, a growth comparison that took
 *  minutes, a fine registration ready to apply — gone on ✕, without a
 *  word. What those panels must keep now lives in panelSession.ts, keyed
 *  by panel and dataset, for the session. */
describe('what a closed panel keeps', () => {
  beforeEach(() => forgetKept());

  it('comes back for the same panel on the same dataset', () => {
    const a = panelScope('caliper', '/p/octrees/plot-a');
    updateKept(a, 'measurements', [{ id: 1 }]);
    // The panel is closed and opened again: a new component, same scope.
    const again = panelScope('caliper', '/p/octrees/plot-a');
    expect(readKept(again, 'measurements')).toEqual([{ id: 1 }]);
  });

  it('starts clean on another dataset, and keeps the first one\'s for going back', () => {
    const a = panelScope('growth', '/p/octrees/2019');
    const b = panelScope('growth', '/p/octrees/2024');
    updateKept(a, 'result', 'grown');
    expect(hasKept(b, 'result')).toBe(false);
    updateKept(b, 'result', 'other');
    expect(readKept(a, 'result')).toBe('grown');
  });

  it('keeps each panel to its own', () => {
    const dir = '/p/octrees/plot';
    updateKept(panelScope('caliper', dir), 'error', 'boom');
    expect(hasKept(panelScope('treehandle', dir), 'error')).toBe(false);
  });

  it('takes a value or a function of the current one, like useState', () => {
    const s = panelScope('treehandle', '/d');
    updateKept<number[]>(s, 'handles', [1]);
    updateKept<number[]>(s, 'handles', (prev) => [2, ...prev]);
    expect(readKept(s, 'handles')).toEqual([2, 1]);
    // The first write of a field applies the function to the initial value.
    updateKept<number>(s, 'count', (n) => n + 1, 41);
    expect(readKept(s, 'count')).toBe(42);
  });

  it('tells whoever shows the field, and only of a real change', () => {
    const s = panelScope('centerline', '/d');
    let heard = 0;
    const off = subscribeKept(s, 'busy', () => { heard++; });
    updateKept(s, 'busy', true);
    updateKept(s, 'busy', true);
    updateKept(s, 'busy', false);
    expect(heard).toBe(2);
    off();
    updateKept(s, 'busy', true);
    expect(heard).toBe(2);
  });

  it('lands a run that ends after its panel closed where the run started', () => {
    // The setter a run holds is bound to the dataset it started on; the
    // panel being gone, or another dataset being open, changes nothing.
    const started = panelScope('crosssensor', '/p/octrees/als');
    const finish = (v: string) => updateKept(started, 'loaded', v);
    const nowOpen = panelScope('crosssensor', '/p/octrees/other');
    finish('joined');
    expect(readKept(started, 'loaded')).toBe('joined');
    expect(hasKept(nowOpen, 'loaded')).toBe(false);
  });

  it('can be forgotten per panel', () => {
    updateKept(panelScope('caliper', '/a'), 'x', 1);
    updateKept(panelScope('taper', '/a'), 'x', 1);
    forgetKept('caliper');
    expect(hasKept(panelScope('caliper', '/a'), 'x')).toBe(false);
    expect(hasKept(panelScope('taper', '/a'), 'x')).toBe(true);
  });
});

describe('the panels that measure keep their results while closed', () => {
  // Each panel and the state it must not lose on ✕.
  const panels: Array<[file: string, id: string, fields: string[]]> = [
    ['CaliperPanel', 'caliper', ['measurements']],
    ['TreeHandlePanel', 'treehandle', ['handles']],
    ['StemCenterlinePanel', 'centerline', ['result', 'busy']],
    ['StemTaperPanel', 'taper', ['result', 'measuredAt']],
    ['TreeGrowthPanel', 'growth', ['result', 'years', 'formFactor', 'searchRadius', 'referenceDir', 'busy']],
    ['CrossSensorPanel', 'crosssensor', ['loaded', 'alsDir', 'tlsDir', 'radius', 'method']],
    ['FineRegistrationPanel', 'finereg', ['result', 'referenceDir', 'movingDir', 'copyName', 'busy']],
    ['BuckingPanel', 'bucking', ['selectedTreeId']],
  ];

  it('through the session store, keyed by the panel and the open dataset', () => {
    for (const [file, id, fields] of panels) {
      const src = read(`src/components/shell/${file}.tsx`);
      expect(src, `${file} does not key its state by panel and dataset`).toContain(`panelScope('${id}', octree?.dir)`);
      for (const f of fields) {
        expect(src, `${file} loses ${f} when it closes`).toMatch(new RegExp(`usePanel(State|Ref)(<[^(]*>)?\\(\\w+, '${f}',`));
      }
    }
    // The raw measurements the growth panel re-pairs from on a radius change.
    expect(read('src/components/shell/TreeGrowthPanel.tsx')).toMatch(/const metricsRef = usePanelRef</);
  });

  it('while a closed panel is still unmounted, so nothing it draws stays in the view', () => {
    expect(read('src/components/shell/FloatingPanel.tsx')).toMatch(/if \(!open\) return null;/);
  });

  it('without an effect that clears the kept join whenever the panel mounts', () => {
    // CrossSensor used to clear its result in an effect on the two
    // picks, which also ran on mount: a kept result would be thrown away
    // on every reopening. The result is tagged with its pair instead.
    const src = read('src/components/shell/CrossSensorPanel.tsx');
    expect(src).not.toMatch(/useEffect\(\(\) => \{ setLoaded\(null\); \}, \[alsDir, tlsDir\]\)/);
    expect(src).toMatch(/measured\.alsDir === alsDir && measured\.tlsDir === tlsDir \? measured : null/);
  });

  it('a kept registration is written only through the pair it was measured on', () => {
    const src = read('src/components/shell/FineRegistrationPanel.tsx');
    expect(src).toMatch(/const resultFitsPicks = !!result && sameDir\(result\.referenceDir, referenceDir\) && sameDir\(result\.movingDir, movingDir\);/);
    expect(src).toMatch(/const canApply = [^;]*&& resultFitsPicks;/);
  });

  it('and the caliper rows show the strays the fit dropped, as the CSV does', () => {
    const src = read('src/components/shell/CaliperPanel.tsx');
    expect(src).toContain("'idx,z_m,diameter_cm,radius_m,rmse_mm,coverage,n_points,n_rejected,center_x,center_y'");
    expect(src).toMatch(/rejected \{m\.rejectedCount\.toLocaleString\(\)\}/);
  });
});
