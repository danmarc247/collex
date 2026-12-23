# Proposal: Prologue Onboarding Tutorial Zone

Revised 21 Dec 2026 on the owner's request. It replaces the earlier 28 x 14 straight-corridor text.

## Why

The tutorial exists, but four things are wrong with it:

- **The guaranteed drop can fail.** If one hostile dies before the dash step is done, that kill is ignored, the count never reaches 3 and the vest never spawns (reproduced). The exit opens anyway, so the player reaches Outpost-04 with the tutorial stuck.
- **A new character does not start empty.** The bag holds three weapons, and pressing New Game does not reset the inventory of the save already loaded.
- **The map is short and straight.** Start to exit is 38.7 m in one line, about 5 s of walking.
- **The steps run into each other.** Prompts follow counters, not places: "dash" appears after 4 m, 9 m before its floor marker.

## What Changes

1. **Empty start:** a new character has an empty bag, no stims and no currency. Only the level 1 Common issue halberd is equipped.
2. **Guaranteed drop:** the simulation spawns the Common vest when the last corridor hostile dies, in any step and at a fixed place. The exit stays shut until that vest is equipped.
3. **Longer, bent map:** 52 x 34 cells, about 56 m of walking (+45 %), with two corners.
4. **Spaced steps:** each prompt waits for the player to reach that step's place.
5. **Recovery:** death or reload in the tutorial puts the player back in the corridor.

## Capabilities

- New: `prologue-onboarding`, `new-character-start`.
- Changed in the open change `gameplay-rulebook`: *Starter kit* and *Starting purse*.

## Out of Scope

- Rarity rules after the tutorial (change `progressive-rarity-unlock-pacing`).
- New enemies, assets, packages or tutorial steps.
- Stims at the hub: arriving there still tops them up to 2.

## Open for the owner

- "Nothing in inventory" is read as bag, stims and currency. The halberd stays equipped, because without a weapon K-04 deals 3.5 base damage instead of 24 and still shows a baton. The starter boots go, and with them skill 2 until boots are found.
- The new layout changes how the game looks and needs sign-off from screenshots.
