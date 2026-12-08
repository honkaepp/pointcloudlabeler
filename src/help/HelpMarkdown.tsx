// A topic's body, drawn. Links to other topics navigate inside the Help
// centre; a web address is shown with a Copy button (the application
// does not open a browser), and a [[shortcut]] is drawn with the user's
// own binding, so the guide never names a key the user has changed.

import { useState, type ReactNode } from 'react';
import { parseBlocks, type Inline } from './markdown';
import { formatChord, useKeybindings, type KeyActionId } from '../state/keybindings';

function CopyLink({ href, children }: { href: string; children: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(href).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {});
  };
  return (
    <span className="inline-flex items-baseline gap-1">
      <span style={{ color: 'var(--accent)' }} title={href}>{children}</span>
      <button type="button" onClick={copy} className="mono text-[9px] px-1 rounded-sm"
        style={{ border: '1px solid var(--line)', color: copied ? 'var(--accent)' : 'var(--text-mute)' }}
        title={`Copy ${href}`}>
        {copied ? 'copied' : 'copy link'}
      </button>
    </span>
  );
}

export default function HelpMarkdown({ body, onTopic }: { body: string; onTopic: (id: string) => void }) {
  const bindings = useKeybindings();
  const inline = (c: Inline[], key = ''): ReactNode[] => c.map((n, i) => {
    const k = `${key}${i}`;
    switch (n.t) {
      case 'text': return <span key={k}>{n.v}</span>;
      case 'bold': return <strong key={k} style={{ color: 'var(--text)' }}>{inline(n.c, k)}</strong>;
      case 'italic': return <em key={k}>{inline(n.c, k)}</em>;
      case 'code': return <code key={k} className="mono text-[11px] px-1 rounded-sm" style={{ background: 'var(--wash-2)', color: 'var(--text)' }}>{n.v}</code>;
      case 'key': {
        const chord = (bindings as Record<string, string>)[n.action as KeyActionId];
        return <span key={k} className="kbd">{chord ? formatChord(chord) : 'unbound'}</span>;
      }
      case 'link':
        if (n.href.startsWith('help:')) {
          const id = n.href.slice(5);
          return (
            <button key={k} type="button" onClick={() => onTopic(id)} className="underline underline-offset-2"
              style={{ color: 'var(--accent)', background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit' }}>
              {inline(n.c, k)}
            </button>
          );
        }
        return <CopyLink key={k} href={n.href}>{inline(n.c, k)}</CopyLink>;
    }
  });
  return (
    <div className="flex flex-col gap-2.5 text-[12.5px]" style={{ color: 'var(--text-dim)', lineHeight: 1.6 }}>
      {parseBlocks(body).map((b, i) => {
        switch (b.t) {
          case 'h':
            return b.level === 2
              ? <h3 key={i} className="text-[14px] font-semibold mt-2" style={{ color: 'var(--text)' }}>{inline(b.c, `h${i}`)}</h3>
              : <h4 key={i} className="text-[12.5px] font-semibold mt-1" style={{ color: 'var(--text)' }}>{inline(b.c, `h${i}`)}</h4>;
          case 'p': return <p key={i}>{inline(b.c, `p${i}`)}</p>;
          case 'tip':
            return (
              <div key={i} className="rounded-md px-3 py-2" style={{ background: 'color-mix(in oklch, var(--accent) 9%, transparent)', borderLeft: '3px solid var(--accent)' }}>
                {inline(b.c, `t${i}`)}
              </div>
            );
          case 'ul': return <ul key={i} className="list-disc pl-5 flex flex-col gap-1">{b.items.map((it, j) => <li key={j}>{inline(it, `u${i}-${j}-`)}</li>)}</ul>;
          case 'ol': return <ol key={i} className="list-decimal pl-5 flex flex-col gap-1">{b.items.map((it, j) => <li key={j}>{inline(it, `o${i}-${j}-`)}</li>)}</ol>;
          case 'table':
            return (
              <div key={i} className="overflow-x-auto">
                <table className="text-[11.5px] border-collapse w-full">
                  <thead>
                    <tr>{b.head.map((c, j) => <th key={j} className="text-left px-2 py-1 font-semibold" style={{ color: 'var(--text)', borderBottom: '1px solid var(--line)' }}>{inline(c, `th${i}-${j}-`)}</th>)}</tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>{r.map((c, k) => <td key={k} className="px-2 py-1 align-top" style={{ borderBottom: '1px solid var(--line)' }}>{inline(c, `td${i}-${j}-${k}-`)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}
