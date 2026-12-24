# Design

- **Red, not black.** The hero wears a dark suit, so a black flash would hardly show on it. Deep red is dark against the floor and differs from the suit.
- **One switch for all figures.** Hero and enemy materials outlive a level. A shared uniform tells them whether the floor is white, so no material is built twice.
- **Reduced flashing.** Enemies already show no flash with it. The hero did, on every floor, although the notice says that the screen does not flash. Now the hero does not flash on any floor; sound, damage number and health bar show the hit.
- **Colour split of a hit.** A quarter on white floors, chosen from pictures of one moment: at 1 it smears the hero and the warning rings, at 0.1 it is hardly there. The splits of the story and of the level change stay.
- **Bosses** keep their edge light: they are dark on white floors, and it adds only a thin line.
- **Where the boss is.** The HUD copy projects a box of 4 m by 2.2 m, the size of the tallest boss, onto the picture. The HUD compares it with the place of the bar, which a `ResizeObserver` measures after a change of layout. A frame reads no layout.
- **No flicker at the edge.** The bar turns solid again only when the boss is 16 px away from it.
