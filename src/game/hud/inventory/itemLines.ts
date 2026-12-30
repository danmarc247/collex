/** The text lines of an item, each affix with the lowest and highest value it can roll. */

import type { Item } from '../../../sim/items';
import { describeItem, isShielded } from '../../../sim/items/index';
import { isSkillId, skillWith } from '../../../sim/systems';
import { affixRange } from '../character/characterMath';
import { h } from '../dom';
import { fmtNum } from '../strings';
import { tierRole } from './tierRoleText';

export function itemLines(item: Item, training = 30): HTMLElement {
  const { lines, affixesFrom } = describeItem(item);
  const ul = h('ul', { class: 'tt-lines' });
  const role = tierRole(item);
  if (role && training >= 23)
    ul.append(
      h(
        'li',
        { class: 'tt-role', 'data-tier-role': item.tier },
        h('span', { class: 'ucs-cmp-tag', text: `${role.tag} · ` }),
        role.text,
      ),
    );
  for (const id of item.grantedSkills ?? []) {
    if (!isSkillId(id)) continue;
    const def = skillWith({ [item.kind]: item }, id);
    ul.append(
      h('li', {
        class: 'tt-active',
        text: `ACTIVE${item.reserveAction && training >= 2 ? ' · BIND IN SKILLS' : ''} · ${def.name} · ${def.energyCost} energy · ${def.cooldownSteps / 60}s`,
      }),
    );
  }
  const effectsFrom = affixesFrom + item.affixes.length;
  for (const text of lines.slice(effectsFrom, effectsFrom + item.effects.length)) {
    ul.append(h('li', { text: `PASSIVE · ${text}` }));
  }
  lines.forEach((text, i) => {
    const effect = i - effectsFrom;
    const passive = effect >= 0 && effect < item.effects.length;
    if (passive) return;
    const li = h('li', { text });
    const affix = item.affixes[i - affixesFrom];
    if (affix && training >= 21) {
      if (isShielded(item, i - affixesFrom)) li.append(h('span', { class: 'tt-range', text: ' PROTECTED' }));
      const range = affixRange(affix, item.level);
      if (item.tier === 6) li.append(h('span', { class: 'tt-range', text: ' FIXED' }));
      else if (range.known) {
        const shown = `${fmtNum(range.min)}–${fmtNum(range.max)}`;
        li.append(h('span', { class: 'tt-range', 'data-affix-range': affix.id, text: ` [${shown}]` }));
        // The same as a picture: how far the roll is from the lowest to the highest value.
        li.append(
          h('span', { class: 'tt-roll', 'aria-hidden': 'true', style: `--roll: ${range.t.toFixed(3)}` }),
        );
      }
    }
    ul.append(li);
  });
  return ul;
}
