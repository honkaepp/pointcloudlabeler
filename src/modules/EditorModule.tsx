// Editor module — the native point-cloud editor. Octree-only since
// Phase 7 cleanup: the in-memory CloudData pipeline is gone, so this
// module's job is small — wire the EditorShell to the project's saved
// octrees, run the LAS/LAZ → octree converter via the import dialog, run
import { useShotsHandle } from '../testing/siteShots';
// the exporter via the export dialog, and surface long-running status
// + progress through the shell's banner.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useProject } from '../context/ProjectContext';
import EditorShell, { type ShellStatus } from '../components/shell/EditorShell';
import type { FilterConfig } from '../components/shell/OctreeShellContext';
import ImportMappingDialog from '../components/ImportMappingDialog';
import DatasetExistsDialog from '../components/DatasetExistsDialog';
import OctreeExportDialog, { type OctreeExportOptions, type OctreeExportFilter } from '../components/OctreeExportDialog';
import type { ExportReport } from '../persistence/desktopBridge';
import {
  listOctrees, openOctree,
  type OpenOctree, type OctreeListEntry,
} from '../persistence/octreeReader';
import { takeReopen } from '../persistence/reopenAfterReload';
import { findDir, sameDir } from '../persistence/datasetDirs';
import { effectiveCrs } from '../persistence/effectiveCrs';
import {
  importLazAsOctree, isDatasetExists, isImportStopped, octreeImportAvailable, onOctreeProgress, safeOutputName,
  type DatasetConflictChoice,
} from '../persistence/octreeStore';
import { suggestMapping, type ColumnMapping } from '../io/columnMapping';
import { detectLasSource, isLasLikeName } from '../io/parseLasStream';
import {
  CLOUD_OPEN_FILTERS, cloudSaveFilter, pointFileKindOf, withExportExtension,
  type PointFileKind, type PointFileMapping, type PointFileProbe,
} from '../io/pointFile';
import type { ScannerType } from '../state/multiCloud';
import { invalidateTreeMetrics } from '../metrics/loadMetrics';
import { confirmDialog } from '../ui/dialogs';
import { onEditorImportRequest, type ImportRequest } from '../state/editorImport';
import { pickData } from '../io/dataOpen';
import { pushNotice } from '../state/notices';
import { setJob } from '../state/jobs';
import { compareBridge } from '../components/CompareWindowControls';
import { getCompare, initialDataset, setCompare } from '../state/compareWindow';
import { setEditorSession } from '../state/editorSession';
import { describeGridExport, describeTileImport, exportGrid, forgetSourceTiles, importTiles, pickTileFolder, tilesDatasetName, type TileOverlap } from '../io/sourceTiles';

interface FileLike { name: string; size: number; path?: string }

interface PendingImport {
  fileName: string;
  srcPath: string;
  sizeBytes: number;
  columns: string[];
  /** LAS point data record format, for the dialog to disclose which
   *  standard fields the octree will not carry. null = not a LAS. */
  pointFormat: number | null;
  /** LAS header facts the dialog shows: version, point count, and the
   *  Extra Bytes columns kept as doubles (for the size estimate). */
  lasVersion?: string;
  pointCount?: number;
  wideColumns?: string[];
  suggested: ColumnMapping;
  /** A text, PLY or E57 file: what the probe found. null = LAS/LAZ. */
  pointFile: { kind: PointFileKind; probe: PointFileProbe } | null;
  /** The scanner, when the file's source says it, and whether to convert
   *  without asking (a LAZ this program wrote). */
  scannerType?: ScannerType;
  auto?: boolean;
  /** Tiles of one cloud (this file first), imported as one dataset. */
  tiles?: string[];
}

export default function EditorModule() {
  const { project } = useProject();
  const [viewingOctree, setViewingOctree] = useState<OpenOctree | null>(null);
  // For the import, which must not hold the open cloud in its deps.
  const viewingRef = useRef<OpenOctree | null>(null);
  viewingRef.current = viewingOctree;
  const [octreeList, setOctreeList] = useState<OctreeListEntry[]>([]);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [operation, setOperation] = useState<string | null>(null);
  const [status, setStatus] = useState<ShellStatus | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  // The question an import asks when its dataset name is taken, and the
  // answer it waits for (keep both, replace, cancel).
  const [conflict, setConflict] = useState<{ fileName: string; datasetName: string; answer: (c: DatasetConflictChoice) => void } | null>(null);
  const askConflict = useCallback((fileName: string, datasetName: string) =>
    new Promise<DatasetConflictChoice>((resolve) => {
      setConflict({ fileName, datasetName, answer: (c) => { setConflict(null); resolve(c); } });
    }), []);
  // `filters` rides along with the export target: the shell owns the live
  // Filters-panel state (not EditorModule), so onExportLas hands us a
  // snapshot when the dialog opens — that's what OctreeExportDialog uses
  // to build the optional "apply current view filters" payload.
  const [exportTarget, setExportTarget] = useState<{ dir: string; name: string; filters: FilterConfig } | null>(null);

  // Refresh the dataset list whenever the project changes or after a
  // fresh convert / subset writes a new octree.
  const refreshList = useCallback(async () => {
    if (!project?.folder) { setOctreeList([]); return; }
    try { setOctreeList(await listOctrees(project.folder)); }
    catch (e) { console.warn('listOctrees failed', e); setOctreeList([]); }
  }, [project?.folder]);
  useEffect(() => { void refreshList(); }, [refreshList]);

  // After a reload the lost-context overlay asked for, come back to the
  // cloud that was open rather than to this list — see
  // persistence/reopenAfterReload.ts. Once the list is in, onto an empty
  // viewer only, and the crumb is taken whether or not the dataset is
  // still there to open.
  useEffect(() => {
    if (viewingOctree || octreeList.length === 0) return;
    const dir = takeReopen();
    if (!dir || !octreeList.some((e) => e.dir === dir)) return;
    let cancelled = false;
    openOctree(dir)
      .then((opened) => { if (!cancelled) setViewingOctree(opened); })
      .catch((e) => setStatus({ kind: 'err', msg: `Reopen after reload failed: ${(e as Error).message}` }));
    return () => { cancelled = true; };
  }, [octreeList, viewingOctree]);

  // The documentation site's pictures open a dataset through this
  // (testing/siteShots.ts; nothing unless taking them).
  useShotsHandle('editor', {
    // the one already open stays, with what it has loaded
    openDataset: async (dir: string) => { if (viewingRef.current?.dir !== dir) setViewingOctree(await openOctree(dir)); },
  });

  // Native menu clicks are dispatched by EditorShell (the editor's import
  // reaches triggerImport through the shell's onImport), so that the
  // menu, the keyboard and the command palette run one and the same code.

  // Open a LAS/LAZ via the OS file dialog → show the import-mapping
  // dialog → convert via the Rust pipeline → list refresh.
  const triggerImport = useCallback(async (preset?: FileLike, hint?: Pick<ImportRequest, 'scannerType' | 'auto' | 'tiles'>) => {
    if (!project?.folder) {
      setStatus({ kind: 'warn', msg: 'Open or create a project first.' });
      return;
    }
    const d = (window as unknown as Record<string, unknown>).desktop as {
      openFileDialog?: (opts?: Record<string, unknown>) => Promise<FileLike | null>;
      pointfileProbe?: (path: string) => Promise<PointFileProbe>;
    } | undefined;
    if (!d?.openFileDialog) {
      setStatus({ kind: 'err', msg: 'Native file picker not available (desktop build needed).' });
      return;
    }
    const picked = preset ?? await d.openFileDialog({ filters: CLOUD_OPEN_FILTERS });
    if (!picked) return;
    const fileKind = pointFileKindOf(picked.name);
    if (!isLasLikeName(picked.name) && !fileKind) {
      setStatus({ kind: 'err', msg: 'Pick a .las / .laz, a text (.txt / .xyz / .csv), a .ply or an .e57 file.' });
      return;
    }
    if (!picked.path) {
      setStatus({ kind: 'err', msg: 'Selected file has no native path — drag-drop is not yet supported here.' });
      return;
    }
    // A text, PLY or E57 file: the Rust probe reads its columns and a
    // few rows, and guesses the mapping; the dialog shows both.
    if (fileKind) {
      if (!d.pointfileProbe) {
        setStatus({ kind: 'err', msg: 'Text / PLY / E57 import needs the desktop build.' });
        return;
      }
      try {
        const probe = await d.pointfileProbe(picked.path);
        setPendingImport({
          fileName: picked.name,
          pointFormat: null,
          srcPath: picked.path,
          sizeBytes: picked.size,
          columns: probe.columns,
          suggested: suggestMapping(probe.columns),
          pointFile: { kind: fileKind, probe },
          pointCount: probe.approxPointCount,
          scannerType: hint?.scannerType,
        });
      } catch (e) {
        setStatus({ kind: 'err', msg: `Could not read ${picked.name}: ${e instanceof Error ? e.message : String(e)}` });
      }
      return;
    }
    // Probe the LAS header for its columns so the dialog can show every
    // extra column the user might want to carry along. detectLasSource
    // reads only the first ~64 KiB of the file so a small FileLike that
    // resolves a single ranged read is enough; we lean on the existing
    // Blob.slice contract by wrapping each range read in a tiny Blob.
    let columns: string[] = [];
    let pointFormat: number | null = null;
    let lasHead: { version?: string; pointCount?: number; wideColumns?: string[] } = {};
    try {
      const path = picked.path;
      const reader = (window as unknown as Record<string, unknown>).desktop as {
        readFileRange?: (path: string, start: number, end: number) => Promise<ArrayBuffer>;
      } | undefined;
      const fileLike = {
        name: picked.name,
        size: picked.size,
        slice: (start: number, end: number) => ({
          arrayBuffer: async () => {
            if (!reader?.readFileRange) return new ArrayBuffer(0);
            return reader.readFileRange(path, start, end);
          },
        }),
      };
      const info = await detectLasSource(fileLike);
      columns = info.extraNames;
      pointFormat = info.pointFormat;
      lasHead = { version: info.version, pointCount: info.pointCount, wideColumns: info.wideColumns };
    } catch (e) { console.warn('detectLasSource failed', e); }
    setPendingImport({
      fileName: picked.name,
      pointFormat,
      lasVersion: lasHead.version,
      pointCount: lasHead.pointCount,
      wideColumns: lasHead.wideColumns,
      srcPath: picked.path,
      sizeBytes: picked.size,
      columns,
      suggested: suggestMapping(columns),
      pointFile: null,
      scannerType: hint?.scannerType,
      auto: hint?.auto,
      tiles: hint?.tiles,
    });
  }, [project?.folder]);
  // Clouds from the data door (several, one after another) come in the
  // same way, without the picker. The next one starts when the dialog of the last is answered and
  // its conversion is done.
  const importQueue = useRef<ImportRequest[]>([]);
  const importDraining = useRef(false);
  const drainImports = useCallback(async () => {
    if (importDraining.current || pendingImport || loading) return;
    const next = importQueue.current.shift();
    if (!next) return;
    importDraining.current = true;
    try { await triggerImport(next, next); } finally { importDraining.current = false; }
  }, [pendingImport, loading, triggerImport]);
  useEffect(() => onEditorImportRequest((f) => { importQueue.current.push(f); void drainImports(); }), [drainImports]);
  useEffect(() => { void drainImports(); }, [drainImports]);

  // Run the Rust converter. The dialog already validated the scanner +
  // pre-segmented column picks; we just plumb them through.
  const runConvert = useCallback(async (
    p: PendingImport,
    scannerType: ScannerType,
    preSegmented?: { treeIdExtra: string; semanticExtra: string; standingDeadwoodExtra: string; layingDeadwoodExtra: string },
    extraNames?: string[],
    includeDeadwood?: boolean,
    mapping?: PointFileMapping,
    /** False converts without opening (edits in the open cloud are not saved). */
    openAfter = true,
    /** Import as tiles (io/sourceTiles.ts) — the files of p.tiles, or
     *  this one file kept exportable as itself. */
    tileOpts?: { asTiles: boolean; overlap: TileOverlap; tileSize?: number; treeIdsPerTile?: boolean },
    /** The dataset's name, when the dialog changed it. */
    nameOverride?: string,
  ) => {
    if (!project?.folder) return;
    // Tiles: the files of p.tiles, or this one file kept exportable as
    // itself (io/sourceTiles.ts).
    const tileList = tileOpts?.asTiles ? (p.tiles && p.tiles.length > 0 ? p.tiles : [p.srcPath]) : null;
    const shownName = tileList && tileList.length > 1 ? `${tileList.length} tiles` : p.fileName;
    const datasetName = nameOverride || (tileList ? tilesDatasetName(tileList) : p.fileName);
    const outDir = `${project.folder}/octrees/${safeOutputName(datasetName)}`;
    // The folder comes from the file name alone: a dataset already
    // there is never written over without asking. Keep both is the
    // default; the backend refuses on its own as well (DATASET_EXISTS),
    // which covers a folder the list does not show.
    let ifExists: 'refuse' | 'keep' | 'replace' = 'refuse';
    const resolveConflict = async (takenName: string): Promise<boolean> => {
      const choice = await askConflict(shownName, takenName);
      if (choice === 'cancel') {
        setStatus({ kind: 'info', msg: `Not imported: ${shownName} — a dataset of that name is already in the project.` });
        return false;
      }
      // Not the dataset on screen: the viewer streams from the files the
      // rebuild truncates, and its edits would be saved into the new one.
      if (choice === 'replace' && viewingRef.current && sameDir(viewingRef.current.dir, outDir)) {
        setStatus({ kind: 'warn', msg: `Not imported: ${takenName} is open in the editor. Open another dataset first, then import ${shownName} again to replace it.` });
        return false;
      }
      ifExists = choice;
      return true;
    };
    // A dataset replaced by this import may have had source tiles.
    forgetSourceTiles();
    // Busy from the question on, so the next queued import waits for it.
    setOperation('Converting');
    setLoading(true);
    setProgress(0);
    let unlisten: (() => void) | null = null;
    try {
      let taken: OctreeListEntry | undefined;
      try { taken = findDir(await listOctrees(project.folder), outDir); }
      catch { /* no list: the backend's refusal asks instead */ }
      if (taken && !await resolveConflict(taken.name)) return;
      setStatus({ kind: 'info', msg: `Converting ${shownName} → octree…` });
      setJob('editor-convert', { label: `Converting ${shownName}`, stage: 'starting', pct: 0, module: 'editor' });
      unlisten = await onOctreeProgress((stage, pct) => {
        setProgress(pct);
        setStatus({ kind: 'info', msg: `Octree · ${stage} · ${Math.round(pct * 100)}%` });
        setJob('editor-convert', { label: `Converting ${shownName}`, stage, pct: pct * 100, module: 'editor' });
      });
      if (tileList) {
        const tilesImport = () => importTiles({
          srcPaths: tileList, outDir, name: nameOverride || tilesDatasetName(tileList), scannerType,
          treeIdExtraName: preSegmented?.treeIdExtra || undefined,
          semanticExtraName: preSegmented?.semanticExtra || undefined,
          standingDeadwoodExtraName: preSegmented?.standingDeadwoodExtra || undefined,
          layingDeadwoodExtraName: preSegmented?.layingDeadwoodExtra || undefined,
          extraNames: extraNames && extraNames.length > 0 ? extraNames : undefined,
          includeDeadwood,
          overlap: tileOpts?.overlap ?? 'dedupe',
          tileSize: tileOpts?.tileSize,
          treeIdsPerTile: tileOpts?.treeIdsPerTile,
          ifExists,
        });
        let tres;
        try {
          tres = await tilesImport();
        } catch (e) {
          // Taken after all: ask, then once more with the answer.
          if (!isDatasetExists(e) || ifExists !== 'refuse') throw e;
          if (!await resolveConflict(safeOutputName(datasetName))) return;
          tres = await tilesImport();
        }
        setStatus({ kind: 'ok', msg: `Imported ${describeTileImport(tres)} in ${(tres.durationMs / 1000).toFixed(1)}s` });
        if (tres.warnings.length > 0) pushNotice({ kind: 'warn', title: 'Tiles imported with notes', text: tres.warnings.join(' ') });
        await refreshList();
        if (!openAfter) {
          pushNotice({ kind: 'ok', title: `${shownName} ready`, text: 'Not opened: the open cloud has unsaved edits. Save them, then open it from the datasets list.' });
          return;
        }
        const listedT = findDir(await listOctrees(project.folder), tres.outDir);
        try { setViewingOctree(await openOctree(listedT?.dir ?? tres.outDir)); }
        catch (e) { setStatus({ kind: 'err', msg: `Open after convert failed: ${(e as Error).message}` }); }
        return;
      }
      const convert = () => importLazAsOctree({
        srcPath: p.srcPath, outDir, name: nameOverride || p.fileName,
        scannerType,
        rootSpacing: 0,
        maxDepth: 14,
        treeIdExtraName: preSegmented?.treeIdExtra || undefined,
        semanticExtraName: preSegmented?.semanticExtra || undefined,
        standingDeadwoodExtraName: preSegmented?.standingDeadwoodExtra || undefined,
        layingDeadwoodExtraName: preSegmented?.layingDeadwoodExtra || undefined,
        extraNames: extraNames && extraNames.length > 0 ? extraNames : undefined,
        includeDeadwood,
        mapping,
        ifExists,
      });
      let res;
      try {
        res = await convert();
      } catch (e) {
        // Taken after all (a folder the list did not show): ask, then
        // once more with the answer.
        if (!isDatasetExists(e) || ifExists !== 'refuse') throw e;
        if (!await resolveConflict(safeOutputName(datasetName))) return;
        res = await convert();
      }
      const sec = (res.durationMs / 1000).toFixed(1);
      // Surface the observed tree_id range when a source column was
      // mapped — a too-narrow range (e.g. 0..255) is the dead giveaway
      // that the writer packed wider ids into a small EB type and
      // saturated them, so the user catches it immediately.
      let extra = '';
      if (res.treeIdRange) {
        const [lo, hi] = res.treeIdRange;
        const range = `${lo.toLocaleString()}..${hi.toLocaleString()}`;
        // Saturated: the top id is exactly the largest a narrow column
        // type holds — the writer cut wider ids to it.
        const suspicious = [127, 255, 32767, 65535].includes(hi);
        extra = suspicious
          ? ` · tree_id: ${range} ⚠ (looks saturated — check source column type)`
          : ` · tree_id: ${range}`;
      }
      setStatus({ kind: 'ok', msg: `Converted ${p.fileName} in ${sec}s — ${res.pointCount.toLocaleString()} pts${extra}` });
      await refreshList();
      if (!openAfter) {
        pushNotice({ kind: 'ok', title: `${p.fileName} is ready`, text: 'Not opened: the open cloud has unsaved edits. Save them, then open it from the datasets list.' });
        return;
      }
      // Open it in the viewer immediately — under the LIST's spelling of
      // its folder, not the importer's: the list spells it as the OS does
      // and the importer as this code did, and a cloud open under the
      // other spelling matched no list entry (see persistence/datasetDirs).
      const listed = findDir(await listOctrees(project.folder), res.outDir);
      try { setViewingOctree(await openOctree(listed?.dir ?? res.outDir)); }
      catch (e) { setStatus({ kind: 'err', msg: `Open after convert failed: ${(e as Error).message}` }); }
    } catch (e) {
      // A Stop is not a failure: the backend removed what it had written.
      if (isImportStopped(e)) setStatus({ kind: 'info', msg: `${p.fileName}: ${e instanceof Error ? e.message : String(e)}` });
      else setStatus({ kind: 'err', msg: `Convert failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      unlisten?.();
      setJob('editor-convert', null);
      setLoading(false);
      setOperation(null);
      setProgress(0);
    }
  }, [project?.folder, refreshList, askConflict]);

  // Our own LAZ (`auto`) needs no questions — its scanner is known and
  // every attribute it carries comes along.
  useEffect(() => {
    if (!pendingImport?.auto || pendingImport.pointFile) return;
    const p = pendingImport;
    setPendingImport(null);
    void runConvert(p, p.scannerType ?? 'other', undefined, p.columns, true, undefined, !dirty);
  }, [pendingImport, runConvert, dirty]);

  // Export the active octree via the dialog → save-file picker → Rust.
  const handleExport = useCallback(async (octreeDir: string, name: string, opts: OctreeExportOptions) => {
    const api = (window as unknown as Record<string, unknown>).desktop as {
      saveCloudDialog?: (n: string, filter: { name: string; extensions: string[] }) => Promise<string | null>;
      cloudExportOctreeLas?: (
        dir: string, out: string, normalize?: boolean, cellSize?: number,
        o?: {
          includeTreeId?: boolean; includeSemantic?: boolean;
          includeStandingDeadwood?: boolean; includeLayingDeadwood?: boolean;
          keepClassification?: boolean; keepIntensity?: boolean;
          decimals?: number; extrasToExport?: string[];
          filter?: OctreeExportFilter;
          targetCrs?: string;
          geoid?: string;
          las14?: boolean;
          standardFields?: boolean;
          delimiter?: string;
          header?: boolean;
          plyAscii?: boolean;
        },
      ) => Promise<ExportReport>;
    } | undefined;
    if (!api?.saveCloudDialog || !api?.cloudExportOctreeLas) {
      setStatus({ kind: 'err', msg: 'Octree export needs the desktop build.' });
      return;
    }
    const ext = opts.format;
    // Tiles on a grid go into a folder, every option for each.
    if (opts.grid) {
      const folder = await pickTileFolder('Folder for the tiles');
      if (!folder) return;
      let unlistenGrid: (() => void) | null = null;
      try {
        setOperation('Exporting');
        setLoading(true);
        setProgress(0);
        setStatus({ kind: 'info', msg: `Exporting tiles of ${opts.grid.tileSize} m to ${ext.toUpperCase()}…` });
        unlistenGrid = await onOctreeProgress((_stage, pct) => setProgress(pct));
        const { grid, format: _f, ...rest } = opts;
        const rep = await exportGrid(octreeDir, {
          outDir: folder, tileSize: grid.tileSize, buffer: grid.buffer, origin: grid.origin, namePattern: grid.namePattern, format: ext,
        }, { ...rest, targetCrs: rest.targetCrs?.spec });
        setStatus({ kind: 'ok', msg: `Exported ${describeGridExport(rep)}` });
      } catch (e) {
        setStatus({ kind: 'err', msg: `Tile export failed: ${e instanceof Error ? e.message : String(e)}` });
      } finally {
        unlistenGrid?.();
        setLoading(false);
        setOperation(null);
        setProgress(0);
      }
      return;
    }
    const picked = await api.saveCloudDialog(`${safeOutputName(name) || 'octree'}.${ext}`, cloudSaveFilter(ext));
    if (!picked) return;
    // The Rust writer dispatches on the path's extension — LAS, LAZ,
    // text, PLY, E57 — so the dialog's choice wins over whatever the
    // save sheet kept.
    const target = withExportExtension(picked, ext);
    let unlisten: (() => void) | null = null;
    try {
      setOperation('Exporting');
      setLoading(true);
      setProgress(0);
      // Name every transformation that will run. Reprojection and the
      // geoid correction each change the numbers in the file, and a
      // status line that mentions only one of them makes the other
      // invisible in exactly the case where the user most needs to know
      // it happened.
      const transforms = [
        opts.targetCrs ? `reprojecting to ${opts.targetCrs.label}` : null,
        opts.geoid ? `converting heights to orthometric via ${opts.geoid}` : null,
      ].filter(Boolean) as string[];
      setStatus({
        kind: 'info',
        msg: transforms.length
          ? `Exporting octree to ${ext.toUpperCase()}, ${transforms.join(' and ')}…`
          : `Exporting octree to ${ext.toUpperCase()}…`,
      });
      unlisten = await onOctreeProgress((stage, pct) => {
        if (stage === 'export') setProgress(pct);
      });
      const report = await api.cloudExportOctreeLas(octreeDir, target, opts.normalize, opts.cellSize, {
        includeTreeId: opts.includeTreeId,
        includeSemantic: opts.includeSemantic,
        includeStandingDeadwood: opts.includeStandingDeadwood,
        includeLayingDeadwood: opts.includeLayingDeadwood,
        keepClassification: opts.keepClassification,
        keepIntensity: opts.keepIntensity,
        decimals: opts.decimals,
        extrasToExport: opts.extrasToExport,
        filter: opts.filter,
        targetCrs: opts.targetCrs?.spec,
        geoid: opts.geoid,
        las14: opts.las14,
        standardFields: opts.standardFields,
        delimiter: opts.delimiter,
        header: opts.header,
        plyAscii: opts.plyAscii,
      });
      // A normalised export leaves out any point with no ground beneath
      // it — it has no height above ground, and LAS cannot store a NaN Z.
      // Say so: a file quietly short of points is the thing worth
      // noticing, not the thing to hide.
      const dropped = (report.skippedNoGround > 0
        ? ` — ${report.skippedNoGround.toLocaleString()} points left out, no ground surface beneath them`
        : '') + (report.las14Because ? ` — ${report.las14Because}` : '');
      setStatus({
        kind: report.skippedNoGround > 0 ? 'warn' : 'ok',
        msg: transforms.length
          ? `Exported ${report.written.toLocaleString()} points → ${target} (${transforms.join(', ')})${dropped}`
          : `Exported ${report.written.toLocaleString()} points → ${target}${dropped}`,
      });
    } catch (e) {
      setStatus({ kind: 'err', msg: `Octree export failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      unlisten?.();
      setLoading(false);
      setOperation(null);
      setProgress(0);
    }
  }, []);

  // The second window (commands/compare_window.rs). A dataset
  // the other window holds opens read-only here; one this window opens
  // first is its own until it is closed.
  const [readOnly, setReadOnly] = useState<{ holder: string } | null>(null);
  const openDir = viewingOctree?.dir ?? null;
  useEffect(() => {
    const d = compareBridge();
    setReadOnly(null);
    if (!openDir || !d?.windowClaimDataset) return;
    let cancelled = false;
    void d.windowClaimDataset(openDir).then((holder) => {
      if (cancelled) return;
      d.setReadOnlyDatasets?.(holder ? [openDir] : []);
      setReadOnly(holder ? { holder } : null);
      setCompare({ readOnly: holder ? { dir: openDir, holder } : null });
    }).catch(() => { /* an older backend: one window */ });
    return () => {
      cancelled = true;
      void d.windowReleaseDataset?.(openDir).catch(() => { /* ignore */ });
      d.setReadOnlyDatasets?.([]);
      setCompare({ readOnly: null });
    };
  }, [openDir]);
  // …and the second window opens the dataset it was asked for: at start
  // (in its address) and whenever the editor asks for another.
  const openForCompare = useCallback(async (dir: string) => {
    try {
      const opened = await openOctree(dir);
      setDirty(false);
      setViewingOctree(opened);
    } catch (e) {
      setStatus({ kind: 'err', msg: `Open octree failed: ${(e as Error).message}` });
    }
  }, []);
  useEffect(() => {
    if (getCompare().role !== 'compare') return;
    const dir = initialDataset(window.location.search);
    if (dir) void openForCompare(dir);
    const d = compareBridge();
    let off: (() => void) | null = null;
    let alive = true;
    void d?.onCompareOpenDataset?.((next) => {
      void (async () => {
        if (dirtyRef.current && !await confirmDialog('The open cloud has unsaved edits. Open the other one anyway and lose them?')) return;
        await openForCompare(next);
      })();
    }).then((u) => { if (alive) off = u; else u(); });
    return () => { alive = false; off?.(); };
  }, [openForCompare]);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  // What is open, for Rename Project (state/editorSession.ts)
  useEffect(() => {
    setEditorSession({ dir: viewingOctree?.dir ?? null, dirty });
    return () => setEditorSession({ dir: null, dirty: false });
  }, [viewingOctree?.dir, dirty]);

  const closeOctreeView = useCallback(async () => {
    if (dirty && !await confirmDialog('Octree has unsaved edits. Close anyway and lose them?')) return;
    setViewingOctree(null);
    setDirty(false);
  }, [dirty]);

  if (!octreeImportAvailable() && !project) {
    return (
      <div className="absolute left-0 right-0 bottom-0 flex items-center justify-center mono text-[12px]" style={{ top: 52, color: 'var(--text-mute)', background: 'var(--viewport-bg)' }}>
        Open a project to start editing.
      </div>
    );
  }

  return (
    <>
      <EditorShell
        octree={viewingOctree}
        projectName={project?.meta.name ?? null}
        octreeList={octreeList}
        onImport={() => void pickData('file')}
        onOpenOctree={async (entry) => {
          if (entry.dir === viewingOctree?.dir) return;
          if (dirty && !await confirmDialog('The active cloud has unsaved edits. Switch anyway and lose them?')) return;
          try {
            const opened = await openOctree(entry.dir);
            setDirty(false);
            setViewingOctree(opened);
          } catch (e) {
            setStatus({ kind: 'err', msg: `Open octree failed: ${(e as Error).message}` });
          }
        }}
        onRemoveDataset={async (entry) => {
          // If the user is currently editing this dataset, refuse without
          // explicit consent — silently dropping unsaved edits is exactly
          // what we're trying to stop happening. Otherwise just one
          // confirm for the disk delete itself.
          const isActive = entry.dir === viewingOctree?.dir;
          if (isActive && dirty) {
            if (!await confirmDialog(`"${entry.name}" has UNSAVED EDITS. Remove the dataset anyway and lose them permanently?`)) return;
          } else if (!await confirmDialog(`Delete dataset "${entry.name}" from the project? This removes the octree directory from disk and cannot be undone.`)) {
            return;
          }
          const api = (window as unknown as Record<string, unknown>).desktop as {
            octreeRemoveDataset?: (dir: string) => Promise<void>;
          } | undefined;
          if (!api?.octreeRemoveDataset) {
            setStatus({ kind: 'err', msg: 'Dataset removal needs the desktop build.' });
            return;
          }
          try {
            if (isActive) {
              // Close the viewer first so nothing tries to read the dir
              // mid-delete (Windows file-locking quirks otherwise).
              setViewingOctree(null);
              setDirty(false);
            }
            await api.octreeRemoveDataset(entry.dir);
            // The metrics cache holds one row per tree of every dataset
            // it has measured. A deleted dataset's rows can never be
            // asked for again, so holding them is pure leak.
            invalidateTreeMetrics(entry.dir);
            setStatus({ kind: 'ok', msg: `Removed dataset "${entry.name}".` });
            await refreshList();
          } catch (e) {
            setStatus({ kind: 'err', msg: `Remove dataset failed: ${e instanceof Error ? e.message : String(e)}` });
          }
        }}
        onCloseOctree={closeOctreeView}
        onExportLas={(filters) => { if (viewingOctree) setExportTarget({ dir: viewingOctree.dir, name: viewingOctree.meta.name, filters }); }}
        onDirtyChange={setDirty}
        busy={loading}
        status={status}
        progress={progress}
        operation={operation}
        onDismissStatus={() => setStatus(null)}
        onDatasetsChanged={refreshList}
        readOnly={readOnly}
        onReloadActiveOctree={async () => {
          if (!viewingOctree) return;
          // Defence in depth. Editing is blocked while a dataset-mutating
          // command runs (src/state/datasetBusy.ts), so this should never
          // fire — but the reload replaces the in-memory patch store with
          // what is on disk and clears undo, so if an edit did survive to
          // here, losing it silently is the one outcome that must not
          // happen. onOpenOctree guards a dataset switch the same way.
          if (dirty && !await confirmDialog(
            'The active cloud has unsaved edits and reloading it will discard them. Reload anyway?',
          )) return;
          try {
            const reopened = await openOctree(viewingOctree.dir);
            setDirty(false);
            setViewingOctree(reopened);
          } catch (e) {
            setStatus({ kind: 'err', msg: `Reload failed: ${(e as Error).message}` });
          }
        }}
      />

      {exportTarget && (
        <OctreeExportDialog
          datasetName={exportTarget.name}
          availableExtras={viewingOctree?.meta.extras?.map(e => ({ name: e.name, min: e.min, max: e.max })) ?? []}
          filters={exportTarget.filters}
          sourceCrs={effectiveCrs(viewingOctree?.meta.crs, project?.meta.coordinateSystem)?.crs}
          verticalCrs={viewingOctree?.meta.vertical}
          onCancel={() => setExportTarget(null)}
          onExport={(opts) => {
            const t = exportTarget;
            setExportTarget(null);
            void handleExport(t.dir, t.name, opts);
          }}
          octreeDir={exportTarget.dir}
          unsavedEdits={dirty && viewingOctree?.dir === exportTarget.dir}
          onRealigned={() => {
            // The offset on disk moved; the open view still holds the
            // old one. Reopen when nothing unsaved would be lost — the
            // reload replaces the in-memory patch store — and otherwise
            // leave it to the user's own Reload after saving.
            if (dirty || !viewingOctree || viewingOctree.dir !== exportTarget.dir) return;
            const dir = exportTarget.dir;
            void (async () => {
              try { setViewingOctree(await openOctree(dir)); }
              catch (e) { setStatus({ kind: 'err', msg: `Reload failed: ${(e as Error).message}` }); }
            })();
          }}
        />
      )}

      {conflict && (
        <DatasetExistsDialog fileName={conflict.fileName} datasetName={conflict.datasetName} onChoose={conflict.answer} />
      )}

      {pendingImport && !pendingImport.auto && (
        <ImportMappingDialog
          initialScanner={pendingImport.scannerType}
          fileName={pendingImport.fileName}
          isLas={pendingImport.pointFile === null}
          columns={pendingImport.columns}
          pointFormat={pendingImport.pointFormat}
          lasVersion={pendingImport.lasVersion}
          pointCount={pendingImport.pointCount}
          sizeBytes={pendingImport.sizeBytes}
          wideColumns={pendingImport.wideColumns}
          mode={pendingImport.pointFile ? 'pointFile' : 'scannerOnly'}
          pointFile={pendingImport.pointFile ?? undefined}
          onCancel={() => setPendingImport(null)}
          tiles={pendingImport.pointFile ? undefined : (pendingImport.tiles ?? [pendingImport.srcPath])}
          onConfirm={c => {
            const p = pendingImport;
            setPendingImport(null);
            void runConvert(p, c.scannerType, c.preSegmented, c.extraNames, c.includeDeadwood, c.fileMapping, true, c.tileOpts, c.name);
          }}
        />
      )}
    </>
  );
}
