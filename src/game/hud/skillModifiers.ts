/** The augmentation and modifier nodes of the skill inspector, from the registered providers. */
import { clear, h } from './dom';
import type { SkillAugmentationNode } from './skillProviderRegistry';

function modifierNode(node: SkillAugmentationNode): HTMLElement {
  return h(
    'div',
    {
      class: `slc-modifier-node ${node.active ? 'is-active' : 'is-inactive'}`,
      'data-modifier-id': node.id,
      'data-modifier-source': node.source,
      'data-modifier-active': node.active ? 'true' : 'false',
    },
    h(
      'div',
      { class: 'slc-modifier-top' },
      h('span', { text: `${node.name} [${node.source.toUpperCase()}]` }),
      h('span', { class: 'slc-badge', text: node.active ? 'ACTIVE' : (node.unlockHint ?? 'LOCKED') }),
    ),
    h('p', { class: 'slc-modifier-summary', text: node.summary }),
  );
}

export function renderSkillModifiers(list: HTMLElement, nodes: readonly SkillAugmentationNode[]): void {
  clear(list);
  if (nodes.length > 0) list.append(...nodes.map(modifierNode));
  else
    list.append(h('div', { class: 'slc-modifier-summary', text: 'No augmentation modifiers registered.' }));
}
