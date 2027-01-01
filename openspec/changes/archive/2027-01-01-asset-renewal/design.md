## Context

Enemies, bosses, crew, the player and 12 objects are already being rebuilt. This change covers what remains: about 54 scanned objects (`ph_*`), the parts in `foundry.kit`, and the figures in `public/assets/field`.

## Decisions

- **Shape first.** Curved overlapping shells, housings, visible joints, cables and seams, with worn edges baked in. A denser copy of the old shape does not count as rebuilt.
- **One master, one game version.** The editable master stays outside the repository beside the other masters. The game version keeps the limits in `GAME.md`.
- **Same footprint.** Pivot, size and collision stay, so levels and replays do not change.
- **Remove before rebuilding.** Objects that no Zone needs, or that read as tools or jokes, go without a replacement.
- **Old signals stay readable.** Drops, traps, gates and warnings keep their colour and outline meaning.

## Risks

- Frame time: compare the same scene before and after, and keep drawing repeated objects as instances.
- Several workers write `foundry.kit`: every write goes through one lock and starts from the current file.
