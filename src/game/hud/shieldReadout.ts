/** Charge and time left of the heat shield, beside the heat meter. Only in a Zone of Sector II. */
import { h, setHidden, setText } from './dom';
import type { Sector2HazardHudState } from './state';
import { STR } from './strings';

type Shield = Pick<
  Sector2HazardHudState,
  'zoneId' | 'heatShieldTier' | 'heatShieldCharge' | 'heatShieldMaxCharge' | 'heatShieldRemainingTicks'
>;

export function createShieldReadout() {
  const el = h('span', { class: 'ad-supplies', 'data-testid': 'dock-shield', hidden: true });
  return {
    el,
    update(shield: Shield | null | undefined): void {
      // An empty shield still lowers the heat until its time is up.
      const active = shield && shield.zoneId !== 'hub_foundry' && shield.heatShieldTier > 0 ? shield : null;
      setHidden(el, !active);
      if (!active) return;
      const seconds = Math.ceil(active.heatShieldRemainingTicks / 60);
      const charge = Math.ceil(active.heatShieldCharge);
      setText(el, STR.outpost2.shield(charge, Math.ceil(active.heatShieldMaxCharge), seconds));
    },
  };
}
