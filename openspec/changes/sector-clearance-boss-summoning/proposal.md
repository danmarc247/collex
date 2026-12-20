# Proposal: Sector Clearance and Boss Summoning

## Why
To establish core gameplay progression and tension, sectors require complete elimination of hostiles before unlocking extraction. When the sector is emptied, a thrilling boss encounter triggers via a telegraph system, ensuring clear pacing and rewarding victory with sector clearance and loot.

## What Changes
- Implement deterministic sector clearance tracking (`initialHostiles`, `defeatedHostiles`, `remainingHostiles`, `clearancePct`) at 1/60 s in `src/sim/systems/sectorClearance.ts`.
- Add straggler minimap pings when `1 <= remainingHostiles <= 5`.
- Implement full-map emptied boss summoning: zero hostiles triggers `sectorCleared` and a 120-step (2 s) deterministic `bossSummonTelegraph` state with floor telegraph beacon, HUD alert (`"SECTOR EMPTIED — LOCAL BOSS INBOUND"`), and foley alarm cue, followed by boss spawn at a guaranteed walkable tile `>= 8 m` from K-04 (farthest fallback).
- Lock sector exit/extraction gate during clearance and boss fight, unlocking upon local boss defeat with guaranteed boss loot payout.
- Provide a crisp Swiss-brutalist `>= 12px` clearance gauge (`CLEARANCE 0%..100%` + remaining hostiles count) transitioning into the Boss HP/Stagger Banner (`bossHud.ts`) once summoned.

## Capabilities Touched
- `sector-clearance-boss` (new capability)

## Impact
- Adds robust simulation tracking for sector clearance and boss summoning mechanics without any external game or franchise references.
