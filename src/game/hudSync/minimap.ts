import { observeWorld } from '../../sim/observations';

/** What the minimap shows: rooms, dots, crates, remembered threats and awake packs. */

import type { StationKind } from '../../sim/level';
import type { DebriefBeaconsSnapshot } from '../../sim/npc/hubProgression';
import { shouldRevealStragglerPings, stationAvailable } from '../../sim/systems';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import type { HudState, MinimapDot } from '../contracts/hudState';
import {
  createPackAccumulator,
  createThreatMemory,
  type MinimapFeed,
  type MinimapPack,
  type MinimapRoom,
  type MinimapThreat,
} from '../contracts/minimapData';
import { createOperatorDebriefs, openDebriefs } from '../contracts/operatorDebriefs';
import { crewServices, type HubCrewAnchor, shiftContact } from '../contracts/shiftContact';
import { createCleanupRoute } from './cleanupRoute';
import { HUD_SYNC } from './tuning.data';

interface Spot {
  x: number;
  z: number;
}

/** What the pass over the enemies found, as far as the map needs it. */
interface LastHostiles {
  readonly alive: number;
  readonly stragglers: readonly Spot[];
  readonly stragglerCount: number;
  readonly boss: { readonly id: number };
}

const RANGE2 = HUD_SYNC.minimapRange ** 2;

/**
 * The world is read again every `minimapScanInterval`, and at once after an event that changes the map.
 * Enemies and drops come from the passes that read them anyway (`enemy`, `drop`), so no query runs twice.
 * All lists and their entries are reused from scan to scan.
 */
export function createMinimapFeed() {
  // Seen elites and bosses are remembered per level.
  const threatMemory = createThreatMemory(HUD_SYNC.minimapRange);
  let lastLevel: unknown = null;
  let lastNav: Sim['nav'] | undefined;
  let revision: number | undefined;
  let mapRev = 0;
  let map: HudState['map'] | null = null;
  let rooms: MinimapRoom[] = [];
  const dotPool: MinimapDot[] = [];
  const dots: MinimapDot[] = [];
  const livingPool: MinimapThreat[] = [];
  const living: MinimapThreat[] = [];
  const awakePool: (Spot & { pack: number })[] = [];
  const awake: (Spot & { pack: number })[] = [];
  const crates: Spot[] = [];
  let cratesDirty = true;
  let timer: number = HUD_SYNC.minimapScanInterval;
  let scanning = false;
  const readDebriefs = createOperatorDebriefs();
  let debriefs: DebriefBeaconsSnapshot | null = null;
  let lastTraining = 30;
  let lastGuided: StationKind | null = null;
  const packCentresInto = createPackAccumulator();
  const threats: MinimapThreat[] = [];
  const packs: MinimapPack[] = [];
  const cleanupRoute = createCleanupRoute();
  const stragglers: Spot[] = [];
  const feed: MinimapFeed = { rooms, crates, threats, packs, stragglers };

  const addDot = (
    x: number,
    z: number,
    kind: MinimapDot['kind'],
    station?: StationKind,
    guided?: boolean,
    tier?: number,
  ): void => {
    const unread = station && debriefs && openDebriefs(debriefs, station).length > 0 ? true : undefined;
    let d = dotPool[dots.length];
    if (!d) {
      d = { x, z, kind, station, unread, guided, tier };
      dotPool[dots.length] = d;
    } else {
      d.x = x;
      d.z = z;
      d.kind = kind;
      d.station = station;
      d.unread = unread;
      d.guided = guided;
      d.tier = tier;
    }
    dots.push(d);
  };
  const addLiving = (id: number, x: number, z: number, kind: MinimapThreat['kind']): void => {
    let t = livingPool[living.length];
    if (!t) {
      t = { id, x, z, kind };
      livingPool[living.length] = t;
    } else {
      t.id = id;
      t.x = x;
      t.z = z;
      t.kind = kind;
    }
    living.push(t);
  };
  const addAwake = (pack: number, x: number, z: number): void => {
    let a = awakePool[awake.length];
    if (!a) {
      a = { pack, x, z };
      awakePool[awake.length] = a;
    } else {
      a.pack = pack;
      a.x = x;
      a.z = z;
    }
    awake.push(a);
  };

  /** Notes what this frame's events change; true when the map has to be read again at once. */
  const readEvents = (events: readonly SimEvent[]): boolean => {
    let changed = false;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (!e) continue;
      if (e.type === 'level' || e.type === 'propBreak') cratesDirty = true;
      if (
        e.type === 'level' ||
        e.type === 'exitOpen' ||
        (e.type === 'drop' && e.tier >= 4) ||
        e.type === 'pickup' ||
        e.type === 'death'
      )
        changed = true;
      if (e.type === 'hit' && e.killed) changed = true;
    }
    return changed;
  };

  return {
    /** Same array every frame. */
    dots,
    /** Same object every frame. */
    feed,
    /** Starts a frame. Returns true when the level is a new one. */
    begin(sim: Sim, events: readonly SimEvent[], dt: number, training = 30): boolean {
      const changed = readEvents(events);
      const { level } = sim;
      const levelChanged = level !== lastLevel;
      feed.tick = observeWorld(sim).tick;
      if (lastNav !== sim.nav || revision !== sim.nav.walkRevision) {
        lastNav = sim.nav;
        revision = sim.nav.walkRevision;
        feed.grid = { w: sim.nav.w, h: sim.nav.h, walk: sim.nav.walk.slice() };
      }
      if (levelChanged) {
        lastLevel = level;
        mapRev++;
        threatMemory.reset();
        rooms = level.rooms.map(({ x, y, w, h, kind, anchor }) => ({ x, y, w, h, kind, anchor }));
        cratesDirty = true;
        map = {
          w: level.w,
          h: level.h,
          tiles: level.tiles,
          rev: mapRev,
          finale: level.tilesetId === 'wet_room_finale',
        };
      }
      timer += dt;
      const run = observeWorld(sim).run;
      const inOutpostOne = level.theme === 'hub' && run?.depth === 0;
      const report = inOutpostOne ? readDebriefs(sim) : null;
      const guided =
        level.theme === 'hub' && (run?.depth ?? 0) <= 1 ? shiftContact(sim.shiftIntro?.beat) : null;
      scanning =
        (inOutpostOne ? training : 30) !== lastTraining ||
        guided !== lastGuided ||
        report !== debriefs ||
        levelChanged ||
        changed ||
        timer >= HUD_SYNC.minimapScanInterval;
      debriefs = report;
      lastGuided = guided;
      lastTraining = inOutpostOne ? training : 30;
      if (scanning) {
        timer = 0;
        dots.length = 0;
        living.length = 0;
        awake.length = 0;
      }
      return levelChanged;
    },
    /** A living enemy; `d2` is its squared distance to the player. */
    enemy(
      id: number,
      E: { readonly awake: boolean; readonly elite: boolean; readonly pack: number },
      at: Spot,
      boss: boolean,
      d2: number,
    ): void {
      if (!scanning) return;
      if (E.elite || boss) addLiving(id, at.x, at.z, boss ? 'boss' : 'elite');
      if (E.awake) addAwake(E.pack, at.x, at.z);
      if (!E.elite && !boss && d2 <= RANGE2) addDot(at.x, at.z, 'enemy');
    },
    drop(at: Spot, d2: number, tier = 0): void {
      if (scanning && (tier >= 5 || (tier === 4 && d2 <= RANGE2)))
        addDot(at.x, at.z, 'drop', undefined, undefined, tier);
    },
    /** After the passes over enemies and drops: stations, threats, packs, crates and the last hostiles. */
    finish(
      sim: Sim,
      exitOpen: boolean,
      player: Spot,
      enemies: LastHostiles,
      crew?: readonly HubCrewAnchor[],
    ): void {
      // A boss has its own mark and bar. Live positions: the clearance snapshot keeps those of the last kill.
      const pinged =
        sim.level.theme !== 'hub' && enemies.boss.id === -1 && shouldRevealStragglerPings(enemies.alive);
      stragglers.length = pinged ? enemies.stragglerCount : 0;
      for (let i = 0; i < stragglers.length; i++) {
        const from = enemies.stragglers[i] as Spot;
        const to = stragglers[i];
        if (to) {
          to.x = from.x;
          to.z = from.z;
        } else stragglers[i] = { x: from.x, z: from.z };
      }
      feed.cleanupRoute = cleanupRoute(sim.nav, stragglers);
      if (scanning) {
        const guidedCrew =
          lastGuided && crew ? crew.find((person) => crewServices[person.id] === lastGuided) : undefined;
        let placedGuided = false;
        for (let i = 0; i < sim.level.stations.length; i++) {
          const s = sim.level.stations[i];
          if (!s) continue;
          if (s.kind === 'exit') {
            if (exitOpen) addDot(s.x, s.z, 'exit');
          } else {
            const isGuided = lastGuided !== null && s.kind === lastGuided;
            if (!stationAvailable(s.kind, 0, lastTraining) || (lastTraining === 0 && lastGuided && !isGuided))
              continue;
            if (isGuided && guidedCrew) {
              addDot(guidedCrew.x, guidedCrew.z, 'station', s.kind, true);
              placedGuided = true;
            } else {
              addDot(s.x, s.z, 'station', s.kind, isGuided || undefined);
              if (isGuided) placedGuided = true;
            }
          }
        }
        if (lastGuided && guidedCrew && !placedGuided) {
          addDot(guidedCrew.x, guidedCrew.z, 'station', lastGuided, true);
        }
        threatMemory.updateInto(living, player, threats);
        packCentresInto(awake, packs);
      }
      if (cratesDirty) {
        cratesDirty = false;
        crates.length = 0;
        const props = observeWorld(sim).props;
        for (let i = 0; i < props.length; i++) {
          const row = props[i];
          if (row?.prop?.kind === 'crate' && row.position) {
            crates.push({ x: row.position.x, z: row.position.z });
          }
        }
      }
      feed.rooms = rooms;
      feed.threats = threats;
      feed.packs = packs;
    },
    /** The tiles of the level: one object per level. */
    map(sim: Sim): HudState['map'] {
      return map ?? { w: sim.level.w, h: sim.level.h, tiles: sim.level.tiles, rev: mapRev };
    },
    reset(): void {
      cratesDirty = true;
      timer = HUD_SYNC.minimapScanInterval;
    },
  };
}

export type MinimapSource = ReturnType<typeof createMinimapFeed>;
