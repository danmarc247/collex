# Proposal: Prologue Onboarding Tutorial Zone

## Why

New runs currently drop straight into Outpost-04 Hub I (`projection_sanctuary`) without a brief onboarding corridor that teaches K-04's core controls (walk, dodge-dash, clear low-risk hostiles, pick up and equip a Common `T1` item) or explains why K-04 is reporting to Outpost-04. Adding a minimal, ~90-second pure-simulation prologue corridor keeps onboarding crisp without bloating hub or sector systems.

## What Changes

1. **Prologue Corridor Spec (`PROLOGUE_CORRIDOR_SPEC`):**
   - Minimal `28 x 14` hex corridor leading to the Outpost-04 entry gate.
   - Spawns `3` trivial Level 1 hostiles (`0` affixes, low HP) and `1` guaranteed Common (`T1`, `0`-affix) sample item upon clearing all `3`.
2. **Pure Headless Onboarding State Machine (`src/sim/systems/prologueOnboarding.ts`):**
   - Linear `PrologueStep` progression: `'move'` -> `'dash'` -> `'combat'` -> `'pickup_and_equip'` -> `'enter_hub'` -> `'complete'`.
   - 1-line hard sci-fi internal self-talk (`speaker: 'k04-internal'`) per beat referencing K-04's chassis check and Outpost-04.
   - Entering Outpost-04 sets `prologueCompleted = true`; completing the first hub briefing (`firstHubBriefingComplete = true`) unlocks Sector 1 Zone 1 (`corroded_noir`).
   - Supports `{ skipPrologue: true }` for test hooks and returning saves.

## Out of Scope

- 3D level geometry, HUD React/DOM rendering, audio playback, `src/sim/systems/flow.ts` or `src/sim/systems/loot.ts` integration, and new npm packages or external assets.
