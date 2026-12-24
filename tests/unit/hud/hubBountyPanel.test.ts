import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createHubBountyPanel,
  HUB_BOUNTY_PANEL_CSS,
  HUB_BOUNTY_PANEL_STYLE_TESTID,
} from '../../../src/game/hud/hubBountyPanel';
import { createRng } from '../../../src/sim/core';
import { starterInventory } from '../../../src/sim/items';
import { rarityStatusFor } from '../../../src/sim/items/rarityStatus';
import {
  buildSector1ThreatDossier,
  claimBountyReward,
  createHubBountiesState,
  getWingDeploymentOptions,
  recordBountyProgress,
  SECTOR1_CAPSTONE_BOSS,
} from '../../../src/sim/systems/hubBounties';

class StubClassList {
  private readonly set = new Set<string>();
  contains(cls: string): boolean {
    return this.set.has(cls);
  }
  toggle(cls: string, force?: boolean): boolean {
    const on = force ?? !this.set.has(cls);
    if (on) this.set.add(cls);
    else this.set.delete(cls);
    return on;
  }
  toString(): string {
    return [...this.set].join(' ');
  }
}

class StubElement {
  tagName: string;
  classList = new StubClassList();
  textContent = '';
  hidden = false;
  disabled = false;
  isConnected = true;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, Array<(e: unknown) => void>>();

  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
    },
    removeProperty: (k: string) => {
      this.styles.delete(k);
    },
  };

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get firstChild(): StubElement | null {
    return this.children[0] ?? null;
  }

  set className(value: string) {
    this.attrs.set('class', value);
    this.classList = new StubClassList();
    for (const cls of value.split(/\s+/).filter(Boolean)) this.classList.toggle(cls, true);
  }

  get className(): string {
    return this.classList.toString();
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name === 'hidden') this.hidden = false;
    if (name === 'disabled') this.disabled = false;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this.textContent += n;
      } else {
        n.parentElement = this;
        n.isConnected = true;
        this.children.push(n);
      }
    }
  }

  removeChild(child: StubElement): StubElement {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
      child.isConnected = false;
    }
    return child;
  }

  remove(): void {
    this.parentElement?.removeChild(this);
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    for (const child of this.children) {
      if (child.contains(target)) return true;
    }
    return false;
  }

  addEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  dispatchEvent(evt: { type: string; key?: string; preventDefault?: () => void }): void {
    for (const fn of this.listeners.get(evt.type) ?? []) {
      fn(evt);
    }
  }

  click(): void {
    if (this.disabled) return;
    this.dispatchEvent({ type: 'click' });
  }

  forceClick(): void {
    this.dispatchEvent({ type: 'click' });
  }

  focus(): void {
    if (typeof document !== 'undefined') {
      (document as unknown as { activeElement: unknown }).activeElement = this;
    }
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (matchesSelector(child, selector)) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function matchesSelector(el: StubElement, selector: string): boolean {
  if (selector.startsWith('.')) {
    const cls = selector.slice(1).split(/[\s>]+/)[0] ?? '';
    return el.classList.contains(cls);
  }
  if (selector.startsWith('[') && selector.endsWith(']')) {
    const inner = selector.slice(1, -1);
    const eqIdx = inner.indexOf('=');
    if (eqIdx < 0) return el.hasAttribute(inner);
    const attrName = inner.slice(0, eqIdx);
    const attrVal = inner
      .slice(eqIdx + 1)
      .replaceAll('"', '')
      .replaceAll("'", '');
    return el.getAttribute(attrName) === attrVal;
  }
  return el.tagName === selector.toUpperCase();
}

function collectText(el: StubElement): string {
  let text = el.textContent;
  for (const child of el.children) {
    const childText = collectText(child);
    if (childText) text = text ? `${text} ${childText}` : childText;
  }
  return text;
}

function installDom(opts: { search?: string } = {}) {
  const head = new StubElement('head');
  const body = new StubElement('body');
  const triggerBtn = new StubElement('button');
  body.append(triggerBtn);

  const win = {
    location: { search: opts.search ?? '?test=1' },
    matchMedia: () => ({ matches: false }),
  };

  const doc = {
    head,
    body,
    activeElement: triggerBtn as unknown,
    createElement: (tag: string) => new StubElement(tag),
    querySelector: (selector: string) => body.querySelector(selector) ?? head.querySelector(selector),
    querySelectorAll: (selector: string) => [
      ...head.querySelectorAll(selector),
      ...body.querySelectorAll(selector),
    ],
  };

  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  return { head, body, triggerBtn, doc };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Sector 01 Dispatch & Bounty Board HUD Panel (src/game/hud/hubBountyPanel.ts)', () => {
  test('enforces >= 12px typography floor across all scoped CSS rules and mounts scoped style', () => {
    const { head, body } = installDom();
    const panel = createHubBountyPanel({}, body as unknown as HTMLElement);

    const styleEl = head.querySelector(`[data-testid=${HUB_BOUNTY_PANEL_STYLE_TESTID}]`);
    expect(styleEl).not.toBeNull();
    expect(styleEl?.textContent).toContain('.hub-bounty-panel');

    const fontSizes = [...HUB_BOUNTY_PANEL_CSS.matchAll(/font-size:\s*([0-9.]+)(px|rem|em)/g)];
    expect(fontSizes.length).toBeGreaterThan(5);
    for (const match of fontSizes) {
      const num = Number(match[1]);
      const unit = match[2];
      expect(unit).toBe('px');
      expect(num).toBeGreaterThanOrEqual(12);
    }

    panel.dispose();
  });

  test('provides accessible modal dialog semantics, focus management, and close / Escape callbacks', () => {
    const { body, triggerBtn } = installDom();
    const onClose = vi.fn();
    const panel = createHubBountyPanel({ onClose }, body as unknown as HTMLElement);
    const root = panel.el as unknown as StubElement;

    expect(root.getAttribute('role')).toBe('dialog');
    expect(root.getAttribute('aria-modal')).toBe('true');
    expect(root.getAttribute('aria-labelledby')).toBe('hub-bounty-panel-title');
    expect(root.hidden).toBe(true);
    expect(root.getAttribute('data-visible')).toBe('false');
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(root.style.getPropertyValue('display')).toBe('none');

    // Escape while hidden does not fire onClose
    root.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault: vi.fn() });
    expect(onClose).not.toHaveBeenCalled();

    // Opening shows dialog and moves focus inside
    panel.setVisible(true);
    expect(root.hidden).toBe(false);
    expect(root.getAttribute('data-visible')).toBe('true');
    expect(root.getAttribute('aria-hidden')).toBe('false');
    expect(root.style.getPropertyValue('display')).toBe('flex');

    const closeBtn = root.querySelector('[data-testid=hub-bounty-close]');
    expect(closeBtn).not.toBeNull();
    expect((document as unknown as { activeElement: unknown }).activeElement).toBe(closeBtn);

    // Clicking close button emits onClose
    closeBtn?.click();
    expect(onClose).toHaveBeenCalledTimes(1);

    // Pressing Escape while visible emits onClose
    const preventDefault = vi.fn();
    root.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(2);

    // Closing restores focus to trigger button
    panel.setVisible(false);
    expect(root.hidden).toBe(true);
    expect(root.getAttribute('data-visible')).toBe('false');
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect((document as unknown as { activeElement: unknown }).activeElement).toBe(triggerBtn);

    panel.dispose();
  });

  test('names no rarity and no level before the simulation has told them', () => {
    const { body } = installDom();
    const panel = createHubBountyPanel({}, body as unknown as HTMLElement);
    const root = panel.el as unknown as StubElement;
    const text = (id: string) => root.querySelector(`[data-testid=${id}]`)?.textContent ?? '';
    expect(text('hub-bounty-rarity-ceiling')).toBe('');
    expect(text('hub-bounty-rarity-milestone')).toBe('');

    for (const level of [1, 5, 6, 12, 30]) {
      const status = rarityStatusFor(level);
      panel.update(null, buildSector1ThreatDossier(createHubBountiesState(77, 1, { level }), { level }));
      expect(text('hub-bounty-rarity-ceiling')).toContain(`TIER ${status.unlockCeiling} `);
      expect(text('hub-bounty-rarity-milestone')).toContain(status.nextMilestone);
    }
    panel.dispose();
  });

  test('renders Active Shift Bounties with progress bars, status tags, reward badges, and CLAIM callback', () => {
    const { body } = installDom();
    const onClaim = vi.fn();
    const panel = createHubBountyPanel({ onClaim }, body as unknown as HTMLElement);
    const root = panel.el as unknown as StubElement;

    let state = createHubBountiesState(77, 1, { level: 3 });
    const [b0, b1, b2] = state.bounties;
    expect(b0 && b1 && b2).toBeDefined();
    if (!b0 || !b1 || !b2) return;

    // Make b0 completed, b1 claimed, b2 partially active
    state = recordBountyProgress(state, b0.kind, b0.target).state;
    state = recordBountyProgress(state, b1.kind, b1.target).state;
    const inv = starterInventory(createRng(1));
    state = claimBountyReward(state, b1.id, inv).state;
    if (b2.target > 1) {
      state = recordBountyProgress(state, b2.kind, 1).state;
    }

    const dossier = buildSector1ThreatDossier(state, { level: 3 });
    const wings = getWingDeploymentOptions(state);
    panel.update(state, dossier, wings);

    expect(root.querySelector('[data-testid=hub-bounty-count]')?.textContent).toBe('1 / 3 READY');

    const [updatedB0, updatedB1, updatedB2] = state.bounties;
    expect(updatedB0 && updatedB1 && updatedB2).toBeDefined();
    if (!updatedB0 || !updatedB1 || !updatedB2) return;

    // Completed bounty: status COMPLETED, 100% progress, CLAIM enabled & emits onClaim(id)
    expect(root.querySelector(`[data-testid=hub-bounty-status-${updatedB0.id}]`)?.textContent).toBe(
      'COMPLETED',
    );
    expect(root.querySelector(`[data-testid=hub-bounty-progress-num-${updatedB0.id}]`)?.textContent).toBe(
      `${updatedB0.target} / ${updatedB0.target}`,
    );
    expect(
      root
        .querySelector(`[data-testid=hub-bounty-progress-fill-${updatedB0.id}]`)
        ?.style.getPropertyValue('width'),
    ).toBe('100%');
    expect(root.querySelector(`[data-testid=hub-bounty-reward-scrip-${updatedB0.id}]`)?.textContent).toBe(
      `+${updatedB0.rewardScrip} SCRIP`,
    );
    expect(root.querySelector(`[data-testid=hub-bounty-reward-tier-${updatedB0.id}]`)?.textContent).toContain(
      `T${updatedB0.rewardTier}`,
    );

    const claimBtn0 = root.querySelector(`[data-testid=hub-bounty-claim-${updatedB0.id}]`);
    expect(claimBtn0?.disabled).toBe(false);
    expect(claimBtn0?.getAttribute('aria-disabled')).toBe('false');
    claimBtn0?.click();
    expect(onClaim).toHaveBeenCalledTimes(1);
    expect(onClaim).toHaveBeenCalledWith(updatedB0.id);

    // Claimed bounty: status CLAIMED, button disabled & text CLAIMED
    expect(root.querySelector(`[data-testid=hub-bounty-status-${updatedB1.id}]`)?.textContent).toBe(
      'CLAIMED',
    );
    const claimBtn1 = root.querySelector(`[data-testid=hub-bounty-claim-${updatedB1.id}]`);
    expect(claimBtn1?.disabled).toBe(true);
    expect(claimBtn1?.getAttribute('aria-disabled')).toBe('true');
    expect(claimBtn1?.textContent).toBe('CLAIMED');
    claimBtn1?.forceClick();
    expect(onClaim).toHaveBeenCalledTimes(1);

    // Active bounty: status ACTIVE, button disabled
    expect(root.querySelector(`[data-testid=hub-bounty-status-${updatedB2.id}]`)?.textContent).toBe('ACTIVE');
    const claimBtn2 = root.querySelector(`[data-testid=hub-bounty-claim-${updatedB2.id}]`);
    expect(claimBtn2?.disabled).toBe(true);
    expect(claimBtn2?.getAttribute('aria-disabled')).toBe('true');
    claimBtn2?.forceClick();
    expect(onClaim).toHaveBeenCalledTimes(1);

    panel.dispose();
  });

  test('renders Sector 01 Threat Dossier: active Rare affixes, boss phase warnings, and rarity milestone', () => {
    const { body } = installDom();
    const panel = createHubBountyPanel({}, body as unknown as HTMLElement);
    const root = panel.el as unknown as StubElement;

    const state = createHubBountiesState(42, 2);
    const dossier = buildSector1ThreatDossier(state, {
      level: 4,
      sectorsCleared: 0,
      activeAffixIds: ['thermal_slag', 'arc_capacitor', 'reactive_plating'],
    });
    panel.update(state, dossier, dossier.deployment.options);

    expect(root.querySelector('[data-testid=hub-bounty-rarity-ceiling]')?.textContent).toContain(
      'TIER 2 (UNCOMMON)',
    );
    expect(root.querySelector('[data-testid=hub-bounty-rarity-milestone]')?.textContent).toContain(
      'Reach Level 6',
    );

    expect(root.querySelector('[data-testid=hub-bounty-affix-thermal_slag]')).not.toBeNull();
    expect(root.querySelector('[data-testid=hub-bounty-affix-arc_capacitor]')).not.toBeNull();
    expect(root.querySelector('[data-testid=hub-bounty-affix-reactive_plating]')).not.toBeNull();

    const bossBox = root.querySelector('[data-testid=hub-bounty-boss]');
    expect(bossBox).not.toBeNull();
    expect(root.querySelector('[data-testid=hub-bounty-boss-name]')?.textContent).toBe(
      SECTOR1_CAPSTONE_BOSS.title,
    );
    expect(root.querySelector('[data-testid=hub-bounty-boss-status]')?.textContent).toBe('ACTIVE THREAT');
    const silhouette = root.querySelector('[data-testid=hub-bounty-boss-silhouette]');
    expect(silhouette?.getAttribute('data-silhouette')).toBe(SECTOR1_CAPSTONE_BOSS.zoneId);
    expect(silhouette?.hidden).toBe(false);

    for (const p of SECTOR1_CAPSTONE_BOSS.phaseWarnings) {
      const phaseEl = root.querySelector(`[data-testid=hub-bounty-boss-phase-${p.phase}]`);
      expect(phaseEl).not.toBeNull();
      if (phaseEl) {
        expect(collectText(phaseEl)).toContain(p.title);
        expect(collectText(phaseEl)).toContain(p.warning);
      }
    }

    // After defeating Sector 01 Boss, dossier reflects Tier 3 unlock ceiling and DEFEATED tag
    const postBossDossier = buildSector1ThreatDossier(state, {
      level: 8,
      sector1BossDefeated: true,
    });
    panel.update(state, postBossDossier, postBossDossier.deployment.options);
    expect(root.querySelector('[data-testid=hub-bounty-rarity-ceiling]')?.textContent).toContain(
      'TIER 3 (RARE)',
    );
    expect(root.querySelector('[data-testid=hub-bounty-boss-status]')?.textContent).toBe('DEFEATED');

    panel.dispose();
  });

  test('has no wing deploy buttons, because travel starts at the gate', () => {
    const { body } = installDom();
    const panel = createHubBountyPanel({}, body as unknown as HTMLElement);
    const root = panel.el as unknown as StubElement;
    const state = createHubBountiesState(9, 0);
    panel.update(state, buildSector1ThreatDossier(state), getWingDeploymentOptions(state));
    expect(root.querySelector('[data-testid=hub-bounty-wings-section]')).toBeNull();
    expect(root.querySelector('[data-testid=hub-bounty-wing-1]')).toBeNull();
    const saved = createHubBountiesState(9, 0, { highestUnlockedWing: 2 });
    panel.update(saved, buildSector1ThreatDossier(saved), getWingDeploymentOptions(saved));
    expect(root.querySelector('[data-testid=hub-bounty-wing-2]')).toBeNull();
    panel.dispose();
  });

  test('Sector II dispatch opens the zones in the same order as the gate', () => {
    const { body } = installDom();
    const onDeploySector2Zone = vi.fn();
    const panel = createHubBountyPanel({ onDeploySector2Zone }, body as unknown as HTMLElement);
    const root = panel.el as unknown as StubElement;
    panel.update(null, null, null, null, 1);
    const locked = root.querySelector('[data-testid=hub-bounty-deploy-s2-ferrofluid_forge]');
    expect(locked?.getAttribute('aria-disabled')).toBe('true');
    locked?.click();
    expect(onDeploySector2Zone).not.toHaveBeenCalled();
    root.querySelector('[data-testid=hub-bounty-deploy-s2-sodium_lightbox]')?.click();
    expect(onDeploySector2Zone).toHaveBeenCalledWith('sodium_lightbox');
    panel.dispose();
  });

  test('shows and hides the outcome of a claim', () => {
    const { body } = installDom();
    const panel = createHubBountyPanel({}, body as unknown as HTMLElement);
    const notice = (panel.el as unknown as StubElement).querySelector('[data-testid=hub-bounty-notice]');
    expect(notice?.hidden).toBe(true);
    panel.setNotice('BAG FULL.');
    expect(notice?.hidden).toBe(false);
    expect(notice?.textContent).toBe('BAG FULL.');
    panel.setNotice(null);
    expect(notice?.hidden).toBe(true);
    panel.dispose();
  });

  test('handles null/empty state gracefully and cleans up scoped style only when last instance disposes', () => {
    const { head, body } = installDom();
    const onClose = vi.fn();
    const p1 = createHubBountyPanel({ onClose }, body as unknown as HTMLElement);
    const p2 = createHubBountyPanel({}, body as unknown as HTMLElement);

    p1.update(null, null, null);
    const root1 = p1.el as unknown as StubElement;
    expect(collectText(root1)).toContain('No active shift bounties issued.');
    expect(collectText(root1)).toContain('Sector 01 threat dossier unavailable.');

    p1.dispose();
    expect(root1.parentElement).toBeNull();
    // p2 still exists, so style remains
    expect(head.querySelector(`[data-testid=${HUB_BOUNTY_PANEL_STYLE_TESTID}]`)).not.toBeNull();

    // Calling setVisible or clicking after dispose is a no-op
    p1.setVisible(true);
    root1.querySelector('[data-testid=hub-bounty-close]')?.click();
    expect(onClose).not.toHaveBeenCalled();

    p2.dispose();
    expect(head.querySelector(`[data-testid=${HUB_BOUNTY_PANEL_STYLE_TESTID}]`)).toBeNull();
  });
});
