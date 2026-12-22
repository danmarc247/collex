/** Shift bounties of Outpost-04: one card each, and how many can be claimed now. */

import type { HubBountiesState } from '../../../sim/systems/hubBounties';
import { clear, h, setText } from '../dom';
import { renderBountyCard } from './cards';

export function createBountiesSection(emitClaim: (bountyId: string) => void) {
  const bountyCountEl = h('span', {
    class: 'hub-bounty-section-sub',
    'data-testid': 'hub-bounty-count',
  });
  const bountyListEl = h('div', {
    class: 'hub-bounty-list',
    'data-testid': 'hub-bounty-list',
  });
  const bountiesSectionEl = h(
    'section',
    {
      class: 'hub-bounty-section',
      'data-testid': 'hub-bounty-list-section',
      'aria-label': 'Active Shift Bounties',
    },
    h(
      'div',
      { class: 'hub-bounty-section-head' },
      h('h3', { class: 'hub-bounty-section-title', text: 'ACTIVE SHIFT BOUNTIES' }),
      bountyCountEl,
    ),
    bountyListEl,
  );
  return {
    el: bountiesSectionEl,
    update(state: HubBountiesState | null | undefined): void {
      clear(bountyListEl);
      const bounties = state?.bounties ?? [];
      const readyCount = bounties.filter((b) => b.status === 'completed').length;
      setText(bountyCountEl, `${readyCount} / ${bounties.length} READY`);
      if (bounties.length === 0) {
        bountyListEl.append(
          h('div', { class: 'hub-bounty-empty', text: 'No active shift bounties issued.' }),
        );
      } else {
        for (const bounty of bounties) {
          bountyListEl.append(renderBountyCard(bounty, emitClaim));
        }
      }
    },
  };
}
