# Durable Design Memory: Sector I Hub, Sector 01 Polish & Token-Efficient Parallelism

This document permanently captures the core design ideas, systems architecture, and high-parallelism execution strategy agreed for **Collex Sector I** (`Outpost-04: Projection Sanctuary` + `Sector 01: Corroded Noir`). Authoritative behavioral contracts live in `openspec/changes/` and executable tasks live in Beads (`.beads/`).

---

## 1. Making Sector I (`Outpost-04`) a GREAT ARPG Hub (10 Pillars)

1. **Living Routines & Ambient Crew (`hub-act1-living-routines-and-ambient-npcs`)**
   - Named Operator Triad (`Pell Hargreave`, `Dr. Maren Solis`, `Vesper Kroll`) run deterministic `@yantra-core/sutra` + `yuka` waypoint routines, pausing and turning toward K-04 within `3.5 m`.
   - 3 ambient crew (sump sweeper, off-shift runner on bench, crate courier) shift by run count and emit cooldown-gated `tracery-grammar` / Ink proximity barks via `WorldTextLayer` (100% grounded hard sci-fi at `kband == 0`; subtle deadpan staging slips as `know()` rises).
2. **Interactive Ballistics Proving Bay (`hub-act1-interactive-combat-proving-pit`)**
   - Physical target selector console (`single_standin`, `three_pack_cluster`, `armored_elite`) with 3 s idle auto-reset, live rolling 5 s DPS / peak crit / ailment telemetry, and zero resource/death penalty.
3. **Ailment & Skill Calibration Rig (`hub-act1-skill-and-passive-training-bay`)**
   - Toggleable `thermal_coil` (Burn), `coolant_leak` (Poison), and `arc_plate` (Shock) test pads with a non-lethal `>= 1 HP` floor, plus a "Simulate Critical Hit" switch for testing survival passive procs and an instant energy/cooldown reset pad for `1-2-3-4` active skills.
4. **Locomotion & Footing Test Lane (`hub-act1-movement-and-dodge-course`)**
   - Perimeter test strip featuring all 4 traction surfaces (`concrete`, `wet_asphalt`, `cyan_paint`, `ferrofluid`), angled hex bollards for tangential wall/corner gliding, and a deterministic tick-based sprint gate.
5. **Spatial Landmarks & Wayfinding (`hub-act1-spatial-landmarks-and-wayfinding`)**
   - Color-coded recessed floor conduit strips radiating from `@` (Merchant = amber, Gaffer = magenta, Supervisor = ultraviolet, Proving Bay = crimson, Warp Gate = cyan), overhead industrial lightboxes, watertight `#000000` ceilings over walls/voids, and a central rotunda TSL wireframe **Sector 01 Tactical Hologram Diorama**.
6. **Persistent Stash, Loadout Presets & Quick-Prep (`hub-act1-stash-loadouts-and-bench-services`)**
   - 3-tab × 40-slot persistent Stash Locker, 3 quick-swap Loadout Presets (gear + `1-2-3-4` skill slots), and 1-click Quick-Prep (refill stims, cleanse ailments, bulk-scrap unlocked Tier 1 junk with scrip tally).
7. **Sector 01 Dispatch & Bounty Board (`hub-act1-bounty-board-and-sector-intel`)**
   - Seeded shift bounties with scrip/gear payouts, Sector 01 Threat Dossier (active Rare affixes, Capstone Boss warnings, highest rarity tier unlocked at the current character level & the level that unlocks the next one), and direct Wing checkpoint deployment.
8. **Physical Weapon Rack & Rig Inspection Pad (`hub-act1-gear-foundry-and-rig-inspection`)**
   - Physical rack beside Dr. Maren Solis mounting unlocked Sector 01 weapon classes (Halberd, Baton, Shotgun, Rifle, Proptool), glowing floor Rig Inspection Pad opening the 3-column Character Sheet directly in 3D Rig mode, and diegetic calibration spark/servo pulses (`0..15`).
9. **Reactive Hub Progression & Staging Evolution (`hub-act1-reactive-progression-and-world-state`)**
   - Live `shiftIntro` onboarding (`arrival_lift -> kroll_briefing -> gear_draw -> gate_deploy`), overhead `!` debrief beacons when operators have unread Ink lines, Telemetry & Trophy Wall, and subtle environmental staging cues (identical-batch crates stacking, frozen chronometer, countermeasure stock after deaths).
10. **Spatial Hub Soundscape (`hub-act1-soundscape-and-atmosphere-polish`)**
    - Pure foley/procedural emitters crossfaded by K-04's hub zone (rotunda generator hum, skylight rain patter, cyan conduit water trickle, Gaffer electrical buzz, Warp Gate harmonic), `flicker.ts` light-audio sync, `-6 dB` conversation/modal ducking; the hub's music is the owner's loop.

---

## 2. Super-Quick Execution & Smooth Professional Movement

- **Zero-Thrash Input:** `ResizeObserver`-cached viewport bounds (zero `getBoundingClientRect()` on pointer moves), 8-step input buffer for dodge/attack/skills, instant 0-frame WASD override of click-to-move.
- **Tactile Fixed-Step Locomotion (`src/sim/systems/player.ts`, `collide.ts`):** Snappy step-1 acceleration, dry-floor zero-overshoot stop, speed-preserving micro-turns vs. crisp 180° pivot, tangential wall sliding & hex-vertex corner gliding (zero doorframe snagging), surface/paint/ferrofluid traction, and attack-recovery dodge cancels with i-frames.
- **Sub-Pixel Render Polish:** `alpha = accumulator / STEP` lerping `PrevPosition -> Position` and shortest-arc `Facing`, critically damped spring camera (`0.08–0.2 s`), damped turn-bank/accel lean (`reducedMotion`-safe), and deterministic TSL dodge afterimages on `mid+` tiers.
- **60–120 FPS Budget Discipline:** Zero per-frame heap allocations, `InstancedMesh` enemy/prop batching (`<= 300` draw calls on the mid tier), pooled `quarks.ts` bursts and `FlashLights`, signature-memoized D3/GSAP HUD, and stable `RenderPipeline` across adaptive resolution scaling.

---

## 3. Core Sector 01 Combat & UI Pillars

- **Item-Granted `1-2-3-4` Active Skills + 16 Game-Changing Skills:** Equipping weapons/rig modules grants active skills with cooldowns, multi-charge stacks, and dodge-cancelable phases.
- **Player Ailments & Dynamic TSL Glow:** `burn` / `poison` / `shock` buildup, resistances, active counterplay (dodge extinguishes burn, stim cleanses poison, cyan paint synergy), and persistent non-shadow-casting `k04_player_light` + clamped TSL emissive glow.
- **8 Survival Passive Skills:** *Emergency Capacitor* (cheat-death), *Reactive Carapace*, *Kinetic Siphon*, *Thermal Grounding*, *Evade Phase*, *Adrenaline Surge*, *Auto-Stim Injector*, *Reinforced Bulkhead*.
- **Gorgeous 3-Column Character Sheet & Unified Overlay Machine:** Responsive `1280×720` to `4K` Swiss-brutalist layout (`>= 12px` font floor), orbital 3D K-04 Rig Viewport (`three/webgpu` + `?forceWebGL=1`), dual-mode D3 Combat Profile + Side-by-Side Comparison Card, and single XState `overlayMachine` handling all 7 modals with `Escape` + backdrop dismissal.

---

## 4. Token-Efficient High-Parallelism Playbook

1. **Tiered Model Routing:** `flash_lite` for specs, docs, catalogues, asset fetches, and boilerplate tests; `flash` for self-contained new TypeScript modules + unit tests; `inherit` only for lead contracts, cross-cutting integration, and architecture review.
2. **Minimal, Self-Contained Briefs:** Give each worker exact owned paths, exact TypeScript contract shapes, and exact 1-command scoped verification (`npx biome check <owned> && npx vitest run <test>`) so workers never waste tokens exploring unrelated files.
3. **Contracts-First + Rolling 6–10 Worker Pool:** Land shared hub-file edits (`traits.ts`, `events.ts`, `actions.ts`, `step.ts`, `save.ts`) once in the lead, then keep 6–10 disjoint workers running continuously (replacing each worker immediately on completion instead of waiting for wave barriers).
4. **Scripts Over LLM Loops:** Use deterministic Node/Python scripts for batch Beads imports (`spec-beads-bridge.ts`), manifest generation, asset optimization, and status summaries.
5. **Zero-Conflict Guardrails:** Lead-only sequential Dolt writes, targeted `git add <exact-paths>`, and strict non-overlap with concurrent sessions (`src/sim/level/*`) or active tileset workers (`src/game/view/level/*`).

---

## 5. Owner FYI & Multi-Floor Sector Descent Plan

- **FYI — Map Size Scaling:** Current procedural maps are still far too small for the long-term target, though workable for current Sector I iteration. Keep a dedicated future macro-scale map expansion pass on the roadmap once Sector I gameplay wiring and multi-floor descent are complete.
- **Multi-Floor One-Way Descent (`multi-floor-sector-descent-no-backtracking`):**
  - Each Sector Zone spans **3–5 sequential sub-levels (floors/decks)** sharing the same regional tileset, lighting grade, and enemy ecology.
  - Each non-final floor `1..(N-1)` tracks its own **Floor Clearance Gauge** (`0%–100%`, `<= 5` straggler pings). Emptying the floor unlocks a **One-Way Forward Descent Gate** to floor `k+1` (zero backtracking to cleared floors; each descent triggers a fresh CW/CCW `orbitalGlitchVariants` transition).
  - Threat density, pack composition, and environmental hazards escalate from floor `1` to floor `N`, while every floor preserves the `>= 10 m` entry safe buffer and `<= 2` perimeter scout cap.
  - Only upon emptying the **final floor `N`** is the **Local Sector Boss** summoned via the 120-step telegraph (`sectorClearance.ts`); defeating it unlocks the Sector Extraction Gate back to the Hub and marks the Zone `cleared` in `sectorProgress.ts`.
- **Active Game Mode — Campaign / Story ("The Legend to Come"):**
  - All current development targets **Campaign / Story mode: "The Legend to Come"**.
  - An endless / grind mode may be added later — **never add a dead/placeholder Endless menu entry right now**.
- **Sector V Finale Pacing (`owner-sector5-lv30-finale-gate`):**
  - Clearing all 15 campaign Zones once brings K-04 to **~Unit Level 27** (intentionally short of max **Unit Level 30**).
  - After Sector V's 3 Zones are cleared, Outpost V dialogue suggests replaying Zones at will (including lower Zones from earlier Outposts).
  - Approximately **5–6 extra repeatable Zone clears** bridge K-04 from ~Lv 27 to **Unit Level 30**, which is the strict prerequisite to enter the Final Boss map (`wet_room_finale`, to be designed later).
- **Visual Progress Evidence:** Regularly capture and attach live Playwright/browser screenshots in chat whenever verifying visual or integration milestones (auto-pruning captured screenshots older than 5 hours).
