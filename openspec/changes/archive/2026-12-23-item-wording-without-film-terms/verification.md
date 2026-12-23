# Verification: Item texts without film wording

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Item text tables | `tests/unit/items/itemWording.test.ts` | Collex-gd5v | Vitest passed 2026-12-23 on 25ad8d63 plus this commit — no text of seven shared tables holds a listed word |
| Same seed | `tests/unit/items/itemFlavor.test.ts` | Collex-gd5v | Vitest passed 2026-12-23 on 25ad8d63 plus this commit — names and sentences repeat |
| Saved item | `tests/unit/items/itemFlavor.test.ts` | Collex-gd5v | Vitest passed 2026-12-23 on 25ad8d63 plus this commit — 60 items of each tier come back unchanged |
| Saved under an earlier name | `tests/unit/items/itemWording.test.ts` | Collex-gd5v | Vitest passed 2026-12-23 on 25ad8d63 plus this commit — Take 12 loads as Batch 12 |
| Tier 2 name | `tests/unit/items/itemFlavor.test.ts` | Collex-gd5v | Vitest passed 2026-12-23 on 25ad8d63 plus this commit — prefix and base name |
| Tier 5 name | `tests/unit/items/itemFlavor.test.ts` | Collex-gd5v | Vitest passed 2026-12-23 on 25ad8d63 plus this commit — base name, suffix word, number from 2 to 40 |
| Serial | `tests/unit/items/itemFlavor.test.ts` | Collex-gd5v | Vitest passed 2026-12-23 on 25ad8d63 plus this commit — four digits |
| Unknown key | `tests/unit/items/itemFlavor.test.ts` | Collex-gd5v | Vitest passed 2026-12-23 on 25ad8d63 plus this commit — the text keeps {zz} |
| Lens | `tests/unit/items/itemFlavor.test.ts` | Collex-gd5v | Vitest passed 2026-12-23 on 25ad8d63 plus this commit — drawn from the lens pool |
| Brick | `tests/unit/items/itemFlavor.test.ts` | Collex-gd5v | Vitest passed 2026-12-23 on 25ad8d63 plus this commit — Foam Brick with a brick sentence |
