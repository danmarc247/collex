/** Sector 01 threat dossier: rarity ceiling, active Rare affixes and the capstone boss. */

import { TIER_NAMES } from '../../../sim/items';
import type { Sector1ThreatDossier } from '../../../sim/systems/hubBounties';
import { clear, h, setText, toggleClass } from '../dom';
import { renderAffixCard } from './cards';

function fillBossBox(bossBoxEl: HTMLElement, capstoneBoss: Sector1ThreatDossier['capstoneBoss']): void {
  const bossStatusEl = h('span', {
    class: `hub-bounty-boss-status ${capstoneBoss.defeated ? 'is-defeated' : ''}`.trim(),
    'data-testid': 'hub-bounty-boss-status',
    text: capstoneBoss.defeated ? 'DEFEATED' : 'ACTIVE THREAT',
  });
  toggleClass(bossStatusEl, 'is-defeated', capstoneBoss.defeated);

  const phasesContainer = h('div', {
    class: 'hub-bounty-boss-phases',
    'data-testid': 'hub-bounty-boss-phases',
  });
  for (const phase of capstoneBoss.phaseWarnings) {
    phasesContainer.append(
      h(
        'div',
        {
          class: 'hub-bounty-boss-phase',
          'data-testid': `hub-bounty-boss-phase-${phase.phase}`,
        },
        h('div', {
          class: 'hub-bounty-boss-phase-head',
          text: `PHASE ${phase.phase} (${phase.hpRange}) // ${phase.title}`,
        }),
        h('p', { class: 'hub-bounty-boss-phase-warn', text: phase.warning }),
      ),
    );
  }

  const rewardTierName =
    TIER_NAMES[capstoneBoss.guaranteedRewardTier] ?? `Tier ${capstoneBoss.guaranteedRewardTier}`;
  bossBoxEl.append(
    h(
      'div',
      { class: 'hub-bounty-boss-head' },
      h('span', {
        class: 'hub-bounty-silhouette',
        'data-testid': 'hub-bounty-boss-silhouette',
        'data-silhouette': capstoneBoss.silhouetteId,
        role: 'img',
        'aria-label': `${capstoneBoss.title} tactical silhouette`,
      }),
      h('span', {
        class: 'hub-bounty-boss-name',
        'data-testid': 'hub-bounty-boss-name',
        text: capstoneBoss.title,
      }),
      bossStatusEl,
    ),
    h('div', {
      class: 'hub-bounty-boss-meta',
      text: `${capstoneBoss.subtitle} · WING ${capstoneBoss.arenaWing} (${capstoneBoss.arenaName}) · DROP: TIER ${capstoneBoss.guaranteedRewardTier} ${rewardTierName.toUpperCase()}`,
    }),
    phasesContainer,
    h('p', { class: 'hub-bounty-boss-note', text: capstoneBoss.tacticalNote }),
  );
}

export function createSector1DossierSection() {
  const dossierHeaderSubEl = h('span', {
    class: 'hub-bounty-section-sub',
    'data-testid': 'hub-bounty-dossier-sector',
    text: 'CORRODED NOIR',
  });
  const rarityCeilingEl = h('div', {
    class: 'hub-bounty-rarity-ceiling',
    'data-testid': 'hub-bounty-rarity-ceiling',
  });
  const rarityMilestoneEl = h('p', {
    class: 'hub-bounty-rarity-milestone',
    'data-testid': 'hub-bounty-rarity-milestone',
  });
  const rarityBoxEl = h(
    'div',
    { class: 'hub-bounty-rarity-box', 'data-testid': 'hub-bounty-rarity' },
    rarityCeilingEl,
    rarityMilestoneEl,
  );

  const affixesListEl = h('div', {
    class: 'hub-bounty-affixes',
    'data-testid': 'hub-bounty-affixes',
  });

  const bossBoxEl = h('div', {
    class: 'hub-bounty-boss-box',
    'data-testid': 'hub-bounty-boss',
  });

  const dossierSectionEl = h(
    'section',
    {
      class: 'hub-bounty-section',
      'data-testid': 'hub-bounty-dossier-section',
      'aria-label': 'Sector 01 Threat Dossier',
    },
    h(
      'div',
      { class: 'hub-bounty-section-head' },
      h('h3', { class: 'hub-bounty-section-title', text: 'SECTOR 01 // THREAT DOSSIER' }),
      dossierHeaderSubEl,
    ),
    rarityBoxEl,
    affixesListEl,
    bossBoxEl,
  );
  return {
    el: dossierSectionEl,
    update(resolvedDossier: Sector1ThreatDossier | null): void {
      clear(affixesListEl);
      clear(bossBoxEl);
      if (resolvedDossier) {
        setText(dossierHeaderSubEl, resolvedDossier.sectorLabel);

        const { rarityStatus, activeRareAffixes, capstoneBoss } = resolvedDossier;
        setText(
          rarityCeilingEl,
          `UNLOCK CEILING: TIER ${rarityStatus.unlockCeiling} (${rarityStatus.ceilingName.toUpperCase()})`,
        );
        setText(
          rarityMilestoneEl,
          rarityStatus.nextUnlockTier && rarityStatus.nextUnlockTierName
            ? `NEXT MILESTONE (TIER ${rarityStatus.nextUnlockTier} ${rarityStatus.nextUnlockTierName.toUpperCase()}): ${rarityStatus.nextMilestone}`
            : `NEXT MILESTONE: ${rarityStatus.nextMilestone}`,
        );

        if (activeRareAffixes.length === 0) {
          affixesListEl.append(
            h('div', { class: 'hub-bounty-empty', text: 'No active Rare enemy affixes detected.' }),
          );
        } else {
          for (const affix of activeRareAffixes) {
            affixesListEl.append(renderAffixCard(affix));
          }
        }
        fillBossBox(bossBoxEl, capstoneBoss);
      } else {
        setText(dossierHeaderSubEl, 'DOSSIER UNAVAILABLE');
        setText(rarityCeilingEl, 'UNLOCK CEILING: UNKNOWN');
        setText(rarityMilestoneEl, 'NEXT MILESTONE: Connect to Outpost-04 telemetry.');
        affixesListEl.append(
          h('div', { class: 'hub-bounty-empty', text: 'Sector 01 threat dossier unavailable.' }),
        );
      }
    },
  };
}
