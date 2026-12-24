# player-dynamic-glow Specification

## Purpose

The light K-04 carries and how it changes while an ailment is active.

## Requirements

### Requirement: Persistent Non-Shadow-Casting Player PointLight
The actor view SHALL attach exactly one persistent `THREE.PointLight` (`castShadow = false`) to the player rig at creation time and NEVER add or remove it during gameplay. The light SHALL track the player's interpolated world position at chest/visor height (`y = 1.25 m`) and stay within the 60 FPS frame budget (`<= 0.3 ms` CPU update overhead).

#### Scenario: Player PointLight exists once and never casts shadows
- **GIVEN** the game boots into `hub` or `tenement` with `?test=1&seed=7&forceWebGL=1`
- **WHEN** `await frame()` completes
- **THEN** the scene contains one persistent player light named `k04_player_light` with `castShadow === false`
- **AND** its `intensity > 0` and `distance > 0`

### Requirement: Baseline Suit Telemetry Glow
When no ailment is active, the player light and TSL emissive accent SHALL reflect baseline K-04 telemetry:
- Default color: industrial cyan (`#37e6ff`), subtle breathing modulation driven by simulation/render phase.
- Dodge burst: brief intensity boost during `Player.state === 'dodge'`.
- Low HP (`hp / max <= 0.25`): rhythmic crimson-amber warning pulse (`#d63a2f`).
- Static Debt (`Player.staticDebt > 0`): proportional emissive charge lift on the visor/rim.

#### Scenario: Low HP shifts baseline player glow toward warning pulse
- **GIVEN** the player has no active ailments and HP is reduced to `<= 25%` of max HP
- **WHEN** `await frame()` renders
- **THEN** the player light color shifts from baseline cyan toward the low-HP crimson-amber warning hue
- **AND** `heroMesh.material.userData.ailmentStrength` reflects the warning pulse without exceeding bloom safety bounds

### Requirement: Ailment-Driven Light and TSL Material Glow
When ailments are active in the simulation, the renderer SHALL project read-only state into `k04_player_light` and K-04's TSL `userData` uniforms: `burn` uses flickering sodium-orange (`#ff6a1a`), `poison` uses slow pulsing acid-green (`#76e62e`), and `shock` uses stepped crackling arc-cyan (`#7ceeff`). Multi-ailment states SHALL blend deterministically weighted by active stack intensity with total emissive clamped to `<= 3.2`.

#### Scenario: Active Burn changes player light and TSL glow to flickering sodium-orange
- **GIVEN** the player has active `burn` (`stacks: 1`) in `?test=1&seed=7&forceWebGL=1`
- **WHEN** `await frame()` renders across 10 frames
- **THEN** `k04_player_light` color matches the `burn` hue (`r > g > b`)
- **AND** `k04_body.material.userData.ailmentStrength > 0`
- **AND** `k04_player_light.intensity` varies over time (flicker waveform) while staying within `[min, max]` bounds

#### Scenario: Active Poison and Shock produce distinct color signatures
- **GIVEN** the player is inflicted with `poison`, rendered, then cleansed and inflicted with `shock` and rendered
- **WHEN** `k04_player_light.color` is sampled for each state
- **THEN** `poison` produces a green-dominant color (`g > r` and `g > b`)
- **AND** `shock` produces a cyan-blue-dominant color (`b >= g > r`)

#### Scenario: Renderer never changes ailment state
- **GIVEN** an active ailment in the simulation
- **WHEN** `ActorsView.update()` and `pipeline.render()` execute
- **THEN** `summarizeAilments(sim)` before and after rendering is deeply identical

### Requirement: WebGPU and WebGL 2 Fallback Parity & Quality Tiers
All glow material logic SHALL be authored in `three/tsl` (`MeshPhysicalNodeMaterial`) with zero raw GLSL, `ShaderMaterial`, or `onBeforeCompile`, and SHALL compile and render without console or WebGL errors under `?forceWebGL=1`. On quality tier `low`, secondary ailment particles SHALL be disabled and light distance scaled by `0.75×`, while the TSL emissive rim and point light color remain active.

#### Scenario: WebGL 2 fallback renders ailment glow cleanly
- **GIVEN** the game runs `tenement` with seed 7 on WebGL 2 in Chromium
- **WHEN** `burn`, `poison`, and `shock` are triggered in sequence via debug/test hooks and rendered
- **THEN** the light has a colour of its own for each, and no page error, console error or shader warning occurs

### Requirement: Gritty Industrial HUD Ailment Counters
The HTML/CSS HUD SHALL render compact status chips whenever any ailment has `active === true` OR `buildup > 0`:
- Displays ailment short code/name (`BURN`, `TOXIN`, `ARC`), stack badge (`xN` when `stacks > 1`), countdown bar (`remainingSteps / durationSteps`), or buildup fill bar (`buildup / threshold`), and immunity indicator when `immunitySteps > 0`.
- Meets WCAG AA contrast (`>= 4.5:1` for text) and uses distinct icons/labels so status is readable without relying on color alone.

#### Scenario: HUD displays active ailment chip and clears on expiry
- **GIVEN** the player has active `burn` (`stacks: 2`)
- **WHEN** HUD state syncs after `step()`
- **THEN** the HUD store exposes an active `burn` entry with `stacks: 2` and `remainingSteps > 0` for the countdown bar
- **AND** after `burn` expires or is cleansed, the store resets the stack count and timer to zero and the chip is hidden when `buildup === 0` and `immunitySteps === 0`
