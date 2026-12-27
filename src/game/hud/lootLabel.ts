import { TIER_NAMES, type Tier } from '../../sim/items';
import { h } from './dom';
import { tierShape } from './icons';
import type { KeyHints } from './keyHints';
import { tierVar } from './rarity';
import type { LootLabel } from './state';

const SOLID_PIPS: readonly string[] = ['', '●', '●●', '●●●', '●●●●', '●●●●●', '●●●●●●'];

interface LootNodeRefs {
  hint: HTMLElement;
  cue: HTMLElement;
  detail: HTMLElement;
  cueText?: string;
  detailText?: string;
  pips: HTMLElement;
  name: HTMLElement;
  id: number;
  worldX?: number;
  worldZ?: number;
  shapeTier?: Tier;
  tier: number;
  compact: boolean | null;
  labelName: string;
  hintText: string;
  x: number;
  y: number;
}

/** A pooled button can switch between full and compact while its item stays on the ground. */
function paintLootLabel(node: HTMLElement, r: LootNodeRefs, l: LootLabel) {
  const tier = Math.max(1, Math.min(6, Math.round(l.tier))) as Tier;
  const compact = Boolean(l.compact);
  r.worldX = l.worldX;
  r.worldZ = l.worldZ;
  if (r.id !== l.id) {
    r.id = l.id;
    node.setAttribute('data-drop-id', String(l.id));
  }
  if (r.tier !== tier) {
    r.tier = tier;
    node.style.setProperty('color', tierVar(tier));
    node.style.setProperty('border-style', tier >= 4 ? 'double' : tier >= 2 ? 'solid' : 'dashed');
    // A double border needs 3 px to show two lines.
    node.style.setProperty('border-width', tier >= 4 ? '3px' : '1px');
  }
  if (compact) {
    if (r.shapeTier !== tier || r.compact !== true) {
      r.pips.replaceChildren(tierShape(tier, tierVar(tier)));
      r.shapeTier = tier;
    }
    if (r.labelName !== l.name || r.compact !== true) {
      r.name.textContent = l.name;
      r.labelName = l.name;
    }
  } else {
    if (r.compact !== false || r.shapeTier !== undefined || r.pips.textContent !== SOLID_PIPS[tier]) {
      r.shapeTier = undefined;
      r.pips.textContent = SOLID_PIPS[tier] ?? '';
    }
    const fullName = `${l.name} (${TIER_NAMES[tier]})`;
    if (r.labelName !== fullName || r.compact !== false) {
      r.name.textContent = fullName;
      r.labelName = fullName;
    }
  }
  if (r.cueText !== l.cue) {
    r.cueText = l.cue;
    r.cue.textContent = l.cue ?? '';
  }
  if (r.detailText !== l.detail) {
    r.detailText = l.detail;
    r.detail.textContent = l.detail ?? '';
    if (l.detail) node.setAttribute('aria-description', l.detail);
    else node.removeAttribute('aria-description');
  }
  r.compact = compact;
  const rx = Math.round(l.x);
  const ry = Math.round(l.y);
  if (r.x !== rx || r.y !== ry) {
    r.x = rx;
    r.y = ry;
    node.style.setProperty('transform', `var(--loot-placement, translate3d(${rx}px, ${ry}px, 0))`);
  }
}

export function createLootButtons(onPickup?: (id: number, x?: number, z?: number) => void) {
  const refs = new WeakMap<HTMLElement, LootNodeRefs>();
  let hintText = '';
  return {
    setKeys(keys: KeyHints) {
      const key = keys.of('interact', 'KeyE');
      hintText = key ? `[${key}]` : '';
    },
    create: () => {
      const pips = h('span', { class: 'loot-pips' });
      const name = h('span', { class: 'loot-name' });
      const hint = h('span', { class: 'loot-hint' });
      const cue = h('span', { class: 'loot-cue' });
      const detail = h('span', { class: 'loot-delta', 'aria-hidden': 'true' });
      const node = h(
        'button',
        { type: 'button', class: 'loot', 'data-testid': 'loot-label' },
        pips,
        name,
        cue,
        hint,
        detail,
      );
      const ref: LootNodeRefs = {
        pips,
        name,
        cue,
        hint,
        detail,
        id: -1,
        tier: -1,
        compact: null,
        labelName: '\0',
        hintText: '\0',
        x: Number.NaN,
        y: Number.NaN,
      };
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
    paint: (node: HTMLElement, l: LootLabel) => {
      const ref = refs.get(node);
      if (ref) {
        if (ref.hintText !== hintText) {
          ref.hintText = hintText;
          ref.hint.textContent = hintText;
        }
        paintLootLabel(node, ref, l);
      }
    },
  };
}
