// PTX / PTS project panel — list / import Leica Cyclone ASCII files,
// browse their scan sections, and export a cropped + merged LAS / LAZ.
//
// Each registered file gets a folder under
//   <projectFolder>/preprocessing/ptx/<safeName>/
// holding a manifest.json (file path, per-section name + pose + point
// count + byte offset for fast seek-to-block on export).

import { useState } from 'react';
import PtxImportDialog from './PtxImportDialog';
import PtxScanList from './PtxScanList';
import { ImporterCard, type Status } from './dataParts';

export interface PtxScanPosition {
  id: string;
  name: string;
  pointCount: number;
  /** 4×4 pose (scan local → world), row-major. Identity for PTS. */
  pose: number[];
  hasIntensity: boolean;
  hasColor: boolean;
  /** File byte offset where this section's first point line starts. */
  pointByteOffset: number;
  /** Detected per-point columns (3, 4, 6 or 7). */
  columnsPerPoint: number;
}

export interface PtxProjectSummary {
  id: string;
  sourcePath: string;
  name: string;
  /** "ptx" or "pts" — set by the Rust side from the file extension. */
  kind: string;
  scanPositions: PtxScanPosition[];
  updatedAt: number;
}

interface Props {
  projects: PtxProjectSummary[];
  onChange: () => void | Promise<void>;
}

export default function PtxProjectPanel({ projects, onChange }: Props) {
  const [importOpen, setImportOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // What the last action here came to, shown under its button.
  const [status, setStatus] = useState<Status>(null);
  // The first file until another is picked — the list arrives after
  // the first render, so a selection taken then would stay empty.
  const selected = projects.find(p => p.id === selectedId) ?? projects[0] ?? null;

  return (
    <>
      <ImporterCard
        title="PTX / PTS files"
        lead="Leica Cyclone's text format — also written by Topcon MAGNET Collage, 3D Forest and NavVis IndoorViewer. A PTX keeps each scan's pose, so its scans can be co-registered below before you merge them."
        importLabel="+ Import PTX / PTS"
        importTitle="Pick a .ptx or .pts file on disk"
        onImport={() => setImportOpen(true)}
        items={projects.map(p => ({
          id: p.id, name: p.name,
          meta: `${p.scanPositions.length} section${p.scanPositions.length === 1 ? '' : 's'} · ${p.kind.toUpperCase()}`,
        }))}
        selectedId={selected?.id ?? null}
        onSelect={(id) => { setSelectedId(id); setStatus(null); }}
        status={status}
        empty={<>
          <div className="text-[12.5px]" style={{ color: 'var(--text-dim)' }}>No PTX / PTS files yet.</div>
          <div className="text-[11.5px]" style={{ color: 'var(--text-mute)', lineHeight: 1.5 }}>
            Import a <span className="mono">.ptx</span> or <span className="mono">.pts</span> file to list its scan sections, then merge the ones you want — cropped if you like — into one LAS or LAZ for the Editor.
          </div>
        </>}
      >
        {selected && (
          <PtxScanList key={selected.id} project={selected} onChange={onChange} onStatus={setStatus} status={status} />
        )}
      </ImporterCard>

      {importOpen && (
        <PtxImportDialog
          onClose={() => setImportOpen(false)}
          onImported={async () => { setImportOpen(false); await onChange(); }}
          onStatus={setStatus}
        />
      )}
    </>
  );
}
