// The question an import asks when the project already has a dataset under
// the name the file would take: keep both (the default), replace, or cancel.
//
// The dataset folder comes from the file name alone, and rebuilding a
// dataset deletes its sidecars — the saved edits, tree merges, review marks,
// species, plot boundary and branches — so a file imported again under the
// same name used to replace all of that without a word. The backend now
// refuses to write over a dataset unless told (octree.rs import_target), and
// this is how the editor tells it.

import { useEffect } from 'react';
import { datasetConflictText, type DatasetConflictChoice } from '../persistence/octreeStore';

interface Props {
  fileName: string;
  datasetName: string;
  onChoose: (choice: DatasetConflictChoice) => void;
}

export default function DatasetExistsDialog({ fileName, datasetName, onChoose }: Props) {
  const text = datasetConflictText(fileName, datasetName);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onChoose('cancel'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onChoose]);

  return (
    <div className="absolute inset-0 z-[70] flex items-center justify-center pointer-events-auto"
      style={{ background: 'rgba(6,10,8,0.62)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}
      role="dialog" aria-modal="true" aria-label="A dataset with this name exists">
      <div className="panel rounded-xl overflow-hidden" style={{ width: 520, maxWidth: '94vw', background: 'var(--panel-solid)' }}>
        <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--line)', background: 'var(--wash-1)' }}>
          <div className="text-[14px] font-semibold" style={{ color: 'var(--text)' }}>{text.title}</div>
        </div>
        <div className="px-5 py-4 flex flex-col gap-2.5">
          <div className="mono text-[11px]" style={{ color: 'var(--text-dim)', lineHeight: 1.55 }}>{text.body}</div>
          <div className="mono text-[11px] px-2.5 py-2 rounded-md" role="note"
            style={{ color: 'var(--text)', lineHeight: 1.55, background: 'rgba(224,80,107,0.08)', border: '1px solid color-mix(in oklch, var(--danger, #e0506b) 40%, transparent)' }}>
            {text.replace}
          </div>
        </div>
        <div className="flex items-center justify-end gap-1.5 px-5 py-3.5" style={{ borderTop: '1px solid var(--line)', background: 'var(--wash-1)' }}>
          <button className="btn !px-3" onClick={() => onChoose('cancel')}>Cancel</button>
          <button className="btn !px-3" onClick={() => onChoose('replace')}
            style={{ color: 'var(--danger, #e0506b)' }}
            title="Rebuild the dataset that is there from this file; its edits and annotations are deleted">
            Replace
          </button>
          <button className="btn btn-primary !px-3" autoFocus onClick={() => onChoose('keep')}
            title="Import under a new name beside the dataset that is there">
            Keep both
          </button>
        </div>
      </div>
    </div>
  );
}
