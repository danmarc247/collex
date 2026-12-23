import type { Entity } from 'koota';
import type { SimInternal } from '../../../src/sim/create';
import { spawn } from '../sim/helpers';

const KINDS = ['standin', 'runner', 'enforcer', 'heretic', 'drone', 'standin'] as const;

export function spawnTacticsPack(sim: SimInternal, PX: number, PZ: number) {
  const out: Entity[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const d = 4 + (i % 4) * 1.5;
    out.push(
      spawn(
        sim,
        KINDS[i % KINDS.length] as (typeof KINDS)[number],
        PX + Math.sin(a) * d,
        PZ + Math.cos(a) * d,
        {
          awake: true,
          pack: 1 + (i % 2),
          elite: i === 2,
        },
      ),
    );
  }
  return out;
}
