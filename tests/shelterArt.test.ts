import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACTIVE_SHELTER_PACK, SHELTER_ATLAS_BUDGET, shelterArtKeys } from '../src/data/art/shelterPack';
import { MODULE_IDS } from '../src/data/modules';
import { DRESSING, roomProps } from '../src/data/shelterRooms';
import { PROP_SHAPES } from '../src/render/shelter/propDrawers';
import { packSource } from '../src/render/shelter/shelterArt';

const keys = new Set(shelterArtKeys().map((k) => k.key));

describe('shelter art keys (14g)', () => {
  it('are unique', () => {
    expect(keys.size).toBe(shelterArtKeys().length);
  });

  it('cover every module and level with a backdrop and at least one prop', () => {
    expect(keys.has('shelter.backdrop.room')).toBe(true);
    for (const id of MODULE_IDS)
      for (let level = 1; level <= 3; level++) {
        const props = roomProps(id, level);
        expect(props.length, `${id} L${level}`).toBeGreaterThan(0);
        for (const p of props) expect(keys.has(p.key), p.key).toBe(true);
      }
  });

  it('have a procedural drawer for every prop shape used', () => {
    const shapes = new Set<string>(PROP_SHAPES);
    for (const id of MODULE_IDS) for (let l = 1; l <= 3; l++) for (const p of roomProps(id, l)) expect(shapes.has(p.shape), p.shape).toBe(true);
    for (const d of Object.values(DRESSING)) expect(shapes.has(d!.shape)).toBe(true);
  });

  it('cover dressing stages 0..4 for every dressed room', () => {
    for (const id of Object.keys(DRESSING)) for (let s = 0; s <= 4; s++) expect(keys.has(`shelter.dress.${id}.${s}`)).toBe(true);
  });

  it('include every group of the naming scheme', () => {
    for (const g of ['backdrop', 'prop', 'dress', 'surface', 'figure', 'fx', 'state', 'badge'])
      expect([...keys].some((k) => k.startsWith(`shelter.${g}.`)), g).toBe(true);
  });

  it('keep shipped shelter sheets within the atlas budget', () => {
    const manifest = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8')) as { files: { file: string; bytes?: number }[] };
    const sheets = ACTIVE_SHELTER_PACK?.sheets ?? [];
    const bytes = sheets.reduce((n, s) => n + (manifest.files.find((f) => f.file === s.file)?.bytes ?? 0), 0);
    expect(bytes).toBeLessThanOrEqual(SHELTER_ATLAS_BUDGET);
    for (const s of sheets) expect(s.width <= 2048 && s.height <= 2048).toBe(true);
  });
});

describe('shelter pack source', () => {
  it('falls back when a key or sheet is missing', () => {
    const calls: unknown[] = [];
    const c = { drawImage: (...a: unknown[]) => calls.push(a) } as unknown as CanvasRenderingContext2D;
    const src = packSource({ id: 'x', sheets: [{ id: 's', file: 'f.png', width: 64, height: 64 }], sprites: { 'shelter.backdrop.room': { sheet: 's', rect: [0, 0, 8, 8] } } }, new Map([['s', {} as CanvasImageSource]]));
    expect(src.paint(c, 'shelter.backdrop.room', 0, 0, 10, 10)).toBe(true);
    expect(src.paint(c, 'shelter.backdrop.bare', 0, 0, 10, 10)).toBe(false);
    expect(calls).toHaveLength(1);
  });
});
