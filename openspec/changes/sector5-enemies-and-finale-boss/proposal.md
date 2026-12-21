# Proposal: Sector V Enemies and Finale Boss (SIGNAL COLLAPSE)

Introduce the endgame encounter roster and the multi-phase Wet Room Finale Capstone Boss (the Pale Sovereign) for Sector V (`SIGNAL COLLAPSE`), along with Tier 5/6 Paradox reward payouts and the final game completion transition.

`wet_room_finale` is the last map of the game (owner, 21 Dec 2026). The change `act4-finale` holds its entry, the conversation, the endings and the Collapse; this change holds the boss and the rewards.

## Out of Scope
- Multiplayer networking synchronization (singleplayer focus).
- Procedural level generation changes beyond arena bounds.

## Dependencies & Packages
- No new packages; leverages existing Three.js TSL materials, Koota ECS, and deterministic fixed-step simulation.
