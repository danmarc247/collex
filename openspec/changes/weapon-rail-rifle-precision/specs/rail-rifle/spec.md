# Delta Spec: weapon-rail-rifle-precision

## ADDED Requirements

### Requirement: Rail-Rifle Tiers 1–3 Baseline Mechanics
The simulation MUST define the base Rail-Rifle family across Tiers 1 through 3, implementing high-velocity piercing projectile mechanics, base damage scaling, energy consumption per shot, and base range attributes.
#### Scenario: Tier 1 to 3 rail-rifle stats and piercing raycast
- **When** a player fires a Tier 1, 2, or 3 rail rifle with sufficient energy,
- **Then** the simulation performs a deterministic piercing raycast through the ECS world, damaging up to the tier-specified maximum enemy count, consuming exact energy, and emitting a piercing event.

### Requirement: Standing-Still Critical Hit Ramp (`stillCritPct`)
The simulation MUST track player movement state and apply a standing-still critical hit chance multiplier (`stillCritPct`) that accumulates linearly up to a cap when the player remains completely stationary for a configured duration.
#### Scenario: Crit ramp accumulation while stationary
- **When** the player remains motionless for 1.0 second,
- **Then** the rail-rifle `stillCritPct` increases by 15% per quarter-second up to a maximum of 60%, and resets instantly upon any movement input.

### Requirement: Long-Range Telegraph Interruption
The simulation MUST detect high-value enemy channel or attack telegraphs intercepted by high-tier rail-rifle impacts at long ranges, applying an interruption impulse or stagger state.
#### Scenario: Interrupting an enemy telegraph at long range
- **When** a rail-rifle projectile hits an enemy currently channeling a ranged telegraph at distance >= 15m,
- **Then** the enemy's channel state is immediately interrupted, staggering the target for 1.5 seconds.

### Requirement: Tier 4–6 Unique Variants
The simulation and engine MUST implement unique variant behaviors for Tiers 4, 5, and 6: Tier 4 (Overcharge Capacitor - periodic massive blast), Tier 5 (Split-Rail Dual-Trace - twin parallel piercing beams), and Tier 6 (Singularity Core - gravitational micro-pull on impact).
#### Scenario: Tier 6 Singularity Core gravitational pull
- **When** a Tier 6 Rail-Rifle projectile impacts a surface or enemy,
- **Then** it spawns a temporary gravitational micro-pull singularity at the hit location, dragging nearby minor enemies 1.5m toward the center over 0.5 seconds.

### Requirement: Rail-Tracer VFX and Render Sync
The engine renderer MUST render high-velocity glowing rail tracers and impact sparks using Three.js TSL materials and instanced line/ribbon geometry synced from ECS simulation events without mutating simulation state.
#### Scenario: Rail-tracer rendering and cleanup
- **When** a rail-rifle fire event occurs in the simulation,
- **Then** the render system spawns a fading TSL additive tracer line that persists for exactly 2 frames and decays cleanly without affecting game state.
