# Design: Sector 1 Enemy Sound Sets

## Procedural Synthesis Architecture
All sound effects are synthesized programmatically using ZzFX helper functions (`z(...)` for tone oscillators and `n(...)` for filtered noise) defined in `src/engine/audio/sounds.ts`. Each sound definition specifies layers, gain (`0.15..0.85`), `pitchVar`, `reverb`, `delay`, and `maxPerFrame`.

## Concrete Recipes

### 1. Base Archetypes (`standin`, `runner`, `drone`, `enforcer`, `heretic`)

- **Stand-In** (`aggro_standin`, `attack_standin`, `hurt_standin`, `move_standin`):
  - `aggro_standin`: Low mechanical hum with brown noise sweep (`gain: 0.35`, `pitchVar: 0.04`).
  - `attack_standin`: Blunt medium impact thump (`gain: 0.5`, `pitchVar: 0.05`).
  - `hurt_standin`: Short gritty noise recoil (`gain: 0.4`, `pitchVar: 0.08`).
  - `move_standin`: Subtle scuff footstep/slide (`gain: 0.18`, `maxPerFrame: 4`).

- **Runner** (`aggro_runner`, `attack_runner`, `hurt_runner`, `move_runner`):
  - `aggro_runner`: Sharp rising frequency chirp (`gain: 0.3`, `pitchVar: 0.06`).
  - `attack_runner`: Fast slashing noise burst (`gain: 0.45`, `pitchVar: 0.07`).
  - `hurt_runner`: High-pitched brief snap (`gain: 0.35`, `pitchVar: 0.1`).
  - `move_runner`: Rapid light patter (`gain: 0.15`, `maxPerFrame: 4`).

- **Drone** (`aggro_drone`, `attack_drone`, `hurt_drone`, `move_drone`):
  - `aggro_drone`: High-frequency oscillating hover hum (`gain: 0.3`, `pitchVar: 0.02`).
  - `attack_drone`: Electronic projectile pulse (`gain: 0.4`, `pitchVar: 0.03`).
  - `hurt_drone`: Static crunch (`gain: 0.35`, `pitchVar: 0.06`).
  - `move_drone`: Continuous low rotor hum (`gain: 0.2`, `maxPerFrame: 2`).

- **Enforcer** (`aggro_enforcer`, `attack_enforcer`, `hurt_enforcer`, `move_enforcer`):
  - `aggro_enforcer`: Heavy bass rumble and low metal clang (`gain: 0.55`, `pitchVar: 0.02`).
  - `attack_enforcer`: Heavy hydraulic stomp impact (`gain: 0.65`, `pitchVar: 0.03`).
  - `hurt_enforcer`: Deep metallic groan (`gain: 0.5`, `pitchVar: 0.04`).
  - `move_enforcer`: Heavy seismic footfall (`gain: 0.35`, `maxPerFrame: 2`).

- **Heretic** (`aggro_heretic`, `attack_heretic`, `hurt_heretic`, `move_heretic`):
  - `aggro_heretic`: Eerie pink noise resonance sweep (`gain: 0.4`, `pitchVar: 0.05`).
  - `attack_heretic`: Arcane energy discharge (`gain: 0.5`, `pitchVar: 0.04`).
  - `hurt_heretic`: Distorted feedback chirp (`gain: 0.4`, `pitchVar: 0.07`).
  - `move_heretic`: Whispering robe rustle (`gain: 0.2`, `maxPerFrame: 3`).

### 2. Sector 1 Boss (`ochre_sovereign`)
- `telegraph_ochre_sovereign`: Low sub-bass swell with rising frequency slide and tremolo (`gain: 0.6`, `reverb: 0.6`).
- `attack_ochre_sovereign`: Massive sovereign shockwave impact with layered low tones and filtered white noise (`gain: 0.85`, `reverb: 0.5`).
- `phase_ochre_sovereign`: Dramatic transition shriek and resonant pulse (`gain: 0.75`, `reverb: 0.7`).
- `death_ochre_sovereign`: Cataclysmic collapse rumble with multiple echoing filter decays (`gain: 0.9`, `reverb: 0.8`).

### 3. Sector 1 Rare Affixes
- `affix:thermal_slag`: Sizzling high-temperature hiss and burn crackle (`gain: 0.45`).
- `affix:arc_conductor`: High-voltage electric zap and spark snap (`gain: 0.5`).
- `affix:corrosive_leak`: Hissing acid bubble and drip sound (`gain: 0.4`).
- `affix:armored_bulwark`: Dense metallic clang deflection (`gain: 0.55`).
- `affix:pack_commander`: Commanding tactical horn/pulse (`gain: 0.6`).
- `affix:volatile_sump`: Unstable pressurized rumble leading to rupture (`gain: 0.7`).

### 4. Event Routing Keys in `sounds.ts`
- `aggro:<kind>` -> `aggro_<kind>`
- `attack:<kind>` -> `attack_<kind>`
- `hurt:<kind>` -> `hurt_<kind>`
- `move:<kind>` -> `move_<kind>`
- `boss:telegraph:ochre_sovereign` -> `telegraph_ochre_sovereign`
- `boss:attack:ochre_sovereign` -> `attack_ochre_sovereign`
- `boss:phase:ochre_sovereign` -> `phase_ochre_sovereign`
- `boss:death:ochre_sovereign` -> `death_ochre_sovereign`
- `affix:<id>` -> `affix_<id>`
