import { keyHints } from './keyHints';
/**
 * Floating numbers, loot labels, and anti-chaos overlay enemy nameplates.
 * All three change every frame, so they use pools of absolutely positioned elements
 * and pre-allocated scratch buffers: nodes are created once per peak concurrent count,
 * then reused in place without per-frame DOM or innerHTML churn.
 */

import { isTestModeSearch } from '../../engine/reducedMotion';
import {
  classifyRelativeThreat,
  deoverlapNameplates,
  type NameplateBox,
  type ThreatBandColor,
} from '../../sim/enemies';
import { type EnemyBarView, MAX_NAMEPLATE_RANGE_M } from '../contracts/floats';
import { h, setHidden, toggleClass } from './dom';
import { createLootButtons } from './lootLabel';
import type { Part } from './part';
import type { FloatText, HudState, LootLabel } from './state';
import { labelsFor } from './strings';

export { type EnemyBarView, MAX_NAMEPLATE_RANGE_M };
export const MAX_VISIBLE_NAMEPLATES = 12;
export const MINIMAP_SAFE_WIDTH = 220;
export const MINIMAP_SAFE_HEIGHT = 235;
export const MINIMAP_SAFE_MIN_VIEWPORT_W = 900;

const BASE_NAMEPLATE_WIDTH = 68;
const ELITE_NAMEPLATE_WIDTH = 88;
const BASE_NAMEPLATE_HEIGHT = 24;
const ELITE_NAMEPLATE_HEIGHT = 36;
const ENERGY_SUBBAR_HEIGHT = 5;

interface ResolvedEnemyBar {
  id: number;
  x: number;
  y: number;
  hpPct: number;
  elite: boolean;
  name: string;
  level: number;
  threatBand: ThreatBandColor;
  threatHex: string;
  hasEnergy: boolean;
  energyPct: number;
}

interface MutableNameplateBox {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  priority: number;
}

const makeEnemyBarRefs = (
  levelEl: HTMLElement,
  nameEl: HTMLElement,
  hpFillEl: HTMLElement,
  energyTrackEl: HTMLElement,
  energyFillEl: HTMLElement,
) => ({
  levelEl,
  nameEl,
  hpFillEl,
  energyTrackEl,
  energyFillEl,
  cls: 'ebar',
  enemyId: -1,
  x: Number.NaN,
  y: Number.NaN,
  hpPct: -1,
  level: -1,
  threatBand: '' as ThreatBandColor | '',
  threatHex: '',
  name: '\0',
  elite: null as boolean | null,
  hasEnergy: null as boolean | null,
  energyPct: -1,
});
type EnemyBarNodeRefs = ReturnType<typeof makeEnemyBarRefs>;

function viewportWidth(): number {
  if (typeof window === 'undefined') return 1280;
  return window.innerWidth > 0 ? window.innerWidth : 1280;
}

const EMPTY_RESOLVED_BARS: readonly ResolvedEnemyBar[] = [];

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function formatLevelBadge(level: number): string {
  const safe = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  return `LV ${String(safe).padStart(2, '0')}`;
}

function resolveEnemyLevel(b: EnemyBarView, playerLevel: number): number {
  const raw = b.spawnLevel ?? b.level;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.max(1, Math.floor(raw));
  }
  if (b.elite) return playerLevel + 1;
  return playerLevel;
}

const energyStateScratch = { hasEnergy: false, energyPct: 0 };

function resolveEnergyState(b: EnemyBarView): { hasEnergy: boolean; energyPct: number } {
  const rawEnergy = b.energyPct ?? b.shieldPct ?? b.resourcePct;
  const hasNumeric = typeof rawEnergy === 'number' && Number.isFinite(rawEnergy);
  const hasEnergy = b.hasEnergy === true || b.caster === true || hasNumeric;
  energyStateScratch.hasEnergy = hasEnergy;
  energyStateScratch.energyPct = hasEnergy ? clampPct(hasNumeric ? rawEnergy : 100) : 0;
  return energyStateScratch;
}

function computeNameplatePriority(b: EnemyBarView): number {
  if (typeof b.priority === 'number' && Number.isFinite(b.priority)) {
    return b.priority;
  }
  let p = 0;
  if (b.hovered || b.targeted) p += 100_000;
  if (b.elite) p += 10_000;
  const hpPct = clampPct(b.pct);
  p += (100 - hpPct) * 50;
  if (typeof b.distance === 'number' && Number.isFinite(b.distance)) {
    const clampedDist = Math.max(0, Math.min(MAX_NAMEPLATE_RANGE_M, b.distance));
    p += Math.round((MAX_NAMEPLATE_RANGE_M - clampedDist) * 10);
  }
  return p;
}

/** Generic pool keyed by id. */
class Pool<T extends { id: number }> {
  private live = new Map<number, HTMLElement>();
  private free: HTMLElement[] = [];
  private ids = new Set<number>();
  constructor(
    private host: HTMLElement,
    private make: () => HTMLElement,
    private patch: (el: HTMLElement, v: T, fresh: boolean) => void,
  ) {}
  sync(list: readonly T[]): void {
    if (list.length === 0 && this.live.size === 0) return;
    // Release first so a frame full of new ids reuses the elements of the old ones.
    this.ids.clear();
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item) this.ids.add(item.id);
    }
    for (const [id, el] of this.live) {
      if (this.ids.has(id)) continue;
      el.hidden = true;
      this.live.delete(id);
      this.free.push(el);
    }
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      if (!v) continue;
      let el = this.live.get(v.id);
      let fresh = false;
      if (!el) {
        el = this.free.pop();
        if (!el) {
          el = this.make();
          this.host.append(el);
        }
        el.hidden = false;
        this.live.set(v.id, el);
        fresh = true;
      }
      this.patch(el, v, fresh);
    }
  }
}

export function createFloats(): Part {
  const el = h('div', { class: 'floats', 'aria-hidden': 'true' });
  const cache = new WeakMap<HTMLElement, { cls: string; text: string; x: number; y: number }>();
  let prefix = '';
  const pool = new Pool<FloatText>(
    el,
    () => {
      const node = h('div', { class: 'float' });
      cache.set(node, { cls: 'float', text: '', x: Number.NaN, y: Number.NaN });
      return node;
    },
    (node, f, fresh) => {
      const c = cache.get(node);
      const cls = `float float-${f.style}`;
      const dmg = f.style === 'hit' || f.style === 'crit' || f.style === 'hurt';
      const text = dmg ? prefix + f.text : f.text;
      const rx = Math.round(f.x);
      const ry = Math.round(f.y);
      if (!c || c.cls !== cls) {
        node.className = cls;
        if (c) c.cls = cls;
      }
      if (!c || c.text !== text) {
        node.textContent = text;
        if (c) c.text = text;
      }
      if (!c || c.x !== rx || c.y !== ry) {
        node.style.setProperty('transform', `translate3d(${rx}px, ${ry}px, 0)`);
        if (c) {
          c.x = rx;
          c.y = ry;
        }
      }
      if (fresh) toggleClass(node, 'float-new', true);
    },
  );
  return {
    el,
    update(s: HudState) {
      prefix = labelsFor(s.decay).floatPrefix;
      pool.sync(s.settings.combatText ? s.floats : []);
    },
  };
}

export function createLoot(
  onPickup?: (dropEntityId: number, worldX?: number, worldZ?: number) => void,
): Part {
  const el = h('div', { class: 'loot-labels' });
  const buttons = createLootButtons(onPickup);
  const pool = new Pool<LootLabel>(el, buttons.create, buttons.paint);
  let prevSettings: HudState['settings'] | undefined;
  let lastHidden: boolean | null = null;
  let lastFinaleRewards: boolean | null = null;
  return {
    el,
    update(s) {
      const finale = !!s.map.finale;
      const hidden = finale && !!s.conversation;
      if (hidden !== lastHidden) {
        lastHidden = hidden;
        setHidden(el, hidden);
      }
      const finaleRewards = finale && s.loot.length > 0;
      if (finaleRewards !== lastFinaleRewards) {
        lastFinaleRewards = finaleRewards;
        toggleClass(el, 'finale-rewards', finaleRewards);
      }
      if (s.settings !== prevSettings) {
        prevSettings = s.settings;
        buttons.setKeys(keyHints(s.settings));
      }
      pool.sync(s.loot);
    },
  };
}

/**
 * Floating overlay enemy nameplates (LV XX badge + HP bar + optional Energy sub-bar)
 * with priority culling & deterministic 2D AABB de-overlap (`deoverlapNameplates`). Bosses have the panel of `bossHud.ts` instead.
 */
export function createEnemyBars(): Part {
  const el = h('div', { class: 'enemy-bars', 'aria-hidden': 'true' });
  const poolHost = h('div', { class: 'enemy-bars-pool', 'data-testid': 'enemy-nameplates-layer' });
  el.append(poolHost);

  const nodeRefs = new WeakMap<HTMLElement, EnemyBarNodeRefs>();
  let writeCoords = false;
  let lastShowNameplates: boolean | null = null;

  const pool = new Pool<ResolvedEnemyBar>(
    poolHost,
    () => {
      const levelEl = h('span', { class: 'ebar-level', 'data-testid': 'ebar-level' });
      const nameEl = h('div', { class: 'ebar-name', 'data-testid': 'ebar-name' });
      const headEl = h('div', { class: 'ebar-head' }, levelEl, nameEl);
      const hpFillEl = h('div', { class: 'ebar-fill', 'data-testid': 'ebar-hp-fill' });
      const hpTrackEl = h('div', { class: 'ebar-track' }, hpFillEl);
      const energyFillEl = h('div', { class: 'ebar-energy-fill', 'data-testid': 'ebar-energy-fill' });
      const energyTrackEl = h(
        'div',
        { class: 'ebar-energy-track', 'data-testid': 'ebar-energy-track', hidden: true },
        energyFillEl,
      );
      const barsEl = h('div', { class: 'ebar-bars' }, hpTrackEl, energyTrackEl);
      const root = h('div', { class: 'ebar', 'data-testid': 'enemy-nameplate' }, headEl, barsEl);
      nodeRefs.set(root, makeEnemyBarRefs(levelEl, nameEl, hpFillEl, energyTrackEl, energyFillEl));
      return root;
    },
    (node, b) => {
      const refs = nodeRefs.get(node);
      if (!refs) return;
      const cls = b.elite ? 'ebar ebar-elite' : 'ebar';
      const rx = Math.round(b.x);
      const ry = Math.round(b.y);
      if (refs.cls !== cls) {
        refs.cls = cls;
        node.className = cls;
      }
      if (refs.level !== b.level) {
        refs.level = b.level;
        refs.levelEl.textContent = formatLevelBadge(b.level);
        refs.levelEl.setAttribute('data-level', String(b.level));
      }
      if (refs.threatHex !== b.threatHex) {
        refs.threatHex = b.threatHex;
        refs.levelEl.style.setProperty('color', b.threatHex);
      }
      if (refs.threatBand !== b.threatBand) {
        refs.threatBand = b.threatBand;
        refs.levelEl.setAttribute('data-threat-band', b.threatBand);
      }
      const shownName = b.elite ? b.name : '';
      if (refs.name !== shownName) {
        refs.name = shownName;
        refs.nameEl.textContent = shownName;
      }
      if (refs.elite !== b.elite) {
        refs.elite = b.elite;
        setHidden(refs.nameEl, !b.elite);
      }
      if (refs.hpPct !== b.hpPct) {
        refs.hpPct = b.hpPct;
        refs.hpFillEl.style.setProperty('transform', `scaleX(${(b.hpPct * 0.01).toFixed(3)})`);
        node.setAttribute('data-pct', String(b.hpPct));
      }
      if (refs.hasEnergy !== b.hasEnergy) {
        refs.hasEnergy = b.hasEnergy;
        setHidden(refs.energyTrackEl, !b.hasEnergy);
        node.setAttribute('data-has-energy', b.hasEnergy ? 'true' : 'false');
      }
      if (b.hasEnergy && refs.energyPct !== b.energyPct) {
        refs.energyPct = b.energyPct;
        refs.energyFillEl.style.setProperty('width', `${b.energyPct}%`);
      }
      if (refs.enemyId !== b.id) {
        refs.enemyId = b.id;
        node.setAttribute('data-enemy-id', String(b.id));
      }
      if (refs.x !== rx || refs.y !== ry) {
        if (refs.x !== rx) {
          refs.x = rx;
          if (writeCoords) node.setAttribute('data-x', String(rx));
        }
        if (refs.y !== ry) {
          refs.y = ry;
          if (writeCoords) node.setAttribute('data-y', String(ry));
        }
        node.style.setProperty('transform', `translate3d(${rx}px, ${ry}px, 0)`);
      }
    },
  );

  // Pre-allocated scratch buffers reused every frame to avoid per-frame object allocations.
  const boxPool: MutableNameplateBox[] = [];
  const layoutOut: MutableNameplateBox[] = [];
  const layoutPool: MutableNameplateBox[] = [];
  const resolvedPool: ResolvedEnemyBar[] = [];
  const inputBoxes: NameplateBox[] = [];
  const visibleBars: ResolvedEnemyBar[] = [];
  const byIdMap = new Map<number, ResolvedEnemyBar>();

  return {
    el,
    update(s: HudState) {
      const list = (s.enemyBars ?? []) as readonly EnemyBarView[];
      const playerLevel = Number.isFinite(s.character?.level)
        ? Math.max(1, Math.floor(s.character?.level ?? 1))
        : 1;

      const showNameplates = s.settings?.enemyNameplates !== false;
      if (showNameplates !== lastShowNameplates) {
        lastShowNameplates = showNameplates;
        setHidden(poolHost, !showNameplates);
      }
      if (!showNameplates) {
        pool.sync(EMPTY_RESOLVED_BARS);
        return;
      }

      if (list.length === 0) {
        pool.sync(EMPTY_RESOLVED_BARS);
        return;
      }

      writeCoords = typeof window === 'undefined' || isTestModeSearch();
      inputBoxes.length = 0;
      visibleBars.length = 0;
      byIdMap.clear();

      const vpW = viewportWidth();
      const excludeMinimapZone = vpW >= MINIMAP_SAFE_MIN_VIEWPORT_W;
      const minimapSafeLeft = vpW - MINIMAP_SAFE_WIDTH;

      let count = 0;
      for (let i = 0; i < list.length; i++) {
        const raw = list[i];
        if (!raw) continue;
        if (
          typeof raw.distance === 'number' &&
          Number.isFinite(raw.distance) &&
          raw.distance > MAX_NAMEPLATE_RANGE_M &&
          !raw.hovered &&
          !raw.targeted
        ) {
          continue;
        }
        if (excludeMinimapZone && raw.x >= minimapSafeLeft && raw.y <= MINIMAP_SAFE_HEIGHT) {
          continue;
        }

        const level = resolveEnemyLevel(raw, playerLevel);
        const threat = classifyRelativeThreat(level, playerLevel);
        const { hasEnergy, energyPct } = resolveEnergyState(raw);
        const hpPct = clampPct(raw.pct);

        let resolved = resolvedPool[count];
        if (!resolved) {
          resolved = {
            id: raw.id,
            x: raw.x,
            y: raw.y,
            hpPct,
            elite: raw.elite,
            name: raw.name,
            level,
            threatBand: raw.threatBand ?? threat.threatBand,
            threatHex: raw.threatHex ?? threat.threatHex,
            hasEnergy,
            energyPct,
          };
          resolvedPool[count] = resolved;
        } else {
          resolved.id = raw.id;
          resolved.x = raw.x;
          resolved.y = raw.y;
          resolved.hpPct = hpPct;
          resolved.elite = raw.elite;
          resolved.name = raw.name;
          resolved.level = level;
          resolved.threatBand = raw.threatBand ?? threat.threatBand;
          resolved.threatHex = raw.threatHex ?? threat.threatHex;
          resolved.hasEnergy = hasEnergy;
          resolved.energyPct = energyPct;
        }

        const w =
          typeof raw.w === 'number' && Number.isFinite(raw.w) && raw.w > 0
            ? raw.w
            : raw.elite
              ? ELITE_NAMEPLATE_WIDTH
              : BASE_NAMEPLATE_WIDTH;
        const h =
          typeof raw.h === 'number' && Number.isFinite(raw.h) && raw.h > 0
            ? raw.h
            : (raw.elite ? ELITE_NAMEPLATE_HEIGHT : BASE_NAMEPLATE_HEIGHT) +
              (hasEnergy ? ENERGY_SUBBAR_HEIGHT : 0);
        const priority = computeNameplatePriority(raw);

        let box = boxPool[count];
        if (!box) {
          box = { id: raw.id, x: raw.x - w * 0.5, y: raw.y, w, h, priority };
          boxPool[count] = box;
        } else {
          box.id = raw.id;
          box.x = raw.x - w * 0.5;
          box.y = raw.y;
          box.w = w;
          box.h = h;
          box.priority = priority;
        }

        inputBoxes.push(box);
        byIdMap.set(raw.id, resolved);
        count++;
      }

      const laidOut = deoverlapNameplates(inputBoxes, MAX_VISIBLE_NAMEPLATES, layoutOut, layoutPool);
      for (let i = 0; i < laidOut.length; i++) {
        const box = laidOut[i];
        if (!box) continue;
        const resolved = byIdMap.get(box.id);
        if (!resolved) continue;
        const rx = box.x + box.w * 0.5;
        const ry = box.y;
        if (excludeMinimapZone && rx >= minimapSafeLeft && ry <= MINIMAP_SAFE_HEIGHT) {
          continue;
        }
        resolved.x = rx;
        resolved.y = ry;
        visibleBars.push(resolved);
      }

      pool.sync(visibleBars);
    },
  };
}
