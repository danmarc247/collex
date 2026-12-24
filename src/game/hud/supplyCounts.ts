/** Coolant vials and traction cleats the hero carries, beside the heat meter. Only in a Zone of Sector II. */
import { h, setHidden, setText } from './dom';
import type { Sector2HazardHudState } from './state';
import { STR } from './strings';

type Supplies = Pick<Sector2HazardHudState, 'zoneId' | 'coolantVials' | 'cleatPairs' | 'cleatSteps'>;

export function createSupplyCounts() {
  const el = h('span', { class: 'ad-supplies', 'data-testid': 'dock-supplies', hidden: true });
  return {
    el,
    update(carried: Supplies | null | undefined): void {
      const words = STR.outpost2;
      const parts: string[] = [];
      if (carried && carried.zoneId !== 'hub_foundry') {
        if (carried.coolantVials > 0) parts.push(words.vials(carried.coolantVials));
        if (carried.cleatPairs > 0) parts.push(words.cleats(carried.cleatPairs));
        if (carried.cleatSteps > 0) parts.push(words.cleatsWorn(Math.ceil(carried.cleatSteps / 60)));
      }
      setHidden(el, parts.length === 0);
      setText(el, parts.join(' · '));
    },
  };
}
