/**
 * Floor marks of the support enemies, read from the state of the world. None has hazard stripes, since
 * none hurts the player; a turret uses the normal attack line. Each differs in shape: a cone in front of
 * and behind a shield, a dashed line with a plus for a repair, crossed circles that fill for a call.
 */
import { SUPPORT } from '../../../sim/enemies';
import { type ObservedEnemy, observedEnemy, observeWorld } from '../../../sim/observations';
import type { Sim } from '../../../sim/world/sim';
import { DECAL, type DecalBatch, decalSpec } from './decals';
import { PartnerMarks } from './partnerMarks';

const LOOK = {
  lift: 0.032,
  /** Marks farther than this from the player are left out (m). */
  near: 16,
  shield: { color: 0xcfe3f2, front: 1.05, alpha: 0.5, cover: 0.22, blocked: 1 },
  repair: { color: 0x9fe8b4, alpha: 0.85, dash: 0.34, gap: 0.26, width: 0.06, speed: 1.6, ring: 0.62 },
  call: { color: 0xf2e6c4, alpha: 0.75, own: 1.15, spot: 0.62 },
} as const;

type Spot = { readonly x: number; readonly z: number };

export class SupportMarks {
  /** Reduced motion or reduced flashing: dashes stand still and a stopped shot does not light the shield. */
  calm = false;
  private readonly spec = decalSpec();
  private readonly partner = new PartnerMarks();

  update(sim: Sim, alpha: number, time: number, batch: DecalBatch): void {
    const frame = observeWorld(sim);
    const player = frame.players[0]?.position;
    if (!player) return;
    this.partner.calm = this.calm;
    this.partner.update(sim, alpha, time, batch);
    this.spec.y = LOOK.lift;
    for (const row of frame.enemies) {
      const { support } = row;
      if (!support || support.role === 'turret') continue;
      if (Math.hypot(row.position.x - player.x, row.position.z - player.z) > LOOK.near) continue;
      const at = between(row, alpha);
      if (support.role === 'carrier') {
        if (support.shield) this.shield(row, at, support.blocked, batch);
      } else if (support.role === 'repairer') {
        const ally = support.ally === null ? undefined : observedEnemy(frame, support.ally);
        if (ally) this.repair(at, between(ally, alpha), time, batch);
      } else if (support.progress !== null) this.call(at, support.spots, support.progress, batch);
    }
  }

  private shield(row: ObservedEnemy, at: Spot, blocked: boolean, batch: DecalBatch): void {
    const s = this.spec;
    const L = LOOK.shield;
    const angle = row.facing?.angle ?? 0;
    s.color.setHex(L.color);
    s.shape = DECAL.sector;
    s.arc = SUPPORT.carrier.arc;
    this.place(at, L.front, L.front, angle);
    s.fill = 1;
    s.alpha = blocked && !this.calm ? L.blocked : L.alpha;
    batch.push(s);
    // the covered ground behind it: only its outline
    this.place(at, SUPPORT.carrier.cover, SUPPORT.carrier.cover, angle + Math.PI);
    s.fill = 0;
    s.alpha = L.cover;
    batch.push(s);
  }

  private repair(from: Spot, to: Spot, time: number, batch: DecalBatch): void {
    const L = LOOK.repair;
    const s = this.spec;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz);
    s.color.setHex(L.color);
    s.alpha = L.alpha;
    if (length > 1e-3) {
      const angle = Math.atan2(dx, dz);
      const every = L.dash + L.gap;
      // the dashes run towards the ally that is repaired
      for (let d = this.calm ? 0 : (time * L.speed) % every; d + L.dash < length - L.ring; d += every) {
        const k = (d + L.dash / 2) / length;
        this.line({ x: from.x + dx * k, z: from.z + dz * k }, angle, L.width, L.dash / 2, batch);
      }
    }
    this.circle(to, L.ring, 0, batch);
    this.cross(to, 0, L.ring * 0.55, L.width, batch);
  }

  private call(at: Spot, spots: readonly Spot[], progress: number, batch: DecalBatch): void {
    const L = LOOK.call;
    this.spec.color.setHex(L.color);
    this.spec.alpha = L.alpha;
    this.circle(at, L.own, progress, batch);
    for (const spot of spots) {
      this.circle(spot, L.spot, progress, batch);
      this.cross(spot, Math.PI / 4, L.spot * 0.7, 0.05, batch);
    }
  }

  private place(at: Spot, sx: number, sz: number, angle: number): void {
    const s = this.spec;
    s.x = at.x;
    s.z = at.z;
    s.sx = sx;
    s.sz = sz;
    s.angle = angle;
  }

  private circle(at: Spot, radius: number, fill: number, batch: DecalBatch): void {
    this.spec.shape = DECAL.disk;
    this.spec.fill = fill;
    this.place(at, radius, radius, 0);
    batch.push(this.spec);
  }

  private line(at: Spot, angle: number, half: number, halfLength: number, batch: DecalBatch): void {
    this.spec.shape = DECAL.line;
    this.spec.fill = 1;
    this.place(at, half, halfLength, angle);
    batch.push(this.spec);
  }

  private cross(at: Spot, angle: number, arm: number, half: number, batch: DecalBatch): void {
    this.line(at, angle, half, arm, batch);
    this.line(at, angle + Math.PI / 2, half, arm, batch);
  }
}

const between = ({ previous, position }: ObservedEnemy, alpha: number): Spot => ({
  x: previous.x + (position.x - previous.x) * alpha,
  z: previous.z + (position.z - previous.z) * alpha,
});
