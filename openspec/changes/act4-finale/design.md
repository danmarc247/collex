## Place: the final map of Sector 5 (decided)

Owner, 21 Dec 2026: "Sector 5 has the FINAL extra map". The stage is the zone `wet_room_finale`, which `sector5Adapter.ts` already lists at level 30. No scene id `plenum` is added. "Condenser Plenum" and "Sub-Level 00" are the story's names for this map.

The level 30 gate comes from `docs/engineering/campaign-zone-level-table.md`. Chapter 15 and knowledge 90 were already conditions of chapter 16; the gate asks for both. The story does not ask for the knowledge again: part of it comes from friction and can sink on the way from the gate to the chair.

## Final boss (follows from the place)

The map has a final boss, so the earlier question whether a boss appears is answered: it does. The order follows `docs/lore/the-legend-to-come-campaign-lore.md` 3.5, where the last boss phase meets Standing Order Zero. Anselm Tern stays a seated man who never fights.

## Refusing (decided)

Owner, 21 Dec 2026, on whether refusing skips the boss and its rewards: "Yes. But make it VERY clear". On deleting the save: "I think that is a bit much. Correct this."

- Refusal skips the Pale Sovereign and its rewards. The interface says so in plain words at every point where the player can refuse. This matters because standing still for 8 seconds also counts as refusing, so it can happen by accident.
- The refusal is not a permanent loss (owner, 21 Dec 2026: "Yes, allow refighting the Pale Sovereign in free roam"). A free roam visit is only the boss fight, because the story has already ended.
- No ending deletes a save, and every ending unlocks free roam. Today the code ties free roam to `finaleBossDefeated`; it needs its own "campaign finished" flag, so that a refusal does not count as a boss kill.

## Names (decided)

The final boss is the **Pale Sovereign** (owner, 21 Dec 2026). The Interlocutor is only Anselm Tern.

## Phase timeline (steps of 1/60 s, counted from the start of each phase)

| Phase | Starts when | Ends when | Player can |
|---|---|---|---|
| Address | scene loaded, player within 10 m of the chair, or step 300 at the latest | the pivot choice is shown (about line 38 of chapter 16) | move, dodge; attack is ignored |
| Pivot | Address ends | a choice is made | choose raise or (if allowed) do not swing |
| Ensemble | raise chosen | all 12 operatives are down | everything |
| Sovereign | the last operative falls | its core is open (300 steps) and the player attacks, or stands still to the end | everything |
| Silence | do not swing chosen, 480 steps without an attack during the Ensemble or Sovereign phase, or no attack while the core is open (if allowed) | last words chosen | move; before step 480 an attack ends it and returns to the phase before it, or finishes the open core. After "Do not swing" it is final |
| Ending | last words chosen (refusal) or the Pale Sovereign is finished (renewal: visit `chapter_16_sovereign_down`) | Collapse starts 180 steps after the closing lines are closed (refusal) or chapter 17 starts (renewal) | nothing (input captured) |

## Silence beats

Taken from the ink knot (4, 6 and 8 seconds), in steps from the start of Silence: 0 chimes stutter and drop pitch, 240 a thin radio ping, 360 the last emitter whine snaps, 480 the water is glass-flat and droplets hang. At 480 the last-words choice appears.

## Names of the ensemble

Bible and ink differ (Merchant-09, Rebel Leader, Dying Priest against Pell Hargreave, Ysolde Kray, Father Benedikt, Kaz, Mirela, Bram). The ink names win; the bible is history.

## Logical errors removed (21 Dec 2026)

Owner: "Optimize and throw out or logical errors", "The story is already quite complex." No story was added.

- "Was it enough?" could not be answered by standing still: refusing took 480 steps, the core stayed open for 300. The open core now has its own rule.
- Chapter 16 is told once, so a death in the finale would have left the next attempt waiting for it. A new attempt starts at the fight.
- The last words also play once. Opening them at the start of Silence would have lost them if an attack broke it. They open at step 480.
- The chapter told the whole fight at the choice, before it was fought. The entrance of the Pale Sovereign is its own knot.
- "Energy full" is dropped as a condition for refusing. Energy refills in about 6 seconds, so it changed almost nothing and needed a second wording of the notice.
- Texts: K-04 no longer raises the weapon before the choice to raise it, Anselm Tern stays seated, the promise of zero cooldowns is gone, and the quiet ending fits operatives who stand or lie.

## The fight in the running game

- `src/sim/systems/finaleRuntime.ts` joins the pure rules of `finale.ts` to the world: `enterFinale` builds the arena and starts the attempt, the Sector 5 step handler advances it, and its moments leave as `finale` events.
- The conversation answers through the action command `finale` (`address_done`, `raise`, `refuse`, `quiet`, `courtesy`, `audit`), so a run stays deterministic for one seed and input list.
- The Pale Sovereign uses the boss body and melee of the `understudy`. Its shockwave and laser are its own (`src/sim/systems/finaleSovereign.ts`, numbers in `finaleTuning.ts`) and use the telegraphs the view already draws. An owner-approved look is still open (task 4.2).
- The calm core replaces the attacks and summons that the boss data of `sector5-enemies-and-finale-boss` gives its last phase. With enemies attacking, standing still for 300 steps would not be a choice.
- Enemy ailments do not tick in the running game yet (`Collex-3ntw`). The rule that damage opens the core already covers them.
- `src/game/finale/finaleLink.ts` compares the story and the simulation on every frame and sends what is missing. It does not listen for clicks, so an answer cannot be lost in a frame without a simulation step.
- The operatives wake when the last line is closed, not at the click: an open panel takes the player's input.
- The questions of the finale cannot be closed unanswered. Before, Escape hid them for good and the fight never began.
