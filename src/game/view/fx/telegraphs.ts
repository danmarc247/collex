/**
 * Enemy attack telegraphs: ground decals from `telegraph` events. A cone for arcs, a circle for
 * area slams, a line for lunges and shots. They fill from the centre outward over the event's
 * steps, flash on the strike frame, and carry crawling hazard stripes so they read over paint and
 * puddles. A telegraph whose enemy dies or is staggered before the strike fades out early.
 */
import type { SimEvent } from '../../../sim/events';
import { UNOWNED_MARK } from '../../../sim/systems/deathBlasts';
import { DECAL, type DecalBatch, decalSpec } from './decals';
import { TELEGRAPH } from './fx-tuning';

interface Tele {
  entity: number;
  x: number;
  z: number;
  angle: number;
  arc: number;
  range: number;
  /** Simulation time (s) of the event and fill duration (s). */
  t0: number;
  dur: number;
  /** Set when the attacker can no longer strike: fade from this time. */
  cancelled: number;
  struck: boolean;
}

const POOL = 64;

export class Telegraphs {
  private list: Tele[] = [];
  private free: Tele[] = [];
  private spec = decalSpec();
  /** Reduced motion or reduced flashing: a mark fills up and ends without the strike flash. */
  calm = false;

  constructor() {
    for (let i = 0; i < POOL; i++)
      this.free.push({
        entity: 0,
        x: 0,
        z: 0,
        angle: 0,
        arc: 0,
        range: 1,
        t0: 0,
        dur: 1,
        cancelled: -1,
        struck: false,
      });
  }

  get count(): number {
    return this.list.length;
  }

  add(e: Extract<SimEvent, { type: 'telegraph' }>, time: number): void {
    const t = this.free.pop() ?? this.list.shift();
    if (!t) return;
    t.entity = e.entity;
    t.x = e.x;
    t.z = e.z;
    t.angle = e.angle;
    t.arc = e.arc;
    t.range = Math.max(0.5, e.range);
    t.t0 = time;
    t.dur = Math.max(1, e.steps) / 60;
    t.cancelled = -1;
    t.struck = false;
    this.list.push(t);
  }

  /** Marks the telegraphs of an entity that can no longer strike. */
  cancel(entity: number, time: number): void {
    for (const t of this.list)
      if (t.entity === entity && t.cancelled < 0 && time - t.t0 < t.dur) t.cancelled = time;
  }

  /** Attackers with a live (unfinished) telegraph, for cancellation checks. A death explosion has none. */
  forEachLive(fn: (entity: number) => void, time: number): void {
    for (const t of this.list)
      if (t.entity !== UNOWNED_MARK && t.cancelled < 0 && time - t.t0 < t.dur) fn(t.entity);
  }

  /** Writes live telegraphs into the batch; drops finished ones. Returns strike flashes started. */
  update(
    time: number,
    batch: DecalBatch,
    onStrike: (x: number, z: number, range: number, arc: number) => void,
  ): void {
    const s = this.spec;
    const flashDur = TELEGRAPH.flashSteps / 60;
    let i = 0;
    while (i < this.list.length) {
      const t = this.list[i] as Tele;
      const age = time - t.t0;
      const fadeAge = t.cancelled >= 0 ? time - t.cancelled : -1;
      if (age > t.dur + flashDur || age < -0.5 || fadeAge > 0.15) {
        this.list.splice(i, 1);
        this.free.push(t);
        continue;
      }
      const fill = Math.min(1, Math.max(0, age / t.dur));
      const striking = age >= t.dur;
      if (striking && !t.struck && t.cancelled < 0) {
        t.struck = true;
        onStrike(t.x, t.z, t.range, t.arc);
      }
      const flash = striking && !this.calm ? 1 - (age - t.dur) / flashDur : 0;
      s.x = t.x;
      s.y = TELEGRAPH.lift;
      s.z = t.z;
      s.angle = t.angle;
      s.color.setHex(TELEGRAPH.color);
      s.alpha = TELEGRAPH.alpha * (fadeAge >= 0 ? Math.max(0, 1 - fadeAge / 0.15) : 1) * (0.75 + 0.25 * fill);
      s.fill = fill;
      s.flash = flash;
      s.stripes = 1;
      s.gain = 1;
      s.inner = 0.05;
      s.sides = 0;
      if (t.arc >= Math.PI * 2 - 0.01) {
        s.shape = DECAL.disk;
        s.arc = Math.PI * 2;
        s.sx = t.range;
        s.sz = t.range;
      } else if (t.arc < TELEGRAPH.lineBelow) {
        // Line from the attacker forward: centre half a range ahead.
        s.shape = DECAL.line;
        s.arc = 0;
        s.sx = TELEGRAPH.lineWidth * 0.5;
        s.sz = t.range * 0.5;
        s.x = t.x + Math.sin(t.angle) * t.range * 0.5;
        s.z = t.z + Math.cos(t.angle) * t.range * 0.5;
      } else {
        s.shape = DECAL.sector;
        s.arc = t.arc;
        s.sx = t.range;
        s.sz = t.range;
      }
      batch.push(s);
      i++;
    }
  }

  clear(): void {
    while (this.list.length) this.free.push(this.list.pop() as Tele);
  }
}
