# Verification Plan

## Test Mapping

- **S-01 (Chassis Profiles Terminology and Archetypes)**: Planned unit test (`src/sim/systems/chassisProfiles.ts`) verifying profile names and zero occurrences of the forbidden word "class".
- **S-02 (Universal Equipment Equippability Across Profiles)**: Planned unit test (`src/sim/systems/chassisProfiles.ts`) verifying 100% universal equippability across all three profiles.
- **S-03 (Reconfigurable Calibration Bench Access in Outposts)**: Planned unit test (`src/sim/systems/chassisProfiles.ts`) verifying outpost bench reconfigurations (free Lv 1–5, Scrip/Alloy fee at Lv 6+).
- **S-04 (Early Game Stat Divergence Curve)**: Planned unit test (`src/sim/systems/chassisProfiles.ts`) verifying Lv 1–5 stat modifiers (~3–5% flavor).
- **S-05 (Mid Game Tactical Identity)**: Planned unit test (`src/sim/systems/chassisProfiles.ts`) verifying Lv 6–15 tactical keystones (Impact Momentum, Conductive Relay, Telemetry Lock).
- **S-06 (Endgame Keystone Engines)**: Planned unit test (`src/sim/systems/chassisProfiles.ts`) verifying Lv 16+ endgame keystones (Seismic Overdrive, Harmonic Overload, Zero-Latency Execution).

## Verification Commands

- `npm test`
- `npm run verify`
- `npx openspec validate chassis-profiles-three-archetypes --strict`
