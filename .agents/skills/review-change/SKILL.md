---
name: review-change
description: Perform independent two-stage code review (spec compliance + code quality), check architectural impact, offer Plannotator interactive annotation when available, and record actionable findings in Beads
---

# Review Change (`review-change`)

Performs an independent two-stage review comparing a completed diff against its approved OpenSpec requirements, architectural rules, and test evidence.

## Activation & Inputs

- **Activate on:** `Review`, `Annotate`, or pre-integration review gate (`G09`).
- **Required inputs:** Target branch/diff, Bead ID(s), and originating OpenSpec change.
- **Preconditions:** Worker has finished implementation and reported test evidence.

## Procedure

1. **Stage 1 — Specification compliance:** Compare `git diff` (never just the worker's summary) against `openspec/changes/<change>/specs/` and `design.md`. Flag missing scenarios or unrequested scope creep.
2. **Stage 2 — Code quality & architecture:** Check `npm run architecture:check`, error handling, determinism (`src/sim/` pure), WebGPU/TSL rules (`AGENTS.md`), and test quality.
3. **Interactive human annotation (optional):** When human review is requested and `plannotator` is installed, offer Plannotator review on the proposal, design, or diff. Never treat an agent review as human approval.
4. **Actionable findings:** Record concrete defects in existing Beads or create a single non-duplicate follow-up Bead linked to the epic (`--parent <epicId>`). Do not create a competing review backlog.

## Failure & Recovery

- If a review finds blocking spec or quality defects, return the Bead to `in_progress` / `open` with concrete file:line notes and keep `acceptance_verified=false`.
