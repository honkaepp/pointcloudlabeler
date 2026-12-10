// The import dialog: what a cloud asks before it is converted.
//
// Two decisions are the dialog's whole job for most files — which
// scanner made the cloud, and whether to use the labels already in it —
// so those are what it shows. Everything else starts at a sensible
// choice and is one click away: the columns carried along (all of them),
// the deadwood columns (on), keeping a single file exportable as a tile
// (off). A text, PLY or E57 file adds the one thing it cannot do without:
// which columns are X, Y and Z.
//
// Every choice the older, longer dialog offered is still here; only the
// rare ones wait behind "Change…", "Choose…" and "More options".

import { Fragment, useEffect, useMemo, useState } from 'react';
import { SCANNER_TYPES, SCANNER_TYPE_LABELS, type ScannerType } from '../state/multiCloud';
import { isDeadwoodExtra } from '../persistence/octreeReader';
import { standardLasFields, unsupportedLasFields } from '../io/parseLasStream';
import {
  POINT_FILE_KIND_LABELS, POINT_FILE_ROLES, type PointFileKind, type PointFileMapping, type PointFileProbe,
} from '../io/pointFile';
import { formatChord } from '../state/keybindings'; // This platform's shortcut
import { tilesDatasetName, type TileOverlap } from '../io/sourceTiles';
import { Box, Checkbox, Hint, Link, Problem, Row, Summary, inputStyle } from './dialogParts';

/** What the dialog hands the import. */
export interface ImportChoices {
  scannerType: ScannerType;
  /** LAS/LAZ: the Extra Bytes columns read as tree_id, semantic and the
   *  two deadwood ids. Empty strings: import as unassigned. */
  preSegmented?: { treeIdExtra: string; semanticExtra: string; standingDeadwoodExtra: string; layingDeadwoodExtra: string };
  /** LAS/LAZ: the other columns carried into the dataset. */
  extraNames?: string[];
  /** Whether the two deadwood id columns are created (8 bytes a point). */
  includeDeadwood: boolean;
  /** Text, PLY, E57: which column fills which field, and the extras. */
  fileMapping?: PointFileMapping;
  /** Tiles of one cloud, or one file kept exportable as itself. */
  tileOpts?: { asTiles: boolean; overlap: TileOverlap; tileSize?: number; treeIdsPerTile?: boolean };
  /** The dataset's name, as the dialog shows it. */
  name?: string;
}

interface Props {
  /** The scanner, when the source says it: preselected. */
  initialScanner?: ScannerType;
  fileName: string;
  isLas: boolean;
  /** LAS: the Extra Bytes columns. */
  columns: string[];
  /** LAS point data record format, or null when unknown / not a LAS. */
  pointFormat?: number | null;
  /** "1.2", "1.4"… */
  lasVersion?: string;
  /** Points in the file (a text file's is an estimate). */
  pointCount?: number;
  sizeBytes?: number;
  /** LAS columns the dataset keeps as doubles. */
  wideColumns?: string[];
  onConfirm: (choices: ImportChoices) => void;
  onCancel: () => void;
  /** The LAS/LAZ files of this import (this one first). Several:
   *  they become one cloud. One: it may be kept exportable as itself. */
  tiles?: string[];
  /** 'scannerOnly': a LAS/LAZ, whose geometry the converter reads
   *  itself. 'pointFile': a text, PLY or E57 file, every field a pick. */
  mode?: 'scannerOnly' | 'pointFile';
  pointFile?: { kind: PointFileKind; probe: PointFileProbe };
}

/** Fields the octree stores natively: never offered as extra columns. */
const STANDARD_FIELDS = new Set(['x', 'y', 'z', 'tree_id', 'intensity', 'classification', 'return_number']);
const PSID_COLUMN = 'point_source_id';
/** Bytes a point the octree record takes before any column. */
const BASE_POINT_BYTES = 21;

/** The first of `names` the file has, by exact (case-blind) name — never a guess. */
function detectRole(columns: string[], names: string[]): string {
  const lc = columns.map(c => c.toLowerCase());
  for (const n of names) {
    const i = lc.indexOf(n);
    if (i >= 0) return columns[i];
  }
  return '';
}

const SHORT: Record<ScannerType, string> = { TLS: 'TLS', MLS: 'MLS', ULS: 'ULS', ALS: 'ALS', other: 'Other' };

export function formatBytes(b: number): string {
  if (b >= 1e9) return `${(b / 1e9).toFixed(b >= 1e10 ? 0 : 1)} GB`;
  if (b >= 1e6) return `${(b / 1e6).toFixed(b >= 1e7 ? 0 : 1)} MB`;
  return `${Math.max(1, Math.round(b / 1e3))} kB`;
}

export function formatPoints(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} billion points`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} M points`;
  return `${n.toLocaleString('en-US')} points`;
}

export default function ImportMappingDialog({
  initialScanner, fileName, isLas, columns, pointFormat = null, lasVersion, pointCount, sizeBytes, wideColumns,
  onConfirm, onCancel, mode = 'scannerOnly', pointFile, tiles,
}: Props) {
  const isPointFile = mode === 'pointFile' && !!pointFile;
  const scannerOnly = !isPointFile;
  const manyTiles = (tiles?.length ?? 0) > 1;
  // Standard LAS fields this file has that the octree cannot carry.
  const dropped = unsupportedLasFields(pointFormat);

  const [scannerType, setScannerType] = useState<ScannerType>(initialScanner ?? 'other');
  const [includeDeadwoodCols, setIncludeDeadwoodCols] = useState(true);
  const [keepAsTile, setKeepAsTile] = useState(false);
  const [overlap, setOverlap] = useState<TileOverlap>('dedupe');
  const [tileSize, setTileSize] = useState('');
  const [idsPerTile, setIdsPerTile] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [showColumns, setShowColumns] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // The dataset name: the folder of the tiles, or the file's name.
  const offeredName = useMemo(
    () => (manyTiles && tiles ? tilesDatasetName(tiles) : fileName.replace(/\.[^.]+$/, '')),
    [manyTiles, tiles, fileName],
  );
  const [name, setName] = useState(offeredName);

  // ---- LAS: labels already in the file -------------------------------
  const extraColumnOptions = useMemo(() => [...new Set(columns)], [columns]);
  const guessTree = scannerOnly ? detectRole(columns, ['tree_id', 'treeid', 'instance', 'instance_pred', 'instance_id']) : '';
  const guessSem = scannerOnly ? detectRole(columns, ['semantic', 'semantic_class', 'semantic_pred', 'class', 'classification', 'label']) : '';
  const guessStanding = scannerOnly ? detectRole(columns, ['standing_deadwood']) : '';
  const guessLaying = scannerOnly ? detectRole(columns, ['laying_deadwood']) : '';
  const anyGuess = !!(guessTree || guessSem || guessStanding || guessLaying);
  const [preSegmented, setPreSegmented] = useState(anyGuess);
  const [treeIdExtra, setTreeIdExtra] = useState(guessTree);
  const [semanticExtra, setSemanticExtra] = useState(guessSem);
  const [standingDeadwoodExtra, setStandingDeadwoodExtra] = useState(guessStanding);
  const [layingDeadwoodExtra, setLayingDeadwoodExtra] = useState(guessLaying);
  const [showLabelPicks, setShowLabelPicks] = useState(false);
  const labelRoles = [
    { key: 'tree', what: 'tree ids', hint: 'Instance id per point (0 = unassigned).', value: treeIdExtra, set: setTreeIdExtra },
    { key: 'sem', what: 'stem / branch / leaf', hint: 'Per-point label: 1 stem, 2 branch, 4 leaf.', value: semanticExtra, set: setSemanticExtra },
    { key: 'sd', what: 'standing deadwood', hint: 'Standing dead-tree id per point (0 = none).', value: standingDeadwoodExtra, set: setStandingDeadwoodExtra },
    { key: 'ld', what: 'lying deadwood', hint: 'Fallen dead-tree id per point (0 = none).', value: layingDeadwoodExtra, set: setLayingDeadwoodExtra },
  ];
  const pickedLabels = labelRoles.filter(r => r.value);
  const claimedAsRole = new Set(preSegmented ? pickedLabels.map(r => r.value) : []);

  // ---- LAS: the other columns ----------------------------------------
  const standardFields = useMemo(() => (isLas ? standardLasFields(pointFormat) : []), [isLas, pointFormat]);
  const standardNames = useMemo(() => new Set(standardFields.map(f => f.name)), [standardFields]);
  const extraCarryOptions = useMemo(() => {
    const dims = extraColumnOptions.filter(
      c => !STANDARD_FIELDS.has(c.toLowerCase()) && !isDeadwoodExtra(c) && c.toLowerCase() !== PSID_COLUMN && !standardNames.has(c.toLowerCase()),
    );
    return [...standardFields.map(f => f.name), ...dims];
  }, [extraColumnOptions, standardFields, standardNames]);
  const [includeExtras, setIncludeExtras] = useState<Record<string, boolean>>({});
  // Every Extra Bytes column and the standard fields that are data (time,
  // colour, the scan position) start ticked; the flags and the scan
  // angle, rarely looked at, do not.
  useEffect(() => {
    const m: Record<string, boolean> = {};
    for (const c of extraCarryOptions) m[c] = true;
    for (const f of standardFields) m[f.name] = f.on;
    setIncludeExtras(m);
  }, [extraCarryOptions, standardFields]);
  const standardLabel = (n: string) => standardFields.find(f => f.name === n)?.label;
  const lasColumnList = extraCarryOptions.filter(c => !claimedAsRole.has(c));
  const effectiveExtras = scannerOnly ? lasColumnList.filter(c => includeExtras[c]) : [];

  // ---- text / PLY / E57: the mapping ---------------------------------
  const [fileMapping, setFileMapping] = useState<PointFileMapping>(() => {
    const m: PointFileMapping = { x: null, y: null, z: null, extras: [], ...(pointFile?.probe.suggested ?? {}) };
    for (const r of POINT_FILE_ROLES) if (m[r.key] === undefined) m[r.key] = null;
    return m;
  });
  const [showFieldPicks, setShowFieldPicks] = useState(false);
  const setFileRole = (key: keyof PointFileMapping, value: string) => setFileMapping(m => ({ ...m, [key]: value || null }));
  const toggleFileExtra = (c: string) =>
    setFileMapping(m => ({ ...m, extras: m.extras.includes(c) ? m.extras.filter(e => e !== c) : [...m.extras, c] }));
  const fileXyzOk = !!fileMapping.x && !!fileMapping.y && !!fileMapping.z
    && new Set([fileMapping.x, fileMapping.y, fileMapping.z]).size === 3;
  const fileExtraOptions = useMemo(
    () => (pointFile ? pointFile.probe.columns.filter(c => c !== fileMapping.x && c !== fileMapping.y && c !== fileMapping.z) : []),
    [pointFile, fileMapping.x, fileMapping.y, fileMapping.z],
  );
  const mappedFields = POINT_FILE_ROLES.filter(r => fileMapping[r.key]);
  const fileClaimed = new Set(mappedFields.map(r => fileMapping[r.key] as string));
  const fileExtrasOn = fileMapping.extras.filter(c => fileExtraOptions.includes(c));

  // ---- what it costs -------------------------------------------------
  const estimate = useMemo(() => {
    if (!pointCount || manyTiles) return null;
    let per = BASE_POINT_BYTES + (includeDeadwoodCols ? 8 : 0) + (keepAsTile ? 12 : 0);
    if (isPointFile) per += 8 * fileExtrasOn.length;
    else for (const c of effectiveExtras) per += c === 'gps_time' || wideColumns?.includes(c) ? 8 : 4;
    return pointCount * per;
  }, [pointCount, manyTiles, includeDeadwoodCols, keepAsTile, isPointFile, fileExtrasOn.length, effectiveExtras, wideColumns]);

  const trimmed = name.trim();
  const canConfirm = (isPointFile ? fileXyzOk : true) && trimmed.length > 0;

  const confirm = () => {
    if (!canConfirm) return;
    // The name shown is the name given, changed or not.
    const nameOut = trimmed;
    if (isPointFile) {
      onConfirm({
        scannerType, includeDeadwood: includeDeadwoodCols, name: nameOut,
        fileMapping: { ...fileMapping, extras: fileMapping.extras.filter(c => c !== fileMapping.x && c !== fileMapping.y && c !== fileMapping.z) },
      });
      return;
    }
    onConfirm({
      scannerType,
      includeDeadwood: includeDeadwoodCols,
      name: nameOut,
      preSegmented: {
        treeIdExtra: preSegmented ? treeIdExtra : '',
        semanticExtra: preSegmented ? semanticExtra : '',
        standingDeadwoodExtra: preSegmented && includeDeadwoodCols ? standingDeadwoodExtra : '',
        layingDeadwoodExtra: preSegmented && includeDeadwoodCols ? layingDeadwoodExtra : '',
      },
      extraNames: effectiveExtras,
      tileOpts: tiles && tiles.length > 0 && (manyTiles || keepAsTile) ? {
        asTiles: true, overlap,
        tileSize: overlap === 'core' && Number(tileSize) > 0 ? Number(tileSize) : undefined,
        treeIdsPerTile: manyTiles && preSegmented && !!treeIdExtra && idsPerTile,
      } : undefined,
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
      else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canConfirm) { e.preventDefault(); confirm(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The header line: what the file is.
  const kind = isLas ? `LAS ${lasVersion ?? ''}`.trim() + (pointFormat !== null ? ` · format ${pointFormat}` : '') : pointFile ? POINT_FILE_KIND_LABELS[pointFile.kind] : '';
  const facts = [
    manyTiles ? `${tiles!.length} files` : fileName,
    kind,
    pointCount && !manyTiles ? (isPointFile ? `~${formatPoints(pointCount)}` : formatPoints(pointCount)) : '',
    sizeBytes && !manyTiles ? formatBytes(sizeBytes) : '',
  ].filter(Boolean).join(' · ');
  const moreSummary = [
    includeDeadwoodCols ? 'deadwood columns' : 'no deadwood columns',
    scannerOnly && !manyTiles && keepAsTile ? 'kept as a tile' : '',
  ].filter(Boolean).join(' · ');

  return (
    <div
      className="absolute inset-0 z-[60] flex items-start justify-center pointer-events-auto overflow-y-auto"
      style={{ background: 'rgba(6,10,8,0.62)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-label="Import options"
    >
      {/* Anchored near the top: opening a section grows it downwards instead of moving what is under the pointer. */}
      <div className="panel rounded-xl overflow-hidden" style={{ marginTop: '8vh', width: 580, maxWidth: '94vw', maxHeight: '86vh', display: 'flex', flexDirection: 'column', background: 'var(--panel-solid)' }}>
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: '1px solid var(--line)', background: 'var(--wash-1)' }}>
          <div className="rounded-md flex items-center justify-center" style={{ width: 30, height: 30, background: 'color-mix(in oklch, var(--accent) 18%, transparent)', border: '1px solid color-mix(in oklch, var(--accent) 45%, transparent)' }}>
            <ImportIcon />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-semibold" style={{ color: 'var(--text)' }}>
              {manyTiles ? `Import ${tiles!.length} tiles as one cloud` : 'Import cloud'}
            </div>
            <div className="mono text-[10.5px] truncate" style={{ color: 'var(--text-mute)' }} title={manyTiles ? tiles!.join('\n') : fileName}>{facts}</div>
          </div>
          <button className="btn btn-ghost !h-7 !w-7 !p-0 justify-center" onClick={onCancel} title="Cancel (Esc)">✕</button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 flex flex-col gap-4 overflow-y-auto">
          <Row label="Scanner">
            <div className="flex rounded-md overflow-hidden" style={{ border: '1px solid var(--line)' }} role="radiogroup" aria-label="Scanner type">
              {SCANNER_TYPES.map((t, i) => {
                const on = scannerType === t;
                return (
                  <button key={t} type="button" role="radio" aria-checked={on} title={SCANNER_TYPE_LABELS[t].label}
                    onClick={() => setScannerType(t)}
                    className="flex-1 py-1.5 text-[12px]"
                    style={{
                      borderLeft: i > 0 ? '1px solid var(--line)' : undefined,
                      background: on ? 'color-mix(in oklch, var(--accent) 20%, transparent)' : 'transparent',
                      color: on ? 'var(--text)' : 'var(--text-dim)', fontWeight: on ? 600 : 400,
                    }}>{SHORT[t]}</button>
                );
              })}
            </div>
            <Hint>{SCANNER_TYPE_LABELS[scannerType].label} — {SCANNER_TYPE_LABELS[scannerType].sub}</Hint>
          </Row>

          {/* text / PLY / E57: where the coordinates are */}
          {isPointFile && pointFile && (<>
            <Row label="Position">
              <div className="grid grid-cols-3 gap-1.5">
                {(['x', 'y', 'z'] as const).map(k => (
                  <label key={k} className="flex items-center gap-1.5">
                    <span className="mono text-[11px]" style={{ color: 'var(--text-dim)', width: 12 }}>{k.toUpperCase()}</span>
                    <Select value={fileMapping[k] ?? ''} options={pointFile.probe.columns} onChange={v => setFileRole(k, v)} required />
                  </label>
                ))}
              </div>
              {!fileXyzOk
                ? <Problem>X, Y and Z must be three different columns.</Problem>
                : <Hint>
                    {pointFile.kind === 'text'
                      ? `${pointFile.probe.hasHeader ? 'Names from the header line' : 'No header line — columns are numbered'}, ${pointFile.probe.delimiter ?? 'space'}-separated; coordinates keep the file's own decimals.`
                      : pointFile.kind === 'ply'
                        ? 'The vertex element’s scalar properties.'
                        : `${pointFile.probe.scans.length} scan${pointFile.probe.scans.length === 1 ? '' : 's'}, each with its pose applied, in one dataset.`}
                    {pointFile.probe.preview.length > 0 && <> <Link onClick={() => setShowPreview(v => !v)}>{showPreview ? 'Hide the first rows' : 'Show the first rows'}</Link></>}
                  </Hint>}
              {showPreview && <Preview probe={pointFile.probe} />}
            </Row>

            <Row label="Fields">
              <Summary
                text={mappedFields.length > 0
                  ? mappedFields.map(r => fileMapping[r.key]?.toLowerCase() === r.label.toLowerCase() ? r.label : `${r.label} (${fileMapping[r.key]})`).join(', ')
                  : 'None recognised by name — the cloud gets its position only.'}
                action={showFieldPicks ? 'Done' : 'Change…'} onAction={() => setShowFieldPicks(v => !v)} />
              {showFieldPicks && (
                <Box>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                    {POINT_FILE_ROLES.map(r => (
                      <Pick key={r.key} label={r.label} hint={r.hint} value={fileMapping[r.key] ?? ''} options={pointFile.probe.columns} onChange={v => setFileRole(r.key, v)} />
                    ))}
                  </div>
                  <Hint>Intensity and colour are scaled into the record by the file’s own range; GPS time is kept exact. A tree_id column brings the segmentation along.</Hint>
                </Box>
              )}
            </Row>

            <Row label="Columns">
              <ColumnChooser
                options={fileExtraOptions}
                counted={fileExtraOptions.filter(c => !fileClaimed.has(c))}
                allUsed="Every column fills a field above."
                on={c => fileMapping.extras.includes(c)}
                toggle={toggleFileExtra}
                setAll={all => setFileMapping(m => ({ ...m, extras: all ? [...fileExtraOptions] : [] }))}
                open={showColumns} setOpen={setShowColumns}
                none="No other columns in the file."
                note="Each ticked column is kept exactly, under its own name, to colour by, filter on and export again. A column that fills a field can be ticked too: an amplitude scaled as the intensity, and kept exact beside it."
              />
            </Row>
          </>)}

          {/* tiles of one area */}
          {scannerOnly && manyTiles && tiles && (
            <Row label="Tiles">
              <div className="text-[12px]" style={{ color: 'var(--text)' }}>
                One cloud on one grid: segmentation and Tree review see across the tile borders, and Export → Source tiles writes the same files back.
              </div>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>Overlapping buffers</span>
                <select value={overlap} onChange={e => setOverlap(e.target.value as TileOverlap)} className="px-2 py-1 mono text-[11px] rounded-md outline-none" style={inputStyle}>
                  <option value="dedupe">one copy of a point both tiles have</option>
                  <option value="core">each tile’s own square (buffers not copies)</option>
                  <option value="keep">keep every copy</option>
                </select>
              </div>
              {overlap === 'core' && (
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>Tile size</span>
                  <input value={tileSize} onChange={e => setTileSize(e.target.value)} placeholder="from the buffers"
                    className="w-28 px-2 py-1 mono text-[11px] rounded-md outline-none" style={inputStyle} />
                  <span className="mono text-[10px]" style={{ color: 'var(--text-mute)' }}>m · empty: the middle of each overlap</span>
                </div>
              )}
              {preSegmented && !!treeIdExtra && (
                <label className="flex items-start gap-2 cursor-pointer select-none mt-2">
                  <Checkbox checked={idsPerTile} onChange={setIdsPerTile} />
                  <span className="text-[11.5px]" style={{ color: 'var(--text)' }}>Each tile was segmented on its own — make the ids distinct and join trees cut at the seams</span>
                </label>
              )}
            </Row>
          )}

          {/* LAS: labels already in the file */}
          {scannerOnly && (
            <Row label="Labels">
              {extraColumnOptions.length === 0 ? (
                <div className="text-[12px]" style={{ color: 'var(--text-dim)' }}>None in the file — the cloud comes in unsegmented.</div>
              ) : (<>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <Checkbox checked={preSegmented} onChange={v => { setPreSegmented(v); if (v && pickedLabels.length === 0) setShowLabelPicks(true); }} />
                  <span className="text-[12px]" style={{ color: 'var(--text)' }}>Use the labels in the file</span>
                </label>
                {preSegmented ? (
                  <div className="flex items-start gap-3 mt-1.5">
                    {pickedLabels.length > 0 ? (
                      <div className="grid gap-x-3 gap-y-0.5 min-w-0" style={{ gridTemplateColumns: 'auto 1fr' }}>
                        {pickedLabels.map(r => (<Fragment key={r.key}>
                          <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>{r.what}</span>
                          <span className="mono text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>{r.value}</span>
                        </Fragment>))}
                      </div>
                    ) : <span className="text-[11px]" style={{ color: 'var(--text-dim)' }}>Pick which column holds what.</span>}
                    <span className="ml-auto shrink-0"><Link onClick={() => setShowLabelPicks(v => !v)}>{showLabelPicks ? 'Done' : 'Change…'}</Link></span>
                  </div>
                ) : (
                  <Hint>The cloud comes in unsegmented.{anyGuess ? ' The file has label columns — tick to use them.' : ''}</Hint>
                )}
                {preSegmented && showLabelPicks && (
                  <Box>
                    {labelRoles.map(r => (
                      <Pick key={r.key} label={r.what} hint={r.hint} value={r.value} options={extraColumnOptions} onChange={r.set} />
                    ))}
                    <Hint>Leave <i>— none —</i> for what the file does not have. All of them stay editable after the import.</Hint>
                  </Box>
                )}
              </>)}
            </Row>
          )}

          {/* LAS: the other columns */}
          {scannerOnly && (
            <Row label="Columns">
              <ColumnChooser
                options={lasColumnList}
                on={c => !!includeExtras[c]}
                toggle={c => setIncludeExtras(m => ({ ...m, [c]: !m[c] }))}
                setAll={all => setIncludeExtras(() => {
                  const m: Record<string, boolean> = {};
                  if (all) for (const c of extraCarryOptions) m[c] = true;
                  return m;
                })}
                label={c => standardLabel(c)}
                open={showColumns} setOpen={setShowColumns}
                none="Nothing beyond the coordinates, intensity, classification and returns, which always come along."
                note={`X Y Z, intensity, classification and returns always come along. Each ticked column can be coloured by, filtered on and is written back on export.${isLas && lasColumnList.includes(PSID_COLUMN) ? ' point_source_id (the scan position or flight line) is what Point QC’s wind filter needs.' : ''}`}
              />
            </Row>
          )}

          {dropped.length > 0 && (
            <div className="text-[11px] px-2.5 py-1.5 rounded-md" style={{ color: '#e0b84a', background: 'rgba(224,184,74,0.08)', lineHeight: 1.5 }}>
              This file also carries {dropped.join(', ')}, which a dataset does not store: {dropped.length > 1 ? 'they' : 'it'} will not come back on export. The file itself is not changed.
            </div>
          )}

          {/* the rarely changed */}
          <div>
            <button type="button" className="flex items-center gap-1.5 text-[11.5px]" style={{ color: 'var(--text-dim)' }} onClick={() => setShowMore(v => !v)} aria-expanded={showMore}>
              <span style={{ display: 'inline-block', transform: showMore ? 'rotate(90deg)' : 'none', transition: 'transform 120ms' }}>▸</span>
              More options <span className="mono text-[10px]" style={{ color: 'var(--text-mute)' }}>· {moreSummary}</span>
            </button>
            {showMore && (
              <div className="mt-2 flex flex-col gap-2.5 pl-4">
                <label className="flex items-start gap-2 cursor-pointer select-none">
                  <Checkbox checked={includeDeadwoodCols} onChange={setIncludeDeadwoodCols} />
                  <span>
                    <span className="text-[12px]" style={{ color: 'var(--text)' }}>Deadwood columns</span>
                    <Hint>Two id columns (8 bytes a point) for labelling standing and lying dead trees. They can be added later in Auto-segment.</Hint>
                  </span>
                </label>
                {scannerOnly && !manyTiles && tiles && tiles.length > 0 && (
                  <label className="flex items-start gap-2 cursor-pointer select-none">
                    <Checkbox checked={keepAsTile} onChange={setKeepAsTile} />
                    <span>
                      <span className="text-[12px]" style={{ color: 'var(--text)' }}>Keep as a tile</span>
                      <Hint>Remembers each point’s place in the file (12 bytes a point), so Export → Source tiles writes this same file back, point for point, with the labels.</Hint>
                    </span>
                  </label>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-3 px-5 py-3" style={{ borderTop: '1px solid var(--line)', background: 'var(--wash-1)' }}>
          <label className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>Dataset</span>
            <input value={name} onChange={e => setName(e.target.value)} aria-label="Dataset name" spellCheck={false}
              className="flex-1 min-w-0 px-2 py-1.5 mono text-[11.5px] rounded-md outline-none" style={{ ...inputStyle, borderColor: trimmed ? 'var(--line)' : 'var(--danger, #e0506b)' }} />
          </label>
          {estimate !== null && (
            <span className="mono text-[10.5px] whitespace-nowrap" style={{ color: 'var(--text-mute)' }} title="The dataset’s size on disk, about">≈ {formatBytes(estimate)}</span>
          )}
          <button className="btn !px-3" onClick={onCancel}>Cancel</button>
          <button
            className="btn btn-primary !px-3"
            onClick={confirm}
            disabled={!canConfirm}
            title={canConfirm ? `Import (${formatChord('mod+Enter')})` : !trimmed ? 'Give the dataset a name' : 'Pick three different columns for X, Y and Z first'}
          >Import</button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// pieces

function Select({ value, options, onChange, required }: { value: string; options: string[]; onChange: (v: string) => void; required?: boolean }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)}
      className="flex-1 min-w-0 px-2 py-1 mono text-[11px] rounded-md outline-none"
      style={{ ...inputStyle, borderColor: required && !value ? 'var(--danger, #e0506b)' : 'var(--line)', color: value ? 'var(--text)' : 'var(--text-mute)' }}>
      {!required && <option value="">— none —</option>}
      {required && !value && <option value="">— pick —</option>}
      {options.map(c => <option key={c} value={c}>{c}</option>)}
    </select>
  );
}

/** One role: its name, and the column that fills it. */
function Pick({ label, hint, value, options, onChange }: { label: string; hint: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2" title={hint}>
      <span className="text-[11px] shrink-0" style={{ width: 118, color: 'var(--text-dim)' }}>{label}</span>
      <Select value={value} options={options} onChange={onChange} />
    </label>
  );
}

/** The columns carried along: a count and the first names, and the list behind "Choose…". */
function ColumnChooser({ options, counted = options, allUsed, on, toggle, setAll, label, open, setOpen, none, note }: {
  options: string[];
  /** The columns the summary counts (default: all of them). */
  counted?: string[];
  /** The summary when nothing is left to count. */
  allUsed?: string;
  on: (c: string) => boolean;
  toggle: (c: string) => void;
  setAll: (all: boolean) => void;
  label?: (c: string) => string | undefined;
  open: boolean;
  setOpen: (v: boolean) => void;
  none: string;
  note: string;
}) {
  if (options.length === 0) return <div className="text-[12px] pt-1" style={{ color: 'var(--text-dim)' }}>{none}</div>;
  const kept = options.filter(on);
  const shown = kept.slice(0, 4).join(', ') + (kept.length > 4 ? ` +${kept.length - 4}` : '');
  const text = counted.length === 0 && kept.length === 0 && allUsed
    ? allUsed
    : `${kept.length} of ${counted.length > 0 ? counted.length : options.length} kept${kept.length > 0 ? ` · ${shown}` : ''}`;
  return (<>
    <Summary
      text={text}
      action={open ? 'Done' : 'Choose…'} onAction={() => setOpen(!open)} />
    {open && (
      <Box>
        <div className="flex items-center justify-end gap-1">
          <button type="button" className="mono text-[10px] px-1.5 py-0.5 rounded-sm" style={{ color: 'var(--text-dim)', border: '1px solid var(--line)' }} onClick={() => setAll(true)}>all</button>
          <button type="button" className="mono text-[10px] px-1.5 py-0.5 rounded-sm" style={{ color: 'var(--text-dim)', border: '1px solid var(--line)' }} onClick={() => setAll(false)}>none</button>
        </div>
        <div className="grid grid-cols-2 gap-1 max-h-[180px] overflow-y-auto scroll-thin">
          {options.map(c => {
            const isOn = on(c);
            const extra = label?.(c);
            return (
              <label key={c} className="flex items-center gap-1.5 mono text-[10.5px] cursor-pointer px-1.5 py-1 rounded-sm"
                style={{ background: isOn ? 'color-mix(in oklch, var(--accent) 12%, transparent)' : 'transparent' }} title={extra ?? c}>
                <input type="checkbox" checked={isOn} onChange={() => toggle(c)} />
                <span className="truncate" style={{ color: isOn ? 'var(--text)' : 'var(--text-dim)' }}>{c}</span>
              </label>
            );
          })}
        </div>
        <Hint>{note}</Hint>
      </Box>
    )}
  </>);
}

function Preview({ probe }: { probe: PointFileProbe }) {
  return (
    <div className="rounded-md overflow-x-auto scroll-thin mt-2" style={{ border: '1px solid var(--line)', background: 'rgba(0,0,0,0.18)', maxHeight: 160 }}>
      <table className="mono text-[10px]" style={{ borderCollapse: 'collapse', whiteSpace: 'nowrap' }}>
        <thead>
          <tr>
            {probe.columns.map(c => (
              <th key={c} className="px-2 py-1 text-left" style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--line)', position: 'sticky', top: 0, background: 'var(--wash-1)' }}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {probe.preview.map((row, i) => (
            <tr key={i}>{row.map((v, j) => <td key={j} className="px-2 py-0.5" style={{ color: 'var(--text-mute)' }}>{v}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ImportIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8 2v8" /><path d="M4.5 6.5 8 10l3.5-3.5" /><path d="M2.5 11v2.5h11V11" />
    </svg>
  );
}
