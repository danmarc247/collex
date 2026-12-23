/**
 * Live Debug Sandbox Actions for `src/sim/` (pure simulation — no three, no DOM).
 *
 * Powers the Tab-toggled Debug & Sandbox Console so every enemy archetype, swarm pack,
 * rare elite, super-large boss, item tier (1–6), weapon class, currency, paint burst,
 * and telemetry state can be summoned or triggered in any Zone or Hub.
 *
 * The console only queues `DebugCommand`s and `god_mode` (see `actions.ts`); `step()` applies
 * them here, so the world never changes outside a step and a recorded command list replays.
 */
import type { Command, DebugCommand } from './actions';
import { applyDebugBuild } from './debugBuilds';
import { makeVolatile } from './debugTraits';
import { debugTravel } from './debugTravel';
import { Paint, type PaintId } from './events';
import { addItem, equip, generateItem, MAX_STIMS } from './items';
import { walkable } from './nav';
import type { Sim } from './sim';
import { spawnEnemy } from './systems/combat';
import { loadLevel } from './systems/flow';
import { inventory, must, run, type SimInternal } from './systems/internal';
import { spawnDrops } from './systems/loot';
import { splatBlob } from './systems/paint';
import { createPrologueState } from './systems/prologueOnboarding';
import { grantXp } from './systems/rating';
import { Enemy, Health, Player, Position, Run } from './traits';
import { XP } from './tuning';

/** Kept for the HUD's `DebugAction` union. */
export type SimDebugAction = DebugCommand;

const DEBUG_TYPES: ReadonlySet<string> = new Set<DebugCommand['type']>([
  'debug_build',
  'debug_jump',
  'spawn_enemy',
  'clear_enemies',
  'weaken_enemies',
  'spawn_item',
  'grant_currencies',
  'level_up',
  'meters',
  'full_heal',
  'open_exit',
  'paint_burst',
  'deploy_scene',
]);

export function isDebugCommand(cmd: Command): cmd is DebugCommand {
  return DEBUG_TYPES.has(cmd.type);
}

function levelTarget(level: number, requested = 1): number {
  const count = Number.isFinite(requested) ? Math.max(1, Math.trunc(requested)) : 1;
  return Math.min(XP.maxLevel, level + count);
}

function projectMeters(
  current: { compliance: number; friction: number },
  cmd: Extract<DebugCommand, { type: 'meters' }>,
) {
  const change = (value: number, delta = 0) => (cmd.reset ? 0 : Math.max(0, Math.min(100, value + delta)));
  const compliance = change(current.compliance, cmd.complianceDelta);
  const friction = change(current.friction, cmd.frictionDelta);
  const message = cmd.reset
    ? 'Reset Compliance & Friction to 0'
    : `Meters -> Compliance ${Math.round(compliance)}, Friction ${Math.round(friction)}`;
  return { compliance, friction, message };
}

/**
 * The console's feedback line for a command it is about to queue. Reads the sim, never writes it;
 * the effect lands on the next step.
 */
export function describeDebugCommand(sim: Sim, cmd: DebugCommand): string {
  const s = sim as SimInternal;
  const r = run(s.world);
  const inv = inventory(s.world);
  switch (cmd.type) {
    case 'debug_build':
      return `Level ${cmd.level} · ${cmd.profile.replaceAll('_', ' ')}`;
    case 'debug_jump':
      return `Travel to ${cmd.destination.replaceAll('_', ' ')}`;
    case 'spawn_enemy': {
      const count = Math.max(1, Math.min(30, cmd.count ?? 1));
      return `Summoned ${count}x ${cmd.trait ? `${cmd.trait.toUpperCase()} ` : ''}${cmd.elite ? 'ELITE ' : ''}${cmd.kind.toUpperCase()}`;
    }
    case 'clear_enemies':
      return `Cleared ${s.world.query(Enemy).length} enemies`;
    case 'weaken_enemies':
      return 'Every enemy is down to 1 health';
    case 'spawn_item':
      return cmd.equip ? `Equipped a T${cmd.tier} item` : `Dropped a T${cmd.tier} item`;
    case 'grant_currencies':
      return `Granted currencies (S:${inv.currencies.scrip + (cmd.scrip ?? 0)} T:${inv.currencies.tape + (cmd.tape ?? 0)} R:${inv.currencies.redactions + (cmd.redactions ?? 0)})`;
    case 'level_up':
      return `Leveled up to LVL ${levelTarget(r.level, cmd.levels)}`;
    case 'meters':
      return projectMeters(r, cmd).message;
    case 'full_heal':
      return 'Full HP, Energy & Stims restored';
    case 'open_exit':
      return 'Exit portal unlocked';
    case 'paint_burst':
      return `Triggered ${cmd.count ?? 14}x expressionist paint bursts`;
    case 'deploy_scene':
      return `Deployed to ${cmd.scene.toUpperCase()}`;
  }
}

/** Debug god mode inside step(): health and energy back to full at the end of every step. */
export function godStep(sim: SimInternal): void {
  if (!sim.god || !sim.player) return;
  const pe = sim.player;
  const h = must(pe.get(Health));
  if (h.hp > 0 && h.hp < h.max) pe.set(Health, { hp: h.max, max: h.max });
  const p = must(pe.get(Player));
  if (p.energy < p.energyMax) pe.set(Player, { ...p, energy: p.energyMax });
}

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

/** Applies one debug command. Called only from step(). Returns the outcome line (for tests). */
export function applyDebugCommand(s: SimInternal, action: DebugCommand): string {
  const pe = s.player ?? s.world.queryFirst(Player, Position) ?? null;
  const pp = pe?.get(Position) ?? { x: s.level.start.x, z: s.level.start.z };
  const r = run(s.world);
  const inv = inventory(s.world);

  switch (action.type) {
    case 'debug_build':
      applyDebugBuild(s, action.profile, action.level);
      return describeDebugCommand(s, action);
    case 'debug_jump':
      return debugTravel(s, action.destination) ? describeDebugCommand(s, action) : 'Unavailable destination';
    case 'spawn_enemy': {
      const count = Math.max(1, Math.min(30, action.count ?? 1));
      const elite = action.elite ?? false;
      const minR = action.radius ?? (count > 5 ? 3.5 : 3.2);
      const maxR = minR + (count > 5 ? 6.5 : 3.5);
      const pack = 9000 + (s.rng.spawn.int(0, 99999) | 0);
      // a trait is there to be judged in a fight, so its enemy has the character's level
      const level = Math.max(1, action.trait ? r.level : r.depth || 1);
      for (let i = 0; i < count; i++) {
        const pt = findWalkableAround(s, pp.x, pp.z, minR, maxR);
        const e = spawnEnemy(s, action.kind, pt.x, pt.z, {
          pack,
          elite,
          level,
          awake: true,
          guard: false,
          angle: Math.atan2(pp.x - pt.x, pp.z - pt.z),
        });
        if (action.trait === 'volatile') makeVolatile(s, e, level);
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

    case 'weaken_enemies': {
      let n = 0;
      for (const e of s.world.query(Enemy, Health)) {
        const h = must(e.get(Health));
        if (h.hp <= 1) continue;
        e.set(Health, { hp: 1, max: h.max });
        n++;
      }
      return `Weakened ${n} enemies`;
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
      const target = levelTarget(r.level, action.levels);
      let current = r;
      while (current.level < target && grantXp(s, current.xpNext)) current = run(s.world);
      return `Leveled up to LVL ${current.level} (XP ${current.xp}/${current.xpNext})`;
    }

    case 'meters': {
      const { compliance, friction, message } = projectMeters(r, action);
      s.world.set(Run, { compliance, friction });
      return message;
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
      s.world.set(Run, { exitOpen: true });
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
      // The jump leaves the tutorial behind; an open one would keep every zone locked.
      s.prologue = createPrologueState({ skipPrologue: true });
      loadLevel(s, action.scene, action.scene === 'stacks' ? 1 : 0);
      return `Deployed to ${action.scene.toUpperCase()}`;
    }
  }
}
