// The one door data comes in by (see io/dataOpen.ts).
//
// Mounted by App in every state, with or without a project, so that a file
// dropped on the welcome screen, on the editor or on any other module — or
// opened with File → Open Data… or an "Open data" button — goes where it
// belongs:
//
//   a point cloud           → the editor's import (several: one after another)
//   a .zip of clouds        → unpacked into the project's imports folder, then as above
//   a PTX                   → the Data tab's PTX importer
//   a project               → opened
//   other data files        → layers over the cloud: a trajectory (_traj.txt),
//                             scan positions, targets, stems (CSV), a region
//                             (GeoJSON, shapefile), voxels, a mesh, a QSM
//                             (layers/fileLayers.ts; the project keeps them)
//
// With no project open, the project is made first: the New Project dialog
// comes up named after the data and placed where the last one was, and the
// data goes on once it exists.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import NewProjectDialog from './NewProjectDialog';
import NoticeStack from './NoticeStack';
import type { ModuleId } from './ModuleTabs';
import { openProject, type ProjectState } from '../persistence/projectStore';
import {
  OPENABLE_SUMMARY, focusDataHub, onOpenDataRequest, parentDir, pickData, plainPath, planOpen, projectNameFor, stemOf,
  type DataEntry, type DataPlan,
} from '../io/dataOpen';
import { pushNotice, updateNotice, dismissNotice } from '../state/notices';
import { setJob } from '../state/jobs';
import { tileCandidates } from '../io/sourceTiles';
import { joinPath, onEditorImportRequest, requestEditorImport, safeName } from '../state/editorImport';
import { openFileLayer, useProjectFileLayers } from './shell/fileLayerActions';
import { LAYER_KINDS, classifyOutput } from '../layers/fileLayers';

interface Props {
  project: ProjectState | null;
  onProject: (p: ProjectState) => void;
  onModule: (m: ModuleId) => void;
}

interface DoorDesktop {
  onDataDrop?: (cb: (entries: unknown) => void) => Promise<() => void>;
  onDataDrag?: (cb: (over: boolean) => void) => () => void;
  onDataProgress?: (cb: (e: { stage: string; pct: number }) => void) => Promise<() => void>;
  dataExtract?: (archive: string, dest: string, only: string[]) => Promise<unknown>;
  octreeCancel?: (stage: string) => Promise<boolean>;
  onMenuAction?: (cb: (action: string, payload?: unknown) => void) => () => void;
}

function desktop(): DoorDesktop | undefined {
  return (window as unknown as { desktop?: DoorDesktop }).desktop;
}

const LAST_PARENT_KEY = 'pointcloudlabeler-last-project-parent';

/** Where the last project was made (NewProjectDialog remembers it), for the next one. */
function lastProjectParent(): string {
  try { return plainPath(localStorage.getItem(LAST_PARENT_KEY) ?? ''); } catch { return ''; }
}

/** The entry a new project is named after. */
function namingEntry(plan: DataPlan): DataEntry | null {
  switch (plan.action) {
    case 'ptx': case 'extract': return plan.entry;
    case 'importClouds': {
      // Tiles of one area — all in one folder — name the project after it.
      const first = plan.entries[0];
      if (!first) return null;
      const tiles = tileCandidates(plan.entries.map(e => e.path));
      const dir = parentDir(first.path);
      const sameDir = tiles.length > 1 && tiles.every(t => parentDir(t) === dir);
      const dirName = dir.split(/[\\/]/).pop() ?? '';
      return sameDir && dirName
        ? { path: dir, name: dirName, isDir: true, size: 0, kind: 'folder', contents: [] }
        : first;
    }
    default: return null;
  }
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : typeof e === 'string' ? e : String(e);
}

// Several LAS/LAZ files waiting for "one cloud or one by one". Kept
// outside the component: the welcome screen and the open project each
// mount their own door, and a folder opened from the welcome screen asks
// its question only after the project it made has replaced that screen.
let pendingTiles: DataEntry[] | null = null;
const tileAskListeners = new Set<() => void>();
function setTileAsk(entries: DataEntry[] | null): void {
  pendingTiles = entries;
  for (const l of tileAskListeners) l();
}
function subscribeTileAsk(l: () => void): () => void {
  tileAskListeners.add(l);
  return () => { tileAskListeners.delete(l); };
}

export default function DataDoor({ project, onProject, onModule }: Props) {
  const projectRef = useRef(project);
  projectRef.current = project;
  const [dragOver, setDragOver] = useState(false);
  const [forData, setForData] = useState<{ plan: DataPlan; entry: DataEntry } | null>(null);
  const tileAsk = useSyncExternalStore(subscribeTileAsk, () => pendingTiles);
  // the layers the open project showed come back, and what is shown is kept
  useProjectFileLayers(project?.folder ?? null);

  const noteIgnored = (ignored: string[]) => {
    if (ignored.length === 0) return;
    const shown = ignored.slice(0, 6).join(', ') + (ignored.length > 6 ? `, … (${ignored.length - 6} more)` : '');
    pushNotice({ kind: 'warn', title: 'Opened one thing at a time', text: `Not opened: ${shown}. Open them after this one.` });
  };

  const importOneByOne = async (entries: DataEntry[]) => {
    for (const e of entries) await requestEditorImport(e.path);
    if (entries.length > 1) pushNotice({ kind: 'info', title: `${entries.length} point clouds`, text: 'Imported one after another; each asks its import options.' });
  };

  const route = useCallback(async (plan: DataPlan, folder: string): Promise<void> => {
    switch (plan.action) {
      case 'ptx':
        onModule('preprocessing');
        focusDataHub('ptx');
        pushNotice({ kind: 'info', title: `${plan.entry.name}`, text: 'A structured PTX — import it with the PTX panel’s Import (its scan positions are kept for co-registration).' });
        break;
      case 'importClouds':
        onModule('editor');
        // Several LAS/LAZ files may be tiles of one cloud — ask.
        if (tileCandidates(plan.entries.map(e => e.path)).length > 1) {
          setTileAsk(plan.entries);
          break;
        }
        await importOneByOne(plan.entries);
        break;
      case 'extract': {
        const d = desktop();
        if (!d?.dataExtract) {
          pushNotice({ kind: 'err', title: 'Archives need the desktop build' });
          break;
        }
        const dest = joinPath(joinPath(folder, 'imports'), safeName(stemOf(plan.entry.name)));
        const id = pushNotice({ kind: 'info', title: `Unpacking ${plan.entry.name}`, text: `into ${dest}`, progress: 0, action: { label: 'Stop', run: () => void d.octreeCancel?.('data-extract') } });
        let unlisten: (() => void) | null = null;
        try {
          const label = `Unpacking ${plan.entry.name}`;
          setJob('data-extract', { label, stage: 'starting', pct: 0, module: 'preprocessing' });
          unlisten = (await d.onDataProgress?.((e) => {
            updateNotice(id, { progress: e.pct, text: e.stage });
            setJob('data-extract', { label, stage: e.stage, pct: e.pct, module: 'preprocessing' });
          })) ?? null;
          const entries = await d.dataExtract(plan.entry.path, dest, plan.only) as DataEntry[];
          dismissNotice(id);
          await route(planOpen(entries), folder);
        } catch (e) {
          dismissNotice(id);
          const msg = errText(e);
          pushNotice({ kind: msg.startsWith('Stopped') ? 'info' : 'err', title: msg.startsWith('Stopped') ? 'Unpacking stopped' : `Could not unpack ${plan.entry.name}`, text: msg });
        } finally {
          unlisten?.();
          setJob('data-extract', null);
        }
        break;
      }
      default:
        break;
    }
    noteIgnored(plan.ignored);
  }, [onModule]);

  const handle = useCallback(async (all: DataEntry[]) => {
    setDragOver(false);
    // a trajectory, scan positions, stems, region, mesh or QSM: a layer, not a cloud to import
    const isLayer = (e: DataEntry) => !e.isDir && (LAYER_KINDS.has(classifyOutput(e.path)) || classifyOutput(e.path) === 'qsm');
    const layers = all.filter(isLayer);
    if (layers.length > 0) {
      onModule('editor');
      for (const e of layers) {
        try { await openFileLayer(e.path); } catch (err) { pushNotice({ kind: 'err', title: `Could not open ${e.name}`, text: errText(err) }); }
      }
      pushNotice({ kind: 'info', title: layers.length === 1 ? `${layers[0].name} is a layer` : `${layers.length} files are layers`, text: 'Shown over the cloud; Layers lists them, to hide or remove.' });
    }
    const entries = all.filter((e) => !isLayer(e));
    if (entries.length === 0) return;
    const plan = planOpen(entries);
    if (plan.action === 'nothing') {
      pushNotice({
        kind: 'warn',
        title: 'Nothing here PointCloudLabeler opens',
        text: `${plan.ignored.slice(0, 6).join(', ') || 'The folder is empty'}.\nIt opens: ${OPENABLE_SUMMARY.map(([k, v]) => `${k} (${v})`).join('; ')}.`,
      });
      return;
    }
    if (plan.action === 'openProject') {
      try {
        const p = await openProject(plan.folder);
        if (p) { onProject(p); onModule('editor'); }
      } catch (e) {
        pushNotice({ kind: 'err', title: 'Could not open the project', text: errText(e) });
      }
      noteIgnored(plan.ignored);
      return;
    }
    const folder = projectRef.current?.folder;
    const entry = namingEntry(plan);
    if (!folder && entry) { setForData({ plan, entry }); return; }
    if (folder) await route(plan, folder);
  }, [onProject, onModule, route]);

  // A drop (granted and classified by the Rust side), an open request from a
  // button, and File → Open Data….
  useEffect(() => {
    const d = desktop();
    let unlistenDrop: (() => void) | null = null;
    let alive = true;
    void d?.onDataDrop?.((v) => { if (Array.isArray(v)) void handle(v as DataEntry[]); }).then((u) => { if (alive) unlistenDrop = u; else u(); });
    const offDrag = d?.onDataDrag?.(setDragOver);
    const offOpen = onOpenDataRequest((entries) => void handle(entries));
    const offMenu = d?.onMenuAction?.((action) => { if (action === 'menu:open-data') void pickData('file'); });
    return () => { alive = false; unlistenDrop?.(); offDrag?.(); offOpen(); offMenu?.(); };
  }, [handle]);

  // What is handed to the editor's import: show the editor.
  useEffect(() => onEditorImportRequest(() => onModule('editor')), [onModule]);

  return (
    <>
      {dragOver && <DropOverlay hasProject={!!project} />}
      {forData && (
        <NewProjectDialog
          initialName={projectNameFor(forData.entry)}
          initialParent={lastProjectParent() || parentDir(forData.entry.path)}
          purpose={`For ${forData.entry.name}`}
          onClose={() => setForData(null)}
          onCreated={(p) => {
            const plan = forData.plan;
            setForData(null);
            onProject(p);
            void route(plan, p.folder);
          }}
        />
      )}
      {tileAsk && (
        <TileChoice
          entries={tileAsk}
          onOne={() => {
            const entries = tileAsk;
            setTileAsk(null);
            const tiles = tileCandidates(entries.map(e => e.path));
            const rest = entries.filter(e => !tiles.includes(e.path));
            void (async () => {
              await requestEditorImport(tiles[0], { tiles });
              if (rest.length > 0) await importOneByOne(rest);
            })();
          }}
          onEach={() => { const entries = tileAsk; setTileAsk(null); void importOneByOne(entries); }}
          onCancel={() => setTileAsk(null)}
        />
      )}
      <NoticeStack />
    </>
  );
}

/** Several LAS/LAZ files — tiles of one cloud, or clouds of their own? */
function TileChoice({ entries, onOne, onEach, onCancel }: { entries: DataEntry[]; onOne: () => void; onEach: () => void; onCancel: () => void }) {
  const tiles = tileCandidates(entries.map(e => e.path));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onCancel(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 flex items-center justify-center" style={{ zIndex: 95, background: 'rgba(6,10,8,0.62)', backdropFilter: 'blur(6px)' }} role="dialog" aria-label="Tiles">
      <div className="panel rounded-xl px-5 py-4 flex flex-col gap-3" style={{ width: 480, maxWidth: '94vw', background: 'var(--panel-solid)' }}>
        <div className="text-[14px] font-semibold" style={{ color: 'var(--text)' }}>{tiles.length} LAS/LAZ files</div>
        <div className="text-[12px]" style={{ color: 'var(--text-dim)', lineHeight: 1.5 }}>
          Tiles of one area come in as <b style={{ color: 'var(--text)' }}>one cloud</b>: segmentation and Tree review see across the tile borders,
          and Export → Source tiles writes the same files back. Separate plots or scans: import each on its own.
        </div>
        <div className="mono text-[10px] truncate" style={{ color: 'var(--text-dim)' }} title={entries.map(e => e.name).join('\n')}>
          {entries.slice(0, 5).map(e => e.name).join(', ')}{entries.length > 5 ? `, … (${entries.length - 5} more)` : ''}
        </div>
        <div className="flex gap-2 justify-end">
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn" onClick={onEach}>Each on its own</button>
          <button className="btn btn-primary" onClick={onOne} autoFocus>One cloud from the tiles</button>
        </div>
      </div>
    </div>
  );
}

function DropOverlay({ hasProject }: { hasProject: boolean }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center" style={{ zIndex: 90, pointerEvents: 'none', background: 'rgba(6,10,8,0.55)', backdropFilter: 'blur(3px)' }}>
      <div className="rounded-xl px-8 py-6 flex flex-col items-center gap-3"
        style={{ border: '2px dashed color-mix(in oklch, var(--accent) 70%, transparent)', background: 'rgba(10,17,13,0.92)', minWidth: 420 }}>
        <div className="text-[16px] font-semibold" style={{ color: 'var(--accent)' }}>Drop to open</div>
        <div className="flex flex-col gap-1">
          {OPENABLE_SUMMARY.map(([k, v]) => (
            <div key={k} className="mono text-[11px] flex gap-3">
              <span style={{ color: 'var(--text)', width: 150 }}>{k}</span>
              <span style={{ color: 'var(--text-mute)' }}>{v}</span>
            </div>
          ))}
        </div>
        {!hasProject && <div className="mono text-[10px]" style={{ color: 'var(--text-mute)' }}>A project is made for it first — named after the data.</div>}
      </div>
    </div>
  );
}
