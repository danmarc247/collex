## Approach

Define bounded route lengths, an accessible light cue and an escape rule. Build deterministic junctions from existing Stacks rooms and preserve the route on resume.

## Verification

Test both branches across seeds for visibility, payout parity, full clears and extraction. Keep all state local to the character.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- The Stacks have not been a playable place since 23 December 2026, and all 15 zones use the tenement or foundry generator. The routes therefore appear on scaled replays of the three Sector III zones, whose floors are dark and lit by single fixtures. The change keeps its name.
- One floor per run has a junction. The choice closes the other branch, and its enemies are never spawned. Each branch meets the floor's enemy count on its own.
- Both branches pay the same XP and the same number of items. The dark one leans towards salvage materials.
- Lamps flicker in a slow pattern for at least two seconds before a dark stretch. Reduced flashing shows a steady dim state and an icon.
- Darkness never hides enemy warnings. The way back to the junction stays lit.
