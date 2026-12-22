# Boss motion and edge light

## Why

Each of the six boss files holds six clips (idle, walk, run, attack, recoil, fall), but nothing plays them: a boss slides through the arena in its rest pose, and its attack shows only on the floor. In front of dark walls the dark bosses also vanish, first of all the boss of Sector I.

## What Changes

- A boss moves with its own clips, chosen from what the simulation already reports: standing, walking, its own attacks, the attacks of its Sector, a phase change, a stagger, its death.
- Attacks are pinned to simulation steps. The raised arm is part of the warning, and the blow of the clip lands with the hit.
- A dying boss falls by its clip. It is no longer squashed and tilted as a rigid figure.
- Each boss carries a light along its outline in its accent colour, weaker on the white floors of Sector IV.
- The body of a boss gets the lighter, duller plates of the normal enemies. The boss of Sector IV keeps its dark metal, because dark is what stands out on a white floor.
- A hit lights a boss up, at most three times a second. Until now a boss showed no reaction of its own.
- Health bar and immunity cage fit the size in which the boss is drawn.

## Impact

- `src/game/view/actors/`: new `bossMotion.ts`, `bossFigure.ts`, `bossShading.ts` and `bossSpecs.ts` (split from `bossModels.ts`). `src/game/hud/bossName.ts` gives the height of the bar. No change to the simulation, hitboxes or balance.
- Size, in a commit of its own that can be taken out: the boss of a Zone is drawn at 1.25 times the height in its file (3.4 to 4.0 m, was 2.75 to 3.2 m), the guard of a floor at 1.2 times (3.3 to 3.7 m, was 4.2 to 4.6 m). Until now the guard was larger than the boss it guards. Hit areas are unchanged.
- The look needs the owner's sign-off in the trial version before it goes to `main`.
