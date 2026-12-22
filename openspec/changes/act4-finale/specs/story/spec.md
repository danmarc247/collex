## MODIFIED Requirements

### Requirement: Chapter unlock rules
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
| 5 | a zone of Sector III, IV or V, or scene stacks with best depth >= 2; know() >= 20 |
| 6 | station supervisor, and (supervisor trust >= 4 or know() >= 25) |
| 7 | station gaffer, and (deaths >= 2 or friction >= 20) |
| 8 | scene foundry or stacks, or a zone of Sector III, IV or V; sectors cleared >= 3, know() >= 30 |
| 9 | a zone of Sector IV or V, or scene stacks with best depth >= 5; know() >= 35 |
| 10 | in a sector, compliance >= 55, kills >= 150 |
| 11 | station proptable, know() >= 40 |
| 12 | station dubbing, and (know() >= 45 or dubbing trust >= 5) |
| 13 | a zone of Sector V, or scene stacks with best depth >= 7; know() >= 55 |
| 14 | station supervisor of Outpost IV or V, chapter 6 told, know() >= 65 |
| 15 | station gate of Outpost V after `hub5_ludo_all_zones_clear`, chapter 14 told, know() >= 80 |
| 16 | zone `wet_room_finale` (the final map after Sector 5), chapter 15 told; knowledge 90 is asked for once, at the gate |
| 17 | never due alone; reached from `chapter_16_sovereign_down` |

#### Scenario: Sector entry unlocks chapter 1
- **WHEN** `due` is called on a fresh director with the scene `tenement` at tick 600
- **THEN** the first line carries the card `CHAPTER ONE: TAKE FORTY-ONE`

#### Scenario: Chapter 2 needs a cleared sector or a death
- **WHEN** the merchant station opens at the hub with 0 sectors cleared and 0 deaths
- **THEN** a plain greeting is returned; with 1 sector cleared (or 1 death) the first line carries the card `CHAPTER TWO: THE FOURTH COFFEE` and a conversation with 3 choices is open

#### Scenario: Chapter 3 follows the Foundry or forty kills
- **WHEN** `due` is called on a fresh director in the Foundry
- **THEN** chapter 1 comes first (it is earlier in told order); and in the Tenement with 39 kills a later call returns nothing, while with 40 kills it returns `CHAPTER THREE: APPROVED UPRISING`

#### Scenario: Chapter 5 needs depth two and knowledge twenty
- **WHEN** the scene is the Stacks with best depth 2, deaths 2 and friction 20 (passive knowledge 4 + 5 + 2 = 11, so know() = 11)
- **THEN** chapter 5 is not due; with best depth 4, deaths 6 and friction 40 (passive 12 + 10 + 4 = 26, capped at 25) it is due and `CHAPTER FIVE: UMBRELLA MARGINS` is returned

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
- **WHEN** a scripted run raises sectors cleared, deaths, friction, compliance, kills and best depth step by step, visiting each station in turn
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

#### Scenario: No finale on a Stacks floor
- **WHEN** chapter 15 is told, know() is 90 and `due` is called on a Stacks floor at depth 10 or more
- **THEN** chapter 16 is not returned; in the zone `wet_room_finale` it is

#### Scenario: The campaign tells every chapter without a Stacks floor
- **WHEN** a run goes through the zones of Sectors I to V in order, visits each station in turn and never enters the Stacks
- **THEN** chapters 1 to 16 are shown in told order and chapter 16 is shown in `wet_room_finale`

#### Scenario: The station panel starts a talk chapter
- **WHEN** a station panel in an outpost asks for that station's plain greeting while a talk chapter held there is ready and the character who holds it works in that outpost
- **THEN** the chapter starts instead of the greeting; where another character works the station, the plain greeting plays

## ADDED Requirements

### Requirement: The renewal is settled only after the Pale Sovereign
Raising the weapon in chapter 16 SHALL end that chapter with the twelve armed and no ending set. The fall of the twelve and the entrance of the Pale Sovereign SHALL be told by the knot `chapter_16_sovereign_rises`, which the game visits when the twelfth operative is down, never before the fight. The knot `chapter_16_sovereign_down` SHALL set the ending `renewal` and lead to chapter 17. The game SHALL visit it once the boss is down in the story finale, and never in free roam.

#### Scenario: Weapon raised
- **WHEN** the player raises the weapon in chapter 16
- **THEN** nobody has fallen, the Pale Sovereign has not been mentioned and the ending is still empty

#### Scenario: Sovereign down
- **WHEN** `chapter_16_sovereign_down` is visited
- **THEN** the ending is `renewal` and chapter 17 is told

### Requirement: The Pale Sovereign talks
The Pale Sovereign SHALL speak under the speaker tag `sovereign` as a polite host with a slightly technical voice, and without technical words once its core opens. Its lines SHALL NOT replace or cover the plain refusal notice.

#### Scenario: Lines may repeat
- **WHEN** the player dies in the fight, stands still or fights it again in free roam
- **THEN** the `bark_sovereign_*` lines can play in every attempt, and the phase lines play once

#### Scenario: Long scenes are heard in full
- **WHEN** the entrance or the defeat of the Pale Sovereign is told
- **THEN** all of its lines stand in one talk, in order, and stay until the player closes it or dies

#### Scenario: Nothing is lost
- **WHEN** the defeat or the last words begin while lines of the open core are still waiting
- **THEN** the talk first tells the line that could not be read yet and the waiting lines, in order, and none of them comes back after it

#### Scenario: Reading is not standing still
- **WHEN** a talk was open for longer than the time after which standing still is remarked on
- **THEN** no such remark follows its end; the time counts from there

#### Scenario: Silence during the fight
- **WHEN** Silence starts while the Pale Sovereign stands
- **THEN** `chapter_16_sovereign_silence` plays, it sits down, and the same last words are offered as at the pivot
