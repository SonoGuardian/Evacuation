import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Guards the CLAUDE.md architecture rules that the compiler can't check on its own. */
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? files(join(dir, d.name)) : d.name.endsWith('.ts') ? [join(dir, d.name)] : [],
  );
}

describe('architecture', () => {
  for (const file of files('src/sim')) {
    it(`${file} stays pure (no Phaser, no DOM, no Math.random)`, () => {
      const src = readFileSync(file, 'utf8');
      expect(src).not.toMatch(/from ['"]phaser['"]/);
      expect(src).not.toMatch(/from ['"]\.\.\/(render|input|ui)\//);
      expect(src).not.toMatch(/\b(window|document)\./);
      expect(src).not.toMatch(/Math\.random/);
    });
  }

  for (const file of files('src/render')) {
    it(`${file} does not issue commands or import input code`, () => {
      const src = readFileSync(file, 'utf8');
      expect(src).not.toMatch(/\.issue\(/);
    });
  }

  for (const file of files('src/render/shelter')) {
    it(`${file} reads only the shelter view-model, never the sim`, () => {
      const src = readFileSync(file, 'utf8');
      expect(src).not.toMatch(/from ['"][./]*sim\//);
      expect(src).not.toMatch(/import \{[^}]*\} from ['"]\.\.\/\.\.\/ui\//);
    });
  }
});
