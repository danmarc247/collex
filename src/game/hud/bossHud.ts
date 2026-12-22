/**
 * Read-only Sector 01 Boss HUD Banner (`VULC-9 SLAG CONSTRUCT`).
 *
 * Renders a Swiss-brutalist top-center encounter banner from `Sector1BossSnapshot`
 * without mutating ECS or simulation state:
 *  - Boss name & status tag (`INTRO`, `PHASE 1..3`, `STAGGERED`, `ENRAGED`)
 *  - Smooth HP bar + numeric HP readout
 *  - Stagger gauge bar (`0..100`) with vulnerability readout
 *  - 3 phase pips highlighting the active phase (`1`, `2`, `3`)
 *  - Clean `show`/`hide` driven by `active && !defeated`
 */
import {
  SECTOR1_BOSS_NAME,
  SECTOR1_BOSS_STAGGER_MAX,
  type Sector1BossPhase,
  type Sector1BossSnapshot,
} from '../../sim/ai/bossChoreography';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';

export type BossHudBossSlice = Sector1BossSnapshot['boss'];
export type BossHudInput = Sector1BossSnapshot | BossHudBossSlice | null | undefined;

export interface BossHud {
  readonly el: HTMLElement;
  update(snap: BossHudInput): void;
  setVisible(on: boolean): void;
  dispose(): void;
}

const BOSS_HUD_STYLE_TESTID = 'boss-hud-style';

const BOSS_HUD_CSS = `
.boss-hud {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 25;
  width: min(480px, 100%, calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 7px 12px 9px;
  text-align: left;
  background: #000000;
  color: #f5f5f7;
  border: 1px solid #3a3d45;
  border-top: 2px solid #ff2442;
  border-radius: 0;
  pointer-events: none;
  user-select: none;
  box-sizing: border-box;
  font-family: "Inter", "Noto Sans", system-ui, sans-serif;
  font-size: 14px;
  line-height: 1.3;
  -webkit-font-smoothing: antialiased;
}
.boss-hud[hidden] {
  display: none !important;
}
.boss-hud *,
.boss-hud *::before,
.boss-hud *::after {
  box-sizing: border-box;
}
.boss-hud.is-staggered {
  border-top-color: #ffb347;
}
.boss-hud.is-enraged {
  border-top-color: #ff2442;
  border-color: #6b1d29;
}
.boss-hud-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  flex-wrap: wrap;
}
.boss-hud-name {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #f5f5f7;
}
.boss-hud-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.boss-hud-phases {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.boss-hud-pip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border: 1px solid #3a3d45;
  background: #0a0a0c;
  color: #a8aab3;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
}
.boss-hud-pip.is-passed {
  border-color: #666a75;
  background: #141418;
  color: #d6d8df;
}
.boss-hud-pip.is-active {
  border-color: #f5f5f7;
  background: #f5f5f7;
  color: #000000;
}
.boss-hud.is-enraged .boss-hud-pip.is-active {
  border-color: #ff2442;
  background: #ff2442;
  color: #000000;
}
.boss-hud.is-staggered .boss-hud-pip.is-active {
  border-color: #ffb347;
  background: #ffb347;
  color: #000000;
}
.boss-hud-status {
  display: inline-flex;
  align-items: center;
  min-height: 18px;
  padding: 1px 7px;
  border: 1px solid #3a3d45;
  background: #0a0a0c;
  color: #f5f5f7;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  line-height: 1.2;
}
.boss-hud.is-enraged .boss-hud-status {
  border-color: #ff4d67;
  background: #3a0710;
  color: #ffd6dc;
}
.boss-hud.is-staggered .boss-hud-status {
  border-color: #ffb347;
  background: #ffb347;
  color: #000000;
}
.boss-hud-bar-group,
.boss-hud-stagger-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.boss-hud-bar-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.boss-hud-bar-label {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #b4b6be;
}
.boss-hud-bar-value {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  color: #f5f5f7;
}
.boss-hud-hp-track {
  width: 100%;
  height: 12px;
  padding: 1px;
  background: #000000;
  border: 1px solid #3a3d45;
}
.boss-hud-hp-fill {
  height: 100%;
  width: 100%;
  background: repeating-linear-gradient(90deg, #ff2442 0 6px, #a30e32 6px 8px);
  transition: width 140ms linear;
}
.boss-hud.is-staggered .boss-hud-hp-fill {
  background: repeating-linear-gradient(90deg, #ffb347 0 6px, #c47d1a 6px 8px);
}
.boss-hud-stagger-track {
  width: 100%;
  height: 6px;
  padding: 1px;
  background: #000000;
  border: 1px solid #3a3d45;
}
.boss-hud-stagger-fill {
  height: 100%;
  width: 0%;
  background: #ffb347;
  transition: width 120ms linear;
}
.boss-hud.is-staggered .boss-hud-stagger-fill {
  background: #18e0d0;
}
@media (prefers-reduced-motion: reduce) {
  .boss-hud-hp-fill,
  .boss-hud-stagger-fill {
    transition: none;
  }
}
`;

function resolveBossSlice(snap: BossHudInput): BossHudBossSlice | null {
  if (!snap) return null;
  if ('boss' in snap) return snap.boss;
  return snap;
}

function resolveStatusTag(
  phase: Sector1BossPhase,
  status: string,
  staggered: boolean,
  enraged: boolean,
): string {
  if (staggered || status === 'staggered') return 'STAGGERED';
  if (enraged) return 'ENRAGED';
  if (phase === 1 || phase === 2 || phase === 3) return `PHASE ${phase}`;
  return 'INTRO';
}

function detachNode(node: { remove?: () => void; parentElement?: unknown } | null): void {
  if (!node) return;
  if (typeof node.remove === 'function') {
    node.remove();
    return;
  }
  const parent = node.parentElement as { children?: unknown[] } | null | undefined;
  if (parent && Array.isArray(parent.children)) {
    const idx = parent.children.indexOf(node);
    if (idx >= 0) parent.children.splice(idx, 1);
  }
}

function mountScopedStyle(fallbackRoot?: HTMLElement | null): HTMLStyleElement | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const host = (document.head as HTMLElement | null | undefined) ?? fallbackRoot ?? null;
  if (!host) return null;
  const existing =
    typeof host.querySelector === 'function'
      ? host.querySelector(`[data-testid=${BOSS_HUD_STYLE_TESTID}]`)
      : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', BOSS_HUD_STYLE_TESTID);
  styleEl.textContent = BOSS_HUD_CSS;
  host.append(styleEl);
  return styleEl;
}

/**
 * Creates the top-center Sector 01 Boss HUD banner and attaches it to `root`.
 * Callers drive updates purely via `update(snap)` and `setVisible(on)`.
 */
export function createBossHud(root?: HTMLElement | null): BossHud {
  const injectedStyle = mountScopedStyle(root);

  const nameEl = h('span', {
    class: 'boss-hud-name',
    'data-testid': 'boss-hud-name',
    text: SECTOR1_BOSS_NAME,
  });

  const pipEls = ([1, 2, 3] as const).map((phaseNum) =>
    h('span', {
      class: 'boss-hud-pip',
      'data-phase': String(phaseNum),
      'data-active': 'false',
      'data-passed': 'false',
      'data-testid': `boss-hud-pip-${phaseNum}`,
      'aria-label': `Phase ${phaseNum}`,
      text: String(phaseNum),
    }),
  );

  const phasesEl = h(
    'div',
    {
      class: 'boss-hud-phases',
      'data-testid': 'boss-hud-phases',
      'aria-label': 'Boss phases',
    },
    ...pipEls,
  );

  const statusEl = h('span', {
    class: 'boss-hud-status',
    'data-testid': 'boss-hud-status',
    text: 'INTRO',
  });

  const hpLabelEl = h('span', { class: 'boss-hud-bar-label', text: 'HP' });
  const hpValueEl = h('span', {
    class: 'boss-hud-bar-value',
    'data-testid': 'boss-hud-hp-value',
    text: '0 / 0',
  });
  const hpFillEl = h('div', {
    class: 'boss-hud-hp-fill',
    'data-testid': 'boss-hud-hp-fill',
  });
  const hpTrackEl = h(
    'div',
    {
      class: 'boss-hud-hp-track',
      'data-testid': 'boss-hud-hp-track',
      role: 'progressbar',
      'aria-label': 'Boss HP',
      'aria-valuemin': 0,
      'aria-valuemax': 1000,
      'aria-valuenow': 0,
    },
    hpFillEl,
  );

  const staggerLabelEl = h('span', {
    class: 'boss-hud-bar-label',
    'data-testid': 'boss-hud-stagger-label',
    text: 'STAGGER',
  });
  const staggerValueEl = h('span', {
    class: 'boss-hud-bar-value',
    'data-testid': 'boss-hud-stagger-value',
    text: `0 / ${SECTOR1_BOSS_STAGGER_MAX}`,
  });
  const staggerFillEl = h('div', {
    class: 'boss-hud-stagger-fill',
    'data-testid': 'boss-hud-stagger-fill',
  });
  const staggerTrackEl = h(
    'div',
    {
      class: 'boss-hud-stagger-track',
      'data-testid': 'boss-hud-stagger-track',
      role: 'progressbar',
      'aria-label': 'Boss Stagger',
      'aria-valuemin': 0,
      'aria-valuemax': SECTOR1_BOSS_STAGGER_MAX,
      'aria-valuenow': 0,
    },
    staggerFillEl,
  );

  const el = h(
    'div',
    {
      class: 'boss-hud',
      'data-testid': 'boss-hud',
      'data-visible': 'false',
      role: 'region',
      'aria-label': 'Boss encounter status',
      'aria-hidden': 'true',
      hidden: true,
    },
    h('div', { class: 'boss-hud-header' }, nameEl, h('div', { class: 'boss-hud-meta' }, phasesEl, statusEl)),
    h(
      'div',
      { class: 'boss-hud-bar-group' },
      h('div', { class: 'boss-hud-bar-head' }, hpLabelEl, hpValueEl),
      hpTrackEl,
    ),
    h(
      'div',
      { class: 'boss-hud-stagger-group' },
      h('div', { class: 'boss-hud-bar-head' }, staggerLabelEl, staggerValueEl),
      staggerTrackEl,
    ),
  );

  setStyle(el, 'display', 'none');
  if (root) root.append(el);

  let disposed = false;

  function setVisible(on: boolean): void {
    if (disposed) return;
    const visible = Boolean(on);
    setHidden(el, !visible);
    setAttr(el, 'data-visible', visible ? 'true' : 'false');
    setAttr(el, 'aria-hidden', visible ? 'false' : 'true');
    setStyle(el, 'display', visible ? 'flex' : 'none');
  }

  function update(snap: BossHudInput): void {
    if (disposed) return;
    const boss = resolveBossSlice(snap);
    const visible = Boolean(boss?.active && !boss.defeated);
    setVisible(visible);

    if (!boss) return;

    const bossName =
      typeof boss.name === 'string' && boss.name.trim().length > 0 ? boss.name : SECTOR1_BOSS_NAME;
    setText(nameEl, bossName);

    const maxHp = Number.isFinite(boss.maxHp) && boss.maxHp > 0 ? boss.maxHp : 1;
    const hp = Number.isFinite(boss.hp) ? Math.max(0, Math.min(maxHp, boss.hp)) : 0;
    const hpPct = Math.max(0, Math.min(100, Number(((hp / maxHp) * 100).toFixed(2))));

    setText(hpValueEl, `${Math.ceil(hp)} / ${Math.ceil(maxHp)}`);
    setStyle(hpFillEl, 'width', `${hpPct}%`);
    setAttr(hpTrackEl, 'aria-valuemax', String(Math.ceil(maxHp)));
    setAttr(hpTrackEl, 'aria-valuenow', String(Math.ceil(hp)));
    setAttr(hpTrackEl, 'data-percent', String(hpPct));

    const stagger = Number.isFinite(boss.staggerGauge)
      ? Math.max(0, Math.min(SECTOR1_BOSS_STAGGER_MAX, Math.round(boss.staggerGauge)))
      : 0;
    const isStaggered = Boolean(boss.staggered || boss.status === 'staggered');
    const isEnraged = Boolean(boss.enraged);

    setText(staggerLabelEl, isStaggered ? 'STAGGER // 1.5X VULN' : 'STAGGER');
    setText(staggerValueEl, `${stagger} / ${SECTOR1_BOSS_STAGGER_MAX}`);
    setStyle(staggerFillEl, 'width', `${stagger}%`);
    setAttr(staggerTrackEl, 'aria-valuenow', String(stagger));

    const statusTag = resolveStatusTag(boss.phase, boss.status, isStaggered, isEnraged);
    setText(statusEl, statusTag);
    setAttr(
      el,
      'data-status',
      isStaggered ? 'staggered' : isEnraged ? 'enraged' : boss.phase > 0 ? `phase-${boss.phase}` : 'intro',
    );
    toggleClass(el, 'is-staggered', isStaggered);
    toggleClass(el, 'is-enraged', isEnraged);

    const activePhase = boss.phase === 1 || boss.phase === 2 || boss.phase === 3 ? boss.phase : 0;
    for (let i = 0; i < pipEls.length; i++) {
      const pip = pipEls[i];
      if (!pip) continue;
      const phaseNum = i + 1;
      const isActive = activePhase === phaseNum;
      const isPassed = activePhase > phaseNum;
      toggleClass(pip, 'is-active', isActive);
      toggleClass(pip, 'is-passed', isPassed);
      setAttr(pip, 'data-active', isActive ? 'true' : 'false');
      setAttr(pip, 'data-passed', isPassed ? 'true' : 'false');
      setAttr(pip, 'aria-current', isActive ? 'step' : null);
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    detachNode(el);
    const remaining =
      typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll('.boss-hud').length
        : 0;
    if (remaining === 0) {
      const styleNode =
        injectedStyle ??
        (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
          ? (document.head.querySelector(`[data-testid=${BOSS_HUD_STYLE_TESTID}]`) as HTMLStyleElement | null)
          : null) ??
        (typeof root?.querySelector === 'function'
          ? (root.querySelector(`[data-testid=${BOSS_HUD_STYLE_TESTID}]`) as HTMLStyleElement | null)
          : null);
      detachNode(styleNode);
    }
  }

  return { el, update, setVisible, dispose };
}
