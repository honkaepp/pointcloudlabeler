// The Layers panel's + File… picker offers what can be shown: no file
// type in it that opens to "not shown as a layer", and the ASCII grid,
// which draws as a raster, among them.
import { describe, expect, it } from 'vitest';
import { LAYER_FILE_FILTERS } from './ProjectFiles';
import { FEATURE_KINDS, LAYER_KINDS, classifyOutput } from '../../layers/fileLayers';

describe('the + File… picker', () => {
  const offered = LAYER_FILE_FILTERS.flatMap((f) => f.extensions);

  it('offers an ESRI ASCII grid, which is drawn as a raster', () => {
    expect(offered).toContain('asc');
    expect(classifyOutput('plot_ground.asc')).toBe('raster');
    expect(FEATURE_KINDS.has('raster')).toBe(true);
  });

  it('does not offer a type that is only ever a report', () => {
    expect(offered).not.toContain('json');
    for (const ext of offered) expect(classifyOutput(`a.${ext}`)).not.toBe('report');
  });

  it('offers only what opens as a layer, a QSM or a cloud by some name', () => {
    const named: Record<string, string> = { txt: 'plot_traj.txt', csv: 'plot_stems.csv' };
    for (const ext of offered) {
      const kind = classifyOutput(named[ext] ?? `a.${ext}`);
      expect(LAYER_KINDS.has(kind) || kind === 'qsm' || kind === 'cloud', `${ext} → ${kind}`).toBe(true);
    }
  });
});
