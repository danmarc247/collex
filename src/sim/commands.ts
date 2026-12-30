import { applyDebugCommand, isDebugCommand } from './debugSandbox';
import { applyEconomyCommand, scrapValue } from './economy';
import { exchangeSocketGem, findOwned, isItemOrSocketLocked, toggleItemLock } from './items';
import {
  applyAilmentBuildup,
  applyHubStorageCommand,
  assignSkillToSlot,
  CHASSIS_PROFILES,
  creditOutpostCalibration,
  dropForeignChassisSkills,
  emit,
  finaleSay,
  getActiveChassisProfile,
  getChassisRespecCost,
  getSkillLoadout,
  hasEquipmentChanged,
  inventory,
  isCampaignCleared,
  MANUAL_GEAR_PICKUP_RADIUS,
  normalizeCharacterLevel,
  pickupNearestItemDrop,
  refreshStats,
  restockLevel,
  run,
  type SimInternal,
  type SkillSlotIndex,
  setActiveChassisProfile,
  simCommand,
  swapSkillSlots,
  syncPassivesForLevel,
  updateNear,
  vendorStock,
} from './systems';
import { type Actions, noActions } from './world/actions';

function isSkillSlot(slot: number): slot is SkillSlotIndex {
  return Number.isInteger(slot) && slot >= 0 && slot < 4;
}

/** Drain the batch in input order. Debug commands remain available in every flow. */
export function applyCommands(sim: SimInternal, actions: Actions): void {
  if (actions.commands.length === 0) return;
  const queue = actions.commands.splice(0, actions.commands.length);
  // A respawn restores play immediately. Commands queued with it still belong
  // to the death screen and must not act on the restored inventory.
  let deathScreen = false;
  for (const cmd of queue) {
    if (cmd.type === 'god_mode') {
      sim.god = cmd.on;
      continue;
    }
    if (isDebugCommand(cmd)) {
      applyDebugCommand(sim, cmd);
      // A crowd changes only enemies. Keep any earlier invalidation in this batch.
      if (cmd.type !== 'spawn_enemy') sim.statsDirty = true;
      continue;
    }
    deathScreen ||= run(sim.world).flow === 'dead';
    if (deathScreen && cmd.type !== 'respawn') continue;
    if (cmd.type === 'finale') {
      finaleSay(sim, cmd.say);
      continue;
    }
    if (cmd.type === 'apply_ailment') {
      applyAilmentBuildup(sim, cmd.ailment, cmd.amount);
      continue;
    }
    if (cmd.type === 'assign_skill') {
      if (sim.statsDirty || hasEquipmentChanged(sim)) refreshStats(sim);
      else syncPassivesForLevel(sim);
      if (isSkillSlot(cmd.slot)) {
        assignSkillToSlot(sim, cmd.slot, cmd.skillId);
      }
      continue;
    }
    if (cmd.type === 'swap_skill_slots') {
      if (sim.statsDirty || hasEquipmentChanged(sim)) refreshStats(sim);
      else syncPassivesForLevel(sim);
      if (isSkillSlot(cmd.a) && isSkillSlot(cmd.b)) {
        swapSkillSlots(getSkillLoadout(sim), cmd.a, cmd.b);
      }
      continue;
    }
    if (cmd.type === 'socket') {
      const inv = inventory(sim.world);
      const frame = findOwned(inv, cmd.frameId);
      const gem = inv.items.find((it) => it.id === cmd.gemId);
      if (
        !frame?.sockets ||
        !gem ||
        (gem.kind !== 'lens' && gem.kind !== 'cue') ||
        frame.locked ||
        gem.locked ||
        frame.sockets[gem.kind]?.locked
      ) {
        emit(sim, { type: 'vendor', station: 'proptable', action: 'denied', item: null });
        continue;
      }
      if (!exchangeSocketGem(inv, frame.sockets, gem.kind, gem)) continue;
      emit(sim, { type: 'vendor', station: 'proptable', action: 'socket', item: frame });
      sim.statsDirty = true;
      continue;
    }
    if (cmd.type === 'unsocket') {
      const inv = inventory(sim.world);
      const frame = findOwned(inv, cmd.frameId);
      if (!frame?.sockets || (cmd.socketSlot !== 'lens' && cmd.socketSlot !== 'cue')) {
        continue;
      }
      if (frame.locked || frame.sockets[cmd.socketSlot]?.locked) {
        emit(sim, { type: 'vendor', station: 'proptable', action: 'denied', item: null });
        continue;
      }
      if (!exchangeSocketGem(inv, frame.sockets, cmd.socketSlot, null)) continue;
      emit(sim, { type: 'vendor', station: 'proptable', action: 'socket', item: frame });
      sim.statsDirty = true;
      continue;
    }
    if (cmd.type === 'toggle_lock') {
      toggleItemLock(inventory(sim.world), cmd.itemId);
      continue;
    }
    if (cmd.type === 'toggle_junk') {
      const inv = inventory(sim.world);
      const item = inv.items.find((it) => it.id === cmd.itemId);
      if (!item) continue;
      if (isItemOrSocketLocked(item)) {
        item.junk = false;
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'Item is locked — unlock before marking as junk.' });
        continue;
      }
      item.junk = !item.junk;
      continue;
    }
    if (cmd.type === 'salvage_junk') {
      const inv = inventory(sim.world);
      const kept: typeof inv.items = [];
      let salvagedCount = 0;
      let tapeGain = 0;
      for (const item of inv.items) {
        if (item.junk === true && !isItemOrSocketLocked(item)) {
          salvagedCount += 1;
          tapeGain += item.kind === 'prop' ? 1 : scrapValue(item);
          emit(sim, { type: 'vendor', station: 'proptable', action: 'scrap', item });
        } else {
          kept.push(item);
        }
      }
      if (salvagedCount > 0) {
        inv.items = kept;
        inv.currencies.tape += tapeGain;
        sim.statsDirty = true;
      }
      continue;
    }
    if (cmd.type === 'respec_chassis') {
      const r = run(sim.world);
      if (r.scene !== 'hub') continue;
      if (!Object.hasOwn(CHASSIS_PROFILES, cmd.profileId)) continue;
      if (getActiveChassisProfile(sim) === cmd.profileId) continue;
      const unitLevel = normalizeCharacterLevel(r.level);
      const scripCost = getChassisRespecCost(unitLevel);
      const inv = inventory(sim.world);
      const availableScrip = Math.max(0, Math.floor(inv.currencies.scrip));
      if (scripCost > 0) {
        if (availableScrip < scripCost) continue;
        inv.currencies.scrip = Math.max(0, availableScrip - scripCost);
      }
      setActiveChassisProfile(sim, cmd.profileId);
      dropForeignChassisSkills(sim);
      continue;
    }
    if (applyHubStorageCommand(sim, cmd)) continue;
    if (cmd.type === 'pickup_item') {
      pickupNearestItemDrop(sim, MANUAL_GEAR_PICKUP_RADIUS, cmd.dropEntityId);
      continue;
    }
    updateNear(sim);
    if (simCommand(sim, cmd)) continue;
    const applied = trade(sim, cmd);
    if (applied && cmd.type === 'calibrate') creditOutpostCalibration(sim);
    sim.statsDirty = true;
  }
}

// The linked counters at the gate still use the local stock, prices and item checks.
function sharedCounter(cmd: Actions['commands'][number]) {
  switch (cmd.type) {
    case 'buy':
      return cmd.station;
    case 'buyback':
    case 'sell':
      return 'merchant';
    case 'gamble':
      return 'vending';
    case 'workshop':
      return 'dubbing';
    case 'scrap':
    case 'calibrate':
      return 'proptable';
    default:
      return undefined;
  }
}

function trade(sim: SimInternal, cmd: Actions['commands'][number]): boolean {
  const r = run(sim.world);
  return applyEconomyCommand(cmd, {
    inv: inventory(sim.world),
    stock: vendorStock(sim),
    rng: sim.rng.loot,
    near: r.scene === 'hub' && isCampaignCleared(sim) ? (sharedCounter(cmd) ?? r.nearStation) : r.nearStation,
    events: sim.events,
    level: restockLevel(sim),
    characterLevel: Math.max(1, r.level),
    friction: r.friction,
  });
}

/** Only synchronous panel operations can run while the simulation clock is stopped. */
export function transactHub(sim: SimInternal, command: Actions['commands'][number]): boolean {
  const state = run(sim.world);
  if (state.scene !== 'hub' || state.flow === 'dead') return false;
  if (command.type === 'buy' || command.type === 'buyback') {
    updateNear(sim);
    return trade(sim, command);
  }
  if (command.type === 'respec_chassis') {
    if (getActiveChassisProfile(sim) === command.profileId) return false;
    const actions = noActions();
    actions.commands.push(command);
    applyCommands(sim, actions);
    if (getActiveChassisProfile(sim) !== command.profileId) return false;
    refreshStats(sim);
    return true;
  }
  sim.hubCommandOk = false;
  if (!applyHubStorageCommand(sim, command)) return false;
  if (command.type === 'stash_tab') return sim.stash?.activeTab === command.tab;
  if (sim.statsDirty || hasEquipmentChanged(sim)) refreshStats(sim);
  return Boolean(sim.hubCommandOk);
}
