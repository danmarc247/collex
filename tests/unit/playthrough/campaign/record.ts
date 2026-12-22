/** Counts what happens to the player during one visit of a zone. */
import type { Entity } from 'koota';
import {
  type DamageEntry,
  readDamageHistory,
  readKillingBlow,
} from '../../../../src/sim/systems/damageHistory';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { Clock, Enemy, Health } from '../../../../src/sim/traits';

import { type BossMeeting, meetBoss } from './bossGear';

export interface BiggestHit {
  /** Share of maximum health, 0 to 1. */
  share: number;
  source: string;
  /** Health before the hit, as a share. */
  from: number;
}

export interface VisitRecord {
  steps: number;
  bossSteps: number;
  bossDead: boolean;
  meeting: BossMeeting | null;
  kills: number;
  stims: number;
  lost: Record<string, number>;
  biggest: BiggestHit;
  killedBy: string | null;
  floor: number;
}

export const newRecord = (): VisitRecord => ({
  steps: 0,
  bossSteps: 0,
  bossDead: false,
  meeting: null,
  kills: 0,
  stims: 0,
  lost: {},
  biggest: { share: 0, source: '', from: 1 },
  killedBy: null,
  floor: 1,
});

const nameOf = (c: Pick<DamageEntry, 'kind' | 'source' | 'by'>): string => {
  const who = c.by && c.by.id !== c.source.id ? `${c.source.id} of ${c.by.id}` : c.source.id;
  const rank = c.source.rank && c.source.rank !== 'normal' ? ` (${c.source.rank})` : '';
  return `${who}${rank}, ${c.kind}`;
};

export class Recorder {
  readonly record = newRecord();
  private before = new Map<string, number>();
  private healthBefore = 1;
  private boss: Entity | null = null;
  /** Steps since an enemy was last hit or a level was entered. */
  idle = 0;

  constructor(private readonly sim: SimInternal) {}

  afterStep(): void {
    const { sim, record } = this;
    record.steps++;
    this.idle++;
    for (const ev of sim.events) {
      if (ev.type === 'hit' && !ev.player) {
        this.idle = 0;
        if (ev.killed) record.kills++;
      } else if (ev.type === 'stim') record.stims++;
      else if (ev.type === 'level') this.idle = 0;
    }
    this.watchBoss();
    this.watchHealth();
    record.killedBy ??= this.killingBlow();
  }

  private killingBlow(): string | null {
    const blow = readKillingBlow(this.sim);
    return blow && nameOf(blow);
  }

  private watchBoss(): void {
    const { sim, record } = this;
    if (this.boss !== null) {
      if (sim.world.has(this.boss) && this.boss.has(Enemy)) record.bossSteps++;
      else {
        record.bossDead ||= !sim.events.some((ev) => ev.type === 'level');
        this.boss = null;
      }
      return;
    }
    for (const e of sim.world.query(Enemy)) {
      const E = e.get(Enemy);
      if (E?.kind !== 'understudy' || !E.awake) continue;
      this.boss = e;
      record.meeting = meetBoss(sim, e);
    }
  }

  private watchHealth(): void {
    const { sim, record } = this;
    const now = sim.world.get(Clock)?.tick ?? 0;
    const seen = new Map<string, number>();
    const max = this.maxHealth();
    for (const entry of readDamageHistory(sim)) {
      const name = nameOf(entry);
      const key = `${name}@${entry.from}`;
      seen.set(key, entry.amount);
      if (entry.to !== now) continue;
      const hit = entry.amount - (this.before.get(key) ?? 0);
      if (hit <= 0) continue;
      record.lost[name] = (record.lost[name] ?? 0) + hit;
      if (hit / max > record.biggest.share)
        record.biggest = { share: hit / max, source: name, from: this.healthBefore };
    }
    this.before = seen;
    this.healthBefore = this.health() / max;
  }

  private health = (): number => this.playerHealth()?.hp ?? 0;
  private maxHealth = (): number => this.playerHealth()?.max ?? 1;
  private playerHealth = () => this.sim.player?.get(Health);
}
