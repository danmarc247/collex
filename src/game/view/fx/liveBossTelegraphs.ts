import type { World } from 'koota';
import { getActiveLiveBossTelegraphs } from '../../../sim/systems/bossChoreography';
import type {
  BossTelegraphRenderer,
  PhaseShiftShockwaveRenderer,
  Sector2BossTelegraphRenderer,
} from './bossTelegraphs';
import { earlyShockRings } from './sectors/bossShock';

export function isSector2BossDeathArchetype(archetype: string | undefined): boolean {
  return (
    archetype === 'cobalt_leviathan' ||
    archetype === 'monolith_arbiter' ||
    archetype === 'copper_oxide_king' ||
    archetype === 'copper_oxide_prime' ||
    archetype === 'amber_hydra' ||
    archetype === 'amber_manifold'
  );
}

/** Only clear the renderer previously driven by the sim. Previews may activate either independently. */
export class LiveBossTelegraphs {
  private previous: 1 | 2 | null = null;
  constructor(
    private readonly first: Pick<BossTelegraphRenderer, 'syncAttack' | 'clear'>,
    private readonly second: Pick<Sector2BossTelegraphRenderer, 'syncLiveTelegraph' | 'clear'>,
    private readonly rings: Pick<PhaseShiftShockwaveRenderer, 'sync'>,
  ) {}

  sync(world: World): void {
    this.rings.sync(earlyShockRings(world));
    const active = getActiveLiveBossTelegraphs(world)[0];
    let current: 1 | 2 | null = null;
    if (active) {
      if (
        active.capstonePattern ||
        active.sector2ZoneId ||
        isSector2BossDeathArchetype(active.bossArchetype)
      ) {
        this.second.syncLiveTelegraph(active);
        current = 2;
      } else {
        this.first.syncAttack(active.attack, active.progress);
        current = 1;
      }
    }
    if (this.previous !== current) {
      if (this.previous === 1) this.first.clear();
      if (this.previous === 2) this.second.clear();
      this.previous = current;
    }
  }

  clear(): void {
    this.first.clear();
    this.second.clear();
    this.rings.sync(null);
    this.previous = null;
  }
}
