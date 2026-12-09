// An import never writes over a dataset of the same name without asking.
// The dataset folder comes from the file name alone, and a rebuild deletes
// the dataset's edits, tree merges, review marks, species, plot boundary
// and branches. The backend refuses (DATASET_EXISTS) unless told to keep
// both or replace; the editor asks which, and every import path — a drop,
// Open data…, a folder of tiles, a .zip, a layer that is a cloud — reaches
// the conversion through that one place.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  DATASET_EXISTS, IMPORT_STAGE, datasetConflictText, isDatasetExists, isImportStopped,
} from './octreeStore';

const read = (p: string) => readFileSync(p, 'utf8');

describe('importing over a dataset', () => {
  it('recognises the backend’s refusal and a stop', () => {
    expect(isDatasetExists(new Error(`${DATASET_EXISTS}: /p/octrees/plot already holds a dataset.`))).toBe(true);
    expect(isDatasetExists('read error')).toBe(false);
    expect(isImportStopped(new Error('Stopped — the conversion was cancelled; the partial dataset was removed.'))).toBe(true);
    expect(IMPORT_STAGE).toBe('import');
  });

  it('says plainly what Replace deletes', () => {
    const t = datasetConflictText('plot.laz', 'plot');
    expect(t.title).toContain('plot');
    for (const lost of ['edits', 'tree merges', 'review marks', 'species', 'plot boundary', 'branches']) {
      expect(t.replace).toContain(lost);
    }
  });

  it('matches the backend’s marker and choices', () => {
    const rust = read('src-tauri/src/commands/octree.rs');
    expect(rust).toContain(`pub const DATASET_EXISTS: &str = "${DATASET_EXISTS}";`);
    expect(rust).toMatch(/Some\("keep"\) \| Some\("keepBoth"\) => Ok\(IfExists::Keep\)/);
    expect(rust).toMatch(/Some\("replace"\) => Ok\(IfExists::Replace\)/);
    // The editor's command and the CLI's operation both go through it.
    expect(rust).toMatch(/let \(out_dir, name\) = import_target\(&out_dir, &name, IfExists::parse\(if_exists\.as_deref\(\)\)\?\)\?;/);
    expect(read('src-tauri/src/ops/project.rs')).toMatch(/import_target\(&out_dir, &name, IfExists::parse\(p\.if_exists\.as_deref\(\)\)\?\)\?/);
  });

  it('asks in the editor before converting, and sends the answer', () => {
    const editor = read('src/modules/EditorModule.tsx');
    expect(editor).toMatch(/findDir\(await listOctrees\(project\.folder\), outDir\)/);
    // the name shown: the file, or "N tiles" for a tiled import
    expect(editor).toMatch(/await askConflict\(shownName, takenName\)/);
    // the tiles' import asks the same way
    expect(editor).toMatch(/const tilesImport = \(\) => importTiles\(\{[^}]*ifExists,\n\s*\}\);/);
    expect(editor).toMatch(/ifExists,\n\s*\}\);/);
    expect(editor).toMatch(/if \(!isDatasetExists\(e\) \|\| ifExists !== 'refuse'\) throw e;/);
    expect(editor).toContain('<DatasetExistsDialog');
    expect(read('src/persistence/desktopBridge.ts')).toMatch(/ifExists\?: 'refuse' \| 'keep' \| 'replace';\n\s*\}\) => ctx\.invoke<unknown>\('cloud_import_octree', args\)/);
    // Every way a cloud comes in is the editor's import request.
    expect(read('src/components/DataDoor.tsx')).toMatch(/await requestEditorImport\(e\.path\)/);
    expect(read('src/components/shell/fileLayerActions.ts')).toMatch(/kind === 'cloud'\) await requestEditorImport\(/);
    expect(editor).toMatch(/onEditorImportRequest\(/);
    expect((editor.match(/importLazAsOctree\(/g) ?? []).length).toBe(1);
  });

  it('keeps both by default in the dialog', () => {
    const dialog = read('src/components/DatasetExistsDialog.tsx');
    expect(dialog).toMatch(/autoFocus onClick=\{\(\) => onChoose\('keep'\)\}/);
  });
});
