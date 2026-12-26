/**
 * The boss bar at the top of the screen: name, level and status tag, health, stagger gauge and three phase pips.
 * It shows while a boss is active and not defeated, and only reads the state it is given.
 */
import { classifyRelativeThreat } from '../../sim/enemies';
import { BOSS_STAGGER_MAX, type BossHudState, UNNAMED_BOSS_NAME } from './bossHudState';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';
import { detachNode, mountScopedStyle, removeStyleWithLastPanel } from './scopedStyle';

export type BossHudInput = BossHudState | null | undefined;

export interface BossHud {
  readonly el: HTMLElement;
  /** `playerLevel` colours the level of the boss: how far it is above or below the player. */
  update(boss: BossHudInput, playerLevel?: number): void;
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
  background: var(--ui-surface-base);
  color: var(--ui-ink);
  border: 1px solid var(--ui-border-subtle);
  border-top: 2px solid var(--ui-danger-fill);
  border-radius: 0;
  pointer-events: none;
  user-select: none;
  box-sizing: border-box;
  contain: layout style;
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
  border-top-color: var(--ui-accent-warn);
}
.boss-hud.is-enraged {
  border-top-color: var(--ui-danger-fill);
  border-color: var(--ui-danger-line);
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
  color: var(--ui-ink);
}
.boss-hud-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.boss-hud-level {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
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
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-elevated);
  color: var(--ui-ink-soft);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
}
.boss-hud-pip.is-passed {
  border-color: var(--ui-border-strong);
  background: var(--ui-surface-raised);
  color: var(--ui-ink-soft);
}
.boss-hud-pip.is-active {
  border-color: var(--ui-ink);
  background: var(--ui-ink);
  color: var(--ui-on-accent);
}
.boss-hud.is-enraged .boss-hud-pip.is-active {
  border-color: var(--ui-danger-fill);
  background: var(--ui-danger-fill);
  color: var(--ui-on-accent);
}
.boss-hud.is-staggered .boss-hud-pip.is-active {
  border-color: var(--ui-accent-warn);
  background: var(--ui-accent-warn);
  color: var(--ui-on-accent);
}
.boss-hud-status {
  display: inline-flex;
  align-items: center;
  min-height: 18px;
  padding: 1px 7px;
  border: 1px solid var(--ui-border-subtle);
  background: var(--ui-surface-elevated);
  color: var(--ui-ink);
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  line-height: 1.2;
}
.boss-hud.is-enraged .boss-hud-status {
  border-color: var(--ui-danger-soft);
  background: var(--ui-danger-deep);
  color: var(--ui-danger-ink);
}
.boss-hud.is-staggered .boss-hud-status {
  border-color: var(--ui-accent-warn);
  background: var(--ui-accent-warn);
  color: var(--ui-on-accent);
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
  color: var(--ui-ink-soft);
}
.boss-hud-bar-value {
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  color: var(--ui-ink);
}
.boss-hud-hp-track {
  width: 100%;
  height: 12px;
  padding: 1px;
  background: var(--ui-surface-base);
  border: 1px solid var(--ui-border-subtle);
  contain: layout style paint;
}
.boss-hud-hp-fill {
  height: 100%;
  width: 100%;
  transform-origin: left center;
  transform: scaleX(1);
  background: var(--ui-danger-fill);
  transition: transform 140ms linear;
}
.boss-hud.is-staggered .boss-hud-hp-fill {
  background: var(--ui-accent-warn);
}
.boss-hud-stagger-track {
  width: 100%;
  height: 6px;
  padding: 1px;
  background: var(--ui-surface-base);
  border: 1px solid var(--ui-border-subtle);
  contain: layout style paint;
}
.boss-hud-stagger-fill {
  height: 100%;
  width: 100%;
  transform-origin: left center;
  transform: scaleX(0);
  background: var(--ui-accent-warn);
  transition: transform 120ms linear;
}
.boss-hud.is-staggered .boss-hud-stagger-fill {
  background: var(--ui-accent-primary);
}
.boss-hud,
.boss-hud-level {
  transition: background-color 200ms linear;
}
/* The boss stands behind the bar (bossBarCover.ts). The text keeps enough dark behind it on white floors. */
.boss-hud.is-see-through {
  background: color-mix(in srgb, var(--ui-surface-base) 62%, transparent);
  text-shadow: 0 0 3px var(--ui-surface-base), 0 0 3px var(--ui-surface-base);
}
.boss-hud.is-see-through .boss-hud-bar-label {
  color: var(--ui-ink);
}
.boss-hud.is-see-through .boss-hud-level {
  background: var(--ui-surface-base);
}
.boss-hud.is-see-through .boss-hud-pip {
  text-shadow: none;
}
.reduced-motion .boss-hud,
.reduced-motion .boss-hud-level,
.reduced-motion .boss-hud-hp-fill,
.reduced-motion .boss-hud-stagger-fill {
  transition: none;
}
@media (prefers-reduced-motion: reduce) {
  .boss-hud,
  .boss-hud-level,
  .boss-hud-hp-fill,
  .boss-hud-stagger-fill {
    transition: none;
  }
}
`;

function resolveStatusTag(
  phase: BossHudState['phase'],
  status: string,
  staggered: boolean,
  enraged: boolean,
): string {
  if (staggered || status === 'staggered') return 'STAGGERED';
  if (enraged) return 'ENRAGED';
  if (phase === 1 || phase === 2 || phase === 3) return `PHASE ${phase}`;
  return 'INTRO';
}

/**
 * Creates the boss bar and attaches it to `root`.
 * Callers drive updates purely via `update(boss)` and `setVisible(on)`.
 */
export function createBossHud(root?: HTMLElement | null): BossHud {
  const injectedStyle = mountScopedStyle(BOSS_HUD_STYLE_TESTID, BOSS_HUD_CSS, root);

  const nameEl = h('span', {
    class: 'boss-hud-name',
    'data-testid': 'boss-hud-name',
    text: UNNAMED_BOSS_NAME,
  });

  const levelEl = h('span', { class: 'boss-hud-level', 'data-testid': 'boss-hud-level' });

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
    text: `0 / ${BOSS_STAGGER_MAX}`,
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
      'aria-valuemax': BOSS_STAGGER_MAX,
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
    h(
      'div',
      { class: 'boss-hud-header' },
      nameEl,
      h('div', { class: 'boss-hud-meta' }, levelEl, phasesEl, statusEl),
    ),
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
  let lastVisible: boolean | null = null;
  let lastHpPct = Number.NaN;
  let lastStagger = -1;
  let lastBoss: BossHudInput;
  let lastPlayerLevel = -1;

  function applyVisible(visible: boolean): void {
    if (lastVisible === visible) return;
    lastVisible = visible;
    setHidden(el, !visible);
    setAttr(el, 'data-visible', visible ? 'true' : 'false');
    setAttr(el, 'aria-hidden', visible ? 'false' : 'true');
    setStyle(el, 'display', visible ? 'flex' : 'none');
  }

  function setVisible(on: boolean): void {
    if (disposed) return;
    lastBoss = undefined;
    applyVisible(Boolean(on));
  }

  function update(boss: BossHudInput, playerLevel = 1): void {
    if (disposed) return;
    if (boss === lastBoss && playerLevel === lastPlayerLevel) return;
    lastBoss = boss;
    lastPlayerLevel = playerLevel;
    applyVisible(Boolean(boss?.active && !boss.defeated));

    if (!boss) return;

    const bossName =
      typeof boss.name === 'string' && boss.name.trim().length > 0 ? boss.name : UNNAMED_BOSS_NAME;
    setText(nameEl, bossName);
    setText(levelEl, `LV ${String(boss.level).padStart(2, '0')}`);
    const threat = classifyRelativeThreat(boss.level, playerLevel);
    setStyle(levelEl, 'color', threat.threatHex);
    setAttr(levelEl, 'data-threat-band', threat.threatBand);

    const maxHp = Number.isFinite(boss.maxHp) && boss.maxHp > 0 ? boss.maxHp : 1;
    const hp = Number.isFinite(boss.hp) ? Math.max(0, Math.min(maxHp, boss.hp)) : 0;
    const hpPct = Math.max(0, Math.min(100, Number(((hp / maxHp) * 100).toFixed(2))));

    setText(hpValueEl, `${Math.ceil(hp)} / ${Math.ceil(maxHp)}`);
    if (hpPct !== lastHpPct) {
      lastHpPct = hpPct;
      const hpScale = Number((hpPct / 100).toFixed(4));
      hpFillEl.style.setProperty('transform', `scaleX(${hpScale})`);
      hpTrackEl.setAttribute('data-percent', String(hpPct));
    }
    setAttr(hpTrackEl, 'aria-valuemax', String(Math.ceil(maxHp)));
    setAttr(hpTrackEl, 'aria-valuenow', String(Math.ceil(hp)));

    const stagger = Number.isFinite(boss.staggerGauge)
      ? Math.max(0, Math.min(BOSS_STAGGER_MAX, Math.round(boss.staggerGauge)))
      : 0;
    const isStaggered = Boolean(boss.staggered || boss.status === 'staggered');
    const isEnraged = Boolean(boss.enraged);

    setText(staggerValueEl, `${stagger} / ${BOSS_STAGGER_MAX}`);
    if (stagger !== lastStagger) {
      lastStagger = stagger;
      const staggerScale = Number((stagger / BOSS_STAGGER_MAX).toFixed(4));
      staggerFillEl.style.setProperty('transform', `scaleX(${staggerScale})`);
      staggerTrackEl.setAttribute('aria-valuenow', String(stagger));
    }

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
    removeStyleWithLastPanel(BOSS_HUD_STYLE_TESTID, '.boss-hud', injectedStyle, root);
  }

  return { el, update, setVisible, dispose };
}
