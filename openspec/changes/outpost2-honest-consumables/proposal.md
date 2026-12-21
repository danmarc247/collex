# Proposal: sell only consumables that work at Outpost II

## Why

The supply counter of Outpost II sells six consumables. Four do nothing, and the dearest one is a normal stim (Collex-rtwp).

## What Changes

- The counter sells the Slag-Guard Stim only. Its row says that it works like a stim.
- It is limited by the stim pouch, not by a count that never goes down. A full pouch refuses the purchase and keeps the Scrip.
- The restock tier text names what a tier gives: cheaper repairs and better heat-shield ratings.

## Impact

- Code: `act2FoundryHazards.ts`, `sector2Adapter.ts`, `stations/merchant.ts`.
- Old saves load; their counts are kept for the later effects (Collex-dj1g).
- Visible: five rows leave the merchant panel. Needs the owner's look.
