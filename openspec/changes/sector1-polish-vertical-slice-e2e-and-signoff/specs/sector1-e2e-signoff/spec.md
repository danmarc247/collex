# sector1-e2e-signoff Specification

## ADDED Requirements

### Requirement: Full-Loop Deterministic E2E Acceptance Suite
The E2E test suite SHALL execute a complete deterministic run booting with `/?test=1&seed=7&forceWebGL=1`, walking through Title, Outpost-04 hub workflows, Sector 01 deployment, combat encounters, capstone boss defeat, and extraction back to Outpost-04 with zero console or page errors.

#### Scenario: Title to Outpost-04 transition and hub interactions
- **GIVEN** the game is launched with `/?test=1&seed=7&forceWebGL=1`
- **WHEN** the player clicks start and navigates Outpost-04 hub workflows including shop purchase and stash deposit
- **THEN** hub state updates correctly without console errors or page faults

#### Scenario: Sector 01 combat and capstone boss extraction loop
- **GIVEN** the player deploys from Outpost-04 into Sector 01 with seed `7`
- **WHEN** the player completes combat encounters, defeats the 3-phase boss, and extracts back to Outpost-04
- **THEN** simulation records successful extraction with zero errors logged

### Requirement: Capstone Boss 3-Phase Choreography & Extraction
The simulation SHALL execute the 3-phase capstone boss encounter and ensure successful extraction back to Outpost-04 upon boss defeat without errors.

#### Scenario: Boss phase 1 to phase 3 choreography progression
- **GIVEN** the player engages the capstone boss in Sector 01
- **WHEN** simulation steps process HP thresholds across Phase 1, Phase 2, and Phase 3
- **THEN** boss choreography updates attack patterns and spawns add waves deterministically

#### Scenario: Boss defeat and extraction return to Outpost-04
- **GIVEN** the capstone boss reaches `0` HP in Phase 3
- **WHEN** fatal damage is processed and extraction portal is triggered
- **THEN** player returns to Outpost-04 hub with rewards and debrief trigger

### Requirement: Performance Benchmark Frame Budget Gate
The performance benchmark runner via `window.__game.bench(60)` SHALL maintain `frameMs.p95 <= 16.6 ms` and `simStepMs < 4 ms` under heavy 30-enemy combat load.

#### Scenario: Benchmark runner executes 60 frames under combat load
- **GIVEN** a heavy 30-enemy combat scene loaded with `?test=1&seed=7`
- **WHEN** `window.__game.bench(60)` is invoked in test mode
- **THEN** benchmark executes 60 simulation and render ticks without dropping frames

#### Scenario: Frame budget meets p95 and simulation step limits
- **GIVEN** benchmark results from 60 frames under combat load
- **WHEN** metrics are evaluated against performance budgets
- **THEN** `frameMs.p95` is `<= 16.6 ms` and `simStepMs` is `< 4 ms`

### Requirement: Draw Call and Light Count Stability Gate
The rendering engine SHALL maintain `drawCalls <= 300` (the mid-tier limit of `GAME.md`) across hub and 30-enemy combat, and maintain a stable `PointLight` count across adaptive resolution steps.

#### Scenario: Draw calls remain within budget during intense combat
- **GIVEN** active 30-enemy combat scene rendering via WebGPU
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

### Requirement: Owner Review Package and Traceability Validation
The release sign-off workflow SHALL generate an automated fixed-camera screenshot gallery, verify the `dist-stable/` build, and pass `npm run spec:trace` with zero errors.

#### Scenario: Automated screenshot gallery captures key vertical slice moments
- **GIVEN** the sign-off review pipeline is triggered
- **WHEN** automated fixed-camera captures run for Outpost-04 hub, Proving Bay, combat, and boss phases
- **THEN** a complete review gallery is successfully generated in artifacts

#### Scenario: Build verification and spec traceability checks pass with zero errors
- **GIVEN** the production build and spec traceability scripts are executed
- **WHEN** `npm run build` and `npm run spec:trace` run against the workspace
- **THEN** build completes successfully and spec trace check reports zero errors
