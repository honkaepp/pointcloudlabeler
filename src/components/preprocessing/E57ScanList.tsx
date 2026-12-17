// E57 scan-position list — one row per Data3D section in the imported
// .e57 file. Pick which scans to export, optionally crop to a world bbox
// (post-pose / project frame, the same convention every panel uses) and
// merge into a single LAS / LAZ the Editor module can open.

import { useMemo, useState } from 'react';
import { useProject } from '../../context/ProjectContext';
import type { E57ProjectSummary, E57ScanPosition } from './E57ProjectPanel';
import { confirmDialog } from '../../ui/dialogs';
import { Disclosure, LinkBtn, Note, NextStep, RunButton, Section } from '../shell/panelUi';
import { CropFields, EMPTY_CROP, FileHeader, StatusLine, cropSummary, type CropText, type Status } from './dataParts';

interface Props {
  project: E57ProjectSummary;
  onChange: () => void | Promise<void>;
  onStatus: (s: Status) => void;
  /** What the last action on this card came to, shown under the button. */
  status: Status;
}

export default function E57ScanList({ project, onChange, onStatus, status }: Props) {
  const { project: pointcloudlabeler } = useProject();
  const [selected, setSelected] = useState<Set<string>>(() => new Set(project.scanPositions.map(p => p.id)));
  const [exportBusy, setExportBusy] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [bbox, setBbox] = useState<CropText>(EMPTY_CROP);
  const [cropOpen, setCropOpen] = useState(false);

  const allOn = selected.size === project.scanPositions.length;
  const anySelected = selected.size > 0;

  const totalPts = useMemo(() => {
    let n = 0;
    for (const sp of project.scanPositions) {
      if (selected.has(sp.id)) n += sp.pointCount;
    }
    return n;
  }, [project.scanPositions, selected]);

  const toggleAll = () => {
    setSelected(allOn ? new Set() : new Set(project.scanPositions.map(p => p.id)));
  };
  const toggleOne = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  // Listen for the e57-progress event the Rust side emits during export.
  // Wired up only while the dialog is busy so we don't leak listeners.
  // Uses the global tauri event API if present.
  const subscribeProgress = (): (() => void) | null => {
    const t = (window as unknown as { __TAURI__?: { event?: { listen?: (name: string, cb: (e: { payload: { pct: number } }) => void) => Promise<() => void> } } }).__TAURI__;
    const listen = t?.event?.listen;
    if (!listen) return null;
    let off: (() => void) | null = null;
    listen('e57-progress', (e) => {
      const pct = e?.payload?.pct;
      if (typeof pct === 'number') setExportPct(pct);
    }).then((unlisten) => { off = unlisten; }).catch(() => { /* no-op */ });
    return () => { if (off) off(); };
  };

  const doExport = async () => {
    if (!pointcloudlabeler?.folder) return;
    const api = (window as unknown as Record<string, unknown>).desktop as {
      e57ExportRegion?: (args: {
        projectFolder: string;
        e57Id: string;
        scanPositionIds: string[];
        bbox: { xMin: number | null; xMax: number | null; yMin: number | null; yMax: number | null; zMin: number | null; zMax: number | null };
        outPath: string;
      }) => Promise<{ outPath: string; pointCount: number }>;
      saveLasDialog?: (filename: string) => Promise<string | null>;
    } | undefined;
    if (!api?.e57ExportRegion || !api?.saveLasDialog) {
      onStatus({ kind: 'err', msg: 'E57 region export needs the desktop build.' });
      return;
    }
    const filename = `${safeFilename(project.name)}_crop.laz`;
    const out = await api.saveLasDialog(filename);
    if (!out) return;
    setExportBusy(true); setExportPct(0);
    const unsubscribe = subscribeProgress();
    onStatus(null);
    try {
      const parseN = (s: string): number | null => {
        const v = parseFloat(s);
        return Number.isFinite(v) ? v : null;
      };
      const res = await api.e57ExportRegion({
        projectFolder: pointcloudlabeler.folder,
        e57Id: project.id,
        scanPositionIds: [...selected],
        bbox: {
          xMin: parseN(bbox.xMin), xMax: parseN(bbox.xMax),
          yMin: parseN(bbox.yMin), yMax: parseN(bbox.yMax),
          zMin: parseN(bbox.zMin), zMax: parseN(bbox.zMax),
        },
        outPath: out,
      });
      onStatus({ kind: 'ok', msg: `Wrote ${res.pointCount.toLocaleString()} points to ${res.outPath}.` });
    } catch (e) {
      onStatus({ kind: 'err', msg: `E57 export failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      if (unsubscribe) unsubscribe();
      setExportBusy(false); setExportPct(0);
    }
  };

  const remove = async () => {
    if (!pointcloudlabeler?.folder) return;
    if (!await confirmDialog(`Forget E57 file "${project.name}"? The original .e57 stays on disk; only PointCloudLabeler's manifest is removed.`)) return;
    const api = (window as unknown as Record<string, unknown>).desktop as {
      e57RemoveProject?: (args: { projectFolder: string; e57Id: string }) => Promise<void>;
    } | undefined;
    if (!api?.e57RemoveProject) {
      onStatus({ kind: 'err', msg: 'Cannot remove — desktop command missing.' });
      return;
    }
    try {
      await api.e57RemoveProject({ projectFolder: pointcloudlabeler.folder, e57Id: project.id });
      onStatus({ kind: 'ok', msg: `Removed E57 file "${project.name}".` });
      await onChange();
    } catch (e) {
      onStatus({ kind: 'err', msg: `Remove failed: ${e instanceof Error ? e.message : String(e)}` });
    }
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <FileHeader name={project.name} path={project.sourcePath} onRemove={() => void remove()} removeTitle="Forget this E57 file (leaves the original alone)">
        <Note>
          {project.scanPositions.length} scan position{project.scanPositions.length === 1 ? '' : 's'}
          {project.libraryVersion ? ` · ${project.libraryVersion}` : ''}
        </Note>
        {project.coordinateMetadata && (
          <div className="text-[11px] truncate" title={project.coordinateMetadata} style={{ color: 'var(--text-mute)' }}>
            Coordinate system: <span className="mono">{project.coordinateMetadata}</span>
          </div>
        )}
      </FileHeader>

      <Section title="1 · Scan positions to use" sub={`${selected.size} of ${project.scanPositions.length}${totalPts > 0 ? ` · ~${(totalPts / 1e6).toFixed(1)}M points` : ''}`}>
        <div className="rounded-md overflow-hidden" style={{ border: '1px solid var(--line)' }}>
          <div className="max-h-[260px] overflow-y-auto scroll-thin">
            {project.scanPositions.length === 0 ? (
              <div className="p-4 text-[11.5px] text-center" style={{ color: 'var(--text-mute)' }}>
                No scan positions in this file (the .e57 carries no Data3D sections).
              </div>
            ) : (
              project.scanPositions.map((sp, i) => (
                <ScanRow
                  key={sp.id}
                  sp={sp}
                  alt={i % 2 === 0}
                  on={selected.has(sp.id)}
                  onToggle={() => toggleOne(sp.id)}
                />
              ))
            )}
          </div>
        </div>
        {project.scanPositions.length > 1 && (
          <LinkBtn onClick={toggleAll}>{allOn ? 'Select none' : 'Select all'}</LinkBtn>
        )}
      </Section>

      <Section title="2 · Merge into one file">
        <Disclosure title="Crop to a box" open={cropOpen} setOpen={setCropOpen} summary={cropSummary(bbox)}>
          <CropFields bbox={bbox} setBbox={setBbox} />
          <Note>In the file's shared world frame, after each scan's pose. Leave a field empty to keep that axis whole.</Note>
        </Disclosure>
        <RunButton busy={exportBusy} disabled={!anySelected || exportBusy} onClick={() => void doExport()}
          label={`Merge into one LAS / LAZ…${anySelected ? ` (${selected.size})` : ''}`} busyLabel="Merging…" pct={exportPct}
          title={anySelected ? "Read the points of the ticked scans, apply each scan's pose, crop and merge them into one LAS / LAZ" : 'Tick at least one first'} />
        {!anySelected && <Note>Tick at least one above.</Note>}
        <StatusLine status={status} />
        <NextStep>Then open the file with Open data… to bring it into the Editor.</NextStep>
      </Section>
    </div>
  );
}

function ScanRow({ sp, on, alt, onToggle }: {
  sp: E57ScanPosition; on: boolean; alt: boolean; onToggle: () => void;
}) {
  // E57 files declare per-scan attributes (intensity, color, cartesian /
  // spherical coords). Surface them as little tags so the user can spot
  // a scan that's intensity-only (no RGB) before exporting.
  const tags: string[] = [];
  if (sp.hasIntensity) tags.push('I');
  if (sp.hasColor) tags.push('RGB');
  if (sp.hasSpherical && !sp.hasCartesian) tags.push('sph');

  return (
    <button
      onClick={onToggle}
      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left transition-all"
      style={{
        background: alt ? 'var(--wash-1)' : 'transparent',
        borderLeft: `3px solid ${on ? 'var(--accent)' : 'transparent'}`,
      }}
      title={`Use ${sp.name} or not`}
      role="checkbox"
      aria-checked={on}
    >
      <span
        className="rounded-sm shrink-0 flex items-center justify-center"
        style={{ width: 14, height: 14, background: on ? 'var(--accent)' : 'rgba(0,0,0,0.3)', border: `1px solid ${on ? 'var(--accent)' : 'var(--line-strong)'}` }}
      >
        {on && (
          <svg width="9" height="9" viewBox="0 0 16 16" fill="none" stroke="#06140d" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8.5L6.5 12L13 4" />
          </svg>
        )}
      </span>
      <span className="text-[12px] flex-1 truncate" style={{ color: on ? 'var(--text)' : 'var(--text-dim)' }}>{sp.name}</span>
      {tags.length > 0 && (
        <span className="mono text-[10.5px] flex gap-1">
          {tags.map(t => (
            <span key={t} className="px-1 py-0.5 rounded-sm" style={{ color: 'var(--text-mute)', border: '1px solid var(--line)' }}>{t}</span>
          ))}
        </span>
      )}
      <span className="mono text-[11px]" style={{ color: 'var(--text-mute)' }}>
        {(sp.pointCount / 1e6).toFixed(1)}M
      </span>
    </button>
  );
}

function safeFilename(s: string): string {
  return s.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'e57';
}
