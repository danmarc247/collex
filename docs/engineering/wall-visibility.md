# Wall visibility

Walls stay solid. What they cover shows through as an outline: the player in blue, enemies in red, attack marks in their own shape. This is the only wall display (owner, 23 December 2026). The earlier trial modes and their switch are gone.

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
