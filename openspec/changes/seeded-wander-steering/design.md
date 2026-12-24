# Design: Seeded wander steering

Skills: `game-systems`, `test-strategy`. Only `src/sim` changes; figures already animate from their speed.

## Steering

The wanderer is a point that strolls and rests in turns. While it strolls, its heading turns at a random rate that changes every quarter of a second, and the farther it is from home the more it turns back. A stroll ends early where the next half metre is not free ground.

| Option | For | Against |
|---|---|---|
| A. The point leads, the enemy follows it as its place in the pack (chosen) | spacing, entry distance, inertia and collision stay as they are | the enemy trails the point by about 0.6 m; its way still depends on its neighbours |
| B. Steer the enemy directly | no lag | repeats the pack rules in a second place |
| C. Subclass Yuka's `WanderBehavior` | named like the library | its `calculate` draws from `Math.random`; nothing of it would be left |

## Random numbers

One generator per wanderer: `deriveSeed(level seed, 'wander:<id>')` for enemies, `deriveSeed(run seed, 'wander:<id>')` for the crew. No existing stream is read, and an enemy that wakes or dies does not change the numbers of another.

## Difficulty

A pack wakes when the player is within 9 m and in sight. Inside 11 m of the player a pack member therefore stands still, also against the spacing of its pack, so only the player's own steps can wake a pack. Moving its home to where it stands was tried first: without the pull back, the spacing pushed members outwards until they saw the player. The spacing of a pack pushes single members over the edge of their room, with and without wandering: at most 0.58 m without and 0.57 m with it (tenement and foundry, seeds 7, 11 and 23, 1800 steps). This change leaves that as it is. The stroll reaches at most 1.5 m from the place the level gave the enemy. Strolling is slower than the walk back to a post.

## Doors

Links between rooms enter at the edge of a room. The point stays 1.5 m inside the room.
