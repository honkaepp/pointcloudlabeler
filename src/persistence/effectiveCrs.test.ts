import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { effectiveCrs } from './effectiveCrs';

/** The project coordinate system was a record nothing used. It is now the
 *  fallback wherever a dataset records none, and never over the dataset's own. */
describe('the coordinate system a dataset is taken to be in', () => {
  const project = { epsg: 3067, name: 'ETRS89 / TM35FIN', vertical: 'N2000' };

  it('is the dataset’s own when it records one', () => {
    expect(effectiveCrs({ epsg: 32635, label: 'UTM 35N' }, project)).toEqual({ crs: { epsg: 32635, label: 'UTM 35N' }, fromProject: false });
    const proj = { proj: '+proj=utm +zone=35', label: 'local' };
    expect(effectiveCrs(proj, project)?.crs).toBe(proj);
  });

  it('is the project’s when the dataset records none', () => {
    expect(effectiveCrs(undefined, project)).toEqual({ crs: { epsg: 3067, label: 'ETRS89 / TM35FIN (EPSG:3067)' }, fromProject: true });
    expect(effectiveCrs(null, { epsg: 3067, name: 'EPSG:3067' })?.crs).toEqual({ epsg: 3067, label: 'EPSG:3067' });
  });

  it('is nothing when neither says', () => {
    expect(effectiveCrs(undefined, { epsg: null, name: 'unknown' })).toBeNull();
    expect(effectiveCrs(undefined, null)).toBeNull();
  });

  it('is what the export dialog reprojects from and the Layers panel shows', () => {
    const editor = readFileSync('src/modules/EditorModule.tsx', 'utf8');
    expect(editor).toMatch(/sourceCrs=\{effectiveCrs\(viewingOctree\?\.meta\.crs, project\?\.meta\.coordinateSystem\)\?\.crs\}/);
    const layers = readFileSync('src/components/shell/LayersPanel.tsx', 'utf8');
    expect(layers).toMatch(/effectiveCrs\(octree\.meta\.crs, project\?\.meta\.coordinateSystem\)/);
    const rust = readFileSync('src-tauri/src/commands/octree.rs', 'utf8');
    expect(rust).toMatch(/let meta = meta_with_project_crs\(dir, meta\);/);
    expect((rust.match(/let epsg = epsg\.or_else\(\|\| dataset_epsg\(dir\)\);/g) ?? []).length).toBe(2);
  });
});
