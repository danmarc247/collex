## Context

`skinTokens.css` defines `--ui-*` roles on `:root` for Industrial Noir and overrides them for High-Contrast Telemetry. Skills that apply: `ui-input-accessibility`, `test-strategy`.

## Decisions

### Roles, not shades

Two options were weighed. Naming every existing shade keeps each pixel but preserves 259 shades and needs a second value for each. Roles reduce the greys to one ladder, and a skin needs about forty values. Roles win. Shades move to the nearest role, so the default look changes only slightly.

### One source for rarity

`TIER_COLORS` in `src/sim/items/tuning.ts` stays the source, because the world, the item icons and `DESIGN.md` already use it. The default skin repeats those values and a test compares them. High-Contrast uses lighter versions of the same hues.

### Transparent tints

`color-mix(in srgb, var(--ui-ink) 22%, transparent)` replaces white and accent colours with an alpha value, so tints follow the skin.

### Red as text and as fill

Red text needs a lighter red than a header bar to reach 7 to 1 in High-Contrast. `--ui-accent-danger` is for text and `--ui-danger-fill` for fills and lines, so the bars stay red. In Industrial Noir both are arterial crimson.

### Signature

Bodoni Moda stays on the title, loader, Zone reveal and safety notice. The split-colour glitch of the loader and travel effect, the interface decay and the button hover stay. Both skins keep them. Only reduced motion and reduced flashing calm them, as before.
