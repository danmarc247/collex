# Tasks: Sector 01 Polish Shared Simulation Contracts

- [x] 1.1 Keep the state of ailments, skill slots, passives and hub services per world in the module that owns the rule (no ECS traits, see design)
- [x] 1.2 Implement deterministic reset logic on player creation, hub return, and respawn
- [x] 1.3 Implement unified action and command contracts in `src/sim/actions.ts` covering skill intents, inventory, loadouts, and proving modes
- [x] 1.4 Declare typed events for ailments, skills, passives, telemetry, unlocks and strides beside the code that emits them
- [x] 1.5 Enforce exact fixed-step execution order in `src/sim/step.ts`
- [x] 1.6 Add backward-compatible Zod schemas and default fallbacks in `src/sim/save.ts` for new simulation fields
- [x] 2.1 Test that hub return and respawn clear temporary state and keep the skill slots (`tests/unit/sim/playerStateReset.test.ts`)
- [x] 2.2 Write unit tests for action intent processing and skill slot management
- [x] 2.3 Test the events of ailments, skills and passives through `step()` (`act1LiveStep`, `skills`, `stepSkillsPassives`)
- [x] 2.4 Write unit tests for Zod save migration with legacy state payloads
- [x] 3.1 Verify simulation purity with zero imports from `three` or DOM
- [x] 3.2 Run OpenSpec strict validation and trace checks
