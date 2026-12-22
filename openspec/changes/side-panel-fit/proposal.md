# Proposal: side panels leave the place title and the action dock free

## Why

At 1280x720 a tall station panel covers the place title, the key hint and part of the health and energy bars (Collex-v4oz; seen at the merchant of Outpost II and the gate of Outpost V). The limit for its height was written, but a later general rule cancelled it. The restock button also shows its price as bare text, while every other price stands beside its button with the currency icon.

## What Changes

- Every station panel starts below the place title, ends above the action dock and scrolls inside, at every HUD scale.
- The key hint is hidden while a station panel is open; it names the station that is already open.
- The restock price stands beside its button with the Scrip icon.

## Impact

- Code: `src/game/hud/stations/sidePanel.css` (new), `stations/proptable.ts`; the old rules leave `hud.css`.
- Visible, so it needs the owner's look.
