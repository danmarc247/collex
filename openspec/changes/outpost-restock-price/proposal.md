# Price for an ordered restock

## Why
The RESTOCK KIOSK button in Outpost II is free and has no limit, so a player can roll the goods until the
wanted item appears.

## What Changes
- An ordered restock costs Scrip: twice the base of the Vending Machine, rising the same way.
- The button shows the price. Without the Scrip it is refused and the panel says why.
- The restock after a Zone stays free.

## Impact
- Specs: `foundry-and-ferrofluid`
- Code: `src/sim/economy/{tuning,index}.ts`, `src/sim/systems/flowHub.ts`, `src/game/hud/stations/proptable.ts`
