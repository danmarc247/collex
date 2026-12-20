## ADDED Requirements

### Requirement: Prologue Corridor Layout and Encounter Spec
The simulation SHALL define a minimal `PROLOGUE_CORRIDOR_SPEC` spanning `28 x 14` hexes with a drop point, a flooded seam checkpoint, `3` trivial Level 1 hostiles (`0` affixes, low HP), `1` guaranteed Common (`T1`, `0`-affix) sample item drop, and an Outpost-04 entry gate targeting `projection_sanctuary`.

#### Scenario: Corridor spec defines bounded 28x14 layout and trivial encounter
- **WHEN** a caller inspects `PROLOGUE_CORRIDOR_SPEC`
- **THEN** `widthHexes` is `28` and `heightHexes` is `14`
- **AND** `hostileSpawns` contains exactly `3` entries each with `level: 1` and `affixCount: 0`
- **AND** `guaranteedDrop` specifies `tier: 1`, `rarity: 'Common'`, and `affixCount: 0`
- **AND** all coordinates lie within `0 <= hexX < 28` and `0 <= hexZ < 14`.

### Requirement: Linear Prologue Onboarding State Machine
`src/sim/systems/prologueOnboarding.ts` SHALL expose pure, deterministic, zero-allocation state machine helpers (`createPrologueState`, `advancePrologue`, `getPrologueHudPrompt`) that advance strictly in order across `'move'` -> `'dash'` -> `'combat'` -> `'pickup_and_equip'` -> `'enter_hub'` -> `'complete'`.

#### Scenario: Fresh run completes all four beats and enters Outpost-04 in order
- **WHEN** `createPrologueState()` starts in `'move'`
- **AND** `advancePrologue` receives `{ type: 'move', distanceMeters: 4.0 }`, `{ type: 'dash' }`, three `{ type: 'defeat_hostile' }` events, `{ type: 'pickup_item' }`, `{ type: 'equip_item' }`, and `{ type: 'enter_hub' }`
- **THEN** the state steps through `'move'`, `'dash'`, `'combat'`, `'pickup_and_equip'`, `'enter_hub'`, and `'complete'`
- **AND** the third hostile defeat sets `sampleItemSpawned = true`
- **AND** equipping the picked-up Common item sets `outpostGateOpen = true` and enters `'enter_hub'`
- **AND** entering Outpost-04 sets `prologueCompleted = true`.

#### Scenario: Out-of-order and duplicate events are deterministic no-ops
- **WHEN** `advancePrologue` receives an event belonging to a later or earlier step (such as `'dash'` during `'move'` or `'equip_item'` before `'pickup_item'`)
- **THEN** it returns the exact prior state reference unchanged with zero side effects.

### Requirement: K-04 Internal Self-Talk Prompts and Zone 1 Unlock Gate
Each prologue beat SHALL provide a 1-line hard sci-fi prompt from `speaker: 'k04-internal'` with zero fantasy or film-set terms, and `isZone1UnlockedByPrologue(state)` SHALL return `true` only after both `prologueCompleted` and `firstHubBriefingComplete` are `true`.

#### Scenario: HUD prompts use k04-internal hard sci-fi voice at every step
- **WHEN** `getPrologueHudPrompt(state)` is called for each `PrologueStep`
- **THEN** `speaker` is `'k04-internal'` and `line` is a non-empty single line mentioning K-04 or Outpost-04 without fantasy or film-set terminology.

#### Scenario: Sector 1 Zone 1 remains locked until prologue and first hub briefing finish
- **WHEN** `enter_hub` completes the prologue corridor (`prologueCompleted === true`, `firstHubBriefingComplete === false`)
- **THEN** `isZone1UnlockedByPrologue(state)` returns `false`
- **AND** after `advancePrologue(state, { type: 'complete_hub_briefing' })` sets `firstHubBriefingComplete = true`, `isZone1UnlockedByPrologue(state)` returns `true`.
