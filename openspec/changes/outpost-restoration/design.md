## Approach

Identify repair sites in the five existing outposts and write a short crew response per site. Connect elective repairs to existing contract milestones and local saves.

## Verification

Test clock independence, map passability, skipped contracts and old saves. Keep all state local to the character.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- Each of the five outposts has one repair site at an existing landmark. The footprint and every walkable cell stay the same.
- A finished replay earns one repair. The player picks the site at that outpost. There is no price, timer or upkeep.
- Progress is a list of repaired sites and a count of unspent repairs. No wall-clock time is stored or read.
- Crew responses are short written lines that fit the voice of each operator.

## The five sites

The big landmark models stand behind the gate, where the gate hides them from the play camera, and the `low` tier does not draw them. Each site is therefore a fixed landmark of the outpost that every tier draws, in open view and outside the reach of every station (3.5 m). The first state is what every character finds; the second stays once it is chosen.

| Outpost | Landmark (map cell) | Broken | Repaired | Who speaks |
|---|---|---|---|---|
| Outpost-04 | Relay post across from Kroll's desk (8, 19) | The aerial leans off the post, its lamp is out, scrap lies at the foot | The aerial stands, its lamp is lit | Vesper Kroll |
| Outpost II | Coolant pipe at the west end of the nave (3, 11) | A split joint lies open beside the pipe with scrap around it | A new riser with a lit gauge | Marguerite Okonkwo-Bell |
| Outpost III | Terminal in the west gallery (5, 22) | The head of its reading lamp has come off and lies dark on the floor | The lamp sits on its pole again and is lit | Dr. Maren Solis |
| Outpost IV | First column of the north colonnade (10, 10) | The service panel hangs crooked and dark over its own scrap | The panel sits straight under a lit lamp | Odalys Frame |
| Outpost V | Cable spool on the south floor (25, 28) | One cable post is down, the cable lies loose, no lamp | Both posts stand, the cable runs between them, the lamp is lit | Teddy Vasquez-Moll |

Crew lines (`src/sim/npc/repairLines.data.ts`). They name no weather and no ending, so they fit before and after the finale.

- Kroll: "That post has hissed at me since my first shift. Listen. No, that's it. That's how it sounds now."
- Marguerite: "I've had a bucket under that joint for months. Help me shift it. Mind, it's full."
- Solis: "The lamp's level. I checked it twice. Now show me your hands, that glass was sharp."
- Odalys: "Eight screws. I'd kept seven of them in a jar, so one's new. You won't find it. I can."
- Teddy: "The line's stopped ticking. Stand by the spool and say something. Anything. I only want to hear it arrive."

## How it works

- `src/sim/systems/outpostRepairs` owns the state: `{ unspent, done }`. It listens to `onReplayFinished`, so an ordinary replay and a contract count the same. A repair that no open site could use is not counted.
- The interact key within 2.2 m of a broken site uses one unspent repair. A station in reach keeps the key. There is no menu, no price and no way to undo.
- The prompt is `F  Repair the relay post` with a repair in hand. Without one it says how to earn it, but only once the campaign is cleared, because no replay exists before that.
- The save field `outpostRepairs` is optional. Unknown sites and impossible counts are dropped on load. No time is stored.
- The view adds one merged kit mesh per outpost, broken or repaired, with the existing kit material. Nothing is added to the level, so the nav grid and the layout cannot change.
