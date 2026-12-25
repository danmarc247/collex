/**
 * The live side of the outpost panels: stash locker, loadout presets, quick services and bounty board.
 * Holds their state on the sim, applies their commands and feeds bounty progress from the step's events.
 * The rules themselves live in `economy/stash.ts`, `economy/loadouts.ts` and `hubBounties.ts`.
 */

import {
  applyLoadoutPreset,
  bulkScrapUnlockedTier1,
  createEmptyLoadouts,
  createEmptyStash,
  depositToStash,
  executeQuickPrep,
  LOADOUT_PRESET_COUNT,
  type LoadoutPreset,
  type StashState,
  type StashTransferFailReason,
  saveLoadoutPreset,
  scrapQuote,
  selectStashTab,
  withdrawFromStash,
} from '../economy';
import { addItem, INVENTORY_CAPACITY, type WeaponRackState } from '../items';
import type { Command } from '../world/actions';
import type { Sim } from '../world/sim';
import { Clock } from '../world/traits';
import { cleanseAilment, getAilmentState } from './ailments';
import { liveSector1States, vendorStock } from './flowState';
import {
  type BountyObjectiveKind,
  capBountyRewards,
  claimBountyReward,
  createHubBountiesState,
  currentBountyTexts,
  type HubBountiesState,
  recordBountyProgress,
  refreshShiftBounties,
} from './hubBounties';
import { inventory, must, run, type SimInternal } from './internal';
import { inActivePrologue } from './prologueStep';
import type { ExtendedSaveData } from './saveBridges/types';
import { applySkillLoadoutSave, serializeSkillLoadout } from './skills';

declare module '../world/sim' {
  interface Sim {
    stash?: StashState;
    loadouts?: (LoadoutPreset | null)[];
    weaponRack?: WeaponRackState;
    hubBounties?: HubBountiesState;
    /** Outcome of the last stash, loadout or service command. Not saved. */
    stashStatusMessage?: string | null;
    /** Outcome of the last bounty claim. Not saved. */
    bountyStatusMessage?: string | null;
    /** False when the last of these commands was refused. Not saved. */
    hubCommandOk?: boolean;
    /** Tick at which both messages go away. Not saved. */
    hubMessageUntil?: number;
  }
}

/** Steps an outcome message stays readable (10 s). */
const MESSAGE_STEPS = 600;

const TRANSFER_REFUSALS: Readonly<Record<StashTransferFailReason, string>> = {
  not_found: 'ITEM NOT FOUND.',
  locked: 'ITEM IS LOCKED. UNLOCK IT IN THE INVENTORY FIRST.',
  invalid_tab: 'NO SUCH TAB.',
  invalid_slot: 'NO SUCH SLOT.',
  slot_occupied: 'SLOT IS TAKEN.',
  stash_full: 'TAB FULL. CHOOSE ANOTHER TAB.',
  inventory_full: 'BAG FULL. NOTHING WAS MOVED.',
};

/** Restores the hub storage from a save. A new game and a save from before it get an empty one. */
export function initHubStorage(sim: SimInternal, save?: ExtendedSaveData): void {
  sim.stash = save?.stash ? structuredClone(save.stash) : createEmptyStash();
  sim.loadouts = save?.loadouts ? structuredClone(save.loadouts) : createEmptyLoadouts();
  sim.weaponRack = save?.weaponRack ? structuredClone(save.weaponRack) : undefined;
  const r = run(sim.world);
  sim.hubBounties = save?.hubBounties
    ? currentBountyTexts(capBountyRewards(structuredClone(save.hubBounties), r.level))
    : createHubBountiesState(must(sim.world.get(Clock)).seed, r.sectorsCleared + r.deaths, {
        level: r.level,
      });
}

const tickOf = (sim: Sim): number => must(sim.world.get(Clock)).tick;

function tellStash(sim: SimInternal, text: string, ok = true): void {
  sim.hubCommandOk = ok;
  sim.stashStatusMessage = text;
  sim.hubMessageUntil = tickOf(sim) + MESSAGE_STEPS;
}

function tellBounty(sim: SimInternal, text: string, ok = true): void {
  sim.hubCommandOk = ok;
  sim.bountyStatusMessage = text;
  sim.hubMessageUntil = tickOf(sim) + MESSAGE_STEPS;
}

function applyLoadout(sim: SimInternal, slot: number): void {
  const result = applyLoadoutPreset(sim.loadouts ?? [], slot, inventory(sim.world), { stash: sim.stash });
  if (!result.ok) {
    tellStash(sim, 'THIS PRESET IS EMPTY.', false);
    return;
  }
  applySkillLoadoutSave(sim, result.skills);
  sim.statsDirty = true;
  const stashed = result.missingItems.filter((m) => m.status === 'stashed').length;
  const gone = result.missingItems.length - stashed;
  // A warning without a missing item means that a piece could not be taken off.
  const kept = result.warnings.length - result.missingItems.length;
  const notes = [
    ...(stashed > 0 ? [`${stashed} IN STASH`] : []),
    ...(gone > 0 ? [`${gone} NO LONGER OWNED`] : []),
    ...(kept > 0 ? [`${kept} KEPT ON, BAG FULL`] : []),
  ];
  tellStash(sim, `PRESET ${slot + 1} APPLIED.${notes.length > 0 ? ` ${notes.join('. ')}.` : ''}`);
}

function quickPrep(sim: SimInternal): void {
  const ailments = getAilmentState(sim);
  const result = executeQuickPrep(inventory(sim.world), {
    level: run(sim.world).level,
    stimPrice: vendorStock(sim).stimPrice,
    activeAilments: {
      burn: ailments.burn.active,
      poison: ailments.poison.active,
      shock: ailments.shock.active,
    },
  });
  if (!result.ok) {
    tellStash(sim, `NOT ENOUGH SCRIP. NEEDS ${result.summary.totalCost}.`, false);
    return;
  }
  for (const ailment of result.cleansedAilments) cleanseAilment(sim, ailment, 'quick_prep');
  tellStash(
    sim,
    result.applied ? `READY. PAID ${result.scripSpent} SCRIP.` : 'NOTHING TO REFILL OR CLEANSE.',
  );
}

function claimBounty(sim: SimInternal, bountyId: string): void {
  const state = sim.hubBounties;
  const bounty = state?.bounties.find((b) => b.id === bountyId);
  if (!state || bounty?.status !== 'completed') return;
  const inv = inventory(sim.world);
  // claimBountyReward pays and marks the bounty even when its item does not fit, so ask first.
  if (inv.items.length >= INVENTORY_CAPACITY) {
    tellBounty(sim, 'BAG FULL. MAKE ROOM FOR THE REWARD, THEN CLAIM.', false);
    return;
  }
  const result = claimBountyReward(state, bountyId, inv);
  if (!result.ok) return;
  sim.hubBounties = result.state;
  tellBounty(
    sim,
    `PAID ${result.scripAwarded} SCRIP. ${result.item?.name.toUpperCase() ?? 'ITEM'} IS IN YOUR BAG.`,
  );
}

/** Applies one command of the outpost panels. Returns false when `cmd` is not one of them. */
export function applyHubStorageCommand(sim: SimInternal, cmd: Command): boolean {
  const inHub = run(sim.world).scene === 'hub';
  const stash = sim.stash;
  switch (cmd.type) {
    case 'stash_deposit': {
      if (!inHub || !stash) return true;
      const res = depositToStash(inventory(sim.world), stash, cmd.itemId);
      if (res.ok) tellStash(sim, `${res.item.name.toUpperCase()} STORED IN TAB ${res.tab + 1}.`);
      else if (res.reason === 'stash_full')
        tellStash(sim, `TAB ${stash.activeTab + 1} FULL. CHOOSE ANOTHER TAB.`, false);
      else tellStash(sim, TRANSFER_REFUSALS[res.reason], false);
      return true;
    }
    case 'recovery_take': {
      if (!inHub) return true;
      const bag = inventory(sim.world);
      const shelf = bag.recovery;
      const item = shelf?.find((i) => i.id === cmd.itemId);
      if (!shelf || !item) return true;
      if (!addItem(bag, item)) tellStash(sim, 'BAG FULL. MAKE ROOM FIRST.', false);
      else {
        shelf.splice(shelf.indexOf(item), 1);
        if (!shelf.length) delete bag.recovery;
        tellStash(sim, `${item.name.toUpperCase()} MOVED TO YOUR BAG.`);
      }
      return true;
    }
    case 'stash_withdraw': {
      if (!inHub || !stash) return true;
      const res = withdrawFromStash(inventory(sim.world), stash, { tab: cmd.tab, slot: cmd.slot });
      tellStash(
        sim,
        res.ok ? `${res.item.name.toUpperCase()} MOVED TO YOUR BAG.` : TRANSFER_REFUSALS[res.reason],
        res.ok,
      );
      return true;
    }
    case 'stash_tab':
      if (inHub && stash) selectStashTab(stash, cmd.tab);
      return true;
    case 'loadout_save': {
      if (!inHub || !sim.loadouts) return true;
      const saved = saveLoadoutPreset(sim.loadouts, cmd.slot, inventory(sim.world), {
        skills: serializeSkillLoadout(sim),
      });
      if (saved.ok) tellStash(sim, `CURRENT GEAR AND SKILLS SAVED AS PRESET ${cmd.slot + 1}.`);
      return true;
    }
    case 'loadout_apply':
      if (inHub && cmd.slot >= 0 && cmd.slot < LOADOUT_PRESET_COUNT) applyLoadout(sim, cmd.slot);
      return true;
    case 'quick_prep':
      if (inHub) quickPrep(sim);
      return true;
    case 'bulk_scrap': {
      if (!inHub) return true;
      const inv = inventory(sim.world);
      const preview = bulkScrapUnlockedTier1(inv);
      if (cmd.quote !== scrapQuote(preview.scrappedIds, preview.scripTally)) {
        tellStash(sim, 'JUNK CHANGED. REVIEW BEFORE SCRAPPING.', false);
        return true;
      }
      const res = bulkScrapUnlockedTier1(inv, { confirm: true });
      tellStash(
        sim,
        res.scrappedIds.length > 0
          ? `SCRAPPED ${res.scrappedIds.length}. RECEIVED ${res.scripTally} SCRIP.`
          : 'NO UNLOCKED TIER 1 JUNK IN THE BAG.',
        res.scrappedIds.length > 0,
      );
      return true;
    }
    case 'bounty_claim':
      if (inHub) claimBounty(sim, cmd.bountyId);
      return true;
    default:
      return false;
  }
}

/**
 * Counts what happened in this step on the bounty board. All bounties are about Sector 1, whose
 * "wings" (`clear_wings`) are the floors of its zones: one is clear when its exit opens.
 */
export function recordHubBountyEvents(sim: SimInternal): void {
  if (sim.hubMessageUntil !== undefined && tickOf(sim) >= sim.hubMessageUntil) {
    sim.stashStatusMessage = null;
    sim.bountyStatusMessage = null;
    sim.hubMessageUntil = undefined;
  }
  let state = sim.hubBounties;
  if (!state || sim.events.length === 0) return;
  const r = run(sim.world);

  // A travel puts its level event first; the events behind it belong to the arrival.
  if (sim.events.some((ev) => ev.type === 'level')) {
    if (r.scene === 'hub' && state.bounties.every((b) => b.status === 'claimed')) {
      sim.hubBounties = refreshShiftBounties(state, state.runCount + 1, {
        level: r.level,
      });
    }
    return;
  }
  if (r.scene !== 'tenement' || inActivePrologue(sim)) return;

  const bossEntity = liveSector1States.get(sim.world)?.bossEntity as number | null | undefined;
  const add = (kind: BountyObjectiveKind, amount = 1): void => {
    if (state) state = recordBountyProgress(state, kind, amount).state;
  };
  for (const ev of sim.events) {
    if (ev.type === 'death') {
      add('kill_enemies');
      if (ev.elite) add('kill_rares');
      if (ev.kind === 'understudy' || ev.entity === bossEntity) add('defeat_boss');
    } else if (ev.type === 'propBreak') {
      if (ev.kind.startsWith('crate#')) add('break_crates');
    } else if (ev.type === 'pickup') {
      if (ev.what === 'scrip') add('extract_scrip', ev.amount);
    } else if (ev.type === 'exitOpen') {
      add('clear_wings');
    }
  }
  sim.hubBounties = state;
}
