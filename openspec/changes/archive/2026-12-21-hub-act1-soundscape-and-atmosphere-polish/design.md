# Design: Outpost-04 Sector 1 Soundscape and Atmosphere Polish

## Architecture & Approach
We implement the soundscape within `src/sim` and `src/engine/audio` (or existing engine audio systems), adhering strictly to AGENTS.md rules:
- Simulation runs in fixed steps of 1/60s and is deterministic; spatial coordinates and zone weighting are calculated in pure ECS/sim logic or updated smoothly.
- Audio rendering uses WebAudio with a master limiter targeting `-18 LUFS`, shared reverb/delay nodes, and zero music.
- Spatial emitters use distance-based gain calculation and crossfading based on K-04's position in Outpost-04.
- Light-audio flicker coupling listens to or synchronizes with `flicker.ts` component state to trigger subtle ballast clicks and micro-buzzes when lights flicker or drop out.
- UI and station foley uses procedural noise synthesis and filtered impulses for tactile mechanical feedback.
- Gain ducking uses smooth linear/exponential ramping (`-6 dB` over `200 ms`) managed by the UI store / dialogue state events.

## Key Decisions & Trade-offs
- **Procedural / Synthesized Foley vs Sample Files**: Where assets are constrained or require fine-grained dynamic parameter control, procedural noise buffers and WebAudio filters are used alongside clean foley assets from approved sources.
- **Test Parity**: In headless `?test=1` mode, all audio nodes bypass actual WebAudio playback or initialize in a muted mock state to prevent audio context warnings and ensure deterministic CI runs.
