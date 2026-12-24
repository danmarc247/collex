## Decisions

**Single-sided panel, so the wall never hides the hero.** The camera circles the map. A 9 m opaque slab would hide the fight whenever the camera stands behind it. Every face of the light wall is front-side only and the front faces the room, so seen from behind (or from outside) it draws nothing, with no fade code and no per-frame test. A wall seen from the front is always behind the room's own wall rim from the camera's point of view. Rejected: dither fade of walls near the focus (the `WALLS.fadeInner/fadeOuter` numbers exist in `tuning.ts` but nothing uses them, and a fade needs alpha test on a very large surface).

**Behind the rim, in the void.** The panel stands 1.0 m outside the outer face of the room's wall, in void, from 2 m below the floor to the top. The room's wall hides its foot, so there is no visible base, and the black gap between rim and panel keeps the rule of ref-77 (pure black directly around the terrain): the panel is lit, but the rim and the 1.0 m gap stay black.

**Not in the level data.** Placement is a pure function of the `Level` (cells, rooms, tileset) with no random draw except a tie-break from the view stream. The simulation and its golden hashes do not change, and a view change never alters a level.

**Mural plus one modifier, not a shader per tileset.** All five kinds share one node graph (mural sample, a mask, a brightness). A kind only chooses constants: stripe frequency, scroll speed, mullion count. That keeps it to one material per level and one program.

**The panel sinks when the player is behind it.** A panel seen from the front can stand between the camera and a player in the next room: at 50 degrees a 9 m panel covers about 7 m of floor behind it. Leaving 3 m free behind the wall does not prevent that. So the panel lies in the ground while the player is behind its plane, moved by the vertex shader over the first 3 m, as the slabs of the last arena do. Rejected: a dither fade (alpha test on a very large surface).

**Sides in sight of the resting camera first.** The resting camera looks north-west. A wall on the south or east side of a room draws nothing until the player turns the camera, so a room with a choice uses its north or west side. Rooms with only a south or east side still count.

**The mural starts at the rim.** The room's wall and the black caps around it hide everything below 3.2 m. The mural is stretched over the visible part only, and the panel is dark below that, so the gap stays black even at the edge of the map.

**Tints have luminance 1.** The table gives brightness as luminance. Each tint is scaled to luminance 1 before mixing, otherwise a dark orange at 1.1 would shine at a third of a white at 1.1.
