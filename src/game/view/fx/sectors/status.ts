/**
 * One language for what an enemy or the player is in, the same in Sectors III to V. Shape says it,
 * colour only supports it:
 * - closed faceted shell: nothing hurts it now;
 * - plates around the body: a shield, one quarter of the circle per quarter that is left;
 * - mirror plates in front: shots from there are turned away;
 * - a ring that runs outwards on the floor: an unseen enemy;
 * - arrow heads that point at the player's feet: the player takes more damage.
 */
import type { EnemyPose, SectorFrame } from './frame';
import type { PartBatch } from './partBatch';
import type { Device } from './parts/devices';
import type { EnergyPart } from './parts/energy';

/** The part of a batch these marks need. */
export type Puts<P extends string> = Pick<PartBatch<P>, 'put'>;

export const STATUS = {
  /** Steps before an immunity pulse in which the shards close in. */
  pulseWarnSteps: 40,
  /** Time one ring takes to run away from a cloaked enemy, in seconds. */
  rippleSeconds: 1.1,
} as const;

/** Colours of one Sector: they have to stand out against its floor. */
export interface StatusColors {
  readonly shell: number;
  readonly lamp: number;
  readonly hot: number;
  readonly ripple: number;
}

/** Lamp that is off. */
export const DARK_LAMP = 0.12;

/** 0 when no immunity pulse is near, up to 1 when it starts, 2 while it protects. */
export function pulseStage(
  affix: { readonly pulseCycleSteps: number; readonly pulseInvulnSteps: number } | null,
  tick: number,
): number {
  if (!affix || affix.pulseCycleSteps <= 0) return 0;
  const at = tick % affix.pulseCycleSteps;
  if (at < affix.pulseInvulnSteps) return 2;
  return Math.max(0, 1 - (affix.pulseCycleSteps - at) / STATUS.pulseWarnSteps);
}

/** Quarters of a shield that are still there; any rest of it counts. */
export function shieldQuarters(shield: number, max: number): number {
  return max <= 0 || shield <= 0 ? 0 : Math.min(4, Math.ceil((shield / max) * 4));
}

export function immunityShell(f: SectorFrame, energy: Puts<EnergyPart>, p: EnemyPose, color: number): void {
  const r = Math.max(0.95, p.radius * 1.9);
  energy.put('shell', {
    x: p.x,
    y: p.middle,
    z: p.z,
    yaw: f.calm ? 0 : f.time * 0.6,
    scale: [r, Math.max(r, p.height * 0.68), r],
    color,
    glow: 1.1,
  });
}

/** Three shards circle the enemy and close in shortly before it becomes immune. */
export function pulseShards(
  f: SectorFrame,
  hardware: Puts<'shard'>,
  p: EnemyPose,
  stage: number,
  color: number,
): void {
  const near = Math.min(1, stage);
  const r = p.radius + 0.75 - 0.5 * near;
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + (f.calm ? 0 : f.time * 0.9);
    hardware.put('shard', {
      x: p.x + Math.sin(angle) * r,
      y: p.middle + 0.15,
      z: p.z + Math.cos(angle) * r,
      yaw: angle,
      scale: 1.25,
      color,
      glow: 0.8 + 1.7 * near,
    });
  }
}

export function mirrorPlates(
  hardware: Puts<'mirror'>,
  p: EnemyPose,
  gap: number,
  color: number,
  glow: number,
): void {
  const r = p.radius + gap;
  hardware.put('mirror', {
    x: p.x,
    y: 0,
    z: p.z,
    yaw: p.yaw,
    scale: [r, p.height * 0.62 * (p.elite ? 1.4 : 1), r],
    color,
    glow,
  });
}

/** Round shield: loses a quarter of its plates with every quarter of its strength. */
export function shieldPlates(
  hardware: Puts<'plate'>,
  p: EnemyPose,
  quarters: number,
  gap: number,
  color: number,
  glow: number,
): void {
  const r = p.radius + gap;
  // At hip height and low: the figure behind it stays visible from the play camera.
  const h = Math.max(0.75, p.height * 0.38) * (p.elite ? 1.15 : 1);
  for (let i = 0; i < quarters; i++)
    hardware.put('plate', {
      x: p.x,
      y: p.middle * 0.72 - 0.68 * h,
      z: p.z,
      yaw: p.yaw + (i * Math.PI) / 2,
      scale: [r, h, r],
      color,
      glow,
    });
}

export function cloakRipple(f: SectorFrame, p: EnemyPose, color: number): void {
  const run = f.calm ? 0.6 : (f.time / STATUS.rippleSeconds) % 1;
  f.marks.ring(p.x, p.z, 0.3 + 0.8 * run, color, 0.45 * (1 - run * 0.8));
}

export function weakSpot(f: SectorFrame, hardware: Puts<'chevron'>, color: number): void {
  if (!f.player) return;
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + (f.calm ? 0 : f.time * 0.7);
    hardware.put('chevron', {
      x: f.player.x + Math.sin(angle) * 0.85,
      y: 0.04,
      z: f.player.z + Math.cos(angle) * 0.85,
      yaw: angle + Math.PI,
      scale: 1.2,
      color,
      glow: 2,
    });
  }
}

/** A place beside an enemy that turns with it. */
export function beside(p: EnemyPose, right: number, front: number): { x: number; z: number; yaw: number } {
  return {
    x: p.x + Math.cos(p.yaw) * right + Math.sin(p.yaw) * front,
    z: p.z - Math.sin(p.yaw) * right + Math.cos(p.yaw) * front,
    yaw: p.yaw,
  };
}

/** Height of the top of the head; elites are drawn larger. */
export const topOf = (p: EnemyPose): number => p.middle + (p.height / 2) * sizeOf(p);
export const sizeOf = (p: EnemyPose): number => (p.elite ? 1.35 : 1);

/** Three muzzles over the shoulders: this enemy fires three bolts at once. */
export function tripleMuzzle(hardware: Puts<'shard'>, p: EnemyPose, color: number, glow: number): void {
  const size = sizeOf(p);
  for (const slot of [-1, 0, 1])
    hardware.put('shard', {
      ...beside(p, slot * 0.26 * size, -0.1),
      y: topOf(p) + 0.12 - Math.abs(slot) * 0.1,
      pitch: 0.5,
      scale: 1.1,
      color,
      glow,
    });
}

/** Tanks on the back: this enemy blows up after its death. */
export function backTanks(hardware: Puts<'canister'>, p: EnemyPose, color: number): void {
  const size = sizeOf(p);
  for (const side of [-1, 1])
    hardware.put('canister', {
      ...beside(p, side * 0.2 * size, -(p.radius + 0.12)),
      y: p.middle,
      scale: size,
      color,
      glow: 2.2,
    });
}

/** Plates on both flanks. */
export function flankSlabs(hardware: Puts<'slab'>, p: EnemyPose, color: number, glow: number): void {
  for (const side of [-1, 1])
    hardware.put('slab', {
      ...beside(p, side * (p.radius + 0.22) * 1.1, 0),
      y: p.middle - 0.35,
      scale: sizeOf(p),
      color,
      glow,
    });
}

/** Tank where an enemy fell, and the circle it will burn. */
export function deathBlast(
  f: SectorFrame,
  hardware: Puts<'canister'>,
  b: { readonly x: number; readonly z: number; readonly radius: number },
  progress: number,
  color: number,
): void {
  f.marks.attackCircle(b.x, b.z, b.radius, progress);
  hardware.put('canister', { x: b.x, y: 0, z: b.z, scale: 1.5, color, glow: 1 + 2.5 * progress });
}

/** Devices shared by every Sector. */
export const STATUS_DEVICES = [
  'mirror',
  'shard',
  'canister',
  'slab',
  'chevron',
] as const satisfies readonly Device[];
