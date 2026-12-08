// The Help centre: the user guide inside the application. Chapters and
// a search on the left, the topic on the right; links between topics,
// Back, and for a panel's topic a button that opens the panel. Offline:
// everything is in the program (topics.ts), nothing is fetched.

import { useEffect, useMemo, useRef, useState } from 'react';
import { HELP_GROUPS, type HelpTopic } from './types';
import { ALL_TOPICS, searchTopics, topicById } from './topics';
import HelpMarkdown from './HelpMarkdown';
import { closeHelp, startTour } from './helpStore';
import { GUIDE_URL } from './links';
import { formatChord, useKeybindings } from '../state/keybindings';

/** Ask the editor to show a panel (EditorShell listens). */
export const OPEN_PANEL_EVENT = 'pointcloudlabeler:open-panel';

function editorOpen(): boolean {
  return typeof document !== 'undefined' && !!document.querySelector('[data-tour="activity-bar"]');
}


export default function HelpCenter({ initialTopic }: { initialTopic: string | null }) {
  const [topicId, setTopicId] = useState<string | null>(initialTopic);
  const [history, setHistory] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => {
    const t = topicById(initialTopic);
    return new Set(t ? [t.group] : ['start']);
  });
  const bodyRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const bindings = useKeybindings();

  useEffect(() => { setTopicId(initialTopic); setHistory([]); }, [initialTopic]);
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [topicId]);

  const go = (id: string | null) => {
    if (id === topicId) return;
    if (topicId) setHistory((h) => [...h, topicId]);
    setTopicId(id);
    const t = topicById(id);
    if (t) setOpenGroups((g) => new Set(g).add(t.group));
  };
  const back = () => {
    setHistory((h) => {
      const prev = h[h.length - 1];
      setTopicId(prev ?? null);
      return h.slice(0, -1);
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeHelp(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const hits = useMemo(() => searchTopics(query), [query]);
  const topic = topicById(topicId);

  return (
    <div className="fixed inset-0 flex items-center justify-center" style={{ zIndex: 95, background: 'rgba(4,8,6,0.55)', backdropFilter: 'blur(2px)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) closeHelp(); }}>
      <div role="dialog" aria-label="User guide" className="rounded-xl flex overflow-hidden"
        style={{ width: 'min(1040px, 94vw)', height: 'min(760px, 88vh)', background: 'var(--panel-solid)', border: '1px solid var(--line)', boxShadow: '0 24px 80px rgba(0,0,0,0.55)' }}>
        {/* chapters and search */}
        <div className="flex flex-col shrink-0" style={{ width: 270, borderRight: '1px solid var(--line)', background: 'var(--wash-1)' }}>
          <div className="px-4 pt-4 pb-3 flex flex-col gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-semibold" style={{ color: 'var(--text)' }}>User guide</span>
              <span className="mono text-[10px]" style={{ color: 'var(--text-mute)' }}>{ALL_TOPICS.length} topics</span>
            </div>
            <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the guide…"
              className="mono text-[11.5px] rounded-md px-2.5 py-1.5" autoFocus
              style={{ background: 'var(--wash-2)', border: '1px solid var(--line)', color: 'var(--text)' }} />
          </div>
          <nav className="flex-1 min-h-0 overflow-y-auto scroll-thin px-2 pb-3">
            {query.trim() ? (
              hits.length === 0
                ? <div className="mono text-[10.5px] px-2 py-2" style={{ color: 'var(--text-mute)' }}>Nothing found for “{query}”.</div>
                : hits.map((h) => (
                  <button key={h.topic.id} type="button" onClick={() => go(h.topic.id)} className="w-full text-left rounded-md px-2 py-1.5 flex flex-col"
                    style={{ background: h.topic.id === topicId ? 'var(--wash-2)' : 'transparent' }}>
                    <span className="text-[12px]" style={{ color: 'var(--text)' }}>{h.topic.title}</span>
                    <span className="mono text-[9.5px] truncate" style={{ color: 'var(--text-mute)' }}>{h.excerpt}</span>
                  </button>
                ))
            ) : (
              <>
                <button type="button" onClick={() => go(null)} className="w-full text-left rounded-md px-2 py-1.5 text-[12px]"
                  style={{ color: topicId === null ? 'var(--accent)' : 'var(--text-dim)', background: topicId === null ? 'var(--wash-2)' : 'transparent' }}>
                  Start here
                </button>
                {HELP_GROUPS.map((g) => {
                  const ts = ALL_TOPICS.filter((t) => t.group === g.id);
                  if (ts.length === 0) return null;
                  const open = openGroups.has(g.id);
                  return (
                    <div key={g.id} className="mt-1">
                      <button type="button" className="w-full text-left px-2 py-1 mono text-[10px] uppercase tracking-wider flex items-center gap-1.5"
                        style={{ color: 'var(--text-mute)' }}
                        onClick={() => setOpenGroups((s) => { const n = new Set(s); if (n.has(g.id)) n.delete(g.id); else n.add(g.id); return n; })}>
                        <span>{open ? '▾' : '▸'}</span>{g.title}<span className="ml-auto">{ts.length}</span>
                      </button>
                      {open && ts.map((t) => (
                        <button key={t.id} type="button" onClick={() => go(t.id)} className="w-full text-left rounded-md pl-6 pr-2 py-1 text-[12px]"
                          style={{ color: t.id === topicId ? 'var(--accent)' : 'var(--text-dim)', background: t.id === topicId ? 'var(--wash-2)' : 'transparent' }}>
                          {t.title}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </>
            )}
          </nav>
          <div className="px-4 py-2.5 mono text-[9.5px] flex flex-col gap-1" style={{ borderTop: '1px solid var(--line)', color: 'var(--text-mute)' }}>
            <span>{formatChord(bindings['help.open'])} opens this guide · Esc closes</span>
            <span>The ? in a panel's title bar opens its page.</span>
          </div>
        </div>

        {/* the topic */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex items-center gap-2 px-5 py-2.5" style={{ borderBottom: '1px solid var(--line)' }}>
            <button type="button" onClick={back} disabled={history.length === 0} className="btn !h-7 mono text-[10.5px] disabled:opacity-40 disabled:cursor-default" title="Back">← Back</button>
            <span className="flex-1" />
            {topic?.panel && editorOpen() && (
              <button type="button" className="btn !h-7 mono text-[10.5px]" title="Show this panel in the editor"
                onClick={() => { window.dispatchEvent(new CustomEvent(OPEN_PANEL_EVENT, { detail: topic.panel })); closeHelp(); }}>
                Open the panel
              </button>
            )}
            <button type="button" onClick={closeHelp} className="btn !h-7 mono text-[10.5px]" title="Close (Esc)">Close</button>
          </div>
          <div ref={bodyRef} className="flex-1 min-h-0 overflow-y-auto scroll-thin px-7 py-5">
            {topic ? <TopicView topic={topic} onTopic={go} /> : <StartPage onTopic={go} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function TopicView({ topic, onTopic }: { topic: HelpTopic; onTopic: (id: string) => void }) {
  const group = HELP_GROUPS.find((g) => g.id === topic.group);
  const related = (topic.related ?? []).map((id) => topicById(id)).filter((t): t is HelpTopic => !!t);
  return (
    <article className="flex flex-col gap-3" style={{ maxWidth: 720 }}>
      <div className="flex flex-col gap-1">
        <span className="mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-mute)' }}>{group?.title}</span>
        <h2 className="text-[20px] font-semibold" style={{ color: 'var(--text)' }}>{topic.title}</h2>
        <p className="text-[13px]" style={{ color: 'var(--text-dim)' }}>{topic.summary}</p>
      </div>
      <HelpMarkdown body={topic.body} onTopic={onTopic} />
      {related.length > 0 && (
        <div className="mt-3 pt-3 flex flex-wrap gap-1.5 items-center" style={{ borderTop: '1px solid var(--line)' }}>
          <span className="mono text-[10px] mr-1" style={{ color: 'var(--text-mute)' }}>SEE ALSO</span>
          {related.map((r) => (
            <button key={r.id} type="button" onClick={() => onTopic(r.id)} className="chip" style={{ cursor: 'pointer' }}>{r.title}</button>
          ))}
        </div>
      )}
    </article>
  );
}

function StartPage({ onTopic }: { onTopic: (id: string) => void }) {
  const start = ALL_TOPICS.filter((t) => t.group === 'start');
  const workflows = ALL_TOPICS.filter((t) => t.group === 'workflows');
  const Card = ({ t }: { t: HelpTopic }) => (
    <button type="button" onClick={() => onTopic(t.id)} className="text-left rounded-lg px-3 py-2.5 flex flex-col gap-1 transition-all"
      style={{ border: '1px solid var(--line)', background: 'var(--wash-1)' }}>
      <span className="text-[12.5px] font-semibold" style={{ color: 'var(--text)' }}>{t.title}</span>
      <span className="text-[11px]" style={{ color: 'var(--text-mute)', lineHeight: 1.45 }}>{t.summary}</span>
    </button>
  );
  return (
    <div className="flex flex-col gap-5" style={{ maxWidth: 760 }}>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[20px] font-semibold" style={{ color: 'var(--text)' }}>Welcome to the user guide</h2>
        <p className="text-[13px]" style={{ color: 'var(--text-dim)', lineHeight: 1.6 }}>
          Everything PointCloudLabeler does, panel by panel, and the workflows that use them. Search on the left,
          or start below. The same guide is on GitHub as <code className="mono text-[11px]">docs/USER-GUIDE.md</code>.
        </p>
        <div className="flex gap-2 mt-1">
          <button type="button" className="btn btn-primary !h-8 mono text-[11px]" onClick={() => startTour('welcome')}>Take the welcome tour</button>
          <button type="button" className="btn !h-8 mono text-[11px] disabled:opacity-40 disabled:cursor-default" disabled={!editorOpen()}
            title={editorOpen() ? 'A guided walk round the editor' : 'Open a point cloud first'}
            onClick={() => startTour('editor')}>Tour the editor</button>
          <button type="button" className="btn !h-8 mono text-[11px]" title={GUIDE_URL}
            onClick={() => void navigator.clipboard?.writeText(GUIDE_URL).catch(() => {})}>Copy the guide's web address</button>
        </div>
      </div>
      {start.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="mono text-[10.5px] uppercase tracking-wider" style={{ color: 'var(--text-mute)' }}>Getting started</h3>
          <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>{start.map((t) => <Card key={t.id} t={t} />)}</div>
        </section>
      )}
      {workflows.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="mono text-[10.5px] uppercase tracking-wider" style={{ color: 'var(--text-mute)' }}>Workflows, step by step</h3>
          <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>{workflows.map((t) => <Card key={t.id} t={t} />)}</div>
        </section>
      )}
    </div>
  );
}
