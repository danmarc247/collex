# Design: Within-Zone Tension & Progression Escalation

## Architecture & Data Flow

```mermaid
flowchart TD
    SimState[ECS World & Sector State] -->|Floor, Clearance, Boss State| TensionSys[Deterministic Tension Director src/sim/systems/zoneTension.ts]
    TensionSys -->|tension scalar & TensionBand| SimWorld[Sim State / Test Hooks]
    TensionSys -->|MusicIntensityState| AudioAPI[src/engine/audio/api.ts MusicIntensityHook]
    TensionSys -->|Visual Parameters| EngineRenderer[WebGPU/TSL Renderer & vfxRegistry.ts]
    EngineRenderer -->|Fog, Flicker, Climax Vignette| Canvas[Game Canvas / ?forceWebGL=1]
```

## Component Design

### 1. Deterministic Tension Director (`src/sim/systems/zoneTension.ts`)
- **Inputs:** `floorIndex` ($1..N$), `totalFloors` ($3..5$), `clearanceRatio` ($0.00..1.00$), `stragglerCount` ($\le 5$), `combatDensity` ($0.0..1.0$), `bossState` (`dormant`, `telegraphing`, `boss_active`, `defeated`).
- **Baseline Growth:** Monotonic growth per floor index:
  - Floor 1: `0.15` – `0.30` (Recon)
  - Floor 2: `0.30` – `0.48` (Escalating)
  - Floor 3..$N-1$: `0.48` – `0.72` (Compressed)
  - Final Floor $N$: `0.72` – `0.88` (Compressed / Peak Pre-Boss)
  - Boss Telegraph / Arrival: `0.95` – `1.00` (Boss Climax)
  - Extraction: `0.20` (Relief)
- **Zero Dependencies:** Pure TypeScript function in `src/sim/`, importing neither `three` nor DOM nor wall-clock time (`Date.now()`).

### 2. Visual Tension Escalation (`src/engine/` + `vfxRegistry.ts`)
- **Atmospheric Tightening:** Fog density and shadow contrast increase by $+4\%$ to $+8\%$ per floor. Industrial flicker and air-mote/steam agitation scale deterministically.
- **Boss Climax (`0.95–1.00`):** 120-step power-dip, localized beacon/rim accent shift, subtle vignette pulse (automatically clamped/disabled when `reducedMotion` is enabled).
- **Debug Entry:** Registers `zone_tension_climax` in `src/engine/vfxRegistry.ts` for automated test verification and inspection.

### 3. Audible Tension Escalation (Procedural Foley)
- Layered procedural ambience and foley (sub-bass generator hum, distant hydraulic thuds, rain intensity, vent pressure, metallic creaks) scaled by `tension` and floor depth.
- Peak alarm klaxon and bass pressure swell during Boss telegraph and arrival. Zero music tracks played (satisfying `GAME.md`).

### 4. Future-Ready Music Loop Hook (`src/engine/audio/api.ts`)
- Exposes `MusicIntensityState` (`band`, `tension`, `floorIndex`, `totalFloors`, `bossActive`, `bossPhase`) and pluggable `MusicLoopDriver` interface. Defaults to no-op. When audio loops are dropped in later, they crossfade automatically without engine refactoring.

## Trade-offs & Decisions
- **Pure Sim Separation:** Keeping tension computation in `src/sim/systems/zoneTension.ts` guarantees absolute determinism for headless testing via `window.__game.snapshot()` and step routines.
- **Reduced Motion Safety:** All screen pulses and heavy vignette effects check `window.matchMedia('(prefers-reduced-motion: reduce)')` or engine-level flags to ensure accessibility compliance.
