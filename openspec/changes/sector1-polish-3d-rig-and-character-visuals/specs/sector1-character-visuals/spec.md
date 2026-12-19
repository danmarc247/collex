# sector1-character-visuals Specification

## ADDED Requirements

### Requirement: Unit K-04 Couture-Industrial Silhouette & Material Split
Unit K-04 SHALL render with a distinct 3-material PBR split consisting of glossy ceramic white spherical helmet and pitch-black bubble visor (`roughness: 0.10`), matte charcoal architectural carapace with crimson-lined split coat-tails (`roughness: 0.72`), asymmetric arterial-crimson right pauldron (`#FF2442`), and brushed titanium bracers/boots (`metalness: 0.82`) using `three/webgpu` and `three/tsl` materials.

#### Scenario: K-04 initial render materials
- **WHEN** Unit K-04 is spawned in Sector 01
- **THEN** its mesh materials SHALL strictly match the 3-material PBR split configuration without fallback shaders or WebGL errors

#### Scenario: K-04 visual fidelity in WebGL 2 fallback mode
- **WHEN** the game boots with `?forceWebGL=1`
- **THEN** Unit K-04 SHALL maintain identical silhouette proportions and color grading parity

---

### Requirement: Five-Weapon Attachment Synchronisation
The character rig SHALL dynamically mount weapon models for all 5 Sector 01 weapon classes (`halberd`, `baton`, `shotgun`, `rifle`, `proptool`) onto designated hand sockets with shared cached geometry and zero frame-lag swap times.

#### Scenario: Switching weapon class in inventory
- **WHEN** the player equips a different weapon class from the 5 supported types
- **THEN** the rig socket SHALL update the mounted weapon mesh within the same frame without stutter or memory leaks

#### Scenario: Weapon attachment material caching
- **WHEN** multiple actors use the same weapon class
- **THEN** weapon meshes SHALL share cached geometry and material instances

---

### Requirement: Live TSL Ailment Emissive & k04_player_light Integration
The renderer SHALL integrate `playerGlow.ts` with `heroMesh.ts` TSL `userData` emissive nodes to project live status ailment glows (Burn, Poison, Shock, Low-HP) against dark wet concrete without bloom blowout (`threshold: 0.94`).

#### Scenario: Applying burn ailment to K-04
- **WHEN** Unit K-04 acquires the burn status ailment
- **THEN** the TSL emissive node SHALL pulse with sodium amber light while maintaining bloom threshold compliance

#### Scenario: Low-HP warning glow
- **WHEN** K-04 integrity falls below 25 percent
- **THEN** an arterial crimson pulse SHALL emit from the carapace without washing out scene contrast

---

### Requirement: Soft 1024/2048px Character Shadows & Watertight Ceiling Framing
The renderer SHALL generate texel-snapped PCF shadows (`low`/`mid` graphics tiers: `1024`, `high`/`ultra` tiers: `2048`, `radius: 2.5`) with zero shadow acne and pure `#000000` matte ceilings over all unwalkable walls and voids.

#### Scenario: Shadow rendering across quality tiers
- **WHEN** shadow quality is set to ultra
- **THEN** shadow map resolution SHALL be 2048px withPCF filtering and zero shadow acne on brutalist geometry

#### Scenario: Ceiling and void framing
- **WHEN** the camera pans across sector boundaries
- **THEN** unwalkable ceilings and void spaces SHALL render as pure `#000000` matte black without light bleeding

---

### Requirement: Orbital 3D K-04 Rig Viewport in Character Sheet Modal
Inside the 3-column Character Sheet modal (`[I]`), the UI SHALL provide a live orbital 3D viewport supporting mouse drag, touch, keyboard, and gamepad rotation showing the equipped weapon, calibration glow, and active ailments, strictly pausing the render loop upon modal close at `<= 16.6 ms`.

#### Scenario: Interacting with character sheet orbital viewport
- **WHEN** the player opens the Character Sheet modal and drags across the 3D viewport
- **THEN** the K-04 rig SHALL smoothly rotate in 3D space while maintaining 60 FPS performance

#### Scenario: Closing character sheet modal
- **WHEN** the player closes the Character Sheet modal
- **THEN** the orbital viewport render loop SHALL immediately pause to free GPU resources
