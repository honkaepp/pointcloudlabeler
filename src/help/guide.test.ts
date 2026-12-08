// docs/USER-GUIDE.md is the user guide the application shows, written out
// for GitHub. When a topic changes, `npm run docs:guide` rewrites it; a
// guide left behind fails here.

import { describe, it, expect } from 'vitest';
import { renderGuide } from './guide';
import { ALL_TOPICS } from './topics';

describe('docs/USER-GUIDE.md', () => {
  it('is the in-app guide, word for word', async () => {
    await expect(renderGuide(ALL_TOPICS)).toMatchFileSnapshot('../../docs/USER-GUIDE.md');
  });
});
