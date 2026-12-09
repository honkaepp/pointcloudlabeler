// The export dialog's "Source tiles" section: a dataset imported
// from tiles written back out as those files, all of them or the ones
// ticked, each under its own name, point for point in its own order, with
// tree_id and semantic_class (commands/octree/tiles.rs). Shown only for a
// dataset that has source_tiles.json.

import { useEffect, useState } from 'react';
import {
  describeTileExport, exportTiles, pickTileFolder, sourceTilesOf, type SourceTiles,
} from '../io/sourceTiles';
import { onOctreeProgress } from '../persistence/octreeStore';
import { pushNotice } from '../state/notices';

interface Props {
  octreeDir: string;
  /** Edits not saved yet are not in the files: say so. */
  unsavedEdits?: boolean;
}

export default function SourceTilesExport({ octreeDir, unsavedEdits }: Props) {
  const [tiles, setTiles] = useState<SourceTiles | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [format, setFormat] = useState<'same' | 'las' | 'laz'>('same');
  const [classification, setClassification] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    void sourceTilesOf(octreeDir).then(t => {
      if (!alive) return;
      setTiles(t);
      setPicked(new Set(t?.tiles.map(x => x.tile) ?? []));
    });
    return () => { alive = false; };
  }, [octreeDir]);

  if (!tiles || tiles.tiles.length === 0) return null;
  const all = tiles.tiles.length;
  const toggle = (n: number) => setPicked(s => { const c = new Set(s); if (c.has(n)) c.delete(n); else c.add(n); return c; });

  const run = async () => {
    const out = await pickTileFolder('Folder for the exported tiles');
    if (!out) return;
    setBusy(0);
    setMsg(null);
    let unlisten: (() => void) | null = null;
    try {
      unlisten = await onOctreeProgress((_stage, pct) => setBusy(pct));
      const chosen = picked.size === all ? [] : [...picked].map(String);
      const rep = await exportTiles(octreeDir, { outDir: out, tiles: chosen, format, classification });
      const text = describeTileExport(rep);
      setMsg({ ok: true, text });
      pushNotice({ kind: 'ok', title: 'Tiles exported', text });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      unlisten?.();
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="chip mb-1.5" style={{ width: 'fit-content' }}>Source tiles</div>
      <div className="mono text-[10.5px]" style={{ color: 'var(--text-mute)', lineHeight: 1.5 }}>
        Imported from {all} tile{all === 1 ? '' : 's'}. Writes each ticked tile back under its own name into a folder you
        choose: the same points in the same order, every field as it was, with <b>tree_id</b> and <b>semantic_class</b>.
        Points deleted in the editor are left out. Copies in overlapping buffers get what their twin got.
      </div>
      {unsavedEdits && (
        <div className="mono text-[10px] mt-1" style={{ color: '#e6c068' }}>Unsaved edits are not in the files — save first.</div>
      )}
      <div className="flex flex-wrap gap-1 mt-2" style={{ maxHeight: 110, overflowY: 'auto' }}>
        {tiles.tiles.map(t => {
          const on = picked.has(t.tile);
          return (
            <button key={t.tile} className="btn !h-6 mono text-[10px]"
              style={{ opacity: on ? 1 : 0.45, borderColor: on ? 'var(--accent)' : undefined }}
              title={`${t.path}\n${t.points.toLocaleString()} points${t.duplicates ? `, ${t.duplicates.toLocaleString()} buffer copies` : ''}`}
              onClick={() => toggle(t.tile)}>{t.tile}. {t.name}</button>
          );
        })}
      </div>
      <div className="flex items-center gap-2 mt-2">
        <button className="btn btn-ghost !h-6 mono text-[10px]" onClick={() => setPicked(new Set(tiles.tiles.map(t => t.tile)))}>all</button>
        <button className="btn btn-ghost !h-6 mono text-[10px]" onClick={() => setPicked(new Set())}>none</button>
        <select value={format} onChange={e => setFormat(e.target.value as 'same' | 'las' | 'laz')}
          className="px-2 py-1 mono text-[10.5px] rounded-md outline-none"
          style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--line)', color: 'var(--text)' }}>
          <option value="same">as each source</option>
          <option value="las">LAS</option>
          <option value="laz">LAZ</option>
        </select>
        <label className="flex items-center gap-1 mono text-[10.5px] select-none cursor-pointer" style={{ color: 'var(--text-dim)' }}>
          <input type="checkbox" checked={classification} onChange={e => setClassification(e.target.checked)} />
          classification
        </label>
        <div className="flex-1" />
        <button className="btn mono text-[10.5px]" disabled={picked.size === 0 || busy !== null} onClick={() => void run()}>
          {busy !== null ? `Writing… ${Math.round(busy * 100)}%` : `Export ${picked.size === all ? 'all' : picked.size} tile${picked.size === 1 ? '' : 's'}…`}
        </button>
      </div>
      {msg && (
        <div className="mono text-[10px] mt-1.5" style={{ color: msg.ok ? 'var(--text-dim)' : '#e07a6a', lineHeight: 1.45, wordBreak: 'break-all' }}>{msg.text}</div>
      )}
    </div>
  );
}
