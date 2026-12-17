// Top bar — slim, glassy, holds the project / dataset name and the
// command-palette trigger. Window controls stay native (Tauri owns the
// chrome). The dataset name reads through to the open octree's metadata
// so the title always matches what's in the viewport.

import { useOctreeShell } from './OctreeShellContext';
import { formatChord, keySuffix, useKeybindings } from '../../state/keybindings';
import { openHelp } from '../../help/helpStore';

interface Props {
  projectName: string | null;
  onCloseOctree?: () => void;
  /** True while a long-running op is in flight; the title bar grows a
   *  small spinner so the user knows a save / export is still running. */
  busy?: boolean;
}

const HEIGHT = 40;

export default function TopBar({ projectName, onCloseOctree, busy }: Props) {
  const { octree, setPaletteOpen, dirty, editMode, setEditMode } = useOctreeShell();
  const dsName = octree?.meta.name ?? null;
  const pts = octree?.meta.pointCount;
  // The keys shown here are the user's own; an unbound one shows none.
  const keys = useKeybindings();

  return (
    <div
      className="flex items-center px-3 gap-3 hairline-b shrink-0"
      style={{
        height: HEIGHT,
        background: 'rgba(8, 14, 11, 0.92)',
        backdropFilter: 'blur(20px) saturate(140%)',
        WebkitBackdropFilter: 'blur(20px) saturate(140%)',
        zIndex: 30,
      }}
    >
      {/* The open dataset. The product and the project are named in the
          module bar above; saying them again here was noise. */}
      <div className="flex items-baseline gap-2 flex-1 min-w-0">
        {dsName ? (
          <>
            <span className="text-[13px] font-semibold truncate" style={{ color: 'var(--text)' }} title={projectName ? `${dsName} in ${projectName}` : dsName}>
              {dsName}
            </span>
            {dirty && <span className="text-[11.5px]" style={{ color: 'var(--warn)' }} title="Edits not saved yet">● unsaved</span>}
            {pts != null && (
              <span className="mono text-[11.5px]" style={{ color: 'var(--text-mute)' }}>
                {pts.toLocaleString()} points
              </span>
            )}
          </>
        ) : (
          <span className="text-[12px]" style={{ color: 'var(--text-mute)' }}>No dataset open</span>
        )}
        {busy && (
          <span className="blink text-[11.5px]" style={{ color: 'var(--accent)', marginLeft: 6 }}>working…</span>
        )}
      </div>

      {/* Current mode — single source of truth for what a left-drag does. */}
      {octree && (
        <button
          onClick={() => setEditMode(!editMode)}
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px]"
          title={`${editMode ? 'Edit mode: a drag selects points' : 'Camera mode: a drag turns the view'}. Click or press the key to switch${keySuffix(keys['mode.toggle'])}`}
          style={{
            border: '1px solid color-mix(in oklch, var(--accent) 45%, transparent)',
            background: editMode ? 'color-mix(in oklch, var(--accent) 18%, transparent)' : 'var(--wash-1)',
            color: editMode ? 'var(--accent)' : 'var(--text-dim)',
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: 3, background: editMode ? 'var(--accent)' : 'var(--text-mute)' }} />
          {editMode ? 'Edit' : 'Camera'}
          {keys['mode.toggle'] && <span className="kbd" style={{ marginLeft: 4 }}>{formatChord(keys['mode.toggle'])}</span>}
        </button>
      )}

      {/* Command palette trigger — visual hint that ⌘K opens it. */}
      <button
        onClick={() => setPaletteOpen(true)}
        data-tour="palette"
        className="flex items-center gap-2 rounded-md px-2.5 py-1 hover:bg-white/5 transition-colors text-[12px]"
        style={{ border: '1px solid var(--line-strong)', color: 'var(--text-dim)' }}
        title={`Command palette${keySuffix(keys['view.palette'])}`}
      >
        <SearchIcon />
        <span>Search…</span>
        {keys['view.palette'] && <span className="kbd" style={{ marginLeft: 6 }}>{formatChord(keys['view.palette'])}</span>}
      </button>

      {/* The user guide */}
      <button
        onClick={() => openHelp()}
        data-tour="help"
        className="flex items-center gap-1.5 rounded-md px-2.5 py-1 hover:bg-white/5 transition-colors text-[12px]"
        style={{ border: '1px solid var(--line-strong)', color: 'var(--text-dim)' }}
        title={`User guide${keySuffix(keys['help.open'])}`}
      >
        <span className="font-semibold">?</span>
        <span>Help</span>
      </button>

      {onCloseOctree && octree && (
        <button
          onClick={onCloseOctree}
          className="btn btn-ghost !h-7 !px-2.5 text-[12px]"
          title="Close this dataset and return to the start view"
        >
          ✕ Close
        </button>
      )}
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-3-3" />
    </svg>
  );
}
