# Chapters: told order against story order

Seventeen chapters, four story phases. "Told" is the number in the file and the order the player normally meets them (the unlock rules allow other orders). "Story" is the true chronological position. Unlock rules are exact: they are `chapter_ready(n)` in `story/globals.ink`, with `know()` = knowledge earned + passive knowledge (see below).

| Told | Story | Phase | Card | Kind | Venue | Unlock rule |
|---|---|---|---|---|---|---|
| 1 | 5 | I | CYCLE FORTY-ONE | take | any sector | in any sector (first entry) |
| 2 | 7 | I | THE FOURTH COFFEE | talk | Merchant-09 | station merchant and (sectors cleared >= 1 or deaths >= 1) |
| 3 | 8 | I | APPROVED UPRISING | broadcast | any scene | scene is the Foundry, or in a sector with kills >= 40 |
| 4 | 3 | I | RESIDENTIAL UNIT 4-K | take | any sector | in a sector, sectors cleared >= 2, chapter 1 told |
| 5 | 1 | II | UMBRELLA MARGINS | broadcast | Stacks | zone of Sector III to V, or Stacks with best depth >= 2, know() >= 20 |
| 6 | 2 | II | CANDIDATE SCREENING | talk | Records desk | station supervisor and (trust >= 4 or know() >= 25) |
| 7 | 9 | II | THE CORRECT WAY TO FALL DOWN | talk | Optics bench | station gaffer and (deaths >= 2 or friction >= 20) |
| 8 | 10 | II | BLUEPRINTS OF A BEDROOM | scene | Sector III onward or Stacks | in these areas, sectors cleared >= 3, know() >= 30 |
| 9 | 4 | III | FOUR OH FOUR | take | Stacks | zone of Sector IV or V, or Stacks with best depth >= 5, know() >= 35 |
| 10 | 12 | III | INSIDE THE LINE | scene | Sector III onward or Stacks | compliance >= 55, kills >= 150 |
| 11 | 6 | III | RETURNED TO INVENTORY | talk | Repair bench | Outpost III onward, station proptable and know() >= 40 |
| 12 | 11 | III | RETENTION | talk | Acoustic relay | Outpost III onward, station dubbing and (know() >= 45 or trust >= 5) |
| 13 | 13 | III | STAGE MARKS | scene | Stacks | zone of Sector V, or Stacks with best depth >= 7, know() >= 55 |
| 14 | 14 | III | THE PAGES REWRITE THEMSELVES | talk | Records desk | station supervisor of Outpost IV or V, chapter 6 told, know() >= 65 |
| 15 | 15 | IV | TWELVE CLIPBOARDS | talk | Gate | station gate of Outpost V after `hub5_ludo_all_zones_clear` (all three zones of Sector V clear), chapter 14 told, know() >= 80 |
| 16 | 16 | IV | TURN OFF THE RAIN | finale | Sector 5 final map | zone `wet_room_finale`, chapter 15 told (its gate asks for know() >= 90) |
| 17 | 17 | IV | RENEWED FOR ANOTHER SEASON | epilogue | (finale) | never due alone: reached from chapter 16 when K-04 swings |

Chapter 16 plays on the game's last map, `wet_room_finale`, the extra map after the three zones of Sector 5 (owner, 21 Dec 2026). The four story phases span five Sectors. Story phase IV ends in Sector 5.

Chapter 3 follows `scene == foundry` or `kills >= 40` inside a sector; chapters 3, 5, 8, 9, 10, 13 are mostly told in the sectors where the player already is, so they reach the player as telescreens, scenes and found takes rather than conversations.

## Kinds

| Kind | How it reaches the player |
|---|---|
| take | K-03's recording. The card and the first line arrive at once; the rest drain, one line per bark window (6 s), while the player is inside a sector |
| broadcast | A telescreen reel. The card and all lines arrive at once and are shown as chyron subtitles |
| scene | A staged scene. All lines arrive at once |
| talk | A conversation at a hub station, with choices; started when the station panel opens and the chapter is due there |
| finale | A conversation started on entering the scene. Its choices decide the ending |
| epilogue | The alternative ending; follows the finale directly |

## Knowledge, passive and earned

- Earned: `knowledge` (0..100). Every chapter and many choices call `learn(n)`.
- Passive: `passive() = min(25, deaths * 2 + friction / 4 + best_depth)` (integer division). The world teaches by itself.
- `know() = min(100, knowledge + passive())`. Story phase II begins at know() >= 25 or three sectors cleared; Story phase III at know() >= 55 or chapter 10 told; Story phase IV when chapter 15 is told.

## Trust

Five vendors have trust 0..10: merchant (starts 3), gaffer, supervisor, dubbing, proptable (start 2). Every fourth trade is +1 while trust is below 6; choices in chapters can push it to 10 or down to 0. Bands: 0 cold (0..2), 1 neutral (3..5), 2 warm (6..8), 3 confidant (9..10).

## Endings

- Refusing skips the final boss, the Pale Sovereign, and its rewards; the interface says so before it can happen. No ending deletes the save, and every ending unlocks free roam, where the Pale Sovereign can be fought (owner, 21 Dec 2026).
- Friction below 15 when the finale begins: no refusal is offered; the Interlocutor says so, and the only choice is to swing. Ending `renewal`.
- Friction 15 or more: swing (`renewal`) or do not swing. If K-04 does not swing, the last words are one of three, all converging on the Collapse: `quiet` ("It is only a roof." always available), `courtesy` (thank everyone; needs total trust >= 14), `audit` (open the book and count them; needs the pen from chapter 14).

## Testing conversations

Open Debug → REVIEW → Dialogue room, or use `?review=dialogue-room`. The room uses Corroded Noir and starts beside Pell. Walk up to a name until it turns cyan. Press Interact (F by default) or click Talk.

Choose an outpost and a state before starting. Fresh, compliant and resistant set different knowledge, trust and faction values. The other four options set an ending. Matching conversations appear first. The list also includes other locations and later scenes so you can test them directly. A shared scene starts from its beginning. Short interviews let you address supporting characters individually.

Each attempt starts a separate Ink session. Nothing carries over into another attempt or a campaign save.

[Room and controls](media/dialogue-room.png) · [Pell answering a Foundry requisition](media/dialogue-pell.png)
