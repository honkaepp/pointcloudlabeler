// The welcome tour: six slides the first time PointCloudLabeler opens —
// what it is for, where the data goes, the editor, trees, measuring, and
// where help is. Shown once (helpStore.tourSeen), again from Help → Take
// the Tour or the command palette. The editor tour (EditorTour.tsx)
// follows the first time a cloud is open, unless the last slide's box is
// unticked.

import { useEffect, useState, type ReactNode } from 'react';
import HelpMarkdown from '../help/HelpMarkdown';
import { markTourSeen, openHelp } from '../help/helpStore';
import { DEMO_DOI } from '../help/links';

/** Whether the editor tour may start by itself (the last slide's box). */
export const EDITOR_TOUR_AUTO_KEY = 'pointcloudlabeler-tour-editor-auto';

export function editorTourAuto(): boolean {
  try { return localStorage.getItem(EDITOR_TOUR_AUTO_KEY) !== '0'; } catch { return false; }
}

interface Slide { title: string; art: ReactNode; text: string; help?: { label: string; topic: string } }

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

function Art({ children }: { children: ReactNode }) {
  return (
    <svg width="132" height="96" viewBox="0 0 132 96" style={{ color: 'var(--accent)' }} aria-hidden>
      {children}
    </svg>
  );
}

/** The first slide's tree as a small point cloud: an even (R2 low-
 *  discrepancy) scatter inside the crown's outline, the stem and the
 *  ground under it. */
const TREE_DOTS: [number, number, number][] = (() => {
  const crown: [number, number][] = [[66, 8], [44, 46], [56, 46], [38, 74], [94, 74], [76, 46], [88, 46]];
  const inside = (x: number, y: number) => {
    let c = false;
    for (let i = 0, j = crown.length - 1; i < crown.length; j = i++) {
      const [xi, yi] = crown[i]; const [xj, yj] = crown[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const a1 = 0.7548776662, a2 = 0.5698402910;
  const dots: [number, number, number][] = [];
  for (let n = 1; n <= 260; n++) {
    const u = (0.5 + a1 * n) % 1, v = (0.5 + a2 * n) % 1;
    const x = 38 + u * 56, y = 8 + v * 66;
    if (inside(x, y)) dots.push([x, y, 0.45 + 0.5 * (1 - v)]);
  }
  for (let n = 0; n < 7; n++) dots.push([66 + (n % 2 ? 1.2 : -1.2), 76 + n * 2, 0.8]);
  const hash = (n: number) => { const h = Math.sin(n * 12.9898) * 43758.5453; return h - Math.floor(h); };
  for (let n = 1; n <= 34; n++) dots.push([16 + ((0.5 + 0.6180339887 * n) % 1) * 100, 87 + hash(n) * 6, 0.5]);
  return dots;
})();

export const SLIDES: Slide[] = [
  {
    title: 'Welcome to PointCloudLabeler',
    art: (
      <Art>
        <path d="M66 8 L44 46 H56 L38 74 H94 L76 46 H88 Z" {...stroke} opacity="0.35" />
        {TREE_DOTS.map(([x, y, o], i) => <circle key={i} cx={x} cy={y} r="1.15" fill="currentColor" opacity={o} />)}
      </Art>
    ),
    text: `Tree-level work on laser-scanned forest plots: from a point cloud to **segmented, reviewed trees** and their **metrics** — DBH, height, stem volume, biomass — with every edit in your hands.

Everything runs on this computer. Nothing is uploaded, and no account or network is needed.`,
  },
  {
    title: 'Open your data — a project is made for it',
    art: (
      <Art>
        <rect x="22" y="22" width="52" height="56" rx="4" {...stroke} />
        <path d="M34 36 H62 M34 46 H62 M34 56 H52" {...stroke} />
        <path d="M84 50 H112 M100 38 L112 50 L100 62" {...stroke} />
      </Art>
    ),
    text: `Drop a point cloud anywhere on the window, or use **Open data…**: LAS, LAZ, E57, PLY and text (XYZ / CSV / TXT), a folder of tiles or a .zip of clouds. A PTX goes to the **Data** tab.

A **project** is a folder: your clouds (converted once into a fast streaming octree), your edits, and a database of trees and plots. With no project open, one is made for the data, named after it.`,
    help: { label: 'Opening data', topic: 'opening-data' },
  },
  {
    title: 'The editor',
    art: (
      <Art>
        <rect x="10" y="12" width="112" height="72" rx="5" {...stroke} />
        <path d="M30 12 V84" {...stroke} />
        {[24, 34, 44, 54, 64].map((y) => <rect key={y} x="15" y={y} width="10" height="6" rx="1.5" fill="currentColor" opacity="0.55" />)}
        <rect x="38" y="20" width="30" height="26" rx="3" {...stroke} />
        <path d="M86 70 Q98 40 110 70" {...stroke} />
      </Art>
    ),
    text: `The cloud fills the view. The bar on the left opens the **panels**, grouped by what they are for — View, Edit, Measure, Analyse, Compare. Panels float: drag them by the title, fold them, close them.

**Left-drag** rotates, **right-drag** pans, the **wheel** zooms. [[mode.toggle]] switches between moving the camera and editing (selecting points).`,
    help: { label: 'The editor window', topic: 'editor-layout' },
  },
  {
    title: 'Trees: segment, then review',
    art: (
      <Art>
        {[[34, '#e0506b'], [66, 'currentColor'], [98, '#e6c068']].map(([x, c]) => (
          <g key={String(x)} style={{ color: c as string }}>
            <path d={`M${x} 18 L${Number(x) - 14} 60 H${Number(x) + 14} Z`} {...stroke} />
            <path d={`M${x} 60 V80`} {...stroke} />
          </g>
        ))}
      </Art>
    ),
    text: `**Auto-segment** finds the trees — the forest pass grows each tree from its stem; CHM watershed works from the canopy. Then **Tree review** walks them one by one, the suspect ones first, so you fix what the algorithm got wrong: lasso points, give them a tree id with [[edit.assign]], undo with [[edit.undo]], save with [[file.save]].`,
    help: { label: 'Segmenting a plot', topic: 'workflow-segment-plot' },
  },
  {
    title: 'Measure, analyse, report',
    art: (
      <Art>
        <path d="M20 80 H112" {...stroke} />
        {[[30, 40], [52, 58], [74, 30], [96, 50]].map(([x, h]) => <rect key={x} x={x} y={80 - h} width="14" height={h} rx="2" fill="currentColor" opacity="0.5" />)}
        <circle cx="104" cy="22" r="10" {...stroke} />
        <path d="M94 22 H114" {...stroke} />
      </Art>
    ),
    text: `Caliper a stem at DBH or any height, measure branches by hand, draw sections and contours (**Measure** group). The **Metrics** tab gives every tree's DBH, height, crown, stem volume (QSM) and biomass with their uncertainty; **Inventory** summarises the trees of a dataset, and **Report** writes it up.`,
    help: { label: 'Measuring', topic: 'workflow-measure-trees' },
  },
  {
    title: 'Help is always one key away',
    art: (
      <Art>
        <circle cx="66" cy="48" r="30" {...stroke} />
        <path d="M56 40 Q56 30 66 30 Q76 30 76 40 Q76 47 66 50 V56" {...stroke} />
        <circle cx="66" cy="64" r="1.8" fill="currentColor" />
      </Art>
    ),
    text: `[[help.open]] opens the **user guide** — every panel and workflow, searchable. The **?** in a panel's title bar opens that panel's page. [[view.palette]] finds any command by name.

Want something to try it on? A demo plot is on Zenodo: [${DEMO_DOI}](${DEMO_DOI}).`,
    help: { label: 'Your first plot, step by step', topic: 'first-steps' },
  },
];

export default function WelcomeTour({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [editorToo, setEditorToo] = useState(editorTourAuto);
  const last = i === SLIDES.length - 1;
  const finish = () => {
    markTourSeen('welcome');
    try { localStorage.setItem(EDITOR_TOUR_AUTO_KEY, editorToo ? '1' : '0'); } catch { /* storage unavailable */ }
    onDone();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (e.key === 'ArrowRight') setI((n) => Math.min(SLIDES.length - 1, n + 1));
      else if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorToo]);
  const s = SLIDES[i];
  return (
    <div className="fixed inset-0 flex items-center justify-center" style={{ zIndex: 96, background: 'rgba(4,8,6,0.6)', backdropFilter: 'blur(3px)' }}>
      <div role="dialog" aria-label="Welcome tour" className="rounded-xl flex flex-col overflow-hidden"
        style={{ width: 'min(620px, 92vw)', background: 'var(--panel-solid)', border: '1px solid var(--line)', boxShadow: '0 24px 80px rgba(0,0,0,0.55)' }}>
        <div className="flex items-center justify-center py-6" style={{ background: 'var(--wash-1)', borderBottom: '1px solid var(--line)' }}>{s.art}</div>
        <div className="px-7 pt-5 pb-3 flex flex-col gap-3" style={{ minHeight: 230 }}>
          <div className="mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-mute)' }}>{i + 1} / {SLIDES.length}</div>
          <h2 className="text-[19px] font-semibold" style={{ color: 'var(--text)' }}>{s.title}</h2>
          <HelpMarkdown body={s.text} onTopic={(id) => { finish(); openHelp(id); }} />
          {s.help && (
            <button type="button" className="self-start mono text-[10.5px] underline underline-offset-2" style={{ color: 'var(--accent)', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
              onClick={() => { finish(); openHelp(s.help!.topic); }}>
              Read more: {s.help.label} →
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 px-7 py-3.5" style={{ borderTop: '1px solid var(--line)' }}>
          <div className="flex gap-1.5">
            {SLIDES.map((_, n) => (
              <button key={n} type="button" aria-label={`Slide ${n + 1}`} onClick={() => setI(n)}
                style={{ width: n === i ? 18 : 7, height: 7, borderRadius: 4, background: n === i ? 'var(--accent)' : 'var(--line-strong)', border: 'none', transition: 'width 0.2s' }} />
            ))}
          </div>
          <span className="flex-1" />
          {last && (
            <label className="flex items-center gap-1.5 mono text-[10.5px] mr-2" style={{ color: 'var(--text-dim)' }}>
              <input type="checkbox" checked={editorToo} onChange={(e) => setEditorToo(e.target.checked)} />
              Show me round the editor when I open a cloud
            </label>
          )}
          {!last && <button type="button" className="btn !h-8 mono text-[11px]" onClick={finish}>Skip</button>}
          {i > 0 && <button type="button" className="btn !h-8 mono text-[11px]" onClick={() => setI(i - 1)}>Back</button>}
          <button type="button" className="btn btn-primary !h-8 !px-4 mono text-[11px]" onClick={() => (last ? finish() : setI(i + 1))}>
            {last ? 'Start' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
