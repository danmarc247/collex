/** Only effects currently acting on the player occupy the lower left corner. */

import {
  AILMENT_DEFS,
  type AilmentId,
  type AilmentSnapshotEntry,
  type AilmentState,
  type AilmentsSnapshot,
  type PassiveSkillsState,
} from '../../sim/systems';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
import { createStatusAnnouncer } from './liveRegion';
import type { Sector2HazardHudState } from './state';
import {
  AILMENT_CHIP_LABELS,
  AILMENT_CHIP_ORDER,
  applyRootChrome,
  createStatusRows,
  PASSIVE_CHIP_ORDER,
} from './statusRows';
import * as vitals from './vitalReadouts';

export { AILMENT_CHIP_LABELS, AILMENT_CHIP_ORDER, PASSIVE_CHIP_ORDER } from './statusRows';
export type StatusAilmentsInput = AilmentsSnapshot | AilmentState | null | undefined;
export type StatusPassivesInput = PassiveSkillsState | null | undefined;

export interface StatusChipsOptions {
  readonly visible?: boolean;
}

export interface StatusChips {
  readonly el: HTMLElement;
  update(
    ailments: StatusAilmentsInput,
    passives: StatusPassivesInput,
    sector2?: Sector2HazardHudState | null,
    armorLossSteps?: number,
  ): void;
  setVisible(on: boolean): void;
  isVisible(): boolean;
  dispose(): void;
}

function readAilmentThreshold(entry: AilmentSnapshotEntry | AilmentState[AilmentId], id: AilmentId): number {
  return 'threshold' in entry &&
    typeof entry.threshold === 'number' &&
    Number.isFinite(entry.threshold) &&
    entry.threshold > 0
    ? entry.threshold
    : AILMENT_DEFS[id].threshold;
}

/** Creates a read-only Ailment & Survival Passive HUD Chips component. */
export function createStatusChips(options?: StatusChipsOptions): StatusChips {
  let visible = options?.visible ?? true;
  let disposed = false;

  const {
    ailmentsRow,
    motion,
    ailmentRefs,
    armorChip,
    passivesRow,
    passiveRefs,
    sector2Row,
    surgeChip,
    viscosityChip,
    landmarkChip,
    sector2Chips,
  } = createStatusRows();
  const announcedNames: string[] = [];

  const announcer = createStatusAnnouncer();

  const el = h(
    'section',
    {
      class: 'status-chips',
      role: 'region',
      'aria-label': 'Player ailments and survival passives',
      'data-testid': 'status-chips',
      'data-visible': visible ? 'true' : 'false',
      hidden: !visible,
    },
    ailmentsRow,
    passivesRow,
    sector2Row,
    announcer.el,
  );
  applyRootChrome(el);
  setHidden(el, !visible);

  const updateAilments = (ailments: StatusAilmentsInput, armorLossSteps: number): boolean => {
    let anyVisible = armorChip.update(armorLossSteps);
    let anyActive = false;

    for (const id of AILMENT_CHIP_ORDER) {
      const ref = ailmentRefs[id];
      const slot = ailments?.[id];

      const active = Boolean(slot?.active);
      const buildupVal = vitals.safeNonNeg(slot?.buildup);
      const threshold = slot ? readAilmentThreshold(slot, id) : AILMENT_DEFS[id].threshold;
      const buildupPct = vitals.clampPct((buildupVal / threshold) * 100);
      const stacksVal = active
        ? Math.min(AILMENT_DEFS[id].maxStacks, Math.floor(vitals.safeNonNeg(slot?.stacks)))
        : 0;
      const remainingSteps = active ? Math.floor(vitals.safeNonNeg(slot?.remainingSteps)) : 0;
      const immunitySteps = Math.floor(vitals.safeNonNeg(slot?.immunitySteps));
      const isImmune = immunitySteps > 0;
      const show = active;

      if (show) anyVisible = true;
      if (active) anyActive = true;

      motion.update(ref.root, active, vitals.AILMENT_ACCENT_COLOR[id]);
      setAttr(ref.root, 'aria-hidden', active ? 'false' : 'true');
      if (!active && !ref.root.hidden) continue;
      toggleClass(ref.root, 'is-active', active);
      toggleClass(ref.root, 'is-immune', isImmune);
      toggleClass(ref.root, 'is-buildup', !active && buildupVal > 0);
      setAttr(ref.root, 'data-visible', show ? 'true' : 'false');
      setAttr(ref.root, 'data-active', active ? 'true' : 'false');
      setAttr(ref.root, 'data-immune', isImmune ? 'true' : 'false');
      setAttr(ref.root, 'data-stacks', String(stacksVal));
      setAttr(ref.root, 'data-buildup-pct', String(buildupPct));
      setAttr(ref.root, 'data-remaining-steps', String(remainingSteps));
      setAttr(ref.root, 'data-immunity-steps', String(immunitySteps));

      const accent = vitals.AILMENT_ACCENT_COLOR[id];

      if (active) {
        setText(ref.glyph, id === 'burn' ? '●' : id === 'poison' ? '■' : '▲');
        setStyle(ref.glyph, 'color', accent);
        setStyle(ref.code, 'color', accent);
        setStyle(ref.root, 'border-color', accent);
        setStyle(ref.root, 'background', 'var(--ui-surface-raised)');
      } else if (isImmune) {
        setText(ref.glyph, '◇');
        setStyle(ref.glyph, 'color', 'var(--ui-ink-soft)');
        setStyle(ref.code, 'color', 'var(--ui-ink)');
        setStyle(ref.root, 'border-color', 'var(--ui-border-strong)');
        setStyle(ref.root, 'background', 'var(--ui-surface-elevated)');
      } else if (buildupVal > 0) {
        setText(ref.glyph, '◐');
        setStyle(ref.glyph, 'color', accent);
        setStyle(ref.code, 'color', 'var(--ui-ink)');
        setStyle(ref.root, 'border-color', 'var(--ui-border-strong)');
        setStyle(ref.root, 'background', 'var(--ui-surface-elevated)');
      } else {
        setText(ref.glyph, '○');
        setStyle(ref.glyph, 'color', 'var(--ui-ink-soft)');
        setStyle(ref.code, 'color', 'var(--ui-ink-soft)');
        setStyle(ref.root, 'border-color', 'var(--ui-border-mid)');
        setStyle(ref.root, 'background', 'var(--ui-surface-elevated)');
      }

      if (active && stacksVal > 0) {
        setText(ref.stacks, `×${stacksVal}`);
        setStyle(ref.stacks, 'color', accent);
        setHidden(ref.stacks, false);
      } else {
        setText(ref.stacks, '');
        setHidden(ref.stacks, true);
      }

      if (buildupVal > 0) {
        setText(ref.buildup, `${buildupPct}%`);
        setHidden(ref.buildup, false);
      } else {
        setText(ref.buildup, '');
        setHidden(ref.buildup, true);
      }

      if (active && remainingSteps > 0) {
        setText(ref.timer, vitals.formatSeconds(remainingSteps));
        setHidden(ref.timer, false);
      } else if (!active && isImmune) {
        setText(ref.timer, vitals.formatSeconds(immunitySteps));
        setHidden(ref.timer, false);
      } else {
        setText(ref.timer, '');
        setHidden(ref.timer, true);
      }

      setHidden(ref.immune, !isImmune);

      let barPct = 0;
      let barColor = accent;
      if (buildupVal > 0 && !active) {
        barPct = buildupPct;
      } else if (active) {
        barPct = vitals.clampPct((remainingSteps / AILMENT_DEFS[id].durationSteps) * 100);
      } else if (isImmune) {
        barPct = vitals.clampPct((immunitySteps / AILMENT_DEFS[id].immunitySteps) * 100);
        barColor = 'var(--ui-ink-soft)';
      }
      setStyle(ref.barFill, 'width', `${barPct}%`);
      setStyle(ref.barFill, 'background', barColor);
    }

    setHidden(ailmentsRow, !anyVisible && !motion.fading());
    setAttr(ailmentsRow, 'data-empty', anyVisible ? 'false' : 'true');
    return anyActive;
  };

  const updatePassives = (passives: StatusPassivesInput, anyAilmentPressure: boolean): void => {
    let anyActive = false;
    const hasSiphon = Boolean(passives?.unlocked?.kinetic_siphon);
    const capShield = vitals.safeNonNeg(passives?.capacitorShield);
    const overShield = vitals.safeNonNeg(passives?.overShield);
    const carapaceStacks = Math.floor(vitals.safeNonNeg(passives?.carapaceStacks));
    const evadeSteps = Math.floor(vitals.safeNonNeg(passives?.evadePhaseSteps));
    const evadeDeflect = Boolean(passives?.evadeDeflectReady);
    const adrenalineActive = Boolean(passives?.adrenalineActive);

    for (const id of PASSIVE_CHIP_ORDER) {
      const ref = passiveRefs[id];
      const unlocked = Boolean(passives?.unlocked?.[id]);
      const cdSteps = unlocked ? Math.floor(vitals.safeNonNeg(passives?.cooldowns?.[id])) : 0;
      const onCooldown = cdSteps > 0;

      let active = false;
      let detailText = '';

      if (unlocked) {
        switch (id) {
          case 'emergency_capacitor':
            if (capShield > 0 && (!hasSiphon || onCooldown)) {
              active = true;
              detailText = `SHD ${vitals.formatAmount(capShield)}`;
            }
            break;
          case 'reactive_carapace':
            if (carapaceStacks > 0) {
              active = true;
              detailText = `×${carapaceStacks}`;
            }
            break;
          case 'kinetic_siphon':
            if (capShield > 0) {
              active = true;
              detailText = `SHD ${vitals.formatAmount(capShield)}`;
            }
            break;
          case 'thermal_grounding':
            if (anyAilmentPressure) {
              active = true;
              detailText = '-30%';
            }
            break;
          case 'evade_phase':
            if (evadeSteps > 0) {
              active = true;
              detailText = evadeDeflect
                ? `DEF ${vitals.formatSeconds(evadeSteps)}`
                : vitals.formatSeconds(evadeSteps);
            }
            break;
          case 'adrenaline_surge':
            if (adrenalineActive) {
              active = true;
              detailText = '+25%';
            }
            break;
          case 'auto_stim_injector':
            active = false;
            break;
          case 'reinforced_bulkhead':
            if (overShield > 0) {
              active = true;
              detailText = `OVR ${vitals.formatAmount(overShield)}`;
            }
            break;
        }
      }

      if (active) anyActive = true;
      setHidden(ref.root, !active);
      toggleClass(ref.root, 'is-active', active);
      toggleClass(ref.root, 'is-cooldown', onCooldown);
      setAttr(ref.root, 'data-unlocked', unlocked ? 'true' : 'false');
      setAttr(ref.root, 'data-active', active ? 'true' : 'false');
      setAttr(ref.root, 'data-cooldown', onCooldown ? 'true' : 'false');
      setAttr(ref.root, 'data-cooldown-steps', String(cdSteps));

      const accent = vitals.PASSIVE_ACCENT_COLOR[id];
      if (active) {
        setText(ref.glyph, '●');
        setStyle(ref.glyph, 'color', accent);
        setStyle(ref.code, 'color', accent);
        setStyle(ref.detail, 'color', 'var(--ui-ink)');
        setStyle(ref.root, 'border-color', accent);
        setStyle(ref.root, 'background', 'var(--ui-surface-raised)');
      } else if (onCooldown) {
        setText(ref.glyph, '◷');
        setStyle(ref.glyph, 'color', 'var(--ui-ink-soft)');
        setStyle(ref.code, 'color', 'var(--ui-ink-soft)');
        setStyle(ref.root, 'border-color', 'var(--ui-border-mid)');
        setStyle(ref.root, 'background', 'var(--ui-surface-elevated)');
      } else {
        setText(ref.glyph, '○');
        setStyle(ref.glyph, 'color', 'var(--ui-ink-soft)');
        setStyle(ref.code, 'color', 'var(--ui-ink-soft)');
        setStyle(ref.root, 'border-color', 'transparent');
        setStyle(ref.root, 'background', 'color-mix(in srgb, var(--ui-surface-base) 60%, transparent)');
      }

      // Evade Phase counts seconds here.
      if (id === 'evade_phase') setAttr(ref.detail, 'aria-hidden', 'true');
      if (detailText.length > 0) {
        setText(ref.detail, detailText);
        setHidden(ref.detail, false);
      } else {
        setText(ref.detail, '');
        setHidden(ref.detail, true);
      }

      if (onCooldown) {
        setText(ref.cooldown, `CD ${vitals.formatSeconds(cdSteps)}`);
        setHidden(ref.cooldown, false);
      } else {
        setText(ref.cooldown, '');
        setHidden(ref.cooldown, true);
      }
    }

    setHidden(passivesRow, !anyActive);
    setAttr(passivesRow, 'data-empty', anyActive ? 'false' : 'true');
  };

  const updateSector2 = (sector2: Sector2HazardHudState | null | undefined): void => {
    const active = Boolean(sector2 && sector2.zoneId !== 'hub_foundry');
    if (!active || !sector2) {
      setHidden(sector2Row, true);
      setAttr(sector2Row, 'data-empty', 'true');
      setHidden(surgeChip.root, true);
      setHidden(viscosityChip.root, true);
      setHidden(landmarkChip.root, true);
      return;
    }

    let anyShown = false;

    const showSurge = sector2.ferrofluidSurgePhase !== 'ebb' && sector2.speedMultiplier < 1;
    setHidden(surgeChip.root, !showSurge);
    setAttr(surgeChip.root, 'data-visible', showSurge ? 'true' : 'false');
    if (showSurge) {
      anyShown = true;
      const phaseLabel =
        sector2.ferrofluidSurgePhase === 'high_surge'
          ? 'HIGH SURGE'
          : sector2.ferrofluidSurgePhase === 'rising'
            ? 'SURGE RISING'
            : sector2.ferrofluidSurgePhase === 'receding'
              ? 'SURGE RECEDING'
              : 'SURGE EBB';
      const surgePct = vitals.clampPct(
        (Number.isFinite(sector2.ferrofluidSurgeLevel) ? sector2.ferrofluidSurgeLevel : 0) * 100,
      );
      const accent =
        sector2.ferrofluidSurgePhase === 'high_surge' ? 'var(--ui-accent-warn)' : 'var(--ui-accent-primary)';
      setText(surgeChip.code, phaseLabel);
      setText(surgeChip.detail, `${surgePct}%`);
      setStyle(surgeChip.glyph, 'color', accent);
      setStyle(surgeChip.code, 'color', accent);
      setStyle(surgeChip.root, 'border-color', accent);
      setAttr(surgeChip.root, 'data-phase', sector2.ferrofluidSurgePhase);
      setAttr(surgeChip.root, 'data-surge-pct', String(surgePct));
    }

    const speedMult = Number.isFinite(sector2.speedMultiplier) ? Math.max(0, sector2.speedMultiplier) : 1;
    const speedPct = vitals.clampPct(speedMult * 100);
    const slowed = speedPct < 100;
    anyShown ||= slowed;
    setHidden(viscosityChip.root, !slowed);
    setAttr(viscosityChip.root, 'data-visible', slowed ? 'true' : 'false');
    setAttr(viscosityChip.root, 'data-speed-pct', String(speedPct));
    setText(viscosityChip.code, 'VISCOSITY');
    setText(viscosityChip.detail, `${speedPct}% SPEED`);
    const viscAccent = slowed ? 'var(--ui-accent-warn)' : 'var(--ui-ink-soft)';
    setStyle(viscosityChip.glyph, 'color', viscAccent);
    setStyle(viscosityChip.code, 'color', slowed ? 'var(--ui-accent-warn)' : 'var(--ui-ink)');
    setStyle(viscosityChip.root, 'border-color', slowed ? 'var(--ui-accent-warn)' : 'var(--ui-border-mid)');

    const resonancePct = vitals.clampPct(
      (Number.isFinite(sector2.resonanceIntensity) ? sector2.resonanceIntensity : 0) * 100,
    );
    const showLandmark = sector2.inLandmarkShield || resonancePct > 5;
    setHidden(landmarkChip.root, !showLandmark);
    setAttr(landmarkChip.root, 'data-visible', showLandmark ? 'true' : 'false');
    if (showLandmark) {
      anyShown = true;
      if (sector2.inLandmarkShield) {
        const shieldPct = vitals.clampPct(
          (Number.isFinite(sector2.landmarkShieldPct) ? sector2.landmarkShieldPct : 0) * 100,
        );
        setText(landmarkChip.code, 'BAFFLE');
        setText(landmarkChip.detail, `-${shieldPct}% HEAT`);
        setStyle(landmarkChip.glyph, 'color', 'var(--ui-status-cold)');
        setStyle(landmarkChip.code, 'color', 'var(--ui-status-cold)');
        setStyle(landmarkChip.root, 'border-color', 'var(--ui-status-cold)');
      } else {
        setText(landmarkChip.code, 'RESONANCE');
        setText(landmarkChip.detail, `${resonancePct}%`);
        setStyle(landmarkChip.glyph, 'color', 'var(--ui-accent-warn)');
        setStyle(landmarkChip.code, 'color', 'var(--ui-accent-warn)');
        setStyle(landmarkChip.root, 'border-color', 'var(--ui-accent-warn)');
      }
    }

    setHidden(sector2Row, !anyShown);
    setAttr(sector2Row, 'data-empty', anyShown ? 'false' : 'true');
  };

  return {
    el,
    update(
      ailments: StatusAilmentsInput,
      passives: StatusPassivesInput,
      sector2?: Sector2HazardHudState | null,
      armorLossSteps = 0,
    ) {
      if (disposed) return;
      const anyPressure = updateAilments(ailments, armorLossSteps);
      updatePassives(passives, anyPressure);
      updateSector2(sector2);
      announcedNames.length = 0;
      for (const id of AILMENT_CHIP_ORDER)
        if (ailments?.[id]?.active) announcedNames.push(AILMENT_CHIP_LABELS[id]);
      if (!sector2Row.hidden) {
        for (const c of sector2Chips) if (!c.root.hidden) announcedNames.push(c.code.textContent ?? '');
      }
      announcer.show(announcedNames);
    },
    setVisible(on: boolean) {
      if (disposed) return;
      visible = on;
      setHidden(el, !on);
      setAttr(el, 'data-visible', on ? 'true' : 'false');
    },
    isVisible: () => visible,
    dispose() {
      if (disposed) return;
      disposed = true;
      motion.dispose();
      visible = false;
      setHidden(el, true);
      setAttr(el, 'data-visible', 'false');
      if (typeof el.remove === 'function') el.remove();
      else if (el.parentElement && typeof el.parentElement.removeChild === 'function')
        el.parentElement.removeChild(el);
    },
  };
}
