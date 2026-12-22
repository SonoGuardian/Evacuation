import { describe, expect, it } from 'vitest';
import { FOG } from '../src/data/visuals';
import { fogAlpha } from '../src/render/fogMath';

describe('fog levels', () => {
  it('is clear when visible, ~55% when remembered and ~92% when never seen', () => {
    expect(fogAlpha(1, 1)).toBe(0);
    expect(fogAlpha(1, 0)).toBe(0);
    expect(fogAlpha(0, 1)).toBe(Math.round(FOG.remembered * 255));
    expect(fogAlpha(0, 0)).toBe(Math.round(FOG.unseen * 255));
    expect(fogAlpha(0, 1, true)).toBeLessThan(fogAlpha(0, 1));
    expect(fogAlpha(0, 0)).toBeGreaterThan(fogAlpha(0, 1));
  });
});
