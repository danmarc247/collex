## Decisions

**Decay lives in the simulation, not the picture.** Paint changes gameplay: ochre slows the player and cyan makes enemies slide. A decay done only in the view would leave a slow zone with nothing to see. So the grid decays, and the view follows by events. Rejected: view-only fading of the canvas.

**Scan a slice per step, not every cell every step.** Each step looks at the cells whose index modulo 60 equals the tick modulo 60 (about 365 of 21,904 cells), so the cost is flat and tiny, a cell is checked once a second, and a splat written in one step dissolves over one second as 60 interleaved subsets. At most 128 events per step; cells over the cap simply wait for their next slice, which keeps the rule deterministic.

**Off means no code runs.** `born` (4 bytes per cell, 88 KB for a sector) is allocated only when the setting is on. With `off` there is no scan, no field, no event, and every existing golden stays true.

**Setting changes apply at the next level load.** Changing the rule in the middle of a level would give two different histories for the same seed and input list. The setting is read once when the level is entered and stored in the sim options.

**The kill angle keeps its one draw.** The simulation draws one number for the splat angle today. Changing the value (blow direction plus a jitter drawn by that same call) changes no later draw, so the combat stream stays aligned.
