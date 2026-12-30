# Verification

Each part is proved by a gameplay test. All results are from 2026-12-30.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Rolling a rival on a replay | `tests/unit/sim/rogueInspectors/parity.test.ts`: a rival changes neither enemies nor quota, XP, drops and gate of any floor (15 Zones); `tests/unit/sim/rogueInspectors/parity.test.ts`: together with contracts (5 contracts); `tests/unit/sim/rogueInspectors/roll.test.ts`: an elite of the floor, on the clear path, safe and reachable (3 techniques); `tests/unit/sim/rogueInspectors/roll.test.ts`: puts one rival at most on the floors of a run, on the floor the seed names; `tests/unit/sim/rogueInspectors/roll.test.ts`: first clears, outposts, Zone 0 and the finale have none; `tests/unit/sim/rogueInspectors/fight.test.ts`: the warning comes once, before contact; no attack warns for less than 39 steps; `tests/unit/hud/inspectorFeed.test.ts`: a card for a while and a marker until the end; the name plate; `tests/browser/inspector.browser.test.ts`: the warning says who, from which side and what could be tried, and asks for nothing | Collex-tqaz.3 | Passed 2026-12-30 |

## Runtime acceptance

- One payout after a reload, after death and on resume, and a tally that survives old and damaged saves: `tests/unit/sim/rogueInspectors/record.test.ts`.
- A full clear opens the gate with the challenge met or missed: the same file.
- Floor marks with normal and reduced motion: `tests/unit/fx/inspectorMarks.test.ts`. Sounds: `tests/unit/audio/inspectorSounds.test.ts`.
- One REVIEW jump per technique (`inspector-volley`, `inspector-barrage`, `inspector-leap`): `tests/unit/game/reviewInspectors.test.ts`.
- A sweep with the game's own roll against none, 15 Zones, 120 runs, 480 floors: 62 runs with a rival, none with two, no floor that differs in enemies, places, levels, health, drops, XP, kills, gate or guards.

## Still open

- `npm run verify` and the attached screenshot (task 3.1).
- Nobody has played against a rival by hand. The 45 seconds of the challenge against the clock are not measured against real fights.
