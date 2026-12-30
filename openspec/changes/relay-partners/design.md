## Approach

Map three operators to complementary non-damaging calls and audit existing support roles. Prototype opt-in operator training at one replay gate and persist local progress.

## Verification

Test solo parity, pathing, disengagement, load and deterministic replay. Keep all state local to the character.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- Three operators each have one call: mark a flank, name a dangerous cast, point to the last enemies. A call is information only.
- A partner is a voice and a mark, not an entity in the zone. It cannot block, draw aggro or deal damage, so pathing stays untouched.
- Training counts finished replays per operator and changes how early the call comes, never what the player deals or earns.
- The choice is made at the replay gate, is optional and lasts for one run.

## Three operators, three calls (task 1.1)

| Operator | Call | Why this person | Starts | Ends |
|---|---|---|---|---|
| Vesper Kroll, telemetry | Flank: an awake group comes at the hero from the side or from behind | Watches every body on the floor plan | Two or more hunters of one group, more than 80 degrees off the hero's facing, 5 to 15 m away, on three looks in a row | They die, give up, get within 5 m or come round to the front, or after 4 s |
| Dr. Maren Solis, optics | Cast: names a dangerous attack while it winds up | Reads light and machines | A boss attack, or an elite's wind-up or floor mark of 39 steps or more, within 16 m, 12 steps after it begins | The attack lands, or its enemy dies, staggers or stops |
| Pell Hargreave, stores | Last enemies: the walkable way to the nearest of them | Counts what is left on the shelf | Six to eight are left and no boss is up | Five are left, a boss is up, or the floor ends |

Training: every finished replay with an operator raises their rank by one, up to four. A rank calls a flank 1.5 m farther out, a cast 3 steps sooner after its wind-up begins, and the last enemies one enemy earlier. No rank changes damage, health, drops, XP or any enemy.

One partner per run, so there is one kind of call per run. The three do not overlap: one is about the middle of a fight, one about a single attack, one about its end.

### Cues the game already gives, and what a call does with each

| Existing cue | Where | With a partner |
|---|---|---|
| Caller: crossed circles and a horn, then two helpers arrive | `view/fx/supportMarks.ts`, `supportSounds.ts` | Kept. Called helpers never trigger a flank call and a caller's horn is never named as a cast |
| Turret aim line, repair dashes, shield cone | `view/fx/supportMarks.ts` | Kept. No call covers them |
| Radar: ring with a count round an awake group, pings at the rim | `hud/minimap/enemyPings.ts` | Sharpened. The radar shows every group and no urgency; the call picks the one coming from outside the hero's view |
| Floor marks, status tag and sound of a boss attack | `bossChoreography`, `hud/bossHud.ts` | Sharpened. They show where it lands. The name of the attack appears nowhere in the game today |
| Floor mark of an elite's wind-up | `telegraph` event | Sharpened in the same way |
| Pings and dashed trail to the last five | `STRAGGLER_PING_MAX_HOSTILES`, `hudSync/cleanupRoute.ts` | Handed over. The call covers only the gap before them and stops at five, so both never show at once |
| Clearance gauge | `hudSync/clearance.ts` | Kept. It gives the count, the call gives the way |

### Why it cannot change a run

- The step runs last, after every other system. It reads the world and writes only its own record: no trait, no navigation field, no random draw, no simulation event.
- The way to the last enemies uses a private distance field. `nav.pursuit` stays with the enemies.
- The HUD and the floor marks read the record. A new call is recognised by its number.

### Lifetime

The choice is made in an outpost and waits. The first scaled replay the hero stands in binds it to that Zone. It is saved with the character, so closing the game keeps it. The boss of that Zone ends it and counts one finished replay for the operator. In any other Zone the operator stays silent. The gate can change or end it at any time.
