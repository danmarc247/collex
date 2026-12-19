# Proposal: Audio Foley & Dynamic Ambience

## Summary
Add comprehensive pure foley footsteps across all 14 floor surface types (zero synth blips), spatial combat SFX mixing, dynamic zone ambience beds per Installment, and boss phase audio tension transitions.

## Scope
- In-scope: 14 floor surface foley mapping and procedural sample synthesis/selection via Web Audio API / Tone.js, spatial 3D combat SFX mixing, dynamic zone ambience beds, boss phase audio tension transitions.
- Out-of-scope: Full voice acting dialogues, non-gameplay cinematic orchestral suites.

## New Packages or Asset Sources
- Uses existing `tone` package (`tone@15.1.22`) and procedural audio synthesis or licensed foley samples from `assets-sourcing` approved sound sources (`assets-src/SOURCES.md`). No new prohibited packages.
