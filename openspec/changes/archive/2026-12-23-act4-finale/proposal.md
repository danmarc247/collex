## Why

The owner decided on 21 Dec 2026: "Sector 5 has the FINAL extra map". The game ends on `wet_room_finale`, the extra map after the three zones of Sector 5. This change was first written for a finale at the end of Story phase IV, entered from a Stacks floor. That is dropped. The change keeps its old name because its tasks in Beads (`Collex-7si`, collex-u3d.12) refer to it.

What exists, so this change does not repeat it:

- `openspec/specs/story` (requirement "Endings"): chapter 16 branches on friction (below 15 only "raise the halberd" and ending `renewal`; 15 or more also "do not swing", then last words `quiet`, `courtesy`, `audit`). All refusals lead to the Collapse; `renewal` leads to chapter 17. `story/act4.ink` holds the script.
- `openspec/specs/collapse-ending`: the Collapse timeline, camera, audio, prompt and input capture.
- `sector5-enemies-and-finale-boss`: the final boss (Pale Sovereign), its phases, rewards and 300-step core countdown.
- `sector5-hub-and-collapse-zones`: Outpost V, the three zones and the flooding chamber.
- `six-boss-archetypes`: the boss model and the split-monolith landmark.

Today chapter 16 is a conversation that opens on a Stacks floor at depth 10. This change moves it to the final map, gives it phases that the sim can test, and adds the missing test of the real-time Collapse.

## What Changes

- The finale is only in the Sector 5 zone `wet_room_finale`, entered from Outpost V at level 30. No finale in Sector 4 or the Stacks.
- Phases: Address (the conversation), Pivot (the choice), Ensemble (twelve operatives), Sovereign (the final boss), Silence (the refusal), Ending.
- The 8-second silence trigger of the design bible, armed only when the story allows refusal (friction 15 or more).
- The Collapse starts 180 steps after the player has closed the last lines, after the HUD melts to the cursor.
- A plain notice that refusing skips the final boss and its rewards.
- No ending deletes the save; every ending unlocks free roam, where the Pale Sovereign can be fought again.
- A deterministic test of the Collapse with an injected clock.

## Capabilities

### New Capabilities
- `finale-stage`: map, entry, phases, trigger, ending flow, save state.
- `collapse-sequence-test`: the checkpoints the test asserts for the existing Collapse.

### Modified Capabilities
- `story`: chapter 16 is due in `wet_room_finale` instead of on a Stacks floor.

On archive, the requirement "Collapse trigger" of `collapse-ending` gains the 180-step delay on the final map.

## Impact

- Code: `src/sim/content/adapters/sector5Adapter.ts` (the zone exists there), a hand-built level, `src/sim/systems/finale.ts` (phase machine), the gate of Outpost V, `src/game/game.ts` and `src/game/collapse.ts` (delay, save), `src/game/story/`, `story/globals.ink` and `story/act4.ink`, `src/game/hud/` (relabel).
- Tests: `tests/unit/sim/finale.test.ts`, `tests/unit/game/collapseSequence.test.ts`, `tests/browser/finale.browser.test.ts`; `tests/unit/story/director.test.ts` and `storyIntegration.test.ts` expect the old Stacks rule and change with it.
- No new package, no new asset.
- Look and feel change: owner sign-off.
