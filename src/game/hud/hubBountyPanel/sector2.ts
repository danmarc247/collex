/** Sector 02 boards of Outpost II: zone deployment, and threats with exit clearance. */

import type { Outpost2ServiceHudStateContract, Sector2ZoneIdContract } from '../../../sim/content/contracts';
import { SECTOR_02_ZONE_DIRECTORY, SECTOR_02_ZONE_IDS } from '../../contracts/outpostSnapshots';
import { clear, h, setHidden, setText } from '../dom';

type Outpost2State = Outpost2ServiceHudStateContract | null | undefined;

function fillZones(
  s2ZonesListEl: HTMLElement,
  s2Cleared: ReadonlySet<string>,
  emitDeploySector2Zone: (zoneId: Sector2ZoneIdContract) => void,
): void {
  clear(s2ZonesListEl);
  for (const zoneId of SECTOR_02_ZONE_IDS) {
    const meta = SECTOR_02_ZONE_DIRECTORY[zoneId];
    const cleared = s2Cleared.has(zoneId);
    // The same order as at the gate: each zone opens when the one before it is clear.
    const previous = SECTOR_02_ZONE_IDS[SECTOR_02_ZONE_IDS.indexOf(zoneId) - 1];
    const unlocked = previous === undefined || s2Cleared.has(previous);
    const btn = h(
      'button',
      {
        type: 'button',
        class: 'hub-bounty-wing-btn',
        'data-testid': `hub-bounty-deploy-s2-${zoneId}`,
        'data-zone-id': zoneId,
        'data-cleared': cleared ? 'true' : 'false',
        'data-focus-key': `deploy-s2-${zoneId}`,
        'aria-disabled': unlocked ? 'false' : 'true',
      },
      h('span', { class: 'hub-bounty-wing-code', text: `${meta.code} · ${meta.label.toUpperCase()}` }),
      h('span', {
        class: 'hub-bounty-wing-status',
        text: cleared
          ? 'CLEARED // RE-DEPLOY'
          : unlocked
            ? 'READY // DEPLOY'
            : `LOCKED // CLEAR ${previous ? SECTOR_02_ZONE_DIRECTORY[previous].label : ''} FIRST`,
      }),
    );
    btn.addEventListener('click', () => {
      if (unlocked) emitDeploySector2Zone(zoneId);
    });
    s2ZonesListEl.append(btn);
  }
}

function fillThreats(
  s2BossListEl: HTMLElement,
  s2Cleared: ReadonlySet<string>,
  outpost2: Outpost2State,
): void {
  const exitsAuthorized = s2Cleared.size >= SECTOR_02_ZONE_IDS.length || Boolean(outpost2?.capstoneDefeated);
  clear(s2BossListEl);
  for (const zoneId of SECTOR_02_ZONE_IDS) {
    const meta = SECTOR_02_ZONE_DIRECTORY[zoneId];
    const cleared = s2Cleared.has(zoneId);
    s2BossListEl.append(
      h(
        'div',
        {
          class: 'hub-bounty-affix',
          'data-testid': `hub-bounty-s2-threat-${zoneId}`,
        },
        h('div', {
          class: 'hub-bounty-boss-phase-head',
          text: `${meta.code} // ${meta.bossName} [${cleared ? 'NEUTRALIZED' : 'ACTIVE'}]`,
        }),
        h('div', {
          class: 'hub-bounty-boss-phase-warn',
          text: `ZONE: ${meta.label} · HEAT SHIELD CALIBRATION RECOMMENDED`,
        }),
      ),
    );
  }
  s2BossListEl.append(
    h(
      'div',
      {
        class: 'hub-bounty-affix',
        'data-testid': 'hub-bounty-s2-threat-capstone',
      },
      h('div', {
        class: 'hub-bounty-boss-phase-head',
        text: `CAPSTONE // COBALT LEVIATHAN [${outpost2?.capstoneDefeated ? 'NEUTRALIZED' : 'ACTIVE THREAT'}]`,
      }),
      h('div', {
        class: 'hub-bounty-boss-phase-warn',
        text: `EXIT CLEARANCE: ${exitsAuthorized ? 'AUTHORIZED BY LUDO FENNIMORE' : 'CLEAR ALL 3 FOUNDRY ZONES'}`,
      }),
    ),
  );
}

export function createSector2Sections(emitDeploySector2Zone: (zoneId: Sector2ZoneIdContract) => void) {
  const s2ZonesSummaryEl = h('span', {
    class: 'hub-bounty-section-sub',
    'data-testid': 'hub-bounty-s2-summary',
    text: '0 / 3 CLEARED',
  });
  const s2ZonesListEl = h('div', {
    class: 'hub-bounty-wings-grid',
    'data-testid': 'hub-bounty-s2-zones',
  });
  const s2DispatchSectionEl = h(
    'section',
    {
      class: 'hub-bounty-section',
      'data-testid': 'hub-bounty-s2-dispatch-section',
      'aria-label': 'Sector 2 Foundry Zone Deployment',
      hidden: true,
    },
    h(
      'div',
      { class: 'hub-bounty-section-head' },
      h('h3', { class: 'hub-bounty-section-title', text: 'SECTOR 02 // FOUNDRY ZONE DISPATCH' }),
      s2ZonesSummaryEl,
    ),
    s2ZonesListEl,
  );
  setHidden(s2DispatchSectionEl, true);

  const s2DossierSummaryEl = h('span', {
    class: 'hub-bounty-section-sub',
    'data-testid': 'hub-bounty-s2-standing',
    text: 'STANDING T0 · RESTOCK T1',
  });
  const s2BossListEl = h('div', {
    class: 'hub-bounty-list',
    'data-testid': 'hub-bounty-s2-dossier',
  });
  const s2DossierSectionEl = h(
    'section',
    {
      class: 'hub-bounty-section',
      'data-testid': 'hub-bounty-s2-dossier-section',
      'aria-label': 'Sector 2 Foundry Threat Dossier',
      hidden: true,
    },
    h(
      'div',
      { class: 'hub-bounty-section-head' },
      h('h3', { class: 'hub-bounty-section-title', text: 'SECTOR 02 // THREAT & CLEARANCE DOSSIER' }),
      s2DossierSummaryEl,
    ),
    s2BossListEl,
  );
  setHidden(s2DossierSectionEl, true);
  return {
    dispatchEl: s2DispatchSectionEl,
    dossierEl: s2DossierSectionEl,
    setShown(on: boolean): void {
      setHidden(s2DispatchSectionEl, !on);
      setHidden(s2DossierSectionEl, !on);
    },
    update(outpost2: Outpost2State): void {
      const s2Cleared = new Set<string>(
        SECTOR_02_ZONE_IDS.filter((id) => outpost2?.zoneClearances?.[id] === 'cleared'),
      );
      setText(s2ZonesSummaryEl, `${s2Cleared.size} / ${SECTOR_02_ZONE_IDS.length} CLEARED`);
      setText(
        s2DossierSummaryEl,
        outpost2
          ? `STANDING T${outpost2.standingTier} (${outpost2.standingPoints} PTS) · RESTOCK T${outpost2.restockTier}`
          : 'STANDING T1 · RESTOCK T1',
      );
      fillZones(s2ZonesListEl, s2Cleared, emitDeploySector2Zone);
      fillThreats(s2BossListEl, s2Cleared, outpost2);
    },
  };
}
