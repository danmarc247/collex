# Design

- **Batches.** Every kit part is an instanced batch in `FigureBatches`, with the finishes of the chassis. Kinds that share the figure skeleton reuse the pooled rigs, so a crowd builds no figure during play.
- **Loading.** `ActorsView.prepare(sim)` runs before the first update and the shader warm-up of a level. It adds the batches of the new zone and removes those of the old one.
- **Which kit.** Sector II reads `sector2EntityMeta`. Sectors III to V have no such record in the simulation, so `SECTOR_KITS` maps the enemy kind. A kind without an entry keeps its chassis.
- **Flyers.** Flying kits carry their own height. The drone view gives only position, turn and the small rise and fall.
- **Failure.** One missing file affects one kit. The view never shows an invisible enemy.
