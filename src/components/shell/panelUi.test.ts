import { describe, expect, it } from 'vitest';
import { changedSummary } from './panelUi';

describe('the line beside More options', () => {
  const d = { a: 1, b: 0.5, c: true };
  it('says when everything is at its default', () => {
    expect(changedSummary({ ...d }, d, { a: 'cell', b: 'radius' })).toBe('as recommended');
  });
  it('names what was changed, with its unit', () => {
    expect(changedSummary({ ...d, b: 0.7 }, d, { a: 'cell', b: 'radius' }, { b: 'm' })).toBe('radius 0.7 m');
  });
  it('leaves out settings it was not told to summarise', () => {
    expect(changedSummary({ ...d, c: false }, d, { a: 'cell' })).toBe('as recommended');
  });
});
