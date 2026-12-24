# Proposal: Four new kinds of skill and the Rigged Floodlight's strobe

## Why

All 17 skills act once, at the moment of the cast, as a dash, line, cone or ring. The Rigged Floodlight and the other Prop-Tools fight exactly like a Shock-Baton. The third hit of the Sonic Pole-Cannon strikes all around, but the floor does not show how far.

## Owner decisions

- 23 Dec 2026: keep four ideas of the withdrawn skill catalogue: delayed strike, projectile reflection, lasting ground zone and timed self-buff. They use the existing skill table, keys 1 to 4 and the bar.
- 23 Dec 2026: keep the ring of the pole-cannon from the withdrawn weapon plan.
- The current difficulty stays.
- Chosen by the agent while the owner is away: the strobe deals no damage, and the four skills come only from tier 3 and higher gear.

## What Changes

- Four skills, one per new kind: Rail-Lock, Return Policy, Slurry Trench and Capacitor Overdrive.
- The third hit of a Prop-Tool also throws a light cone that staggers normal enemies.
- The full-circle third hit of the pole-cannon draws its own floor ring at its reach.
- With *Reduce flashing* the light cone fades in and out without a flash.
- Three Debug → REVIEW jumps.

## Capabilities

### New Capabilities
- `skill-kinds`: skills that act later or for a while.
- `floodlight-strobe`: the light cone of the Prop-Tool class.
- `pole-cannon-ring`: the floor ring of the full-circle hit.

### Modified Capabilities
- None.

## Out of scope

- Collex-6qcg (burst labels, duplicate numbers, 17.5 ms cadence): already built and archived as `stage-combat-hits`.
- Changes to the 17 existing skills, new sounds, new icons, a loss of accuracy through the strobe.

## Impact

- `src/sim/systems/skills`, `src/sim/systems/strobeCone.ts`, one line in `player.ts`, the skill pools in `items/generate.ts`, one new event, one new file in `src/game/view/fx`.
- No new package or asset source.
