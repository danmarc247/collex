/** What a person of the crew attends to: the work while standing, the player when near, and the lines that trail behind. */
import { swing } from '../people/sway';
import { crewBody } from './crewBodies';
import { crewWork } from './crewWork';
import type { HubNpcPose, HubNpcRuntimeSlot } from './types';

export const ATTENTION = {
  /** The head turns to a player this close and turns back beyond the second one, in metres. */
  notice: 3.6,
  forget: 4.2,
  /** Work stops for a player this close. */
  stop: 2.2,
  /** Farthest the head turns against the trunk. A player further round than `behind` is not looked at. */
  turn: 1,
  behind: 2.1,
  /** How fast the head turns, per second. */
  pace: 5,
  /** Seconds a person stands before the work begins, and how fast it fades in and out, per second. */
  before: 0.35,
  fade: 2.4,
} as const;

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * `ahead`: metres the figure moved since the last frame. `turned`: radians it turned. `still`: reduced motion, where
 * nobody works and nothing swings, but the head still follows the player.
 */
export function attend(
  slot: HubNpcRuntimeSlot,
  npc: HubNpcPose,
  player: { readonly x: number; readonly z: number } | null,
  ahead: number,
  turned: number,
  dt: number,
  still: boolean,
): void {
  const A = ATTENTION;
  const dx = (player?.x ?? 0) - slot.currentX;
  const dz = (player?.z ?? 0) - slot.currentZ;
  const away = player ? Math.hypot(dx, dz) : Number.POSITIVE_INFINITY;
  const upset = npc.braced || npc.state === 'cower';
  const stands = slot.strideWeight < 0.08 && !upset && !still && away > A.stop;
  slot.stood = stands ? slot.stood + dt : 0;
  const works = slot.stood > A.before;
  if (works && slot.work === 0) slot.workTime = 0;
  slot.work = works ? Math.min(1, slot.work + dt * A.fade) : Math.max(0, slot.work - dt * A.fade * 1.6);
  if (slot.work > 0) slot.workTime += dt;
  const { pose } = slot;
  const [bend, twist] = [pose.bend, pose.twist];
  crewWork(slot.id, slot.workTime, pose);

  slot.noticed = away < (slot.noticed ? A.forget : A.notice);
  const trunk = slot.currentYaw + slot.bodyGroup.rotation.y + pose.twist * slot.work;
  const to = angle(Math.atan2(dx, dz) - trunk);
  const sees = slot.noticed && !upset && Math.abs(to) < A.behind;
  const yaw = sees ? Math.max(-A.turn, Math.min(A.turn, to)) : pose.look * slot.work;
  const nod = sees ? 0 : pose.nod * slot.work;
  const soon = dt >= 0.5 ? 1 : 1 - Math.exp(-dt * A.pace);
  slot.headYaw += (yaw - slot.headYaw) * soon;
  slot.headNod += (nod - slot.headNod) * soon;

  if (still || dt <= 0) return;
  const { gear, hip } = crewBody(slot.id).pivots;
  const spin = (turned + (pose.twist - twist) * slot.work) / dt;
  const tip = ((pose.bend - bend) * slot.work) / dt;
  // Each step gives the lines a small push, so that they never trail as one stiff piece.
  const step = 0.45 * Math.sin(slot.animPhase * 2) * slot.strideWeight;
  const aside = 0.35 * Math.sin(slot.animPhase) * slot.strideWeight;
  swing(slot.sway, spin * gear.z + aside, ahead / dt + step + tip * (gear.y - hip) - spin * gear.x, dt);
}
