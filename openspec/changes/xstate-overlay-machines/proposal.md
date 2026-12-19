# Proposal

## Why

In-game UI overlays (`inventory`, `worldMap`, `localMap`, `shop`, `conversation`, `pause`, `debug`, `settings`) currently risk modal collisions, overlapping backdrop traps, or messy state management across disparate UI components. We need deterministic mutual exclusion and robust state transitions using Stately XState v5 (`src/game/flow.ts`, `src/game/hud/overlayMachine.ts`) to ensure clean Escape/toggle dismissal and deterministic state inspection for tests.

## What Changes

- Introduce `src/game/hud/overlayMachine.ts` using XState v5 to model all in-game UI/flow overlays with strict mutual exclusion and hierarchical/parallel states where appropriate.
- Update `src/game/flow.ts` to integrate the XState overlay machine into the game flow store/state machine.
- Provide clean Escape key and toggle actions for dismissing active overlays and returning to gameplay.
- Enable deterministic state inspection hooks for automated testing.

## Capabilities

### New Capabilities
- `xstate-overlay-machines`: XState v5 state machine for managing mutual exclusion, transitions, and dismissal of in-game UI and flow overlays.

### Modified Capabilities
- None

## Impact

- `src/game/flow.ts`: Integrated with XState v5 overlay machine.
- `src/game/hud/overlayMachine.ts`: New XState v5 machine definition.
- UI components and test hooks for overlay state inspection.
- No breaking changes to core simulation or ECS.
