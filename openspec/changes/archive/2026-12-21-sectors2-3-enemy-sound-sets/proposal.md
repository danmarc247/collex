# Proposal: Sector 2 & Sector 3 Enemy & Boss Sound Sets

## Acoustic Identity & Concept
Sector 2 (Foundry & Ferrofluid) and Sector 3 (Gallery & Optic) introduce distinct industrial and optical acoustic identities into Collex's procedural ZzFX sound synthesis engine:

1. **Sector II (Foundry & Ferrofluid)**:
   - **Acoustic Texture**: Molten industrial hiss, high-pressure hydraulic piston releases, deep slag clangs, and metallic friction scraping.
   - **Enemies**: `foundry_smelter` (furnace roar + heavy thermal sizzle), `ferrofluid_hound` (viscous fluid squelch + rapid metallic pitter-patter), `sodium_arc_drone` (electric arc crackle + high-frequency whine), `slag_brute` (massive hydraulic impact + low-frequency structural groan), and **`cobalt_leviathan`** (sovereign mechanical bass roar + hydraulic gear grinding + high-pressure steam blast at phase transitions).

2. **Sector III (Gallery & Optic)**:
   - **Acoustic Texture**: High-purity glass resonance, razor-sharp laser focus hums, resonant crystal chimes, and holographic pulse sweeps.
   - **Enemies**: `refractive_suppressor` (optic prism hum + refractive pulse chirp), `prism_optic_projector` (laser diode whine + diffraction chime), `optic_flanker` (swift glass friction sweep + harmonic ping), `monolith_melee_warden` (heavy monolithic quartz impact + low resonance chime), and **`chrome_dreadnought`** (swept-fin resonant drone + high-frequency polarized beam hum + multi-panel hydraulic lock noise at phase shifts).

## Integration Architecture
- Fully deterministic ZzFX parameter tuples (`[volume, frequency, attack, sustain, release, waveShape, pitchBend, frequencyVariation, ... ]`) tied strictly to ECS component triggers (`aggro`, `telegraph`, `attack`, `hurt`, `death`).
- Polyphony capped via `maxPerFrame` pools to prevent audio clipping and sustain spatial audio clarity during chaotic multi-pack swarm encounters.
