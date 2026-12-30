# K-04 sculpted once, drawn at two levels

## Why
Owner, 30 December 2026: "the player should look really good, it does not yet. ivory warden looked great in terms of fidelity", "create a higher poly version of our player and see how well it performs", "the blender models might be too high poly" and "clothes are far too medieval".

Today K-04 is assembled from about 30 plain foundry parts without maps, and the character screen shows it at 280 by 196 pixels, stretched.

## What Changes
- One Blender design (`scripts/blender/hero*.py`) gives a master, a figure for the character screen and a lighter one for play, all with maps read from the same surfaces.
- K-04 wears a pressure suit, flight vest and webbing instead of plate: sewn, zipped and strapped. Helmet, visor, cyan ring, crimson shoulder, split coat and white lower legs stay.
- The character screen loads its figure when it opens, draws in the true size of its frame with smooth edges, and shows nothing half finished.
- The plain parts of the old body are no longer used.

## Impact
Cosmetic. No change to the simulation, saves or balance and no new package. Out of scope: weapons and equipment models, enemies, the limits in GAME.md.
