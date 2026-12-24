## Decisions

**15 joints are enough (owner, 23 Dec 2026).** The bosses and operators have that skeleton. Only figures that look visibly bad are rebuilt, so there are no batches and no sign-off for each.

**Limits live in the view, not in the script.** The debug view needs them in the browser. The module has no imports, so Node reads the same file for the command.

**No jog clip.** The first version of this change wanted one because the stand-in seemed to need `Running_A` at 0.58. That came from the guessed clip speed of 5.2 m/s. Against the measured speed it needs about 1.0.

**Clip speed is measured on the drawn foot.** For each clip: the speed at which the lowest point of the boot moves back while it is within 2 cm of its lowest height, on a figure of 1.7 m. It depends on where the boot hangs:

| Clip | Boot on the foot bone (plain enemies) | Boot in one piece with the shin (kits) | Old guess |
|---|---|---|---|
| `Walking_A` | 0.68 | 0.74 | 1.75 |
| `Running_B` | 2.0 | 2.3 | 5.0 |
| `Running_A` | 3.6 | 4.4 | 5.2 |

**Wider range for runners and swarms.** A runner at 5.4 m/s takes a double step in about 0.4 s, which is a normal sprint. Figures under 0.8 m take up to seven double steps a second, as a mouse does. A slower playing speed would make them slide.

**The slide limit grows with the figure.** 5 cm on a 1.7 m figure looks the same as 10 cm on a boss of 3.4 m.

## What looked bad and was rebuilt

Every figure was looked at in rendered pictures on 24 Dec 2026 (`review/2026-12-24-models/`).

| Figures | What was wrong | Now |
|---|---|---|
| Plain stand-in, runner, enforcer, heretic, and the four outpost figures on the same plates | Head floating above the collar, arms and legs in one stiff piece | Waist part, upper and lower arms, thighs, shins and boots on their own bones, still one draw call |
| Walk and run of the six bosses | Feet hovered about 6 cm above the floor and slid up to 1.2 m | `scripts/rig-actors.mjs` puts the foot down first and bends hip and knee to reach it; slide 4 to 7 cm against a limit of about 10 |
| Run of the two hounds | Needed 6.5 strides a second, paws slid 11 cm and sank into the floor | `scripts/forge-hound-clips.mjs` places the drawn paw tips; gallop of 0.45 s |

The other kits, the shapes of the bosses and the three operators looked fine and stay as they are.

## Left out of the first version, and why

- **Classes drone and swarm**: only the unused files had them. Flying and swarming enemies are kits now.
- **Lower detail at 22 and 40 m**: an enemy has at most about 1,000 drawn triangles and all of a kind share one draw call. A boss has under 4,000 and there is one. A second model would save nothing that can be measured.
- **Texture memory and number of models in a level**: the drawn parts have no textures.
- **Blend times**: `GAME.md` holds the window. Hits and attacks go below it on purpose, so that input and hits show at once.
- **Atlas-09 mechs**: over every limit and of unclear origin. Their fetch script is gone.
- **Order of replacement**: replaced by the rule above, only what looks bad.
