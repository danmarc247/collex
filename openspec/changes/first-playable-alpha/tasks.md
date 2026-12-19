## 1. Contracts and setup

- [x] 1.1 Install feature packages at pinned versions
- [x] 1.2 Shared contracts: actions, events, traits, sim, level schema, item types, audio API, HUD state

## 2. Simulation

- [x] 2.1 Level schema validators, hub data, sector generators, golden hashes, property tests (level-generation scenarios)
- [x] 2.2 Items: bases, affixes, generator, stats, drops rolls (loot-items scenarios)
- [x] 2.3 Economy: vendors, vending machine, Prop Table, Dubbing Booth, sockets (hub-economy scenarios)
- [x] 2.4 Step: movement, dodge, weapons, enemies, projectiles, paint, pickups (combat scenarios)
- [x] 2.5 Compliance and Friction (compliance-friction scenarios)
- [x] 2.6 Travel, exit, death, respawn, save data (game-flow scenarios)

## 3. Assets

- [ ] 3.1 Characters and animation files from KayKit, optimized and linted (built, no test: scripts/asset-lint.mjs, public/assets/characters)
- [ ] 3.2 PBR surface sets from ambientCG, packed (built, no test: scripts/assets-build.mjs, public/assets/textures)
- [ ] 3.3 Fetch and build scripts, manifest, SOURCES.md (built, no test: scripts/assets-fetch.mjs, assets-src/SOURCES.md)

## 4. Engine and game

- [x] 4.1 Level view: surfaces, walls, props, lights with flicker, rain, paint texture
- [x] 4.2 Characters, drones, projectiles, drops, telegraphs, hit effects
- [ ] 4.3 Camera rig, input to actions, boot, flow, saves, test hooks (built, no test: src/game/camera.ts, src/engine/input.ts; boot and hooks only via tests/e2e/boot.spec.ts)
- [x] 4.4 Audio engine: ambience layers, sends, events, light sync, volumes (audio-ambience scenarios)
- [x] 4.5 HUD: bars, minimap, inventory, tooltips, vendors, menus, settings, decay (hud scenarios)
- [ ] 4.6 Reference scene with fixed cameras and palette swatches (built, no test: src/sim/level/reference.ts; the reference scene only boots in tests/e2e/boot.spec.ts, no swatch or camera check)

## 5. Verification

- [ ] 5.1 e2e: boot per scene, goldens, budgets (world-rendering and game-flow hook scenarios) (built, no test: screenshot goldens absent; boot per scene and budgets are in tests/e2e/boot.spec.ts)
- [ ] 5.2 npm run verify passes; gallery and clip attached to the PR
