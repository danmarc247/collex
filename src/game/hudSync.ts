import type * as THREE from 'three/webgpu';
import type { SimEvent } from '../sim/events';
import { sheet } from '../sim/items';
import type { WeaponClass } from '../sim/items/types';
import { PLACE_NAMES } from '../sim/level';
import type { StationKind } from '../sim/level/schema';
import type { Sim } from '../sim/sim';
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
import type { CameraRig } from './camera';
import { createThreatMemory, type MinimapRoom, type MinimapThreat, packCentres } from './hud/minimap/data';
import type { Bark, EnemyBar, FloatText, HudState, LootLabel, MinimapDot } from './hud/state';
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
} as const;

/** Interact prompts. Station names come from the panel titles via `stationName`, so they cannot drift. */
const PROMPTS: Record<StationKind, string> = {
  merchant: `F  Talk to ${stationName('merchant')}`,
  gaffer: `F  Talk to ${stationName('gaffer')}`,
  supervisor: `F  Approach ${stationName('supervisor')}`,
  vending: `F  Use ${stationName('vending')}`,
  proptable: `F  Use ${stationName('proptable')}`,
  dubbing: `F  Enter ${stationName('dubbing')}`,
  gate: 'F  Open the gate schedule',
  exit: 'F  Leave the sector',
};
const EXIT_LOCKED = 'Exit sealed. The scene is not finished.';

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

export function createHudSync(v3: THREE.Vector3): HudSync {
  let nextId = 1;
  let floats: LiveFloat[] = [];
  let barks: Bark[] = [];
  let mapRev = 0;
  let lastLevel: unknown = null;
  // Minimap feed (minimap-plus): read-only copies; seen elites and boss are remembered per level.
  const threatMemory = createThreatMemory(HUD_SYNC.minimapRange);
  let minimapRooms: MinimapRoom[] = [];
  let lastEquipped: unknown = null;
  let cachedSheet = {};
  const proj = { x: 0, y: 0, ok: false };

  const project = (rig: CameraRig, x: number, y: number, z: number, vp: { w: number; h: number }) => {
    v3.set(x, y, z).project(rig.camera);
    proj.x = (v3.x * 0.5 + 0.5) * vp.w;
    proj.y = (-v3.y * 0.5 + 0.5) * vp.h;
    proj.ok = v3.z < 1;
    return proj;
  };
  const addFloat = (wx: number, wz: number, text: string, style: FloatText['style']) => {
    floats.push({ id: nextId++, x: 0, y: 0, text, style, wx, wz, age: 0 });
    if (floats.length > HUD_SYNC.maxFloats) floats = floats.slice(-HUD_SYNC.maxFloats);
  };
  const addBark = (speaker: string, line: string) => {
    barks = [...barks, { id: nextId++, speaker, line }].slice(-HUD_SYNC.maxBarks);
  };

  return {
    bark: addBark,
    reset() {
      floats = [];
    },
    build(sim, events, rig, focus, vp, dt) {
      const world = sim.world;
      const run = world.get(Run);
      const inv = world.get(Inventory);
      const stock = world.get(VendorStock);
      if (!run || !inv || !stock) return {};

      for (const e of events) {
        if (e.type === 'hit') {
          addFloat(
            e.x,
            e.z,
            String(Math.max(1, Math.round(e.amount))),
            e.player ? 'hurt' : e.crit ? 'crit' : 'hit',
          );
        } else if (e.type === 'pickup') {
          const text = e.item ? e.item.name : `+${e.amount} ${e.what}`;
          addFloat(e.x, e.z, text, 'pickup');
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
          floats = [];
        }
      }
      floats = floats.filter((f) => {
        f.age += dt;
        return f.age < HUD_SYNC.floatLifetime;
      });
      for (const f of floats) {
        const p = project(rig, f.wx, 1.9 + f.age * 1.2, f.wz, vp);
        f.x = p.x;
        f.y = p.y;
      }

      if (sim.level !== lastLevel) {
        lastLevel = sim.level;
        mapRev++;
        threatMemory.reset();
        minimapRooms = sim.level.rooms.map(({ x, y, w, h, kind, anchor }) => ({ x, y, w, h, kind, anchor }));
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

      const dots: MinimapDot[] = [];
      const enemyBars: EnemyBar[] = [];
      const r2 = HUD_SYNC.minimapRange ** 2;
      const barR2 = 18 * 18;
      const living: MinimapThreat[] = [];
      const awake: { pack: number; x: number; z: number }[] = [];
      world.query(Enemy, Position, Health).forEach((e) => {
        const E = e.get(Enemy);
        const p = e.get(Position);
        const h = e.get(Health);
        if (!E || !p || !h || h.hp <= 0) return;
        const boss0 = E.kind === 'understudy';
        if (E.elite || boss0)
          living.push({ id: e as number, x: p.x, z: p.z, kind: boss0 ? 'boss' : 'elite' });
        if (!E.awake) return;
        awake.push({ pack: E.pack, x: p.x, z: p.z });
        const d2 = (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2;
        if (d2 <= r2) dots.push({ x: p.x, z: p.z, kind: E.elite ? 'elite' : 'enemy' });
        const boss = E.kind === 'understudy';
        const damaged = h.hp < h.max;
        if ((boss || E.elite || damaged) && d2 <= barR2 && enemyBars.length < 16) {
          const s = project(rig, p.x, boss ? 3.5 : E.elite ? 2.4 : 2.05, p.z, vp);
          if (s.ok) {
            enemyBars.push({
              id: e as number,
              x: s.x,
              y: s.y,
              pct: Math.max(0, Math.min(100, Math.round((h.hp / Math.max(1, h.max)) * 100))),
              elite: E.elite,
              boss,
              name: boss
                ? 'THE UNDERSTUDY'
                : E.elite
                  ? `ELITE ${E.kind.toUpperCase()}`
                  : E.kind.toUpperCase(),
            });
          }
        }
      });
      const loot: LootLabel[] = [];
      const l2 = HUD_SYNC.lootLabelRange ** 2;
      world.query(Drop, Position).forEach((e) => {
        const d = e.get(Drop);
        const p = e.get(Position);
        if (!d || !p) return;
        const dist2 = (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2;
        if (dist2 <= r2) dots.push({ x: p.x, z: p.z, kind: 'drop' });
        if (d.item && dist2 <= l2 && loot.length < HUD_SYNC.maxLootLabels) {
          const s = project(rig, p.x, 0.9, p.z, vp);
          if (s.ok) loot.push({ id: e as number, x: s.x, y: s.y, name: d.item.name, tier: d.item.tier });
        }
      });
      for (const s of sim.level.stations) {
        if (s.kind === 'exit') {
          if (run.exitOpen) dots.push({ x: s.x, z: s.z, kind: 'exit' });
        } else dots.push({ x: s.x, z: s.z, kind: 'station', station: s.kind });
      }
      const crates: { x: number; z: number }[] = [];
      world.query(PropEntity, Position).forEach((e) => {
        const pr = e.get(PropEntity);
        const p = e.get(Position);
        if (pr?.kind === 'crate' && p) crates.push({ x: p.x, z: p.z });
      });

      const near = run.nearStation;
      const prompt =
        near === ''
          ? null
          : near === 'exit'
            ? { station: near, text: run.exitOpen ? PROMPTS.exit : EXIT_LOCKED }
            : { station: near, text: PROMPTS[near] };

      const place =
        run.scene === 'stacks' ? `${PLACE_NAMES.stacks} // FLOOR ${run.depth}` : PLACE_NAMES[run.scene];

      if (inv.equipped !== lastEquipped) {
        lastEquipped = inv.equipped;
        cachedSheet = sheet(inv.equipped);
      }

      return {
        scene: run.scene,
        place,
        depth: run.depth,
        hp,
        hpMax,
        energy,
        energyMax,
        compliance: run.compliance,
        friction: run.friction,
        streak: run.streak,
        stims: inv.stims,
        currencies: { ...inv.currencies },
        kills: run.kills,
        items: inv.items,
        equipped: inv.equipped,
        sheet: cachedSheet,
        character: {
          level: run.level,
          xp: run.xp,
          xpNext: run.xpNext,
          weaponClass,
          hasWeapon: inv.equipped.weapon !== null,
        },
        prompt,
        stock: {
          merchant: stock.merchant,
          gaffer: stock.gaffer,
          supervisor: stock.supervisor,
          gamblePrice: stock.gamblePrice,
          stimPrice: stock.stimPrice,
        },
        telemetry: {
          deaths: run.deaths,
          fellFor: run.fellFor,
          sectorsCleared: run.sectorsCleared,
          bestDepth: run.bestDepth,
        },
        map: { w: sim.level.w, h: sim.level.h, tiles: sim.level.tiles, rev: mapRev },
        me: { x: focus.x, z: focus.z, angle },
        azimuth: rig.azimuth,
        dots,
        minimap: {
          rooms: minimapRooms,
          crates,
          threats: threatMemory.update(living, focus),
          packs: packCentres(awake),
        },
        barks,
        floats: floats.map(({ id, x, y, text, style }) => ({ id, x, y, text, style })),
        enemyBars,
        loot,
      };
    },
  };
}
