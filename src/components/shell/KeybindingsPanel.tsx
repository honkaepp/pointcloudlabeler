// Keybindings panel — view + customize every editor shortcut. Click a
// chord to record a new one; ✕ clears it, ↺ restores the default. Changes
// persist immediately (settings.json via the localStorage mirror) and the
// global dispatcher in EditorShell picks them up live.
//
// The panels' own keys (Tree review, the stem and branch reviews, the
// slab) are listed after the editor's. One of them may share a key with an
// editor action — R is ✓ Reviewed in Tree review and Reset selection to 0
// elsewhere — on purpose: the panel's runs while it handles keys, and the
// editor's does not (state/keyLayers.ts). Those are shown as shared, not
// as conflicts; a red outline is kept for two keys live at the same time.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  KEY_ACTIONS, KEY_CONTEXTS, useKeybindings, setBinding, resetBinding, resetAllBindings,
  eventToChord, formatChord, isModifierOnly, setRecording, bindingConflicts, bindingOverlaps, keyAction,
  type KeyAction, type KeyActionId,
} from '../../state/keybindings';

/** Where a key is live, for the panel: "Tree review", or "elsewhere" for
 *  the editor's keys. */
function placeLabel(a: KeyAction): string {
  return a.context ? a.context.map((c) => KEY_CONTEXTS[c].label).join(' / ') : 'elsewhere';
}

/** What else the key does, and where: "elsewhere: Reset selection to 0". */
function sharedNote(ids: KeyActionId[]): string {
  return ids.map((id) => { const o = keyAction(id); return `${o.context ? 'in ' : ''}${placeLabel(o)}: ${o.label}`; }).join(' · ');
}
import { confirmDialog } from '../../ui/dialogs';

export default function KeybindingsPanel() {
  const bindings = useKeybindings();
  const [recordingId, setRecordingId] = useState<KeyActionId | null>(null);

  // Group actions for display, preserving KEY_ACTIONS order within a group.
  const groups = useMemo(() => {
    const out: { name: string; items: KeyAction[] }[] = [];
    for (const a of KEY_ACTIONS) {
      let g = out.find(x => x.name === a.group);
      if (!g) { g = { name: a.group, items: [] }; out.push(g); }
      g.items.push(a);
    }
    return out;
  }, []);


  // While recording, capture the next non-modifier keydown as the chord.
  // setRecording() tells the global dispatcher to stand down meanwhile.
  useEffect(() => {
    if (!recordingId) { setRecording(false); return; }
    setRecording(true);
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') { setRecordingId(null); return; } // cancel
      if (isModifierOnly(e)) return;                            // wait for the key
      setBinding(recordingId, eventToChord(e));
      setRecordingId(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      setRecording(false);
    };
  }, [recordingId]);

  return (
    <div className="flex flex-col gap-2.5" style={{ width: 290 }}>
      <div className="mono text-[10px]" style={{ color: 'var(--text-mute)', lineHeight: 1.5 }}>
        Click a shortcut to rebind it, then press the keys. <span style={{ color: 'var(--text-dim)' }}>Esc</span> cancels recording. Shortcuts are ignored while typing in a field. A panel&rsquo;s keys work while it is open, and there instead of the editor&rsquo;s.
      </div>

      <div className="flex flex-col gap-2.5 max-h-[460px] overflow-y-auto scroll-thin pr-0.5">
        {groups.map(g => (
          <div key={g.name}>
            <div className="chip mb-1">{g.name}</div>
            {g.items[0]?.context && (
              <div className="mono text-[8.5px] mb-1 px-0.5" style={{ color: 'var(--text-mute)', lineHeight: 1.4 }}>
                {g.items[0].context.map((c) => KEY_CONTEXTS[c].when).join(' or ')}, before the editor&rsquo;s keys
              </div>
            )}
            <div className="flex flex-col gap-0.5">
              {g.items.map(a => {
                const chord = bindings[a.id];
                // Live at the same moment on one key: an error (only an
                // old or hand-edited settings file can make one).
                const conflicts = bindingConflicts(a.id, bindings);
                const conflict = conflicts.length > 0;
                // A panel key and an editor key on one key: on purpose.
                const shared = bindingOverlaps(a.id, bindings);
                const isRec = recordingId === a.id;
                return (
                  <div key={a.id} className="flex items-center gap-2 px-1.5 py-1 rounded-md" style={{ background: 'rgba(0,0,0,0.16)' }}>
                    <div className="min-w-0 flex-1">
                      <div className="mono text-[11px] truncate" style={{ color: 'var(--text)' }}>{a.label}</div>
                      {a.hint && <div className="mono text-[8.5px] truncate" style={{ color: 'var(--text-mute)' }}>{a.hint}</div>}
                      {shared.length > 0 && (
                        <div className="mono text-[8.5px] truncate" style={{ color: 'var(--text-dim)' }} title={`${formatChord(chord)} also: ${sharedNote(shared)}`}>
                          also {sharedNote(shared)}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => setRecordingId(isRec ? null : a.id)}
                      className="mono text-[10.5px] px-2 py-1 rounded-md shrink-0 transition-all"
                      style={{
                        minWidth: 56, textAlign: 'center',
                        background: isRec ? 'color-mix(in oklch, var(--accent) 20%, transparent)' : 'var(--wash-2)',
                        border: `1px solid ${isRec ? 'var(--accent)' : conflict ? 'var(--danger, #e0506b)' : 'var(--line)'}`,
                        color: isRec ? 'var(--accent)' : chord ? 'var(--text)' : 'var(--text-mute)',
                      }}
                      title={isRec ? 'Press the new shortcut (Esc to cancel)'
                        : conflict ? `Conflicts with ${conflicts.map((id) => keyAction(id).label).join(', ')}: give one of them another key`
                        : 'Click to rebind'}
                    >
                      {isRec ? 'press…' : formatChord(chord)}
                    </button>
                    <button
                      onClick={() => setBinding(a.id, '')}
                      disabled={!chord}
                      className="mono text-[11px] shrink-0"
                      style={{ width: 16, color: chord ? 'var(--text-mute)' : 'transparent' }}
                      title="Clear (unbind)"
                    >✕</button>
                    <button
                      onClick={() => resetBinding(a.id)}
                      className="mono text-[12px] shrink-0"
                      style={{ width: 16, color: chord === a.defaultChord ? 'var(--text-mute)' : 'var(--accent)' }}
                      title={`Restore default (${formatChord(a.defaultChord)})`}
                    >↺</button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <button
        className="btn !h-7 w-full justify-center mono text-[11px]"
        onClick={async () => { if (await confirmDialog('Restore every shortcut to its default?')) resetAllBindings(); }}
      >
        Reset all to defaults
      </button>
    </div>
  );
}
