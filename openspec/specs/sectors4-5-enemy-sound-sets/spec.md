# sectors4-5-enemy-sound-sets Specification

## Purpose

Defines the generated sound sets of the Sector IV and V enemies and bosses.

## Requirements

### Requirement: Sector 4 Bleached Space Enemy Sound Sets
The engine SHALL generate distinct procedural ZzFX sound sets for Sector 4 enemies (`drafting_drone`, `cryo_lock_warden`, `vellum_phantom`, `monochrome_auditor`) and the Sector 4 Zone Boss (`ink_colossus`), reflecting sterile clinical tones and ink-fluid tension mechanics.

#### Scenario: Drafting drone fires volley
- **WHEN** `drafting_drone` enters attack state and executes suppression volley
- **THEN** engine triggers `drafting_attack` procedural sound with polyphony cap `maxPerFrame: 4` and gain ceiling `0.35`

#### Scenario: Ink Colossus unleashes high-voltage arc
- **WHEN** `ink_colossus` executes boss phase transition or heavy stomp attack
- **THEN** engine triggers `colossus_shock` procedural sound with deep capacitor charge and high-voltage arcing

### Requirement: Sector 5 Signal Collapse Enemy Sound Sets
The engine SHALL generate distinct procedural ZzFX sound sets for Sector 5 enemies (`synaptic_weaver`, `astrolabe_arbiter`, `void_fracture_hound`) and Sector 5 Bosses (`masked_wraith` and `pale_sovereign`), reflecting bit-crushed glitches, tectonic sub-bass, and multi-phase harmonic swells.

#### Scenario: Synaptic Weaver triggers quantum blink
- **WHEN** `synaptic_weaver` executes blink mechanics
- **THEN** engine triggers `weaver_blink` procedural sound with high-frequency phase-shift click

#### Scenario: Pale Sovereign initiates singularity collapse
- **WHEN** `pale_sovereign` enters final phase singularity countdown
- **THEN** engine triggers `sovereign_collapse` procedural sound with tectonic sub-bass vibration and strict polyphony ceiling
