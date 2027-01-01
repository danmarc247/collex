# Design

- **A place decides, not a clock.** The height of a wall vertex is a smooth function of its place, the player and the direction to the camera (`wallVisibility/lowWalls.ts`, the same rule in TypeScript and in the shader). There is no timer and no state, so nothing can swing or flicker, and the way back is the way there.
- **Per vertex, not per column.** Neighbours share their corners, so the surface of the walls stays closed. The trial of December sank whole columns and needed 64,578 triangles for the sides that this uncovered.
- **Which walls.** Check the camera sight segment against solid hexagons up to wall height. Fade the cut as a corner grazes the player’s silhouette. A clear view leaves every vertex at full height. The wall behind the player stays up. Wide rooms follow the same rule when the player walks along their near wall.
- **Shadows** use the full wall (`castShadowPositionNode`).
- **Edge line.** Found by hex arithmetic from the floor map in the shader of the wall tops, so those keep nothing but positions.
- **The last arena** already has a curb instead of walls and is left out.
- **Reduced motion:** the way down shrinks from 0.8 m to 0.3 m of walking, about 0.06 s.
