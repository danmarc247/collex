/**
 * Debug tab: VFX CATALOG & LIVE PREVIEW.
 *
 * Dynamically renders every entry from `VFX_REGISTRY` across all 7 categories (including all
 * 14 CW/CCW orbital glitch variants) with category filter chips, live search, active toggle
 * count badge, `CLEAR ALL TOGGLES`, and per-entry `TRIGGER` / `TOGGLE` (`ACTIVE`/`OFF`) actions.
 */
import {
  createVfxPreviewController,
  getVfxEntry,
  listVfxByCategory,
  searchVfxEntries,
  VFX_CATEGORIES,
  VFX_CATEGORY_LABELS,
  VFX_REGISTRY,
  type VfxCategory,
  type VfxEntry,
  type VfxMode,
  type VfxPreviewController,
} from '../../../engine/vfxRegistry';
import { h, setText } from '../dom';
import type { DebugTabMount } from './types';
import { chip, emptyState, searchBox, section, toolbar } from './ui';

export const VFX_PREVIEW_EVENT = 'collex:vfx-preview';

export interface VfxPreviewEventDetail {
  readonly id: string;
  readonly category: VfxCategory;
  readonly mode: VfxMode;
  readonly active: boolean;
}

type FilterCategory = 'ALL' | VfxCategory;

const AILMENT_COMMAND_BY_ID: Readonly<Record<string, 'burn' | 'poison' | 'shock'>> = {
  ailment_burn_glow: 'burn',
  ailment_poison_glow: 'poison',
  ailment_shock_glow: 'shock',
};

const defaultPreviewController = createVfxPreviewController();

/** Returns the shared VFX preview controller used by the Debug Menu VFX tab. */
export function getVfxPreviewController(): VfxPreviewController {
  return defaultPreviewController;
}

function ensureVfxStyles(): void {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById('dbgx-vfx-style')) return;
  const style = document.createElement('style');
  style.id = 'dbgx-vfx-style';
  style.textContent = `
.hud .dbgx-vfx-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.hud .dbgx-vfx-pill {
  background: #000000;
  color: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.28);
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0.1em;
  padding: 4px 8px;
  cursor: pointer;
}
.hud .dbgx-vfx-pill:hover {
  border-color: #ffffff;
  color: #ffffff;
}
.hud .dbgx-vfx-pill.active {
  background: #ffffff;
  color: #000000;
  border-color: #ffffff;
}
.hud .dbgx-vfx-pill:focus-visible,
.hud .dbgx-vfx-btn:focus-visible,
.hud .dbgx-vfx-clear:focus-visible {
  outline: 2px solid #18e0d0;
  outline-offset: 1px;
}
.hud .dbgx-vfx-summary,
.hud [data-testid='dbg-vfx'] .dbg-group-title,
.hud [data-testid='dbg-vfx'] .dbgx-search,
.hud [data-testid='dbg-vfx'] .dbgx-empty {
  font-size: 12px;
}
.hud .dbgx-vfx-clear {
  width: auto;
  padding: 5px 10px;
}
.hud .dbgx-vfx-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 8px;
}
.hud .dbgx-vfx-card {
  background: #0a0a0c;
  border: 1px solid #3a3d45;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hud .dbgx-vfx-card:hover {
  border-color: rgba(255, 255, 255, 0.55);
}
.hud .dbgx-vfx-card.is-active {
  border-color: #18e0d0;
}
.hud .dbgx-vfx-title {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: #f5f5f7;
  word-break: break-word;
}
.hud .dbgx-vfx-id {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  word-break: break-word;
}
.hud .dbgx-vfx-desc {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.82);
}
.hud .dbgx-vfx-tags {
  font-size: 12px;
  line-height: 1.35;
  color: #8c8c94;
  word-break: break-word;
}
.hud .dbgx-vfx-footer {
  margin-top: auto;
  padding-top: 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.hud .dbgx-vfx-btn {
  min-width: 96px;
  text-align: center;
}
.hud .dbgx-vfx-btn.is-on {
  background: #ffffff;
  color: #000000;
  border-color: #ffffff;
}
`;
  document.head.append(style);
}

function dispatchVfxPreview(detail: VfxPreviewEventDetail): void {
  if (
    typeof window === 'undefined' ||
    typeof window.dispatchEvent !== 'function' ||
    typeof CustomEvent === 'undefined'
  ) {
    return;
  }
  window.dispatchEvent(new CustomEvent<VfxPreviewEventDetail>(VFX_PREVIEW_EVENT, { detail }));
}

/** Creates a DebugTabMount bound to the supplied (or shared) VFX preview controller. */
export function createVfxTabMount(
  controller: VfxPreviewController = defaultPreviewController,
): DebugTabMount {
  return (ctx) => {
    ensureVfxStyles();

    let activeCategory: FilterCategory = 'ALL';
    let query = '';

    const pillBar = h('div', {
      class: 'dbgx-vfx-pills',
      role: 'group',
      'aria-label': 'VFX category filter',
      'data-testid': 'dbg-vfx-categories',
    });
    const pillBtns = new Map<FilterCategory, HTMLButtonElement>();
    const summary = h('span', { class: 'muted mono dbgx-vfx-summary', 'data-testid': 'dbg-vfx-summary' });
    const activeBadge = h('span', {
      class: 'dbgx-chip muted-chip',
      'data-testid': 'dbg-vfx-active-count',
      role: 'status',
      text: '0 ACTIVE',
    });
    const clearBtn = h('button', {
      type: 'button',
      class: 'dbg-btn danger dbgx-vfx-clear',
      'data-testid': 'dbg-vfx-clear-toggles',
      text: 'CLEAR ALL TOGGLES',
    });
    const grid = h('div', { class: 'dbgx-vfx-grid', 'data-testid': 'dbg-vfx-grid' });

    const cardControls = new Map<
      string,
      { card: HTMLElement; btn: HTMLButtonElement; countBadge?: HTMLElement; mode: VfxMode }
    >();

    const syncStateUi = (): void => {
      const activeIds = controller.getActiveIds();
      const activeCount = activeIds.length;
      setText(activeBadge, `${activeCount} ACTIVE`);
      activeBadge.className = `dbgx-chip ${activeCount > 0 ? 'live' : 'muted-chip'}`;

      for (const [id, ref] of cardControls) {
        if (ref.mode === 'toggle') {
          const active = controller.isActive(id);
          setText(ref.btn, active ? 'ACTIVE' : 'OFF');
          ref.btn.setAttribute('aria-pressed', String(active));
          ref.btn.className = active ? 'dbg-btn dbgx-vfx-btn is-on' : 'dbg-btn dbgx-vfx-btn';
          ref.card.classList.toggle('is-active', active);
        } else if (ref.countBadge) {
          const count = controller.getTriggerCount(id);
          setText(ref.countBadge, count > 0 ? `×${count}` : '');
          ref.countBadge.hidden = count === 0;
        }
      }
    };

    const buildCard = (entry: VfxEntry): HTMLElement => {
      const card = h('div', {
        class: 'dbgx-vfx-card',
        'data-vfx-id': entry.id,
        'data-vfx-category': entry.category,
        'data-vfx-mode': entry.mode,
      });

      const head = h(
        'div',
        { class: 'dbg-card-head' },
        chip(VFX_CATEGORY_LABELS[entry.category], 'type'),
        chip(entry.mode.toUpperCase(), entry.mode === 'toggle' ? 'op-modified' : 'muted-chip'),
        chip(entry.reducedMotionSafe ? 'REDUCED SAFE' : 'MOTION FX', 'muted-chip'),
      );

      const actionBtn = h('button', {
        type: 'button',
        class: entry.mode === 'trigger' ? 'dbg-btn accent dbgx-vfx-btn' : 'dbg-btn dbgx-vfx-btn',
        'data-vfx-action': entry.mode,
        'data-vfx-entry-id': entry.id,
        text: entry.mode === 'trigger' ? 'TRIGGER' : controller.isActive(entry.id) ? 'ACTIVE' : 'OFF',
      });

      let countBadge: HTMLElement | undefined;
      if (entry.mode === 'trigger') {
        const count = controller.getTriggerCount(entry.id);
        countBadge = h('span', {
          class: 'dbgx-chip live',
          'data-vfx-trigger-count': entry.id,
          text: count > 0 ? `×${count}` : '',
        });
        countBadge.hidden = count === 0;

        actionBtn.addEventListener('click', () => {
          const ev = controller.trigger(entry.id);
          dispatchVfxPreview({
            id: entry.id,
            category: entry.category,
            mode: entry.mode,
            active: true,
          });
          ctx.intents?.uiSound('click');
          ctx.log(`Triggered VFX: ${entry.label} (${entry.id}) #${ev.sequence}`);
          syncStateUi();
        });
      } else {
        const active = controller.isActive(entry.id);
        actionBtn.setAttribute('aria-pressed', String(active));
        if (active) {
          actionBtn.className = 'dbg-btn dbgx-vfx-btn is-on';
          card.classList.add('is-active');
        }

        actionBtn.addEventListener('click', () => {
          const nextActive = controller.toggle(entry.id);
          dispatchVfxPreview({
            id: entry.id,
            category: entry.category,
            mode: entry.mode,
            active: nextActive,
          });
          if (nextActive && entry.category === 'ailment_glow') {
            const ailment = AILMENT_COMMAND_BY_ID[entry.id];
            if (ailment) {
              ctx.intents?.command({ type: 'apply_ailment', ailment, amount: 100 });
            }
          }
          ctx.intents?.uiSound('click');
          ctx.log(`Toggled VFX: ${entry.label} (${entry.id}) -> ${nextActive ? 'ACTIVE' : 'OFF'}`);
          syncStateUi();
        });
      }

      const footer = h('div', { class: 'dbgx-vfx-footer' }, actionBtn, countBadge ?? null);

      card.append(
        head,
        h('div', { class: 'dbgx-vfx-title', text: entry.label }),
        h('div', { class: 'dbgx-vfx-id mono', text: entry.id }),
        h('p', { class: 'dbgx-vfx-desc', text: entry.description }),
        h('div', { class: 'dbgx-vfx-tags mono', text: entry.tags.join(' · ') }),
        footer,
      );

      cardControls.set(entry.id, { card, btn: actionBtn, countBadge, mode: entry.mode });
      return card;
    };

    const renderList = (): void => {
      for (const [cat, btn] of pillBtns) {
        const on = cat === activeCategory;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', String(on));
      }

      const categoryFilter = activeCategory === 'ALL' ? undefined : activeCategory;
      const shown = searchVfxEntries(query, categoryFilter);
      setText(summary, `SHOWING ${shown.length} / ${VFX_REGISTRY.length} VFX`);

      cardControls.clear();
      if (shown.length === 0) {
        grid.replaceChildren(emptyState('dbg-vfx-empty', 'No VFX entries match the current filter.'));
        syncStateUi();
        return;
      }

      grid.replaceChildren(...shown.map(buildCard));
      syncStateUi();
    };

    const categories: readonly FilterCategory[] = ['ALL', ...VFX_CATEGORIES];
    for (const cat of categories) {
      const count = cat === 'ALL' ? VFX_REGISTRY.length : listVfxByCategory(cat).length;
      const label = cat === 'ALL' ? 'ALL' : VFX_CATEGORY_LABELS[cat];
      const btn = h('button', {
        type: 'button',
        class: 'dbgx-vfx-pill',
        'data-vfx-category': cat,
        text: `${label} (${count})`,
      });
      btn.addEventListener('click', () => {
        activeCategory = cat;
        ctx.log(`VFX filter: ${label}`);
        renderList();
      });
      pillBtns.set(cat, btn);
      pillBar.append(btn);
    }

    clearBtn.addEventListener('click', () => {
      const activeIds = controller.getActiveIds();
      if (activeIds.length === 0) {
        ctx.log('No active VFX toggles to clear');
        return;
      }
      controller.clearToggles();
      for (const id of activeIds) {
        const entry = getVfxEntry(id);
        if (entry) {
          dispatchVfxPreview({
            id: entry.id,
            category: entry.category,
            mode: entry.mode,
            active: false,
          });
        }
      }
      ctx.intents?.uiSound('click');
      ctx.log(`Cleared ${activeIds.length} active VFX toggle(s)`);
      syncStateUi();
    });

    const search = searchBox(
      'Search VFX (CW, distortion, burn, quarks, boss...)',
      (value) => {
        query = value;
        renderList();
      },
      'dbg-vfx-search',
    );

    const unsubTrigger = controller.onTrigger(() => syncStateUi());
    const unsubToggle = controller.onToggle(() => syncStateUi());

    const el = section(
      h('h4', { class: 'dbg-group-title', text: 'VFX CATALOG // LIVE PREVIEW & TRIGGERS' }),
      pillBar,
      toolbar(search, summary, activeBadge, clearBtn),
      grid,
    );
    el.setAttribute('data-testid', 'dbg-vfx');

    renderList();

    return {
      el,
      dispose() {
        unsubTrigger();
        unsubToggle();
      },
    };
  };
}

export const mountVfxTab: DebugTabMount = createVfxTabMount();
