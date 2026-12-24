/** Everything the floor and the air show of ailments on enemies. The bodies: actors/ailmentSurface.ts. */

import { observedEnemy, observeWorld } from '../../../../sim/observations';
import type { SimEvent } from '../../../../sim/world/events';
import type { Sim } from '../../../../sim/world/sim';
import type { DecalBatch } from '../decals';
import type { FlashLights } from '../lights';
import type { Particles } from '../particles';
import type { Trails } from '../trails';
import type { WorldTextLayer } from '../worldText';
import { AilmentCallouts } from './callouts';
import { AILMENT_COLOR, CALLOUT_COLOR } from './colors.data';
import { ComboCues } from './comboCues';
import { drawSlagMarks } from './slagMarks';

type AilmentEvent = Extract<SimEvent, { type: 'ailmentCombo' | 'slagCloudTick' | 'enemyAilmentApply' }>;

const CALLOUT_HEIGHT = 2.1;

export class AilmentFx {
  private readonly combos: ComboCues;
  private readonly callouts = new AilmentCallouts();

  constructor(
    trails: Trails,
    private readonly particles: Particles,
    lights: FlashLights,
    private readonly text: WorldTextLayer,
  ) {
    this.combos = new ComboCues(trails, particles, lights);
  }

  on(e: AilmentEvent, amount: number, time: number, calm: boolean): void {
    if (e.type === 'ailmentCombo') this.combos.show(e, amount, time, calm);
    else if (e.type === 'enemyAilmentApply') this.callouts.note(e);
    // The cloud boils up when it hurts.
    else this.particles.burst('splash', e.x, 0.1, e.z, 0, AILMENT_COLOR.slag, amount);
  }

  update(sim: Sim, alpha: number, time: number, floor: DecalBatch): void {
    const frame = observeWorld(sim);
    drawSlagMarks(frame.slagClouds, alpha, floor);
    this.callouts.flush(
      time,
      (id) => observedEnemy(frame, id),
      (ailment, x, z) =>
        this.text.spawn(
          ailment.toUpperCase(),
          x,
          CALLOUT_HEIGHT,
          z,
          'ailment',
          time,
          0.5,
          CALLOUT_COLOR[ailment],
        ),
    );
  }

  clear(): void {
    this.combos.clear();
    this.callouts.clear();
  }
}
