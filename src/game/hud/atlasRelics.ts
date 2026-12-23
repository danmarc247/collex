/** Only a defeated boss reveals its two relics. The roll belongs to the boss, not each item. */
import { DYNAMIC_RARITY_TIERS } from '../../sim/items/dynamicRarityScaling';
import {
  SIGNATURE_TIER,
  type SignatureRecord,
  signatureChance,
  signatureRelicsOf,
} from '../../sim/items/signatureDrops';
import { h } from './dom';

const unlock = DYNAMIC_RARITY_TIERS[SIGNATURE_TIER].unlockLevel;

export function atlasRelics(zone: string, record: SignatureRecord | undefined, level: number) {
  if (!record || record.kills < 1) return null;
  const relics = signatureRelicsOf(zone);
  if (!relics.length) return null;
  const chance = Math.round(signatureChance(record) * 100);
  return h(
    'div',
    { class: 'wm-relics', id: `wm-relics-${zone}`, 'data-testid': `wm-relics-${zone}` },
    h('strong', { text: `Signature relic · ${chance}%` }),
    level < unlock ? h('span', { text: `Drops from level ${unlock}` }) : null,
    ...relics.map(({ id, name }) =>
      h('span', { text: `${name} · ${record.found.includes(id) ? 'Found' : 'Not found'}` }),
    ),
  );
}
