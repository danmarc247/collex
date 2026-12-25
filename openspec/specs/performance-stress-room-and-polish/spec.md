# performance-stress-room-and-polish Specification

## Purpose

Hardens Collex against telemetry and gameplay/save exploits, adds brief randomized place-entry glitch bursts, optimizes simulation, Three.js r188 WebGPU/TSL rendering, HUD/DOM, audio, and first-zone loading for sustained 60 FPS crowd combat with zero visual fidelity loss, introduces a lazy-loaded Debug Stress Benchmark Room, and raises dialogue and hub/HUD craft quality.

## Requirements

### Requirement: Zero Outbound Telemetry and Exploit Resistance
The game SHALL ship zero outbound telemetry, beacons, analytics SDKs, or external fetch calls, disable CLI telemetry in verification scripts, and reject combat, progression, economy, and save exploits deterministically.

#### Scenario: Static guard proves zero outbound telemetry
- **WHEN** `tests/unit/security/noTelemetry.test.ts` inspects `src/`, `index.html`, `package.json`, and `scripts/impact-plan.ts`
- **THEN** zero telemetry beacons, sockets, analytics SDKs, or external fetches exist and OpenSpec CLI invocations set `OPENSPEC_TELEMETRY=0`, `OPENSPEC_NO_UPDATE_CHECK=1`, and `DO_NOT_TRACK=1`

#### Scenario: Combat, progression, economy, and save exploits are blocked
- **WHEN** automated exploit regression suites exercise orb-walk backswing cancels, mid-cast skill unbinds, combat retention gear-swap heals, Sector II floor skips, post-clear boss checkpoint reuse, summoned add loot/kill credit, prologue/finale bypasses, locked-item socketing, recursive socket saves, prototype-key smuggling, and out-of-bounds save values
- **THEN** every exploit is rejected cleanly without breaking legitimate progression or determinism

### Requirement: Brief Randomized Place-Entry Glitch Bursts
The orbital arrival overlay SHALL layer a brief, randomized 170–310 ms burst of 2–3 distinct micro-glitch effects from a 10-effect approved-palette deck on place entry without repeating back-to-back, while remaining bypassed under `?test=1`, `reducedMotion`, and `reduceFlashing`.

#### Scenario: Arrival burst rolls distinct brief effects and decays cleanly
- **WHEN** `rollEntryGlitchBurst` and `renderEntryGlitchBurst` run across consecutive place arrivals
- **THEN** each arrival rolls 2 or 3 distinct effects with duration in 170–310 ms (clamped to overlay duration), uses only `ORBITAL_GLITCH_PALETTE` hex values, never repeats back-to-back, and draws zero operations once `elapsedMs >= durationMs`

### Requirement: 60 FPS Crowd Combat Performance and Fast First-Zone Loading
Simulation, 3D rendering, HUD/DOM sync, audio, and first-zone loading SHALL eliminate per-frame GC storms, redundant shader/PBR work on solid black wall caps, runtime shader recompiles, GPU leaks, and artificial loading waterfalls with zero visual fidelity loss.

#### Scenario: Simulation step, route fill, and crowd combat stay inside 60 FPS budgets
- **WHEN** benchmarks run on the largest 176x176 route grid and 60–180 awake combat crowds with active kills, projectiles, skills, and ailments
- **THEN** `route.bench.ts` `fill` median is under 2 ms, crowd combat steps stay well under 4 ms with zero full-map walkable-tile clone spikes on kills, and snapshots remain bit-for-bit deterministic per seed

#### Scenario: Wall ceiling caps, TSL shaders, crowd rigs, and first-zone loading uphold Three.js r188 best practices
- **WHEN** levels build and render on WebGPU and WebGL 2 fallback across hubs and combat zones
- **THEN** unwalkable ceiling caps render via position-only unlit `MeshBasicNodeMaterial` with identical color and depth occlusion, `playerGlowRig.light` stays `visible = true` at `intensity = 0`, GLTF/skeleton/weapon-cache resources dispose cleanly with zero use-after-free, unused prop and boss GLBs are skipped on Zone 0 and Outpost-04, and Title idle preloading warms Zone 0 and Outpost-04 assets without blocking boot

### Requirement: Debug Stress Benchmark Room
The lazy-loaded Debug Atlas SHALL include a Stress Benchmark Room that enters a clean proving arena with god mode enabled, progressively spawns escalating waves of mixed enemy archetypes, and displays live FPS, P95 frame ms, draw calls, triangles, active enemy count, and the highest sustained 60 FPS enemy ceiling.

#### Scenario: Progressive wave ramp tracks enemy pressure and 60 FPS ceiling
- **WHEN** the Debug Stress Benchmark Room starts a ramp and ticks across multiple wave intervals
- **THEN** enemy count escalates deterministically in waves, live telemetry updates without layout thrash, and resetting or closing restores clean state without leaking timers or listeners

### Requirement: Scrutinized Zero-Slop Dialogue and Hand-Authored Craft
All Ink dialogue, fallback operator tables, item flavors, hub signage, and HUD typography SHALL avoid mechanical AI clichés, keep distinct operator voices, fix speaker/typing/audio bugs, and preserve strong legibility in both dark and high-key white hubs.

#### Scenario: Dialogue compilation, voice differentiation, and hand-authored hub/HUD polish pass all checks
- **WHEN** `npm run story:build` and all story, dialogue typing, voice, hub, and visual checks run
- **THEN** `story/act3.ink` Solis knots use `#speaker:solis`, `.story-remark` spans stay unvoiced, syllable audio buffers are cached, Space/click skips typing without latching `reducedMotion`, hub headers stay high-contrast in Outpost IV white mode, and distinct hub signage, fixtures, and varied item flavors render cleanly with zero forbidden words
