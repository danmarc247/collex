/**
 * Variant A — Integrated Telemetry Console Dock (`src/game/hud/actionDock.ts`).
 *
 * Fuses the compact vitals rail (Level, HP, Energy, heat and field supplies of Sector II), core combat actions
 * (`LMB`, `RMB`, `SPC`), the 4 configurable skill slots (`1`–`4`), Stim (`Q` with
 * `[data-testid="hud-stims"]`), compact utility buttons (`I GEAR`, `K SKILLS`), and a 4px
 * split Compliance/Friction hairline into a single bottom-center console dock.
 *
 * Strictly read-only presentation: never mutates ECS or simulation state; all player clicks
 * travel through `HudIntents` or `ActionDockOptions` callbacks.
 */
import { WEAPON_CLASS_NAMES, type WeaponClass } from '../../sim/items';
import { SKILL_DEFS, type SkillId, type SkillSlotIndex } from '../../sim/systems';
import { DODGE } from '../../sim/tuning';
import { dockGlyph } from './dockGlyphs';
import { createDockMeters, describeBar } from './dockMeters';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
import { withKey } from './keyHints';
import { dockKeys } from './keyMarks';
import type { Part } from './part';
import { createRollingText } from './rollingText';
import { grantingItemName, type SkillBarSlotSource } from './skillBarModel';
import type { HudIntents, HudState } from './state';
import { FINALE_VITALS, labelsFor } from './strings';
import { refuse } from './ui';
import { createHeatRail, createShieldReadout, createSupplyCounts } from './vitalReadouts';

const SLOT_INDICES: readonly SkillSlotIndex[] = [0, 1, 2, 3];
/** One-word dock labels (max 7 characters) so no slot clips or wraps; full names go in the tooltip. */
export const SKILL_DOCK_LABELS: Record<SkillId, string> = {
  arc_discharge: 'ARC',
  pneumatic_breach: 'BREACH',
  thread_run: 'THREAD',
  prism_guard: 'PRISM',
  zero_hour: 'ZERO',
  pale_divide: 'DIVIDE',
  event_horizon: 'WELL',
  phase_stitch: 'PHASE',
  blood_orbit: 'ORBIT',
  rail_overwatch: 'RAIL',
  sodium_flare: 'FLARE',
  hydraulic_surge: 'SURGE',
  rig_overclock: 'CLOCK',
  cryo_vent: 'CRYO',
  telemetry_ping: 'PING',
  void_shutter: 'SHUTTER',
  rebar_sweep: 'SWEEP',
  rail_lock: 'LOCK',
  return_policy: 'RETURN',
  slurry_trench: 'TRENCH',
  capacitor_overdrive: 'DRIVE',
};
export const WEAPON_DOCK_LABELS: Record<WeaponClass, string> = {
  halberd: 'SONIC',
  baton: 'BATON',
  shotgun: 'CANNON',
  rifle: 'RIFLE',
  proptool: 'LIGHT',
};
const TUTORIAL_PULSE_BORDER = 'var(--ui-accent-primary)';
const TUTORIAL_PULSE_SHADOW =
  '0 0 12px color-mix(in srgb, var(--ui-accent-primary) 75%, transparent), inset 0 0 8px color-mix(in srgb, var(--ui-accent-primary) 30%, transparent)';

export interface ActionDockOptions {
  readonly onToggleSkillLoadout?: () => void;
}

export interface ActionDockPart extends Part {
  readonly gearBtn: HTMLElement;
  readonly skillsBtn: HTMLElement;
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

interface SkillBtnRefs {
  readonly index: SkillSlotIndex;
  readonly el: HTMLButtonElement;
  readonly keyEl: HTMLElement;
  readonly costEl: HTMLElement;
  readonly nameEl: HTMLElement;
  readonly sweepEl: HTMLElement;
  readonly cdEl: HTMLElement;
  readonly chargesEl: HTMLElement;
  readonly tooltip: HTMLElement;
  hasSkill: boolean;
}

function makeCoreBtn(key: string, label: string, extraClass: string, onClick?: () => void): ActionBtnRefs {
  const keyEl = h('span', { class: 'ad-key', text: key });
  const nameEl = h('span', { class: 'ad-label', text: label });
  const badgeEl = h('span', { class: 'ad-badge', hidden: true });
  const el = h(
    'button',
    {
      type: 'button',
      class: onClick ? `ad-slot ad-click ${extraClass}` : `ad-slot ${extraClass}`,
      tabindex: -1,
    },
    keyEl,
    nameEl,
    badgeEl,
  );
  if (onClick) el.addEventListener('click', onClick);
  return { el, keyEl, nameEl, badgeEl };
}

const skillInfoScratch = {
  skillId: null as SkillId | null,
  name: '+',
  code: '+',
  title: 'Empty skill slot — click to configure',
  energyCost: 0,
  cooldownSteps: 0,
  cooldownPct: 0,
  charges: 0,
  maxCharges: 0,
};

function resolveSkillDisplay(raw: SkillBarSlotSource | null | undefined) {
  if (!raw?.skillId) {
    skillInfoScratch.skillId = null;
    skillInfoScratch.name = '+';
    skillInfoScratch.code = '+';
    skillInfoScratch.title = 'Empty skill slot — click to configure';
    skillInfoScratch.energyCost = 0;
    skillInfoScratch.cooldownSteps = 0;
    skillInfoScratch.cooldownPct = 0;
    skillInfoScratch.charges = 0;
    skillInfoScratch.maxCharges = 0;
    return skillInfoScratch;
  }
  const def = SKILL_DEFS[raw.skillId];
  const code = ('code' in raw && raw.code ? raw.code : undefined) ?? raw.skillId.slice(0, 4).toUpperCase();
  const name = ('name' in raw && raw.name ? raw.name : undefined) ?? def?.name ?? raw.skillId;
  const energyCost =
    ('energyCost' in raw && typeof raw.energyCost === 'number' && Number.isFinite(raw.energyCost)
      ? Math.max(0, raw.energyCost)
      : undefined) ??
    def?.energyCost ??
    0;
  const cooldownSteps =
    typeof raw.cooldownSteps === 'number' && Number.isFinite(raw.cooldownSteps)
      ? Math.max(0, raw.cooldownSteps)
      : 0;
  const maxCd = def?.cooldownSteps ?? 60;
  const cooldownPct =
    'cooldownPct' in raw && typeof raw.cooldownPct === 'number' && Number.isFinite(raw.cooldownPct)
      ? Math.max(0, Math.min(1, raw.cooldownPct))
      : cooldownSteps > 0 && maxCd > 0
        ? Math.max(0, Math.min(1, cooldownSteps / maxCd))
        : 0;
  const maxCharges =
    typeof raw.maxCharges === 'number' && Number.isFinite(raw.maxCharges)
      ? Math.max(0, Math.floor(raw.maxCharges))
      : (def?.maxCharges ?? 0);
  const charges =
    typeof raw.charges === 'number' && Number.isFinite(raw.charges)
      ? Math.min(maxCharges, Math.max(0, Math.floor(raw.charges)))
      : maxCharges;
  skillInfoScratch.skillId = raw.skillId;
  skillInfoScratch.name = name;
  skillInfoScratch.code = code.toUpperCase();
  skillInfoScratch.title = `${name}${energyCost > 0 ? ` (${energyCost} EN)` : ''}`;
  skillInfoScratch.energyCost = energyCost;
  skillInfoScratch.cooldownSteps = cooldownSteps;
  skillInfoScratch.cooldownPct = cooldownPct;
  skillInfoScratch.charges = charges;
  skillInfoScratch.maxCharges = maxCharges;
  return skillInfoScratch;
}

/** Share of full health below which the dock warns. */
const LOW_HEALTH = 0.3;

export function createActionDock(intents: HudIntents, options?: ActionDockOptions): ActionDockPart {
  // --- Top 16px Integrated Vitals Rail -------------------------------------------------------
  const lvEl = h('span', {
    class: 'ad-lv',
    'data-testid': 'dock-level',
    'data-level': '1',
    text: 'LV01',
  });
  const hpLabel = h('span', { class: 'ad-finale-label', text: FINALE_VITALS.health, hidden: true });
  const hpFill = h('div', { class: 'ad-rail-fill ad-rail-hp' });
  const hpText = h('span', { class: 'ad-rail-num', text: '100/100' });
  const hpRoll = createRollingText(hpText);
  const hpTrack = h('div', { class: 'ad-rail-track' }, hpFill);
  const hpWrap = h(
    'div',
    { class: 'ad-rail-group ad-rail-group-hp', 'data-testid': 'dock-hp' },
    hpLabel,
    hpTrack,
    hpText,
  );

  const enLabel = h('span', { class: 'ad-finale-label', text: FINALE_VITALS.energy, hidden: true });
  const enFill = h('div', { class: 'ad-rail-fill ad-rail-en' });
  const enText = h('span', { class: 'ad-rail-num', text: '100/100' });
  const enTrack = h('div', { class: 'ad-rail-track' }, enFill);
  const enWrap = h(
    'div',
    { class: 'ad-rail-group ad-rail-group-en', 'data-testid': 'dock-energy' },
    enLabel,
    enTrack,
    enText,
  );

  const heat = createHeatRail();
  const shield = createShieldReadout();
  const supplies = createSupplyCounts();

  const vitalsRail = h(
    'div',
    { class: 'ad-vitals', 'data-hud-region': 'bars', 'aria-label': 'Vitals' },
    lvEl,
    hpWrap,
    enWrap,
    heat.el,
    shield.el,
    supplies.el,
  );

  // --- Main Unified Row: Core Actions | 4 Configurable Skills | Stim | Utility Stubs ---------
  const lmb = makeCoreBtn('LMB', 'UNARMED', 'ad-core');
  const shortName = h('span', { class: 'ad-label ad-weapon-short' });
  lmb.el.append(shortName);
  let lastWeapon = '';
  const rmb = makeCoreBtn('RMB', 'ALT', 'ad-core');
  const dodge = makeCoreBtn('SPC', 'DASH', 'ad-core');
  const dodgeSweep = h('span', { class: 'ad-skill-sweep', 'aria-hidden': 'true' });
  dodge.el.append(dodgeSweep);

  const sepLeft = h('span', { class: 'ad-sep', 'aria-hidden': 'true' });

  const skillBtns: SkillBtnRefs[] = SLOT_INDICES.map((idx) => {
    const keyEl = h('span', { class: 'ad-key', text: String(idx + 1) });
    const costEl = h('span', { class: 'ad-cost', hidden: true });
    const nameEl = h('span', {
      class: 'ad-skill-code',
      'data-testid': `skill-name-${idx}`,
      text: '+',
    });
    const sweepEl = h('span', { class: 'ad-skill-sweep', 'aria-hidden': 'true' });
    const cdEl = h('span', { class: 'ad-skill-cd', hidden: true });
    const chargesEl = h('span', { class: 'ad-skill-charges', hidden: true });
    const btn = h(
      'button',
      {
        type: 'button',
        class: 'ad-slot ad-skill ad-click',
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
    const ref: SkillBtnRefs = {
      index: idx,
      el: btn,
      keyEl,
      costEl,
      nameEl,
      sweepEl,
      cdEl,
      chargesEl,
      tooltip: h('span', { class: 'ad-skill-tip', role: 'tooltip' }),
      hasSkill: false,
    };
    btn.addEventListener('click', () => {
      if (ref.hasSkill) intents.activateSkill?.(idx);
      else options?.onToggleSkillLoadout?.();
    });
    return ref;
  });

  const sepRight = h('span', { class: 'ad-sep', 'aria-hidden': 'true' });

  let stims = 0;
  const stim = makeCoreBtn('Q', 'STIM', 'ad-stim', () => {
    if (stims <= 0) refuse(stim.el, intents.uiSound);
    // Sent even when empty: the simulation answers with the reason.
    intents.command({ type: 'useStim' });
  });
  stim.el.setAttribute('data-testid', 'hud-stims');
  stim.el.setAttribute('data-hud-region', 'stims');
  stim.badgeEl.hidden = false;
  setText(stim.badgeEl, '0');

  const bag = makeCoreBtn('I', 'GEAR', 'ad-util', () => intents.toggleInventory());
  dockGlyph(lmb.el, 'attack');
  dockGlyph(bag.el, 'gear');
  const dimDodge = dockGlyph(dodge.el, 'dodge');
  const dimStim = dockGlyph(stim.el, 'stim');
  const skillsBtn = makeCoreBtn('K', 'SKILLS', 'ad-util', () => options?.onToggleSkillLoadout?.());
  skillsBtn.el.setAttribute('data-testid', 'hotbar-skills-btn');

  const updateKeys = dockKeys(dodge, stim, bag, skillsBtn, skillBtns);
  const row = h(
    'div',
    { class: 'ad-row', 'aria-label': 'Unified action and skill bar' },
    lmb.el,
    rmb.el,
    dodge.el,
    sepLeft,
    h(
      'div',
      { class: 'ad-hotbar', 'data-hud-region': 'hotbar' },
      ...skillBtns.flatMap((b) => [b.el, b.tooltip]),
    ),
    sepRight,
    stim.el,
    bag.el,
    skillsBtn.el,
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
  let prevSkills: HudState['skills'];
  let prevSkillEnergy = Number.NaN;
  let prevSkillEquipped: Parameters<typeof grantingItemName>[1];
  let prevSkillSettings: HudState['settings'] | undefined;
  let prevSkillKeys: ReturnType<typeof updateKeys> | null = null;

  return {
    el,
    gearBtn: bag.el,
    skillsBtn: skillsBtn.el,
    rest() {
      wasLow = null;
    },
    update(s: HudState) {
      const keys = updateKeys(s.settings);
      const finale = !!s.map?.finale;
      toggleClass(vitalsRail, 'is-finale', finale);
      setHidden(hpLabel, !finale);
      setHidden(enLabel, !finale);
      // Vitals rail
      const lv = Math.max(1, Math.floor(s.character?.level ?? 1));
      setText(lvEl, `LV${String(lv).padStart(2, '0')}`);
      setAttr(lvEl, 'data-level', String(lv));

      const hpMax = Math.max(1, s.hpMax);
      const hpPct = Math.max(0, Math.min(100, (s.hp / hpMax) * 100));
      setStyle(hpFill, 'width', `${hpPct.toFixed(1)}%`);
      hpRoll.set(Math.ceil(s.hp), (v) => `${Math.ceil(v)}/${Math.round(hpMax)}`);
      const low = s.hp / hpMax < LOW_HEALTH;
      toggleClass(hpWrap, 'is-low', low);
      if (low && wasLow === false && s.hp > 0) intents.uiSound('lowHealth');
      wasLow = low;

      const enMax = Math.max(1, s.energyMax);
      const enPct = Math.max(0, Math.min(100, (s.energy / enMax) * 100));
      setStyle(enFill, 'width', `${enPct.toFixed(1)}%`);
      setText(enText, `${Math.floor(s.energy)}/${Math.round(enMax)}`);

      const labels = finale ? FINALE_VITALS : labelsFor(s.decay);
      describeBar(hpTrack, labels.health, hpPct);
      describeBar(enTrack, labels.energy, enPct);
      setAttr(hpWrap, 'title', labels.health);
      setAttr(enWrap, 'title', labels.energy);
      heat.update(s.sector2);
      shield.update(s.sector2);
      supplies.update(s.sector2);

      // Core actions
      const wc = s.equipped.weapon?.weaponClass;
      setText(lmb.nameEl, wc ? WEAPON_DOCK_LABELS[wc] : 'UNARMED');
      const weapon = s.equipped.weapon?.name || (wc ? WEAPON_CLASS_NAMES[wc] : 'Unarmed');
      if (weapon !== lastWeapon) {
        lastWeapon = weapon;
        setText(shortName, weapon.length > 10 ? `${weapon.slice(0, 9)}…` : weapon);
        setAttr(lmb.el, 'title', weapon);
      }
      dimDodge(s.dodgeCooling || s.energy < DODGE.cost);
      setStyle(dodgeSweep, '--cd-deg', `${Math.round(s.dodgeCooldownPct * 3.6)}deg`);
      setAttr(dodge.el, 'data-on-cooldown', String(s.dodgeCooling));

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
          const info = resolveSkillDisplay(rawSlots[btn.index]);
          const isEmpty = info.skillId === null;
          btn.hasSkill = !isEmpty;
          setAttr(btn.el, 'data-empty', isEmpty ? 'true' : 'false');
          setAttr(btn.el, 'data-skill-id', info.skillId);
          const source = grantingItemName(rawSlots[btn.index], equipped);
          const description = source ? `${info.title} · Granted by ${source}` : info.title;
          setText(btn.tooltip, isEmpty ? withKey(description, keys.of('skillLoadout')) : description);
          setText(btn.nameEl, info.skillId ? (SKILL_DOCK_LABELS[info.skillId] ?? info.code) : '+');

          const insufficient = !isEmpty && info.energyCost > energyNow;
          setAttr(btn.el, 'data-insufficient-energy', insufficient ? 'true' : 'false');
          toggleClass(btn.el, 'ad-insufficient', insufficient);

          const onCd = !isEmpty && info.cooldownSteps > 0;
          setAttr(btn.el, 'data-on-cooldown', onCd ? 'true' : 'false');
          toggleClass(btn.el, 'ad-cooldown', onCd);

          setHidden(btn.costEl, isEmpty || info.energyCost <= 0);
          if (!isEmpty && info.energyCost > 0) setText(btn.costEl, `${info.energyCost}E`);

          setStyle(btn.sweepEl, '--cd-deg', `${Math.round(info.cooldownPct * 360)}deg`);
          setHidden(btn.cdEl, !onCd);
          if (onCd) setText(btn.cdEl, `${(info.cooldownSteps / 60).toFixed(1)}s`);

          const showCharges = !isEmpty && info.maxCharges > 1;
          setHidden(btn.chargesEl, !showCharges);
          if (showCharges) setText(btn.chargesEl, String(info.charges));
          setAttr(btn.el, 'aria-label', isEmpty ? `Skill slot ${btn.index + 1}` : null);
          setAttr(btn.el, 'aria-description', isEmpty ? null : `Skill slot ${btn.index + 1}: ${description}`);
        }
      }

      // Stim & utility buttons
      stims = s.stims;
      dimStim(stims <= 0);
      setText(stim.badgeEl, String(s.stims));
      bag.badgeEl.hidden = s.items.length === 0;
      if (s.items.length > 0) setText(bag.badgeEl, String(s.items.length));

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
