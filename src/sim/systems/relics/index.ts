/**
 * Relic and gem effects that act by behaviour. step() calls the two functions below; everything else hangs
 * on the events of the running step. Spec: boss-signature-relics.
 */
import type { Entity } from 'koota';
import type { SimInternal } from '../internal';
import type { SkillLoadoutState } from '../skills';
import { blotTreadsStep } from './blotTreads';
import { harnessStep } from './blueprintHarness';
import { drawLine, lineStep } from './loadBearingLine';
import { mirrorStep } from './mirrorClause';
import { secondTakeStep } from './secondTake';
import { sectorRelicsAtStepEnd } from './sector';
import { noteWeaponHit } from './sector/notes';
import { skillRelicStep } from './skillRelics';
import { sodiumStep } from './sodiumOverdrive';
import { chargeFromShot } from './staticDebt';
import { tradeoffsAfterPlayer, tradeoffsAtStepEnd } from './tradeoffs';

export { harnessBlocks } from './blueprintHarness';
export { columnStops } from './sector/bleach';
export { bounceShot } from './sector/gallery';

/** After the player moved, attacked and cast, before the enemies act. */
export function relicsAfterPlayer(sim: SimInternal, loadout: SkillLoadoutState): void {
  if (!sim.player) return;
  tradeoffsAfterPlayer(sim);
  mirrorStep(sim);
  blotTreadsStep(sim);
  skillRelicStep(sim, loadout);
}

/** After all movement and damage of the step. */
export function relicsAtStepEnd(sim: SimInternal): void {
  if (!sim.player) return;
  lineStep(sim);
  secondTakeStep(sim);
  sodiumStep(sim);
  harnessStep(sim);
  sectorRelicsAtStepEnd(sim);
  tradeoffsAtStepEnd(sim);
}

/** A projectile of the player hit an enemy at `at`. */
export function relicShotHit(
  sim: SimInternal,
  target: Entity,
  kind: string,
  at: { x: number; z: number },
  crit?: boolean,
): void {
  noteWeaponHit(sim, target, at);
  if (kind === 'round' && sim.p.effects.has('load_bearing_line')) {
    const isCrit =
      crit ??
      (() => {
        const hit = sim.events.findLast((ev) => ev.type === 'hit' && ev.target === (target as number));
        return hit?.type === 'hit' && hit.crit;
      })();
    if (isCrit) drawLine(sim, at.x, at.z);
  }
  chargeFromShot(sim, target);
}
