# Specs: Audio Foley & Dynamic Ambience

## ADDED Requirements

### Requirement: 14-Surface Foley Footsteps
The audio engine MUST map player and NPC footstep events across all 14 floor surface types (concrete, metal grid, grated catwalk, dirt, gravel, mud, shallow water, deep water, glass, carpet, sand, snow, ice, wood) to distinct pure foley audio signatures without synthetic square-wave blips.

#### Scenario: Footstep triggers correct surface foley
- **When** the simulation step registers a footstep event on `surface_type: 'metal_grid'` with velocity `v = 4.2`
- **Then** the audio system dispatches a spatial 3D footstep sound sample matching the metal grid impedance profile within 1 audio frame.

### Requirement: Spatial Combat SFX Mixing
Combat sound effects (melee impacts, gunshots, energy discharges, explosions) MUST be spatialized using Three.js spatial audio listeners and mixed dynamically with distance-based attenuation and occlusion.

#### Scenario: Spatial combat attenuation
- **When** an energy discharge occurs 15 meters away behind a structural wall
- **Then** the spatial mixer applies distance attenuation and low-pass occlusion filtering corresponding to the obstruction.

### Requirement: Dynamic Zone Ambience Beds
Each game zone/Sector MUST feature a dynamic multi-layered ambience bed that responds smoothly to player positioning, weather state changes, and interior/exterior transitions.

#### Scenario: Zone ambience crossfade on zone entry
- **When** the player crosses a zone boundary from exterior dust wastes into interior industrial sector
- **Then** the ambience manager crossfades the exterior wind bed into the interior hum bed over exactly 2.0 seconds.

### Requirement: Boss Phase Audio Tension Transitions
Boss encounters MUST modulate ambience intensity and ambient drone pitch according to active boss combat phases, without generated music; the owner's boss loop stays unchanged.

#### Scenario: Boss phase transition tension spike
- **When** boss health crosses the 50% threshold triggering Phase 2
- **Then** the ambience engine raises the combat layers by 50% and shifts drone frequency down by 2 semitones within 1 second.
