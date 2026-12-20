# Design

## Context

- **Proposal**: See `proposal.md` for motivation and overview.
- **Specs**: See `specs/chassis-profiles/spec.md` for behavioral requirements.
- **Constraints**: Adheres strictly to `AGENTS.md` rules, including pure simulation determinism in `src/sim` (no `Math.random()`, `Date.now()`, or frame delta), universal equipment compatibility, and strict terminology ("Chassis Profiles", never "classes").

## Goals / Non-Goals

**Goals:**
- Implement pure-sim module `src/sim/systems/chassisProfiles.ts` for profile stats, level tiers (early Lv 1–5, mid Lv 6–15, endgame Lv 16–30+), and keystone trigger logic.
- Extend `SaveData` with `chassisProfileId`.
- Integrate Dr. Maren Solis's Calibration Bench in outposts for reconfigurations (free Lv 1–5; Scrip/Alloy fee at Lv 6+).
- Ensure zero equipment restrictions across all three profiles (`Vanguard Breacher`, `Arc Technician`, `Optic Marksman`).

**Non-Goals:**
- Multiplayer synchronization or server-authoritative profile switching (multiplayer is disabled per `GAME.md`).
- Adding profile-specific weapon or armor items (all equipment remains 100% universal).

## Decisions

- **Decision 1: Pure Sim Module Location (`src/sim/systems/chassisProfiles.ts`)**:
  - *Rationale*: Keeps simulation logic completely decoupled from rendering (`three`) and DOM, adhering to `AGENTS.md` architecture.
- **Decision 2: 3-Stage Level Tiering**:
  - *Rationale*: Cleanly bifurcates stat calculations into Lv 1–5 (~3–5% flavor), Lv 6–15 (tactical keystones: Impact Momentum, Conductive Relay, Telemetry Lock), and Lv 16+ (endgame keystones: Seismic Overdrive, Harmonic Overload, Zero-Latency Execution).
- **Decision 3: Calibration Bench Fee Structure**:
  - *Rationale*: Free during exploration startup (Lv 1–5) to encourage experimentation, transitioning to resource sinks (Scrip/Alloy) at Lv 6+ in outposts.

## Risks / Trade-offs

- [State Migration on Save Load] → Ensure `chassisProfileId` defaults cleanly to `vanguard-breacher` for legacy saves.
- [UI Terminology Compliance] → Audit all outpost and character sheet UI strings to guarantee zero occurrences of the forbidden word "class".
