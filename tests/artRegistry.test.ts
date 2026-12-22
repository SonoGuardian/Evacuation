import { describe, expect, it } from 'vitest';
import { ART_PACKS } from '../src/data/art';
import { BUILDING_ART, buildingArt } from '../src/data/art/buildings';
import { ART_KIND_IDS, ART_KINDS, artKind } from '../src/data/art/kinds';
import { CONTAINER_ART, PROP_ART, propHeight } from '../src/data/art/props';
import { findSprite, spriteKeys } from '../src/data/art/types';
import { BLUEPRINTS } from '../src/data/buildings';
import { CONTAINER_KINDS } from '../src/data/containers';
import { MARKERS } from '../src/data/visuals';
import { DRAWERS } from '../src/render/art/draw';
import { hash2, pick, rng } from '../src/render/art/hash';
import { artCoverage } from '../src/render/art/coverage';
import { mockCtx } from './artMock';

describe('art registry', () => {
  it('has a procedural drawer for every kind, which paints every variant and state without throwing', () => {
    for (const kind of ART_KIND_IDS) {
      expect(DRAWERS[kind], kind).toBeTypeOf('function');
      const def = artKind(kind);
      for (let v = 0; v < Math.max(1, def.variants); v++) {
        for (const state of def.states) {
          const { ctx, calls } = mockCtx();
          DRAWERS[kind](ctx, { w: def.size.w, h: def.size.h, variant: v, state, seed: 7 });
          expect(calls.count, `${kind}:${v}:${state} draws something`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('draws different states differently (doors, containers, vehicles)', () => {
    for (const kind of ART_KIND_IDS) {
      const def = artKind(kind);
      if (def.states.length < 2) continue;
      const traces = def.states.map((state) => {
        const { ctx, calls } = mockCtx();
        DRAWERS[kind](ctx, { w: def.size.w, h: def.size.h, variant: 0, state, seed: 7 });
        return calls.trace.join('|');
      });
      expect(new Set(traces).size, kind).toBe(def.states.length);
    }
  });

  it('maps every blueprint to floor, roof, glyph and furniture art that exists', () => {
    for (const bp of BLUEPRINTS) {
      const art = BUILDING_ART[bp.id];
      expect(art, bp.id).toBeDefined();
      for (const kind of [art.floor, art.roof, art.glyph, ...art.furniture]) expect(ART_KINDS[kind], `${bp.id} ${kind}`).toBeDefined();
    }
    expect(buildingArt('unknown-type').floor).toBeDefined();
  });

  it('gives every container kind art with both states, and every prop kind a cover height', () => {
    for (const kind of CONTAINER_KINDS) {
      const art = CONTAINER_ART[kind];
      expect(artKind(art).states, kind).toEqual(['unsearched', 'searched']);
    }
    for (const [kind, art] of Object.entries(PROP_ART)) {
      expect(['low', 'bulky'], kind).toContain(art.height);
      for (const v of art.kinds) expect(ART_KINDS[v], `${kind} -> ${v}`).toBeDefined();
    }
    expect(propHeight('prop.sedan')).toBe('bulky');
    expect(propHeight('prop.jersey')).toBe('low');
  });

  it('has a unique shape for every marker', () => {
    const shapes = MARKERS.map((m) => m.shape);
    expect(new Set(shapes).size).toBe(shapes.length);
  });

  it('only maps sprites for kinds that exist', () => {
    for (const pack of Object.values(ART_PACKS)) {
      for (const key of Object.keys(pack.sprites)) expect(ART_KINDS[key.split(':')[0] as keyof typeof ART_KINDS], `${pack.id} ${key}`).toBeDefined();
    }
  });

  it('resolves the most specific sprite key first and falls back to procedural', () => {
    expect(spriteKeys('door', 1, 'open')).toEqual(['door:1:open', 'door:open', 'door']);
    const pack = {
      id: 't', name: 't', sourceTileSize: 16, filter: 'nearest' as const, logicalTileSize: 32 as const,
      sheets: [{ id: 's', file: 'x.png', width: 64, height: 64 }],
      sprites: { door: { sheet: 's', rect: [0, 0, 16, 16] as const }, 'door:open': { sheet: 's', rect: [16, 0, 16, 16] as const } },
    };
    expect(findSprite(pack, 'door', 0, 'open')?.rect[0]).toBe(16);
    expect(findSprite(pack, 'door', 0, 'closed')?.rect[0]).toBe(0);
    expect(findSprite(pack, 'window', 0, 'default')).toBeNull();
    const cov = artCoverage(pack);
    expect(cov.find((r) => r.kind === 'door')?.source).toBe('sprite');
    expect(cov.find((r) => r.kind === 'window')?.source).toBe('procedural');
    expect(artCoverage(null).every((r) => r.source === 'procedural')).toBe(true);
  });
});

describe('cosmetic hash', () => {
  it('is deterministic and spreads values', () => {
    expect(hash2(3, 4, 99)).toBe(hash2(3, 4, 99));
    expect(hash2(3, 4, 99)).not.toBe(hash2(4, 3, 99));
    expect(hash2(3, 4, 99)).not.toBe(hash2(3, 4, 100));
    const counts = [0, 0, 0, 0];
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) counts[pick(x, y, 12345, 4, 1)]++;
    for (const c of counts) expect(c).toBeGreaterThan(300);
    const a = rng(5);
    const b = rng(5);
    for (let i = 0; i < 10; i++) expect(a()).toBe(b());
  });
});
