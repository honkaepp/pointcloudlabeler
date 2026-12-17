// The analysis panels' fixes that live in markup and wiring rather than
// in a metrics module: what each one shows, in which units, and where.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stripComments } from '../../testing/sourceScan';
import { scatterAxis } from './ValidationPanel';
import { isShadowed } from './RescanPanel';
import { parseSpeciesJson } from '../../modules/InventoryModule';
import { speciesColor, speciesLegendLabel } from '../TreeMap';
import { SPECIES_DENSITIES } from '../../metrics/biomass';

const read = (rel: string) => stripComments(readFileSync(new URL(rel, import.meta.url), 'utf8'));

describe('Field validation scatter', () => {
  /** Every DBH figure in the panel is in cm; the scatter's axes were m. */
  it('draws DBH in centimetres and height in metres', () => {
    expect(scatterAxis('dbh')).toMatchObject({ label: 'DBH (cm)', scale: 100 });
    expect(scatterAxis('height')).toMatchObject({ label: 'height (m)', scale: 1 });
    // The same object every render, so the drawing effect does not loop.
    expect(scatterAxis('dbh')).toBe(scatterAxis('dbh'));
  });
});

describe('Rescan advisor threshold', () => {
  /** The slider said "≤" and every comparison was "<"; it now says
   *  "below", which is what every comparison tests. */
  it('says what it tests: strictly below', () => {
    expect(isShadowed(0.69, 0.70)).toBe(true);
    expect(isShadowed(0.70, 0.70)).toBe(false);
    const src = read('./RescanPanel.tsx');
    expect(src).toContain('label="Shadowed below"');
    expect(src).not.toContain('Shadow ≤');
    expect(src).not.toMatch(/confidence\s*(<|>=)\s*confThreshold/);
  });
});

describe('Plot boundary loading notice', () => {
  /** The notice sat between two hook calls, as a statement that did
   *  nothing, so the panel looked blank while the cloud streamed. */
  it('is in the markup the panel returns', () => {
    const src = read('./PlotBoundaryPanel.tsx');
    const body = src.slice(src.indexOf('export default function PlotBoundaryPanel'));
    const ret = body.indexOf('return (\n    <div');
    expect(ret).toBeGreaterThan(0);
    expect(body.indexOf('Loading per-tree metrics')).toBeGreaterThan(ret);
  });
});

describe('Thinning panel layout', () => {
  /** The default species decides the volume function; it sat in the
   *  strip-road box. */
  it('keeps the default species out of the strip-road controls', () => {
    const src = read('./ThinningPanel.tsx');
    const roads = src.indexOf('title="2 · Strip roads"');
    const boom = src.indexOf('label="Boom reach"');
    const species = src.indexOf('Species (default)');
    expect(roads).toBeGreaterThan(0);
    expect(species).toBeGreaterThan(0);
    expect(species < roads || species > boom).toBe(true);
  });
});

describe('Report panel', () => {
  const src = read('./ReportPanel.tsx');

  /** Nothing in the desktop app opens a new window for a blob URL. */
  it('previews inside the app, in a sandboxed frame', () => {
    expect(src).not.toMatch(/window\.open/);
    expect(src).toMatch(/<iframe[^>]*srcDoc=\{html\}[^>]*sandbox="allow-same-origin"/);
  });

  /** The cover printed the scanner type as the coordinate system. */
  it('gives the cover the coordinate system, not the scanner', () => {
    expect(src).not.toMatch(/crsLabel:\s*octree\?\.meta\?\.scannerType/);
    expect(src).toMatch(/reportCrsLabel\(octree\?\.meta\?\.crs, project\?\.meta\.coordinateSystem\)/);
  });

  /** "Run density panel" was offered, and that run was never read. */
  it('reads the Density metrics panel\'s run', () => {
    expect(src).toMatch(/densityResult/);
    expect(read('./DensityMetricsPanel.tsx')).toMatch(/const setResult = setDensityResult;/);
  });
});

describe('Inventory tree map species', () => {
  /** Every tree's species was set to null, so the species colouring was
   *  one grey "untagged". */
  it('reads species.json as Tree review writes it', () => {
    const m = parseSpeciesJson('{"3":"pine","7":"birch","x":"oak","9":""}');
    expect([...m.entries()]).toEqual([[3, 'pine'], [7, 'birch']]);
    expect(parseSpeciesJson('not json').size).toBe(0);
    expect(read('../../modules/InventoryModule.tsx')).not.toMatch(/species:\s*null/);
  });

  it('has a colour and a name for every species Tree review offers', () => {
    const none = speciesColor(null);
    const colours = SPECIES_DENSITIES.map(s => speciesColor(s.key));
    for (const c of colours) expect(c).not.toBe(none);
    expect(new Set(colours).size).toBe(colours.length);
    expect(speciesLegendLabel('spruce')).toBe('Norway spruce');
    expect(speciesLegendLabel('')).toBe('no species');
    // A key this palette has never heard of is still not "none".
    expect(speciesColor('larch')).not.toBe(none);
  });
});
