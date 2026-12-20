import type * as THREE from 'three/webgpu';
import type { SceneId } from '../sim/actions';
import {
  resolveSector1BossPhase,
  SECTOR1_BOSS_ID,
  SECTOR1_BOSS_NAME,
  SECTOR1_BOSS_STAGGER_MAX,
  SECTOR1_BOSS_VULNERABILITY_MULT,
  type Sector1BossPhase,
  type Sector1BossStatus,
} from '../sim/ai/bossChoreography';
import type { SimEvent } from '../sim/events';
import { sheet } from '../sim/items';
import { type Currencies, ITEM_SLOTS, type ItemSlot, type WeaponClass } from '../sim/items/types';
import { placeName } from '../sim/level';
import type { StationKind } from '../sim/level/schema';
import type { Sim } from '../sim/sim';
import {
  AILMENT_IDS,
  type AilmentState,
  type AilmentsSnapshot,
  getAilmentState,
  summarizeAilments,
} from '../sim/systems/ailments';
import {
  getProvingTelemetry,
  isInsideProvingBay,
  type ProvingAilment,
  type ProvingBayState,
  type ProvingMode,
} from '../sim/systems/provingBay';
import {
  type ClearanceHudMode,
  computeClearancePct,
  type LocalBossState,
  type StragglerPing,
  shouldRevealStragglerPings,
} from '../sim/systems/sectorClearance';
import {
  createSkillLoadout,
  type SkillGrantingItem,
  type SkillLoadoutState,
  syncGrantedSkills,
} from '../sim/systems/skills';
import {
  Drop,
  Enemy,
  Facing,
  Health,
  Inventory,
  Player,
  Position,
  PropEntity,
  Run,
  VendorStock,
} from '../sim/traits';
import { ENEMY } from '../sim/tuning';
import type { CameraRig } from './camera';
import {
  createThreatMemory,
  type MinimapFeed,
  type MinimapPack,
  type MinimapRoom,
  type MinimapThreat,
  packCentres,
} from './hud/minimap/data';
import type { SectorClearanceHudInput } from './hud/sectorClearanceHud';
import type { SkillBarViewModel } from './hud/skillBar';
import type {
  Bark,
  BossHudState,
  EnemyBar,
  FloatText,
  HudState,
  LootLabel,
  MinimapDot,
  ProvingReadoutState,
} from './hud/state';
import { stationName } from './hud/strings';

/**
 * Copies the few values the HUD needs out of the simulation, once per rendered frame.
 * One-way: nothing here writes to the simulation.
 */
export const HUD_SYNC = {
  /** Enemies and drops farther than this from the player are left off the minimap, metres. */
  minimapRange: 26,
  maxFloats: 24,
  maxLootLabels: 14,
  /** Loot labels are shown within this distance, metres. */
  lootLabelRange: 14,
  floatLifetime: 0.9,
  maxBarks: 6,
  /** Interval (seconds) between full minimap dot/pack/threat rescans when idle. */
  minimapScanInterval: 0.045,
} as const;

/** Interact prompts. Station names come from the panel titles via `stationName`, so they cannot drift. */
const PROMPT_OBJS: Record<StationKind, { station: StationKind; text: string }> = {
  merchant: { station: 'merchant', text: `F  Talk to ${stationName('merchant')}` },
  gaffer: { station: 'gaffer', text: `F  Talk to ${stationName('gaffer')}` },
  supervisor: { station: 'supervisor', text: `F  Approach ${stationName('supervisor')}` },
  vending: { station: 'vending', text: `F  Use ${stationName('vending')}` },
  proptable: { station: 'proptable', text: `F  Use ${stationName('proptable')}` },
  dubbing: { station: 'dubbing', text: `F  Enter ${stationName('dubbing')}` },
  gate: { station: 'gate', text: 'F  Open the gate schedule' },
  exit: { station: 'exit', text: 'F  Leave the sector' },
};
const EXIT_LOCKED_PROMPT: { station: StationKind; text: string } = {
  station: 'exit',
  text: 'Exit sealed. The scene is not finished.',
};

interface LiveFloat extends FloatText {
  wx: number;
  wz: number;
  age: number;
}

export interface HudSync {
  /** Feeds events (damage numbers, barks) and returns the next HUD state patch. */
  build(
    sim: Sim,
    events: readonly SimEvent[],
    rig: CameraRig,
    focus: { x: number; z: number },
    viewport: { w: number; h: number },
    dt: number,
  ): Partial<HudState>;
  /** Adds a line from outside the simulation (story). */
  bark(speaker: string, line: string): void;
  reset(): void;
}

const EMPTY_HAZARD_ZONES = Object.freeze([]);
const EMPTY_STRAGGLER_PINGS: readonly StragglerPing[] = Object.freeze([]);

function sameProvingAilments(a: readonly ProvingAilment[], b: readonly ProvingAilment[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

interface SimWithProving {
  readonly provingBay?: ProvingBayState | null;
  readonly proving?: ProvingReadoutState | null;
}

function mapEnemyBossStatus(state: string, staggered: boolean): Sector1BossStatus {
  if (staggered) return 'staggered';
  switch (state) {
    case 'windup':
      return 'windup';
    case 'strike':
      return 'active';
    case 'recover':
      return 'recovery';
    default:
      return 'idle';
  }
}

export function createHudSync(v3: THREE.Vector3): HudSync {
  let nextId = 1;
  const floats: LiveFloat[] = [];
  const floatOut: FloatText[] = [];
  let barks: Bark[] = [];
  let mapRev = 0;
  let lastLevel: unknown = null;
  // Minimap feed (minimap-plus): read-only copies; seen elites and boss are remembered per level.
  const threatMemory = createThreatMemory(HUD_SYNC.minimapRange);
  let minimapRooms: MinimapRoom[] = [];
  let lastEquipped: unknown = null;
  let cachedSheet = {};
  const proj = { x: 0, y: 0, ok: false };

  // Reused pools to avoid per-frame GC churn (Collex-mmu).
  const dotsPool: MinimapDot[] = [];
  const dots: MinimapDot[] = [];
  const enemyBarPool: EnemyBar[] = [];
  const enemyBars: EnemyBar[] = [];
  const lootPool: LootLabel[] = [];
  const loot: LootLabel[] = [];
  const livingPool: MinimapThreat[] = [];
  const living: MinimapThreat[] = [];
  const awakePool: { pack: number; x: number; z: number }[] = [];
  const awake: { pack: number; x: number; z: number }[] = [];
  const crates: { x: number; z: number }[] = [];
  let cratesDirty = true;
  let minimapTimer: number = HUD_SYNC.minimapScanInterval;
  let cachedThreats: MinimapThreat[] = [];
  let cachedPacks: MinimapPack[] = [];

  // Dirty-checked cached sub-objects.
  let cachedCurrencies: Currencies | null = null;
  let cachedCharacter: NonNullable<HudState['character']> | null = null;
  let cachedStock: HudState['stock'] | null = null;
  let cachedTelemetry: HudState['telemetry'] | null = null;
  let cachedMap: HudState['map'] | null = null;
  let cachedAilments: AilmentsSnapshot | null = null;
  const skillLoadout: SkillLoadoutState = createSkillLoadout();
  const prevEquippedSkillIds = new Int32Array(ITEM_SLOTS.length * 3).fill(-1);
  let lastSkillEnergy = Number.NaN;
  let cachedSkills: SkillBarViewModel | null = null;
  let cachedBoss: BossHudState | null = null;
  let lastBossEntityId = -1;
  let lastBossHp = -1;
  let lastBossMaxHp = -1;
  let lastBossStagger = -1;
  let lastBossStaggered = false;
  let lastBossPhase: Sector1BossPhase = 0;
  let lastBossStatus: Sector1BossStatus = 'dormant';
  let lastBossEnraged = false;
  let cachedClearance: SectorClearanceHudInput | null = null;
  let levelInitialHostiles = 0;
  let lastClearanceScene: SceneId | null = null;
  let lastClearanceInitial = -1;
  let lastClearanceRemaining = -1;
  let lastClearanceExitOpen = false;
  let lastClearanceBossState: LocalBossState | null = null;
  let cachedProving: ProvingReadoutState | null = null;
  let lastProvingBay: ProvingBayState | null = null;
  let lastProvingTick = -1;
  let lastProvingMode: ProvingMode | null = null;
  let lastProvingHits = -1;
  let lastProvingDamage = -1;
  let lastProvingPeakCrit = -1;
  let lastProvingAilmentProcs = -1;
  let lastProvingDps = -1;
  let lastProvingActiveAilments: readonly ProvingAilment[] = EMPTY_HAZARD_ZONES;
  let lastProvingSource: ProvingReadoutState | null = null;
  const resetProvingCache = (): void => {
    cachedProving = null;
    lastProvingBay = null;
    lastProvingTick = -1;
    lastProvingMode = null;
    lastProvingHits = -1;
    lastProvingDamage = -1;
    lastProvingPeakCrit = -1;
    lastProvingAilmentProcs = -1;
    lastProvingDps = -1;
    lastProvingActiveAilments = EMPTY_HAZARD_ZONES;
    lastProvingSource = null;
  };
  const stragglerPool: { id: number; x: number; z: number }[] = [];
  const meObj = { x: 0, z: 0, angle: 0 };
  const minimapObj: MinimapFeed = { rooms: minimapRooms, crates, threats: cachedThreats, packs: cachedPacks };
  const patchObj: Partial<HudState> = {};

  const ailmentsChanged = (cached: AilmentsSnapshot, state: AilmentState): boolean => {
    for (let i = 0; i < AILMENT_IDS.length; i++) {
      const id = AILMENT_IDS[i];
      if (!id) continue;
      const a = cached[id];
      const b = state[id];
      if (
        a.active !== b.active ||
        a.stacks !== b.stacks ||
        a.remainingSteps !== b.remainingSteps ||
        a.immunitySteps !== b.immunitySteps ||
        a.buildup !== Math.round(b.buildup * 1e4) / 1e4
      ) {
        return true;
      }
    }
    return false;
  };

  const pushDot = (x: number, z: number, kind: MinimapDot['kind'], station?: StationKind) => {
    const idx = dots.length;
    let d = dotsPool[idx];
    if (!d) {
      d = { x, z, kind };
      dotsPool[idx] = d;
    } else {
      d.x = x;
      d.z = z;
      d.kind = kind;
    }
    if (station !== undefined) d.station = station;
    else delete d.station;
    dots.push(d);
  };

  const pushEnemyBar = (
    id: number,
    x: number,
    y: number,
    pct: number,
    elite: boolean,
    boss: boolean,
    name: string,
  ) => {
    const idx = enemyBars.length;
    let b = enemyBarPool[idx];
    if (!b) {
      b = { id, x, y, pct, elite, boss, name };
      enemyBarPool[idx] = b;
    } else {
      b.id = id;
      b.x = x;
      b.y = y;
      b.pct = pct;
      b.elite = elite;
      b.boss = boss;
      b.name = name;
    }
    enemyBars.push(b);
  };

  const pushLoot = (id: number, x: number, y: number, name: string, tier: number) => {
    const idx = loot.length;
    let l = lootPool[idx];
    if (!l) {
      l = { id, x, y, name, tier };
      lootPool[idx] = l;
    } else {
      l.id = id;
      l.x = x;
      l.y = y;
      l.name = name;
      l.tier = tier;
    }
    loot.push(l);
  };

  const pushLiving = (id: number, x: number, z: number, kind: 'elite' | 'boss') => {
    const idx = living.length;
    let t = livingPool[idx];
    if (!t) {
      t = { id, x, z, kind };
      livingPool[idx] = t;
    } else {
      t.id = id;
      t.x = x;
      t.z = z;
      t.kind = kind;
    }
    living.push(t);
  };

  const pushAwake = (pack: number, x: number, z: number) => {
    const idx = awake.length;
    let a = awakePool[idx];
    if (!a) {
      a = { pack, x, z };
      awakePool[idx] = a;
    } else {
      a.pack = pack;
      a.x = x;
      a.z = z;
    }
    awake.push(a);
  };

  const project = (rig: CameraRig, x: number, y: number, z: number, vp: { w: number; h: number }) => {
    v3.set(x, y, z).project(rig.camera);
    proj.x = (v3.x * 0.5 + 0.5) * vp.w;
    proj.y = (-v3.y * 0.5 + 0.5) * vp.h;
    proj.ok = v3.z < 1;
    return proj;
  };
  const addFloat = (wx: number, wz: number, text: string, style: FloatText['style']) => {
    floats.push({ id: nextId++, x: 0, y: 0, text, style, wx, wz, age: 0 });
    if (floats.length > HUD_SYNC.maxFloats) floats.splice(0, floats.length - HUD_SYNC.maxFloats);
  };
  const addBark = (speaker: string, line: string) => {
    barks = [...barks, { id: nextId++, speaker, line }].slice(-HUD_SYNC.maxBarks);
  };

  return {
    bark: addBark,
    reset() {
      floats.length = 0;
      floatOut.length = 0;
      cratesDirty = true;
      minimapTimer = HUD_SYNC.minimapScanInterval;
      cachedAilments = null;
      prevEquippedSkillIds.fill(-1);
      lastSkillEnergy = Number.NaN;
      cachedSkills = null;
      cachedBoss = null;
      lastBossEntityId = -1;
      lastBossHp = -1;
      lastBossMaxHp = -1;
      lastBossStagger = -1;
      lastBossStaggered = false;
      lastBossPhase = 0;
      lastBossStatus = 'dormant';
      lastBossEnraged = false;
      cachedClearance = null;
      levelInitialHostiles = 0;
      lastClearanceScene = null;
      lastClearanceInitial = -1;
      lastClearanceRemaining = -1;
      lastClearanceExitOpen = false;
      lastClearanceBossState = null;
      resetProvingCache();
    },
    build(sim, events, rig, focus, vp, dt) {
      const world = sim.world;
      const run = world.get(Run);
      const inv = world.get(Inventory);
      const stock = world.get(VendorStock);
      if (!run || !inv || !stock) return {};

      let minimapEvent = false;
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (!e) continue;
        if (e.type === 'hit') {
          addFloat(
            e.x,
            e.z,
            String(Math.max(1, Math.round(e.amount))),
            e.player ? 'hurt' : e.crit ? 'crit' : 'hit',
          );
          if (e.killed) minimapEvent = true;
        } else if (e.type === 'pickup') {
          const text = e.item ? e.item.name : `+${e.amount} ${e.what}`;
          addFloat(e.x, e.z, text, 'pickup');
          minimapEvent = true;
        } else if (e.type === 'compliance' && Math.abs(e.delta) >= 1) {
          addFloat(
            focus.x,
            focus.z,
            `${e.delta > 0 ? '+' : ''}${Math.round(e.delta)} ${e.reason}`,
            'compliance',
          );
        } else if (e.type === 'friction' && Math.abs(e.delta) >= 1) {
          addFloat(
            focus.x,
            focus.z,
            `${e.delta > 0 ? '+' : ''}${Math.round(e.delta)} ${e.reason}`,
            'friction',
          );
        } else if (e.type === 'bark') {
          addBark(e.speaker, e.line);
        } else if (e.type === 'level') {
          floats.length = 0;
          cratesDirty = true;
          minimapEvent = true;
        } else if (e.type === 'propBreak') {
          cratesDirty = true;
        } else if (e.type === 'death') {
          minimapEvent = true;
        }
      }

      // Compact floats in place and project into reused output array.
      let writeIdx = 0;
      for (let i = 0; i < floats.length; i++) {
        const f = floats[i];
        if (!f) continue;
        f.age += dt;
        if (f.age < HUD_SYNC.floatLifetime) {
          const p = project(rig, f.wx, 1.9 + f.age * 1.2, f.wz, vp);
          f.x = p.x;
          f.y = p.y;
          floats[writeIdx] = f;
          let out = floatOut[writeIdx];
          if (!out) {
            out = { id: f.id, x: f.x, y: f.y, text: f.text, style: f.style };
            floatOut[writeIdx] = out;
          } else {
            out.id = f.id;
            out.x = f.x;
            out.y = f.y;
            out.text = f.text;
            out.style = f.style;
          }
          writeIdx++;
        }
      }
      floats.length = writeIdx;
      floatOut.length = writeIdx;

      const levelChanged = sim.level !== lastLevel;
      if (levelChanged) {
        lastLevel = sim.level;
        mapRev++;
        threatMemory.reset();
        minimapRooms = sim.level.rooms.map(({ x, y, w, h, kind, anchor }) => ({ x, y, w, h, kind, anchor }));
        cratesDirty = true;
        cachedMap = { w: sim.level.w, h: sim.level.h, tiles: sim.level.tiles, rev: mapRev };
      }

      let hp = 0;
      let hpMax = 1;
      let energy = 0;
      let energyMax = 1;
      let angle = 0;
      let weaponClass: WeaponClass = 'baton';
      const player = world.queryFirst(Player, Position);
      if (player !== undefined) {
        const h = player.get(Health);
        const P = player.get(Player);
        const f = player.get(Facing);
        if (h) {
          hp = h.hp;
          hpMax = h.max;
        }
        if (P) {
          energy = P.energy;
          energyMax = P.energyMax;
          weaponClass = P.weaponClass;
        }
        // The simulation's heading is atan2(dx, dz); the minimap wants atan2(dz, dx).
        if (f) angle = Math.PI / 2 - f.angle;
      }

      minimapTimer += dt;
      const scanMinimap = levelChanged || minimapEvent || minimapTimer >= HUD_SYNC.minimapScanInterval;
      if (scanMinimap) {
        minimapTimer = 0;
        dots.length = 0;
        living.length = 0;
        awake.length = 0;
      }

      let aliveHostiles = 0;
      let stragglerCount = 0;
      let activeBossId = -1;
      let activeBossHp = 0;
      let activeBossMaxHp = 1;
      let activeBossStagger = 0;
      let activeBossStaggered = false;
      let activeBossStateSteps = 0;
      let activeBossState = 'idle';

      enemyBars.length = 0;
      const r2 = HUD_SYNC.minimapRange ** 2;
      const barR2 = 18 * 18;
      world.query(Enemy, Position, Health).forEach((e) => {
        const E = e.get(Enemy);
        const p = e.get(Position);
        const h = e.get(Health);
        if (!E || !p || !h || h.hp <= 0 || E.state === 'dead') return;
        aliveHostiles++;
        if (stragglerCount < 5) {
          let sp = stragglerPool[stragglerCount];
          if (!sp) {
            sp = { id: e as number, x: p.x, z: p.z };
            stragglerPool[stragglerCount] = sp;
          } else {
            sp.id = e as number;
            sp.x = p.x;
            sp.z = p.z;
          }
          stragglerCount++;
        }
        const boss = E.kind === 'understudy' || Boolean((E as { boss?: boolean }).boss);
        if (boss && activeBossId === -1 && (E.awake || h.hp < h.max)) {
          activeBossId = e as number;
          activeBossHp = Math.max(0, h.hp);
          activeBossMaxHp = Math.max(1, h.max);
          activeBossStaggered = E.state === 'stagger';
          activeBossStagger = activeBossStaggered
            ? SECTOR1_BOSS_STAGGER_MAX
            : Math.max(0, Math.min(SECTOR1_BOSS_STAGGER_MAX, Math.round(E.stagger)));
          activeBossStateSteps = E.stateSteps;
          activeBossState = E.state;
        }
        if (scanMinimap && (E.elite || boss)) {
          pushLiving(e as number, p.x, p.z, boss ? 'boss' : 'elite');
        }
        if (!E.awake) return;
        const dx = p.x - focus.x;
        const dz = p.z - focus.z;
        const d2 = dx * dx + dz * dz;
        if (scanMinimap) {
          pushAwake(E.pack, p.x, p.z);
          if (d2 <= r2) pushDot(p.x, p.z, E.elite ? 'elite' : 'enemy');
        }
        if (d2 <= barR2 && enemyBars.length < 16 && (boss || E.elite || h.hp < h.max)) {
          const s = project(rig, p.x, boss ? 3.5 : E.elite ? 2.4 : 2.05, p.z, vp);
          if (s.ok) {
            pushEnemyBar(
              e as number,
              s.x,
              s.y,
              Math.max(0, Math.min(100, Math.round((h.hp / Math.max(1, h.max)) * 100))),
              E.elite,
              boss,
              boss ? 'THE UNDERSTUDY' : E.elite ? `ELITE ${E.kind.toUpperCase()}` : E.kind.toUpperCase(),
            );
          }
        }
      });

      loot.length = 0;
      const l2 = HUD_SYNC.lootLabelRange ** 2;
      world.query(Drop, Position).forEach((e) => {
        const d = e.get(Drop);
        const p = e.get(Position);
        if (!d || !p) return;
        const dist2 = (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2;
        if (scanMinimap && dist2 <= r2) pushDot(p.x, p.z, 'drop');
        if (d.item && dist2 <= l2 && loot.length < HUD_SYNC.maxLootLabels) {
          const s = project(rig, p.x, 0.9, p.z, vp);
          if (s.ok) pushLoot(e as number, s.x, s.y, d.item.name, d.item.tier);
        }
      });

      if (scanMinimap) {
        for (let i = 0; i < sim.level.stations.length; i++) {
          const s = sim.level.stations[i];
          if (!s) continue;
          if (s.kind === 'exit') {
            if (run.exitOpen) pushDot(s.x, s.z, 'exit');
          } else pushDot(s.x, s.z, 'station', s.kind);
        }
        cachedThreats = threatMemory.update(living, focus);
        cachedPacks = packCentres(awake);
      }

      if (cratesDirty) {
        cratesDirty = false;
        crates.length = 0;
        world.query(PropEntity, Position).forEach((e) => {
          const pr = e.get(PropEntity);
          const p = e.get(Position);
          if (pr?.kind === 'crate' && p) crates.push({ x: p.x, z: p.z });
        });
      }

      const near = run.nearStation;
      const prompt =
        near === ''
          ? null
          : near === 'exit'
            ? run.exitOpen
              ? PROMPT_OBJS.exit
              : EXIT_LOCKED_PROMPT
            : PROMPT_OBJS[near];

      const place = placeName(run.scene, run.depth);

      if (inv.equipped !== lastEquipped) {
        lastEquipped = inv.equipped;
        cachedSheet = sheet(inv.equipped);
      }

      const cur = inv.currencies;
      if (
        !cachedCurrencies ||
        cachedCurrencies.scrip !== cur.scrip ||
        cachedCurrencies.tape !== cur.tape ||
        cachedCurrencies.redactions !== cur.redactions
      ) {
        cachedCurrencies = { ...cur };
      }

      const hasWeapon = inv.equipped.weapon !== null;
      if (
        !cachedCharacter ||
        cachedCharacter.level !== run.level ||
        cachedCharacter.xp !== run.xp ||
        cachedCharacter.xpNext !== run.xpNext ||
        cachedCharacter.weaponClass !== weaponClass ||
        cachedCharacter.hasWeapon !== hasWeapon
      ) {
        cachedCharacter = {
          level: run.level,
          xp: run.xp,
          xpNext: run.xpNext,
          weaponClass,
          hasWeapon,
        };
      }

      if (
        !cachedStock ||
        cachedStock.merchant !== stock.merchant ||
        cachedStock.gaffer !== stock.gaffer ||
        cachedStock.supervisor !== stock.supervisor ||
        cachedStock.gamblePrice !== stock.gamblePrice ||
        cachedStock.stimPrice !== stock.stimPrice
      ) {
        cachedStock = {
          merchant: stock.merchant,
          gaffer: stock.gaffer,
          supervisor: stock.supervisor,
          gamblePrice: stock.gamblePrice,
          stimPrice: stock.stimPrice,
        };
      }

      if (
        !cachedTelemetry ||
        cachedTelemetry.deaths !== run.deaths ||
        cachedTelemetry.fellFor !== run.fellFor ||
        cachedTelemetry.sectorsCleared !== run.sectorsCleared ||
        cachedTelemetry.bestDepth !== run.bestDepth
      ) {
        cachedTelemetry = {
          deaths: run.deaths,
          fellFor: run.fellFor,
          sectorsCleared: run.sectorsCleared,
          bestDepth: run.bestDepth,
        };
      }

      const ailmentState = getAilmentState(sim);
      if (!cachedAilments || ailmentsChanged(cachedAilments, ailmentState)) {
        cachedAilments = summarizeAilments(ailmentState);
      }

      let skillGearChanged = !cachedSkills;
      for (let i = 0; i < ITEM_SLOTS.length; i++) {
        const slotName = ITEM_SLOTS[i];
        if (!slotName) continue;
        const item = inv.equipped[slotName];
        const id0 = item?.id ?? 0;
        const id1 = item?.sockets?.lens?.id ?? 0;
        const id2 = item?.sockets?.cue?.id ?? 0;
        const base = i * 3;
        if (
          prevEquippedSkillIds[base] !== id0 ||
          prevEquippedSkillIds[base + 1] !== id1 ||
          prevEquippedSkillIds[base + 2] !== id2
        ) {
          prevEquippedSkillIds[base] = id0;
          prevEquippedSkillIds[base + 1] = id1;
          prevEquippedSkillIds[base + 2] = id2;
          skillGearChanged = true;
        }
      }
      if (skillGearChanged) {
        syncGrantedSkills(
          skillLoadout,
          inv.equipped as unknown as Record<ItemSlot, SkillGrantingItem | null>,
        );
      }
      if (skillGearChanged || lastSkillEnergy !== energy) {
        lastSkillEnergy = energy;
        cachedSkills = {
          slots: skillLoadout.slots,
          energy,
          activeSlot: skillLoadout.activeSlot,
          equipped: inv.equipped,
        };
      }

      if (activeBossId === -1) {
        if (cachedBoss !== null) {
          cachedBoss = null;
          lastBossEntityId = -1;
          lastBossHp = -1;
          lastBossMaxHp = -1;
          lastBossStagger = -1;
          lastBossStaggered = false;
          lastBossPhase = 0;
          lastBossStatus = 'dormant';
          lastBossEnraged = false;
        }
      } else {
        const phase = resolveSector1BossPhase(activeBossHp, activeBossMaxHp);
        const status = mapEnemyBossStatus(activeBossState, activeBossStaggered);
        const enraged = phase === 3;
        if (
          !cachedBoss ||
          lastBossEntityId !== activeBossId ||
          lastBossHp !== activeBossHp ||
          lastBossMaxHp !== activeBossMaxHp ||
          lastBossStagger !== activeBossStagger ||
          lastBossStaggered !== activeBossStaggered ||
          lastBossPhase !== phase ||
          lastBossStatus !== status ||
          lastBossEnraged !== enraged
        ) {
          lastBossEntityId = activeBossId;
          lastBossHp = activeBossHp;
          lastBossMaxHp = activeBossMaxHp;
          lastBossStagger = activeBossStagger;
          lastBossStaggered = activeBossStaggered;
          lastBossPhase = phase;
          lastBossStatus = status;
          lastBossEnraged = enraged;
          cachedBoss = {
            id: SECTOR1_BOSS_ID,
            name: SECTOR1_BOSS_NAME,
            active: true,
            defeated: false,
            gateLocked: true,
            hp: activeBossHp,
            maxHp: activeBossMaxHp,
            phase,
            status,
            remainingIntroSteps: 0,
            staggerGauge: activeBossStagger,
            staggered: activeBossStaggered,
            remainingStaggerSteps: activeBossStaggered
              ? Math.max(0, ENEMY.staggerSteps - activeBossStateSteps)
              : 0,
            vulnerabilityMultiplier: activeBossStaggered ? SECTOR1_BOSS_VULNERABILITY_MULT : 1,
            enraged,
            hazardZonesActive: false,
            hazardZones: EMPTY_HAZARD_ZONES,
            currentTelegraph: null,
          };
        }
      }

      if (run.scene === 'hub') {
        if (cachedClearance !== null) {
          cachedClearance = null;
          levelInitialHostiles = 0;
          lastClearanceScene = 'hub';
          lastClearanceInitial = -1;
          lastClearanceRemaining = -1;
          lastClearanceExitOpen = false;
          lastClearanceBossState = null;
        }

        const simProving = sim as unknown as SimWithProving;
        const bay = simProving.provingBay ?? null;
        if (bay !== null) {
          lastProvingSource = null;
          const inBay = bay.safety.inBay || isInsideProvingBay(bay, focus.x, focus.z);
          if (!inBay) {
            if (cachedProving !== null) resetProvingCache();
          } else {
            const mayTimeDecay =
              (bay.damageSamples.length > 0 || lastProvingActiveAilments.length > 0) &&
              lastProvingTick !== bay.tick;
            if (
              cachedProving === null ||
              lastProvingBay !== bay ||
              lastProvingMode !== bay.mode ||
              lastProvingHits !== bay.totalHits ||
              lastProvingDamage !== bay.totalDamage ||
              lastProvingPeakCrit !== bay.peakCrit ||
              lastProvingAilmentProcs !== bay.totalAilmentProcs ||
              mayTimeDecay
            ) {
              const tel = getProvingTelemetry(bay);
              const sameValues =
                cachedProving !== null &&
                lastProvingBay === bay &&
                lastProvingMode === bay.mode &&
                lastProvingHits === tel.totalHits &&
                lastProvingDamage === tel.totalDamage &&
                lastProvingPeakCrit === tel.peakCrit &&
                lastProvingAilmentProcs === tel.totalAilmentProcs &&
                lastProvingDps === tel.rollingDps &&
                sameProvingAilments(lastProvingActiveAilments, tel.activeAilments);
              lastProvingBay = bay;
              lastProvingTick = bay.tick;
              lastProvingMode = bay.mode;
              lastProvingHits = tel.totalHits;
              lastProvingDamage = tel.totalDamage;
              lastProvingPeakCrit = tel.peakCrit;
              lastProvingAilmentProcs = tel.totalAilmentProcs;
              lastProvingDps = tel.rollingDps;
              lastProvingActiveAilments = tel.activeAilments;
              if (!sameValues) {
                cachedProving = Object.freeze({ ...tel, mode: bay.mode });
              }
            }
          }
        } else {
          const direct = simProving.proving ?? null;
          if (direct === null || ('safety' in direct && !direct.safety.inBay)) {
            if (cachedProving !== null || lastProvingSource !== null) resetProvingCache();
          } else if (direct !== lastProvingSource) {
            lastProvingSource = direct;
            cachedProving = direct;
          }
        }
      } else {
        if (cachedProving !== null || lastProvingSource !== null) resetProvingCache();
        if (levelChanged || lastClearanceScene !== run.scene) {
          levelInitialHostiles = Math.max(aliveHostiles, sim.level.spawns.length);
        } else if (aliveHostiles > levelInitialHostiles) {
          levelInitialHostiles = aliveHostiles;
        }
        const initialHostiles = levelInitialHostiles;
        const remainingHostiles = aliveHostiles;
        const exitGateUnlocked = run.exitOpen;
        const bossState: LocalBossState =
          activeBossId !== -1
            ? 'boss_active'
            : remainingHostiles === 0 && exitGateUnlocked
              ? 'defeated'
              : 'dormant';

        if (
          !cachedClearance ||
          levelChanged ||
          lastClearanceScene !== run.scene ||
          lastClearanceInitial !== initialHostiles ||
          lastClearanceRemaining !== remainingHostiles ||
          lastClearanceExitOpen !== exitGateUnlocked ||
          lastClearanceBossState !== bossState
        ) {
          lastClearanceScene = run.scene;
          lastClearanceInitial = initialHostiles;
          lastClearanceRemaining = remainingHostiles;
          lastClearanceExitOpen = exitGateUnlocked;
          lastClearanceBossState = bossState;

          const defeatedHostiles = Math.max(0, initialHostiles - remainingHostiles);
          const clearancePct = computeClearancePct(initialHostiles, defeatedHostiles);
          const stragglerPingsActive = shouldRevealStragglerPings(remainingHostiles);
          const hudMode: ClearanceHudMode =
            bossState === 'boss_active' ? 'boss_banner' : exitGateUnlocked ? 'exit_unlocked' : 'clearance';
          const stragglerPings: StragglerPing[] = stragglerPingsActive
            ? stragglerPool.slice(0, stragglerCount).map((s) => ({ id: s.id, x: s.x, z: s.z }))
            : (EMPTY_STRAGGLER_PINGS as StragglerPing[]);

          cachedClearance = {
            hudMode,
            clearanceLabel: `CLEARANCE ${Math.round(clearancePct)}%`,
            clearancePct,
            initialHostiles,
            defeatedHostiles,
            remainingHostiles,
            stragglerPingsActive,
            stragglerPings,
            bossState,
            bossSummonTelegraph: 0,
            telegraphAlert: null,
            telegraphBeacon: null,
            bossSpawnTile: null,
            exitGateUnlocked,
            guaranteedBossLootAwarded: false,
          };
        }
      }

      meObj.x = focus.x;
      meObj.z = focus.z;
      meObj.angle = angle;

      minimapObj.rooms = minimapRooms;
      minimapObj.crates = crates;
      minimapObj.threats = cachedThreats;
      minimapObj.packs = cachedPacks;

      patchObj.scene = run.scene;
      patchObj.place = place;
      patchObj.depth = run.depth;
      patchObj.hp = hp;
      patchObj.hpMax = hpMax;
      patchObj.energy = energy;
      patchObj.energyMax = energyMax;
      patchObj.compliance = run.compliance;
      patchObj.friction = run.friction;
      patchObj.streak = run.streak;
      patchObj.stims = inv.stims;
      patchObj.currencies = cachedCurrencies;
      patchObj.kills = run.kills;
      patchObj.items = inv.items;
      patchObj.equipped = inv.equipped;
      patchObj.sheet = cachedSheet;
      patchObj.character = cachedCharacter;
      patchObj.prompt = prompt;
      patchObj.stock = cachedStock;
      patchObj.telemetry = cachedTelemetry;
      patchObj.map = cachedMap ?? { w: sim.level.w, h: sim.level.h, tiles: sim.level.tiles, rev: mapRev };
      patchObj.me = meObj;
      patchObj.azimuth = rig.azimuth;
      patchObj.dots = dots;
      patchObj.minimap = minimapObj;
      patchObj.barks = barks;
      patchObj.floats = floatOut;
      patchObj.enemyBars = enemyBars;
      patchObj.loot = loot;
      patchObj.ailments = cachedAilments;
      patchObj.skills = cachedSkills;
      patchObj.boss = cachedBoss;
      patchObj.sectorClearance = cachedClearance;
      patchObj.proving = cachedProving;
      return patchObj;
    },
  };
}
