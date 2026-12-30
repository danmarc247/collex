# Bring every element up to the art direction

## Why

The owner asked on 30 December 2026 for drastically better graphics, judged element by element against `style-refs/` and `MOOD.md`. Minor enemies and NPCs have to look as well made as the bosses. Furniture in the white Zones does not blend in. The floor paint is blurred. Colours, textures and neon have to fit together. Menus are fine but should move more.

Measured causes:
- Plain enemies hang on a skeleton whose hip is at about a quarter of the height; the bosses' is at half. That is the toy look the anti-references rule out.
- A minor enemy has three flat colours. A boss has its own colour, roughness and metal on every piece.
- The floor paint of a whole level is one image of at most 512 pixels a side, from soft round stamps of 64 pixels.
- Props carry the rust, brown and black of the dark Zones into the white ones, with only one tint each.

## What Changes

- Minor enemies and Outpost people get lean proportions, a body of their own per role and Sector, and per-piece materials.
- Floor paint gets sharp edges, thickness and wet and dry parts at any distance the camera allows.
- Props, fixtures, neon and light take their colours from the palette of the Zone.
- Menus open, switch and answer with short, calm movement.

## Impact

- Capabilities: `minor-figure-look`, `floor-paint-look`, `surface-harmony`, `menu-motion` (new), `hud-motion` (modified: panels come from their edge instead of out of a line of light).
- No change to simulation, hit boxes, timings, balance or saves.
- Budgets in `GAME.md` stay binding.
