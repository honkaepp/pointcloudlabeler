// The export dialog's "Back to the source tiles": a dataset imported from
// tiles written back out as those files, all of them or the ones ticked,
// each under its own name, point for point in its own order, with
// tree_id and semantic_class (commands/octree/tiles.rs). The dialog
// offers it only for a dataset that has source_tiles.json, and shows it
// instead of the one-file settings.

import { useEffect, useState } from 'react';
import {
  describeTileExport, exportTiles, pickTileFolder, sourceTilesOf, type SourceTiles,
} from '../io/sourceTiles';
import { onOctreeProgress } from '../persistence/octreeStore';
import { pushNotice } from '../state/notices';
import { Checkbox, Hint, Link, Row, Segmented } from './dialogParts';

/** The dataset's source tiles, or null when it was not imported from tiles. */
export function useSourceTiles(octreeDir: string | undefined): SourceTiles | null {
  const [tiles, setTiles] = useState<SourceTiles | null>(null);
  useEffect(() => {
    if (!octreeDir) { setTiles(null); return; }
    let alive = true;
    void sourceTilesOf(octreeDir).then(t => { if (alive) setTiles(t && t.tiles.length > 0 ? t : null); });
    return () => { alive = false; };
  }, [octreeDir]);
  return tiles;
}

interface Props {
  octreeDir: string;
  tiles: SourceTiles;
  /** Edits not saved yet are not in the files: say so. */
  unsavedEdits?: boolean;
  onCancel: () => void;
}

/** The body and footer of the dialog in its source-tiles mode. */
export default function SourceTilesExport({ octreeDir, tiles, unsavedEdits, onCancel }: Props) {
  const [picked, setPicked] = useState<Set<number>>(() => new Set(tiles.tiles.map(x => x.tile)));
  const [format, setFormat] = useState<'same' | 'las' | 'laz'>('same');
  const [classification, setClassification] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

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

  return (<>
    <div className="px-5 pb-4 flex flex-col gap-4">
      <Row label="Tiles">
        <div className="flex items-baseline gap-2 pt-1">
          <span className="text-[12px]" style={{ color: 'var(--text)' }}>{picked.size === all ? `All ${all}` : `${picked.size} of ${all}`}</span>
          <Link onClick={() => setPicked(new Set(tiles.tiles.map(t => t.tile)))}>all</Link>
          <Link onClick={() => setPicked(new Set())}>none</Link>
        </div>
        <div className="flex flex-wrap gap-1 mt-2" style={{ maxHeight: 120, overflowY: 'auto' }}>
          {tiles.tiles.map(t => {
            const on = picked.has(t.tile);
            return (
              <button key={t.tile} type="button" className="btn !h-6 mono text-[10px]"
                style={{ opacity: on ? 1 : 0.45, borderColor: on ? 'var(--accent)' : undefined }}
                title={`${t.path}\n${t.points.toLocaleString()} points${t.duplicates ? `, ${t.duplicates.toLocaleString()} buffer copies` : ''}`}
                onClick={() => toggle(t.tile)}>{t.tile}. {t.name}</button>
            );
          })}
        </div>
        <Hint>Each tile under its own name, into a folder you choose: the same points in the same order, every field as it was, with tree_id and semantic_class. Points deleted in the editor are left out; a copy in an overlapping buffer gets what its twin got.</Hint>
      </Row>

      <Row label="Format">
        <Segmented<'same' | 'las' | 'laz'> label="Tile format" value={format} onChange={setFormat}
          options={[{ v: 'same', label: 'As each source' }, { v: 'las', label: 'LAS' }, { v: 'laz', label: 'LAZ' }]} />
      </Row>

      <Row label="Labels">
        <label className="flex items-center gap-2 cursor-pointer select-none pt-1">
          <Checkbox checked={classification} onChange={setClassification} />
          <span className="text-[12px]" style={{ color: 'var(--text)' }}>The dataset’s classification</span>
        </label>
        <Hint>{classification ? 'Each point’s class as the dataset has it, ground included.' : 'Each point keeps the class its file had.'}</Hint>
      </Row>

      {unsavedEdits && (
        <div className="text-[11px] px-2.5 py-1.5 rounded-md" style={{ color: '#e0b84a', background: 'rgba(224,184,74,0.08)' }}>
          The open cloud has unsaved edits, and the tiles are written from the saved dataset — save first.
        </div>
      )}
      {msg && (
        <div className="text-[11px]" style={{ color: msg.ok ? 'var(--text-dim)' : '#e07a6a', lineHeight: 1.45, wordBreak: 'break-all' }}>{msg.text}</div>
      )}
    </div>

    <div className="flex items-center gap-3 px-5 py-3 mt-auto" style={{ borderTop: '1px solid var(--line)', background: 'var(--wash-1)' }}>
      <div className="flex-1" />
      <button className="btn !px-3" onClick={onCancel}>{msg?.ok ? 'Close' : 'Cancel'}</button>
      <button className="btn btn-primary !px-3" disabled={picked.size === 0 || busy !== null} onClick={() => void run()}>
        {busy !== null ? `Writing… ${Math.round(busy * 100)}%` : `Export ${picked.size === all ? 'all' : picked.size} tile${picked.size === 1 ? '' : 's'}…`}
      </button>
    </div>
  </>);
}
