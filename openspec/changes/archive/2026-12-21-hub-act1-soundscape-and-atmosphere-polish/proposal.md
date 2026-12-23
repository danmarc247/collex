# Proposal: Outpost-04 Sector 1 Soundscape and Atmosphere Polish

## Why
Outpost-04 (`projection_sanctuary`) is the central hub of the game, but currently lacks an immersive, location-tied procedural and foley soundscape. To meet the quality bar in `GAME.md` (zero music, -18 LUFS target, master limiter, shared reverb/delay), we need a rich, highly atmospheric soundscape that ties spatial audio emitters to K-04's position, links light flickering to audio buzz, provides crisp mechanical foley, and implements smooth conversation/overlay ducking.

## What Changes
1. **Zone-Weighted Spatial Ambience**: Implement smooth crossfading audio emitters tied to K-04's position in Outpost-04:
   - Central rotunda generator hum
   - Skylight rain patter
   - Flooded cyan conduit water trickle
   - Gaffer bench electrical hum
   - Eastern Warp Gate low harmonic resonance
2. **Light-Audio Flicker Coupling**: Couple flickering hub tubes/signs with synchronized micro-buzz/ballast clicks via `flicker.ts` so broken fixtures are heard as well as seen.
3. **Station & UI Foley Polish**: Add crisp tactile mechanical relays, terminal clicks, locker latch, and calibration servo cues (pure filtered noise/foley, zero harsh synth blips).
4. **Conversation & Overlay Ducking**: Implement smooth gain ducking (`-6 dB` over `200 ms`) when opening Ink conversations or station panels, cleanly restored on close, with safe WebAudio unlock & headless `?test=1` mute parity.

## Capabilities Touched
- `hub-soundscape` (New capability spec)

## Impact & Backward Compatibility
- Fully backward compatible; operates entirely within existing WebAudio and ECS sound architecture.
- Headless `?test=1` mode guarantees complete mute/mock parity for automated test suites.
