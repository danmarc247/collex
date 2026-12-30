/** Clearance gauge: progress bar, remaining enemies, straggler, boss summon and exit badges. */

import { BOSS_SUMMON_ALERT_TEXT, SECTOR_CLEARANCE_STEP_SECONDS } from '../../../sim/systems';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from '../dom';
import { detachNode } from '../scopedStyle';
import { SILENT_REVEAL } from '../wordReveal';
import { createFloorDescent } from './floorDescent';
import { clampPct, sanitizeCount } from './numbers';
import { applyVisible, cleanupScopedStyleIfUnused, mountClearanceStyle } from './styleNode';
import type { SectorClearanceHud, SectorClearanceHudInput } from './types';

const STRAGGLER_BADGE_TEXT = 'CLEANUP PHASE — PINGING STRAGGLERS';
const EXIT_UNLOCKED_TEXT = 'EXIT GATE UNLOCKED';

/**
 * Creates the top-center Sector Clearance Gauge HUD widget and attaches it to `root`.
 * Yields cleanly to `bossHud.ts` while `bossState === 'boss_active'`.
 */
export function createSectorClearanceHud(
  root?: HTMLElement | null,
  reveal = SILENT_REVEAL,
): SectorClearanceHud {
  const injectedStyle = mountClearanceStyle(root);

  const floor = createFloorDescent((shown) =>
    setAttr(el, 'data-has-floor-descent', shown ? 'true' : 'false'),
  );

  const clearanceLabelEl = h('span', {
    class: 'sc-clearance-label',
    'data-testid': 'sector-clearance-label',
    text: 'CLEARANCE 0%',
  });
  const remainingEl = h('span', {
    class: 'sc-remaining-value',
    'data-testid': 'sector-clearance-remaining',
    text: 'REMAINING: 0',
  });
  const fillEl = h('div', {
    class: 'sc-fill',
    'data-testid': 'sector-clearance-fill',
  });
  const trackEl = h(
    'div',
    {
      class: 'sc-track',
      'data-testid': 'sector-clearance-track',
      role: 'progressbar',
      'aria-label': 'Sector clearance',
      'aria-valuemin': 0,
      'aria-valuemax': 100,
      'aria-valuenow': 0,
    },
    fillEl,
  );
  const barGroupEl = h(
    'div',
    {
      class: 'sc-bar-group',
      'data-testid': 'sector-clearance-bar-group',
    },
    h('div', { class: 'sc-bar-head' }, clearanceLabelEl, remainingEl),
    trackEl,
  );

  const stragglerBadgeEl = h('div', {
    class: 'sc-straggler-badge',
    'data-testid': 'sector-clearance-straggler-badge',
    hidden: true,
    text: STRAGGLER_BADGE_TEXT,
  });

  const telegraphTextEl = h('span', {
    class: 'sc-telegraph-text',
    'data-testid': 'sector-clearance-telegraph-text',
    text: BOSS_SUMMON_ALERT_TEXT,
  });
  const telegraphCountdownEl = h('span', {
    class: 'sc-telegraph-countdown',
    'data-testid': 'sector-clearance-telegraph-countdown',
    // Inside an alert: each new value would be read out again.
    'aria-hidden': 'true',
    text: '2.0S',
  });
  const telegraphBannerEl = h(
    'div',
    {
      class: 'sc-telegraph-banner',
      'data-testid': 'sector-clearance-telegraph-banner',
      role: 'alert',
      hidden: true,
    },
    telegraphTextEl,
    telegraphCountdownEl,
  );

  const exitBadgeEl = h('div', {
    class: 'sc-exit-badge',
    'data-testid': 'sector-clearance-exit-badge',
    hidden: true,
    text: EXIT_UNLOCKED_TEXT,
  });

  const el = h(
    'div',
    {
      class: 'sector-clearance-hud',
      'data-testid': 'sector-clearance-hud',
      'data-visible': 'false',
      'data-boss-state': 'dormant',
      'data-yielded': 'false',
      'data-has-floor-descent': 'false',
      role: 'region',
      'aria-label': 'Sector clearance status',
      'aria-hidden': 'true',
      hidden: true,
    },
    floor.el,
    barGroupEl,
    h('div', { class: 'sc-badges' }, stragglerBadgeEl, telegraphBannerEl, exitBadgeEl),
  );

  setStyle(el, 'display', 'none');
  if (root) root.append(el);

  let disposed = false;

  function setVisible(on: boolean): void {
    if (disposed) return;
    applyVisible(el, Boolean(on));
  }

  function update(snap: SectorClearanceHudInput | null | undefined): void {
    if (disposed) return;
    if (!snap) {
      floor.apply(undefined, true);
      setAttr(el, 'data-yielded', 'false');
      setVisible(false);
      return;
    }

    const yieldedToBossHud = snap.bossState === 'boss_active';
    setAttr(el, 'data-boss-state', snap.bossState);
    setAttr(el, 'data-mode', snap.hudMode);
    setAttr(el, 'data-yielded', yieldedToBossHud ? 'true' : 'false');

    if (yieldedToBossHud) {
      floor.apply(snap.floorDescent, true);
      setHidden(barGroupEl, true);
      setHidden(stragglerBadgeEl, true);
      setHidden(telegraphBannerEl, true);
      setHidden(exitBadgeEl, true);
      toggleClass(el, 'is-cleanup', false);
      toggleClass(el, 'is-telegraphing', false);
      toggleClass(el, 'is-exit-unlocked', false);
      setVisible(false);
      return;
    }

    setVisible(true);
    floor.apply(snap.floorDescent, false);
    setHidden(barGroupEl, false);

    const pct = clampPct(snap.clearancePct);
    const remaining = sanitizeCount(snap.remainingHostiles);
    const label =
      typeof snap.clearanceLabel === 'string' && snap.clearanceLabel.trim().length > 0
        ? snap.clearanceLabel
        : `CLEARANCE ${Math.round(pct)}%`;

    setText(clearanceLabelEl, label);
    setText(remainingEl, `REMAINING: ${remaining}`);
    setStyle(fillEl, 'width', `${pct}%`);
    setAttr(trackEl, 'aria-valuenow', String(pct));
    setAttr(trackEl, 'data-percent', String(pct));

    const cleanupOn = Boolean(snap.stragglerPingsActive);
    setHidden(stragglerBadgeEl, !cleanupOn);
    setAttr(stragglerBadgeEl, 'data-straggler-count', String(snap.stragglerPings.length));
    toggleClass(el, 'is-cleanup', cleanupOn);

    const telegraphOn = snap.bossState === 'telegraphing';
    const announced = telegraphOn && telegraphBannerEl.hidden;
    setHidden(telegraphBannerEl, !telegraphOn);
    toggleClass(el, 'is-telegraphing', telegraphOn);
    if (telegraphOn) {
      const steps = sanitizeCount(snap.bossSummonTelegraph);
      const seconds = (steps * SECTOR_CLEARANCE_STEP_SECONDS).toFixed(1);
      setText(telegraphTextEl, snap.telegraphAlert ?? BOSS_SUMMON_ALERT_TEXT);
      if (announced) reveal.say(telegraphTextEl);
      setText(telegraphCountdownEl, `${seconds}S`);
      setAttr(telegraphCountdownEl, 'data-steps', String(steps));
    }

    const exitUnlockedOn = Boolean(snap.exitGateUnlocked);
    const badgeOn = exitUnlockedOn && !floor.saysGateOpen();
    const opened = badgeOn && exitBadgeEl.hidden;
    setHidden(exitBadgeEl, !badgeOn);
    if (opened) reveal.say(exitBadgeEl);
    toggleClass(el, 'is-exit-unlocked', exitUnlockedOn);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    detachNode(el);
    cleanupScopedStyleIfUnused(injectedStyle, root);
  }

  return { el, update, setVisible, dispose };
}
