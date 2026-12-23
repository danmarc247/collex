# Design: Survival Passive Skills System

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../../AGENTS.md).
- Applicable skills in `.agents/skills/`:
  - `game-systems` (ECS traits, fixed-step `1/60 s` ordering, deterministic `SimSummary`)
  - `game-feel` (defensive proc feedback, Capacitor Shield / Evade Phase response)
  - `game-audio` (procedural `zzfx` / `tone` proc cues on `passiveProc`)
  - `threejs-webgpu-tsl` (read-only FX shield/deflect flashes compatible with `?forceWebGL=1`)
  - `ui-input-accessibility` (WCAG-AA HTML/CSS HUD passive icon strip with text/glyph labels)
  - `test-strategy` & `verify-game` (unit determinism tests, browser HUD tests, `npm run verify`)

## Architecture & File Map

### 1. Simulation (`src/sim/` — zero `three`, zero DOM)
- **`src/sim/traits.ts`**:
  - Add `SurvivalPassiveId` union (`'emergency_capacitor' | 'reactive_carapace' | 'kinetic_siphon' | 'thermal_grounding' | 'adrenaline_surge' | 'evade_phase' | 'auto_stim_injector' | 'reinforced_bulkhead'`).
  - Add `PassiveSkills` entity trait attached to K-04 in `src/sim/systems/flow.ts` (`ensurePlayer`) and cleared/reset on hub return or respawn:
    - `unlocked`: record/bitmask of unlocked passives and source flags (`item`, `rig`, `level`).
    - `capacitorShield`, `capacitorShieldMax`, `capacitorShieldSteps`: transient Capacitor Shield pool and remaining duration.
    - `overShield`, `overShieldMax`: regenerating Over-Shield pool from `Reinforced Bulkhead`.
    - `carapaceStacks`, `carapaceSteps`: `Reactive Carapace` stack count and `240`-step expiry timer.
    - `evadePhaseSteps`, `evadeDeflectReady`: `90`-step post-dodge window and single-projectile deflection charge.
    - `adrenalineActive`: boolean active while `hp / max < 0.35`.
    - `cooldowns`: `Record<SurvivalPassiveId, number>` remaining cooldown in fixed steps.
- **`src/sim/systems/survivalPassives.ts`** (new):
  - Pure tuning table `PASSIVE_DEFS` (durations, caps, thresholds, cooldown steps: `45 s = 2700`, `4 s = 240`, `1.5 s = 90`, `2 s = 120`, etc.).
  - `recomputePassiveUnlocks(sim)`: merges equipped gear affixes/effects, Rig Frame sockets, and `Run.level` milestones into `PassiveSkills.unlocked` and writes static passive stat bonuses into `sim.p.stats` inside `refreshStats()`.
  - `survivalPassiveStep(sim)`: runs each fixed step in `src/sim/step.ts` after `playerStep` and before `stimStep`:
    - Decrements all `cooldowns` and active window timers (`capacitorShieldSteps`, `carapaceSteps`, `evadePhaseSteps`).
    - Evaluates `Adrenaline Surge` (`hp / max < 0.35`), updating dynamic move-speed / energy-regen / dodge-recovery modifiers cleanly without mutating base equipment stats.
    - Evaluates `Auto-Stim Injector` (`hp / max < 0.20`, `Inventory.stims > 0`, `sim.p.stimSteps === 0`, cooldown `0`) to trigger a stimpack heal automatically and emit `stim` + `passiveProc`.
    - Evaluates `Reinforced Bulkhead` (player `stillSteps >= BULKHEAD.stillThreshold` or adjacent to cover tile/solid prop within `BULKHEAD.coverRange`) to regenerate `overShield` up to cap, decaying slowly outside cover.
  - Pure combat/ailment hook functions called by other sim systems:
    - `absorbWithShields(sim, damage)`: absorbs incoming damage from `capacitorShield` then `overShield` before HP loss.
    - `applyPassiveMitigation(sim, rawDamage)` & `onPlayerHitPassives(sim, lethal)`: handles `Reactive Carapace` DR/stacking, `Evade Phase` `30%` DR, and `Emergency Capacitor` cheat-death (`15%` HP floor + `120`-step Capacitor Shield + `2700`-step cooldown).
    - `tryEvadePhaseDeflect(sim, proj)`: consumes `evadeDeflectReady` on first incoming hostile projectile during `evadePhaseSteps > 0`, destroying/deflecting the projectile and emitting `passiveProc`.
    - `onPlayerCritOrKillPassives(sim, kind)`: triggers `Kinetic Siphon` HP restore and Capacitor Shield recharge.
    - `passiveAilmentBuildupMult(sim)` & `passiveAilmentDotMult(sim)`: returns `0.7` and `0.75` when `Thermal Grounding` is unlocked.
- **`src/sim/events.ts`**:
  - Add `{ type: 'passiveProc'; passiveId: SurvivalPassiveId; phase: 'proc' | 'expire' | 'deflect' | 'cheatDeath'; value: number; cooldownSteps: number }` to `SimEvent`.
- **`src/sim/summary.ts` & `src/sim/debugSandbox.ts`**:
  - Expose deterministic `passives` snapshot in `SimSummary.player` (`unlocked`, `cooldowns`, `capacitorShield`, `overShield`, `activeProcs`).
  - Add `grant_passive` / `set_hp` debug command support in `src/sim/actions.ts` & `src/sim/debugSandbox.ts` for deterministic browser/unit test setup.

### 2. Audio, VFX & HUD (`src/engine/` & `src/game/`)
- **`src/engine/audio/`**: Map `passiveProc` events to crisp hard-sci-fi capacitor discharges, carapace lock clicks, phase deflections, and auto-stim hisses.
- **`src/game/view/fx/`**: Render brief read-only shield/deflect flash bursts on `passiveProc` (skipped on `minimal`/`low` quality tiers; WebGPU + `?forceWebGL=1` safe).
- **`src/game/hudSync.ts` & `src/game/hud/`**:
  - Copy read-only `passives` strip entries (`id`, `label`, `active`, `stacks`, `cooldownSteps`, `cooldownMax`, `shield`, `overShield`) into `HudState`.
  - Render a compact industrial HUD strip near the player vitals (`bars.ts` / dedicated passive strip module + `hud.css`) with WCAG-AA contrast and icon + short-code labels (`CAP`, `CAR`, `SIP`, `GND`, `ADR`, `EVD`, `STM`, `BLK`).

## Data Flow

```text
Equipped Items / Rig Modules / Run.level -> refreshStats() -> PassiveSkills.unlocked + sim.p.stats
  -> step(): playerStep -> survivalPassiveStep -> combat/projectiles/ailments hooks
  -> PassiveSkills trait + SimEvent('passiveProc')
  -> hudSync.build() -> Zustand HudState -> HTML/CSS survival passive strip
  -> AudioEngine / FxView -> procedural SFX & WebGPU/WebGL2 VFX bursts
```
