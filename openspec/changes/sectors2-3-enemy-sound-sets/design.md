# Design: Procedural ZzFX Synthesis Palette & Polyphony Limits

## Synthesis Palette Table

| Enemy / Boss Family | State Event | ZzFX Parameter Tuple / Description | Gain Ceiling | Max Polyphony (`maxPerFrame`) |
|----------------|-------------|------------------------------------|--------------|------------------------------|
| **Sector 2: Foundry** | | | | |
| `foundry_smelter` | `aggro` | `[0.3, 120, 0.05, 0.4, 0.3, 1, 0, 0.1]` (Furnace ignition hiss) | 0.4 | 3 |
| `foundry_smelter` | `attack` | `[0.6, 80, 0.02, 0.2, 0.4, 3, -0.2, 0.2]` (Molten slag spray blast) | 0.7 | 2 |
| `ferrofluid_hound` | `telegraph` | `[0.25, 440, 0.01, 0.1, 0.15, 0, 0.3, 0.05]` (Viscous fluid warning whine) | 0.3 | 4 |
| `ferrofluid_hound` | `attack` | `[0.5, 320, 0.01, 0.15, 0.2, 1, 0.1, 0.1]` (Liquid metal pounce snap) | 0.6 | 3 |
| `sodium_arc_drone` | `attack` | `[0.45, 1200, 0.005, 0.08, 0.1, 3, 0.5, 0.3]` (Arc shortout zap) | 0.5 | 4 |
| `slag_brute` | `attack` | `[0.8, 55, 0.05, 0.3, 0.6, 2, -0.4, 0.05]` (Hydraulic piston slam) | 0.9 | 2 |
| `cobalt_leviathan` | `phase_shift` | `[1.0, 40, 0.1, 1.2, 1.5, 2, -0.6, 0.02]` (Sovereign steam roar + gear lock) | 1.0 | 1 |
| **Sector 3: Gallery** | | | | |
| `refractive_suppressor` | `aggro` | `[0.35, 1800, 0.02, 0.3, 0.3, 0, 0.1, 0.1]` (Prism resonance hum) | 0.4 | 3 |
| `prism_optic_projector` | `attack` | `[0.5, 2400, 0.01, 0.2, 0.25, 3, 0.2, 0.15]` (Laser diode focus beam) | 0.6 | 3 |
| `optic_flanker` | `attack` | `[0.4, 1600, 0.01, 0.1, 0.15, 1, 0.4, 0.1]` (Glass sweep ping) | 0.5 | 4 |
| `monolith_melee_warden` | `attack` | `[0.75, 90, 0.03, 0.25, 0.5, 2, -0.3, 0.08]` (Quartz monolith impact) | 0.8 | 2 |
| `chrome_dreadnought` | `phase_shift` | `[1.0, 60, 0.1, 1.2, 1.5, 0, -0.5, 0.03]` (Swept-fin polarized lock + harmonic hum) | 1.0 | 1 |

## Polyphony & Gain Rules
1. **Per-Frame Polyphony Caps**: Sound trigger systems must check active sound instances per enemy ID per frame against `maxPerFrame`. If exceeded, new triggers are dropped or queued with lower priority.
2. **Global Gain Ceiling**: Master sound mixing bus applies dynamic compression to ensure combined combat audio never exceeds 1.0 amplitude, protecting player hearing and audio fidelity.
3. **Deterministic Integration**: ZzFX synthesis calls derive random seed variations exclusively from the simulation seed and entity ID, ensuring 100% determinism in replay tests.
