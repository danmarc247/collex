/** What the view may know about a support enemy. */
import type { Entity, World } from 'koota';
import { SUPPORT } from '../../enemies/supportRoles';
import { Clock, Enemy } from '../../traits';
import { shieldUp } from './shield';
import { supportState } from './state';

/** Steps in which a stopped shot shows on the shield. */
const BLOCK_STEPS = 9;

export type SupportView =
  /** `blocked`: it stopped a shot just now. */
  | { readonly role: 'carrier'; readonly shield: boolean; readonly blocked: boolean }
  | { readonly role: 'turret' }
  /** `ally`: id of the enemy it repairs now. */
  | { readonly role: 'repairer'; readonly ally: number | null }
  /** `progress`: 0 to 1 while it calls. `spots`: where the called enemies will stand. */
  | {
      readonly role: 'caller';
      readonly progress: number | null;
      readonly spots: readonly { readonly x: number; readonly z: number }[];
    };

const TURRET: SupportView = { role: 'turret' };

export function readSupport(world: World, e: Entity): SupportView | null {
  const st = supportState(world, e);
  if (!st) return null;
  switch (st.role) {
    case 'carrier':
      return {
        role: 'carrier',
        shield: shieldUp(st, e.get(Enemy)?.state ?? 'idle'),
        blocked: (world.get(Clock)?.tick ?? 0) - st.blockedAt < BLOCK_STEPS,
      };
    case 'turret':
      return TURRET;
    case 'repairer':
      return { role: 'repairer', ally: st.ally === null ? null : Number(st.ally) };
    case 'caller':
      return {
        role: 'caller',
        progress: st.callIn > 0 ? 1 - st.callIn / SUPPORT.caller.windupSteps : null,
        spots: st.spots,
      };
  }
}
