---
name: analyze-impact
description: Analyze source dependencies, callers, shared interfaces, and parallel worker conflict risks using dependency-cruiser, TypeScript language checks, direct source inspection, and GitNexus when licensed and available
---

# Analyze Impact (`analyze-impact`)

Maps affected modules, callers, interfaces, and potential parallel-worker conflicts before decomposing an OpenSpec change or refactoring code.

## Activation & Inputs

- **Activate on:** `Map`, `Trace`, `Impact`, pre-decomposition planning, or pre-refactor risk checks.
- **Required inputs:** Target file(s), symbol(s), module path, or OpenSpec change name.
- **Preconditions:** Clean or readable Git working tree; `npm run architecture:check` available.

## Procedure

1. If GitNexus is licensed for this project's usage and installed, verify the branch/commit of its index before querying symbol callers/callees. Otherwise (or when commercial use is intended without a GitNexus license), use open-source alternatives below.
2. Run `npm run architecture:check` (`dependency-cruiser`) to inspect module boundaries and dependency direction.
3. Inspect direct importers and exported contracts via `grep`/TypeScript compiler (`npm run typecheck`) and source reads.
4. Identify:
   - Affected modules and public interfaces (`src/sim/`, `src/engine/`, `src/game/`).
   - Potential file-ownership collisions between candidate parallel Beads tasks.
   - Hidden blocking dependencies that must be encoded in Beads (`bd dep add`).
5. Report findings without modifying code (read-only by default).

## Failure & Recovery

- If an index is stale or absent, fall back directly to `dependency-cruiser` + `tsc --noEmit` + source search. Never base conflict decisions solely on a stale graph.
