## 1. Contracts and setup

- [x] 1.1 Install feature packages at pinned versions
- [x] 1.2 Shared contracts: actions, events, traits, sim, level schema, item types, audio API, HUD state

## 2. Simulation

- [ ] 2.1 Level schema validators, hub data, sector generators, golden hashes, property tests (level-generation scenarios)
- [ ] 2.2 Items: bases, affixes, generator, stats, drops rolls (loot-items scenarios)
- [ ] 2.3 Economy: vendors, vending machine, Prop Table, Dubbing Booth, sockets (hub-economy scenarios)
- [ ] 2.4 Step: movement, dodge, weapons, enemies, projectiles, paint, pickups (combat scenarios)
- [ ] 2.5 Compliance and Friction (compliance-friction scenarios)
- [ ] 2.6 Travel, exit, death, respawn, save data (game-flow scenarios)

## 3. Assets

- [ ] 3.1 Characters and animation files from KayKit, optimized and linted
- [ ] 3.2 PBR surface sets from ambientCG, packed
- [ ] 3.3 Fetch and build scripts, manifest, SOURCES.md

## 4. Engine and game

- [ ] 4.1 Level view: surfaces, walls, props, lights with flicker, rain, paint texture
- [ ] 4.2 Characters, drones, projectiles, drops, telegraphs, hit effects
- [ ] 4.3 Camera rig, input to actions, boot, flow, saves, test hooks
- [ ] 4.4 Audio engine: ambience layers, sends, events, light sync, volumes (audio-ambience scenarios)
- [ ] 4.5 HUD: bars, minimap, inventory, tooltips, vendors, menus, settings, decay (hud scenarios)
- [ ] 4.6 Reference scene with fixed cameras and palette swatches

## 5. Verification

- [ ] 5.1 e2e: boot per scene, goldens, budgets (world-rendering and game-flow hook scenarios)
- [ ] 5.2 npm run verify passes; gallery and clip attached to the PR
