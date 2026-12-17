import { describe, it, expect } from 'vitest';
import { StaleStemModels } from './StaleStemModels';

/** A qsm.json written before 0.2.0 still holds the models whose
 *  breast-height diameter is no stem's; the panels showing volumes say
 *  so, and say nothing for one written since (or none at all). */
describe('the note on stem models made before the rule', () => {
  it('shows for models that were not judged', () => {
    expect(StaleStemModels({ qsm: { stemsJudged: false } })).not.toBeNull();
  });
  it('stays away otherwise', () => {
    expect(StaleStemModels({ qsm: { stemsJudged: true } })).toBeNull();
    expect(StaleStemModels({ qsm: {} })).toBeNull();
    expect(StaleStemModels({ qsm: null })).toBeNull();
  });
});
