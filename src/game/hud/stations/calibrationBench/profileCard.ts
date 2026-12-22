/** One chassis profile as a card: bonuses at the current level and the keystone. */

import {
  CHASSIS_ENDGAME_STAGE_LEVEL,
  CHASSIS_MID_STAGE_LEVEL,
  CHASSIS_PROFILES,
  type ChassisProfileId,
  computeChassisProfileModifiers,
} from '../../../../sim/systems/chassisProfiles';
import { h, setAttr, setStyle, setText, toggleClass } from '../../dom';
import { formatStatsSummary, tierLabelForStage } from './bonusText';

export interface ProfileCardRefs {
  readonly profileId: ChassisProfileId;
  readonly cardBtn: HTMLButtonElement;
  readonly stateBadge: HTMLElement;
  readonly tierLabelEl: HTMLElement;
  readonly currentStatsEl: HTMLElement;
  readonly activePerkTitleEl: HTMLElement;
  readonly activePerkDescEl: HTMLElement;
  readonly keystoneBoxEl: HTMLElement;
  readonly keystoneKickerEl: HTMLElement;
  readonly keystoneNameEl: HTMLElement;
  readonly keystoneStatsEl: HTMLElement;
  readonly keystoneDescEl: HTMLElement;
}

export function createProfileCard(profileId: ChassisProfileId): ProfileCardRefs {
  const def = CHASSIS_PROFILES[profileId];

  const stateBadge = h('span', {
    class: 'cbp-card-badge',
    'data-testid': `calibration-profile-badge-${profileId}`,
    text: 'AVAILABLE',
  });
  const tierLabelEl = h('span', {
    class: 'cbp-block-label',
    'data-testid': `calibration-profile-tier-${profileId}`,
    text: 'EARLY TIER (LV 1-5)',
  });
  const currentStatsEl = h('div', {
    class: 'cbp-stats-line',
    'data-testid': `calibration-profile-stats-${profileId}`,
    text: formatStatsSummary(def.earlyBonus.stats),
  });
  const activePerkTitleEl = h('div', {
    class: 'cbp-perk-title',
    text: def.earlyBonus.label,
  });
  const activePerkDescEl = h('p', {
    class: 'cbp-perk-desc',
    text: def.earlyBonus.description,
  });

  const keystoneKickerEl = h('span', {
    class: 'cbp-keystone-kicker',
    text: `LV ${CHASSIS_ENDGAME_STAGE_LEVEL}+ KEYSTONE PREVIEW`,
  });
  const keystoneNameEl = h('div', {
    class: 'cbp-perk-title',
    text: def.endgameKeystone.name,
  });
  const keystoneStatsEl = h('div', {
    class: 'cbp-stats-line',
    text: formatStatsSummary(def.endgameKeystone.stats),
  });
  const keystoneDescEl = h('p', {
    class: 'cbp-perk-desc',
    text: def.endgameKeystone.description,
  });
  const keystoneBoxEl = h(
    'div',
    {
      class: 'cbp-keystone-block',
      'data-testid': `calibration-keystone-${profileId}`,
    },
    h('div', { class: 'cbp-keystone-head' }, keystoneKickerEl),
    keystoneNameEl,
    keystoneStatsEl,
    keystoneDescEl,
  );

  const cardBtn = h(
    'button',
    {
      type: 'button',
      class: 'cbp-card',
      'data-testid': `calibration-profile-${profileId}`,
      'data-profile-id': profileId,
      'data-active': 'false',
      'data-selected': 'false',
      'aria-pressed': 'false',
    },
    h('div', { class: 'cbp-card-head' }, h('span', { class: 'cbp-card-name', text: def.name }), stateBadge),
    h('p', { class: 'cbp-tagline', text: def.tagline }),
    h(
      'div',
      {
        class: 'cbp-block',
        'data-testid': `calibration-current-bonuses-${profileId}`,
      },
      tierLabelEl,
      currentStatsEl,
      activePerkTitleEl,
      activePerkDescEl,
    ),
    keystoneBoxEl,
  );
  setStyle(cardBtn, 'border-top-color', def.accentHex);

  return {
    profileId,
    cardBtn,
    stateBadge,
    tierLabelEl,
    currentStatsEl,
    activePerkTitleEl,
    activePerkDescEl,
    keystoneBoxEl,
    keystoneKickerEl,
    keystoneNameEl,
    keystoneStatsEl,
    keystoneDescEl,
  };
}

export function updateProfileCard(
  card: ProfileCardRefs,
  unitLevel: number,
  activeProfileId: ChassisProfileId,
  selectedProfileId: ChassisProfileId,
): void {
  const def = CHASSIS_PROFILES[card.profileId];
  const mods = computeChassisProfileModifiers(card.profileId, unitLevel);
  const isActive = card.profileId === activeProfileId;
  const isSelected = card.profileId === selectedProfileId;

  toggleClass(card.cardBtn, 'is-active', isActive);
  toggleClass(card.cardBtn, 'is-selected', isSelected);
  setAttr(card.cardBtn, 'data-active', isActive ? 'true' : 'false');
  setAttr(card.cardBtn, 'data-selected', isSelected ? 'true' : 'false');
  setAttr(card.cardBtn, 'aria-pressed', isSelected ? 'true' : 'false');

  if (isActive && isSelected) setText(card.stateBadge, 'ACTIVE · SELECTED');
  else if (isActive) setText(card.stateBadge, 'ACTIVE');
  else if (isSelected) setText(card.stateBadge, 'SELECTED');
  else setText(card.stateBadge, 'AVAILABLE');

  setText(card.tierLabelEl, `CURRENT BONUSES · ${tierLabelForStage(mods.stage)}`);
  setText(card.currentStatsEl, formatStatsSummary(mods.stats));

  if (mods.midPerkUnlocked) {
    setText(card.activePerkTitleEl, `${def.earlyBonus.label} + ${def.midPerk.name} (ACTIVE)`);
    setText(card.activePerkDescEl, def.midPerk.description);
  } else {
    setText(
      card.activePerkTitleEl,
      `${def.earlyBonus.label} · LV ${CHASSIS_MID_STAGE_LEVEL} UNLOCKS ${def.midPerk.name.toUpperCase()}`,
    );
    setText(card.activePerkDescEl, def.earlyBonus.description);
  }

  toggleClass(card.keystoneBoxEl, 'is-unlocked', mods.endgameKeystoneUnlocked);
  setAttr(card.keystoneBoxEl, 'data-unlocked', mods.endgameKeystoneUnlocked ? 'true' : 'false');
  setText(
    card.keystoneKickerEl,
    mods.endgameKeystoneUnlocked
      ? `LV ${CHASSIS_ENDGAME_STAGE_LEVEL}+ KEYSTONE · UNLOCKED`
      : `LV ${CHASSIS_ENDGAME_STAGE_LEVEL}+ KEYSTONE PREVIEW`,
  );
  setText(card.keystoneNameEl, def.endgameKeystone.name);
  setText(card.keystoneStatsEl, formatStatsSummary(def.endgameKeystone.stats));
  setText(card.keystoneDescEl, def.endgameKeystone.description);
}
