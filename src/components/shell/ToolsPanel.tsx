// Tools panel — the editing surface, and the first panel a user meets.
// It reads in the order the work is done: 1 the mode (camera or edit;
// measuring a distance beside it), 2 how a drag selects, 3 the label the
// selection gets — a tree id, a stem/branch/leaf label or a deadwood id,
// whichever the colour mode shows — and, apart, deleting points. The
// whole-cloud resets and the highlight colour sit under More options.
// Reads everything from the shell context so it can float anywhere; a
// drag in the viewport selects in Edit mode, Shift+drag orbits, Alt
// subtracts (handled in OctreeView).

import { useState, type ReactNode } from 'react';
import { useOctreeShell, type SelectTool } from './OctreeShellContext';
import { isDeadwoodExtra } from '../../persistence/octreeReader';
import { deadwoodAssignId } from './deadwoodId';
import { useKeybindings, formatChord, keySuffix, type KeyActionId } from '../../state/keybindings';
import { confirmDialog } from '../../ui/dialogs';
import { Disclosure, Lead, LinkBtn, Note, Ok, Section, Segmented, Warn } from './panelUi';
import { TINT_REACH_MAX, TINT_REACH_MIN } from './colourPrefs';

const TOOL_HINT: Record<SelectTool, string> = {
  lasso: 'Draw round the points.',
  rect: 'Drag a rectangle over the points.',
  poly: 'Click the corners; double-click, or click the first corner again, to close.',
};

export default function ToolsPanel() {
  const { tools, setTools, api, selectedCount, editMode, setEditMode, measuring, setMeasuring, display, setDisplay, octree } = useOctreeShell();
  const keys = useKeybindings();
  // The user's own key for an action, as shown; empty when unbound.
  const key = (id: KeyActionId) => (keys[id] ? formatChord(keys[id]) : '');
  const hasSel = selectedCount > 0;
  const ready = !!api;
  const canSelect = editMode && !measuring;
  // Whether this dataset carries the two reserved deadwood id channels.
  // New imports always do; only a legacy dataset imported before the
  // feature lacks them (then the Deadwood choice is hidden).
  const hasDeadwood = (octree?.meta.extras ?? []).some(e => isDeadwoodExtra(e.name));
  // Which label workflow the current colour mode maps to. Tree-id,
  // semantic and deadwood editing are deliberately separate: the controls
  // shown follow this so what you edit is always what you see. Any other
  // colour mode (height / intensity / class / flat) is display-only.
  const editTarget: 'tree_id' | 'semantic' | 'deadwood' | null =
    display.colorMode === 'tree_id' ? 'tree_id'
    : display.colorMode === 'semantic' ? 'semantic'
    : (display.colorMode === 'standing_deadwood' || display.colorMode === 'laying_deadwood') ? 'deadwood'
    : null;
  const undoKey = key('edit.undo');

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Select points in the view, then label them or delete them. Every change is an edit
        {undoKey ? <> that <Kbd>{undoKey}</Kbd> undoes</> : ' you can undo'}.
      </Lead>

      {/* 1 · Mode — camera vs edit. Its key toggles globally; the control
          here mirrors the active mode so the user can see at a glance which
          one a left-drag will execute. Measuring is a mode of its own. */}
      <Section title="1 · Mode">
        <IconSegmented
          label="Mode"
          value={editMode ? 'edit' : 'camera'}
          onChange={(v) => setEditMode(v === 'edit')}
          options={[
            { value: 'camera', label: 'Camera', icon: <CameraIcon />, title: `A drag turns the view${keySuffix(keys['mode.toggle'])}` },
            { value: 'edit', label: 'Edit', icon: <EditIcon />, title: `A drag selects points${keySuffix(keys['mode.toggle'])}` },
          ]}
        />
        <Note>
          {editMode
            ? <>A drag selects points. <b>Shift</b>+drag turns the view; <b>Shift</b>+click a tree to make its id the active one.</>
            : <>A drag turns the view. Choose <b>Edit</b> to select points.</>}
          {key('mode.toggle') && <> <Kbd>{key('mode.toggle')}</Kbd> switches between the two.</>}
        </Note>
        <button
          onClick={() => setMeasuring(!measuring)}
          className="btn !h-8 w-full justify-center gap-1.5 text-[12px]"
          style={{
            border: `1px solid ${measuring ? 'color-mix(in oklch, #ffd24a 60%, transparent)' : 'var(--line)'}`,
            background: measuring ? 'rgba(255,210,74,0.12)' : 'transparent',
            color: measuring ? '#ffd24a' : 'var(--text-dim)',
          }}
          title={`Measure the distance between two points${keySuffix(keys['mode.measure'])}`}
        >
          <RulerIcon /> {measuring ? 'Measuring — click two points' : 'Measure a distance'}
          {!measuring && key('mode.measure') && <Kbd>{key('mode.measure')}</Kbd>}
        </button>
        {measuring && (
          <Note>
            Click two points for the 3D distance between them. A drag still turns the view; <b>Esc</b> clears the
            measurement{key('mode.measure') && <>, <Kbd>{key('mode.measure')}</Kbd> ends measuring</>}.
          </Note>
        )}
      </Section>

      {/* 2 · Select — the shape a drag draws, and how deep it reaches. */}
      <Section title="2 · Select">
        <IconSegmented
          label="Selection shape"
          value={tools.selectTool}
          onChange={(v) => setTools({ selectTool: v as typeof tools.selectTool })}
          options={[
            { value: 'lasso', label: 'Lasso', icon: <LassoIcon />, title: 'Draw freely round the points' },
            { value: 'rect', label: 'Rect', icon: <RectIcon />, title: 'Drag a rectangle' },
            { value: 'poly', label: 'Poly', icon: <PolyIcon />, title: 'Click the corners of a polygon; double-click to close' },
          ]}
        />
        <Segmented
          label="Selection depth"
          value={tools.selectDepth}
          onChange={(v) => setTools({ selectDepth: v as typeof tools.selectDepth })}
          options={[
            { v: 'visible', label: 'Visible', title: 'Select only the front surface you see' },
            { v: 'through', label: 'Through', title: 'Select every point under the shape through the whole depth, points not loaded yet too' },
          ]}
        />
        <Note>
          {TOOL_HINT[tools.selectTool]}{' '}
          {tools.selectDepth === 'through'
            ? 'Every point under the shape is taken, through the whole depth.'
            : 'Only the surface you see is taken.'}
          {' '}Each shape adds to the selection; hold <b>Alt</b> while drawing to take points away.
        </Note>
        {!canSelect && (
          <Warn>
            {measuring
              ? <>Selection is off while measuring.{key('mode.measure') && <> Press <Kbd>{key('mode.measure')}</Kbd> to stop.</>}</>
              : <>Selection is off in Camera mode — {key('mode.toggle') && <>press <Kbd>{key('mode.toggle')}</Kbd> or </>}choose <b>Edit</b> above.</>}
          </Warn>
        )}
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12px]" style={{ color: hasSel ? 'var(--text)' : 'var(--text-mute)' }}>
            {hasSel
              ? <><span className="mono">{selectedCount.toLocaleString()}</span> point{selectedCount === 1 ? '' : 's'} selected</>
              : 'Nothing selected'}
          </span>
          {hasSel && (
            <LinkBtn onClick={() => api?.clearSelection()} title={`Clear the selection; no label changes${keySuffix(keys['edit.clearSelection'])}`}>Deselect</LinkBtn>
          )}
        </div>
      </Section>

      {/* 3 · Label — tree_id, semantic and deadwood are separate
          workflows. Picking one switches the viewport colouring to match,
          so what you edit is always what you see: Tree id paints instance
          ids (with the active-tree highlight); Semantic paints stem /
          branch / leaf (no highlight, no active tree needed); Deadwood
          paints one of the two deadwood id channels. Other colour modes
          (height / intensity / class) are display-only. */}
      <Section title="3 · Label">
        <IconSegmented
          label="What to label"
          value={editTarget ?? ''}
          onChange={(v) => {
            if (v === 'deadwood') {
              // Drop into whichever deadwood channel is currently active so
              // the highlight + tools target it; the channel toggle below
              // flips both the channel and the colour mode together.
              setDisplay({ colorMode: tools.deadwoodChannel === 'standing' ? 'standing_deadwood' : 'laying_deadwood' });
            } else {
              setDisplay({ colorMode: v as 'tree_id' | 'semantic' });
            }
          }}
          options={[
            { value: 'tree_id', label: 'Tree id', icon: <TreeIcon />, title: 'Give the selection a tree id; the points are coloured by tree' },
            { value: 'semantic', label: 'Semantic', icon: <LeafIcon />, title: 'Label the selection stem, branch or leaf; the points are coloured by that label' },
            ...(hasDeadwood ? [{ value: 'deadwood', label: 'Deadwood', icon: <DeadwoodIcon />, title: 'Give the selection a standing or lying deadwood id' }] : []),
          ]}
        />
        {editTarget === null && (
          <Note>
            The points are coloured by <b>{display.colorMode}</b>, which is not a label. Choose <b>Tree id</b>,{' '}
            <b>Semantic</b>{hasDeadwood ? <> or <b>Deadwood</b></> : null} above: the colours switch to show what you label.
          </Note>
        )}
        {editTarget === 'tree_id' && <TreeIdEditor ready={ready} hasSel={hasSel} />}
        {editTarget === 'semantic' && <SemanticEditor ready={ready} hasSel={hasSel} />}
        {editTarget === 'deadwood' && <DeadwoodEditor ready={ready} hasSel={hasSel} />}
      </Section>

      {/* Delete marks the selection as removed — the points vanish from
          the view AND are dropped from any export / terrain / analysis
          (the same per-point flag the exporter skips). Restore brings a
          previously-deleted selection back. Both are undoable edits and
          never touch the source file. */}
      <Section title="Delete points">
        <div className="grid grid-cols-2 gap-1.5">
          <button className="btn !h-8 !px-2 text-[12px] justify-center gap-1.5" disabled={!ready || !hasSel} onClick={() => api?.apply({ deleted: 1 })}
            title={`Delete the selection: it leaves the view and every export${keySuffix(keys['edit.delete'])}`}>
            Delete{key('edit.delete') && <Kbd>{key('edit.delete')}</Kbd>}
          </button>
          <button className="btn !h-8 !px-2 text-[12px] justify-center gap-1.5" disabled={!ready || !hasSel} onClick={() => api?.apply({ deleted: 2 })}
            title={`Bring back the deleted points inside the selection${keySuffix(keys['edit.restore'])}`}>
            Restore{key('edit.restore') && <Kbd>{key('edit.restore')}</Kbd>}
          </button>
        </div>
        <Note>Deleted points leave the view and every export, terrain model and analysis. Your original file is never changed.</Note>
      </Section>
    </div>
  );
}

// ---------------- tree id ----------------

function TreeIdEditor({ ready, hasSel }: { ready: boolean; hasSel: boolean }) {
  const { tools, setTools, api } = useOctreeShell();
  const keys = useKeybindings();
  const assignKey = keys['edit.assign'] ? formatChord(keys['edit.assign']) : '';
  const resetKey = keys['edit.reset'] ? formatChord(keys['edit.reset']) : '';
  const [more, setMore] = useState(false);
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="text-[12px]" style={{ color: 'var(--text-dim)' }} title="The active tree id: the one Assign gives">Tree</span>
        <Stepper label="Active tree id" value={tools.activeTreeId} onChange={(n) => setTools({ activeTreeId: Math.max(0, n) })} />
        <button
          className="btn !h-8 !px-2.5 text-[12px] ml-auto"
          disabled={!ready}
          onClick={() => api?.newTree()}
          title={`Make the next unused tree id the active one${keySuffix(keys['edit.newTree'])}`}
        >+ New</button>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          className="btn btn-primary !h-8 !px-2 text-[12px] justify-center gap-1.5"
          disabled={!ready || !hasSel}
          onClick={() => api?.apply({ treeId: Math.max(0, Math.floor(tools.activeTreeId)) })}
          title={`Give the selection the active tree id${assignKey ? ` (${assignKey})` : ''}`}
        >Assign{assignKey && <Kbd>{assignKey}</Kbd>}</button>
        <button
          className="btn !h-8 !px-2 text-[12px] justify-center gap-1.5"
          disabled={!ready || !hasSel}
          onClick={() => api?.apply({ treeId: 0 })}
          title={`Set the selection's tree id back to 0, no tree${resetKey ? ` (${resetKey})` : ''}`}
        >Reset{resetKey && <Kbd>{resetKey}</Kbd>}</button>
      </div>
      <Note><b>Assign</b> gives the selection the active id; <b>Reset</b> sets it back to 0, no tree. <b>Shift</b>+click a tree in the view to make its id active.</Note>
      <AttachToNearest ready={ready} hasSel={hasSel} />
      <Disclosure title="More options" open={more} setOpen={setMore} summary="highlight colour · reset the whole cloud">
        <HighlightColour title="The colour the active tree is drawn in" />
        <ResetColumnButton
          ready={ready}
          label="Reset every tree_id…"
          confirmMsg="Reset EVERY point's tree_id back to 0? This clears all instance segmentation across the whole cloud (undoable edits are discarded). The change is saved immediately."
          onReset={() => api?.resetAttribute('tree_id')}
        />
      </Disclosure>
    </>
  );
}

/** An optional step, closed until opened, that does nothing until its
 *  button is pressed: each selected unlabelled point to the tree nearest
 *  it within the reach — the tree the Display panel's tint leans it
 *  towards (the reach is the tint's), so the colours preview it. */
function AttachToNearest({ ready, hasSel }: { ready: boolean; hasSel: boolean }) {
  const { api, display, setDisplay, selectedCount, datasetBusy } = useOctreeShell();
  const keys = useKeybindings();
  const undoKey = keys['edit.undo'] ? formatChord(keys['edit.undo']) : '';
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const reach = display.unlabeledTintReach;
  const metres = `${reach.toFixed(2).replace(/0$/, '')} m`;
  const run = async () => {
    if (!api) return;
    setBusy(true);
    setSaid(null);
    try {
      const r = await api.attachToNearest(reach);
      const left = r.left > 0 ? ` ${r.left.toLocaleString()} left: ground, or farther than ${metres} from every tree.` : '';
      setSaid(r.points > 0
        ? { ok: true, text: `Attached ${r.points.toLocaleString()} points to ${r.trees.toLocaleString()} ${r.trees === 1 ? 'tree' : 'trees'}.${left}${undoKey ? ` ${undoKey} undoes it.` : ''}` }
        : { ok: false, text: r.left > 0 ? `None attached.${left}` : 'None of the selected points is unlabelled.' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Disclosure title="Attach to the nearest tree" open={open} setOpen={setOpen} summary="unlabelled points near a tree">
      <div className="flex flex-col gap-2">
        <Note>
          Gives each selected <b>unlabelled</b> point the tree nearest it, if one is within the reach: the tree the
          tint (Display → Tint by the nearest tree) leans it towards. Points that have a tree, ground points and
          points farther out are left as they are. One edit, undone at once.
        </Note>
        <label className="flex flex-col gap-1">
          <span className="flex items-center justify-between text-[12px]" style={{ color: 'var(--text)' }}>
            Reach <span className="mono text-[11px]" style={{ color: 'var(--text-dim)' }}>{metres}</span>
          </span>
          <input type="range" min={TINT_REACH_MIN} max={TINT_REACH_MAX} step={0.25} value={reach}
            onChange={(e) => setDisplay({ unlabeledTintReach: parseFloat(e.target.value) })} className="w-full"
            title="How far from a tree a point can be and still be attached to it; the tint's reach too" />
        </label>
        <button
          className="btn !h-8 !px-2 text-[12px] justify-center"
          disabled={!ready || !hasSel || busy || datasetBusy}
          onClick={() => void run()}
          title="Give each selected unlabelled point the id of the tree nearest it within the reach"
        >{busy ? 'Attaching…' : hasSel ? `Attach ${selectedCount.toLocaleString()} selected → nearest trees` : 'Select points to attach'}</button>
        {said && (said.ok ? <Ok>{said.text}</Ok> : <Note>{said.text}</Note>)}
      </div>
    </Disclosure>
  );
}

// ---------------- semantic ----------------

/** Stem / branch / leaf labels: no active tree and no highlight; you
 *  select points and paint the label straight onto them. */
function SemanticEditor({ ready, hasSel }: { ready: boolean; hasSel: boolean }) {
  const { api } = useOctreeShell();
  const keys = useKeybindings();
  const [more, setMore] = useState(false);
  const k = (id: KeyActionId) => (keys[id] ? formatChord(keys[id]) : '');
  return (
    <>
      <div className="grid grid-cols-2 gap-1.5">
        <SemBtn color="#af6e3c" label="Stem" keyLabel={k('edit.semStem')} disabled={!ready || !hasSel} onClick={() => api?.apply({ semantic: 1 })} />
        <SemBtn color="#e1a55f" label="Branch" keyLabel={k('edit.semBranch')} disabled={!ready || !hasSel} onClick={() => api?.apply({ semantic: 2 })} />
        <SemBtn color="#46b45a" label="Leaf" keyLabel={k('edit.semLeaf')} disabled={!ready || !hasSel} onClick={() => api?.apply({ semantic: 4 })} />
        <SemBtn color="#888" label="Unlabel" keyLabel={k('edit.semUnlabel')} disabled={!ready || !hasSel} onClick={() => api?.apply({ semantic: 3 })} />
      </div>
      <Note>Press a label to give it to the selection; <b>Unlabel</b> takes it off. No active tree is needed: it works on any tree you can see.</Note>
      <Disclosure title="More options" open={more} setOpen={setMore} summary="clear the whole cloud">
        <ResetColumnButton
          ready={ready}
          label="Clear every semantic label…"
          confirmMsg="Clear EVERY point's semantic label (stem / branch / leaf) across the whole cloud? Undoable edits are discarded and the change is saved immediately."
          onReset={() => api?.resetAttribute('semantic')}
        />
      </Disclosure>
    </>
  );
}

// ---------------- deadwood ----------------

/** Manual labelling of standing + lying deadwood. Mirrors the tree_id
 *  workflow (active id stepper + New + Assign / Clear) but with a channel
 *  toggle, and writes into the dataset's two reserved deadwood id columns
 *  via the patch overlay (so it's undoable + non-destructive until saved). */
function DeadwoodEditor({ ready, hasSel }: { ready: boolean; hasSel: boolean }) {
  const { tools, setTools, api, display, setDisplay } = useOctreeShell();
  const keys = useKeybindings();
  const [more, setMore] = useState(false);
  const assignKey = keys['edit.assign'] ? formatChord(keys['edit.assign']) : '';
  const resetKey = keys['edit.reset'] ? formatChord(keys['edit.reset']) : '';
  // Channel is derived from the active colour mode (the source of truth for
  // what's drawn + highlighted), so picking a deadwood mode from the
  // Display panel and from this toggle can never disagree. This editor
  // only renders while colourMode is one of the two deadwood channels.
  const channel: 'standing' | 'laying' = display.colorMode === 'standing_deadwood' ? 'standing' : 'laying';
  const activeId = channel === 'standing' ? tools.activeStandingId : tools.activeLayingId;
  const setActiveId = (n: number) => setTools(
    channel === 'standing' ? { activeStandingId: deadwoodAssignId(n) } : { activeLayingId: deadwoodAssignId(n) },
  );
  const assign = (id: number) => api?.apply(
    channel === 'standing' ? { standingDeadwood: id } : { layingDeadwood: id },
  );
  // Switching channel also switches the viewport colouring so the active
  // instance highlight + Shift+click eyedropper target the chosen channel.
  const setChannel = (v: 'standing' | 'laying') => {
    setTools({ deadwoodChannel: v });
    setDisplay({ colorMode: v === 'standing' ? 'standing_deadwood' : 'laying_deadwood' });
  };
  const accent = channel === 'standing' ? '#e0763c' : '#3a9cd6';
  const what = channel === 'standing' ? 'standing' : 'lying';

  return (
    <>
      {/* Channel — standing dead trees vs fallen / lying logs. */}
      <IconSegmented
        label="Deadwood channel"
        value={channel}
        onChange={(v) => setChannel(v as 'standing' | 'laying')}
        options={[
          { value: 'standing', label: 'Standing', icon: <StandingDeadIcon />, title: 'Dead trees still standing' },
          { value: 'laying', label: 'Lying', icon: <LayingDeadIcon />, title: 'Fallen logs lying on the ground' },
        ]}
      />
      <div className="flex items-center gap-2">
        <span className="text-[12px]" style={{ color: 'var(--text-dim)' }} title="The active deadwood id: the one Assign gives">Id</span>
        <Stepper label={`Active ${what} deadwood id`} value={activeId} min={1} onChange={setActiveId} />
        <button
          className="btn !h-8 !px-2.5 text-[12px] ml-auto"
          disabled={!ready}
          onClick={() => setActiveId((api?.maxDeadwoodId(channel) ?? 0) + 1)}
          title={`Make the next unused ${what} deadwood id the active one`}
        >+ New</button>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          className="btn !h-8 !px-2 text-[12px] justify-center gap-1.5"
          style={{ border: `1px solid color-mix(in oklch, ${accent} 60%, transparent)`, background: `color-mix(in oklch, ${accent} 16%, transparent)`, color: accent }}
          disabled={!ready || !hasSel}
          onClick={() => assign(deadwoodAssignId(activeId))}
          title={`Label the selection ${what} deadwood id ${activeId}${assignKey ? ` (${assignKey})` : ''}`}
        >Assign{assignKey && <Kbd>{assignKey}</Kbd>}</button>
        <button
          className="btn !h-8 !px-2 text-[12px] justify-center gap-1.5"
          disabled={!ready || !hasSel}
          onClick={() => assign(0)}
          title={`Take the ${what} deadwood label off the selection${resetKey ? ` (${resetKey})` : ''}`}
        >Clear{resetKey && <Kbd>{resetKey}</Kbd>}</button>
      </div>
      <Note>
        Select a {channel === 'standing' ? 'dead standing trunk' : 'fallen log'} and press <b>Assign</b>; <b>+ New</b> starts
        the next one. <b>Shift</b>+click an existing one to make it active and edit it again. It exports as the{' '}
        <span className="mono">{channel === 'standing' ? 'standing_deadwood' : 'laying_deadwood'}</span> column.
      </Note>
      <Disclosure title="More options" open={more} setOpen={setMore} summary="highlight colour · reset the whole cloud">
        {/* Active-instance highlight colour — the log the tools act on, shown
            when you Shift+click an existing one. Shares the tree-id highlight
            colour so the "active" convention reads the same everywhere. */}
        <HighlightColour title="The colour the active deadwood piece is drawn in" />
        <ResetColumnButton
          ready={ready}
          label={`Reset every ${what} deadwood id…`}
          confirmMsg={`Reset EVERY point's ${what}-deadwood id back to 0 across the whole cloud? This clears all ${what}-deadwood labelling (undoable edits are discarded). The change is saved immediately.`}
          onReset={() => api?.resetAttribute(channel === 'standing' ? 'standing_deadwood' : 'laying_deadwood')}
        />
      </Disclosure>
    </>
  );
}

// ---------------- building blocks ----------------

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd" style={{ fontSize: 10.5 }}>{children}</kbd>;
}

/** Mutually exclusive buttons with an icon each — the look of the
 *  dialogs' Segmented, which takes no icons. */
function IconSegmented<T extends string>({ value, onChange, options, label }: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: ReactNode; title?: string }[];
  label: string;
}) {
  return (
    <div className="flex rounded-md overflow-hidden" style={{ border: '1px solid var(--line)' }} role="radiogroup" aria-label={label}>
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className="flex-1 min-w-0 flex items-center justify-center gap-1.5 py-1.5 text-[12px] whitespace-nowrap"
            style={{
              borderLeft: i > 0 ? '1px solid var(--line)' : undefined,
              background: active ? 'color-mix(in oklch, var(--accent) 20%, transparent)' : 'transparent',
              color: active ? 'var(--text)' : 'var(--text-dim)',
              fontWeight: active ? 600 : 400,
            }}
          >
            {o.icon}{o.label}
          </button>
        );
      })}
    </div>
  );
}

function Stepper({ value, onChange, label, min = 0 }: { value: number; onChange: (n: number) => void; label: string; min?: number }) {
  return (
    <div className="flex items-center rounded-md overflow-hidden" style={{ border: '1px solid var(--line-strong)' }}>
      <button className="px-2 h-8 hover:bg-white/5 text-[13px]" style={{ color: 'var(--text-dim)' }} onClick={() => onChange(value - 1)} disabled={value <= min} title="Previous id">−</button>
      <input
        type="number" min={min} value={value}
        onChange={(e) => onChange(parseInt(e.target.value || '0', 10))}
        aria-label={label}
        className="bg-transparent w-12 text-center mono text-[12.5px] py-1"
        style={{ color: 'var(--text)', border: 'none', outline: 'none' }}
      />
      <button className="px-2 h-8 hover:bg-white/5 text-[13px]" style={{ color: 'var(--text-dim)' }} onClick={() => onChange(value + 1)} title="Next id">+</button>
    </div>
  );
}

/** The colour the active tree (or deadwood piece) is drawn in. */
function HighlightColour({ title }: { title: string }) {
  const { display, setDisplay } = useOctreeShell();
  return (
    <label className="flex items-center gap-2 cursor-pointer" title={title}>
      <span className="text-[12px]" style={{ color: 'var(--text)' }}>Highlight colour</span>
      <span
        className="rounded-sm relative overflow-hidden"
        style={{ width: 26, height: 16, background: display.activeTreeColor, boxShadow: '0 0 0 1px rgba(255,255,255,0.2)' }}
      >
        <input
          type="color"
          value={display.activeTreeColor}
          onChange={(e) => setDisplay({ activeTreeColor: e.target.value })}
          className="absolute inset-0 opacity-0 cursor-pointer"
          style={{ width: '100%', height: '100%' }}
          title={title}
        />
      </span>
      <span className="mono text-[11px]" style={{ color: 'var(--text-dim)' }}>{display.activeTreeColor}</span>
    </label>
  );
}

/** Reset an entire column (tree_id / semantic / a deadwood channel) to 0
 *  across the whole cloud. Destructive + immediate (it writes to disk),
 *  so it confirms first and shows a brief running state. Distinct from
 *  the per-selection Reset / Clear, which only touch the current pick. */
function ResetColumnButton({ ready, label, confirmMsg, onReset }: {
  ready: boolean; label: string; confirmMsg: string; onReset?: () => Promise<number> | undefined;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <button
        className="btn !h-8 w-full justify-center text-[12px]"
        disabled={!ready || busy}
        title={`${label.replace(/…$/, '')} — saved at once, and cannot be undone`}
        onClick={async () => {
          if (busy || !onReset) return;
          if (!await confirmDialog(confirmMsg)) return;
          setBusy(true);
          try { await onReset(); } finally { setBusy(false); }
        }}
      >
        {busy ? 'Resetting…' : label}
      </button>
      <Note>For the whole cloud, not the selection. Saved at once; it cannot be undone.</Note>
    </div>
  );
}

function SemBtn({ color, label, keyLabel, onClick, disabled }: { color: string; label: string; keyLabel: string; onClick: () => void; disabled: boolean }) {
  return (
    <button
      className="btn !h-8 !px-2 text-[12px] justify-center gap-1.5"
      disabled={disabled}
      onClick={onClick}
      title={`${label === 'Unlabel' ? 'Take the stem / branch / leaf label off the selection' : `Label the selection ${label.toLowerCase()}`}${keyLabel ? ` (${keyLabel})` : ''}`}
    >
      <span style={{ width: 9, height: 9, borderRadius: 2, background: color, display: 'inline-block' }} />
      {label}
      {keyLabel && <Kbd>{keyLabel}</Kbd>}
    </button>
  );
}

function CameraIcon() {
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="9" r="2.5"/><path d="M3 5h2l1-1.5h4L11 5h2v7H3z"/></svg>;
}
function EditIcon() {
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l7-7 2 2-7 7H3z"/><path d="M9 5l2 2"/></svg>;
}
function RulerIcon() {
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="12" height="6" rx="1" transform="rotate(-45 8 8)"/><path d="M6 6l1 1M8 4l1 1M10 6l1 1"/></svg>;
}
function TreeIcon() {
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2 L11 7 H5 Z"/><path d="M6.5 7 L10 11 H6 Z"/><path d="M8 11 v3"/></svg>;
}
function LeafIcon() {
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M13 3c-5 0-9 2-9 7 0 1 0 2 1 3 4-1 8-5 8-10Z"/><path d="M4 13 C6 10 9 7 12 5"/></svg>;
}
function DeadwoodIcon() {
  // A bare snag — upright leafless stem with stubbed branches.
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M8 14V3"/><path d="M8 6l3-2.5"/><path d="M8 9L5 6.5"/><path d="M8 5L6 4"/></svg>;
}
function StandingDeadIcon() {
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M8 14V2"/><path d="M8 6l3-2"/><path d="M8 9L5 7"/></svg>;
}
function LayingDeadIcon() {
  // A felled log lying on the ground.
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M2 10h12"/><path d="M5 10l-2-3"/><path d="M9 10l2.5-2.5"/></svg>;
}
function LassoIcon() {
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M3 6c0-2 2-3 5-3s5 1 5 3-2 3-5 3c-1 0-2 0-2 1s1 2 1 2" strokeLinecap="round"/></svg>;
}
function RectIcon() {
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="3" y="4" width="10" height="8" rx="1" strokeDasharray="2 1.5"/></svg>;
}
function PolyIcon() {
  return <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M3 6l4-3 6 2-1 6-7 1z" strokeLinejoin="round"/></svg>;
}
