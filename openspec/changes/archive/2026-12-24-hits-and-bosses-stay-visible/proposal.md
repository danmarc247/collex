# Proposal: Struck figures and bosses stay visible

## Why

- On the white floors of Sector IV the white flash of a hit melts the hero into the ground (Collex-jymz).
- The boss bar at the top of the screen hides a boss that stands in the upper part of the picture (Collex-tklu).

Decided on 24 Dec 2026 by the lead session on behalf of the owner.

## What Changes

- On tilesets with a white floor a struck hero or enemy turns deep red. Dark tilesets keep the light they have. The colour split of the picture after a hit is a quarter as strong on white floors.
- With *Reduce flashing* a struck hero no longer flashes on any floor.
- The boss bar turns see-through while the boss stands behind it. Its text stays readable.
- Debug → REVIEW jump `white-boss-fight`.

Out of scope: other panels of the HUD.

## Capabilities

### Modified Capabilities
- `feedback-effects`: colour of a hit on white floors.
- `hud-widgets`: the boss bar gives way to the boss.

## Impact

- `src/game/view/actors/` (new `hitTone.ts`; `heroMesh.ts`, `jointedBatch.ts`, `crowdDraw.ts`, `index.ts`), `src/game/hudSync/bossBox.ts`, `src/game/hud/` (`bossBarCover.ts`, `screenBox.ts`, `bossHud.ts`). No save change, no package, no asset.
