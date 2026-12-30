import { createActionAnnouncement } from './actionCombat';
import { createBossBarCover } from './bossBarCover';
import { createBossHud } from './bossHud';
import { createComboHint } from './comboHint';
import { createContractChip } from './contractChip';
import { createCurrencies, createPlace, createStreak } from './currencies';
import { setStyle } from './dom';
import { createInspectorCard } from './inspectorCard';
import { createLevelUpLine } from './levelUp';
import type { Part } from './part';
import { createPartnerCall } from './partnerCall';
import { createPointCard } from './pointCard';
import { createPrologueBanner } from './prologueBanner';
import { createProvingReadout } from './provingReadout';
import { createSectorClearanceHud } from './sectorClearanceHud';
import type { HudSlotRegistry, HudZoneSlot } from './slotRegistry';
import type { HudIntents, HudState } from './state';
import { createStatusChips } from './statusChips';
import { createTrialCard } from './trialCard';
import type { WordReveal } from './wordReveal';

/** The registry owns the lifetime and DOM order of the persistent play readouts. */
export function registerPlayWidgets(
  registry: HudSlotRegistry<HudState>,
  intents: HudIntents,
  reveal: WordReveal,
): void {
  function add(slot: HudZoneSlot, order: number, name: string, part: Part) {
    registry.register({
      slot,
      order,
      id: `play.${name}`,
      el: part.el,
      update(state) {
        if (state.flow === 'playing' || state.flow === 'paused') part.update(state);
      },
      dispose: () => part.dispose?.(),
    });
  }

  const statusChips = createStatusChips();
  const sectorClearance = createSectorClearanceHud(null, reveal);
  const bossHud = createBossHud();
  const bossCover = createBossBarCover(bossHud.el);
  const provingReadout = createProvingReadout();
  setStyle(provingReadout.el, 'position', 'static');
  setStyle(provingReadout.el, 'top', 'auto');
  setStyle(provingReadout.el, 'right', 'auto');
  let prevAilments: HudState['ailments'];
  let prevPassives: HudState['passives'];
  let prevSector2: HudState['sector2'];
  let prevArmorLossSteps: HudState['armorLossSteps'];
  const statusChipsPart: Part = {
    el: statusChips.el,
    update: (s) => {
      const nextSector2 = s.sector2 ?? null;
      if (
        s.ailments === prevAilments &&
        s.passives === prevPassives &&
        nextSector2 === prevSector2 &&
        s.armorLossSteps === prevArmorLossSteps
      ) {
        return;
      }
      prevAilments = s.ailments;
      prevPassives = s.passives;
      prevSector2 = nextSector2;
      prevArmorLossSteps = s.armorLossSteps;
      statusChips.update(s.ailments, s.passives, nextSector2, s.armorLossSteps);
    },
    dispose: () => statusChips.dispose(),
  };
  let prevBoss: HudState['boss'];
  let prevSectorClearance: HudState['sectorClearance'];
  let prevProving: HudState['proving'] = null;
  const provingPart: Part = {
    el: provingReadout.el,
    update: (s) => {
      const next = s.proving ?? null;
      if (next === prevProving) return;
      prevProving = next;
      if (next === null) {
        provingReadout.setVisible(false);
      } else {
        provingReadout.update(next);
        provingReadout.setVisible(true);
      }
    },
    dispose: () => provingReadout.dispose(),
  };
  const sectorClearancePart: Part = {
    el: sectorClearance.el,
    update: (s) => {
      const next = s.sectorClearance ?? null;
      if (next === prevSectorClearance) return;
      prevSectorClearance = next;
      sectorClearance.update(next);
    },
    dispose: () => sectorClearance.dispose(),
  };
  const bossHudPart: Part = {
    el: bossHud.el,
    update: (s) => {
      bossCover.update(s.bossBox);
      const next = s.boss ?? null;
      if (next === prevBoss) return;
      prevBoss = next;
      bossHud.update(next, s.character?.level);
    },
    dispose: () => {
      bossCover.dispose();
      bossHud.dispose();
    },
  };

  add('tl', 10, 'currencies', createCurrencies());
  add('tl', 20, 'streak', createStreak());
  add('overlay', 15, 'action-combat', createActionAnnouncement());
  add('tc', 10, 'place', createPlace(reveal));
  add('tc', 15, 'contract', createContractChip());
  add('tc', 20, 'clearance', sectorClearancePart);
  add('tc', 30, 'boss', bossHudPart);
  add(
    'tc',
    40,
    'prologue',
    createPrologueBanner(() => intents.skipPrologue?.(), reveal),
  );
  add('tc', 45, 'partner', createPartnerCall(intents));
  add('tc', 50, 'level-up', createLevelUpLine());
  add('tc', 60, 'combo-hint', createComboHint());
  add('tr', 10, 'proving', provingPart);
  add('tr', 15, 'trial', createTrialCard());
  add('tr', 20, 'point', createPointCard());
  add('tr', 25, 'inspector', createInspectorCard());
  add('bl', 10, 'status', statusChipsPart);
}
