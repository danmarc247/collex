## Budgets by class

All values are at or below the `GAME.md` classes ("other character": 8k triangles, 2 materials, 1024, 3 MB). Stricter numbers are chosen because a stacks sector wakes up to 600 enemies and the low tier allows 200k triangles.

| Class | Kinds | Triangles | Materials | Texture | File | Joints |
|---|---|---|---|---|---|---|
| grunt | standin, runner, heretic | 6,000 | 2 | 1024 | 1.5 MB | 41 (shared rig) |
| heavy | enforcer, every elite | 8,000 | 2 | 1024 | 2.5 MB | 41 |
| drone | drone | 3,000 | 1 | 512 | 1 MB | up to 12 |
| swarm | swarm species (instanced) | 800 | 1 | 256 | 0.4 MB | up to 8 |
| boss | understudy, six installment bosses, end boss | 8,000 | 2 | 1024 | 3 MB | up to 80 |
| npc | hub operators, vendors | 8,000 | 2 | 1024 | 3 MB | 41 |

Boss class is the owner's call: `six-boss-archetypes` and `GAME.md` give 8k and 2 materials; the atlas-09 trial needs about 15k and 4. If the owner raises it, the boss row changes here and in `scripts/asset-lint.mjs`, and nowhere else.

## Locomotion fit, measured

Time scale = sim speed / clip speed x 1.7 / figure height (`animate.ts`). Window allowed by this change: 0.6 to 1.5 before the clamp (the code clamps to 0.55 to 1.7).

| Kind | Speed m/s | Height m | Clip | Scale | Fit |
|---|---|---|---|---|---|
| standin | 3.2 | 1.8 | `Running_A` (5.2) | 0.58 | no (slow-motion run) |
| standin | 3.2 | 1.8 | `Walking_B` (1.6) | 1.89 | no |
| runner | 5.4 | 1.75 | `Running_B` (5.0) | 1.05 | yes |
| enforcer | 2.2 | 1.9 | `Walking_A` (1.75) | 1.12 | yes |
| heretic | 3.0 | 1.8 | `Walking_B` | 1.77 | no |
| heretic | 3.0 | 1.8 | `Running_B` | 0.57 | no |

Two ways to fix stand-in and heretic: a jog clip with native speed 3.0 to 3.2 m/s (the Quaternius Universal Animation Library has `Jog_Fwd_Loop`, owner download, same family of 53 joints so a retarget to the 41-joint rig is needed, and `assets-sourcing` says shared animations must share a rig), or change the sim speed to 2.6 or 4.4 m/s. A sim speed change is a gameplay change and not part of this change. Proposed: the jog clip, authored on the shared rig by cloning `Walking_A` with a longer stride.

## Static models

A model with no skin cannot pass for a humanoid. A static model may stay only as a part of a rig: a mesh bound to one joint at export, with its pivot on that joint. The current runtime does this with primitives; the rule here makes the bar testable (a file passes or fails the lint), instead of leaving it to a look.

## Atlas-09

Licence: CC0 for assets, code MIT. Open: provenance (concept images by an image generator, meshes by an image-to-3D service), triangle count (10.5k to 17.2k after simplification), 4 to 5 materials, size 16 to 23 m. Not adopted by this change. If the owner accepts provenance and a boss budget of 15k and 4, only a boss may use it, after a UV re-bake, and it must still pass the bar below.
