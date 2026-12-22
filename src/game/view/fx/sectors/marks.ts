/**
 * Floor marks of the abilities in Sectors III to V, written into the shared decal batch.
 *
 * An attack uses the marker every attack in the game has: striped, filling from its origin. A lasting
 * area around an enemy shows only the rim, with bare floor inside, and fades with distance, so it does
 * not read as a strike. Marks follow the simulation state, so they end the moment the state does.
 */
import { DECAL, type DecalBatch, type DecalSpec, decalSpec } from '../decals';
import { TELEGRAPH } from '../fx-tuning';

/** Up to this distance (m) between the player and a rim it is fully drawn; it fades over the next metre. */
export const RIM_NEAR = 2;
const RIM_ALPHA = 0.75;
/** Width of a plain line on the floor, in metres. */
const LINE_WIDTH = 0.16;
/** Where the ring lies in its square: a little room is left for its soft edge. */
const RING_AT = 0.88;
const SWEEP_ALPHA = 0.55;

/** How strongly a lasting area is drawn, 0 to 1: a crowd far away must not cover the floor with rings. */
export function rimVisibility(distanceToRim: number): number {
  return Math.min(1, Math.max(0, 1 - (distanceToRim - RIM_NEAR)));
}

/** Share of a warning that has passed; 1 is the strike. */
export function progressOf(stepsLeft: number, stepsTotal: number): number {
  return Math.min(1, Math.max(0, 1 - stepsLeft / Math.max(1, stepsTotal)));
}

export class Marks {
  private readonly s: DecalSpec = decalSpec();

  constructor(private readonly batch: DecalBatch) {}

  /** Strip of `width` metres from (x, z) along `angle`. `flash` 0..1 is the strike itself. */
  attackLane(
    x: number,
    z: number,
    angle: number,
    length: number,
    width: number,
    progress: number,
    flash = 0,
  ): void {
    const s = this.attack(progress, flash);
    s.shape = DECAL.line;
    s.angle = angle;
    s.sx = width / 2;
    s.sz = length / 2;
    s.x = x + (Math.sin(angle) * length) / 2;
    s.z = z + (Math.cos(angle) * length) / 2;
    this.batch.push(s);
  }

  attackCircle(x: number, z: number, radius: number, progress: number, flash = 0): void {
    const s = this.attack(progress, flash);
    s.shape = DECAL.disk;
    s.angle = 0;
    s.x = x;
    s.z = z;
    s.sx = radius;
    s.sz = radius;
    this.batch.push(s);
  }

  /** Floor a turning beam will pass over; quieter than the beam's own lane. */
  sweepSector(x: number, z: number, angle: number, radius: number, arc: number, progress: number): void {
    this.attackSector(x, z, angle, radius, arc, progress, SWEEP_ALPHA);
  }

  /** Cone of `arc` radians around `angle`. */
  attackSector(
    x: number,
    z: number,
    angle: number,
    radius: number,
    arc: number,
    progress: number,
    strength = 1,
  ): void {
    const s = this.attack(progress, 0);
    s.alpha *= strength;
    s.shape = DECAL.sector;
    s.angle = angle;
    s.x = x;
    s.z = z;
    s.sx = radius;
    s.sz = radius;
    s.arc = arc;
    this.batch.push(s);
  }

  /** Rim of an area that lasts, seen only from close by. */
  areaRim(x: number, z: number, radius: number, player: { x: number; z: number } | null): void {
    if (!player) return;
    const seen = rimVisibility(Math.hypot(player.x - x, player.z - z) - radius);
    if (seen <= 0) return;
    this.line(x, z, radius, TELEGRAPH.color, TELEGRAPH.alpha * RIM_ALPHA * seen, LINE_WIDTH, 1);
  }

  /** Plain thin circle without stripes; `radius` may move from frame to frame. */
  ring(x: number, z: number, radius: number, color: number, alpha: number, width: number = LINE_WIDTH): void {
    if (radius > 0 && alpha > 0) this.line(x, z, radius, color, alpha, width, 0);
  }

  /** Even tint without stripes: the ground itself does something here, it is not a strike. */
  tint(x: number, z: number, radius: number, color: number, alpha: number): void {
    if (radius <= 0 || alpha <= 0) return;
    const s = this.attack(1, 0);
    s.shape = DECAL.disk;
    s.angle = 0;
    s.x = x;
    s.z = z;
    s.sx = radius;
    s.sz = radius;
    s.color.setHex(color);
    s.alpha = alpha;
    s.stripes = 0;
    this.batch.push(s);
  }

  /** Circle line; the same width in metres at every radius. */
  private line(
    x: number,
    z: number,
    radius: number,
    color: number,
    alpha: number,
    width: number,
    stripes: number,
  ): void {
    const s = this.attack(0, 0);
    s.shape = DECAL.ring;
    s.angle = 0;
    s.x = x;
    s.z = z;
    s.sx = radius / RING_AT;
    s.sz = s.sx;
    s.fill = RING_AT;
    s.inner = width / s.sx;
    s.color.setHex(color);
    s.alpha = alpha;
    s.stripes = stripes;
    this.batch.push(s);
  }

  private attack(progress: number, flash: number): DecalSpec {
    const s = this.s;
    s.y = TELEGRAPH.lift;
    s.color.setHex(TELEGRAPH.color);
    s.alpha = TELEGRAPH.alpha * (0.75 + 0.25 * progress);
    s.fill = progress;
    s.flash = flash;
    s.stripes = 1;
    s.gain = 1;
    s.inner = 0.05;
    s.sides = 0;
    s.arc = Math.PI * 2;
    return s;
  }
}
