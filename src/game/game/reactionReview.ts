/**
 * Controls on the review banner for `?review=enemy-reactions`: triggers directional hits, flurries,
 * blade/blunt/shock deaths, spawn entrances and wake entrances directly against the live crew.
 */
import type { Entity } from 'koota';
import type { WeaponClass } from '../../sim/items';
import { observeWorld } from '../../sim/observations';
import { damageEnemy, type SimInternal, spawnEnemy, wakePack } from '../../sim/systems';
import type { Command } from '../../sim/world/actions';
import type { SimEvent } from '../../sim/world/events';
import { walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { h } from '../contracts/dom';
import type { SimSteps } from './simSteps';

const ROLES = ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const;

export interface ReactionReviewControls {
  wrap(steps: Pick<SimSteps, 'takeEvents'>): Pick<SimSteps, 'takeEvents'>;
  dispose(): void;
}

interface PendingBeat {
  wait: number;
  run(): void;
}

function directionFrom(hx: number, hz: number, x: number, z: number, side = 0): [number, number] {
  let dx = x - hx;
  let dz = z - hz;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len;
  dz /= len;
  if (side) return [-dz * side, dx * side];
  return [dx, dz];
}

function pushViewHits(sim: Sim, out: SimEvent[], how: { heavy: boolean; side?: number }): void {
  const obs = observeWorld(sim);
  const hero = obs.players[0]?.position;
  const hx = hero?.x ?? 0;
  const hz = hero?.z ?? 0;
  for (const row of obs.enemies) {
    const [dx, dz] = directionFrom(hx, hz, row.position.x, row.position.z, how.side);
    const amount = Math.max(1, Math.round((row.health?.max ?? 100) * (how.heavy ? 0.55 : 0.1)));
    out.push({
      type: 'hit',
      target: row.id,
      x: row.position.x,
      z: row.position.z,
      amount,
      crit: how.heavy,
      player: false,
      killed: false,
      dirX: dx,
      dirZ: dz,
    });
  }
}

function killCrew(sim: Sim, out: SimEvent[], weaponClass: WeaponClass, element?: 'shock'): void {
  const obs = observeWorld(sim);
  const eq = obs.inventory?.equipped.weapon;
  if (eq) eq.weaponClass = weaponClass;
  const hero = obs.players[0]?.position;
  const hx = hero?.x ?? 0;
  const hz = hero?.z ?? 0;
  const s = sim as SimInternal;
  for (const row of obs.enemies) {
    const [dx, dz] = directionFrom(hx, hz, row.position.x, row.position.z);
    const before = s.events.length;
    damageEnemy(s, row.id as unknown as Entity, (row.health?.max ?? 100) * 40, {
      dirX: dx,
      dirZ: dz,
      forceCrit: true,
      knockback: 0,
      stagger: 0,
      ailments: element === 'shock' ? { shock: 100 } : undefined,
    });
    for (let i = before; i < s.events.length; i++) {
      const ev = s.events[i] as SimEvent;
      out.push(element && ev.type === 'hit' ? { ...ev, element } : ev);
    }
  }
}

export function mountReactionReview({
  sim,
  command,
}: {
  sim: Sim;
  command(cmd: Command): void;
}): ReactionReviewControls {
  const queued: SimEvent[] = [];
  const scheduled: PendingBeat[] = [];
  let nextPack = 9800;

  const spawnCrew = () => {
    command({ type: 'clear_enemies' });
    for (const kind of ROLES) command({ type: 'spawn_enemy', kind, count: 1, radius: 4.5 });
  };

  const wakeCrew = () => {
    command({ type: 'clear_enemies' });
    const pack = ++nextPack;
    scheduled.push({
      wait: 2,
      run() {
        const obs = observeWorld(sim);
        const hero = obs.players[0]?.position ?? { x: 0, z: 0 };
        const s = sim as SimInternal;
        ROLES.forEach((kind, i) => {
          const a = (i / ROLES.length) * Math.PI * 2;
          let x = hero.x + Math.cos(a) * 5.2;
          let z = hero.z + Math.sin(a) * 5.2;
          if (!walkable(s.nav, x, z)) {
            x = hero.x + Math.cos(a) * 3;
            z = hero.z + Math.sin(a) * 3;
          }
          spawnEnemy(s, kind, x, z, {
            pack,
            elite: false,
            level: 8,
            awake: false,
            guard: false,
            angle: Math.atan2(hero.x - x, hero.z - z),
          });
        });
      },
    });
    scheduled.push({
      wait: 20,
      run() {
        wakePack(sim as SimInternal, pack);
      },
    });
  };

  const flurry = () => {
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      scheduled.push({
        wait: i * 4,
        run() {
          pushViewHits(sim, queued, { heavy: false, side });
        },
      });
    }
  };

  const banner =
    typeof document !== 'undefined' ? document.querySelector('[data-testid="review-banner"]') : null;
  let row: HTMLElement | null = null;
  if (banner) {
    const btn = (label: string, onClick: () => void) => {
      const el = h('button', { type: 'button', text: label });
      el.style.cssText =
        'background:transparent;color:var(--ui-ink);border:1px solid var(--ui-border);font:11px monospace;padding:2px 6px;cursor:pointer';
      el.onclick = onClick;
      return el;
    };
    row = h(
      'div',
      { 'data-testid': 'reaction-review-controls' },
      btn('LIGHT HIT', () => pushViewHits(sim, queued, { heavy: false, side: -1 })),
      btn('HEAVY HIT', () => pushViewHits(sim, queued, { heavy: true })),
      btn('FLURRY x4', flurry),
      btn('KILL: CUT', () => killCrew(sim, queued, 'halberd')),
      btn('KILL: THROW', () => killCrew(sim, queued, 'shotgun')),
      btn('KILL: SHOCK', () => killCrew(sim, queued, 'rifle', 'shock')),
      btn('SPAWN CREW', spawnCrew),
      btn('WAKE PACK', wakeCrew),
    );
    row.style.cssText = 'display:flex;align-items:center;gap:6px;padding:4px 0;flex-wrap:wrap';
    banner.prepend(row);
  }

  return {
    wrap(steps) {
      return {
        takeEvents() {
          for (let i = scheduled.length - 1; i >= 0; i--) {
            const beat = scheduled[i] as PendingBeat;
            if (beat.wait <= 0) {
              scheduled.splice(i, 1);
              beat.run();
            } else {
              beat.wait--;
            }
          }
          const base = steps.takeEvents();
          if (queued.length === 0) return base;
          const extra = queued.splice(0, queued.length);
          return base.length === 0 ? extra : [...base, ...extra];
        },
      };
    },
    dispose() {
      scheduled.length = 0;
      queued.length = 0;
      row?.remove();
    },
  };
}
