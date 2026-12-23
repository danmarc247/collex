# Proposal: Sector I Hub Triad, `corroded_noir` Field Encounters & Shift Cycle 01 Intro

## Why

Sector I (`projection_sanctuary` Outpost-04 Hub I + `corroded_noir` Zone 1) currently has one fleshed-out Hub operator (`Pell Hargreave / Merchant-09` in `story/act1.ink`) and zero interactive field encounters inside `corroded_noir`. To deliver a cohesive, gritty brutalist vertical slice that leaves mainstream sci-fi tropes behind (`MOOD.md`, `DESIGN.md`, `Collex-2hx`), Sector I needs living field encounters in `corroded_noir`, the full 3-operator Outpost-04 Hub I triad, and a tight playable "Shift Cycle 01" intro sequence.

## What Changes (Priority Order: 2 → 1 → 3)

1. **Priority 1 — `corroded_noir` Field Encounters (Call-Boxes & Sump Mechanic):**
   - Pure-sim deterministic encounter state (`src/sim/npc/fieldEncounters.ts`) for:
     - **Wall Intercom Call-Boxes** (`ph_b3_korean_public_payphone_01.glb`): ring once when K-04 passes within `4.5 m`; interacting plays deterministic 3-line harsh static Directorate/maintenance transmissions via `tracery-grammar` + Ink log hooks.
     - **Non-Hostile Sump-Pump Mechanic** behind a locked grate beside `grit_ventilation_shaft.glb`: reacts via `@yantra-core/sutra` + `yuka` facing; trades a **Cipher Key** or Zone intel when K-04 lowers weapons (waits `3 s` without attacking within `3.5 m`) or presents Pell's supply tip.
2. **Priority 2 — Outpost-04 Hub I Operator Triad (`story/act1.ink`, `story/vendors.ink`):**
   - Add **Dr. Maren Solis** (Optics & Calibration Tech, Continuity Maintenance, `op_optics_tech.glb`) and **Vesper Kroll** (Telemetry Archivist / Gate Control, `op_telemetry_archivist.glb`) alongside **Pell Hargreave** (`op_quartermaster.glb`).
   - Add `trust_solis` and `trust_kroll` Ink variables, Sector I post-Zone-1 debrief branches, and `greet_solis` / `greet_kroll` vendor greetings in `story/vendors.ink` (100% pure hard sci-fi, zero early unreality leaks, zero film-set terms).
3. **Priority 3 — Playable "Shift Cycle 01" First-Hub Intro (`src/sim/npc/shiftIntro.ts`):**
   - Deterministic 4-beat playable intro state machine (`arrival_lift` → `kroll_briefing` → `gear_draw` → `gate_deploy`) guiding K-04 from Outpost-04 lift arrival through Kroll's Zone 1 briefing and gear check straight into `corroded_noir` (auto-skippable in `?test=1` and replays).

## Out of Scope

- Sectors II–IV Ink scripts (`act2.ink`–`act4.ink`), new npm packages, and voice-over audio recordings.
