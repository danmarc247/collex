## Context

The title already has six slots and a separate tutorial path. The simulation may exist before a player picks a profile.

## Decisions

Use the shared audio context and let the loader own its fade. Respect mute, reduced motion and blocked autoplay. Keep the menu independent of level loading. Preserve the quick start with Vanguard Breacher. Slot creation commits a chosen profile before starting the tutorial. Reuse existing reload routing for a different save.

## Risks / Trade-offs

The one-time reset is destructive. Restrict it to roster, legacy character, per-slot saves, rolling copies and story state. Keep settings, ledger and external backups. Run only on a normal boot, before legacy adoption. Never delay boot waiting for an audio gesture.
