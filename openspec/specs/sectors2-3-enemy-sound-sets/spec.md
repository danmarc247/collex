# sectors2-3-enemy-sound-sets Specification

## Purpose

TBD - created by archiving change sectors2-3-enemy-sound-sets. Update Purpose after archive.

## Requirements

### Requirement: Sector 2 Foundry Enemy & Boss Audio Profiles
The game engine SHALL synthesize unique procedural ZzFX sound sets for Sector 2 Foundry & Ferrofluid enemies (`foundry_smelter`, `ferrofluid_hound`, `sodium_arc_drone`, `slag_brute`) and boss (`cobalt_leviathan`), featuring industrial furnace hisses, hydraulic piston impacts, ferrofluid squelches, and sovereign phase-shift steam roars.

#### Scenario: Smelter Furnace Aggro and Attack Audio Trigger
- **WHEN** A `foundry_smelter` enters aggro or executes a thermal slag attack in Sector 2
- **THEN** The ZzFX synthesizer SHALL generate the corresponding industrial furnace hiss or molten spray sound with gain <= 0.7 and polyphony <= 3.

#### Scenario: Cobalt Leviathan Phase Shift Steam Roar
- **WHEN** The `cobalt_leviathan` boss reaches 66% or 33% HP phase threshold and executes a phase shift
- **THEN** The audio system SHALL trigger the sovereign steam roar and gear lock sound tuple with 0.8s invulnerability synchronization and gain 1.0.

### Requirement: Sector 3 Gallery Enemy & Boss Audio Profiles
The game engine SHALL synthesize unique procedural ZzFX sound sets for Sector 3 Gallery & Optic enemies (`refractive_suppressor`, `prism_optic_projector`, `optic_flanker`, `monolith_melee_warden`) and boss (`chrome_dreadnought`), featuring glass resonance hums, laser diode focus beams, quartz monolith impacts, and polarized swept-fin phase shifts.

#### Scenario: Optic Projector Laser Attack Audio Trigger
- **WHEN** A `prism_optic_projector` fires its laser focus beam in Sector 3
- **THEN** The ZzFX synthesizer SHALL generate the laser diode focus sound tuple with gain <= 0.6 and polyphony <= 3.

#### Scenario: Chrome Dreadnought Phase Shift Harmonic Hum
- **WHEN** The `chrome_dreadnought` boss triggers a 3-panel phase transition
- **THEN** The audio system SHALL trigger the polarized harmonic lock sound tuple with gain 1.0 and max polyphony 1.

### Requirement: Audio Polyphony and Gain Safeguards
The audio playback manager SHALL enforce strict per-frame polyphony limits and global gain ceilings across all enemy sound events to maintain combat clarity and prevent audio clipping.

#### Scenario: Enforcing Polyphony Caps During Swarm Encounters
- **WHEN** Multiple swarm enemies trigger simultaneous attack sounds exceeding `maxPerFrame`
- **THEN** Excess sound triggers SHALL be dropped or deferred without distorting the audio mix or exceeding master gain ceilings.
