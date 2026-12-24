## ADDED Requirements

### Requirement: Chapter unlock conditions
A chapter SHALL be due when the ink function `chapter_ready(n)` returns true and the chapter has not been told. `due(ctx)` SHALL start the first ready chapter of kind take, broadcast, scene or finale in told order, at most one per call and not within 1,200 steps of the previous chapter (the finale is exempt). `greet(station, ctx)` SHALL start the first ready talk chapter held at that station. A told chapter SHALL never be shown again.

#### Scenario: Unlock table
- **WHEN** `chapter_ready(n)` is evaluated (know() is knowledge earned plus passive knowledge)
- **THEN** it follows this table:

| Chapter | Rule |
|---|---|
| 1 | in a sector: the scene is tenement, foundry or stacks, or the zone belongs to Sector III, IV or V |
| 2 | station merchant, and sectors cleared >= 1 or deaths >= 1 |
| 3 | scene foundry, or in a sector with kills >= 40 |
| 4 | in a sector, sectors cleared >= 2, chapter 1 told |
| 5 | a zone of Sector III, IV or V; know() >= 20 |
| 6 | station supervisor, and (supervisor trust >= 4 or know() >= 25) |
| 7 | station gaffer, and (deaths >= 2 or friction >= 20) |
| 8 | scene foundry, or a zone of Sector III, IV or V; sectors cleared >= 3, know() >= 30 |
| 9 | a zone of Sector IV or V; know() >= 35 |
| 10 | in a sector, compliance >= 55, kills >= 150 |
| 11 | station proptable, know() >= 40 |
| 12 | station dubbing, and (know() >= 45 or dubbing trust >= 5) |
| 13 | a zone of Sector V; know() >= 55 |
| 14 | station supervisor of Outpost IV or V, chapter 6 told, know() >= 65 |
| 15 | station gate of Outpost V after `hub5_ludo_all_zones_clear`, chapter 14 told, know() >= 80 |
| 16 | zone `wet_room_finale` (the final map after Sector 5), chapter 15 told; knowledge 90 is asked for once, at the gate |
| 17 | never due alone; reached from `chapter_16_sovereign_down` |

#### Scenario: Sector entry unlocks chapter 1
- **WHEN** `due` is called on a fresh director with the scene `tenement` at tick 600
- **THEN** the first line carries the card `CHAPTER ONE: CYCLE FORTY-ONE`

#### Scenario: Chapter 2 needs a cleared sector or a death
- **WHEN** the merchant station opens at the hub with 0 sectors cleared and 0 deaths
- **THEN** a plain greeting is returned; with 1 sector cleared (or 1 death) the first line carries the card `CHAPTER TWO: THE FOURTH COFFEE` and a conversation with 3 choices is open

#### Scenario: Chapter 3 follows the Foundry or forty kills
- **WHEN** `due` is called on a fresh director in the Foundry
- **THEN** chapter 1 comes first (it is earlier in told order); and in the Tenement with 39 kills a later call returns nothing, while with 40 kills it returns `CHAPTER THREE: APPROVED UPRISING`

#### Scenario: Chapter 5 needs Sector III and knowledge twenty
- **WHEN** the zone is `bloom_gallery`, with deaths 2 and friction 20 (passive knowledge 4 + 5 = 9, so know() = 9)
- **THEN** chapter 5 is not due; with deaths 6 and friction 40 (passive 12 + 10 = 22) it is due and `CHAPTER FIVE: UMBRELLA MARGINS` is returned

#### Scenario: Chapter 7 needs deaths or friction at the Gaffer
- **WHEN** the Gaffer's station opens with deaths 1 and friction 19
- **THEN** a plain greeting is returned; with deaths 2 (or friction 20) the card `CHAPTER SEVEN: THE CORRECT WAY TO FALL DOWN` is returned

#### Scenario: Chapter 10 needs compliance 55 and 150 kills
- **WHEN** chapters 1 and 3 are already told and, in a sector, `due` is called with compliance 54 and kills 150, then with compliance 55 and kills 149, then with compliance 55 and kills 150
- **THEN** chapter 10 is returned only on the third call

#### Scenario: Talk chapters wait for their station
- **WHEN** `due` is called at the hub with 5 sectors cleared, 5 deaths and friction 50
- **THEN** nothing is returned, because chapters 2, 6, 7, 11, 12, 14 and 15 are conversations that only `greet` can start

#### Scenario: Chapter gap and once only
- **WHEN** chapter 1 is shown at tick 1000 and `due` is called again at tick 1100 in a context where chapter 3 is ready
- **THEN** nothing is returned; at tick 2200 chapter 3 is returned; and a chapter already told is never returned again

#### Scenario: A full run unlocks every chapter once
- **WHEN** a scripted run raises sectors cleared, deaths, friction, compliance and kills step by step, visiting each station in turn
- **THEN** the cards shown are exactly those of chapters 1 to 16 in told order, `seenChapters()` lists 1 to 16, and the finale conversation is open

#### Scenario: Finale needs chapter 15 and knowledge ninety
- **WHEN** a fresh director is given a context with zone `wet_room_finale`, 100 deaths and friction 100
- **THEN** the card `CHAPTER SIXTEEN: TURN OFF THE RAIN` is not returned (chapter 15 is untold)

#### Scenario: The finale is told whatever happened on the way in
- **WHEN** chapter 15 is told and know() falls below 90 after the player has passed the gate into `wet_room_finale`
- **THEN** chapter 16 is still due there

#### Scenario: Nothing else is told in the final map
- **WHEN** chapters 10 and 13 are untold, their conditions hold and the zone is `wet_room_finale`
- **THEN** neither of them is due there

#### Scenario: No finale outside the final map
- **WHEN** chapter 15 is told, know() is 90 and `due` is called in the scene `stacks` without the final map
- **THEN** chapter 16 is not returned; in the zone `wet_room_finale` it is

#### Scenario: The campaign tells every chapter
- **WHEN** a run goes through the zones of Sectors I to V in order and visits each station in turn
- **THEN** chapters 1 to 16 are shown in told order and chapter 16 is shown in `wet_room_finale`

#### Scenario: The station panel starts a talk chapter
- **WHEN** a station panel in an outpost asks for that station's plain greeting while a talk chapter held there is ready and the character who holds it works in that outpost
- **THEN** the chapter starts instead of the greeting; where another character works the station, the plain greeting plays

## MODIFIED Requirements

### Requirement: Knowledge and trust
Ink SHALL hold earned `knowledge` (0 to 100) and five trust values (0 to 10; merchant starts at 3, the others at 2), with `know() = min(100, knowledge + passive())` and `passive() = min(25, deaths * 2 + friction / 4)` in integer division. Commerce SHALL raise a vendor's trust by 1 on every fourth trade while it is below 6. `band(t)` SHALL be 0 for trust 0 to 2, 1 for 3 to 5, 2 for 6 to 8, 3 for 9 and 10; `kband()` SHALL be 0 below know() 25, 1 for 25 to 54, 2 from 55.

#### Scenario: What counts as a trade
- **WHEN** a vendor event arrives
- **THEN** merchant, gaffer and supervisor count buy or sell, proptable counts scrap, calibrate or socket, dubbing counts reroll, and the vending machine only counts pulls

#### Scenario: Mirrors follow the context
- **WHEN** `onEvents` is called with deaths 5, friction 40, sectors cleared 2
- **THEN** the ink variables `deaths`, `friction` and `sectors` read 5, 40 and 2

#### Scenario: Passive knowledge is capped
- **WHEN** deaths 20 and friction 100 are set
- **THEN** `passive()` is 25 and, with knowledge 90, `know()` is 100

#### Scenario: Knowledge is clamped
- **WHEN** knowledge is 95 and `learn(10)` is evaluated
- **THEN** knowledge becomes 100

#### Scenario: Commerce raises trust slowly
- **WHEN** the merchant is traded with 3, 4, 8, 12 and 16 times (buy events)
- **THEN** merchant trust reads 3, 4, 5, 6 and 6: +1 on each fourth trade, never above 6 by commerce

#### Scenario: Trust stays inside 0 to 10
- **WHEN** gaffer trust is 10 and the player refuses to fall in chapter 7 (a +2 choice), and `clamp(-3, 0, 10)` and `clamp(12, 0, 10)` are evaluated
- **THEN** gaffer trust is still 10, and the clamps return 0 and 10

### Requirement: Reactive barks and rate limits
`onEvents(events, ctx)` SHALL turn simulation events into at most one bark per call, chosen by priority, with ties broken by the seeded Rng. A bark SHALL be rate-limited to one per 360 steps, except candidates of priority 90 or more. The line variants of every bark SHALL depend on the act (`act()` 1 to 4).

#### Scenario: Priorities
- **WHEN** several candidates compete
- **THEN** the order is K-04's own thought 95, player death 90, prop-brick vending result 85, exit opening 80, first pickup of a tier 75, camera post destroyed 70, kill streak 60, queued take line 55, scene entry 50, standing still 50, other vending results 45, pack wake 40

#### Scenario: Triggers
- **WHEN** events arrive
- **THEN** a kill streak is 5 kills inside 180 steps with a 600-step cooldown; standing still is 600 steps without step, swing, shot, dodge, hit, pickup, equip or stim inside a sector, once per idle spell; each tier 1 to 6 has a first-pickup bark; a brick pull plays the brick bark and a denied pull the denied bark; entering a scene plays its scene bark, and in a sector 20 percent of the time K-03's ambient scrap plays instead; K-04's own one-liner is eligible after a level, wake or exit event with chance 0.08 and never twice within 3,600 steps

#### Scenario: Wake gives a telescreen line
- **WHEN** a `wake` event arrives in the Tenement at tick 1000
- **THEN** one line is returned with an id starting `bark_wake_` and a non-empty speaker

#### Scenario: Rate limit and death bypass
- **WHEN** wakes arrive at ticks 1000, 1100, 1359, 1360, 1400 and a player death at 1401
- **THEN** lines are returned at 1000 and 1360 only (360-step window) and at 1401 (priority 90 bypasses)

#### Scenario: Priority picks the rarer line
- **WHEN** one call carries a `wake` and a `propBreak` of kind `camera_post#3`
- **THEN** the returned line id starts `bark_camera_`

#### Scenario: Kill streak
- **WHEN** four deaths at ticks 2000, 2010, 2020, 2030 return nothing and a fifth at 2040 arrives
- **THEN** a `bark_streak_` line is returned, and another death at 2100 returns nothing (cooldown 600)

#### Scenario: Standing still
- **WHEN** the player enters the Foundry at tick 0, then nothing happens until tick 700
- **THEN** a `bark_still_` line is returned at 700 and not again at 1400; after a step event at 1500, a new one is returned at 2200

#### Scenario: First pickup of each tier
- **WHEN** a tier 3 item is picked up, then another tier 3 item, then a tier 4 item (spaced by 360 steps or more)
- **THEN** `bark_tier_3_` plays once, nothing the second time, `bark_tier_4_` the third time

#### Scenario: Vending results
- **WHEN** a gamble yields a prop brick, a tier 5 item, and a denied pull follows
- **THEN** the lines come from `bark_vend_brick`, `bark_vend_win` (grade by tier) and `bark_vend_denied`

#### Scenario: Entering each scene
- **WHEN** a `level` event arrives for hub, tenement and foundry (each with a fresh director)
- **THEN** each returns a line from its scene knot (or K-03's scrap or K-04's thought), and an `exitOpen` event returns a `bark_exit_` line

#### Scenario: K-04's own lines are rare
- **WHEN** 100 `level` events arrive 400 steps apart
- **THEN** every `bark_k04` line is at least 3,600 steps after the previous one, and at least one plays

## REMOVED Requirements

### Requirement: Chapter unlock rules
**Reason**: Scenarios about endless floors went, and a modified requirement cannot drop scenarios.
**Migration**: See "Chapter unlock conditions".
