## Why

Bead `collex-u3d.7` (the loot milestone): the generator, the six tiers, the sockets, the paradox affixes and the inventory are built and tested. The one open piece is the loot filter. Today every item drop gets a name label (`src/game/hudSync.ts`, `pushLoot`, up to `maxLootLabels` within 14 m), a tier-coloured beam and a ground ring (`src/game/view/fx/drops.ts`) and a pickup sound (`src/engine/audio/sounds.ts`). With 6 tiers and elites and bosses dropping several items, tier 1 and tier 2 clutter hides the drops that matter. The player needs a say in what is announced.

## What Changes

- A list of player rules, evaluated top to bottom, first match wins. A rule has conditions (tier range, item kind, weapon class, base ids, affix groups, affix ids) and an action (label: full, compact or hidden; beam: on or off; sound: default, none or alert).
- Four presets: Show all (default), Tier 2 and up, Tier 3 and up, Strict. Presets are copied into the rule list on choice and can be edited.
- The filter changes only what is shown and heard. Drops, their rolls, pickup range and the inventory are not changed (the simulation stays deterministic and free of the filter). Hidden gear stays on the floor and is still picked up with the normal pickup command.
- Safety rules the filter cannot override: tier 6 items, items with a paradox affix and items of a kind the player has no item of yet (first of its base) are always shown in full.
- An editor tab in Options (the settings screen on the `menu-screen-stack` stack) with a live preview that counts how many of the current bag's items and of 100 seeded sample drops each rule hides.
- Rules are saved with the settings (zod, versioned) and survive reload.

## Capabilities

### New Capabilities
- `loot-filter`: rule model, evaluation, presets, effect on labels, beams and sounds, the editor, persistence.

### Modified Capabilities
None. Tier names and colours (`src/sim/items/tuning.ts`) are not changed; the film-set names still in `src/sim/items` are an owner question outside this change.

## Out of scope

- Auto-pickup and auto-sell by rule. Both change game state and need a simulation change.
- Filtering currencies (scrip, tape, redaction bars) and stims; they always show.
- Sharing filters between players, importing text filters.
- The inventory and vendor lists (the filter does not hide items you own).

## Impact

- New: `src/game/lootFilter.ts` (pure rule model and evaluation, no `three`, no DOM), `src/game/lootFilterEdit.ts` (edits and match counts), `src/game/hud/lootFilterScreen.ts`, `src/game/hud/lootFilter.css`.
- Changed: `src/game/hudSync.ts` (labels), `src/game/view/fx/drops.ts` (beams and rings per drop), `src/engine/audio/sounds.ts` and the pickup and drop sound call site (alert), `src/game/hud/state.ts`, `src/game/storage.ts` (setting `lootFilter` with default), `src/game/hud/index.ts` (registers the tab), `src/game/hud/strings.ts`.
- Tests: `tests/unit/lootFilter.test.ts`, `tests/browser/lootFilter.browser.test.ts`.
- No new package. The look of labels and beams does not change; the owner signs off the editor screen.
