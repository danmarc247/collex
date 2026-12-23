## Why

The repository holds a scaffold only. The owner asked for a first playable alpha of the game in `docs/design-bible.md`: first levels, the hub with its shops, textures, sounds and ambience. Serves all three pillars of `GAME.md`.

## What Changes

- Seeded sector generator (Tenement Row, Foundry Vaults, the endless Stacks) with hand-set anchor rooms, validators and repair; a hand-built hub, Greenroom-04.
- Top-down combat: move, dodge roll, four weapon classes, telegraphed enemies in packs, persistent floor paint that changes movement.
- Loot: six item tiers with affixes and narrative tells, Rig Frames with sockets, drops, pickup, inventory and equipment.
- Hub economy: Merchant-09, the Gaffer, the Script Supervisor, the Vending Machine, the Prop Table, the Dubbing Booth; Scrip, Tape & Bolts, Redactions.
- Compliance and Friction as run-wide meters with first consequences.
- World rendering: PBR surfaces, wet floor, rain, flickering neon, one shadowed floodlight, animated characters, circling top-down camera.
- Audio: many blended ambience layers by zone through shared reverb and delay, light-synced buzz, generated effects. No generated music.
- HUD in HTML: bars, minimap, inventory, vendor panels, tooltips, title, pause, settings, death. First signs of interface decay.
- Flow: title, hub, sector, exit, death and respawn; save of owned things in IndexedDB.

Out of scope: music (the owner's loops: `owner-music-loops`); Sectors II to IV and the Collapse Sequence; prop-tool weapons; contract modifiers; most Tier 5 and 6 rule rewrites (data exists, few effects act); touch input; deployment.

## Capabilities

### New Capabilities
- `level-generation`: level schema, sector and hub generation, validation.
- `combat`: player movement, dodge, attacks, enemy behaviour, paint.
- `loot-items`: item generation, drops, inventory, equipment, stats.
- `hub-economy`: vendors, currencies, crafting stations.
- `compliance-friction`: the two run meters and their effects.
- `world-rendering`: how a level and its actors are drawn within budget.
- `audio-ambience`: ambience layers, effects, no generated music.
- `hud`: the HTML interface and its decay.
- `game-flow`: scenes, travel, death, saves, test hooks.

### Modified Capabilities

None.

## Impact

- New packages (all default picks of `AGENTS.md`): `pure-rand`, `simplex-noise`, `zustand`, `nanoevents`, `xstate`, `idb-keyval`, `tone`, `zzfx`, `inkjs`, `@fontsource/noto-sans`; dev: `@gltf-transform/cli` with `core`, `extensions`, `functions`, `meshoptimizer`, `sharp`.
- New asset sources (all CC0, listed in `assets-sourcing`): KayKit character packs from GitHub, ambientCG material sets.
- `GAME.md` fields marked "assumed" are used as written; the owner can overrule them later.
- Replaces the scaffold cube, its tests and goldens. Look and feel need the owner's sign-off before merge.
