# Design: Technical Preparation & Architecture for a Multi-Loop Dynamic Music System

## Architecture Overview

```mermaid
flowchart TD
    subgraph Manifest & Assets
        M[manifest.json Zod Schema] --> L[Loop Pool Registry]
        L --> SQ[streamQueue.ts & AssetResidencyTracker]
    end

    subgraph Driver & Engine
        SQ --> DRV[MusicLoopDriver]
        GT[Game Tension / Zone State] --> DRV
        ACT[Action / State Events] --> DRV
    end

    subgraph Audio Pipeline
        DRV --> STEMS[Vertical Stems Phase-Locked]
        DRV --> HORIZ[Horizontal Crossfade / Variation]
        STEMS --> BUS[musicBus (-18 LUFS)]
        HORIZ --> BUS
        DK[Ink / Modals / Visibility] --> BUS
        BUS --> LIM[Master -1.5 dB Limiter]
        LIM --> OUT[AudioContext Destination]
    end

    subgraph Diagnostics
        DRV --> DBG[Debug Atlas Readout]
    end
╝
```

## Detailed Component Specifications

### 1. Zero Placeholder Music Invariant
- **Behavior:** The `MusicLoopDriver` checks manifest load status and registered loop count at boot. If `loops.length === 0` or manifest fetching fails/is absent, the driver disables itself, returning early from all tick updates with zero audio node allocations, zero network fetches for audio, and zero console warnings.

### 2. Declarative Loop Manifest Schema (`public/assets/music/manifest.json`)
Validated via Zod (`z.object(...)`) supporting scalable indexing for hundreds of loops:
- `id`: unique string identifier (e.g., `core_hub_tension_bed_01`)
- `file`: relative asset path (`.ogg`, `.opus`, `.m4a`)
- `installment`: `'core' | 1 | 2 | 3 | 4 | 5`
- `context`: `'title' | 'hub' | 'zone' | 'boss' | 'extraction'`
- `tilesets`: optional array of string identifiers
- `bpm`: positive number (e.g., `120`)
- `beatsPerBar`: integer (e.g., `4`)
- `bars`: integer length of loop (e.g., `16`)
- `layerRole`: `'bed' | 'pulse' | 'percussion' | 'lead' | 'tension' | 'boss_phase'`
- `tensionRange`: tuple `[min, max]` where `0.0 <= min <= max <= 1.0`
- `variationGroup`: optional string grouping variants of the same melodic motif
- `weight`: positive selection weight number (default `1.0`)
- `lufsTrimDb`: gain adjustment in dB to hit `-18 LUFS` target (-24.0 to +12.0)
- `fadeInBeats` / `fadeOutBeats`: numeric crossfade boundary durations
- `fadeCurve`: `'equal_power' | 'exp' | 'linear'`

### 3. Hybrid Vertical + Horizontal Crossfade Engine
- **Vertical Layering:** All active stems sharing a BPM group synchronize to a shared `AudioContext` transport clock. Each layer's gain node is updated per animation frame using equal-power curves (`cos` / `sin`) mapped smoothly from current `ZoneTension` (`0.0 -> 1.0`).
- **Horizontal Transitions:** Quantized to musical boundaries (`nextBeat`, `nextBar`, or `immediate` for urgent Boss arrivals). Non-repeating weighted random selection draws from the active loop pool to prevent repetition during extended sessions.

### 4. Memory-Bounded Loop Streaming & Installment Eviction
- **Budget Enforcers:** Integrates with `AssetResidencyTracker` (`src/engine/audio/memoryBudget.ts`):
  - Decoded `AudioBuffer` LRU memory limits: `<= 32 MB` (low spec), `<= 48 MB` (mid spec), `<= 64 MB` (high spec).
  - Simultaneous active audio voices limit: low `4`, mid `8`, high `12`.
- **Prefetch & Eviction:** Loads current Installment/Zone loops on demand; prefetches Boss loop bundles when floor clearance reaches `>= 75%`; unloads and garbage-collects previous Installment buffers instantly upon Installment transition.

### 5. Mix, Ducking, Accessibility & Debug Inspector
- **Audio Bus Routing:** `musicBus` routes through a master `-1.5 dB` limiter normalizing to `-18 LUFS`.
- **Ducking:** Automatic `-6 dB` ducking applied smoothly when Ink dialogue, cutscenes, or pause modals are active. Pauses or fades down gracefully on `visibilitychange` (tab hidden).
- **Settings & Debug Atlas:** Independent music volume multiplier in game settings. Debug Atlas overlay displays active loops, current layer gains, tension band, and decoded audio RAM usage in megabytes.
