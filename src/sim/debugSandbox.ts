/**
 * Live Debug Sandbox Actions for `src/sim/` (pure simulation — no three, no DOM).
 *
 * Powers the Tab-toggled Debug & Sandbox Console so every enemy archetype, swarm pack,
 * rare elite, super-large boss, item tier (1–6), weapon class, currency, paint burst,
 * and telemetry state can be summoned or triggered instantaneously in any Zone or Hub.
 */
import { Paint, type PaintId } from './events';
import { addItem, equip, generateItem } from './items';
import { MAX_STIMS, type Tier, type WeaponClass } from './items/types';
import type { EnemyKind } from './level/schema';
import { walkable } from './nav';
import type { Sim } from './sim';
import { deployToSector } from './step';
import { spawnEnemy } from './systems/combat';
import { inventory, must, run, type SimInternal } from './systems/internal';
import { spawnDrops } from './systems/loot';
import { splatBlob } from './systems/paint';
import { grantXp } from './systems/rating';
import { Enemy, Health, Player, Position } from './traits';

export type SimDebugAction =
  | { type: 'spawn_enemy'; kind: EnemyKind; elite?: boolean; count?: number; radius?: number }
  | { type: 'clear_enemies' }
  | { type: 'spawn_item'; tier: Tier; weaponClass?: WeaponClass; equip?: boolean }
  | { type: 'grant_currencies'; scrip?: number; tape?: number; redactions?: number; stims?: number }
  | { type: 'level_up'; levels?: number }
  | { type: 'meters'; complianceDelta?: number; frictionDelta?: number; reset?: boolean }
  | { type: 'full_heal' }
  | { type: 'open_exit' }
  | { type: 'paint_burst'; count?: number }
  | { type: 'deploy_scene'; scene: 'tenement' | 'foundry' | 'stacks' };

function findWalkableAround(
  sim: SimInternal,
  ox: number,
  oz: number,
  minR: number,
  maxR: number,
): { x: number; z: number } {
  for (let i = 0; i < 24; i++) {
    const a = sim.rng.spawn.range(0, Math.PI * 2);
    const d = sim.rng.spawn.range(minR, maxR);
    const x = ox + Math.cos(a) * d;
    const z = oz + Math.sin(a) * d;
    if (walkable(sim.nav, x, z)) return { x, z };
  }
  return { x: ox, z: oz };
}

export function runDebugSandbox(sim: Sim, action: SimDebugAction): string {
  const s = sim as SimInternal;
  const pe = s.player ?? s.world.queryFirst(Player, Position) ?? null;
  const pp = pe?.get(Position) ?? { x: s.level.start.x, z: s.level.start.z };
  const r = run(s.world);
  const inv = inventory(s.world);

  switch (action.type) {
    case 'spawn_enemy': {
      const count = Math.max(1, Math.min(30, action.count ?? 1));
      const elite = action.elite ?? false;
      const minR = action.radius ?? (count > 5 ? 3.5 : 3.2);
      const maxR = minR + (count > 5 ? 6.5 : 3.5);
      const pack = 9000 + (s.rng.spawn.int(0, 99999) | 0);
      const level = Math.max(1, r.depth || 1);
      for (let i = 0; i < count; i++) {
        const pt = findWalkableAround(s, pp.x, pp.z, minR, maxR);
        spawnEnemy(s, action.kind, pt.x, pt.z, {
          pack,
          elite,
          level,
          awake: true,
          guard: false,
          angle: Math.atan2(pp.x - pt.x, pp.z - pt.z),
        });
      }
      return `Summoned ${count}x ${elite ? 'ELITE ' : ''}${action.kind.toUpperCase()}`;
    }

    case 'clear_enemies': {
      let n = 0;
      for (const e of [...s.world.query(Enemy)]) {
        s.enemyExtra.delete(e);
        e.destroy();
        n++;
      }
      s.guards = 0;
      return `Cleared ${n} enemies`;
    }

    case 'spawn_item': {
      const item = generateItem(s.rng.loot, inv, {
        tier: action.tier,
        level: Math.max(1, r.depth || 1),
        kind: action.weaponClass ? 'weapon' : undefined,
        weaponClass: action.weaponClass,
        friction: Math.max(r.friction, action.tier === 6 ? 50 : 0),
        allowExotic: action.weaponClass === 'proptool' || action.tier >= 4,
      });
      if (action.equip) {
        addItem(inv, item);
        equip(inv, item.id);
        if (pe && item.weaponClass) {
          const p = must(pe.get(Player));
          pe.set(Player, { ...p, weaponClass: item.weaponClass });
        }
        return `Equipped T${item.tier} ${item.name}`;
      }
      const pt = findWalkableAround(s, pp.x, pp.z, 1.2, 2.8);
      spawnDrops(s, pt.x, pt.z, [{ what: 'item', amount: 1, tier: item.tier, item }]);
      return `Dropped T${item.tier} ${item.name}`;
    }

    case 'grant_currencies': {
      if (action.scrip) inv.currencies.scrip += action.scrip;
      if (action.tape) inv.currencies.tape += action.tape;
      if (action.redactions) inv.currencies.redactions += action.redactions;
      if (action.stims) inv.stims = Math.min(MAX_STIMS, inv.stims + action.stims);
      return `Granted currencies (S:${inv.currencies.scrip} T:${inv.currencies.tape} R:${inv.currencies.redactions})`;
    }

    case 'level_up': {
      const n = Math.max(1, action.levels ?? 1);
      for (let i = 0; i < n; i++) grantXp(s, r.xpNext);
      return `Leveled up to LVL ${r.level} (XP ${r.xp}/${r.xpNext})`;
    }

    case 'meters': {
      if (action.reset) {
        r.compliance = 0;
        r.friction = 0;
        return 'Reset Compliance & Friction to 0';
      }
      if (action.complianceDelta)
        r.compliance = Math.max(0, Math.min(100, r.compliance + action.complianceDelta));
      if (action.frictionDelta) r.friction = Math.max(0, Math.min(100, r.friction + action.frictionDelta));
      return `Meters -> Compliance ${Math.round(r.compliance)}, Friction ${Math.round(r.friction)}`;
    }

    case 'full_heal': {
      if (pe) {
        const h = must(pe.get(Health));
        pe.set(Health, { hp: h.max, max: h.max });
        const p = must(pe.get(Player));
        pe.set(Player, { ...p, energy: p.energyMax, state: 'idle', stateSteps: 0 });
      }
      inv.stims = MAX_STIMS;
      return 'Full HP, Energy & Stims restored';
    }

    case 'open_exit': {
      s.guards = 0;
      r.exitOpen = true;
      return 'Exit portal unlocked';
    }

    case 'paint_burst': {
      const count = action.count ?? 14;
      const palette: PaintId[] = [Paint.CYAN, Paint.CRIMSON, Paint.OCHRE, Paint.AMBER, Paint.WHITE];
      for (let i = 0; i < count; i++) {
        const pt = findWalkableAround(s, pp.x, pp.z, 0.8, 5.5);
        const col = palette[i % palette.length] as PaintId;
        splatBlob(s, pt.x, pt.z, 1.4, col, s.rng.combat.range(0, Math.PI * 2));
      }
      return `Triggered ${count}x expressionist paint bursts`;
    }

    case 'deploy_scene': {
      deployToSector(sim, action.scene);
      return `Deployed to ${action.scene.toUpperCase()}`;
    }
  }
}
