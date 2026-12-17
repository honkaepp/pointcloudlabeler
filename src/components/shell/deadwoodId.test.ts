import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { deadwoodAssignId } from './deadwoodId';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the deadwood id an Assign gives', () => {
  it('is never 0, the id that means no deadwood', () => {
    expect(deadwoodAssignId(0)).toBe(1);
    expect(deadwoodAssignId(-3)).toBe(1);
    expect(deadwoodAssignId(Number.NaN)).toBe(1);
    expect(deadwoodAssignId(4)).toBe(4);
    expect(deadwoodAssignId(4.7)).toBe(4);
  });

  it('is the same from the panel button and from the assign key', () => {
    const panel = read('./ToolsPanel.tsx');
    const shell = read('./EditorShell.tsx');
    expect(panel).toContain('assign(deadwoodAssignId(activeId))');
    expect(shell).toContain('standingDeadwood: deadwoodAssignId(tools.activeStandingId)');
    expect(shell).toContain('layingDeadwood: deadwoodAssignId(tools.activeLayingId)');
    // …and the active id cannot be set to 0 in the panel
    expect(panel).toContain('activeStandingId: deadwoodAssignId(n)');
    expect(panel).toContain('activeLayingId: deadwoodAssignId(n)');
  });
});
