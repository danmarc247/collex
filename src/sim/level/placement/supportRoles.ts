/**
 * Turns single stand-ins of finished packs into support enemies. It runs on its own random stream after
 * all packs stand, so the number, kind and place of the enemies stay as they are.
 */
import {
  SUPPORT_FROM_ZONE,
  SUPPORT_KIND,
  SUPPORT_PLACEMENT,
  type SupportRole,
  supportRolesOf,
} from '../../enemies/supportRoles';
import { createRng, deriveSeed } from '../../rng';
import type { Spawn } from '../schema';

export function placeSupportRoles(spawns: Spawn[], zoneId: string, seed: number): void {
  const roles = supportRolesOf(zoneId);
  if (roles.length === 0) return;
  const packs = new Map<number, Spawn[]>();
  for (const s of spawns) {
    const members = packs.get(s.pack);
    if (members) members.push(s);
    else packs.set(s.pack, [s]);
  }
  const { minPack, share, maxShare } = SUPPORT_PLACEMENT;
  const open = [...packs.values()].filter(
    (p) =>
      p.length >= minPack &&
      !p.some((s) => s.elite || s.kind === 'understudy') &&
      p.some((s) => s.kind === SUPPORT_KIND),
  );
  const rng = createRng(deriveSeed(seed, 'support'));
  const want = Math.min(Math.floor(packs.size * maxShare), Math.max(1, Math.round(packs.size * share)));
  // The role this Zone introduces comes first, so that the player meets it here.
  const newest = roles.find((role) => SUPPORT_FROM_ZONE[role] === zoneId);
  for (let i = 0; i < want && open.length > 0; i++) {
    const [pack] = open.splice(rng.int(0, open.length - 1), 1) as [Spawn[]];
    const role: SupportRole = i === 0 && newest ? newest : rng.pick(roles);
    // Packs list the members nearest to the start first: the shield goes there, the others stand behind.
    const bodies = pack.filter((s) => s.kind === SUPPORT_KIND);
    const chosen = role === 'carrier' ? bodies[0] : bodies[bodies.length - 1];
    if (chosen) chosen.support = role;
  }
}
