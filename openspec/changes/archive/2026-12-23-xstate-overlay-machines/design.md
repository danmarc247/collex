# Design

## Context

See proposal.md for motivation. This design covers the technical architecture for integrating Stately XState v5 into `src/game/flow.ts` via a dedicated overlay machine (`src/game/hud/overlayMachine.ts`).

## Goals / Non-Goals

**Goals:**
- Implement an XState v5 state machine (`src/game/hud/overlayMachine.ts`) managing all overlays (`inventory`, `worldMap`, `localMap`, `shop`, `conversation`, `pause`, `debug`, `settings`) with strict mutual exclusion.
- Integrate the machine with `src/game/flow.ts` and test hooks (`window.__game`).
- Ensure deterministic transitions and clean Escape key / toggle handling.

**Non-Goals:**
- Modifying core ECS simulation (`src/sim`).
- Adding multiplayer state synchronization or complex server-backed inventory systems.

## Decisions

- **Choice of XState v5**: Use `xstate` v5 for robust, type-safe, and deterministic state transitions and state inspection.
- **Mutual Exclusion via State Hierarchy**: The overlay machine uses a parent state `overlay` with mutually exclusive child states for each overlay, plus an `none` state for active gameplay.

## Risks / Trade-offs

- [State synchronization between UI and engine loop] → Mitigation: Keep the XState machine as the single source of truth for UI/flow states and sync to HUD stores/stores cleanly.
- [Performance overhead of XState inspection] → Mitigation: XState v5 is lightweight and event-driven; state inspection is purely synchronous and optimized.
