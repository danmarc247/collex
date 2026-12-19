## Why

Bead collex-u3d.12 ("Act IV finale scene and collapse sequence test"). The bead's 19 Dec 2026 audit says: the collapse itself (`src/game/collapse.ts`, `src/game/hud/collapse.ts`, START NEW TAKE) and the four endings (story director) exist; still open: there is no finale scene (`SceneId` is `reference | hub | tenement | foundry | stacks`), no Ensemble phase, no silence trigger, and no test of the real-time collapse sequence. The bead's names are from before Build 118; the owner is to confirm what Act IV is now.

What exists, so this change does not repeat it:

- `openspec/specs/story` (requirement "Endings"): chapter 16 branches on friction (below 15 only "raise the halberd" and ending `renewal`; 15 or more also "do not swing", then last words `quiet`, `courtesy`, `audit`), all refusals converge on the Collapse, `renewal` leads to chapter 17 with no Collapse. `story/act4.ink` holds the script (Sub-Level 00, Condenser Plenum; Anselm Tern, Chief Systems Arbitrator; twelve operatives).
- `as-built-baseline/collapse-ending`: the Collapse timeline (48 s, 0.55 s snap, 11 s hold), camera, audio, prompt, barks, input capture.
- `six-boss-archetypes`: the `wet_room_finale` chamber landmark and an End Boss silhouette and attack pattern.
- `docs/design-bible.md` sections 8 and 9: the original stage script (Phase 1 The Ensemble, Phase 2 The Unscripted Silence: 8 consecutive seconds without attacking).

Today the finale is only a conversation that opens in a stacks sector. This change makes it a place with phases that the sim can test, and adds the missing test of the real-time collapse. Because the Ink names are the live ones, this spec uses them: the stage is the Condenser Plenum (the bible's Hangar-00, "Wet Room"), the arbitrator is Anselm Tern (the bible's Interlocutor).

## What Changes

- A hand-built scene `plenum` (tileset `wet_room_finale`), entered from the exit of a stacks floor when chapter 16 is due.
- Three phases with step timings: Address (the conversation), Ensemble (twelve operatives, the fight), Silence (the refusal), then the ending sequence.
- The 8-second silence trigger of the design bible, armed only when the story allows refusal (friction 15 or more), as an alternative to the "Do not swing" choice.
- The Collapse starts 180 steps after the ending is set, after the HUD melts to the cursor.
- What the game saves at the end: the run save is removed when the Collapse starts, endings reached are kept, the title shows only START NEW TAKE.
- A deterministic test of the real-time collapse sequence with an injected clock, checkpoint by checkpoint.

## Capabilities

### New Capabilities
- `finale-stage`: scene, entry, phases, trigger, ending flow, save state.
- `collapse-sequence-test`: the checkpoints the test asserts for the existing Collapse.

### Modified Capabilities

None in `openspec/specs/`. On archive, the requirement "Collapse trigger" of `as-built-baseline/collapse-ending` gains the 180-step delay in the `plenum` scene (see `finale-stage`).

## Impact

- Code: `src/sim/actions.ts` (`SceneId` gains `plenum`), `src/sim/level/hubs/` or `src/sim/level/plenum.ts` (hand-built level), `src/sim/systems/finale.ts` (phase machine), `src/sim/systems/flow.ts` (travel), `src/game/game.ts` and `src/game/collapse.ts` (delay, save removal), `src/game/story/` (hook), `story/act4.ink` (one knot for the silence trigger), `src/game/hud/` (relabel).
- Tests: `tests/unit/sim/finale.test.ts`, `tests/unit/game/collapseSequence.test.ts`, `tests/browser/finale.browser.test.ts`.
- No new package, no new asset (the 12 operatives use existing enemy rigs; `boss_06_pale_sovereign` stays for the chamber).
- Look and feel change: owner sign-off.
