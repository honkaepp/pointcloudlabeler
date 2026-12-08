import { describe, expect, it } from 'vitest';
import { subsetClassKeepList, subsetClassOptions } from './SubsetPanel';

describe('Subset class filter', () => {
  it('sends no constraint when nothing is dropped', () => {
    expect(subsetClassKeepList([])).toBeUndefined();
  });

  it('drops exactly the unticked class and keeps every other one, class 1 and unlisted ones too', () => {
    const keep = subsetClassKeepList([7]);
    expect(keep).toBeDefined();
    expect(keep).not.toContain(7);
    expect(keep).toContain(1);
    expect(keep).toContain(2);
    expect(keep).toContain(20);
    expect(keep).toContain(255);
    expect(keep!.length).toBe(255);
  });

  it('offers a chip for class 1, which the Filters list leaves out', () => {
    expect(subsetClassOptions(undefined).some(o => o.code === 1)).toBe(true);
    expect(subsetClassOptions({ 1: 'Unsorted' }).find(o => o.code === 1)?.label).toBe('Unsorted');
  });
});
