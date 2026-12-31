# finale-stage Specification

## Purpose

The finale of the story in `wet_room_finale`: its gate, stage, phases, the choice to fight or refuse, and what each ending leaves behind. The boss itself is defined in `sector5-enemies-and-finale-boss`, the Collapse in `collapse-ending`.

## Requirements

### Requirement: The finale is the final map of Sector 5
The game's finale SHALL take place only in the zone `wet_room_finale` (Condenser Plenum), the extra map after the three zones of Sector 5. No Sector 4 zone and no Debug preview SHALL lead to it or start chapter 16.

#### Scenario: No finale elsewhere
- **WHEN** all these conditions hold and the player takes the exit of a Debug preview floor or clears the last zone of Sector 4
- **THEN** the zone `wet_room_finale` does not load and chapter 16 does not start

### Requirement: The gate of the finale
The entry of `wet_room_finale` SHALL be the gate of Outpost V (`hub_collapse`), open when `splintered_web`, `astrolabe_abyss` and `synaptic_cortex` are cleared, the character level is 30, chapter 15 is told and knowledge is 90 or more. In free roam it SHALL always be open. While it is closed, the gate SHALL name what is missing.

#### Scenario: Due
- **WHEN** a level 30 character with the three Sector 5 zones cleared, chapter 15 told and knowledge 90 uses the gate of Outpost V
- **THEN** the zone `wet_room_finale` loads and the level hash equals the golden hash for seed 7

#### Scenario: Not due
- **WHEN** the same gate is used at level 29, or with `synaptic_cortex` uncleared, or with chapter 15 untold, or with knowledge 89
- **THEN** no travel starts and the gate names the missing condition

### Requirement: Stage layout
The zone SHALL be a hand-built level of 38 by 38 cells. It SHALL hold: the command chair with Anselm Tern at the centre (0 m, 0 m), the player's start 12 m south of it, 12 operative stations on a ring of 9 m radius at every 30 degrees starting at 0 degrees, a flooded floor, and at the start a gate.

#### Scenario: Ring positions
- **WHEN** the level is built
- **THEN** operative station k (0 to 11) stands at 9 m x (sin 30k degrees, cos 30k degrees) from the chair, within 0.6 m (the hex cell)

### Requirement: Gate at the start
The gate at the start SHALL stay shut until the Pale Sovereign is down. When it opens it SHALL move near the player.

#### Scenario: No exit
- **WHEN** the player stands on the exit cell before the ending
- **THEN** no travel starts, also when all operatives are down

### Requirement: Finale HUD labels
In the finale zone the minimap SHALL be hidden, the health bar SHALL read RETENTION INDEX and the stamina bar STIM / ADRENALINE BUFFER.

#### Scenario: HUD relabel
- **WHEN** the scene is entered
- **THEN** the minimap is hidden and the two bars carry their new labels

### Requirement: Reading the last stage
Anselm Tern SHALL be drawn seated on the command chair, and no lamp post SHALL stand inside the ring of operatives; the light there hangs. The entrance of the Pale Sovereign and the closing lines after its defeat SHALL open as a talk that the player closes. While such a talk is open nobody attacks and no step of the finale passes. The names of the loot and the banner of the victory SHALL appear only after the closing lines are closed.

#### Scenario: Seated speaker
- **WHEN** the zone is built
- **THEN** one actor sits on the chair in the centre, and no light with a post stands within 9 m of it

#### Scenario: Entrance in peace
- **WHEN** the twelfth operative is down and the player leaves the entrance talk open for 1200 steps
- **THEN** the Pale Sovereign has not moved, no Silence has started, and it fights once the talk is closed

#### Scenario: Closing lines first
- **WHEN** the Pale Sovereign is defeated in the story
- **THEN** all closing lines stand in one talk, no loot name and no victory banner is visible, and both appear once it is closed

### Requirement: Phase machine
The finale SHALL run the phases Address, Pivot, Ensemble, Sovereign and Ending in this order. Silence can interrupt Ensemble and Sovereign or follow the pivot, and leads to the last words and Ending unless an attack breaks it. Phase changes SHALL depend only on the tick, the player's actions and story flags passed in as values, so that a run is deterministic per seed and input list.

#### Scenario: Refusing at the pivot is final
- **WHEN** the player chooses "Do not swing" at the pivot
- **THEN** the conversation goes on to the last words, an attack no longer changes anything, and the ending is the chosen refusal

#### Scenario: Same hash twice
- **WHEN** the same seed and input list run twice for 3600 steps
- **THEN** the two snapshots are equal

### Requirement: Address start and held attacks
Address SHALL start when the player is within 10 m of the chair or at step 300, whichever is first; attack actions SHALL be ignored during Address and Pivot.

#### Scenario: Address by distance
- **WHEN** the player walks north at 6 m/s from 16 m south of the chair
- **THEN** Address starts at the step where the distance first falls to 10 m or less (about step 60), not at step 300

#### Scenario: Tern waits for the player
- **WHEN** the player has arrived and is still more than 10 m away before step 300
- **THEN** no conversation is open; once Address starts, chapter 16 opens before the finale can go on, even when several steps run between two frames

#### Scenario: Address by time
- **WHEN** the player stands still
- **THEN** Address starts at step 300

#### Scenario: No attack in Address
- **WHEN** the player presses attack during Address
- **THEN** no swing starts and no operative is awake

### Requirement: A new attempt after a death
Chapter 16 is told once, so an attempt after a death or a reload SHALL NOT wait for it. It SHALL start in the Ensemble when chapter 16 has been told, and directly in the Sovereign phase when the Pale Sovereign has already risen. Refusal by standing still SHALL stay possible in every attempt.

#### Scenario: Retry after a death
- **WHEN** the player dies in the Ensemble, or in the Sovereign phase, and enters `wet_room_finale` again
- **THEN** the attempt starts in the Ensemble, or in the Sovereign phase with `bark_sovereign_after_death` in place of the entrance, also after a reload

### Requirement: Ensemble
When the player raises the halberd at the pivot, the 12 operatives SHALL wake at once: 3 stand-ins, 3 heretics and 6 enforcers (none elite), each with the weapon prop of its kind. During the Ensemble every operative's recover time SHALL be 50 percent of its normal value and paint splats SHALL have 1.5 times their radius. A slain operative SHALL lie flat in a state `down`, and when all 12 are down the Sovereign phase SHALL start.

#### Scenario: All wake
- **WHEN** the player chooses to raise the halberd at tick T
- **THEN** at tick T + 1 twelve enemies are awake and none is elite

#### Scenario: Faster recovery
- **WHEN** a stand-in's recover phase would last 24 steps
- **THEN** during the Ensemble it lasts 12 steps

#### Scenario: Lie flat
- **WHEN** an operative's health reaches 0
- **THEN** it enters `down`, stays at its position and no longer attacks, and 11 operatives remain

#### Scenario: Ensemble ends
- **WHEN** the 12th operative is down
- **THEN** the phase is Sovereign, the final boss is awake and `chapter_16_sovereign_rises` plays

### Requirement: The final boss
The Sovereign phase SHALL be the fight against the final boss of Sector 5 (Pale Sovereign), with the health phases, rewards and 300-step core countdown of the spec `sector5-enemies-and-finale-boss`. Anselm Tern SHALL stay seated and never fight. A refusal at the pivot or in any later phase SHALL end the fight without defeat and without boss rewards.

#### Scenario: The arbitrator does not fight
- **WHEN** the Sovereign phase runs
- **THEN** Anselm Tern makes no attack and cannot be damaged

### Requirement: The open core
Damage of any kind that would kill the Pale Sovereign SHALL open its core instead. The open core asks "Was it enough?" and the player SHALL be able to answer both ways: an attack SHALL finish it, no attack for the whole 300 steps SHALL start Silence when refusal is allowed. While the core is open the Pale Sovereign SHALL NOT attack, move or call others. A finish in the story SHALL give the ending `renewal`.

#### Scenario: Boss defeated
- **WHEN** the core is open for more than 60 steps and the player attacks
- **THEN** the phase is Ending with ending `renewal`, and the epilogue chapter 17 starts

#### Scenario: A swing already under way
- **WHEN** an attack lands in the first 60 steps after the core opens
- **THEN** the core stays open and the countdown goes on

#### Scenario: Burned down to nothing
- **WHEN** burning would take the last health of the Pale Sovereign
- **THEN** it stays alive and its core opens

#### Scenario: Nobody attacks while the core asks
- **WHEN** the core is open and the player stands beside the Pale Sovereign without attacking
- **THEN** the player takes no hit until the countdown ends

#### Scenario: Standing still is an answer
- **WHEN** refusal is allowed and the player makes no attack for the 300 steps of the core countdown
- **THEN** Silence starts, and the last words follow 480 steps later

#### Scenario: Changing the answer
- **WHEN** Silence started from the open core and the player attacks before step 480 of it
- **THEN** the Pale Sovereign is defeated and the ending is `renewal`

#### Scenario: No refusal to give
- **WHEN** friction is 14 and the core countdown ends without an attack
- **THEN** the Pale Sovereign is defeated and the ending is `renewal`

#### Reference: Answers at the open core
- An attack in the first 60 steps does not count: a swing may already be under way.
- When refusal is not allowed, the end of the 300 steps finishes the Pale Sovereign.
- An attack before step 480 of the Silence that followed also finishes it.
- Burning and poison open the core like a blow does.

### Requirement: The cost of refusing is unmistakable
Refusing SHALL skip the final boss and its rewards, and the player SHALL be told so in plain words before it can happen. The notice SHALL be plain interface text, not spoken by a character, not hidden in a tooltip, not carried by colour alone, and exempt from interface decay. Its text and moments SHALL be those of the reference below.

#### Scenario: Told at the pivot
- **WHEN** the pivot offers "Do not swing"
- **THEN** the full notice is visible under it before any choice is made

#### Scenario: Standing still by accident
- **WHEN** refusal is allowed and the player has not attacked for 180 steps in the Sovereign phase
- **THEN** the notice appears with 5 seconds left, counts down, and disappears on the next attack

#### Scenario: Notice at the open core
- **WHEN** the core opens and refusal is allowed
- **THEN** the notice is shown at once with 5 seconds left and "Attack to finish it"

#### Scenario: No notice when refusal is not possible
- **WHEN** friction is 14 and the player stands still for 2000 steps
- **THEN** the notice never appears

#### Scenario: Last words
- **WHEN** the last-words choice is shown
- **THEN** the notice is still visible, without "Attack to keep fighting"

#### Reference: The notice
Text: "REFUSE TO FIGHT: this ending skips the Pale Sovereign and you will not get its rewards. Your character and save are kept. You can come back and fight it in free roam."

It is shown:

- at the pivot, directly under "Do not swing", before the player chooses;
- during the Ensemble and Sovereign phases, while refusal is allowed, from 180 steps without an attack, with the seconds left until Silence and the words "Attack to keep fighting";
- during the whole core countdown, while refusal is allowed, with the seconds left and the words "Attack to finish it";
- during the whole of Silence and beside the last-words choice. Until step 480 of Silence it SHALL also say "Attack to keep fighting", or "Attack to finish it" when the core is open.

### Requirement: The silence trigger
When the story allows refusal (friction 15 or more), the Silence phase SHALL start when the player has made no attack action for 480 consecutive steps (8 s) during the Ensemble or Sovereign phase, or when the player chooses "Do not swing" at the pivot. Any attack action SHALL reset the counter. It SHALL carry on from the Ensemble into the Sovereign phase. With friction below 15 the counter SHALL NOT run and the pivot SHALL offer only "Raise the halberd".

#### Scenario: Eight seconds
- **WHEN** friction is 15, the Ensemble is running and no attack is made for 480 steps
- **THEN** Silence starts on step 480 of that stretch, not on step 479

#### Scenario: Attack resets
- **WHEN** the player attacks at step 300 of a stretch
- **THEN** the counter is 0 at step 301 and Silence can start 480 steps later at the earliest

#### Scenario: Not allowed
- **WHEN** friction is 14 and the player stands still for 2000 steps during the Ensemble
- **THEN** Silence never starts

#### Reference: When refusal is allowed
Friction is read once, on arrival in the arena, like the story reads it. Standing still raises friction, so a later look would let a character refuse whom the story refused the choice.

#### Reference: What the counter leaves out
- Steps spent in Address or Pivot.
- The open core, which has its own window of 300 steps (requirement "The open core").

### Requirement: Silence beats
During Silence, enemy attacks SHALL stop, operatives and the final boss SHALL hold, and the beats SHALL run at the steps of the reference below. An attack action before step 480 SHALL end Silence and return to the phase it came from, or finish the Pale Sovereign if its core is open. A Silence chosen at the pivot is told by the conversation itself and SHALL NOT be broken by an attack.

#### Scenario: Attack breaks it
- **WHEN** Silence started in the Ensemble and the player attacks at step 200 of it
- **THEN** the phase is Ensemble, the enemies act again and the silence counter restarts at 0

#### Reference: Beats, in steps from the start of Silence
| Step | What happens |
|---|---|
| 0 | the warning chimes stutter |
| 240 | a thin radio ping |
| 360 | the last emitter whine ends |
| 480 | the water is still and the paint decals hover |

### Requirement: Last words
At step 480 of a Silence the last-words choice SHALL appear with the gates of the story spec. The last-words knot SHALL be visited only then, when nothing cancels the refusal any more, because the story plays it once.

#### Scenario: Choice appears at 480
- **WHEN** Silence has run 479 steps
- **THEN** no choice is shown; at 480 the choice is shown

#### Scenario: A second Silence
- **WHEN** an attack broke one Silence and the player then stands still again
- **THEN** the second Silence reaches the last-words choice

#### Scenario: Gates
- **WHEN** the choice appears with total trust 14 and the pen from chapter 14
- **THEN** all three of quiet, courtesy and audit are offered

### Requirement: Ending sequence
After the closing conversation of a refusal ending finishes in `wet_room_finale` the HUD text SHALL melt to hexadecimal strings for 120 steps, then show the single cursor `>` for 60 steps, and then the Collapse SHALL start (180 steps after the conversation closes). The ending `renewal` SHALL start no Collapse and SHALL play chapter 17. Outside `wet_room_finale` (debug view, `?collapse=1`) the Collapse SHALL start at once as before.

#### Scenario: Timeline of a refusal
- **WHEN** the closing conversation for ending `quiet` closes at tick T
- **THEN** the melt runs from T to T + 120, the cursor shows from T + 120 to T + 180, and the Collapse phase is `running` at T + 180

#### Scenario: Renewal
- **WHEN** the ending is `renewal`
- **THEN** the Collapse phase stays `idle` and chapter 17 is told

#### Scenario: Debug start
- **WHEN** the page loads with `?collapse=1`
- **THEN** the Collapse phase is `running` on the first frame

### Requirement: Fighting the Pale Sovereign in free roam
In free roam the gate of Outpost V SHALL lead to `wet_room_finale` again, after a refusal as well as after `renewal`, as often as the player likes. Such a visit SHALL start directly with the Sovereign phase: no conversation, no operatives, no refusal by standing still, no ending, no Collapse and no chapter 16 or 17. After a defeat the exit to Outpost V SHALL open.

#### Scenario: Return after a refusal
- **WHEN** a character that refused enters `wet_room_finale` in free roam and defeats the Pale Sovereign
- **THEN** it gets normal boss loot and the one-time currency and stat bonuses without the story pair, the boss is recorded as defeated, the exit opens, and no ending or Collapse starts

#### Scenario: Standing still in free roam
- **WHEN** the player stands still for 2000 steps in a free roam fight at friction 100
- **THEN** Silence never starts and the refusal notice never appears

#### Scenario: Endings stay as they were
- **WHEN** a character with the ending `quiet` defeats the Pale Sovereign in free roam
- **THEN** its story ending is still `quiet`

### Requirement: First-defeat rewards
Every Pale Sovereign victory SHALL roll normal boss loot. Only a story victory SHALL add one Artifact and one Legendary, including at zero Friction. Show the dropped gear after the closing lines. Saving or leaving SHALL send uncollected gear to the recovery shelf under its usual capacity rules. The first actual defeat per character SHALL also grant currency, 35 permanent maximum HP and 10% damage. Positive Friction at victory SHALL also grant 25% critical damage. These bonuses SHALL survive reload and changes in Friction. Free roam SHALL skip refusal and omit both bonus items, including after a refusal ending.

#### Scenario: Repeat fight
- **WHEN** a character that has already defeated the Pale Sovereign defeats it again
- **THEN** the drops follow normal boss loot with a Legendary floor, without the story pair, another stat grant or a refusal choice

### Requirement: Save state after the ending
No ending SHALL delete or reset a save. When a refusal ending starts the Collapse, the game SHALL first save the character at Outpost V with level, items, progress and story state unchanged, and SHALL add the ending to the stored list `endings` (unique values of quiet, courtesy, audit). After the Collapse the title screen SHALL show the existing character roster. Selecting the saved character SHALL resume that character. An empty slot SHALL offer + NEW CHARACTER.

#### Scenario: Refusal keeps the character
- **WHEN** ending `quiet` is reached, the Collapse has run and the player selects the saved character in the roster
- **THEN** the character stands in Outpost V with the level, items and progress it had, and free roam is unlocked

#### Scenario: Reload mid-collapse
- **WHEN** the page is reloaded 30 s into the Collapse
- **THEN** the title shows the saved character in the roster, the save loads in Outpost V, the Collapse does not start again, and `endings` lists the ending

#### Scenario: Second ending
- **WHEN** a later run ends with `audit` after an earlier `quiet`
- **THEN** `endings` holds both, in order of first reach, without duplicates

#### Scenario: Test mode
- **WHEN** the page runs with `?test=1`
- **THEN** no save is written

### Requirement: What an ending unlocks
Every ending, refusal or `renewal`, SHALL unlock free roam in all five sectors, with enemies at the character's level. Only the defeat of the Pale Sovereign SHALL give its rewards and count as a boss kill.

#### Scenario: Refusal is not a boss kill
- **WHEN** a character continues after a refusal
- **THEN** the Pale Sovereign is not recorded as defeated and none of its rewards are in the bag

#### Scenario: Renewal keeps the save
- **WHEN** the ending is `renewal` and the player reloads after chapter 17
- **THEN** the run save loads and free roam is unlocked
