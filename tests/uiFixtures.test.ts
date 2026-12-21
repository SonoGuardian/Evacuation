import { describe, expect, it } from 'vitest';
import { RUN_FIXTURES } from '../src/ui/dev/runFixtures';

describe('dev preview run fixtures', () => {
  const expected: Record<keyof typeof RUN_FIXTURES, string> = {
    runMap: 'map',
    briefing: 'briefing',
    result: 'result',
    camp: 'camp',
    cache: 'cache',
    'runEnd-won': 'won',
    'runEnd-lost': 'lost',
  };
  for (const [name, phase] of Object.entries(expected)) {
    it(`${name} reaches phase ${phase}`, () => {
      expect(RUN_FIXTURES[name as keyof typeof RUN_FIXTURES]().phase).toBe(phase);
    });
  }
  it('won fixture has a fallen soldier, lost fixture has none alive', () => {
    expect(RUN_FIXTURES['runEnd-won']().fallen.length).toBe(1);
    expect(RUN_FIXTURES['runEnd-lost']().roster.length).toBe(0);
  });
});
