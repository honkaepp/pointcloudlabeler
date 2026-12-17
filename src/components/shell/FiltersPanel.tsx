// Filters panel — non-destructive visibility controls. A point passes
// iff it survives every active filter (logical AND). Hidden points are
// rendered at zero size in the shader, so clearing a filter brings
// them back instantly — no reload, no edit, no patches.bin entry.
//
// The filters most work needs are in sight (trees, classes, semantic);
// the extent box, the rarer filters and the presets fold, each with a
// line saying what is on inside, and open at first when something is.

import { useState, useEffect, useMemo } from 'react';
import { useOctreeShell, countActiveFilters, type FilterConfig } from './OctreeShellContext';
import DualRangeSlider from './DualRangeSlider';
import { confirmDialog } from '../../ui/dialogs';
import { classColorIn, namedClassCodes } from '../../three/palette';
import { keySuffix, useKeybindings } from '../../state/keybindings';
import { Check, Disclosure, Lead, LinkBtn, Note } from './panelUi';

// Sentinel for an open-ended upper bound: an empty "max" means "and up".
// Tree ids never realistically approach this, so it reads as ∞.
const RANGE_MAX = 1_000_000_000;

// Intensity is stored as u16, so — unlike tree ids — it has a real,
// meaningful upper bound instead of an arbitrary sentinel: an empty "max"
// field means "up to the column's own ceiling".
const INTENSITY_MAX = 65535;

// ASPRS classification codes worth toggling in forestry data. Matches
// the labels used by the classification colour ramp. Exported so the
// viewport's colour legend can key its classification swatches off the
// exact same list instead of a second hand-copied one that could drift.
export const CLASS_OPTIONS: { code: number; label: string; swatch: string }[] = [
  { code: 2, label: 'Ground',     swatch: '#785a3c' },
  { code: 3, label: 'Low veg',    swatch: '#50a050' },
  { code: 4, label: 'Med veg',    swatch: '#3cb43c' },
  { code: 5, label: 'High veg',   swatch: '#28c828' },
  { code: 6, label: 'Building',   swatch: '#dc5050' },
  { code: 7, label: 'Noise',      swatch: '#dcdc3c' },
  { code: 9, label: 'Water',      swatch: '#5078dc' },
  { code: 0, label: 'Unassigned', swatch: '#8c8c8c' },
];

/** CLASS_OPTIONS as the dataset's source file named them
 *  (`classNames`): a named code takes the file's name, and a named code
 *  not in the list gets a chip of its own, in its own colour
 *  (classColorIn). */
export function classOptionsFor(names: Record<string, string> | undefined): { code: number; label: string; swatch: string }[] {
  if (!names) return CLASS_OPTIONS;
  const named = namedClassCodes(names);
  const out = CLASS_OPTIONS.map(o => (names[o.code] ? { ...o, label: names[o.code] } : o));
  for (const c of named) {
    if (!CLASS_OPTIONS.some(o => o.code === c)) out.push({ code: c, label: names[c], swatch: `rgb(${classColorIn(c, named).join(',')})` });
  }
  return out;
}

// Semantic codes: leaf–wood / QSM labelling. The swatches are the EXACT
// rgb the 'semantic' colour mode paints (see colorNode in OctreeView), so
// a chip reads as "this colour in the viewport" rather than merely
// something similar. Unlabelled has no fixed colour — it follows the
// user-pickable unlabeled colour, so it's filled in at render time.
// Exported for the viewport's colour legend (see the classification
// export above — same reasoning).
export const SEMANTIC_OPTIONS: { code: number; label: string; swatch: string | null }[] = [
  { code: 0, label: 'Unlabelled', swatch: null },
  { code: 1, label: 'Stem',       swatch: 'rgb(175,110,60)' },
  // Branch wood tan, foliage its own label (3 is the patches'
  // "cleared" value, so leaf is 4)
  { code: 2, label: 'Branch',     swatch: 'rgb(225,165,95)' },
  { code: 4, label: 'Leaf',       swatch: 'rgb(70,180,90)' },
];

// LAS return numbers 0..7 (0 = unset/unknown — plenty of terrestrial
// TLS/MLS scans never populate it). No colour swatch: unlike class /
// semantic, return number has no palette elsewhere in the app for a
// chip to echo.
const RETURN_OPTIONS: { code: number; label: string }[] = [
  { code: 0, label: 'unset' },
  { code: 1, label: '1' },
  { code: 2, label: '2' },
  { code: 3, label: '3' },
  { code: 4, label: '4' },
  { code: 5, label: '5' },
  { code: 6, label: '6' },
  { code: 7, label: '7' },
];

// Full code domains for the solo / invert helpers below — deliberately
// NOT the handful of codes each group's chip grid renders. Classification
// is a raw ASPRS byte (0..255): the grid above only lists the 8 codes
// worth a swatch, so soloing "Ground" over just those 8 would leave an
// unlisted code (e.g. 12) silently visible — a lie. Semantic and return
// number happen to have a small domain that matches their real range.
const CLASS_DOMAIN_MAX = 255;
const SEMANTIC_DOMAIN_MAX = 4; // 4 = leaf
const RETURN_DOMAIN_MAX = 7;

/** Alt/Option-click a hide-chip = solo it. Hides every OTHER code across
 *  the group's FULL domain [0, domainMax] (see the constants above), not
 *  just the options the chip grid happens to render. Shared by all three
 *  hide-chip groups instead of repeating the domain loop three times. */
function soloCodes(domainMax: number, code: number): number[] {
  const out: number[] = [];
  for (let c = 0; c <= domainMax; c++) if (c !== code) out.push(c);
  return out;
}

/** True when a group is already soloed on exactly `code` (every other
 *  domain code hidden). Alt-clicking that same chip again should clear
 *  the group back to "show everything" rather than re-solo it. */
function isSoloed(domainMax: number, hidden: number[], code: number): boolean {
  return hidden.length === domainMax && !hidden.includes(code);
}

/** `invert` link: flip the hidden set within the group's full domain, so
 *  codes outside the chip grid get inverted too (same reasoning as
 *  soloCodes above). */
function invertCodes(domainMax: number, hidden: number[]): number[] {
  const set = new Set(hidden);
  const out: number[] = [];
  for (let c = 0; c <= domainMax; c++) if (!set.has(c)) out.push(c);
  return out;
}

/** A saved filter preset: a name plus the subset of FilterConfig worth
 *  reusing across datasets (see presetFilters below for exactly which
 *  fields, and why the rest are excluded). */
interface FilterPreset {
  name: string;
  filters: Partial<FilterConfig>;
}

const PRESETS_KEY = 'pointcloudlabeler-filter-presets';

/** The subset of FilterConfig a preset captures — the general visibility
 *  filters only. Deliberately EXCLUDES isolateTreeId / isolateBox /
 *  isolateAnchor / isolateShowUnassigned / isolateShowOthers /
 *  isolateMargin / isolateZRange / planeSlab / viewpointHpr: the isolate
 *  fields name a SPECIFIC tree id (plus its cached neighbourhood box/
 *  anchor), which may not even exist in whatever dataset the preset is
 *  later applied to — restoring them would isolate the wrong tree, or
 *  silently isolate nothing. planeSlab and viewpointHpr are a different
 *  panel's own transient tool state (Slab, Scan-inspection), not
 *  something the user thinks of as part of "the filters". */
function presetFilters(f: FilterConfig): Partial<FilterConfig> {
  return {
    hideUnassigned: f.hideUnassigned,
    treeIdRange: f.treeIdRange,
    hiddenClasses: f.hiddenClasses,
    hiddenSemantic: f.hiddenSemantic,
    hiddenReturns: f.hiddenReturns,
    hideStandingDeadwood: f.hideStandingDeadwood,
    hideLayingDeadwood: f.hideLayingDeadwood,
    onlyDeadwood: f.onlyDeadwood,
    xRange: f.xRange,
    yRange: f.yRange,
    zRange: f.zRange,
    intensityRange: f.intensityRange,
    extraRange: f.extraRange,
  };
}

/** Read the saved presets once at mount. A corrupt / hand-edited value
 *  degrades to an empty list rather than throwing (localStorage content
 *  is untrusted input). */
function loadPresets(): FilterPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as FilterPreset[] : [];
  } catch {
    return [];
  }
}

export default function FiltersPanel() {
  const { filters, setFilters, tools, octree, display, stats } = useOctreeShell();
  const keys = useKeybindings();
  const nActive = countActiveFilters(filters);
  const isolate = filters.isolateTreeId;
  const range = filters.treeIdRange;
  const isolateActive = isolate !== null;
  const intensityRange = filters.intensityRange;

  // Live "how many of the LOADED points currently pass" readout — see
  // ViewerStats.filterPassPoints/filterTotalPoints. Loaded-set only (the
  // whole cloud is rarely resident at once), which is exactly why the
  // line below must say "loaded" rather than reading as a whole-file count.
  const matchPct = stats.filterTotalPoints > 0
    ? ((stats.filterPassPoints / stats.filterTotalPoints) * 100).toFixed(1)
    : '0';

  // Saved filter presets — localStorage, mirrored to settings.json (see
  // PERSISTED_KEYS in settingsStore.ts) so they survive a WebView2 profile
  // reset. Loaded once on mount; every change below goes through
  // setPresets, and the effect writes the whole list back.
  const [presets, setPresets] = useState<FilterPreset[]>(loadPresets);
  const [selectedPreset, setSelectedPreset] = useState('');
  const [presetName, setPresetName] = useState('');
  useEffect(() => {
    try { localStorage.setItem(PRESETS_KEY, JSON.stringify(presets)); } catch { /* ignore */ }
  }, [presets]);

  // World-coordinate bounds for the X/Y/Z range filters' placeholders.
  const bbMin = octree?.meta.boundingBox.min;
  const bbMax = octree?.meta.boundingBox.max;

  // Extra-column range filter — options come straight from the converter's
  // observed min/max (metadata.extras); empty on v1/v2 datasets or a v3
  // import without extras, in which case the whole group is hidden below.
  const extras = octree?.meta.extras ?? [];
  const classOptions = useMemo(() => classOptionsFor(octree?.meta.classNames), [octree?.meta.classNames]);
  const extraRange = filters.extraRange;
  const activeExtra = extras.find(e => e.name === extraRange?.name) ?? null;

  // What is set under the two folded groups, for their summary lines —
  // and whether they open at first (a filter that is on is never folded
  // out of sight when the panel opens).
  const extentOn = [
    filters.xRange !== null ? 'X' : '', filters.yRange !== null ? 'Y' : '', filters.zRange !== null ? 'Z' : '',
  ].filter(Boolean);
  const moreOn = [
    filters.hideStandingDeadwood || filters.hideLayingDeadwood || filters.onlyDeadwood ? 'deadwood' : '',
    intensityRange !== null ? 'intensity' : '',
    filters.hiddenReturns.length > 0 ? 'returns' : '',
    extraRange !== null ? extraRange.name : '',
  ].filter(Boolean);
  const [extentOpen, setExtentOpen] = useState(extentOn.length > 0);
  const [moreOpen, setMoreOpen] = useState(moreOn.length > 0);
  const [presetsOpen, setPresetsOpen] = useState(false);

  const clearAll = () => setFilters({
    hideUnassigned: false,
    isolateTreeId: null,
    isolateBox: null,
    isolateAnchor: null,
    isolateShowUnassigned: false,
    treeIdRange: null,
    hiddenClasses: [],
    hiddenSemantic: [],
    hiddenReturns: [],
    hideStandingDeadwood: false,
    hideLayingDeadwood: false,
    onlyDeadwood: false,
    xRange: null,
    yRange: null,
    zRange: null,
    intensityRange: null,
    extraRange: null,
  });

  const toggleClass = (code: number) => {
    const has = filters.hiddenClasses.includes(code);
    setFilters({
      hiddenClasses: has
        ? filters.hiddenClasses.filter(c => c !== code)
        : [...filters.hiddenClasses, code].sort((a, b) => a - b),
    });
  };

  const toggleSemantic = (code: number) => {
    const has = filters.hiddenSemantic.includes(code);
    setFilters({
      hiddenSemantic: has
        ? filters.hiddenSemantic.filter(c => c !== code)
        : [...filters.hiddenSemantic, code].sort((a, b) => a - b),
    });
  };

  const toggleReturn = (code: number) => {
    const has = filters.hiddenReturns.includes(code);
    setFilters({
      hiddenReturns: has
        ? filters.hiddenReturns.filter(c => c !== code)
        : [...filters.hiddenReturns, code].sort((a, b) => a - b),
    });
  };

  const savePreset = async () => {
    const name = presetName.trim() || selectedPreset;
    if (!name) return;
    const exists = presets.some(p => p.name === name);
    if (exists && !await confirmDialog(`A preset named "${name}" already exists — overwrite it?`)) return;
    const saved: FilterPreset = { name, filters: presetFilters(filters) };
    setPresets(prev => (exists ? prev.map(p => (p.name === name ? saved : p)) : [...prev, saved]));
    setSelectedPreset(name);
    setPresetName('');
  };

  return (
    <div className="flex flex-col gap-3">
      <Lead>
        Hides points from view without touching them: a point shows only when it passes every filter. Hidden points
        cannot be selected either, and come back as soon as the filter is off.
      </Lead>

      {/* What is on, and the way to switch it all off */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-[12px] flex-1" style={{ color: nActive > 0 ? 'var(--accent)' : 'var(--text-dim)', fontWeight: nActive > 0 ? 600 : 400 }}>
            {nActive > 0 ? `${nActive} active` : 'No filters on'}
          </span>
          <button className="btn !h-7 text-[12px]" disabled={nActive === 0} onClick={clearAll} title="Switch every filter off and show every point again">
            Clear
          </button>
        </div>
        {/* Loaded-set match count — NOT a whole-cloud figure, since a big
            dataset never has every point resident at once. "loaded points"
            is load-bearing wording so this never reads as the true
            file-wide match count. */}
        {nActive > 0 && stats.filterTotalPoints > 0 && (
          <Note>
            <span className="mono">{stats.filterPassPoints.toLocaleString()}</span> of <span className="mono">{stats.filterTotalPoints.toLocaleString()}</span> loaded
            points shown ({matchPct} %)
          </Note>
        )}
      </div>

      <Group title="Trees" sub="by tree id">
        <Check checked={filters.hideUnassigned} onChange={(v) => setFilters({ hideUnassigned: v })}
          title={`Hide the points no tree owns${keySuffix(keys['filter.hideUnassigned'])}`}>
          Hide unassigned (id ≤ 0)
        </Check>

        <Field label="Isolate one tree" onOff={isolateActive ? () => setFilters({ isolateTreeId: null, isolateBox: null, isolateAnchor: null }) : undefined}>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              value={isolate ?? ''}
              placeholder="tree id"
              aria-label="Tree id to isolate"
              onChange={(e) => {
                const t = e.target.value.trim();
                // A typed isolate has NO neighbourhood box — always clear
                // any box left behind by a Tree Review / QC isolate, or
                // the stale box (a) scopes unassigned to the WRONG tree
                // and (b) forces full-detail streaming somewhere else.
                if (t === '') setFilters({ isolateTreeId: null, isolateBox: null, isolateAnchor: null });
                else setFilters({ isolateTreeId: Math.max(0, parseInt(t, 10) || 0), isolateBox: null, isolateAnchor: null });
              }}
              className="flex-1 min-w-0 mono text-[12px] py-1 px-2 rounded-md"
              style={{
                ...inputStyle,
                border: `1px solid ${isolateActive ? 'color-mix(in oklch, var(--accent) 55%, transparent)' : 'var(--line)'}`,
              }}
            />
            <button
              className="btn !h-7 !px-2.5 text-[12px] shrink-0"
              disabled={tools.activeTreeId <= 0}
              onClick={() => setFilters({ isolateTreeId: tools.activeTreeId, isolateBox: null, isolateAnchor: null })}
              title={`Isolate the active tree${keySuffix(keys['filter.isolate'])}`}
            >
              ← active
            </button>
          </div>
        </Field>

        <Field label="Id range" onOff={range !== null ? () => setFilters({ treeIdRange: null }) : undefined}>
          <div className="flex items-center gap-1.5">
            <NumInput
              value={range ? range[0] : ''}
              placeholder="min"
              onChange={(v) => {
                // Empty min → 0 (open low). Clearing both bounds turns the
                // filter off. Empty max defaults to open-high so "5+" works.
                const max = range ? range[1] : RANGE_MAX;
                if (v === null && (range === null || range[1] >= RANGE_MAX)) { setFilters({ treeIdRange: null }); return; }
                setFilters({ treeIdRange: [v ?? 0, max] });
              }}
            />
            <Dots />
            <NumInput
              value={range && range[1] < RANGE_MAX ? range[1] : ''}
              placeholder="max"
              onChange={(v) => {
                const min = range ? range[0] : 0;
                if (v === null && (range === null || range[0] <= 0)) { setFilters({ treeIdRange: null }); return; }
                setFilters({ treeIdRange: [min, v ?? RANGE_MAX] });
              }}
            />
          </div>
        </Field>
      </Group>

      <Group
        title="Classes"
        sub={filters.hiddenClasses.length > 0 ? 'some hidden' : undefined}
        right={<LinkBtn onClick={() => setFilters({ hiddenClasses: invertCodes(CLASS_DOMAIN_MAX, filters.hiddenClasses) })} title="Swap hidden and shown classes">invert</LinkBtn>}
      >
        <div className="grid grid-cols-2 gap-1">
          {classOptions.map(opt => {
            const hidden = filters.hiddenClasses.includes(opt.code);
            return (
              <HideChip
                key={opt.code}
                hidden={hidden}
                swatch={opt.swatch}
                label={opt.label}
                onClick={(alt) => {
                  // Alt/Option-click solos this code (see soloCodes — hides
                  // every OTHER code across the full 0..255 domain, not
                  // just the chips above); alt-clicking the already-soloed
                  // chip clears the group back to "show everything". A
                  // plain click just toggles this one code as before.
                  if (alt) {
                    setFilters({
                      hiddenClasses: isSoloed(CLASS_DOMAIN_MAX, filters.hiddenClasses, opt.code)
                        ? []
                        : soloCodes(CLASS_DOMAIN_MAX, opt.code),
                    });
                  } else {
                    toggleClass(opt.code);
                  }
                }}
                title={hidden ? `Class ${opt.code} (${opt.label}) hidden — click to show` : `Hide class ${opt.code} (${opt.label}) · ⌥-click shows only it`}
              />
            );
          })}
        </div>
        <Note>Click a class to hide it, again to show it. ⌥-click shows only that one (every other code hidden, unlisted ones too); ⌥-click it again shows all.</Note>
      </Group>

      <Group
        title="Semantic"
        sub="stem, branch, leaf"
        right={<LinkBtn onClick={() => setFilters({ hiddenSemantic: invertCodes(SEMANTIC_DOMAIN_MAX, filters.hiddenSemantic) })} title="Swap hidden and shown labels">invert</LinkBtn>}
      >
        <div className="grid grid-cols-2 gap-1">
          {SEMANTIC_OPTIONS.map(opt => {
            const hidden = filters.hiddenSemantic.includes(opt.code);
            return (
              <HideChip
                key={opt.code}
                hidden={hidden}
                swatch={opt.swatch ?? display.unlabeledColor}
                label={opt.label}
                onClick={(alt) => {
                  // See the Classification chips above: alt-click solos,
                  // alt-click again on the soloed chip clears.
                  if (alt) {
                    setFilters({
                      hiddenSemantic: isSoloed(SEMANTIC_DOMAIN_MAX, filters.hiddenSemantic, opt.code)
                        ? []
                        : soloCodes(SEMANTIC_DOMAIN_MAX, opt.code),
                    });
                  } else {
                    toggleSemantic(opt.code);
                  }
                }}
                title={hidden ? `${opt.label} hidden — click to show` : `Hide ${opt.label} · ⌥-click shows only it`}
              />
            );
          })}
        </div>
        <Note>Hide Unlabelled to see only the labelled wood.</Note>
      </Group>

      {/* Spatial extent — clip the view to an X / Y / Z box in world
          (source-CRS) units. Empty fields are open-ended on that side, so
          "Z 2 … —" keeps everything 2 m and up. Placeholders show the
          dataset's own bounds so the user knows the range to work in. */}
      <Disclosure title="Extent" open={extentOpen} setOpen={setExtentOpen}
        summary={extentOn.length > 0 ? `${extentOn.join(' · ')} set` : 'a box in X, Y, Z: off'}>
        <AxisRange
          label="X (east)"
          range={filters.xRange}
          lo={bbMin?.[0]} hi={bbMax?.[0]}
          onChange={(r) => setFilters({ xRange: r })}
        />
        <AxisRange
          label="Y (north)"
          range={filters.yRange}
          lo={bbMin?.[1]} hi={bbMax?.[1]}
          onChange={(r) => setFilters({ yRange: r })}
        />
        <AxisRange
          label="Z (elev)"
          range={filters.zRange}
          lo={bbMin?.[2]} hi={bbMax?.[2]}
          onChange={(r) => setFilters({ zRange: r })}
        />
        <Note>
          In the dataset&rsquo;s coordinates; an empty field is open on that side. Z is elevation, which cuts a slope at a
          slant: for heights above the ground use the height_above_ground column under More filters. Clouds added to the
          scene in Layers are clipped too while their sync extent is on.
        </Note>
      </Disclosure>

      <Disclosure title="More filters" open={moreOpen} setOpen={setMoreOpen}
        summary={moreOn.length > 0 ? `${moreOn.join(' · ')} on` : 'deadwood, intensity, returns, columns: off'}>
        <Field label="Deadwood">
          <div className="flex flex-col gap-1.5">
            <Check checked={filters.hideStandingDeadwood} onChange={(v) => setFilters({ hideStandingDeadwood: v })}>Hide standing dead</Check>
            <Check checked={filters.hideLayingDeadwood} onChange={(v) => setFilters({ hideLayingDeadwood: v })}>Hide laying dead</Check>
            <Check checked={filters.onlyDeadwood} onChange={(v) => setFilters({ onlyDeadwood: v })}
              title="Only the points labelled in either deadwood column; nothing on a dataset without deadwood columns">
              Only deadwood
            </Check>
          </div>
        </Field>

        <Field label="Intensity" onOff={intensityRange !== null ? () => setFilters({ intensityRange: null }) : undefined}>
          <div className="flex items-center gap-1.5">
            <NumInput
              value={intensityRange ? intensityRange[0] : ''}
              placeholder="min"
              onChange={(v) => {
                // Empty min → 0 (open low). Clearing both bounds turns the
                // filter off, matching the Id-range field above.
                const max = intensityRange ? intensityRange[1] : INTENSITY_MAX;
                if (v === null && (intensityRange === null || intensityRange[1] >= INTENSITY_MAX)) { setFilters({ intensityRange: null }); return; }
                setFilters({ intensityRange: [v ?? 0, max] });
              }}
            />
            <Dots />
            <NumInput
              value={intensityRange && intensityRange[1] < INTENSITY_MAX ? intensityRange[1] : ''}
              placeholder="max"
              onChange={(v) => {
                const min = intensityRange ? intensityRange[0] : 0;
                if (v === null && (intensityRange === null || intensityRange[0] <= 0)) { setFilters({ intensityRange: null }); return; }
                setFilters({ intensityRange: [min, v ?? INTENSITY_MAX] });
              }}
            />
          </div>
          <Note>The raw stored values (0–65535); the useful range depends on the scanner.</Note>
        </Field>

        <Field label="Returns" right={
          <LinkBtn onClick={() => setFilters({ hiddenReturns: invertCodes(RETURN_DOMAIN_MAX, filters.hiddenReturns) })} title="Swap hidden and shown returns">invert</LinkBtn>
        }>
          <div className="grid grid-cols-4 gap-1">
            {RETURN_OPTIONS.map(opt => {
              const hidden = filters.hiddenReturns.includes(opt.code);
              return (
                <HideChip
                  key={opt.code}
                  hidden={hidden}
                  label={opt.label}
                  onClick={(alt) => {
                    // See the Classification chips above: alt-click solos,
                    // alt-click again on the soloed chip clears.
                    if (alt) {
                      setFilters({
                        hiddenReturns: isSoloed(RETURN_DOMAIN_MAX, filters.hiddenReturns, opt.code)
                          ? []
                          : soloCodes(RETURN_DOMAIN_MAX, opt.code),
                      });
                    } else {
                      toggleReturn(opt.code);
                    }
                  }}
                  title={hidden ? `Return ${opt.label} hidden — click to show` : `Hide return ${opt.label} · ⌥-click shows only it`}
                />
              );
            })}
          </div>
          <Note>The return number. Hide 2–7 to keep the first returns (the canopy top), hide 1 to see under it. Many ground-based scans write unset (0) for every point.</Note>
        </Field>

        {/* Only shown when the dataset actually carries extra columns
            (v3 octree imported with LAS Extra-Bytes) — an empty group
            would just be dead chrome on every v1/v2 dataset. */}
        {extras.length > 0 && (
          <Field label="Extra column" onOff={activeExtra && extraRange ? () => setFilters({ extraRange: null }) : undefined}>
            <select
              value={extraRange?.name ?? ''}
              onChange={(e) => {
                const name = e.target.value;
                if (!name) { setFilters({ extraRange: null }); return; }
                const ext = extras.find(x => x.name === name);
                if (ext) setFilters({ extraRange: { name, lo: ext.min, hi: ext.max } });
              }}
              aria-label="Extra column"
              className="w-full mono text-[12px] rounded-md px-2 py-1"
              style={{ background: 'var(--wash-2)', border: '1px solid var(--line)', color: 'var(--text)' }}
            >
              <option value="">— none —</option>
              {extras.map(e => (
                <option key={e.name} value={e.name}>{e.name}</option>
              ))}
            </select>
            {activeExtra && extraRange && (
              <div className="flex flex-col gap-1.5 mt-1.5">
                {activeExtra.max > activeExtra.min && (
                  <DualRangeSlider
                    min={activeExtra.min}
                    max={activeExtra.max}
                    value={[extraRange.lo, extraRange.hi]}
                    onChange={([lo, hi]) => setFilters({ extraRange: { name: activeExtra.name, lo, hi } })}
                  />
                )}
                <div className="flex items-center gap-1.5">
                  <NumInput
                    value={extraRange.lo}
                    placeholder="min"
                    onChange={(v) => setFilters({ extraRange: { name: activeExtra.name, lo: v ?? activeExtra.min, hi: extraRange.hi } })}
                  />
                  <Dots />
                  <NumInput
                    value={extraRange.hi}
                    placeholder="max"
                    onChange={(v) => setFilters({ extraRange: { name: activeExtra.name, lo: extraRange.lo, hi: v ?? activeExtra.max } })}
                  />
                </div>
              </div>
            )}
            <Note>
              Keeps a range of one column. With height_above_ground (Terrain → Add height above ground), 0–2 keeps the
              understorey even on a slope.
            </Note>
          </Field>
        )}
      </Disclosure>

      <Disclosure title="Presets" open={presetsOpen} setOpen={setPresetsOpen}
        summary={selectedPreset || (presets.length > 0 ? `${presets.length} saved` : 'none saved')}>
        <div className="flex items-center gap-1.5">
          <select
            value={selectedPreset}
            onChange={(e) => {
              const name = e.target.value;
              setSelectedPreset(name);
              if (!name) return;
              const preset = presets.find(p => p.name === name);
              if (preset) setFilters(preset.filters);
            }}
            aria-label="Put a saved preset back"
            className="flex-1 min-w-0 text-[12px] rounded-md px-2 py-1"
            style={{ background: 'var(--wash-2)', border: '1px solid var(--line)', color: 'var(--text)', fontFamily: 'inherit' }}
          >
            <option value="">— presets —</option>
            {presets.map(p => (
              <option key={p.name} value={p.name}>{p.name}</option>
            ))}
          </select>
          <button
            className="btn !h-7 !px-2.5 text-[12px] shrink-0"
            disabled={!selectedPreset}
            onClick={async () => {
              if (!selectedPreset) return;
              if (!await confirmDialog(`Delete preset "${selectedPreset}"?`)) return;
              setPresets(prev => prev.filter(p => p.name !== selectedPreset));
              setSelectedPreset('');
            }}
            title="Delete the selected preset"
          >
            Delete
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void savePreset(); }}
            placeholder={selectedPreset || 'Name of the preset'}
            aria-label="Name of the preset"
            spellCheck={false}
            className="flex-1 min-w-0 text-[12px] py-1 px-2 rounded-md outline-none"
            style={inputStyle}
          />
          <button
            className="btn !h-7 !px-2.5 text-[12px] shrink-0"
            disabled={!presetName.trim() && !selectedPreset}
            onClick={() => void savePreset()}
            title="Save the current filters as a named preset"
          >
            Save
          </button>
        </div>
        <Note>
          A preset keeps the general filters — classes, labels, returns, deadwood, the id, intensity, column and X/Y/Z
          ranges — not the isolated tree, the slab or the viewpoint, which belong to one dataset and session.
        </Note>
      </Disclosure>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  background: 'rgba(0,0,0,0.3)',
  border: '1px solid var(--line)',
  color: 'var(--text)',
  outline: 'none',
};

/** A world-coordinate min … max range filter for one spatial axis.
 *  Either bound may be left empty (open-ended on that side); clearing
 *  both turns the axis filter off. Placeholders quote the dataset's own
 *  bounds so the numbers are easy to set. */
function AxisRange({ label, range, lo, hi, onChange }: {
  label: string;
  range: [number, number] | null;
  lo: number | undefined;
  hi: number | undefined;
  onChange: (r: [number, number] | null) => void;
}) {
  const NEG = -1e30, POS = 1e30;
  const active = range !== null;
  const minVal = range && range[0] > NEG ? range[0] : '';
  const maxVal = range && range[1] < POS ? range[1] : '';
  const fmt = (n: number | undefined) => (n === undefined ? '' : (Math.abs(n) >= 1000 ? n.toFixed(0) : n.toFixed(2)));
  // The slider needs finite bounds. When the dataset bbox is known we show
  // it; dragging snaps the open ends to the bounds. Releasing both ends
  // back to the full extent clears the filter (so the slider can turn
  // itself off, matching the "off" link).
  const hasBounds = lo !== undefined && hi !== undefined && (hi as number) > (lo as number);
  const sliderLo = range && range[0] > NEG ? range[0] : (lo ?? 0);
  const sliderHi = range && range[1] < POS ? range[1] : (hi ?? 1);
  const onSlider = (v: [number, number]) => {
    const bl = lo as number, bh = hi as number;
    // Snap-to-edge → open-ended; both at the edges → filter off.
    const atLo = v[0] <= bl + (bh - bl) * 1e-4;
    const atHi = v[1] >= bh - (bh - bl) * 1e-4;
    if (atLo && atHi) { onChange(null); return; }
    onChange([atLo ? NEG : v[0], atHi ? POS : v[1]]);
  };
  return (
    <Field label={label} onOff={active ? () => onChange(null) : undefined}>
      {hasBounds && (
        <div className="mb-1.5">
          <DualRangeSlider
            min={lo as number}
            max={hi as number}
            value={[sliderLo, sliderHi]}
            onChange={onSlider}
          />
        </div>
      )}
      <div className="flex items-center gap-1.5">
        <ExtentInput
          value={minVal}
          placeholder={fmt(lo) || 'min'}
          active={active}
          onChange={(v) => {
            const max = range ? range[1] : POS;
            if (v === null && (range === null || range[1] >= POS)) { onChange(null); return; }
            onChange([v ?? NEG, max]);
          }}
        />
        <Dots />
        <ExtentInput
          value={maxVal}
          placeholder={fmt(hi) || 'max'}
          active={active}
          onChange={(v) => {
            const min = range ? range[0] : NEG;
            if (v === null && (range === null || range[0] <= NEG)) { onChange(null); return; }
            onChange([min, v ?? POS]);
          }}
        />
      </div>
    </Field>
  );
}

function ExtentInput({ value, placeholder, active, onChange }: {
  value: number | '';
  placeholder: string;
  active: boolean;
  onChange: (n: number | null) => void;
}) {
  return (
    <input
      type="number"
      value={value}
      placeholder={placeholder}
      onChange={(e) => {
        const t = e.target.value.trim();
        if (t === '') onChange(null);
        else { const v = parseFloat(t); onChange(Number.isFinite(v) ? v : null); }
      }}
      className="flex-1 min-w-0 mono text-[12px] py-1 px-2 rounded-md"
      style={{
        ...inputStyle,
        border: `1px solid ${active ? 'color-mix(in oklch, var(--accent) 45%, transparent)' : 'var(--line)'}`,
      }}
    />
  );
}

/** A group of filters: a title, what it is about, an action on the right. */
function Group({ title, sub, right, children }: { title: string; sub?: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-md p-2.5 flex flex-col gap-2" style={{ border: '1px solid var(--line)', background: 'var(--wash-1)' }}>
      <div className="flex items-baseline gap-2">
        <span className="text-[12.5px] font-semibold shrink-0" style={{ color: 'var(--text)' }}>{title}</span>
        {sub && <span className="text-[11px] truncate min-w-0" style={{ color: 'var(--text-mute)' }}>{sub}</span>}
        {right && <span className="ml-auto shrink-0">{right}</span>}
      </div>
      {children}
    </div>
  );
}

/** One filter: its name, "off" while it is on, and its controls. */
function Field({ label, onOff, right, children }: { label: string; onOff?: () => void; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-medium" style={{ color: 'var(--text)' }}>{label}</span>
        {onOff ? <LinkBtn onClick={onOff} title={`Switch the ${label.toLowerCase()} filter off`}>off</LinkBtn> : right}
      </div>
      {children}
    </div>
  );
}

/** A chip that hides a code when clicked (⌥-click: only it shows). */
function HideChip({ hidden, swatch, label, title, onClick }: {
  hidden: boolean; swatch?: string; label: string; title: string; onClick: (alt: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => onClick(e.altKey)}
      aria-pressed={hidden}
      className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11.5px] min-w-0 transition-all ${swatch ? '' : 'justify-center'}`}
      style={{
        border: `1px solid ${hidden ? 'color-mix(in oklch, var(--danger, #e0506b) 60%, transparent)' : 'var(--line)'}`,
        background: hidden ? 'rgba(224,80,107,0.10)' : 'transparent',
        color: hidden ? 'var(--text-mute)' : 'var(--text-dim)',
        textDecoration: hidden ? 'line-through' : 'none',
      }}
      title={title}
    >
      {swatch && (
        <span className="shrink-0" style={{
          width: 10, height: 10, borderRadius: 2, background: swatch,
          boxShadow: '0 0 0 1px rgba(255,255,255,0.12)',
          opacity: hidden ? 0.4 : 1,
        }} />
      )}
      <span className="truncate">{label}</span>
    </button>
  );
}

function Dots() {
  return <span className="text-[11px] shrink-0" style={{ color: 'var(--text-mute)' }}>…</span>;
}

function NumInput({ value, placeholder, onChange }: {
  value: number | '';
  placeholder: string;
  onChange: (n: number | null) => void;
}) {
  return (
    <input
      type="number"
      value={value}
      placeholder={placeholder}
      onChange={(e) => {
        const t = e.target.value.trim();
        if (t === '') onChange(null);
        else onChange(parseInt(t, 10) || 0);
      }}
      className="flex-1 min-w-0 mono text-[12px] py-1 px-2 rounded-md"
      style={inputStyle}
    />
  );
}
