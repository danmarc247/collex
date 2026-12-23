# sector1-combat-feel Specification

## Purpose

TBD - created by archiving change sector1-polish-combat-feel-and-feedback. Update Purpose after archive.

## Requirements

### Requirement: Two-Channel Action Response
Every player attack, dodge-cancel, skill cast, stimpack use, and parry/stagger MUST answer on at least 2 distinct channels (animation, foley sound, pooled particles, camera impulse, or HUD chip) within `<= 2` frames of input or simulation trigger.

#### Scenario: Player melee strike triggers multi-channel feedback
- **WHEN** the player executes a melee swing that connects with an enemy hitbox
- **THEN** the system MUST trigger both the weapon swing audio foley and pooled particle impact spark within `<= 2` frames.

#### Scenario: Player dodge-cancel initiates immediate channels
- **WHEN** the player inputs a dodge-cancel during recovery frames
- **THEN** the system MUST trigger the dash animation blend and dust particle burst within `<= 2` frames.

### Requirement: Deterministic Hitstop and Camera Trauma
The engine MUST apply the approved hit-stop table in 60 Hz units (two for critical or elite hits, zero for ordinary melee hits) without mutating simulation fixed-step time determinism, alongside critically damped camera trauma (`0.08–0.2 s` smoothing) that is fully disabled when `reducedMotion` is active.

#### Scenario: Critical hit triggers deterministic hitstop
- **WHEN** an isolated critical strike hits an enemy during normal play with motion enabled
- **THEN** the renderer MUST pause simulation advancement for two 60 Hz frame intervals while preserving exact fixed-step state integrity.

#### Scenario: Camera trauma disabled under reduced motion
- **WHEN** `reducedMotion` preference is enabled in player settings and camera trauma is triggered
- **THEN** the camera translation offset MUST remain zero without any directional kick or spring oscillation.

### Requirement: Toggleable World-Space Combat Telemetry
The system MUST provide toggleable Troika World-Space Combat Telemetry (`WorldTextLayer`) rendering crisp floating damage numbers, critical callouts, ailment procs (`BURN`, `SHOCK`, `POISON`), and `STAGGER BREAK` banners with zero per-frame memory allocation via object pooling.

#### Scenario: Telemetry disabled via player options
- **WHEN** the player toggles off world combat telemetry in settings
- **THEN** damage numbers and ailment procs MUST NOT be rendered in world space.

#### Scenario: Zero allocation object pooling for damage text
- **WHEN** 50 simultaneous damage numbers are spawned during a mob encounter
- **THEN** the `WorldTextLayer` MUST reuse pooled text node instances resulting in zero per-frame heap allocations.

### Requirement: High-Contrast Enemy Telegraphs and Permanent Decals
Enemies and bosses MUST render high-contrast floor telegraph shapes (`>= 30` vertex steps for ranged/heavy attacks), and combat actions MUST leave persistent paint and slurry floor decals that remain for the entire Sector 01 run within GPU draw-call budgets.

#### Scenario: Boss heavy telegraph rendering
- **WHEN** a boss initiates a heavy area-of-effect telegraph attack
- **THEN** the floor projection MUST render a high-contrast geometric warning shape constructed with `>= 30` boundary steps.

#### Scenario: Persistent paint decals across sector run
- **WHEN** enemies take damage and splatter paint/slurry across Sector 01
- **THEN** the decals MUST remain visible for the entire run duration while maintaining draw calls within budget limits.
