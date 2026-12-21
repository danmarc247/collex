# Tasks: Prologue Onboarding Tutorial Zone

Write the failing test first in every task.

## 1. Guaranteed drop and exit (bugs)

- [ ] 1.1 Move hostile counting and the vest spawn from `src/game/game.ts` and the autoplay bot into a prologue system run by `step()`; count kills in any step; test normal order, 1 to 3 early kills and all kills in one step.
- [ ] 1.2 Spawn the vest at the fixed drop point and stop prologue hostiles from dropping other gear; test 200 seeds. (depends: 1.1)
- [ ] 1.3 Store the vest's item id in `PrologueState`; advance pickup and equip only for that id; test wrong item, refused equip and full bag. (depends: 1.1)
- [ ] 1.4 Keep the prologue exit shut until the vest is equipped; test exit before and after. (depends: 1.3)
- [ ] 1.5 Return to the corridor after death or reload, with hostiles only while the vest is not owned; test death before pickup and reload with the vest in the bag. (depends: 1.3)

## 2. Empty start (bugs)

- [ ] 2.1 Add a test fixture kit with all four weapons and move tests that rely on starter bag weapons to it.
- [ ] 2.2 Reduce `starterInventory` to the equipped halberd with 0 stims and 0 currency, remove the starter boots, and make the roster use the same function; test the new kit, dodge without boots and the roster match. (depends: 2.1)
- [ ] 2.3 Make New Game replace the whole character state and leave other slots alone; test a new character after a loaded one, and an old save keeping its items. (depends: 2.2)

## 3. Longer, bent map with spaced steps

- [ ] 3.1 Rebuild `buildPrologueCorridorLevel` with the layout in design.md, lights, edge props and a lane that follows the bends; switch off field encounters there; remove `PROLOGUE_CORRIDOR_SPEC`; test route length, corners, validity, determinism, distances, sleeping hostiles and no field encounters. (depends: 1.2)
- [ ] 3.2 Add step places and the "place reached" flags; gate prompts and the dash step by place; test each spacing scenario. (depends: 3.1)
- [ ] 3.3 Make `src/game/view/level/prologueMarkers.ts` read places and directions from the level; update its browser test. (depends: 3.1)

## 4. HUD (after the UI polish work lands)

- [ ] 4.1 Show the route line between places in `prologueBanner.ts` and replace "PROCEED EAST" in `strings.ts`; test the voice scenario. (depends: 3.2)
- [ ] 4.2 Remove the pause menu's outpost button during the prologue and keep Skip Tutorial; test both. (depends: 1.4)

## 5. Verification

- [ ] 5.1 Update the e2e tutorial test and the autoplay test, and play the whole tutorial in the browser with `?forceWebGL=1`. (depends: 1.4, 1.5, 2.3, 3.3, 4.1, 4.2)
- [ ] 5.2 Update `AGENT_HANDOFF.md` section 4, run `npm run verify`, and attach screenshots of both corners, the drop and the exit for the owner's sign-off. (depends: 5.1)
