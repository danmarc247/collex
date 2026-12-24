/** Counts what happens to the player during one visit of a zone. */
import type { Entity } from 'koota';
import { captureDamage, type DamageEntry, readKillingBlow } from '../../../../src/sim/systems/damageHistory';
import { finaleRuntime } from '../../../../src/sim/systems/finaleRuntime';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { Enemy, Health } from '../../../../src/sim/world/traits';
import { descentOf } from '../../fixtures/campaignRun';
import { type BossMeeting, meetBoss } from './bossGear';
import { noteLoss, observePressure, type Pressure, startPressure } from './pressure';

export interface BiggestHit {
  /** Share of maximum health, 0 to 1. */
  share: number;
  source: string;
  /** Health before the step, as a share. */
  from: number;
}

export interface BossFight {
  zoneBoss: boolean;
  floor: number;
  steps: number;
  dead: boolean;
  meeting: BossMeeting;
  pressure: Pressure;
}

export interface VisitRecord {
  steps: number;
  /** Floor bosses and the zone boss, in order. */
  bosses: BossFight[];
  kills: number;
  stims: number;
  /** Damage taken by source, in shares of maximum health; what a shield absorbed counts too. */
  lost: Record<string, number>;
  /** The part of it that a shield absorbed. */
  absorbed: number;
  biggest: BiggestHit;
  killedBy: string | null;
  floor: number;
}

export const newRecord = (): VisitRecord => ({
  steps: 0,
  bosses: [],
  kills: 0,
  stims: 0,
  lost: {},
  absorbed: 0,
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
  private readonly hits;
  private healthBefore = 1;
  private boss: Entity | null = null;
  /** Steps since an enemy was last hit or a level was entered. */
  idle = 0;

  constructor(private readonly sim: SimInternal) {
    this.hits = captureDamage(sim);
    this.healthBefore = this.health() / this.maxHealth();
  }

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
    const previous = this.boss !== null ? record.bosses.at(-1)?.pressure : undefined;
    this.watchBoss();
    const pressure = previous ?? (this.boss !== null ? record.bosses.at(-1)?.pressure : undefined);
    if (pressure) observePressure(sim, pressure);
    this.watchHealth(pressure);
    record.killedBy ??= this.killingBlow();
  }

  private killingBlow(): string | null {
    const blow = readKillingBlow(this.sim);
    return blow && nameOf(blow);
  }

  private watchBoss(): void {
    const { sim, record } = this;
    const fight = record.bosses.at(-1);
    if (this.boss !== null && fight) {
      if (sim.world.has(this.boss) && this.boss.has(Enemy)) fight.steps++;
      else {
        fight.dead = !sim.events.some((ev) => ev.type === 'level');
        this.boss = null;
      }
      return;
    }
    for (const e of sim.world.query(Enemy)) {
      const E = e.get(Enemy);
      if (E?.kind !== 'understudy' || !E.awake) continue;
      this.boss = e;
      const zoneBoss = descentOf(sim)?.floorStatus === 'boss_active' || finaleRuntime(sim)?.boss === e;
      record.bosses.push({
        zoneBoss,
        floor: record.floor,
        steps: 0,
        dead: false,
        meeting: meetBoss(sim, e),
        pressure: startPressure(sim, this.maxHealth()),
      });
      return;
    }
  }

  private watchHealth(pressure?: Pressure): void {
    const max = this.maxHealth();
    const { record } = this;
    for (const { cause, amount, absorbed } of this.hits) {
      if (pressure) noteLoss(pressure, cause, amount / max, absorbed / max);
      const source = nameOf(cause);
      record.absorbed += absorbed / max;
      record.lost[source] = (record.lost[source] ?? 0) + (amount + absorbed) / max;
      const share = amount / max;
      if (share > record.biggest.share) record.biggest = { share, source, from: this.healthBefore };
    }
    this.hits.length = 0;
    this.healthBefore = this.health() / max;
  }

  private health = (): number => this.playerHealth()?.hp ?? 0;
  private maxHealth = (): number => this.playerHealth()?.max ?? 1;
  private playerHealth = () => this.sim.player?.get(Health);
}
