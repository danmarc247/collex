## Why

The owner asked for "the most impressive stats and inventory / avatar screen", built with D3, with a posable character. The inventory today shows a rough radar and a stick figure through a wide `import * as d3`, and nothing explains where a hit's damage comes from, how good an affix roll is, or what an item swap would change. mannequin.js, which the owner named, is GPL-3.0 and creates a `WebGLRenderer` on import, so the posable figure is our own SVG code.

## What Changes

- The inventory panel gets two tabs: GEAR (bag, paper doll, inspector, as before) and CHARACTER (a telemetry screen of small D3 modules).
- New modules under `src/game/hud/character/`, each its own file: stat radar (build against base character, animated), damage waterfall (weapon base, flat affixes, level scaling, percentage affixes, crit expectation), six slot cards with tier shape and label and affix range bars, a compare chart of per-stat deltas for the hovered or focused bag item, an XP ring with tabular numbers, and a posable 2D avatar with forward kinematics and named poses.
- The numbers come from the simulation's own pure functions (`sheet`, `weaponDamage`, `xpForLevel`, `maxHpFor`, `affixCap`, `PLAYER`, `WEAPONS`); the HUD does not re-derive formulas.
- Value transitions use D3 interpolators on one `requestAnimationFrame` loop that runs only while the screen is open; reduced motion and test mode show the end state at once.
- The HUD store gains a read-only `character` block (level, XP, XP needed, weapon class, armed) copied from the `Run` and `Player` traits.
- D3 imports become narrow (`d3-scale`, `d3-shape`, `d3-selection`, `d3-interpolate`, `d3-ease`) in `inventoryViz.ts` and the new modules.

## Capabilities

### New Capabilities
- `character-screen`: what the character tab shows, where its numbers come from, how it moves and how it is reached.

### Modified Capabilities

None.

## Impact

- Code: `src/game/hud/character/**` (new), `inventory.ts` (tabs, mount, hover preview), `inventoryViz.ts` (narrow imports, uses the new radar and avatar), `state.ts` and `hudSync.ts` (the `character` block), `hud.css` (old `.inv-viz` rules removed).
- Packages: none new. `d3-*` sub-packages are already installed as dependencies of `d3@7.9.2`.
- Not shown: a session XP or damage history sparkline. The store keeps no history, and adding one is game-state bookkeeping outside this change.
- Tests: `tests/unit/hud/characterMath.test.ts`, `tests/browser/characterScreen.browser.test.ts`.
- Look and feel needs the owner's sign-off.
