> **Artifact State:** `IMPLEMENTED / SUPERSEDED` (as of 2026-12-21). Early Sector 1 polish wave plan — completed and superseded by `sector1_polish_and_module_isolation_plan.md`. Do not treat items here as open work.

# Implementation Plan: Act / Sector 1 Polish Roadmap

## Goal Description

Take **Collex Act I / Sector 01** (Outpost-04 hub → 5-wing Sector 01 run → Capstone Boss → Extraction) from a functional prototype into a **very polished, cohesive, 60 FPS vertical slice** that satisfies `GAME.md`'s three design pillars (*Kinetic soup*, *Wet neon decay*, *The staging shows*), `MOOD.md` / `DESIGN.md`, and all Sector 01 OpenSpec scenarios.

This plan sequences the already-specified OpenSpec changes into **4 zero-conflict parallel waves** using the **Contracts-First** strategy so 5–8 cheap subagents (`flash` / `flash_lite`) can work in parallel without stomping shared hub files or the parallel Claude Code session's work in `src/sim/level/*`.

---

## User Review Required

> [!IMPORTANT]
> **Parallel Session Boundary (`src/sim/level/*`):** Another active session currently has unstaged changes in `src/sim/level/*`, `tests/unit/level/*`, and `openspec/changes/{bigger-sectors,growing-sectors,enemy-placement}/`. This plan **defers all edits to `src/sim/level/*`** until Wave 3 (or after that session commits) so we have zero merge conflicts.

> [!IMPORTANT]
> **Scope Confirmation for "Polished Sector 1":** This plan focuses on **9 high-impact OpenSpec changes** that directly transform how Sector 1 plays, looks, and feels, and defers Acts II–V (`installment2–5-*`, `narrative-acts-2-to-5-ink`, `endless-stacks-*`) until Sector 1 passes owner sign-off. Confirm if you want any additional spec pulled into Sector 1 (e.g., `clean-layer-boundaries-architecture` or `progressive-rarity-unlock-pacing`).

---

## Dependency & Wave Architecture

```mermaid
flowchart TD
  W0["Wave 0: Shared Contracts & Prep (Lead, ~15 min)\n- Decompose 4 remaining strategic specs\n- Commit uncommitted openspec/changes/\n- Land shared traits/events/actions/item types"]
  
  W1A["W1-A: Hero Movement & Locomotion Feel\n(hero-movement-and-locomotion-feel)"]
  W1B["W1-B: Player Ailments & Dynamic Glow\n(player-ailments-and-dynamic-glow)"]
  W1C["W1-C: Item-Granted 1-2-3-4 Active Skills\n(item-granted-active-skills-1234)"]
  W1D["W1-D: Survival Passive Skills\n(survival-passive-skills-system)"]
  
  W2A["W2-A: Sector 01 Enemies & Rares\n(sector1-enemies-and-rares)"]
  W2B["W2-B: Sector 01 Capstone Boss\n(sector1-boss-encounter)"]
  W2C["W2-C: Sector 01 Weapons & Gear\n(sector1-weapons-and-gear)"]
  W2D["W2-D: Slick Animated HUD & Overlay Machine\n(slick-animated-hud-and-ux-overhaul)"]
  W2E["W2-E: Gorgeous Character Sheet & 3D Rig\n(gorgeous-character-sheet-and-inventory)"]
  
  W3A["W3-A: Sector 01 5-Wing Progression & Hub Loop\n(sector1-level-progression)"]
  W3B["W3-B: 60 FPS Perf & D3 Best Practices\n(performance-and-d3-best-practices)"]
  W3C["W3-C: Vertical Slice Finish & E2E Smoke\n(sector1-vertical-slice-finish)"]

  W0 --> W1A & W1B & W1C & W1D
  W1A & W1B & W1C & W1D --> W2A & W2B & W2C & W2D & W2E
  W2A & W2B & W2C & W2D & W2E --> W3A & W3B
  W3A & W3B --> W3C
```

---

## Proposed Changes

### Wave 0 — Prep & Shared Simulation Contracts (Lead, Sequential)

Before fanning out parallel workers, the lead lands the small, shared type/trait/event contracts once so Waves 1–2 never collide on hub files:

1. **Auto-decompose** the 4 newly finished strategic specs (`performance-and-d3-best-practices`, `clean-layer-boundaries-architecture`, `progressive-rarity-unlock-pacing`, `slick-animated-hud-and-ux-overhaul`) into Beads sequentially and commit our uncommitted `openspec/changes/` folders (leaving the other session's files untouched).
2. **Land shared contracts** in:
   - `#### [MODIFY]` [`src/sim/traits.ts`](file:///Users/daniel/Documents/Collex/src/sim/traits.ts) — add `Ailments`, `SkillLoadout`, and `PassiveSkills` ECS traits.
   - `#### [MODIFY]` [`src/sim/actions.ts`](file:///Users/daniel/Documents/Collex/src/sim/actions.ts) — add `skill1`–`skill4` intents + `assignSkill`, `swapSkillSlots`, `toggle_lock`, `apply_ailment` commands.
   - `#### [MODIFY]` [`src/sim/events.ts`](file:///Users/daniel/Documents/Collex/src/sim/events.ts) — add `ailmentTick`/`ailmentProc`, `skillCast`/`skillHit`/`skillReady`, `passiveProc`, and L/R stride `step` event variants.
   - `#### [MODIFY]` [`src/sim/items/types.ts`](file:///Users/daniel/Documents/Collex/src/sim/items/types.ts) — add `resistBurnPct`/`resistPoisonPct`/`resistShockPct`, `SkillId`, `grantedSkills`, and `locked`.
   - `#### [MODIFY]` [`src/sim/save.ts`](file:///Users/daniel/Documents/Collex/src/sim/save.ts) — backward-compatible Zod defaults for `locked` and `grantedSkills`.
3. Verify `npm run typecheck && npm test` passes before dispatching Wave 1.

---

### Wave 1 — Core Feel & Combat Foundation (4 Parallel Workers)

Each worker owns strictly disjoint new modules and unit/browser tests:

#### W1-A: Hero Movement & Locomotion Feel (`Collex-4d00`)
- `#### [MODIFY]` `src/sim/tuning.ts`, `src/sim/systems/collide.ts`, `src/sim/systems/player.ts` — snappy step-1 accel, dry-floor zero-overshoot stop, diagonal wall tangential slide & hex-corner glide, 8-step buffered dodge attack-cancel, surface/paint/ferrofluid traction, string-pulled click-to-move with instant WASD override.
- `#### [MODIFY]` `src/game/view/actors/afterimage.ts`, `src/game/view/actors/animate.ts`, `src/engine/audio/sounds.ts` — deterministic dodge afterimages (`mid+` tiers), damped turn-bank/accel lean (`reducedMotion`-safe), alternating L/R stride foley.
- `#### [NEW]` `tests/unit/sim/heroLocomotion.test.ts`, `tests/browser/heroLocomotion.browser.test.ts`.

#### W1-B: Player Ailments & Dynamic Glow (`Collex-k0q9`)
- `#### [NEW]` `src/sim/systems/ailments.ts` — `burn`, `poison`, `shock` buildup, resistance scaling, DoT/heal-cut/damage-amp, dodge-extinguishes-burn & stim-cleanses-poison counters, cyan-paint synergy.
- `#### [NEW]` `src/game/view/actors/playerGlow.ts` + `#### [MODIFY]` `src/game/view/actors/heroMesh.ts` — persistent non-shadow-casting `k04_player_light` + clamped TSL emissive ailment glow (`three/webgpu` + `?forceWebGL=1`).
- `#### [NEW]` `tests/unit/sim/ailments.test.ts`, `tests/browser/playerGlow.browser.test.ts`.

#### W1-C: Item-Granted 1-2-3-4 Active Skills (`Collex-4jzx`)
- `#### [NEW]` `src/sim/systems/skills.ts` — `SKILL_DEFS` (starting with Sector 1's core 4–6 game-changing skills), energy cost, cooldowns, multi-charge stacks, `windup`/`active`/`recovery`, dodge-cancelability, auto-assign on equip, channel cancel on unequip.
- `#### [MODIFY]` `src/engine/input.ts` (`Digit1`–`Digit4` + gamepad chords), `src/sim/items/bases.ts`, `src/sim/items/generate.ts`.
- `#### [NEW]` `tests/unit/sim/skills.test.ts`.

#### W1-D: Survival Passive Skills (`Collex-49no`)
- `#### [NEW]` `src/sim/systems/survivalPassives.ts` — 8 survival passives (*Emergency Capacitor* cheat-death, *Reactive Carapace*, *Kinetic Siphon*, *Thermal Grounding*, *Evade Phase*, *Adrenaline Surge*, *Auto-Stim Injector*, *Reinforced Bulkhead*) wired to item affixes, Rig sockets, and `Run.level` milestones.
- `#### [NEW]` `tests/unit/sim/survivalPassives.test.ts`.

*Lead Integration Checkpoint 1:* Wire the 4 new sim steps into `src/sim/step.ts`, `src/sim/systems/combat.ts`, `src/sim/systems/flow.ts`, and `src/sim/summary.ts`, then run `npm run typecheck && npm test`.

---

### Wave 2 — Sector 01 Content & Slick UI Overhaul (5 Parallel Workers)

#### W2-A: Sector 01 Enemies & Rares (`Collex-hh0j`)
- `#### [NEW]` `src/sim/enemies/roster.ts`, `src/sim/enemies/enemySystem.ts` — 5 common Sector 01 archetypes + Rare/Elite affix multipliers (*Thermal Slag* burn aura, squad aggro propagation, readable ranged telegraph windows).
- `#### [NEW]` `src/game/view/actors/enemyView.ts` — TSL enemy silhouettes & elite rim-lighting.
- `#### [NEW]` `tests/unit/sim/sector1Enemies.test.ts`.

#### W2-B: Sector 01 Capstone Boss (`Collex-dnqi`)
- `#### [NEW]` `src/sim/ai/bossChoreography.ts` — 3-phase choreography (100% → 65% → 30% HP transitions), stagger gauge, arena gate lock-in, hazard zones, guaranteed Tier 3+ gear drop.
- `#### [NEW]` `src/game/view/actors/bossModels.ts`, `src/game/view/fx/bossTelegraphs.ts`, `src/game/hud/bossHud.ts` — TSL boss rig, floor telegraph rings, top-center boss banner/phase bar.
- `#### [NEW]` `tests/unit/sim/bossChoreography.test.ts`.

#### W2-C: Sector 01 Weapons & Gear (`Collex-36ka`)
- `#### [NEW]` `src/sim/items/weapons.ts`, `src/sim/items/gear.ts`, `src/sim/economy/outpost.ts` — 5 Sector 01 weapon classes (Halberd, Baton, Shotgun, Rifle, Proptool) with combo timings, static debt, still-crit, Tier 1–3 armor/lanyards, Contraband pacing, Outpost-04 calibration economy.
- `#### [NEW]` `tests/unit/sim/sector1WeaponsGear.test.ts`.

#### W2-D: Slick Animated HUD & Unified Overlay Machine (`slick-animated-hud-and-ux-overhaul`)
- `#### [MODIFY]` `src/game/hud/overlayMachine.ts`, `src/game/hud/dialog.ts`, `src/game/hud/index.ts` — unify all 7 overlays (`inventory`, `station`, `localMap`, `worldMap`, `settings`, `conversation`, `debug`) with mutual exclusion, shared backdrop click-to-close, single `Escape` handler, and focus restoration.
- `#### [MODIFY]` `src/engine/gsapUi.ts`, `src/engine/motion.ts` — crisp `160–240 ms` `expo.out` reveals with rapid-reopen cancellation, `rollCounter` numeric roll-ups, `animateDenialShake` on disabled/unaffordable clicks, auto-hiding hints, bounded toast stack (`<= 4`), and strict `>= 12px` typography floor across all HUD/debug CSS.
- `#### [MODIFY]` `src/game/hud/hotbar.ts` — clickable `1–4` skill bar with radial cooldown sweeps, charge badges, granting-item tooltips, ailment chips, and survival passive strip.
- `#### [NEW]` `tests/unit/hud/overlayMachine.test.ts`.

#### W2-E: Gorgeous Character Sheet & 3D K-04 Rig Viewport (`Collex-arpq`)
- `#### [NEW]` `src/game/hud/character/bagLogic.ts`, `src/game/hud/character/rigViewport.ts` — pure deterministic bag filter/sort (`ALL`, `WEAPONS`, `ARMOR`, `MODULES`, `SKILL-GRANTING`), orbital 3D K-04 rig viewport (`three/webgpu` + `?forceWebGL=1`, live weapon & ailment glow preview, strict pause on close).
- `#### [MODIFY]` `src/game/hud/character/characterMath.ts`, `src/game/hud/inventory.ts`, `src/game/hud/character/character.css` — responsive `1280×720` to `4K` 3-column Swiss-brutalist sheet: Left (3D Rig + 6 magnetic slots + `1–4` skill preview strip), Center (40-cell tactical grid + lock/scrap/equip), Right (dual-mode D3 Combat Profile with hover formulas + Side-by-Side Comparison Card with green/red deltas & calibration pips).
- `#### [NEW]` `tests/unit/hud/inventorySheet.test.ts`, `tests/browser/inventorySheet.browser.test.ts`, `tests/browser/rigViewport.browser.test.ts`.

---

### Wave 3 — Level Loop, 60 FPS Optimization & Vertical Slice Sign-Off (3 Parallel Workers)

#### W3-A: Sector 01 5-Wing Progression & Hub Loop (`Collex-zcsy`)
*(Coordinated cleanly after the parallel session finishes `src/sim/level/*`)*
- `#### [NEW]` `src/sim/level/sector01Generator.ts`, `src/sim/level/hazards.ts`, `src/sim/npc/fieldEncounters.ts`, `src/sim/loop/hubLoop.ts` — deterministic 5-wing ordered progression, coolant pools & destructible cover, intercom call-boxes wired to `story/act1.ink`, Outpost-04 ↔ Sector 01 extraction & death-penalty loop.
- `#### [NEW]` `tests/unit/sim/sector1Progression.test.ts`.

#### W3-B: 60 FPS Performance & D3 Best Practices (`performance-and-d3-best-practices`)
- Profile and optimize hot loops (instanced enemy/prop batches, draw-call budget `<= 300` mid / `<= 600` high, sim step `< 4 ms`, zero per-frame allocations in `step()` and render sync, D3 data-join reuse without DOM thrash in minimap/character profile).
- Run `npm run bench` and verify `<= 16.6 ms` frame time target.

#### W3-C: Vertical Slice Finalization & Owner Review Gallery (`Collex-1vdj`)
- Full Playwright E2E smoke test from Title → Outpost-04 (shop buy/sell/calibrate, NPC conversation) → Sector 01 wings (movement, 1-2-3-4 skills, ailments, stimpack, rare enemies) → Boss defeat → Extraction with **0 console errors** under both WebGPU and `?forceWebGL=1`.
- Capture fixed-camera before/after screenshot gallery + short gameplay clip for owner sign-off (`review-loop` skill).
- Update `AGENT_HANDOFF.md`, `ARCHITECTURE.md`, reconcile all OpenSpec `tasks.md` / `verification.md`, close completed Beads, rebuild `dist-stable/` (`bash scripts/build-stable.sh`), and commit/push on `main`.

---

## Verification Plan

### Automated Tests
1. **Per-wave scoped checks (workers):**
   ```bash
   npx biome check <owned-files>
   npx vitest run <owned-unit-test>
   ```
2. **Lead integration gate (after each wave):**
   ```bash
   npm run typecheck
   npm run lint
   npm run architecture:check
   npm test
   ```
3. **Final Sector 1 sign-off gate (Wave 3):**
   ```bash
   npm run verify          # typecheck + lint + unit + browser + build + e2e + openspec validate --all
   npm run spec:trace      # 0 traceability errors
   npm run bench           # sim step < 4 ms, frame time <= 16.6 ms
   bash scripts/build-stable.sh
   ```

### Manual Verification (Owner Playtest on Stable Build)
- Launch `http://localhost:5173/` (and `dist-stable/` on port `4174`) in a real WebGPU browser + `?forceWebGL=1`:
  1. **Movement feel:** WASD start/stop snappiness, wall/corner sliding, buffered dodge-cancel with afterimages, click-to-move with instant WASD override.
  2. **Combat & Ailments:** `1-2-3-4` item-granted skills, radial cooldowns, burn/poison/shock dynamic glow on K-04, dodge-extinguishes-burn & stim-cleanses-poison, survival passive procs.
  3. **UI & Character Sheet:** 3-column sheet at `1280×720` and `4K`, dragging the 3D K-04 rig, side-by-side comparison deltas, item lock protection, single `Escape`/backdrop dismissal across all 7 overlays, all text `>= 12px`.
  4. **Full Sector 01 Loop:** Outpost-04 vendors & animated Ink dialogue → 5 wings + hazards + rare enemies → Capstone Boss 3-phase fight → Extraction back to Outpost-04 at 60 FPS.

---

## Open Questions

> [!NOTE]
> 1. **Approve Wave 0 → Wave 3 order?** Once you click **Proceed / Approve**, I will execute Wave 0 immediately and launch the Wave 1 parallel workers.
> 2. **Pull in `progressive-rarity-unlock-pacing` into Wave 2?** Currently Wave 2 covers Sector 01 Tier 1–3 gear; we can optionally fold progressive rarity unlock gates into W2-C at almost zero extra time.
