## Decision

Owner picked C (19 Dec 2026) over A (keep 600 everywhere but thin early sectors) and B (raise the cap after measuring).

## Rules behind the numbers

- Progress step p: Tenement 0, Foundry 1, Stacks floor d is 2 + floor(d / 2).
- Spawn target = min(600, ceil(floor cells / 100 x density(theme))). density(theme) starts at the Build 136 value of that theme (`BUILD_136_DENSITY_PER_100`).
- Measured 19 Dec 2026 over seeds 1 to 40 (floor shares 0.60 to 0.64, densities 2.3 tenement, 2.6 foundry and Stacks): Tenement 170 gives a target of about 472, Foundry 190 would already hit the cap (602), so Foundry is 180 (about 540); Stacks floor 0 at 186 gives about 571 and 196 reaches the cap (628 uncapped). Hence the sides 170, 180, 186, 196. From Stacks floor 1 on the side is fixed, the total is 600 and pressure rises only through pack size and elites (existing rules). Density there varies a few percent with the floor share, which is why the depth bound is 8 %.
- The builder may move a total range by up to 5 % after measuring the built result, stating each change.

## Not in this change

The cap itself (600), enemy stats and the route-pressure bands stay as they are.
