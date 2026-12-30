# Wall visibility

Close to the player, the wall between them and the camera drops to an edge 0.35 m high (owner, 30 December 2026). It clears the floor beside the player and towards the camera, within about 2.5 m. All other walls keep their full height, and what they cover shows through as an outline: the player in blue, enemies in red, attack marks in their own shape. This replaces the rule of 23 December 2026 that the outline is the only wall display.

## The low wall

`lowWalls.ts` holds one rule, written in TypeScript and once more for the shader. The height of a wall vertex depends only on its place, the player and the direction to the camera. No timer takes part, so a wall cannot flicker. The shadow keeps the full wall. A thin line in the wall edge colour of the Zone marks the lowered part. The last arena has a curb instead of walls and is left out.

![The player, an attack line and nearby enemies remain visible behind a large wall in the Forge](media/walls/forge-outline.png)

## What shows through a wall

| Covered thing | How it is drawn |
|---|---|
| Player, enemies, drones | One flat silhouette each, only while a wall covers them |
| Attack marks on the floor | The same marks once more, darkened a little and with a steady rim |
| Warning lines of Zone bosses | The same lines once more, only while a wall covers part of them |
| Blast warning of a slag canister | Its rim and its growing disc once more, fainter |

Bosses of Sector II and the rings of a phase change also leave a mark on the floor. That mark already shows through, so their lines are not drawn twice.

In the pale Zones of Sector IV the walls are light grey, and a glowing red ring looked faint there. On pale walls the marks therefore turn dark red and their rim is nearly solid.

![The attack ring behind the pale walls of White Void](media/walls/white-ring.png)

In the last arena the walls are only a low curb, so they cover no more than feet.

The code lives in `src/game/view/wallVisibility/`. Walls are drawn first of all solid things. What they cover is drawn right after them, and only where a wall is nearer to the camera.

## Measured contrast

[The browser test](../../tests/browser/wallMarks.browser.test.ts) puts each mark behind a wall, draws the picture with and without it and compares the brightness of the changed pixels. A tenth of them reach at least the ratio below. The test asks for more than 3:1. Measured on 23 December 2026 with WebGL 2, mid quality, seed 7, 1280 × 720.

| Mark | Dark walls | Pale walls (White Void) |
|---|---:|---:|
| Attack ring | 7.8 (Corroded Noir) | 4.7 |
| Boss lance | 14.0 (Corroded Noir) | 5.4 |
| Canister warning | 3.9 (Ferrofluid Forge) | 4.8 |
