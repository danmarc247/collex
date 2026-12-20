# Tasks: Dynamic Loop Music System

## 1. Core Architecture & Zod Manifest Schema
- [ ] 1.1 Create Zod validation schema for music loop manifests (`src/engine/audio/musicSchema.ts`) supporting installment, context, BPM, bars, layer roles, tension ranges, and LUFS trims.
- [ ] 1.2 Implement the declarative sample manifest file at `public/assets/music/manifest.json`.
- [ ] 1.3 Implement zero placeholder music invariant short-circuiting in `MusicLoopDriver` when `loops: []` or manifest is absent.

## 2. Hybrid Vertical & Horizontal Audio Engine
- [ ] 2.1 Implement phase-locked vertical stem layering and transport clock synchronization (`src/engine/audio/musicLoopDriver.ts`).
- [ ] 2.2 Implement quantized horizontal transitions (`nextBeat`, `nextBar`, `immediate`) with equal-power crossfading.
- [ ] 2.3 Implement weighted non-repeating loop-pool variation rotation.

## 3. Memory-Bounded Streaming & Installment Eviction
- [ ] 3.1 Integrate audio streaming with `AssetResidencyTracker` and `streamQueue.ts` for memory budgeting (`32MB` to `64MB`).
- [ ] 3.2 Implement LRU eviction for decoded `AudioBuffer`s and active voice capping (`4` to `12`).
- [ ] 3.3 Implement predictive Boss loop prefetching at `>= 75%` floor clearance and instant Installment eviction on transition.

## 4. Bus Mixing, Ducking, Accessibility & Debug Atlas
- [ ] 4.1 Implement `musicBus` routing targeting `-18 LUFS` through a master `-1.5 dB` limiter.
- [ ] 4.2 Implement automatic `-6 dB` dialog ducking during Ink conversations and modals, plus `visibilitychange` fade-down.
- [ ] 4.3 Implement Debug Atlas readout for active loops, layer gains, tension bands, and decoded RAM usage.
