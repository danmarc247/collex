# Design

## Which clip shows

First match wins.

| What the simulation reports | Clip | Place in the clip |
|---|---|---|
| dead | `Death_A` | kneels for 62 steps, falls for 38, stays down: the beats of `fx/deathChoreography.ts` |
| frozen | the last one | held, also in the middle of a fade |
| phase change, 48 steps | `Hit_A` | thrown back in 8 steps, upright again in 40 |
| stagger | `Hit_A` | over the whole stagger |
| own attack | `Attack` | arm back over the warning (fast, then held), blow in 7 steps, back over the recovery |
| attack of its Sector (`activeAttackTelegraph`) | `Attack` | the same, from the progress of the warning; back in 26 steps |
| moves | `Walk`, above 1.5 times its pace `Run` | runs by itself, one double step covers the ground a leg can reach |
| otherwise | `Idle` | runs by itself |

## Decisions

- **Own small player instead of `CharacterRig`.** The rig blends clips by name on the shared figures and expects their merged mesh. A boss has its own skeleton and six clips; the player needs one weight per clip. It runs inside the update of the rig, so far or hidden bosses keep the reduced rate.
- **The fall replaces squash and tilt for bosses.** Options: (a) play both, which flattens a body that already lies down; (b) leave the clip out, which keeps a rigid statue; (c) the clip alone. Chosen: (c). Flash, shaking, shock wave and dissolving stay.
- **Edge light in the material, not as a lamp.** Options: (a) a lamp per boss, which lights the floor and costs on every material; (b) an outline pass, which costs a second draw of 6 to 15 parts; (c) a term in the emissive colour of the boss materials. Chosen: (c). It costs no draw call, and the loading warm-up compiles it with the boss.
- **Culling by the whole figure.** Each part has the bounds of its rest pose. A raised arm would vanish at the edge of the screen, so every part uses the bounds of the whole body.
- **Lighter body with the same materials.** Most of each boss texture has a brightness of 0.004 to 0.022 on polished metal, so only reflections showed. The body now has the numbers of the enemy plates: metal 0.15, roughness 0.55, dark colours raised by 0.07, a grey light of its own of 0.02. That lies between the light and the dark plates of the enemies, because a boss is one dark colour all over. Light colours stay as they are.
- **Hit flash on the outline.** Options: (a) white-hot over the whole body as for normal enemies, which flickers over 3 to 5 m of screen height at every hit; (b) the outline gets brighter, the body only a little. Chosen: (b). A new flash starts at most every third of a second and is weaker with reduced flashing.
- **One cage for immunity.** It had the size of the old small figure and covered the legs only. Options: (a) enlarge the wire cage and the violet tube in it, which hides the boss behind a column; (b) enlarge the cage and drop the tube. Chosen: (b).
- **Drawn height in a module without the loader** (`bossSpecs.ts`), so the HUD can place the bar without loading the model code.
- **Size of the two kinds of boss.** The simulation takes hits within 1.10 m of a Zone boss and within 1.32 m (1.2 times) of the guard of a floor. The guard is now drawn 1.2 times as large too, so figure and hit area grow alike. The boss of a Zone is drawn at 1.25, so it is the larger of the two. Sideways every figure stays within 0.4 m of its hit area. In front the hit area reaches 0.2 to 0.9 m farther than the flat figures, as before.
