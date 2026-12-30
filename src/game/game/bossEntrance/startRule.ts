/** When an entrance starts: the first time in a level that an awake boss is within sight of the player. */

export interface SeenBoss {
  readonly id: number;
  /** Two bodies of one boss count as one: the second is no news. */
  readonly kind: string;
  readonly x: number;
  readonly z: number;
  readonly awake: boolean;
  readonly hp: number;
  readonly maxHp: number;
}
interface Spot {
  readonly x: number;
  readonly z: number;
}

/** Metres. Bosses arrive at least 8 m away, and at this distance they stand inside the picture of play. */
export const SIGHT = 12;

export function createStartRule() {
  let level: unknown = null;
  const met = new Set<string>();
  return {
    /** The boss to show now, or null. Bosses seen together share one entrance, the strongest is shown. */
    next(
      inLevel: unknown,
      bosses: readonly SeenBoss[],
      hero: Spot,
      sees: (from: Spot, to: Spot) => boolean,
    ): number | null {
      if (inLevel !== level) {
        level = inLevel;
        met.clear();
      }
      const near: string[] = [];
      let strongest: SeenBoss | null = null;
      for (const boss of bosses) {
        if (met.has(boss.kind) || !boss.awake || boss.hp <= 0) continue;
        if (Math.hypot(boss.x - hero.x, boss.z - hero.z) > SIGHT || !sees(hero, boss)) continue;
        near.push(boss.kind);
        if (!strongest || boss.maxHp > strongest.maxHp) strongest = boss;
      }
      for (const kind of near) met.add(kind);
      return strongest?.id ?? null;
    },
    /** Nobody saw the entrance of this boss: it may start again. */
    forget(kind: string): void {
      met.delete(kind);
    },
  };
}
