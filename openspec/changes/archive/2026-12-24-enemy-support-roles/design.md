# Design: Enemy support roles

Skills: `game-systems`, `content-standards`, `performance-budgets`.

**Body.** Every support enemy is one of the stand-ins its pack already had, with a role on its spawn (`Spawn.support`). Number, health and damage of the enemies on a floor stay as they were. In Sectors II and III it has its role instead of the ability its kind has there.

**Behaviour** (`src/sim/systems/supportRoles/`). Carrier and turret fight through the normal state machine and take their turn among the marked attacks. Repairer and caller hold their distance and act on their own; the caller fights like a stand-in after its last call. The change planned them as intents of the tactics layer. They became a small module next to it, because an intent only chooses a movement, while these roles need state that lasts over many steps.

- Carrier: the shield takes shots at the place where they would hit a body, so nothing else about shots changes. A stopped shot still adds its stagger, so a build without explosions or a way round can break the guard. It turns slowly and strikes only at what stands in front of it.
- Turret: its numbers replace those of the stand-in (`TURRET_STATS`). Three shots with 0.4 of a normal hit each. It covers 8 m and rests 150 steps between bursts. With 10 m and 90 steps the scripted player could stay away from it for minutes in Zone 3.
- Repairer: the repair rate is low on purpose. An ally should live a few seconds longer, not forever.
- Caller: a stopped call counts as used, so that stopping it pays.

**Placement** (`src/sim/level/placement/supportRoles.ts`). It runs after all packs stand, on a random stream of its own, so floors keep their packs. One pack in four gets a support enemy, never more than one in three. Packs with an elite, a boss or a floor guard, with fewer than four members or without a stand-in are left out. The first one on a floor of Zones 2 to 5 is the role that this Zone introduces.

**Look.** A plate in front of the body, a gun on three legs, an antenna, a wide horn. Floor marks without attack stripes: the covered cones, a dashed line with a plus, circles that fill. The turret uses the normal attack line.

**Balance, measured on 24 December 2026** with the scripted player, three characters, with and without the roles. Zone 3 with the final numbers on seeds 7, 11 and 23: 8 of 9 runs clear with the roles, 9 of 9 without; 26.0 instead of 25.1 minutes over the 8 pairs that both clear. Zones 2, 4, 5 and 14 on seeds 7 and 11: every run clears, average length between 6 % shorter and 3 % longer. Those Zones were measured before the turret was weakened.
