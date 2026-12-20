# Design: Boss and Rare Death Choreography

## Architecture & Data Flow
```mermaid
flowchart TD
    A[Boss / Rare Enemy Defeated] --> B[Death Choreography Controller]
    B --> C{Enemy Tier}
    C -->|Boss Archetype 1.8-2.4s| D[4-Beat Cadence Sequence]
    C -->|Rare Enemy 0.45-0.75s| E[Snappy Rare Burst Sequence]
    D --> F[WebGPU TSL Material & Bayer Dither Dissolve]
    E --> F
    F --> G[Permanent Floor Residue / Paint Decal]
    D --> H[Procedural Foley Synth & Hit-Stop]
    E --> H
    D --> I[Debug Menu VFX Registry: boss_death_climax]
    E --> J[Debug Menu VFX Registry: rare_death_burst]
```

## Technical Specification
1. **Boss Choreography (6 Archetypes, `1.8–2.4 s` duration):**
   - Beat 1 (`0.0–0.45 s`): Hit-stop & stagger lock freeze frame + kinetic pulse.
   - Beat 2 (`0.45–1.25 s`): Core overload / structural fracture (hydraulic rupture, magnetic stutter, harmonic shatter, voltage arc, four-arm desync, acoustic vacuum).
   - Beat 3 (`1.25–1.85 s`): Collapse / detonation & loot ejection burst.
   - Beat 4 (`1.85–2.4 s`): Screen-space Bayer dither dissolve leaving permanent floor residue/paint (*Kinetic soup*).
2. **Rare Enemy Animations (4 Types, `0.45–0.75 s` duration):**
   - `sheared_scanline_collapse` (`0.50 s`): Horizontal scan-band shear + crisp drop-collapse + ink splatter.
   - `filigree_ink_unravel` (`0.60 s`): Orbiting calligraphic filigree snaps outward in a ring burst as chassis drops.
   - `capacitor_arc_shortout` (`0.55 s`): Cyan electrical arc seizure + double micro-spark pop + scorch ring.
   - `thermal_slag_meltdown` (`0.70 s`): Amber-crimson core flare + rapid slump + slag puddle stain.
3. **Accessibility & Integration:**
   - `reducedMotion: true` clamps jitter/strobe/camera shake while preserving clear silhouette collapse and dither dissolve.
   - Pure procedural foley generation (hydraulic hiss, metallic groan, capacitor pop).
   - Registered in `src/engine/vfxRegistry.ts` under categories `boss_death_climax` and `rare_death_burst`.
