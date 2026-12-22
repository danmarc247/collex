/** Card of one shift bounty and card of one Rare affix. */

import { TIER_NAMES, type Tier } from '../../../sim/items';
import type { BountyStatus, RareAffixIntel, ShiftBounty } from '../../../sim/systems/hubBounties';
import { h, setStyle } from '../dom';

const BOUNTY_STATUS_LABELS: Readonly<Record<BountyStatus, string>> = Object.freeze({
  active: 'ACTIVE',
  completed: 'COMPLETED',
  claimed: 'CLAIMED',
});

const TIER_ACCENT_HEX: Readonly<Record<Tier, string>> = Object.freeze({
  1: '#f5f5f7',
  2: '#4ade80',
  3: '#60a5fa',
  4: '#c084fc',
  5: '#fb923c',
  6: '#ff6b81',
});

export function renderBountyCard(bounty: ShiftBounty, onClaim: (bountyId: string) => void): HTMLElement {
  const safeTarget = Math.max(1, bounty.target);
  const safeProgress = Math.max(0, Math.min(safeTarget, bounty.progress));
  const pct = Math.max(0, Math.min(100, Math.round((safeProgress / safeTarget) * 100)));
  const statusLabel = BOUNTY_STATUS_LABELS[bounty.status];
  const tierName = TIER_NAMES[bounty.rewardTier] ?? `Tier ${bounty.rewardTier}`;
  const tierColor = TIER_ACCENT_HEX[bounty.rewardTier] ?? '#f5f5f7';

  const fillEl = h('div', {
    class: 'hub-bounty-progress-fill',
    'data-testid': `hub-bounty-progress-fill-${bounty.id}`,
  });
  setStyle(fillEl, 'width', `${pct}%`);

  const trackEl = h(
    'div',
    {
      class: 'hub-bounty-progress-track',
      'data-testid': `hub-bounty-progress-track-${bounty.id}`,
      role: 'progressbar',
      'aria-label': `${bounty.title} progress`,
      'aria-valuemin': 0,
      'aria-valuemax': safeTarget,
      'aria-valuenow': safeProgress,
    },
    fillEl,
  );

  const tierBadge = h('span', {
    class: 'hub-bounty-badge',
    'data-testid': `hub-bounty-reward-tier-${bounty.id}`,
    text: `T${bounty.rewardTier} ${tierName.toUpperCase()} · ${bounty.rewardSlot.toUpperCase()} LV.${bounty.rewardLevel}`,
  });
  setStyle(tierBadge, 'border-color', tierColor);
  setStyle(tierBadge, 'color', tierColor);

  const isClaimable = bounty.status === 'completed';
  const isClaimed = bounty.status === 'claimed';
  const claimBtn = h('button', {
    type: 'button',
    class: 'hub-bounty-claim-btn',
    'data-testid': `hub-bounty-claim-${bounty.id}`,
    'data-bounty-id': bounty.id,
    'data-focus-key': `claim:${bounty.id}`,
    'aria-label': isClaimable
      ? `Claim bounty ${bounty.title}`
      : isClaimed
        ? `Bounty ${bounty.title} claimed`
        : `Bounty ${bounty.title} in progress`,
    'aria-disabled': isClaimable ? 'false' : 'true',
    disabled: !isClaimable,
    text: isClaimed ? 'CLAIMED' : 'CLAIM',
  });
  claimBtn.disabled = !isClaimable;
  claimBtn.addEventListener('click', () => {
    if (!isClaimable) return;
    onClaim(bounty.id);
  });

  return h(
    'article',
    {
      class: 'hub-bounty-card',
      'data-testid': `hub-bounty-card-${bounty.id}`,
      'data-bounty-id': bounty.id,
      'data-status': bounty.status,
    },
    h(
      'div',
      { class: 'hub-bounty-card-top' },
      h('span', { class: 'hub-bounty-card-title', text: bounty.title }),
      h('span', {
        class: 'hub-bounty-status',
        'data-testid': `hub-bounty-status-${bounty.id}`,
        'data-status': bounty.status,
        text: statusLabel,
      }),
    ),
    h('p', { class: 'hub-bounty-desc', text: bounty.description }),
    h(
      'div',
      { class: 'hub-bounty-progress-row' },
      trackEl,
      h('span', {
        class: 'hub-bounty-progress-num',
        'data-testid': `hub-bounty-progress-num-${bounty.id}`,
        text: `${safeProgress} / ${safeTarget}`,
      }),
    ),
    h(
      'div',
      { class: 'hub-bounty-card-foot' },
      h(
        'div',
        { class: 'hub-bounty-rewards' },
        h('span', {
          class: 'hub-bounty-badge hub-bounty-badge-scrip',
          'data-testid': `hub-bounty-reward-scrip-${bounty.id}`,
          text: `+${bounty.rewardScrip} SCRIP`,
        }),
        tierBadge,
      ),
      claimBtn,
    ),
  );
}

export function renderAffixCard(affix: RareAffixIntel): HTMLElement {
  return h(
    'div',
    {
      class: 'hub-bounty-affix-card',
      'data-testid': `hub-bounty-affix-${affix.id}`,
      'data-affix-id': affix.id,
    },
    h(
      'div',
      { class: 'hub-bounty-affix-head' },
      h('span', { class: 'hub-bounty-affix-name', text: affix.name }),
      h('span', { class: 'hub-bounty-affix-tag', text: affix.threatTag }),
    ),
    h('p', { class: 'hub-bounty-affix-summary', text: affix.summary }),
    h('p', { class: 'hub-bounty-affix-counter', text: `COUNTER: ${affix.countermeasure}` }),
  );
}
