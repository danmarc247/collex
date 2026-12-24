# Proposal: Outpost II sells two consumables that work by themselves

## Why

The supply counter of Outpost II lost its consumables because none of them did anything (Collex-dj1g). Two of them fit the hazards of Sector II.

## Owner decision

- 23 Dec 2026: two items, used automatically, no new key: a coolant vial lowers heat, cleats reduce slip. Story lines that mention the others go.

## What Changes

- Coolant vial, 25 Scrip, up to 4: breaks when the rig would overheat and takes 80 heat away.
- Traction cleats, 55 Scrip, up to 3, from Restock Tier 2: strap on at the first ferrofluid pool and take 60 % of the drift for 30 seconds.
- The counter names effect, count and the reason why a purchase is refused. The heat meter shows what is left. Both have a sound and sparks.
- The story no longer mentions stims, cryo canisters and heat-shield cells for sale.

## Capabilities

### Modified Capabilities
- `foundry-and-ferrofluid`: what the supply counter sells and when it works.

## Impact

- `src/sim/systems/foundry/consumables.ts` and its callers, `src/game/hud/stations/fieldSupplies.ts`, the heat meter, effects, sounds, `story/vendors.ink`, `story/act2.ink`.
- The save format keeps its field; counts of items that left the counter are dropped. No package, no asset.
