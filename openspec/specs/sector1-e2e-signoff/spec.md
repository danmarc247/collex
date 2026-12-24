# sector1-e2e-signoff Specification

## Purpose

The automatic run through the whole of Sector I and what it has to prove.

## Requirements

### Requirement: One whole run without an error
The running game SHALL carry a character from Outpost-04 through a Zone of Sector I, its boss and back without a console error, a page error or a game fault.

#### Scenario: Title to Outpost-04 transition and hub interactions
- **WHEN** a new character starts from the title and, at Outpost-04, buys an item and stores it in the stash
- **THEN** the price is paid, the item lies in the stash and no error is reported

#### Scenario: Sector 01 combat and capstone boss extraction loop
- **WHEN** the character takes the gate to a Zone with seed 7, fights on all three floors, defeats the boss and takes the exit
- **THEN** the character stands at Outpost-04 again and no error is reported

### Requirement: Capstone Boss 3-Phase Choreography & Extraction
The simulation SHALL execute the 3-phase capstone boss encounter and ensure successful extraction back to Outpost-04 upon boss defeat without errors.

#### Scenario: Boss phase 1 to phase 3 choreography progression
- **GIVEN** the player engages the capstone boss in Sector 01
- **WHEN** simulation steps take the boss below 66 % and 33 % of its health
- **THEN** boss choreography updates attack patterns and spawns add waves deterministically

#### Scenario: Boss defeat and extraction return to Outpost-04
- **GIVEN** the capstone boss reaches `0` HP in Phase 3
- **WHEN** fatal damage is processed and extraction portal is triggered
- **THEN** player returns to Outpost-04 hub with rewards and debrief trigger

### Requirement: Benchmark under a crowd
`window.__game.bench(60)` SHALL measure frame time, simulation time and draw calls while 30 enemies fight. The limits stand in `GAME.md`.

#### Scenario: Benchmark runner executes 60 frames under combat load
- **GIVEN** a heavy 30-enemy combat scene loaded with `?test=1&seed=7`
- **WHEN** `window.__game.bench(60)` is invoked in test mode
- **THEN** benchmark executes 60 simulation and render ticks without dropping frames

### Requirement: Draw Call and Light Count Stability Gate
The rendering engine SHALL maintain `drawCalls <= 300` (the mid-tier limit of `GAME.md`) across hub and 30-enemy combat, and maintain a stable `PointLight` count across adaptive resolution steps.

#### Scenario: Draw calls remain within budget during intense combat
- **GIVEN** an active combat scene with 30 enemies
- **WHEN** renderer performance statistics are queried
- **THEN** total draw calls count is `<= 300`

#### Scenario: Point light count remains stable across resolution scaling
- **GIVEN** dynamic adaptive resolution scaling is triggered during gameplay
- **WHEN** resolution scale factor shifts between `0.5` and `1.0`
- **THEN** active `PointLight` count remains completely stable without leaks

### Requirement: Exposure and Luminance Quality Guard
Reference screenshot capture SHALL maintain mean luminance within `35–55 / 255` with `< 1%` clipped highlights and `< 18%` crushed shadows.

#### Scenario: Reference shot luminance falls within acceptable range
- **GIVEN** the fixed reference hero camera with HUD hidden
- **WHEN** image mean luminance is calculated across pixels
- **THEN** mean luminance falls within the inclusive `35–55 / 255` range

#### Scenario: Highlight clipping and shadow crushing stay below thresholds
- **GIVEN** reference screenshot pixel histograms
- **WHEN** clipped highlights and crushed shadows are quantified
- **THEN** clipped highlights are `< 1%` and crushed shadows are `< 18%`

### Requirement: Typography Floor and Banned Terminology Guard
All seven Sector I UI overlays SHALL maintain a computed font floor of `>= 12px` at `1280×720` and `3840×2160` resolutions, and the UI SHALL contain zero banned film-set terms.

#### Scenario: Computed font size meets minimum threshold across all overlays
- **GIVEN** all seven Sector I HTML/CSS HUD overlays rendered at `1280×720` and `3840×2160`
- **WHEN** computed font sizes are inspected via DOM inspection
- **THEN** every computed font size is `>= 12px`

#### Scenario: UI text scan confirms zero occurrences of banned film-set terms
- **GIVEN** the complete string content across all UI overlays and dialogue trees
- **WHEN** an automated text scan searches for banned film-set terms (e.g. slate, director, reel, stage)
- **THEN** zero occurrences are found, apart from listed lines that another spec prescribes or that use a word in its everyday sense; "action" and "cut" are allowed in their everyday sense

### Requirement: Build and traceability
The production build SHALL succeed, and every scenario of this change SHALL have a test or a recorded check.

#### Scenario: Build verification and spec traceability checks pass with zero errors
- **WHEN** `npm run build` and `npm run spec:trace` run against the workspace
- **THEN** the build completes and the trace check reports no error for this change
