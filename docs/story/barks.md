# Reactive lines (barks)

Barks are short lines the game requests when something happens. The director (`src/game/story/index.ts`) decides which bark fires, sets the ink variables (`pick`, `tier`, `streak`, `still_secs`, plus the mirrors) and visits the knot. Numbers live in `src/game/story/table.ts`.

## Triggers

| Trigger (SimEvent) | Knot | Priority | Notes |
|---|---|---|---|
| K-04's own thought (eligible after level, wake, exitOpen) | `bark_k04` | 95 | 8 percent chance per eligible event, never twice within 3600 steps (one minute) |
| `playerDeath` | `bark_player_death` | 90 | First death has its own line; always passes the rate limit |
| `vendor` gamble that yields a prop brick | `bark_vend_brick` | 85 | |
| `exitOpen` | `bark_exit` | 80 | |
| First `pickup` of an item of each tier (1 to 6) | `bark_tier_1` to `bark_tier_6` | 75 | Once per tier per save |
| `propBreak` of a camera post | `bark_camera` | 70 | |
| Five kills in 180 steps | `bark_streak` | 60 | Cooldown 600 steps; `streak` is the count |
| A queued line of a found take | (queue) | 55 | Inside sectors only |
| `level` (entering a scene) | `bark_scene_<scene>` | 50 | In a sector, 20 percent of the time K-03's `bark_scrap` (priority 51) plays instead |
| Standing still 600 steps in a sector | `bark_still` | 50 | Once per idle spell |
| `vendor` gamble that yields a normal result, or denied at the vending machine | `bark_vend_win`, `bark_vend_denied` | 45 | `tier` gives the grade |
| `wake` (pack wake) | `bark_wake` | 40 | |

Rate limit: at most one bark per 360 steps (6 s); a candidate with priority 90 or more ignores the window. Highest priority wins; ties are broken with the seeded Rng.

## Voices

Every bark knot picks its variant by `act()` (1 to 4): Story phase 1 is propaganda ("Approved uprising detected."), Story phase 2 is uneasy and slips, Story phase 3 leaks stage directions ("Cue the extras."), Story phase 4 is flat and chyron-like ("[HOSTILE: PROVISIONED]").

| Speaker | Used for |
|---|---|
| `telescreen` | broadcast chyrons and announcements |
| `intercom` | crew murmurs, cue calls |
| `k04` | K-04's own lines |
| `stage` | narration that the interface prints as a stage direction |
| `vending` | the machine |
| vendor ids | greetings |
| `k03` | found takes and scraps |

## Greetings

`greet_<station>` knots (merchant, gaffer, supervisor, vending, proptable, dubbing, gate) pick a line row by `g = band(trust) * 3 + kband()`. The merchant slips with the line "Resetting your cooldowns... sorry, restocking." from know() >= 25 (35 percent of greetings); with three or more deaths he comments on restocking (25 percent). The supervisor comments on friction >= 50 (40 percent). The vending machine comments on bricks and deaths. The gate follows the act.

## The Collapse chorus

`bark_collapse` (after an ending is set) returns the next line of an ending-flavoured echo of the game's own greetings (for the Collapse audio layer and subtitles): call `director.collapse()` once per beat; it returns the next line in order (`{stopping}`) and nothing before an ending is set.
