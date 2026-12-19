# Tasks: Sector 01 Polish Shared Simulation Contracts

- [ ] 1.1 Implement ECS traits for `Ailments`, `SkillLoadout`, `PassiveSkills`, and `HubServices` in `src/sim/traits.ts`
- [ ] 1.2 Implement deterministic reset logic on player creation, hub return, and respawn
- [ ] 1.3 Implement unified action and command contracts in `src/sim/actions.ts` covering skill intents, inventory, loadouts, and proving modes
- [ ] 1.4 Extend `SimEvent` types and event emission buffers in `src/sim/events.ts` for ailments, skills, passives, telemetry, unlocks, and strides
- [ ] 1.5 Enforce exact fixed-step execution order in `src/sim/step.ts`
- [ ] 1.6 Add backward-compatible Zod schemas and default fallbacks in `src/sim/save.ts` for new simulation fields
- [ ] 2.1 Write unit tests for trait initialization and deterministic reset behavior
- [ ] 2.2 Write unit tests for action intent processing and skill slot management
- [ ] 2.3 Write unit tests for `SimEvent` generation during simulation ticks
- [ ] 2.4 Write unit tests for Zod save migration with legacy state payloads
- [ ] 3.1 Verify simulation purity with zero imports from `three` or DOM
- [ ] 3.2 Run OpenSpec strict validation and trace checks
