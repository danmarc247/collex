# Design

The lead session settled these points; the owner can reopen any of them.

## Style, as rules

Principles only. No work of any of the three artists is copied, traced or loaded.

| Source | What it means here | What it does not mean |
|---|---|---|
| Moebius | a thin ink contour of uneven weight, short hatching in the shade, large calm surfaces, few colour steps | a cartoon outline round everything, flat light |
| Syd Mead | exact machine shapes, polished panels that mirror the lamps, warm against cold light | chrome everywhere |
| H. R. Giger | ribs, tendons, vertebrae and hoses that grow into machines and walls | gore, or slime on every surface |
| Neon and abstract shaders | light sources with a body, slow pictures on screens and gates | moving floors and walls (`style-refs/anti-01`) |

`MOOD.md` stays in charge: a real place, never a shader demo. Attack warnings, hazards and loot stay the clearest things on screen.

## Tilesets stay distinct

Every value of this change is a row per tileset, never one overlay for all. A Zone may leave a kind of wear out. A white Zone gets pencil lines, paper scraps and grey scuffs, no rust. A test compares the Zones in pairs before and after: the distance between their mean colours may not shrink by more than a tenth.

## Ground litter

- Drawing only: placed from the level seed with a stream of its own in `src/game/view`, never in `src/sim`, without collision.
- One instanced draw per kind of part, at most four kinds per Zone, 24 to 120 triangles each.
- At least 0.9 m from stations, gates, loot and hazards. Flat (below 12 cm) and darker than any drop, so that nobody takes it for loot.
- Quality tiers scale the count. The lowest tier shows none.

## Wear

- Built from maps the game already loads and from the baked floor mask, not from new noise per pixel.
- A floor must hold up at the nearest camera distance: at least 512 texels per metre in the finest layer, through a second small-scale layer where the scan is stretched.
- Traces of a fight use the bounded decal pool that exists.

## Line and gloss

- The contour comes from the figure's own surface (angle to the camera, and part edges stored per vertex), so it costs no extra full-screen pass. On `high` and above a screen-space line may be added for landmarks if it stays within 0.4 ms at 1080p on the reference card.
- Hatching lies in the object's space, only in the shade, and fades out beyond the normal game distance so it never flickers.
- Polished parts sample the environment that exists; no new reflection passes.
- Abstract pictures run only on screens, gates and landmarks, slower than one cycle in eight seconds. Reduced motion and reduced flashing show a still.

## Order

Ground litter, wear and the line can be built at the same time in separate files. Figures of Sectors II to V are built in `art-direction-overhaul` and take the line from here.
