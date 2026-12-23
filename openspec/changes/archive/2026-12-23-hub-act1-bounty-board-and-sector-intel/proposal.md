# Proposal: Hub Sector 1 Bounty Board and Sector Intel

## Purpose
Add a Sector 01 Dispatch & Bounty Terminal inside Outpost-04 (`projection_sanctuary`) to provide shift bounties, a Sector 01 Threat Dossier, and saved checkpoint information, persisting rewards in save state.

## Scope
1. Pure-sim `src/sim/systems/hubBounties.ts`: deterministic shift bounties seeded by run count with scrip + gear payouts.
2. **Sector 01 Threat Dossier**: displays active Rare enemy affixes, Capstone Boss tactical silhouette & phase warnings, and the highest rarity tier unlocked at the current character level.
3. **Checkpoint selection** keeps saved wing choices compatible. Travel starts at the Outpost-04 gate.
4. Accessible HTML/CSS overlay panel managed by `overlayMachine` (`>= 12px` typography floor, Escape/backdrop close, GSAP reveal).

## Out of Scope
- Multiplayer synchronization or server-side bounty validation.
- Audio implementation beyond standard UI sound hooks.

## Package / Asset Additions
- None required (uses existing `gsap`, `koota`, `zustand`, etc.).
- No rule breaks in `AGENTS.md`.
