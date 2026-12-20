/**
 * Floating numbers, loot labels, and anti-chaos overlay enemy nameplates.
 * All three change every frame, so they use pools of absolutely positioned elements
 * and pre-allocated scratch buffers: nodes are created once per peak concurrent count,
 * then reused in place without per-frame DOM or innerHTML churn.
 */

import { TIER_COLORS, TIER_NAMES } from '../../sim/items/index';
import type { Tier } from '../../sim/items/types';
import {
  classifyRelativeThreat,
  deoverlapNameplates,
  type NameplateBox,
  type ThreatBandColor,
} from '../../sim/systems/enemyLevelScaling';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
import { cssColor, tierPips } from './icons';
import type { Part } from './part';
import type { EnemyBar, FloatText, HudState, LootLabel } from './state';
import { labelsFor } from './strings';

export const MAX_VISIBLE_NAMEPLATES = 12;
export const MAX_NAMEPLATE_RANGE_M = 14;
export const MINIMAP_SAFE_WIDTH = 220;
export const MINIMAP_SAFE_HEIGHT = 235;
export const MINIMAP_SAFE_MIN_VIEWPORT_W = 900;

const BASE_NAMEPLATE_WIDTH = 68;
const ELITE_NAMEPLATE_WIDTH = 88;
const BASE_NAMEPLATE_HEIGHT = 24;
const ELITE_NAMEPLATE_HEIGHT = 36;
const ENERGY_SUBBAR_HEIGHT = 5;

const NAMEPLATE_STYLE_TESTID = 'enemy-nameplate-style';

const NAMEPLATE_CSS = `
.ebar {
  position: absolute;
  left: 0;
  top: 0;
  margin-left: -34px;
  width: 68px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 2px;
  pointer-events: none;
  will-change: transform;
}
.ebar.ebar-elite {
  margin-left: -44px;
  width: 88px;
}
.ebar-head {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
}
.ebar-level {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.04em;
  padding: 1px 4px;
  background: #0a0a0c;
  border: 1px solid #3a3d45;
  white-space: nowrap;
  flex: 0 0 auto;
}
.ebar-name {
  font-family: var(--font-display, "Inter", "Noto Sans", system-ui, sans-serif);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  line-height: 1.1;
  color: var(--amber, #FFB347);
  text-shadow: 0 1px 2px #000000;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ebar-bars {
  display: flex;
  flex-direction: column;
  gap: 1px;
  width: 100%;
}
.ebar-energy-track {
  width: 100%;
  height: 3px;
  background: #05070a;
  border: 1px solid #2b3542;
  overflow: hidden;
}
.ebar-energy-fill {
  height: 100%;
  width: 100%;
  background: var(--cyan, #18E0D0);
  transition: width 0.08s linear;
}
.boss-head {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 6px;
}
.boss-head .boss-name {
  margin-bottom: 0;
}
.boss-level {
  font-family: var(--font-mono, "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.06em;
  padding: 2px 5px;
  background: #0a0a0c;
  border: 1px solid #3a3d45;
  white-space: nowrap;
}
.boss-energy-track {
  width: 100%;
  height: 4px;
  margin-top: 3px;
  background: #05070a;
  border: 1px solid #2b3542;
  overflow: hidden;
}
.boss-energy-fill {
  height: 100%;
  width: 100%;
  background: var(--cyan, #18E0D0);
  transition: width 0.1s linear;
}
`;

/** Extended nameplate view fields supported alongside base `EnemyBar`. */
export interface EnemyBarView extends EnemyBar {
  level?: number;
  spawnLevel?: number;
  energyPct?: number;
  shieldPct?: number;
  resourcePct?: number;
  hasEnergy?: boolean;
  caster?: boolean;
  hovered?: boolean;
  targeted?: boolean;
  distance?: number;
  priority?: number;
  w?: number;
  h?: number;
  threatBand?: ThreatBandColor;
  threatHex?: string;
}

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

interface EnemyBarNodeRefs {
  levelEl: HTMLElement;
  nameEl: HTMLElement;
  hpFillEl: HTMLElement;
  energyTrackEl: HTMLElement;
  energyFillEl: HTMLElement;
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
  if (b.boss) return playerLevel + 3;
  if (b.elite) return playerLevel + 1;
  return playerLevel;
}

function resolveEnergyState(b: EnemyBarView): { hasEnergy: boolean; energyPct: number } {
  const rawEnergy = b.energyPct ?? b.shieldPct ?? b.resourcePct;
  const hasNumeric = typeof rawEnergy === 'number' && Number.isFinite(rawEnergy);
  const hasEnergy = b.hasEnergy === true || b.caster === true || hasNumeric;
  const energyPct = hasEnergy ? clampPct(hasNumeric ? rawEnergy : 100) : 0;
  return { hasEnergy, energyPct };
}

function computeNameplatePriority(b: EnemyBarView): number {
  if (typeof b.priority === 'number' && Number.isFinite(b.priority)) {
    return b.priority;
  }
  let p = 0;
  if (b.hovered || b.targeted) p += 100_000;
  if (b.boss) p += 50_000;
  else if (b.elite) p += 10_000;
  const hpPct = clampPct(b.pct);
  p += (100 - hpPct) * 50;
  if (typeof b.distance === 'number' && Number.isFinite(b.distance)) {
    const clampedDist = Math.max(0, Math.min(MAX_NAMEPLATE_RANGE_M, b.distance));
    p += Math.round((MAX_NAMEPLATE_RANGE_M - clampedDist) * 10);
  }
  return p;
}

function mountNameplateStyle(fallbackRoot?: HTMLElement | null): void {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
  const host = (document.head as HTMLElement | null | undefined) ?? fallbackRoot ?? null;
  if (!host) return;
  const existing =
    typeof host.querySelector === 'function'
      ? host.querySelector(`[data-testid=${NAMEPLATE_STYLE_TESTID}]`)
      : null;
  if (existing) return;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', NAMEPLATE_STYLE_TESTID);
  styleEl.textContent = NAMEPLATE_CSS;
  host.append(styleEl);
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
  let prefix = '';
  const pool = new Pool<FloatText>(
    el,
    () => h('div', { class: 'float' }),
    (node, f, fresh) => {
      const style = `float float-${f.style}`;
      if (node.className !== style) node.className = style;
      const dmg = f.style === 'hit' || f.style === 'crit' || f.style === 'hurt';
      setText(node, dmg ? prefix + f.text : f.text);
      setStyle(node, 'transform', `translate(${Math.round(f.x)}px, ${Math.round(f.y)}px)`);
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

interface LootNodeRefs {
  pips: HTMLElement;
  name: HTMLElement;
  hint: HTMLElement;
  id: number;
  worldX?: number;
  worldZ?: number;
}

export function createLoot(
  onPickup?: (dropEntityId: number, worldX?: number, worldZ?: number) => void,
): Part {
  const el = h('div', { class: 'loot-labels' });
  const refs = new WeakMap<HTMLElement, LootNodeRefs>();
  const pool = new Pool<LootLabel>(
    el,
    () => {
      const pips = h('span', { class: 'loot-pips' });
      const name = h('span', { class: 'loot-name' });
      const hint = h('span', { class: 'loot-hint', text: '[E]' });
      const node = h(
        'button',
        { type: 'button', class: 'loot', 'data-testid': 'loot-label' },
        pips,
        name,
        hint,
      );
      const ref: LootNodeRefs = { pips, name, hint, id: -1 };
      refs.set(node, ref);
      node.addEventListener('pointerdown', (e) => {
        e.stopPropagation?.();
      });
      node.addEventListener('click', (e) => {
        e.stopPropagation?.();
        const cur = refs.get(node);
        if (cur && cur.id >= 0) {
          onPickup?.(cur.id, cur.worldX, cur.worldZ);
        }
      });
      return node;
    },
    (node, l) => {
      const tier = Math.max(1, Math.min(6, Math.round(l.tier))) as Tier;
      const color = cssColor(TIER_COLORS[tier]);
      const r = refs.get(node);
      if (r) {
        r.id = l.id;
        r.worldX = l.worldX;
        r.worldZ = l.worldZ;
        setText(r.pips, tierPips(tier).replaceAll('○', ''));
        setText(r.name, `${l.name} (${TIER_NAMES[tier]})`);
      }
      setAttr(node, 'data-drop-id', String(l.id));
      setStyle(node, 'color', color);
      setStyle(node, 'transform', `translate(${Math.round(l.x)}px, ${Math.round(l.y)}px)`);
      setStyle(node, 'border-style', tier >= 4 ? 'double' : tier >= 2 ? 'solid' : 'dashed');
    },
  );
  return { el, update: (s) => pool.sync(s.loot) };
}

/**
 * Floating overlay enemy nameplates (LV XX badge + HP bar + optional Energy sub-bar)
 * with priority culling & deterministic 2D AABB de-overlap (`deoverlapNameplates`),
 * plus top-center Boss bar (always visible when active, even if overhead nameplates are off).
 */
export function createEnemyBars(): Part {
  const el = h('div', { class: 'enemy-bars', 'aria-hidden': 'true' });
  mountNameplateStyle(el);

  const bossLevelEl = h('span', {
    class: 'boss-level',
    'data-testid': 'boss-bar-level',
    text: 'LV 04',
  });
  const bossName = h('div', { class: 'boss-name' });
  const bossHead = h('div', { class: 'boss-head' }, bossLevelEl, bossName);
  const bossFill = h('div', { class: 'boss-fill' });
  const bossTrack = h('div', { class: 'boss-track' }, bossFill);
  const bossEnergyFill = h('div', { class: 'boss-energy-fill' });
  const bossEnergyTrack = h(
    'div',
    { class: 'boss-energy-track', 'data-testid': 'boss-bar-energy', hidden: true },
    bossEnergyFill,
  );
  const bossWrap = h('div', { class: 'boss-bar', hidden: true }, bossHead, bossTrack, bossEnergyTrack);
  el.append(bossWrap);

  const poolHost = h('div', { class: 'enemy-bars-pool', 'data-testid': 'enemy-nameplates-layer' });
  el.append(poolHost);

  const nodeRefs = new WeakMap<HTMLElement, EnemyBarNodeRefs>();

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
      nodeRefs.set(root, { levelEl, nameEl, hpFillEl, energyTrackEl, energyFillEl });
      return root;
    },
    (node, b) => {
      const cls = b.elite ? 'ebar ebar-elite' : 'ebar';
      if (node.className !== cls) node.className = cls;
      const refs = nodeRefs.get(node);
      if (refs) {
        setText(refs.levelEl, formatLevelBadge(b.level));
        setStyle(refs.levelEl, 'color', b.threatHex);
        setAttr(refs.levelEl, 'data-threat-band', b.threatBand);
        setAttr(refs.levelEl, 'data-level', String(b.level));
        setText(refs.nameEl, b.elite ? b.name : '');
        setHidden(refs.nameEl, !b.elite);
        setStyle(refs.hpFillEl, 'width', `${b.hpPct}%`);
        setHidden(refs.energyTrackEl, !b.hasEnergy);
        if (b.hasEnergy) {
          setStyle(refs.energyFillEl, 'width', `${b.energyPct}%`);
        }
      }
      setAttr(node, 'data-enemy-id', String(b.id));
      setAttr(node, 'data-x', String(Math.round(b.x)));
      setAttr(node, 'data-y', String(Math.round(b.y)));
      setAttr(node, 'data-pct', String(b.hpPct));
      setAttr(node, 'data-has-energy', b.hasEnergy ? 'true' : 'false');
      setStyle(node, 'transform', `translate(${Math.round(b.x)}px, ${Math.round(b.y)}px)`);
    },
  );

  // Pre-allocated scratch buffers reused every frame to avoid per-frame object allocations.
  const boxPool: MutableNameplateBox[] = [];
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

      let boss: EnemyBarView | null = null;
      for (let i = 0; i < list.length; i++) {
        const entry = list[i];
        if (entry?.boss) {
          boss = entry;
          break;
        }
      }

      if (boss) {
        setHidden(bossWrap, false);
        const bossLevel = resolveEnemyLevel(boss, playerLevel);
        const bossThreat = classifyRelativeThreat(bossLevel, playerLevel);
        const bossBand = boss.threatBand ?? bossThreat.threatBand;
        const bossHex = boss.threatHex ?? bossThreat.threatHex;
        setText(bossLevelEl, formatLevelBadge(bossLevel));
        setStyle(bossLevelEl, 'color', bossHex);
        setAttr(bossLevelEl, 'data-threat-band', bossBand);
        setAttr(bossLevelEl, 'data-level', String(bossLevel));
        setText(bossName, boss.name);
        setStyle(bossFill, 'width', `${clampPct(boss.pct)}%`);
        const bossEnergy = resolveEnergyState(boss);
        setHidden(bossEnergyTrack, !bossEnergy.hasEnergy);
        if (bossEnergy.hasEnergy) {
          setStyle(bossEnergyFill, 'width', `${bossEnergy.energyPct}%`);
        }
      } else {
        setHidden(bossWrap, true);
      }

      const showNameplates = s.settings?.enemyNameplates !== false;
      if (!showNameplates) {
        setHidden(poolHost, true);
        pool.sync(EMPTY_RESOLVED_BARS);
        return;
      }

      setHidden(poolHost, false);
      inputBoxes.length = 0;
      visibleBars.length = 0;
      byIdMap.clear();

      const vpW = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1280;
      const excludeMinimapZone = vpW >= MINIMAP_SAFE_MIN_VIEWPORT_W;
      const minimapSafeLeft = vpW - MINIMAP_SAFE_WIDTH;

      let count = 0;
      for (let i = 0; i < list.length; i++) {
        const raw = list[i];
        if (!raw || raw.boss) continue;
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

      const laidOut = deoverlapNameplates(inputBoxes, MAX_VISIBLE_NAMEPLATES);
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
