/** One text per outpost panel that changes when the panel has to be filled again. */
import type { Sector2ProgressionOps } from '../../sim/content/contracts';
import { ensureDefaultSectorsRegistered, getSectorModule, getSectorOps } from '../../sim/content/registry';
import type { LoadoutPreset } from '../../sim/economy/loadouts';
import type { StashState } from '../../sim/economy/stash';
import { HUB_OPERATOR_IDS } from '../../sim/npc/hubProgression';
import { observeWorld } from '../../sim/observations';
import type { Sim } from '../../sim/sim';
import type { AilmentState } from '../../sim/systems/ailments';
import { type SimWithOutpost, toSeenBeatList } from '../contracts/outpostSnapshots';

/** Changes whenever the stash panel has something new to show: stash, presets, bag, scrip, ailments. */
export function stashKey(
  sim: Sim,
  fallbackStash: StashState,
  fallbackPresets: readonly (LoadoutPreset | null)[],
  ailmentState: AilmentState,
): string {
  const simOut = sim as unknown as SimWithOutpost;
  const inv = observeWorld(sim).inventory;
  const run = observeWorld(sim).run;
  const stock = observeWorld(sim).stock;
  const stash = simOut.stash ?? simOut.hubLoop?.hubStorage?.stash ?? fallbackStash;
  const presets = simOut.loadouts ?? simOut.presets ?? fallbackPresets;

  let stashSig = `${stash.activeTab}`;
  for (let t = 0; t < stash.tabs.length; t++) {
    const tab = stash.tabs[t];
    if (!tab) continue;
    for (let s = 0; s < tab.length; s++) {
      const it = tab[s];
      if (it) stashSig += `|${t}:${s}:${it.id}:${it.locked === true ? 1 : 0}`;
    }
  }

  let presetSig = '';
  for (let i = 0; i < presets.length; i++) {
    const p = presets[i];
    if (!p) {
      presetSig += '-';
    } else {
      const eq = p.equipped;
      presetSig += `${p.name}:${eq.weapon ?? 0},${eq.head ?? 0},${eq.chest ?? 0},${eq.gloves ?? 0},${eq.boots ?? 0},${eq.lanyard ?? 0}:${p.skills.join(',')};`;
    }
  }

  let bagSig = '';
  if (inv) {
    for (let i = 0; i < inv.items.length; i++) {
      const it = inv.items[i];
      if (it) bagSig += `${it.id}:${it.tier}:${it.value}:${it.locked === true ? 1 : 0}:${it.junk ? 1 : 0};`;
    }
  }

  return [
    stashSig,
    presetSig,
    inv?.currencies.scrip ?? 0,
    inv?.stims ?? 0,
    run?.level ?? 1,
    stock?.stimPrice ?? 0,
    ailmentState.burn.active ? 1 : 0,
    ailmentState.poison.active ? 1 : 0,
    ailmentState.shock.active ? 1 : 0,
    bagSig,
    inv?.recovery?.map((it) => it.id).join(','),
    simOut.stashStatusMessage ?? '',
  ].join('#');
}

/** The same for the bounty board. */
export function bountiesKey(sim: Sim): string {
  const simOut = sim as unknown as SimWithOutpost;
  const run = observeWorld(sim).run;
  const clock = observeWorld(sim);
  ensureDefaultSectorsRegistered();
  const zoneSig = getSectorModule('sector1')?.getHudSummary(sim).clearanceKey ?? '';
  const zone2Sig = getSectorModule('sector2')?.getHudSummary(sim).clearanceKey ?? '';
  const out2 =
    (run?.depth ?? 0) === 1
      ? getSectorOps<Sector2ProgressionOps>('sector2')?.getOutpost2HubHudState(sim)
      : null;
  const out2Sig = out2 ? `${out2.restockTier}:${out2.standingPoints}:${out2.capstoneDefeated ? 1 : 0}` : '';
  const explicit = simOut.hubBounties ?? simOut.bounties;
  const explicitSig = explicit
    ? `${explicit.seed}:${explicit.runCount}:${explicit.highestUnlockedWing}:${explicit.selectedDeployWing}:${explicit.bounties.map((b) => `${b.id}:${b.progress}:${b.status}`).join(',')}`
    : 'auto';

  return [
    clock?.seed ?? 7,
    run?.depth ?? 0,
    run?.level ?? 1,
    run?.sectorsCleared ?? 0,
    run?.bestDepth ?? 0,
    run?.deaths ?? 0,
    run?.friction ?? 0,
    zoneSig,
    zone2Sig,
    out2Sig,
    explicitSig,
  ].join('#');
}

/** The same for the telemetry wall. */
export function telemetryKey(
  sim: Sim,
  seenBeatIds: ReadonlySet<string> | readonly string[] | undefined,
): string {
  const simOut = sim as unknown as SimWithOutpost;
  const run = observeWorld(sim).run;
  ensureDefaultSectorsRegistered();
  const zoneSig = getSectorModule('sector1')?.getHudSummary(sim).clearanceKey ?? '';
  const zone2Sig = getSectorModule('sector2')?.getHudSummary(sim).clearanceKey ?? '';
  const out2 =
    (run?.depth ?? 0) === 1
      ? getSectorOps<Sector2ProgressionOps>('sector2')?.getOutpost2HubHudState(sim)
      : null;
  const out2Sig = out2 ? `${out2.restockTier}:${out2.standingPoints}:${out2.capstoneDefeated ? 1 : 0}` : '';
  const explicitWall = simOut.telemetryWall ?? simOut.hubLoop?.telemetryWall;
  const wallSig = explicitWall
    ? `${explicitWall.wingsCleared}:${explicitWall.zonesCleared ?? ''}:${explicitWall.raresNeutralized}:${explicitWall.bossDefeated ? 1 : 0}:${explicitWall.fastestExtractionTicks ?? 'null'}:${(explicitWall.clearedZoneIds ?? []).join(',')}`
    : 'auto';
  const explicitDebrief = simOut.debriefs ?? simOut.hubLoop?.debriefs;
  let debriefSig = 'auto';
  if (explicitDebrief) {
    debriefSig = HUB_OPERATOR_IDS.map((id) => {
      const op = explicitDebrief.operators[id];
      return 'unreadCount' in op
        ? `${op.unreadCount}:${op.unreadTopics.join(',')}`
        : op.unreadTopics.join(',');
    }).join('|');
  }
  const seenSig = toSeenBeatList(simOut.seenBeatIds, seenBeatIds).sort().join(',');

  return [
    run?.depth ?? 0,
    run?.sectorsCleared ?? 0,
    run?.deaths ?? 0,
    simOut.raresNeutralized ?? 0,
    simOut.fastestExtractionTicks ?? 'null',
    zoneSig,
    zone2Sig,
    out2Sig,
    wallSig,
    debriefSig,
    sim.storyEnding?.() ?? '',
    seenSig,
  ].join('#');
}
