# Proposal: Technical Preparation & Architecture for a Multi-Loop Dynamic Music System

## Goal
Establish a robust, scalable, zero-overhead technical architecture and specification for a multi-loop dynamic music system in Collex. The system is designed strictly for **plenty of audio loops** (dozens to hundreds across 5 Installments, Hubs, 15 Zones, tension tiers, and Boss phases) while strictly respecting the **Zero Placeholder Music Invariant** (`GAME.md`: "No music. The owner supplies it later; agents add none"). When no owner audio loops are registered, the engine operates as a zero-overhead silent no-op without network errors, 404s, or synthesized placeholder audio.

## Motivation & Context
As the game expands across Installments, Hubs, Zones, and Boss encounters, audio immersion requires sophisticated vertical layering (phase-locked stems) and horizontal crossfading/variation rotation. However, because the repository contains zero music files, the architecture must define the precise interfaces, manifest schemas, LRU memory-bounded streaming/eviction queues, bus mixing, ducking, and debug inspection tools so that when the owner supplies audio loops later, the system will integrate seamlessly without breaking existing engine loops or performance budgets.

## Core Architectural Pillars
1. **Zero Placeholder Music Invariant:** If `loops: []` or manifest files are missing/empty, the driver immediately short-circuits to a silent no-op with zero allocations or playback attempts.
2. **Declarative Zod-Validated Manifest (`public/assets/music/manifest.json`):** Scalable schema handling dozens to hundreds of tracks with metadata for installment, context, tilesets, BPM, bars, layer roles, tension ranges, weights, LUFS normalization trims, and crossfade curves.
3. **Hybrid Vertical + Horizontal Crossfade Engine (`MusicLoopDriver`):** Phase-locked transport clock for vertical stems across tension bands (`0.0 -> 1.0`), and quantized horizontal transitions (`nextBeat`, `nextBar`, `immediate`) with weighted non-repeating pool rotation.
4. **Memory-Bounded LRU Streaming & Eviction:** Integrates with `AssetResidencyTracker` and `streamQueue.ts` to enforce decoded `AudioBuffer` memory budgets (`32MB` to `64MB`), active voice limits (`4` to `12`), predictive prefetching of Boss loops at `>= 75%` floor clearance, and instant eviction on Installment switch.
5. **Bus Mixing, Ducking, Accessibility & Debug Atlas:** Dedicated `musicBus` targeting `-18 LUFS` through a master `-1.5 dB` limiter, automatic `-6 dB` voice ducking during Ink conversations/modals, `visibilitychange` pause/fade, volume slider, and a live Debug Atlas readout.

## Success Metrics
- Strict compliance with `npx openspec validate dynamic-loop-music-system --strict`.
- Zero placeholder audio assets or synthesized tones generated or referenced.
- Clean execution in test mode (`?test=1`) and WebGL fallback (`?forceWebGL=1`).
