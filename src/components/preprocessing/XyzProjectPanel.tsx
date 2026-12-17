// XYZ / CSV / TXT project panel — list / import ASCII point-cloud
// files, edit each one's column-to-role mapping, crop a region and
// convert to LAS / LAZ for the Editor to open.

import { useState } from 'react';
import XyzImportDialog from './XyzImportDialog';
import XyzColumnMapping from './XyzColumnMapping';
import { ImporterCard, type Status } from './dataParts';

export interface XyzMapping {
  x: number;
  y: number;
  z: number;
  intensity: number | null;
  r: number | null;
  g: number | null;
  b: number | null;
  classification: number | null;
  /** A per-point time column, written as the LAS GPS time (f64) so the
   *  octree import carries it as gps_time. */
  gpsTime?: number | null;
}

export interface XyzProjectSummary {
  id: string;
  sourcePath: string;
  name: string;
  delimiter: string;
  hasHeader: boolean;
  headerNames: string[];
  columnCount: number;
  preview: string[][];
  approxPointCount: number;
  fileSize: number;
  mapping: XyzMapping;
  updatedAt: number;
}

interface Props {
  projects: XyzProjectSummary[];
  onChange: () => void | Promise<void>;
}

export default function XyzProjectPanel({ projects, onChange }: Props) {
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
        title="ASCII point clouds"
        lead="A text file of points (.xyz, .csv, .txt, .asc) to turn into LAS or LAZ: the delimiter and the header are found for you; you say which column is which."
        importLabel="+ Import ASCII file"
        importTitle="Pick an ASCII point-cloud file on disk"
        onImport={() => setImportOpen(true)}
        items={projects.map(p => ({
          id: p.id, name: p.name,
          meta: `${p.columnCount} columns · ~${(p.approxPointCount / 1e6).toFixed(1)}M points`,
        }))}
        selectedId={selected?.id ?? null}
        onSelect={(id) => { setSelectedId(id); setStatus(null); }}
        status={status}
        empty={<>
          <div className="text-[12.5px]" style={{ color: 'var(--text-dim)' }}>No ASCII files yet.</div>
          <div className="text-[11.5px]" style={{ color: 'var(--text-mute)', lineHeight: 1.5 }}>
            Import a <span className="mono">.xyz</span>, <span className="mono">.csv</span> or <span className="mono">.txt</span> file to map its columns and convert it to LAS or LAZ.
            Opening it with Open data… instead keeps every one of its columns.
          </div>
        </>}
      >
        {selected && (
          <XyzColumnMapping key={selected.id} project={selected} onChange={onChange} onStatus={setStatus} status={status} />
        )}
      </ImporterCard>

      {importOpen && (
        <XyzImportDialog
          onClose={() => setImportOpen(false)}
          onImported={async () => { setImportOpen(false); await onChange(); }}
          onStatus={setStatus}
        />
      )}
    </>
  );
}
