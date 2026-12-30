/** Integrated Telemetry Console Dock (`src/game/hud/actionDock.ts`): vitals, core actions, 4 skills, Stim, utility buttons & compliance/friction hairline. */
import { WEAPON_CLASS_NAMES, type WeaponClass } from '../../sim/items';
import type { SkillSlotIndex } from '../../sim/systems';
import { DODGE } from '../../sim/tuning';
import { dockGlyph } from './dockGlyphs';
import { createDockMeters, describeBar } from './dockMeters';
import { h, setAttr, setHidden, setText, toggleClass } from './dom';
import { dockKeys } from './keyMarks';
import type { Part } from './part';
import { createRollingText } from './rollingText';
import type { grantingItemName } from './skillBarModel';
import type { HudIntents, HudState } from './state';
import { FINALE_VITALS, labelsFor } from './strings';
import { refuse } from './ui';
import {
  createHeatRail,
  createShieldReadout,
  createSupplyCounts,
  type DockSkillBtn,
  patchDockSkillSlot,
  quantizeCooldownDeg,
  SKILL_DOCK_LABELS,
  WEAPON_DOCK_LABELS,
} from './vitalReadouts';

export { SKILL_DOCK_LABELS, WEAPON_DOCK_LABELS };

const SLOT_INDICES: readonly SkillSlotIndex[] = [0, 1, 2, 3];
const TUTORIAL_PULSE_BORDER = 'var(--ui-accent-primary)';
const TUTORIAL_PULSE_SHADOW =
  '0 0 12px color-mix(in srgb, var(--ui-accent-primary) 75%, transparent), inset 0 0 8px color-mix(in srgb, var(--ui-accent-primary) 30%, transparent)';

export interface ActionDockOptions {
  readonly onToggleSkillLoadout?: () => void;
}

export interface ActionDockPart extends Part {
  readonly gearBtn: HTMLElement;
  readonly skillsBtn: HTMLElement;
  readonly guideBtn: HTMLElement;
  /** Play has stopped: the next health value is a starting point, not a drop. */
  rest(): void;
  dispose(): void;
}

interface ActionBtnRefs {
  readonly keyEl: HTMLElement;
  readonly el: HTMLButtonElement;
  readonly nameEl: HTMLElement;
  readonly badgeEl: HTMLElement;
}

function makeCoreBtn(key: string, label: string, extraClass: string, onClick?: () => void): ActionBtnRefs {
  const keyEl = h('span', { class: 'dock-key', text: key });
  const nameEl = h('span', { class: 'dock-label', text: label });
  const badgeEl = h('span', { class: 'dock-badge', hidden: true });
  const el = h(
    'button',
    {
      type: 'button',
      class: onClick ? `dock-slot dock-click ${extraClass}` : `dock-slot ${extraClass}`,
      tabindex: -1,
    },
    keyEl,
    nameEl,
    badgeEl,
  );
  if (onClick) el.addEventListener('click', onClick);
  return { el, keyEl, nameEl, badgeEl };
}

/** Share of full health below which the dock warns. */
const LOW_HEALTH = 0.3;

export function createActionDock(intents: HudIntents, options?: ActionDockOptions): ActionDockPart {
  // --- Top 16px Integrated Vitals Rail -------------------------------------------------------
  const lvEl = h('span', {
    class: 'dock-lv',
    'data-testid': 'dock-level',
    'data-level': '1',
    text: 'LV01',
  });
  const hpLabel = h('span', { class: 'dock-finale-label', text: FINALE_VITALS.health, hidden: true });
  const hpFill = h('div', { class: 'dock-rail-fill dock-rail-hp' });
  const hpText = h('span', { class: 'dock-rail-num', text: '100/100' });
  const hpRoll = createRollingText(hpText);
  const hpTrack = h('div', { class: 'dock-rail-track' }, hpFill);
  const hpWrap = h(
    'div',
    { class: 'dock-rail-group dock-rail-group-hp', 'data-testid': 'dock-hp' },
    hpLabel,
    hpTrack,
    hpText,
  );

  const enLabel = h('span', { class: 'dock-finale-label', text: FINALE_VITALS.energy, hidden: true });
  const enFill = h('div', { class: 'dock-rail-fill dock-rail-en' });
  const enText = h('span', { class: 'dock-rail-num', text: '100/100' });
  const enTrack = h('div', { class: 'dock-rail-track' }, enFill);
  const enWrap = h(
    'div',
    { class: 'dock-rail-group dock-rail-group-en', 'data-testid': 'dock-energy' },
    enLabel,
    enTrack,
    enText,
  );

  const heat = createHeatRail();
  const shield = createShieldReadout();
  const supplies = createSupplyCounts();

  const vitalsRail = h(
    'div',
    { class: 'dock-vitals', 'data-hud-region': 'bars', 'aria-label': 'Vitals' },
    lvEl,
    hpWrap,
    enWrap,
    heat.el,
    shield.el,
    supplies.el,
  );

  // --- Main Unified Row: Core Actions | 4 Configurable Skills | Stim | Utility Stubs ---------
  const lmb = makeCoreBtn('LMB', 'UNARMED', 'dock-core');
  const shortName = h('span', { class: 'dock-label dock-weapon-short' });
  lmb.el.append(shortName);
  let lastWeapon = '';
  const rmb = makeCoreBtn('RMB', 'ALT', 'dock-core');
  const dodge = makeCoreBtn('SPC', 'DASH', 'dock-core');
  const dodgeSweep = h('span', { class: 'dock-skill-sweep', 'aria-hidden': 'true' });
  dodge.el.append(dodgeSweep);

  const sepLeft = h('span', { class: 'dock-sep', 'aria-hidden': 'true' });

  const skillBtns: DockSkillBtn[] = SLOT_INDICES.map((idx) => {
    const keyEl = h('span', { class: 'dock-key', text: String(idx + 1) });
    const costEl = h('span', { class: 'dock-cost', hidden: true });
    const nameEl = h('span', {
      class: 'dock-skill-code',
      'data-testid': `skill-name-${idx}`,
      text: '+',
    });
    const sweepEl = h('span', { class: 'dock-skill-sweep', 'aria-hidden': 'true' });
    const cdEl = h('span', { class: 'dock-skill-cd', hidden: true });
    const chargesEl = h('span', { class: 'dock-skill-charges', hidden: true });
    const btn = h(
      'button',
      {
        type: 'button',
        class: 'dock-slot dock-skill dock-click',
        tabindex: -1,
        'data-testid': `skill-slot-${idx}`,
        'data-slot': String(idx),
        'data-empty': 'true',
        'data-insufficient-energy': 'false',
        'data-on-cooldown': 'false',
        'aria-label': `Skill slot ${idx + 1}`,
      },
      sweepEl,
      keyEl,
      costEl,
      nameEl,
      cdEl,
      chargesEl,
    );
    const ref: DockSkillBtn = {
      index: idx,
      el: btn,
      keyEl,
      costEl,
      nameEl,
      sweepEl,
      cdEl,
      chargesEl,
      tooltip: h('span', { class: 'dock-skill-tip', role: 'tooltip' }),
      hasSkill: false,
      lastId: undefined,
      lastSourceId: undefined,
      lastTitle: '',
      lastCost: -1,
      lastEquip: undefined,
      lastKeys: undefined,
      lastDeg: -1,
      lastCdTenths: -1,
      lastCharges: -1,
      lastMaxCharges: -1,
      lastInsuff: null,
      lastOnCd: null,
    };
    btn.addEventListener('click', () => {
      if (ref.hasSkill) intents.activateSkill?.(idx);
      else options?.onToggleSkillLoadout?.();
    });
    return ref;
  });

  const sepRight = h('span', { class: 'dock-sep', 'aria-hidden': 'true' });

  let stims = 0;
  const stim = makeCoreBtn('Q', 'STIM', 'dock-stim', () => {
    if (stims <= 0) refuse(stim.el, intents.uiSound);
    // Sent even when empty: the simulation answers with the reason.
    intents.command({ type: 'useStim' });
  });
  stim.el.setAttribute('data-testid', 'hud-stims');
  stim.el.setAttribute('data-hud-region', 'stims');
  stim.badgeEl.hidden = false;
  setText(stim.badgeEl, '0');

  const bag = makeCoreBtn('I', 'GEAR', 'dock-util', () => intents.toggleInventory());
  dockGlyph(lmb.el, 'attack');
  dockGlyph(bag.el, 'gear');
  const dimDodge = dockGlyph(dodge.el, 'dodge');
  const dimStim = dockGlyph(stim.el, 'stim');
  const skillsBtn = makeCoreBtn('K', 'SKILLS', 'dock-util', () => options?.onToggleSkillLoadout?.());
  skillsBtn.el.setAttribute('data-testid', 'hotbar-skills-btn');
  const guideBtn = makeCoreBtn('H', 'GUIDE', 'dock-util');
  guideBtn.el.setAttribute('data-testid', 'dock-guide-btn');
  const updateKeys = dockKeys(dodge, stim, bag, skillsBtn, skillBtns);
  const hotbarEl = h(
    'div',
    { class: 'dock-hotbar', 'data-hud-region': 'hotbar' },
    ...skillBtns.flatMap((b) => [b.el, b.tooltip]),
  );
  // Keep the dock- prefix. Cosmetic filters can hide ad-slot and ad-row, leaving only vitals.
  const row = h(
    'div',
    { class: 'dock-row', 'aria-label': 'Unified action and skill bar' },
    lmb.el,
    rmb.el,
    dodge.el,
    sepLeft,
    hotbarEl,
    sepRight,
    stim.el,
    bag.el,
    skillsBtn.el,
    guideBtn.el,
  );

  // --- Bottom 4px Split Hairline: Compliance (left amber) / Friction (right crimson) ---------
  const meters = createDockMeters();

  const el = h(
    'div',
    {
      class: 'action-dock',
      'data-testid': 'action-dock',
      role: 'region',
      'aria-label': 'Combat console dock',
    },
    vitalsRail,
    row,
    meters.el,
  );

  // A click must not leave the focus on a button: Space, the dodge key, would press it again.
  el.addEventListener('mousedown', (e) => e.preventDefault());

  let gearPulsing = false;
  /** Null until play begins, so that health that is already low then does not count as a drop. */
  let wasLow: boolean | null = null;
  let lastFinale: boolean | null = null;
  let lastLevel = -1;
  let lastHp = Number.NaN;
  let lastHpMax = Number.NaN;
  let lastHpPct = 0;
  let lastHpWidth = '';
  let lastHpCeil = Number.NaN;
  let lastHpMaxRound = Number.NaN;
  let lastLowClass: boolean | null = null;
  let lastEn = Number.NaN;
  let lastEnMax = Number.NaN;
  let lastEnPct = 0;
  let lastEnRatio = '';
  let lastEnFloor = Number.NaN;
  let lastEnMaxRound = Number.NaN;
  let lastDecay = Number.NaN;
  let lastVitalsLabels: { readonly health: string; readonly energy: string } | null = null;
  let lastWeaponClass: WeaponClass | undefined | null = null;
  let lastDodgeCooling: boolean | null = null;
  let lastDodgeCooldownPct = Number.NaN;
  let lastDodgeDeg = -1;
  let lastBarHidden: boolean | undefined;
  let lastPanelHidden: boolean | undefined;
  let lastStims = -1;
  let lastStimHidden: boolean | null = null;
  let lastGuideHidden: boolean | null = null;
  let lastItemsLen = -1;
  let prevSkills: HudState['skills'];
  let prevSkillEnergy = Number.NaN;
  let prevSkillEquipped: Parameters<typeof grantingItemName>[1];
  let prevSkillSettings: HudState['settings'] | undefined;
  let prevSkillKeys: ReturnType<typeof updateKeys> | null = null;
  const fmtHp = (v: number) => `${Math.ceil(v)}/${lastHpMaxRound}`;

  return {
    el,
    gearBtn: bag.el,
    skillsBtn: skillsBtn.el,
    guideBtn: guideBtn.el,
    rest() {
      wasLow = null;
    },
    update(s: HudState) {
      const keys = updateKeys(s.settings);
      const finale = !!s.map?.finale;
      const finaleChanged = finale !== lastFinale;
      if (finaleChanged) {
        lastFinale = finale;
        toggleClass(vitalsRail, 'is-finale', finale);
        setHidden(hpLabel, !finale);
        setHidden(enLabel, !finale);
      }
      // Vitals rail
      const lv = Math.max(1, Math.floor(s.character?.level ?? 1));
      if (lv !== lastLevel) {
        lastLevel = lv;
        setText(lvEl, `LV${String(lv).padStart(2, '0')}`);
        setAttr(lvEl, 'data-level', String(lv));
      }

      const hpChanged = s.hp !== lastHp || s.hpMax !== lastHpMax;
      if (hpChanged || wasLow === null) {
        lastHp = s.hp;
        lastHpMax = s.hpMax;
        const hpMax = Math.max(1, s.hpMax);
        const hpPct = Math.max(0, Math.min(100, (s.hp / hpMax) * 100));
        lastHpPct = hpPct;
        const hpWidth = `${hpPct.toFixed(1)}%`;
        if (hpWidth !== lastHpWidth) {
          lastHpWidth = hpWidth;
          hpFill.style.setProperty('width', hpWidth);
        }
        const hpCeil = Math.ceil(s.hp);
        const hpMaxRound = Math.round(hpMax);
        if (hpCeil !== lastHpCeil || hpMaxRound !== lastHpMaxRound) {
          lastHpCeil = hpCeil;
          lastHpMaxRound = hpMaxRound;
          hpRoll.set(hpCeil, fmtHp);
        }
        const low = s.hp / hpMax < LOW_HEALTH;
        if (low !== lastLowClass) {
          lastLowClass = low;
          toggleClass(hpWrap, 'is-low', low);
        }
        if (low && wasLow === false && s.hp > 0) intents.uiSound('lowHealth');
        wasLow = low;
      }

      const enChanged = s.energy !== lastEn || s.energyMax !== lastEnMax;
      if (enChanged) {
        lastEn = s.energy;
        lastEnMax = s.energyMax;
        const enMax = Math.max(1, s.energyMax);
        const enPct = Math.max(0, Math.min(100, (s.energy / enMax) * 100));
        lastEnPct = enPct;
        const enRatio = (enPct * 0.01).toFixed(3);
        if (enRatio !== lastEnRatio) {
          lastEnRatio = enRatio;
          enFill.style.setProperty('transform', `scaleX(${enRatio})`);
        }
        const enFloor = Math.floor(s.energy);
        const enMaxRound = Math.round(enMax);
        if (enFloor !== lastEnFloor || enMaxRound !== lastEnMaxRound) {
          lastEnFloor = enFloor;
          lastEnMaxRound = enMaxRound;
          enText.textContent = `${enFloor}/${enMaxRound}`;
        }
      }

      let labelsChanged = false;
      if (finaleChanged || s.decay !== lastDecay || lastVitalsLabels === null) {
        lastDecay = s.decay;
        const nextLabels = finale ? FINALE_VITALS : labelsFor(s.decay);
        if (nextLabels !== lastVitalsLabels) {
          lastVitalsLabels = nextLabels;
          labelsChanged = true;
          setAttr(hpWrap, 'title', nextLabels.health);
          setAttr(enWrap, 'title', nextLabels.energy);
        }
      }
      if (hpChanged || labelsChanged) describeBar(hpTrack, lastVitalsLabels.health, lastHpPct);
      if (enChanged || labelsChanged) describeBar(enTrack, lastVitalsLabels.energy, lastEnPct);
      heat.update(s.sector2);
      shield.update(s.sector2);
      supplies.update(s.sector2);

      // Core actions
      const wc = s.equipped.weapon?.weaponClass;
      if (wc !== lastWeaponClass) {
        lastWeaponClass = wc;
        setText(lmb.nameEl, wc ? WEAPON_DOCK_LABELS[wc] : 'UNARMED');
      }
      const weapon = s.equipped.weapon?.name || (wc ? WEAPON_CLASS_NAMES[wc] : 'Unarmed');
      if (weapon !== lastWeapon) {
        lastWeapon = weapon;
        // The last word says what is in the hand.
        setText(shortName, weapon.split(' ').at(-1) ?? weapon);
        setAttr(lmb.el, 'title', weapon);
      }
      dimDodge(s.dodgeCooling || s.energy < DODGE.cost);
      if (s.dodgeCooldownPct !== lastDodgeCooldownPct) {
        lastDodgeCooldownPct = s.dodgeCooldownPct;
        const dodgeDeg = quantizeCooldownDeg(s.dodgeCooldownPct * 0.01);
        if (dodgeDeg !== lastDodgeDeg) {
          lastDodgeDeg = dodgeDeg;
          dodgeSweep.style.setProperty('--cd-deg', `${dodgeDeg}deg`);
        }
      }
      if (s.dodgeCooling !== lastDodgeCooling) {
        lastDodgeCooling = s.dodgeCooling;
        setAttr(dodge.el, 'data-on-cooldown', String(s.dodgeCooling));
      }

      // 4 configurable skill slots
      const equipped = s.skills && 'equipped' in s.skills ? s.skills.equipped : s.equipped;
      const energyNow =
        s.skills && 'energy' in s.skills && typeof s.skills.energy === 'number' ? s.skills.energy : s.energy;
      if (
        s.skills !== prevSkills ||
        energyNow !== prevSkillEnergy ||
        equipped !== prevSkillEquipped ||
        s.settings !== prevSkillSettings ||
        keys !== prevSkillKeys
      ) {
        prevSkills = s.skills;
        prevSkillEnergy = energyNow;
        prevSkillEquipped = equipped;
        prevSkillSettings = s.settings;
        prevSkillKeys = keys;
        const rawSlots = s.skills?.slots ?? [];
        for (const btn of skillBtns) {
          patchDockSkillSlot(btn, rawSlots[btn.index], equipped, energyNow, keys);
        }
      }

      // Stim & utility buttons:
      const isPrologue = s.onboardingStage === 0;
      // The skills fight from the first shift on; the panel that rearranges them waits for its lesson.
      const panelHidden = isPrologue || (s.training ?? 30) < 2;
      if (isPrologue !== lastBarHidden || panelHidden !== lastPanelHidden) {
        lastBarHidden = isPrologue;
        lastPanelHidden = panelHidden;
        setHidden(hotbarEl, isPrologue);
        setHidden(sepLeft, isPrologue);
        setHidden(skillsBtn.el, panelHidden);
      }
      const stimHidden = isPrologue && s.stims === 0;
      if (stimHidden !== lastStimHidden) {
        lastStimHidden = stimHidden;
        setHidden(stim.el, stimHidden);
      }
      const guideHidden = isPrologue && Number(guideBtn.el.getAttribute('data-unlocked-guide') ?? '0') < 2;
      if (guideHidden !== lastGuideHidden) {
        lastGuideHidden = guideHidden;
        setHidden(guideBtn.el, guideHidden);
      }
      if (s.stims !== lastStims) {
        lastStims = s.stims;
        stims = s.stims;
        dimStim(stims <= 0);
        setText(stim.badgeEl, String(s.stims));
      }
      const itemsLen = s.items.length;
      if (itemsLen !== lastItemsLen) {
        lastItemsLen = itemsLen;
        setHidden(bag.badgeEl, itemsLen === 0);
        if (itemsLen > 0) setText(bag.badgeEl, String(itemsLen));
      }

      const p = s.prologue;
      const shouldPulseGear = Boolean(
        p?.active &&
          !p.prologueCompleted &&
          p.step === 'pickup_and_equip' &&
          p.sampleItemPickedUp &&
          !p.sampleItemEquipped,
      );
      if (shouldPulseGear !== gearPulsing) {
        gearPulsing = shouldPulseGear;
        setAttr(bag.el, 'data-tutorial-pulse', shouldPulseGear ? 'true' : null);
        if (shouldPulseGear) {
          bag.el.style.setProperty('border-color', TUTORIAL_PULSE_BORDER);
          bag.el.style.setProperty('box-shadow', TUTORIAL_PULSE_SHADOW);
        } else {
          bag.el.style.removeProperty('border-color');
          bag.el.style.removeProperty('box-shadow');
        }
      }

      // Bottom hairline meters
      meters.update(s);
    },
    dispose: () => el.remove(),
  };
}
