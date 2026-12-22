import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ART_PACKS } from '../src/data/art';

/** Asset policy (CLAUDE.md): manifest <-> files, licenses, credits, size budget. */
const ROOT = join(__dirname, '..');
const ASSETS = join(ROOT, 'public', 'assets');

interface ManifestFile {
  file: string;
  source: string;
  author: string;
  license: string;
  added: string;
  pack: string;
}
interface Manifest {
  budgetBytes: number;
  maxAtlasPage: number;
  packs: { id: string; name: string; license: string; source: string }[];
  files: ManifestFile[];
}

const manifest = JSON.parse(readFileSync(join(ASSETS, 'manifest.json'), 'utf8')) as Manifest;

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const shipped = walk(ASSETS)
  .map((p) => relative(ASSETS, p).split('\\').join('/'))
  .filter((f) => f !== 'manifest.json');

describe('asset manifest', () => {
  it('lists every file under public/assets/', () => {
    const listed = new Set(manifest.files.map((f) => f.file));
    expect(shipped.filter((f) => !listed.has(f))).toEqual([]);
  });

  it('has a file for every entry', () => {
    expect(manifest.files.filter((f) => !existsSync(join(ASSETS, f.file))).map((f) => f.file)).toEqual([]);
  });

  it('has a source, author, license and pack for every entry', () => {
    for (const f of manifest.files) {
      for (const key of ['source', 'author', 'license', 'added', 'pack'] as const) expect(f[key], `${f.file}.${key}`).toBeTruthy();
      expect(manifest.packs.some((p) => p.id === f.pack), `${f.file} pack`).toBe(true);
    }
  });

  it('credits every pack in CREDITS.md', () => {
    const credits = readFileSync(join(ROOT, 'CREDITS.md'), 'utf8');
    for (const p of manifest.packs) {
      expect(p.license, p.id).toBeTruthy();
      expect(credits.includes(p.name), p.name).toBe(true);
    }
  });

  it('keeps shipped images under the size budget', () => {
    const total = shipped.reduce((sum, f) => sum + statSync(join(ASSETS, f)).size, 0);
    expect(total).toBeLessThan(manifest.budgetBytes);
  });

  it('keeps raw packs out of public/', () => {
    expect(shipped.filter((f) => /\.(zip|psd|aseprite|kra|blend)$/i.test(f))).toEqual([]);
  });
});

describe('pack mappings', () => {
  it('only reference sheets that ship and rects inside the sheet', () => {
    for (const pack of Object.values(ART_PACKS)) {
      expect(pack.logicalTileSize).toBe(32);
      const sheets = new Map(pack.sheets.map((s) => [s.id, s]));
      for (const s of pack.sheets) {
        expect(shipped.includes(s.file), s.file).toBe(true);
        expect(Math.max(s.width, s.height)).toBeLessThanOrEqual(manifest.maxAtlasPage);
      }
      for (const [key, ref] of Object.entries(pack.sprites)) {
        const sheet = sheets.get(ref.sheet);
        expect(sheet, `${pack.id} ${key}`).toBeDefined();
        const [x, y, w, h] = ref.rect;
        expect(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= sheet!.width && y + h <= sheet!.height, `${pack.id} ${key} rect`).toBe(true);
      }
    }
  });
});
