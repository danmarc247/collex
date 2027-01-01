# The whole screen breaks up when the player is hit critically

## Why
Owner, 30 December 2026: "have several jitter/glitch WHOLE SCREEN animations (0.5 sec-1 sec only) if the player receives critical hits of different damage kinds." Today every hit on the player looks the same: a short red flash and a small colour split.

## What Changes
- A critical hit on the player starts a full-screen disturbance of the picture, 0.5 to 1 second long.
- Each of the seven damage kinds has its own disturbance, so the player learns what hit them.
- Enemies roll no critical hits, and that stays so. A critical hit on the player is one heavy hit, measured by the health it takes. Balance does not change.

## Impact
Picture and one sound cue only. No change to damage, saves or replays. The hit event gains the damage kind and the share of health lost, both of which the simulation already knows.
