/** Change keys and zero-alloc dirty guards for the three outpost panels (stash, bounties, telemetry wall). */
import type { Sector2ProgressContract, Sector2ProgressionOps } from '../../sim/content/contracts';
import { ensureDefaultSectorsRegistered, getSectorModule, getSectorOps } from '../../sim/content/registry';
import type { LoadoutPreset, StashState } from '../../sim/economy';
import { HUB_OPERATOR_IDS } from '../../sim/npc/hubProgression';
import { observeWorld } from '../../sim/observations';
import { type AilmentState, getSector1Progress } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import { type SimWithOutpost, toSeenBeatList } from '../contracts/outpostSnapshots';

const hasOwn = Object.prototype.hasOwnProperty;

interface SimPanelExtra extends SimWithOutpost {
  readonly sector2Progress?: Sector2ProgressContract;
  readonly outpostServices?: {
    readonly maxSector: number;
    readonly hubs: {
      readonly hub_foundry: {
        readonly unlocked: boolean;
        readonly standingPoints: number;
        readonly standingTier: number;
        readonly restockCycle: number;
      };
    };
  };
  readonly act2Hazards?: {
    readonly thermalMeter: number;
    readonly hub?: {
      readonly restockTier: number;
      readonly unlockedConsumableIds: readonly string[];
      readonly consumableInventory: Readonly<Record<string, number>>;
      readonly heatShield: {
        readonly active: boolean;
        readonly shieldCharge: number;
        readonly maxShieldCharge: number;
      };
    };
  };
}

interface Tape {
  begin(): void;
  put(v: unknown): void;
  end(): boolean;
  reset(): void;
}

/** Cursor-based zero-alloc value tape: exact strict comparison against prior frame without strings/arrays. */
function createTape(): Tape {
  const buf: unknown[] = [];
  let idx = 0;
  let dirty = true;
  let init = false;
  return {
    begin() {
      idx = 0;
      dirty = !init;
    },
    put(v: unknown) {
      if (!dirty && (idx >= buf.length || !Object.is(buf[idx], v))) dirty = true;
      if (dirty) buf[idx] = v;
      idx++;
    },
    end(): boolean {
      if (idx !== buf.length) {
        dirty = true;
        buf.length = idx;
      }
      init = true;
      return dirty;
    },
    reset() {
      init = false;
      buf.length = 0;
    },
  };
}

function putSectorHub(t: Tape, sim: Sim, depth: number): void {
  const s1 = getSector1Progress(sim);
  const a0 = s1.zones.corroded_noir;
  const a1 = s1.zones.subdeck_media;
  const a2 = s1.zones.cyanotype_vault;
  t.put(a0.status);
  t.put(a1.status);
  t.put(a2.status);
  t.put(
    (a0.bossDefeated ? 1 : 0) |
      (a0.mapEmptied ? 2 : 0) |
      (a1.bossDefeated ? 4 : 0) |
      (a1.mapEmptied ? 8 : 0) |
      (a2.bossDefeated ? 16 : 0) |
      (a2.mapEmptied ? 32 : 0) |
      (s1.canAccessOutpost2 ? 64 : 0),
  );
  t.put(s1.outpost2GateState);

  const extra = sim as unknown as SimPanelExtra;
  const s2 = extra.sector2Progress;
  const b0 = s2?.zones.sodium_lightbox;
  const b1 = s2?.zones.ferrofluid_forge;
  const b2 = s2?.zones.amber_dew;
  t.put(b0?.status);
  t.put(b1?.status);
  t.put(b2?.status);
  t.put(
    (b0?.bossDefeated ? 1 : 0) |
      (b0?.mapEmptied ? 2 : 0) |
      (b1?.bossDefeated ? 4 : 0) |
      (b1?.mapEmptied ? 8 : 0) |
      (b2?.bossDefeated ? 16 : 0) |
      (b2?.mapEmptied ? 32 : 0) |
      (s2?.canAccessOutpost3 ? 64 : 0),
  );
  t.put(s2?.outpost3GateState);

  if (depth !== 1) return;
  const os = extra.outpostServices;
  const fHub = os?.hubs.hub_foundry;
  t.put(os?.maxSector ?? 0);
  t.put(fHub?.unlocked ?? false);
  t.put(fHub?.standingPoints ?? 0);
  t.put(fHub?.standingTier ?? 1);
  t.put(fHub?.restockCycle ?? 0);
  const haz = extra.act2Hazards;
  const hub = haz?.hub;
  const hs = hub?.heatShield;
  t.put(haz?.thermalMeter ?? 0);
  t.put(hub?.restockTier ?? 1);
  t.put(hs?.active === true);
  t.put(hs?.shieldCharge ?? 0);
  t.put(hs?.maxShieldCharge ?? 0);
  const health = observeWorld(sim).players[0]?.health;
  t.put(health?.hp ?? 0);
  t.put(health?.max ?? 0);
  const unIds = hub?.unlockedConsumableIds;
  t.put(unIds ? unIds.length : 0);
  if (unIds) for (let i = 0; i < unIds.length; i++) t.put(unIds[i]);
  const cInv = hub?.consumableInventory;
  if (cInv) {
    for (const k in cInv) {
      if (!hasOwn.call(cInv, k)) continue;
      t.put(k);
      t.put(cInv[k]);
    }
  }
}

/** Zero-alloc steady-state dirty checker for the Stash panel. */
export function createStashDirtyCheck() {
  const t = createTape();
  return {
    changed(
      sim: Sim,
      fallbackStash: StashState,
      fallbackPresets: readonly (LoadoutPreset | null)[],
      ailments: AilmentState,
    ): boolean {
      const simOut = sim as unknown as SimWithOutpost;
      const world = observeWorld(sim);
      const inv = world.inventory;
      const run = world.run;
      const stock = world.stock;
      const stash = simOut.stash ?? simOut.hubLoop?.hubStorage?.stash ?? fallbackStash;
      const presets = simOut.loadouts ?? simOut.presets ?? fallbackPresets;

      t.begin();
      t.put(sim);
      t.put(inv?.currencies.scrip ?? 0);
      t.put(inv?.stims ?? 0);
      t.put(run?.level ?? 1);
      t.put(run?.depth ?? 0);
      t.put(stock?.stimPrice ?? 0);
      t.put(
        (ailments.burn.active ? 1 : 0) | (ailments.poison.active ? 2 : 0) | (ailments.shock.active ? 4 : 0),
      );
      t.put(simOut.stashStatusMessage ?? '');

      if (inv) {
        t.put(inv.items.length);
        for (let i = 0; i < inv.items.length; i++) {
          const it = inv.items[i];
          t.put(it ? it.id : -1);
          t.put(it ? it.tier | ((it.locked === true ? 1 : 0) << 4) | ((it.junk ? 1 : 0) << 5) : 0);
          t.put(it ? it.value : 0);
        }
        const rec = inv.recovery;
        t.put(rec ? rec.length : -1);
        if (rec) for (let i = 0; i < rec.length; i++) t.put(rec[i]?.id ?? -1);
      } else {
        t.put(-1);
      }

      t.put(stash.activeTab);
      t.put(stash.tabs.length);
      for (let ti = 0; ti < stash.tabs.length; ti++) {
        const tab = stash.tabs[ti];
        if (!tab) continue;
        for (let s = 0; s < tab.length; s++) {
          const it = tab[s];
          if (!it) continue;
          t.put((ti << 16) | (s << 1) | (it.locked === true ? 1 : 0));
          t.put(it.id);
        }
      }

      t.put(presets.length);
      for (let i = 0; i < presets.length; i++) {
        const p = presets[i];
        if (!p) {
          t.put(null);
          continue;
        }
        const eq = p.equipped;
        t.put(p.name);
        t.put(eq.weapon ?? 0);
        t.put(eq.head ?? 0);
        t.put(eq.chest ?? 0);
        t.put(eq.gloves ?? 0);
        t.put(eq.boots ?? 0);
        t.put(eq.lanyard ?? 0);
        t.put(p.skills.length);
        for (let k = 0; k < p.skills.length; k++) t.put(p.skills[k] ?? null);
      }
      return t.end();
    },
    reset(): void {
      t.reset();
    },
  };
}

/** Zero-alloc steady-state dirty checker for the Bounties panel. */
export function createBountiesDirtyCheck() {
  const t = createTape();
  return {
    changed(sim: Sim): boolean {
      const simOut = sim as unknown as SimWithOutpost;
      const world = observeWorld(sim);
      const run = world.run;
      const depth = run?.depth ?? 0;
      const explicit = simOut.hubBounties ?? simOut.bounties ?? null;

      t.begin();
      t.put(sim);
      t.put(world.seed ?? 7);
      t.put(depth);
      t.put(run?.level ?? 1);
      t.put(run?.sectorsCleared ?? 0);
      t.put(run?.deaths ?? 0);
      t.put(run?.friction ?? 0);
      putSectorHub(t, sim, depth);

      if (explicit) {
        t.put(1);
        t.put(explicit.seed);
        t.put(explicit.runCount);
        t.put(explicit.highestUnlockedWing);
        t.put(explicit.selectedDeployWing);
        t.put(explicit.bounties.length);
        for (let i = 0; i < explicit.bounties.length; i++) {
          const b = explicit.bounties[i];
          t.put(b?.id);
          t.put(b?.progress);
          t.put(b?.status);
        }
      } else {
        t.put(0);
      }
      return t.end();
    },
    reset(): void {
      t.reset();
    },
  };
}

/** Zero-alloc steady-state dirty checker for the Telemetry Wall panel. */
export function createTelemetryDirtyCheck() {
  const t = createTape();
  const putBeat = (id: string): void => t.put(id);
  const putBeats = (beats: ReadonlySet<string> | readonly string[] | undefined): void => {
    if (!beats) {
      t.put(-1);
      return;
    }
    if (Array.isArray(beats)) {
      t.put(beats.length);
      for (let i = 0; i < beats.length; i++) t.put(beats[i]);
      return;
    }
    const set = beats as ReadonlySet<string>;
    t.put(set.size);
    set.forEach(putBeat);
  };

  return {
    changed(sim: Sim, seenBeatIds: ReadonlySet<string> | readonly string[] | undefined): boolean {
      const simOut = sim as unknown as SimWithOutpost;
      const run = observeWorld(sim).run;
      const depth = run?.depth ?? 0;
      const wall = simOut.telemetryWall ?? simOut.hubLoop?.telemetryWall ?? null;
      const debrief = simOut.debriefs ?? simOut.hubLoop?.debriefs ?? null;

      t.begin();
      t.put(sim);
      t.put(depth);
      t.put(run?.sectorsCleared ?? 0);
      t.put(run?.deaths ?? 0);
      t.put(sim.sector1Record?.rares ?? 0);
      t.put(sim.sector1Record?.fastestTicks ?? null);
      t.put(sim.storyEnding?.() ?? '');
      putSectorHub(t, sim, depth);

      if (wall) {
        t.put(1);
        t.put(wall.wingsCleared);
        t.put(wall.zonesCleared);
        t.put(wall.raresNeutralized);
        t.put(wall.bossDefeated);
        t.put(wall.fastestExtractionTicks);
        const ids = wall.clearedZoneIds;
        t.put(ids ? ids.length : -1);
        if (ids) for (let i = 0; i < ids.length; i++) t.put(ids[i]);
      } else {
        t.put(0);
      }

      if (debrief) {
        t.put(1);
        for (let i = 0; i < HUB_OPERATOR_IDS.length; i++) {
          const op = debrief.operators[HUB_OPERATOR_IDS[i] as (typeof HUB_OPERATOR_IDS)[number]];
          t.put('unreadCount' in op ? op.unreadCount : -1);
          t.put(op.unreadTopics.length);
          for (let k = 0; k < op.unreadTopics.length; k++) t.put(op.unreadTopics[k]);
        }
      } else {
        t.put(0);
      }

      putBeats(simOut.seenBeatIds);
      putBeats(seenBeatIds);
      return t.end();
    },
    reset(): void {
      t.reset();
    },
  };
}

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
    sim.sector1Record?.rares ?? 0,
    sim.sector1Record?.fastestTicks ?? 'null',
    zoneSig,
    zone2Sig,
    out2Sig,
    wallSig,
    debriefSig,
    sim.storyEnding?.() ?? '',
    seenSig,
  ].join('#');
}
