// E57 project panel — list / import .e57 files, browse their scan
// positions, and export a cropped + merged LAS for the Editor module
// to open.
//
// Each registered E57 gets a folder under
//   <projectFolder>/preprocessing/e57/<safeName>/
// holding a manifest.json (file path, per-scan name + guid + pose +
// point count) so re-opening the PointCloudLabeler project re-lists the imports
// without re-parsing the .e57.

import { useState } from 'react';
import E57ImportDialog from './E57ImportDialog';
import E57ScanList from './E57ScanList';
import { ImporterCard, type Status } from './dataParts';

export interface E57ScanPosition {
  id: string;
  name: string;
  guid: string | null;
  pointCount: number;
  /** 4×4 pose (scan local → world), row-major. Identity when missing. */
  pose: number[];
  /** Local-frame bbox if the writer recorded CartesianBounds. */
  localBounds: [number, number, number, number, number, number] | null;
  /** Scan centroid in world coords. */
  worldCentre: [number, number, number] | null;
  hasCartesian: boolean;
  hasSpherical: boolean;
  hasIntensity: boolean;
  hasColor: boolean;
}

export interface E57ProjectSummary {
  id: string;
  sourcePath: string;
  name: string;
  guid: string | null;
  libraryVersion: string | null;
  coordinateMetadata: string | null;
  scanPositions: E57ScanPosition[];
  updatedAt: number;
}

interface Props {
  projects: E57ProjectSummary[];
  onChange: () => void | Promise<void>;
}

export default function E57ProjectPanel({ projects, onChange }: Props) {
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
        title="E57 files"
        lead="The open exchange format (ASTM E2807): an E57 written by any terrestrial or mobile scanner, or by the software that registers its scans."
        importLabel="+ Import E57 file"
        importTitle="Pick a .e57 file on disk"
        onImport={() => setImportOpen(true)}
        items={projects.map(p => ({
          id: p.id, name: p.name,
          meta: `${p.scanPositions.length} scan position${p.scanPositions.length === 1 ? '' : 's'}${p.libraryVersion ? ` · ${p.libraryVersion.split(' ')[0]}` : ''}`,
        }))}
        selectedId={selected?.id ?? null}
        onSelect={(id) => { setSelectedId(id); setStatus(null); }}
        status={status}
        empty={<>
          <div className="text-[12.5px]" style={{ color: 'var(--text-dim)' }}>No E57 files yet.</div>
          <div className="text-[11.5px]" style={{ color: 'var(--text-mute)', lineHeight: 1.5 }}>
            Import an <span className="mono">.e57</span> file to list its scan positions, then merge the ones you want — cropped if you like — into one LAS or LAZ for the Editor.
          </div>
        </>}
      >
        {selected && (
          <E57ScanList key={selected.id} project={selected} onChange={onChange} onStatus={setStatus} status={status} />
        )}
      </ImporterCard>

      {importOpen && (
        <E57ImportDialog
          onClose={() => setImportOpen(false)}
          onImported={async () => { setImportOpen(false); await onChange(); }}
          onStatus={setStatus}
        />
      )}
    </>
  );
}
