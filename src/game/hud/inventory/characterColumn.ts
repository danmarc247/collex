/**
 * K-04 on the left, and `build`: level and XP, chassis profile, core stats and the detailed stats drawer. The sheet may
 * move `build` below the gear, where wide screens have room; the figure then takes the whole column.
 */

import { fmt1, formatChassisProfileLabel, xpProgress } from '../character/characterMath';
import type { deriveModel } from '../character/model';
import { h, setAttr, setHidden, setText } from '../dom';
import { createLiveValue } from '../menuMotion';
import { createRollingText } from '../rollingText';
import type { HudState } from '../state';
import { WITHOUT_AILMENTS, weaponAilmentText } from '../targetAilments';
import type { Ui } from '../ui';
import { hitNote, hitText } from './comparison';
import { createRigFallbackSilhouette } from './rigFallback';

function createStatTile(label: string, testid: string) {
  const val = h('span', { class: 'ucs-stat-value', 'data-testid': testid, text: '0' });
  const el = h('div', { class: 'ucs-stat-tile' }, h('span', { class: 'ucs-stat-label', text: label }), val);
  return { el, live: createLiveValue(val, el) };
}

function createDetailRow(label: string, testid: string): { el: HTMLElement; val: HTMLElement } {
  const val = h('span', { class: 'ucs-detail-val', 'data-testid': testid, text: '—' });
  const el = h('div', { class: 'ucs-detail-row' }, h('span', { class: 'ucs-detail-key', text: label }), val);
  return { el, val };
}

export type CharacterColumn = ReturnType<typeof createCharacterColumn>;

export function createCharacterColumn(ui: Ui) {
  const rigMetaEl = h('span', {
    class: 'cs-code inv-rig-meta',
    'data-testid': 'inv-rig-meta',
    text: 'UNARMED · 0/6',
  });
  const rigFallbackStatus = h('span', {
    class: 'inv-rig-fallback-status',
    text: '2D SILHOUETTE · READY',
  });
  const rigFallback = h(
    'div',
    { class: 'inv-rig-fallback', 'data-testid': 'rig-viewport-fallback' },
    createRigFallbackSilhouette(),
    h(
      'div',
      { class: 'inv-rig-fallback-badge' },
      h('span', { class: 'inv-rig-fallback-title', text: 'K-04 CHASSIS' }),
      rigFallbackStatus,
    ),
  );
  const rigBox = h(
    'div',
    { class: 'inv-rig-preview', 'data-testid': 'inv-rig-preview' },
    h('div', { class: 'inv-rig-head' }, h('span', { class: 'cs-h', text: 'UNIT K-04' }), rigMetaEl),
    rigFallback,
  );

  const levelEl = h('span', { class: 'ucs-level', 'data-testid': 'ucs-level', text: 'UNIT LV 1' });
  const xpTextEl = h('span', { class: 'ucs-xp-text', 'data-testid': 'ucs-xp-text', text: '0 / 100 XP' });
  const xpFillEl = h('div', { class: 'ucs-xp-fill' });
  const xpBarEl = h(
    'div',
    {
      class: 'ucs-xp-track',
      'aria-label': 'Experience points',
      'data-testid': 'ucs-xp-bar',
      role: 'progressbar',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': '0',
    },
    xpFillEl,
  );
  const chassisBadgeEl = h('p', {
    class: 'ucs-chassis-badge',
    'data-testid': 'ucs-chassis-profile',
    text: `CHASSIS PROFILE: ${formatChassisProfileLabel()}`,
  });
  const progressionBox = h(
    'div',
    { class: 'ucs-progression' },
    h('div', { class: 'ucs-level-row' }, levelEl, xpTextEl),
    xpBarEl,
    chassisBadgeEl,
  );

  const coreIntegrity = createStatTile('INTEGRITY', 'ucs-stat-integrity');
  const coreStamina = createStatTile('STAMINA', 'ucs-stat-stamina');
  const coreExpectedHit = createStatTile('AVG HIT', 'ucs-stat-hit');
  const coreArmor = createStatTile('ARMOR', 'ucs-stat-armor');
  const coreStatsGrid = h(
    'div',
    { class: 'ucs-core-stats' },
    coreIntegrity.el,
    coreStamina.el,
    coreExpectedHit.el,
    coreArmor.el,
  );

  let detailedOpen = false;
  const detailedDps = createDetailRow('DPS', 'ucs-detail-dps');
  const damageNote = h('p', { class: 'ucs-damage-note', 'data-testid': 'ucs-damage-note' });
  const detailedCrit = createDetailRow('CRIT', 'ucs-detail-crit');
  const detailedArmor = createDetailRow('ARMOR / MIT', 'ucs-detail-armor');
  const detailedResist = createDetailRow('RESISTANCES', 'ucs-detail-resist');
  const detailedMove = createDetailRow('MOVE SPEED', 'ucs-detail-move');
  const detailedEntropy = createDetailRow('ENTROPY', 'ucs-detail-entropy');
  const detailedDrawer = h(
    'div',
    {
      id: 'ucs-detailed-stats',
      class: 'ucs-detailed-drawer',
      'data-testid': 'detailed-stats-drawer',
      role: 'region',
      'aria-label': 'Detailed combat telemetry',
      hidden: true,
    },
    detailedDps.el,
    damageNote,
    detailedCrit.el,
    detailedArmor.el,
    detailedResist.el,
    detailedMove.el,
    detailedEntropy.el,
  );
  const detailedToggleBtn = ui.button(
    'DETAILED STATS ▸',
    () => {
      detailedOpen = !detailedOpen;
      setAttr(detailedToggleBtn, 'aria-expanded', String(detailedOpen));
      setText(detailedToggleBtn, detailedOpen ? 'DETAILED STATS ▾' : 'DETAILED STATS ▸');
      setHidden(detailedDrawer, !detailedOpen);
    },
    {
      key: 'ucs:detailed-stats',
      testid: 'detailed-stats-toggle',
      cls: 'ucs-drawer-toggle',
      sound: 'tab',
    },
  );
  setAttr(detailedToggleBtn, 'aria-expanded', 'false');
  setAttr(detailedToggleBtn, 'aria-controls', 'ucs-detailed-stats');

  const extDrawerHost = h('div', { class: 'ucs-ext-drawers', 'data-testid': 'sheet-ext-drawers' });

  const build = h(
    'div',
    { class: 'ucs-build', 'data-testid': 'ucs-build', role: 'group', 'aria-label': 'Level & Stats' },
    progressionBox,
    coreStatsGrid,
    detailedToggleBtn,
    detailedDrawer,
    extDrawerHost,
  );

  const leftCol = h(
    'section',
    { class: 'inv-col-character', 'data-testid': 'inv-col-character', 'aria-label': 'Character & Stats' },
    h(
      'header',
      { class: 'ucs-col-head' },
      h('h3', { class: 'ucs-col-title', text: 'CHARACTER' }),
      h('span', { class: 'ucs-col-code', text: 'K-04' }),
    ),
    rigBox,
    build,
  );

  const xpRoll = createRollingText(xpTextEl);

  return {
    el: leftCol,
    build,
    detailedDrawer,
    rigBox,
    rigMetaEl,
    rigFallback,
    rigFallbackStatus,
    extDrawerHost,
    update(s: HudState, m: ReturnType<typeof deriveModel>): void {
      const { pct: xpPct, atCap } = xpProgress(m.info.level, m.info.xp, m.info.xpNext);
      setText(levelEl, `UNIT LV ${m.info.level}`);
      xpRoll.set(Math.floor(m.info.xp), (v) =>
        atCap ? 'MAX' : `${Math.floor(v)} / ${Math.round(m.info.xpNext)} XP`,
      );
      xpFillEl.style.width = `${xpPct}%`;
      setAttr(xpBarEl, 'aria-valuenow', String(xpPct));
      setHidden(chassisBadgeEl, (s.training ?? 30) < 20);
      setHidden(detailedToggleBtn, (s.training ?? 30) < 21);
      setHidden(detailedDrawer, !detailedOpen || (s.training ?? 30) < 21);
      setText(chassisBadgeEl, `CHASSIS PROFILE: ${formatChassisProfileLabel(m.info.chassisProfileId)}`);

      // Health changes by itself in play: only another maximum is a change of the build.
      coreIntegrity.live.set(`${Math.round(s.hp)} / ${Math.round(s.hpMax)}`, Math.round(s.hpMax));
      coreStamina.live.set(`${Math.round(s.energyMax)}`, Math.round(s.energyMax));
      const { averageHit, hitsPerAttack, dps, critChance, critMult } = m.numbers;
      coreExpectedHit.live.set(hitText(averageHit, hitsPerAttack), averageHit);
      setAttr(coreExpectedHit.el, 'title', `${hitNote(hitsPerAttack)} ${WITHOUT_AILMENTS}`);
      const armor = Math.round(m.stats.armor ?? 0);
      coreArmor.live.set(`${armor}`, armor);

      const mitPct = m.radar.build[3] ?? 0;
      const movePct = 100 + Math.round(m.stats.moveSpeedPct ?? 0);
      const burnStacks = s.ailments?.burn?.stacks ?? 0;
      const poisonStacks = s.ailments?.poison?.stacks ?? 0;
      const shockStacks = s.ailments?.shock?.stacks ?? 0;

      setText(detailedDps.val, `${fmt1(dps)} /s`);
      setText(damageNote, `${WITHOUT_AILMENTS} ${weaponAilmentText(m.numbers.weaponClass)}`.trim());
      setText(detailedCrit.val, `${Math.round(critChance * 100)}% · ×${critMult.toFixed(2)}`);
      setText(detailedArmor.val, `${Math.round(m.stats.armor ?? 0)} (${fmt1(mitPct)}%)`);
      setText(detailedResist.val, `MIT ${fmt1(mitPct)}% · B${burnStacks} P${poisonStacks} S${shockStacks}`);
      setText(detailedMove.val, `${movePct}%`);
      setText(detailedEntropy.val, `${Math.round(s.friction)}%`);
    },
  };
}
