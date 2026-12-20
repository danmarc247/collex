# Design: Sector 4 & 5 Procedural Sound Synthesis Palette

## Procedural Synthesis Palette (ZzFX Parameter Maps)

All sound effects for Sector 4 and Sector 5 enemies are generated procedurally via ZzFX parameter arrays, ensuring zero external audio file dependencies and strict determinism.

| Entity / State | Sound ID | ZzFX Parameters / Synthesis Recipe | Max Polyphony / Gain Ceiling |
|---|---|---|---|
| **Drafting Drone** | `drafting_aggro` | `[1.1, .1, 440, .05, .05, .2, 1, 2, 0, 0, 0, 0, .02]` (High-frequency sweep) | `maxPerFrame: 2`, Gain: `0.3` |
| | `drafting_attack` | `[1.8, .08, 880, .03, .08, .15, 2, 3, 0, 0, 0, 0, .01]` (Volley snap) | `maxPerFrame: 4`, Gain: `0.35` |
| **Cryo-Lock Warden** | `warden_telegraph` | `[0.9, .4, 120, .2, .2, .4, 0, 1, 0, 0, 0, 0, .05]` (Resonant low thud) | `maxPerFrame: 2`, Gain: `0.4` |
| | `warden_pulse` | `[2.1, .6, 220, .3, .4, .6, 3, 2, 0, 0, 0, 0, .08]` (Icy crystal pulse) | `maxPerFrame: 1`, Gain: `0.45` |
| **Vellum Phantom** | `vellum_ambush` | `[1.5, .2, 600, .1, .1, .3, 1, 1.5, 0, 0, 0, 0, .04]` (Paper tear whoosh) | `maxPerFrame: 3`, Gain: `0.3` |
| **Monochrome Auditor** | `auditor_drain` | `[0.8, .5, 180, .4, .3, .5, 0, 0.5, 0, 0, 0, 0, .06]` (Draining hum) | `maxPerFrame: 2`, Gain: `0.35` |
| **Ink Colossus (Boss)** | `colossus_shock` | `[2.8, .8, 80, .5, .6, .8, 4, 3, 0, 0, 0, 0, .1]` (High-voltage arc & stomp) | `maxPerFrame: 1`, Gain: `0.6` |
| **Synaptic Weaver** | `weaver_blink` | `[1.2, .15, 1200, .05, .08, .2, 2, 4, 0, 0, 0, 0, .02]` (Phase shift click) | `maxPerFrame: 3`, Gain: `0.3` |
| **Astrolabe Arbiter** | `arbiter_barrage` | `[1.6, .3, 540, .1, .15, .3, 1, 2, 0, 0, 0, 0, .04]` (Gimbal mechanical spin) | `maxPerFrame: 2`, Gain: `0.35` |
| **Void Fracture Hound** | `hound_pounce` | `[1.4, .25, 320, .1, .12, .25, 2, 2.5, 0, 0, 0, 0, .03]` (Spectral yelp) | `maxPerFrame: 3`, Gain: `0.4` |
| **Masked Wraith (Boss)** | `wraith_phase` | `[2.2, .5, 300, .3, .3, .5, 3, 2, 0, 0, 0, 0, .06]` (Bit-crushed multi-arm chatter) | `maxPerFrame: 1`, Gain: `0.55` |
| **Pale Sovereign (Finale)** | `sovereign_collapse`| `[3.0, 1.0, 50, .8, .8, 1.0, 5, 4, 0, 0, 0, 0, .12]` (Tectonic sub-bass & singularity swell) | `maxPerFrame: 1`, Gain: `0.7` |

## Audio Architecture Guidelines
1. **Polyphony Limits**: Strict enforcement of `maxPerFrame` pools to prevent audio buffer saturation during intense swarm engagements.
2. **Dynamic Gain Staging**: Master gain multipliers applied per act to maintain balanced mix headroom between clinical high-frequency tones and deep tectonic sub-bass.
