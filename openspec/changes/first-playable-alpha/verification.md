# Verification for first-playable-alpha

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Shared context | `tests/browser/audio.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Shared context: zzfx, Tone.js and the engine report the same context |
| No music | `tests/unit/audio/layers.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — No music: no layer is tagged music and no recipe is a note sequence |
| Music has its own volume | `tests/browser/saveSettings.browser.test.ts` | Collex-7tlk | PASS 2026-12-23 at 2f08c7e8 — Chromium loaded distinct saved master, effects, ambience and music values (0.23, 0.34, 0.45 and 0.56). |
| Layer count | `tests/unit/audio/layers.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at ed87d726 — Layer count: at least 30 layers and at least 8 per zone |
| Zone change moves the mix | `tests/browser/audio.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Zone change moves the mix: street then breakroom gives a different audible set |
| Every gameplay event has a sound | `tests/unit/audio/sounds.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Mute | `tests/browser/audio.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Mute: master volume 0 sets the master gain value to 0 |
| Hidden tab sleeps | `tests/browser/audio.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 29809a55 — hiding the page pauses play and suspends the shared audio context until visible |
| Menus duck the ambience | `tests/browser/audio.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 29809a55 — a visible menu ducks dry and wet ambience to 60 percent and restores it on close |
| Walk east | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Walk east |
| Walls stop the player | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Click to move | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Click to move |
| Dodge grants invulnerability | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| No dodge without energy | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Halberd cleaves a group | `tests/unit/rulebook/weapons.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Halberd cleaves a group |
| Rifle rewards stillness | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Shotgun knocks back | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Pack wakes together | `tests/unit/rulebook/enemies.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Pack wakes together: one wake event with the pack count and every member awake |
| Telegraph before strike | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Telegraph before strike (standin) |
| Dodging through a strike | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Death leaves a corpse that turns to foam | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Paint stays | `tests/unit/rulebook/enemies.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Paint stays: the cells painted at the kill are still set 600 steps later |
| Ochre slows | `tests/unit/sim/combat.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Ochre slows |
| Determinism | `tests/browser/fixedStepHooks.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 7a54b7d4 — fresh simulations produce identical snapshots across different frame times |
| Streak raises Compliance | `tests/unit/rulebook/rating.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Streak raises Compliance: five kills within 180 steps give 10.0 and emit compliance events |
| Shooting a camera | `tests/unit/rulebook/rating.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Shooting a camera: a camera post destroyed at Friction 0 gives Friction 8, a camera event and a Redaction drop |
| Stillness under attack | `tests/unit/rulebook/rating.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Stillness under attack: 480 steps standing still with a pack awake within 12 m raises Friction by 6 |
| Friction unlocks tier 6 | `tests/unit/rulebook/rating.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 7a54b7d4 — Level 25+ unlocks tier 6 with Friction boost: 20000 tier rolls at level 25 and Friction 100 give about 20 Artifact (tier 6) |
| Travel builds the next level | `tests/unit/sim/flow.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Exit opens | `tests/unit/rulebook/progression.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Exit opens: the exit opens and an exitOpen event is emitted in the step the last guard dies |
| Tenement leads on | `tests/unit/rulebook/progression.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Tenement leads to the foundry: the scene is foundry at depth 0 and sectors cleared rose by 1 |
| Foundry leads home | `tests/unit/rulebook/progression.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Gate needed | `tests/unit/rulebook/progression.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Gate needs presence: a travel to the foundry 5 m from the gate does nothing |
| Stacks descend | `tests/unit/rulebook/progression.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Stacks descend: the exit of stacks floor 2 leads to the stacks at depth 3 |
| Die and respawn | `tests/unit/rulebook/progression.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Die and respawn: the scene is hub, health is full and the death count rose by one |
| Respawn costs Scrip | `tests/unit/sim/deathPenaltyCurve.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 7a54b7d4 — Lv 20 respawn deducts 10% Scrip (floor) and 0% XP |
| Save round trip | `tests/unit/rulebook/progression.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Save round trip: written, parsed by the schema and loaded into a new simulation, inventory and counters are equal |
| Broken save is ignored | `tests/unit/rulebook/progression.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Broken save is ignored: a save with friction 140 fails the schema and a fresh run starts |
| Stepping is exact | `tests/browser/fixedStepHooks.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 7a54b7d4 — step(120) advances exactly 120 ticks without presenting |
| Station ids and panel titles | `tests/browser/outpostContracts.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium checked seven Outpost I panel titles and the untitled exit. |
| Buy from the merchant | `tests/unit/economy/economy.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Cannot afford | `tests/unit/economy/economy.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Cannot afford |
| Sell | `tests/unit/economy/economy.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Sell |
| Restock after death | `tests/unit/economy/economy.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Restock after death: stock differs and leans to armour |
| Gamble | `tests/unit/economy/economy.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Gamble |
| Scrap | `tests/unit/economy/economy.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Scrap |
| Calibrate | `tests/unit/economy/economy.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Calibrate |
| Calibration cap | `tests/unit/economy/economy.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Calibration cap |
| Reroll | `tests/unit/economy/economy.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Reroll |
| Socket a lens | `tests/unit/economy/economy.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Socket a lens |
| Cost line | `tests/browser/outpostContracts.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium checked the supervisor buy action for a 3 Cipher Keys cue core. |
| Ids unchanged | `tests/unit/sim/saveMigration.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at ed87d726 — currency ids survive serialization and default hydration |
| Bars follow the store | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Equip from the inventory | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Tier is not colour alone | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Tier is not colour alone: tier name and pips are text in the cell label and the tooltip |
| Buy button | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Buy button: stock entry 0 sends a buy command for merchant index 0 |
| Start from the title | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Deploy from the title | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at ed87d726 — deploy from the title sends exactly one deploy intent |
| Death screen | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 7a54b7d4 — dead screen respawn and pause menu actions |
| Text size options | `tests/browser/outpostContracts.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium exercised the slider and checked the HUD root at 0.85, 1, 1.15 and 1.3. |
| Quality options | `tests/browser/hudPolish.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 29809a55 — quality defaults to ultra and exposes all six choices in order |
| Reduced motion class | `tests/browser/hudPolish.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 29809a55 — reduced motion stops label jitter immediately at high and mid decay |
| Labels leak | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Labels leak: decay above 0.8 reads CHASSIS COHERENCE, NEURAL LOAD and a Δ prefix |
| Clean labels | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at ed87d726 — Labels leak: decay above 0.8 reads CHASSIS COHERENCE, NEURAL LOAD and a Δ prefix |
| Pause by Escape | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Esc pauses while playing and resumes while paused |
| Station closes first | `tests/browser/hud.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at ed87d726 — station panel: gate travel, vending gamble, esc closes via intent |
| Float cap | `tests/unit/engine/labelsZeroAlloc.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 29809a55 — the 25th damage number retires the oldest and a burst keeps only the newest 24 |
| Minimap range | `tests/unit/game/hudSyncParts.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. The radar feed includes an awake enemy at 26 m and excludes one at 30 m. |
| Hub passes the schema | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Malformed level is rejected | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Same seed, same level | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Golden hashes | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Property test over seeds | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Failed attempts are replaced | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Deeper is denser | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Caps hold | `tests/unit/level/campaignDensity.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Tenement size | `tests/unit/level/campaignDensity.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Foundry size | `tests/unit/level/campaignDensity.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Layout follows the seed | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 7a54b7d4 — Same seed, same level |
| Layouts differ | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 7a54b7d4 — fifty tenement seeds vary the layout, protect the start and guard the exit · fifty foundry seeds vary the layout, protect the start and guard the exit · fifty stacks seeds vary the layout, protect the start and guard the exit |
| Guarded exit | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 7a54b7d4 — fifty tenement seeds vary the layout, protect the start and guard the exit · fifty foundry seeds vary the layout, protect the start and guard the exit · fifty stacks seeds vary the layout, protect the start and guard the exit |
| Clear start | `tests/unit/level/level.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 7a54b7d4 — fifty tenement seeds vary the layout, protect the start and guard the exit · fifty foundry seeds vary the layout, protect the start and guard the exit · fifty stacks seeds vary the layout, protect the start and guard the exit |
| Hub grid | `tests/unit/level/level.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Outpost I dimensions, zero spawns and seven station kinds. |
| Same roll, same item | `tests/unit/items/items.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Tier shapes the item | `tests/unit/items/items.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Artifact unlocks at level 25 | `tests/unit/rulebook/rating.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 781e7313 — Tier 6 weight is linear in Friction at level 25: Friction 25 and 50 give 0.00055 and 0.0007 |
| Kill drops loot | `tests/unit/sim/loot.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Kill drops loot |
| Pickup | `tests/unit/sim/loot.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Pickup |
| Full inventory | `tests/unit/sim/loot.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Full inventory |
| Equip swaps | `tests/unit/items/items.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Equip swaps |
| Stats follow equipment | `tests/unit/sim/loot.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Stats follow equipment |
| Use a stim | `tests/unit/sim/loot.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 80c6db36 — Use a stim |
| Sector boots | `tests/e2e/boot.spec.ts` | Collex-7tlk | PASS 2026-12-23 at 0513cb04 — Playwright case 6 booted seed 7 Tenement on WebGL 2 with zero errors and reached tick 31 within the draw and triangle budgets. |
| Frames do not change the snapshot | `tests/browser/levelView.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Counters in budget | `tests/browser/levelView.browser.test.ts` | Collex-zpr | Vitest passed 2026-12-22 |
| Reference gallery | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-zpr | Pending |
| Deterministic picture | `tests/e2e/boot.spec.ts` | Collex-7tlk | PASS 2026-12-23 at 0513cb04 — Playwright case 11 compared simulation snapshots from two pages after 240 identical movement and attack steps, batched and individual, plus a frame. |
| Every prop is placed | `tests/browser/levelView.browser.test.ts` | Collex-7tlk | PASS 2026-12-23 at 2f08c7e8 plus the adjacent test changes — Chromium drew four props. Instance world transforms matched every level coordinate, including two crates sharing a batch. Breaking the first crate left three instances. |
| Tileset changes the look only | `tests/browser/levelView.browser.test.ts` | Collex-7tlk | PASS 2026-12-23 at 2f08c7e8 plus the adjacent test changes — Chromium rendered one live seed 7 Tenement world with both corroded_noir and white_void URL overrides. Each view reported the selected tileset and the simulation summary stayed equal. |
| Test mode has no fly-by | `tests/unit/rulebook/camera-controls.test.ts` | Collex-zpr | Vitest passed 2026-12-22 at 7a54b7d4 — No fly-by in the hub or tests: a snap cancels a fly-by, so the play view is at once and no sweep plays |
