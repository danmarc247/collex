# Proposal: Player Skill Tree and Passive Matrix (K-04 XP Telemetry Passive Matrix)

## Summary
Add an XP level-up Telemetry Passive Matrix featuring 3 branching specialization trees (Ballistics/Impact, Arc/Capacitor, Optics/Mobility), keystones, Outpost respec for Scrip, deterministic stat aggregation, and readable HUD graph UI.

## Scope
- In-memory deterministic skill tree state and progression in `src/sim`
- 3 specialization trees with node connection graph and keystones
- Outpost Scrip cost respec system
- Deterministic stat aggregation affecting damage, cooldowns, mobility, and resistances
- HUD graph UI component in HTML/CSS for interactive skill allocation and passive inspection

## Out of Scope
- Multiplayer synchronization of skill trees (singleplayer sim model)
- Audio effects for node allocation (can be added later)
