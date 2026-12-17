// QC (Quality Control) panel — automatic flagging of suspect trees.
//
// Runs robust statistical anomaly detection over the per-tree metrics
// (median + MAD thresholds, less sensitive to a few bad trees than mean
// + sd) plus a few QSM-derived checks, and surfaces a sorted list of
// "where to look": each row is one flagged tree with the check that
// fired, a reason, a severity colour, and a click that isolates the tree
// in the viewport so the forester can fix it on the spot.
//
// WHAT IS AND IS NOT CACHED. The QSM (`octree_read_qsm`) and the tree
// summary are read from disk and reload whenever the dataset changes.
// The METRICS are not: `octree_tree_metrics` is a full pass over the
// cloud with no sidecar, so it runs only when asked, and its result
// lives in this panel's own state for as long as the panel is mounted.
// That is why the panel opens empty, why the button says "Measure", and
// why the staleness check below exists at all.
//
// The panel is read-only — it doesn't write patches itself. It
// pairs with Tree Review's merge / split / lasso-assign tools: QC
// tells you WHICH trees to fix, Tree Review is HOW you fix them.

import { publishTreeQc } from '../../three/treeMetricColors';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOctreeShell } from './OctreeShellContext';
import { type TreeMetric, type QsmResult, type TreeQsm, type TreeSummaryEntry } from '../../persistence/octreeReader';
import { useProject } from '../../context/ProjectContext';
import {
  computeQcFlags, SEV_COLOR, SEV_RANK, FLAG_LABEL,
  type Flag, type FlagCode,
} from '../../metrics/qcFlags';
import { loadTreeMetrics } from '../../metrics/loadMetrics';
import { useCachedTreeMetrics } from '../../metrics/useCachedTreeMetrics';
import { isolateGeomFor } from './treeNeighbourhood';
import { csvField } from '../../io/csv';
import { DEFAULT_METRIC_PARAMS } from '../../metrics/params';
import { saveCsvFile } from '../../io/saveDownload';
import { Btn, Err, Lead, LinkBtn, Note, Ok, Row, RunButton, Segmented, Warn } from './panelUi';
import { Chip, measureError, useStageProgress } from './analyseParts';

interface Desktop {
  octreeTreeMetrics?: (dir: string, params: { crownCell: number; bhLow: number; bhHigh: number; dtmCell: number }) => Promise<TreeMetric[]>;
  octreeReadQsm?: (dir: string) => Promise<QsmResult | null>;
  // The FULL summary entry, not just the bbox: the fly-to needs the
  // density centre and σ to frame a badly segmented tree on its trunk
  // rather than on the middle of its stray points — and a badly
  // segmented tree is precisely what this panel points at.
  octreeTreeSummary?: (dir: string) => Promise<TreeSummaryEntry[]>;
}

/** How tall the flag list may grow before it scrolls. A viewport
 *  fraction, not a fixed 440 px: the panel is resizable and floats
 *  anywhere, and a fixed cap left half a tall screen empty below a
 *  scrollbar. */
const LIST_MAX_H = '52vh';

export default function QcPanel() {
  const { octree, api, setFilters, setTools, setDisplay } = useOctreeShell();
  const { project } = useProject();
  const desktop = (window as unknown as { desktop?: Desktop }).desktop;

  const [metrics, setMetrics] = useState<TreeMetric[] | null>(null);
  const [qsm, setQsm] = useState<Map<number, TreeQsm> | null>(null);
  const [summary, setSummary] = useState<Map<number, TreeSummaryEntry> | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter chips — let the user focus on one severity at a time.
  const [showCritical, setShowCritical] = useState(true);
  const [showWarning, setShowWarning] = useState(true);
  const [showInfo, setShowInfo] = useState(false);
  // …and on one CHECK at a time. Severity says how bad, not what is
  // wrong, and "show me every tree with no DBH fit" is the question a
  // forester actually works from. Empty = every check.
  const [hiddenCodes, setHiddenCodes] = useState<Set<FlagCode>>(new Set());
  // Severity-first (worst at the top) or tree-first (a tree's flags
  // adjacent). Sorting by severity scatters one tree's three problems
  // across the list, which is the wrong order when you are fixing that
  // tree rather than triaging the plot.
  const [byTree, setByTree] = useState(false);

  // METRICS BELONG TO A DATASET. `refresh` reloads the summary and the
  // QSM when the dataset changes but has never touched `metrics`, so
  // switching clouds left the previous plot's trees on screen — flagged,
  // numbered, and clickable — under the new cloud's name. Nothing said
  // so, and the fly-to would isolate an id that means something else now.
  //
  // Cleared on a dataset change, then SEEDED from the shared cache: if
  // another panel has already measured this cloud, the flags are here
  // the moment the panel opens. The seed never starts a pass of its own
  // — `octree_tree_metrics` is a full sweep and is not something to
  // begin because a window was opened — and it is fingerprint-checked,
  // so what it shows describes the cloud as it is now.
  const [metricsAt, setMetricsAt] = useState<number | null>(null);
  const cachedMetrics = useCachedTreeMetrics(desktop, octree?.dir, DEFAULT_METRIC_PARAMS, metricsAt);
  useEffect(() => { setMetrics(null); setMetricsAt(null); }, [octree?.dir]);
  useEffect(() => {
    if (cachedMetrics) { setMetrics(cachedMetrics.rows); setMetricsAt(cachedMetrics.at); }
  }, [cachedMetrics]);

  // Refresh whenever the active dataset changes. Loads the cached
  // metrics + QSM, doesn't recompute either (we don't want a heavy
  // recompute when the user just opens the QC panel).
  const refresh = useCallback(async () => {
    if (!project?.folder || !octree?.dir) { setMetrics(null); setQsm(null); setSummary(null); return; }
    setLoading(true); setError(null);
    try {
      // Tree summary for "fly to" — same call Tree Review uses, and now
      // kept whole so the framing can use the same density centre.
      if (desktop?.octreeTreeSummary) {
        const list = await desktop.octreeTreeSummary(octree.dir);
        setSummary(new Map(list.map(r => [r.treeId, r])));
      }
      // QSM cache (may be empty — that's fine).
      if (desktop?.octreeReadQsm) {
        const res = await desktop.octreeReadQsm(octree.dir);
        if (res) setQsm(new Map(res.trees.map(t => [t.treeId, t])));
        else setQsm(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [project?.folder, octree?.dir, desktop]);
  useEffect(() => { void refresh(); }, [refresh]);

  // Run the per-tree metrics if not already cached. This is the
  // headline action of the panel — without metrics there's nothing
  // to flag.
  const runMetrics = useCallback(async () => {
    if (!desktop?.octreeTreeMetrics || !octree?.dir) return;
    setRunning(true); setError(null);
    try {
      await api?.save(); // flush any in-flight edits so the tally is current
      // force: the button says "Measure again", and the cache would
      // otherwise hand back the rows it already has whenever nothing on
      // disk had moved — a button that does nothing.
      const res = await loadTreeMetrics(desktop, octree.dir, DEFAULT_METRIC_PARAMS, { force: true });
      setMetrics(res);
      setMetricsAt(Date.now());
    } catch (e) {
      setError(measureError(e));
    } finally {
      setRunning(false);
    }
  }, [desktop, octree?.dir, api]);
  const pct = useStageProgress(running, 'metrics');

  // The flagging engine lives in the shared metrics/qcFlags module so
  // Tree Review's list badges use the exact same logic.
  const bboxes = useMemo(() => {
    if (!summary) return null;
    const m = new Map<number, { min: [number, number, number]; max: [number, number, number] }>();
    for (const r of summary.values()) m.set(r.treeId, { min: r.bboxMin, max: r.bboxMax });
    return m;
  }, [summary]);

  const flags = useMemo<Flag[]>(() => computeQcFlags(metrics, qsm, bboxes), [metrics, qsm, bboxes]);
  // The flags to the viewer, to colour the trees by them
  useEffect(() => {
    if (octree?.dir && metrics) publishTreeQc(octree.dir, metrics, flags);
  }, [octree?.dir, metrics, flags]);

  const filtered = useMemo(() => {
    const keep = flags.filter(f =>
      !hiddenCodes.has(f.code) && (
        (f.severity === 'critical' && showCritical) ||
        (f.severity === 'warning' && showWarning) ||
        (f.severity === 'info' && showInfo)
      ));
    if (!byTree) return keep;
    // `flags` already arrives severity-desc then id; re-sorting by id
    // first keeps a tree's own flags in severity order beneath it.
    return [...keep].sort((a, b) => a.treeId - b.treeId
      || SEV_RANK[b.severity] - SEV_RANK[a.severity]);
  }, [flags, showCritical, showWarning, showInfo, hiddenCodes, byTree]);

  const counts = useMemo(() => ({
    critical: flags.filter(f => f.severity === 'critical').length,
    warning: flags.filter(f => f.severity === 'warning').length,
    info: flags.filter(f => f.severity === 'info').length,
  }), [flags]);

  /** Per-check tallies, in the order the checks appear in the list, so
   *  the chip row does not reshuffle as the plot changes. */
  const byCode = useMemo(() => {
    const m = new Map<FlagCode, number>();
    for (const f of flags) m.set(f.code, (m.get(f.code) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [flags]);

  // WHETHER THE METRICS STILL DESCRIBE THIS CLOUD. Metrics are computed
  // on demand and held in this panel; a merge, a split or a re-run of
  // segmentation in the meantime renumbers the trees underneath them.
  // The flags then point at ids that have moved or gone, and nothing on
  // screen said so — the list looked exactly as authoritative as a fresh
  // one.
  //
  // Comparing the two id sets catches it, with one honest limit: the
  // summary is only re-read on "Reload the tree list" or a dataset change, so straight after
  // an edit BOTH are stale together and agree. What this does catch is
  // the case that misleads hardest — a refreshed summary beside metrics
  // from before the edit — and the reload is the one click that turns the first
  // case into the second.
  const stale = useMemo(() => {
    if (!metrics || !summary) return null;
    const live = new Set([...summary.keys()].filter(id => id > 0));
    let missing = 0;   // in the metrics, gone from the cloud
    let added = 0;     // in the cloud, never measured
    for (const m of metrics) if (m.treeId > 0 && !live.has(m.treeId)) missing++;
    const measured = new Set(metrics.map(m => m.treeId));
    for (const id of live) if (!measured.has(id)) added++;
    return (missing || added) ? { missing, added } : null;
  }, [metrics, summary]);

  // How many DISTINCT trees are flagged. "48 flags" over 12 trees is a
  // very different worklist from 48 flags over 48, and the panel only
  // ever said the first number.
  const flaggedTrees = useMemo(() => new Set(flags.map(f => f.treeId)).size, [flags]);

  // Fly-to: isolate the tree so the forester sees just that tree.
  //
  // Framed on the DENSITY CENTRE, exactly as Tree Review does — the raw
  // bbox is centred between the trunk and whatever strays got attached
  // to it, and a tree with strays attached is the common reason a tree
  // is in this list at all. Isolating on the bbox centre put the camera
  // on empty air beside the tree it was pointing at.
  const flyTo = useCallback((f: Flag) => {
    const entry = summary?.get(f.treeId);
    const g = entry ? isolateGeomFor(entry)
            : f.bbox ? { box: f.bbox, anchor: null }
            : null;
    if (!g) return;
    setFilters({
      isolateTreeId: f.treeId, isolateBox: g.box, isolateAnchor: g.anchor,
      // A neighbour pick belongs to whichever tree Tree Review last
      // isolated; carried into this one it would hide every neighbour.
      isolateOtherIds: null,
    });
    setTools({ activeTreeId: Math.max(0, f.treeId) });
    api?.frameBox(g.box[0], g.box[1]);
  }, [api, setFilters, setTools, summary]);

  // Exports every flag, independent of the severity chips above — the
  // chips are a scanning aid, not a scope decision, so the worklist
  // stays complete even when info-level flags are toggled off screen.
  const exportCsv = useCallback(() => {
    if (flags.length === 0) return;
    // `check` before the prose: the code is what a spreadsheet can
    // group and count on, and the reason is written for a human.
    const lines = ['tree_id,check,severity,reason,hint'];
    for (const f of flags) {
      lines.push([
        csvField(f.treeId), csvField(f.code), csvField(f.severity),
        csvField(f.reason), csvField(f.hint),
      ].join(','));
    }
    void saveCsvFile(lines, 'qc-flags.csv');
  }, [flags]);

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Checks each tree's measurements against the rest of the plot and lists the trees that look wrong, worst
        first. Click a row to go to the tree; this panel never changes the cloud.
      </Lead>
      {!metrics && !running && (
        <Note>
          The trees are measured first — height, DBH, crown — in one pass over the cloud, after your edits are saved.
          It needs segmented trees and the ground classified; the stem-model checks appear once a QSM has been
          computed in the Metrics tab.
        </Note>
      )}
      <RunButton busy={running} disabled={!desktop?.octreeTreeMetrics || !octree?.dir} onClick={() => void runMetrics()}
        label={metrics ? 'Measure again' : 'Measure and check the trees'} busyLabel="Measuring the trees…" pct={pct}
        cancelStages={['metrics']} secondary={!!metrics}
        title="Measure every tree (height, DBH, basal area, crown) and check it against the plot. Your edits are saved first." />
      {error && <Err>{error}</Err>}

      {stale && (
        <Warn>
          These measurements no longer match the cloud
          {stale.missing > 0 && <>: {stale.missing} measured tree{stale.missing === 1 ? ' is' : 's are'} gone</>}
          {stale.missing > 0 && stale.added > 0 && ','}
          {stale.added > 0 && <>{stale.missing > 0 ? ' and' : ':'} {stale.added} tree{stale.added === 1 ? ' has' : 's have'} never been measured</>}
          . A merge, a split or a new segmentation renumbers the trees, so measure again before trusting the ids below.
        </Warn>
      )}

      {metrics && (
        <div className="flex flex-col gap-2.5">
          <div title={metricsAt ? `Measured at ${new Date(metricsAt).toLocaleTimeString()}` : undefined}>
            {flags.length === 0
              ? <Ok>All {metrics.length} trees pass every check.</Ok>
              : <Ok>{flaggedTrees} of {metrics.length} trees flagged · {flags.length} flag{flags.length === 1 ? '' : 's'}</Ok>}
          </div>
          {flags.length > 0 && (
            <div className="grid grid-cols-2 gap-1.5">
              {/* Every tree in the viewport in its worst flag's colour */}
              <Btn onClick={() => setDisplay({ colorMode: 'tree_metric', treeMetric: 'qc' })}
                title="Colour every tree in the view by its worst flag: red critical, amber warning, blue info, green none">
                Colour the trees by flag
              </Btn>
              <Btn onClick={exportCsv} title="Every flag — every severity and every check, whatever the filters below hide">
                Export CSV
              </Btn>
            </div>
          )}

          {flags.length > 0 && (
            <>
              <Row label="Show">
                <div className="flex flex-wrap gap-1.5">
                  <Chip on={showCritical} colour={SEV_COLOR.critical} onClick={() => setShowCritical(s => !s)} disabled={counts.critical === 0}
                    title={showCritical ? 'Hide the critical flags' : 'Show the critical flags'}>{counts.critical} critical</Chip>
                  <Chip on={showWarning} colour={SEV_COLOR.warning} onClick={() => setShowWarning(s => !s)} disabled={counts.warning === 0}
                    title={showWarning ? 'Hide the warnings' : 'Show the warnings'}>{counts.warning} warning</Chip>
                  <Chip on={showInfo} colour={SEV_COLOR.info} onClick={() => setShowInfo(s => !s)} disabled={counts.info === 0}
                    title={showInfo ? 'Hide the info flags' : 'Show the info flags'}>{counts.info} info</Chip>
                </div>
              </Row>
              {/* Per-CHECK chips. Severity says how bad; this says what is
                  wrong, which is what a fixing session is organised around. */}
              {byCode.length > 1 && (
                <Row label="Checks">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {byCode.map(([code, n]) => {
                      const on = !hiddenCodes.has(code);
                      return (
                        <Chip key={code} on={on}
                          onClick={() => setHiddenCodes(prev => {
                            const next = new Set(prev);
                            if (next.has(code)) next.delete(code); else next.add(code);
                            return next;
                          })}
                          title={on ? `Hide the "${FLAG_LABEL[code]}" check` : `Show the "${FLAG_LABEL[code]}" check`}>
                          {FLAG_LABEL[code]} <span className="mono">{n}</span>
                        </Chip>
                      );
                    })}
                    {hiddenCodes.size > 0 && <LinkBtn onClick={() => setHiddenCodes(new Set())}>all checks</LinkBtn>}
                  </div>
                </Row>
              )}
              <Row label="Order">
                <Segmented value={byTree} onChange={setByTree} label="Order of the list" options={[
                  { v: false, label: 'Worst first', title: 'The worst flags at the top — to triage the plot' },
                  { v: true, label: 'By tree', title: "A tree's own flags together — to fix one tree at a time" },
                ]} />
              </Row>
            </>
          )}

          {/* Flag list */}
          {filtered.length === 0 ? (
            flags.length > 0 && <Note>All {flags.length} flags are hidden by the filters above. Click one to bring its flags back.</Note>
          ) : (
            <div className="rounded-md overflow-hidden" style={{ border: '1px solid var(--line)' }}>
              <div className="overflow-y-auto scroll-thin" style={{ maxHeight: LIST_MAX_H }}>
                {filtered.map((f, i) => (
                  <FlagRow
                    key={`${f.treeId}-${f.code}-${i}`}
                    flag={f}
                    onFlyTo={() => flyTo(f)}
                    canFly={!!summary?.get(f.treeId) || !!f.bbox}
                    // In tree order, only the first row of a run repeats
                    // the id — a column of "tree 12" four times reads as
                    // four trees.
                    sameTreeAsPrev={byTree && i > 0 && filtered[i - 1].treeId === f.treeId}
                  />
                ))}
              </div>
            </div>
          )}
          <Note>
            {filtered.length > 0 && filtered.length < flags.length ? `${filtered.length} of ${flags.length} flags shown. ` : ''}
            {filtered.length > 0 ? 'A dimmed row has no known position: step to that id in Tree review. ' : ''}
            <LinkBtn onClick={() => void refresh()}
              title="Re-read the tree list and the stem models from disk, without measuring again — so the panel can tell when its measurements are out of date">
              {loading ? 'Reloading…' : 'Reload the tree list'}
            </LinkBtn>
          </Note>
        </div>
      )}
    </div>
  );
}

function FlagRow({ flag, onFlyTo, canFly, sameTreeAsPrev }: {
  flag: Flag; onFlyTo: () => void; canFly: boolean; sameTreeAsPrev: boolean;
}) {
  return (
    <button
      onClick={onFlyTo}
      // A flag whose tree cannot be located cannot be flown to — the
      // position comes from a separate tree-summary fetch that can lag
      // or be absent. The row used to look and hover exactly like a
      // working one and simply do nothing on click, with only a tooltip
      // to explain. Disabled and dimmed, it reads as inert before it is
      // clicked.
      disabled={!canFly}
      className="w-full text-left px-2.5 py-2 flex items-start gap-2 transition-all enabled:hover:bg-white/[0.025] disabled:cursor-default"
      style={{
        borderBottom: '1px solid var(--line)',
        borderLeft: `3px solid ${SEV_COLOR[flag.severity]}`,
        opacity: canFly ? 1 : 0.55,
      }}
      title={canFly ? 'Click to isolate this tree in the view' : 'No position known — step to this id in Tree review'}
    >
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        <div className="flex items-center gap-2 flex-wrap">
          {sameTreeAsPrev ? (
            <span className="text-[12px]" style={{ color: 'var(--text-mute)' }}>↳</span>
          ) : (
            <span className="text-[12px] font-semibold" style={{ color: 'var(--text)' }}>Tree <span className="mono">{flag.treeId}</span></span>
          )}
          <span
            className="text-[11px] px-1.5 rounded-sm"
            style={{
              color: SEV_COLOR[flag.severity],
              border: `1px solid color-mix(in oklch, ${SEV_COLOR[flag.severity]} 45%, transparent)`,
            }}
          >{FLAG_LABEL[flag.code]}</span>
          <span className="text-[11px]" style={{ color: SEV_COLOR[flag.severity] }}>{flag.severity}</span>
        </div>
        <div className="text-[11.5px]" style={{ color: 'var(--text-dim)', lineHeight: 1.45 }}>
          {flag.reason}
        </div>
        <div className="text-[11px]" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>
          → {flag.hint}
        </div>
      </div>
      {canFly && (
        <span aria-hidden className="text-[11px] shrink-0 mt-0.5" style={{ color: 'var(--text-mute)' }}>↗</span>
      )}
    </button>
  );
}
