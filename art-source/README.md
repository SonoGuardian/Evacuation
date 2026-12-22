# art-source/

Raw art packs, exactly as downloaded, **with their license files**. Committed, never deployed.

- One folder per pack: `art-source/<pack-id>/` (keep the original zip contents and `LICENSE`/`License.txt`).
- Only files the game uses are copied (or packed into an atlas) into `public/assets/<pack-id>/`, and each
  one gets an entry in `public/assets/manifest.json`. The pack itself gets a line in `CREDITS.md`.
- The sprite mapping for the pack goes in `src/data/art/<pack-id>.ts`; activate it in `src/data/art/index.ts`.
- Do not mix packs of clashing styles in one layer (see `docs/art-style.md`).

Currently empty: the game uses its procedural art for every kind.
