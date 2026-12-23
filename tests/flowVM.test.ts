import { describe, expect, it } from 'vitest';
import { flowSteps } from '../src/ui/viewmodels/flowVM';

const view = (cur: Parameters<typeof flowSteps>[0]) => flowSteps(cur).map((s) => `${s.id}:${s.state}${s.canGo ? '+' : ''}`).join(' ');

describe('expedition stepper (15a)', () => {
  it('Prepare: Squad and Loadout reach each other, Map and Briefing are ahead', () => {
    expect(view('squad')).toBe('squad:current loadout:todo+ map:todo briefing:todo');
    expect(view('loadout')).toBe('squad:done+ loadout:current map:todo briefing:todo');
  });
  it('Run: the expedition is committed, only Briefing -> Map goes back', () => {
    expect(view('map')).toBe('squad:done loadout:done map:current briefing:todo');
    expect(view('briefing')).toBe('squad:done loadout:done map:done+ briefing:current');
  });
});
