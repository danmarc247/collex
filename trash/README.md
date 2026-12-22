# Trash

Files the game and its build do not use. Each keeps its original path below this folder, so it can be put
back. Nothing here ships: the build only copies `public/`.

- `public/assets/textures/`: 17 texture sets (51 files) that only the debug asset gallery listed.
- `public/assets/props/`: 5 props no tileset has placed since `47e85f1d`.
- `src/` and `tests/`: code only tests loaded, never the game, with those tests. Where a test also covered live code,
  the live part stays in `tests/` and the full original is here. Specs that relied on them are marked pending.
- `scripts/`: one-off searches and checks from the asset batches B4, B6 and B8. They expect to run from `scripts/`.

Licence and source lines are in `trash/SOURCES.md`.

To restore a file:

```bash
git mv trash/public/assets/props/ph_old_military_crate.glb public/assets/props/
```

A texture set has three maps (`_color`, `_orm`, `_normal`); move all three. Then move its
line back to `assets-src/SOURCES.md` and add the code that loads it.
