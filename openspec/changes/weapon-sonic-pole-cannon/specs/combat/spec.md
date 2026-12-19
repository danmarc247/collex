# Spec Deltas: weapon-sonic-pole-cannon

## ADDED Requirements

### Requirement: Halberd 3-Hit Cleave Combo and Finisher
The `halberd` weapon family MUST execute a deterministic 3-hit combo consisting of two horizontal/vertical cleaves followed by a 360-degree rotational finisher, updating hitboxes and stagger states in `src/sim`.

#### Scenario: Halberd combo progression and finisher
- **Given** a player equipped with a Tiers 1–6 sonic pole-cannon in simulation state
- **When** the player inputs three successive attack actions within the combo window
- **Then** simulation steps 1 and 2 execute directional cleaves, and step 3 executes a 360-degree rotational finisher hitting all adjacent entities within range.

### Requirement: Paint-Arc Splattering and Stagger Curves
Halberd attacks MUST emit paint-arc splatter particles and apply tiered stagger curves to struck targets based on weapon tier and combo stage.

#### Scenario: Paint-arc splatter and stagger application
- **Given** an active halberd swing in simulation
- **When** the weapon arcs through space during a cleave or finisher
- **Then** paint splatter emission events are triggered, and target entities receive deterministic stagger velocity curves according to weapon tier parameters.

### Requirement: Tier 4–6 Unique Variants and TSL Sonic-Wave FX
Tiers 4–6 halberd variants MUST feature unique mechanical traits and render procedural TSL sonic-wave shockwave FX via Three.js TSL nodes.

#### Scenario: Tier 4–6 sonic wave rendering and variants
- **Given** a Tier 4, 5, or 6 sonic pole-cannon equipped and active in the renderer
- **When** the finisher or special ability is triggered
- **Then** TSL sonic-wave distortion nodes render expanding concentric wavefronts on the WebGPURenderer without modifying simulation state.
