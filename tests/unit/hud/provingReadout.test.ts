import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createProvingReadout,
  PROVING_AILMENT_BADGE_ORDER,
  PROVING_PRESET_LABELS,
} from '../../../src/game/hud/provingReadout';
import {
  createProvingBay,
  damageProvingTarget,
  getProvingTelemetry,
  type ProvingAilment,
  type ProvingTelemetry,
  resetProvingBay,
  selectProvingMode,
  snapshotProvingBay,
  stepProvingBay,
} from '../../../src/sim/systems/provingBay';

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
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();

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
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this.textContent += n;
      } else {
        n.parentElement = this;
        this.children.push(n);
      }
    }
  }

  removeChild(child: StubElement): StubElement {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
    }
    return child;
  }

  remove(): void {
    this.parentElement?.removeChild(this);
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (selector.startsWith('.')) {
          const cls = selector.slice(1).split(/[\s>]+/)[0] ?? '';
          if (child.classList.contains(cls)) out.push(child);
        } else if (selector.startsWith('[data-testid=')) {
          const id = selector.slice('[data-testid='.length, -1).replaceAll('"', '').replaceAll("'", '');
          if (child.getAttribute('data-testid') === id) out.push(child);
        } else if (child.tagName === selector.toUpperCase()) {
          out.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function installDom() {
  const body = new StubElement('body');
  const doc = {
    body,
    createElement: (tag: string) => new StubElement(tag),
  };
  vi.stubGlobal('document', doc);
  return { doc, body };
}

function collectElements(root: StubElement): StubElement[] {
  const list: StubElement[] = [root];
  for (const child of root.children) {
    list.push(...collectElements(child));
  }
  return list;
}

function makeTelemetry(patch: Partial<ProvingTelemetry> = {}): ProvingTelemetry {
  return Object.freeze({
    rollingDps: 0,
    windowDamage: 0,
    peakCrit: 0,
    totalHits: 0,
    totalCritHits: 0,
    totalDamage: 0,
    activeAilments: Object.freeze([]),
    ailmentBuildup: Object.freeze({ stagger: 0, shock: 0, burn: 0, corrosive: 0, cryo: 0 }),
    ailmentProcs: Object.freeze({ stagger: 0, shock: 0, burn: 0, corrosive: 0, cryo: 0 }),
    totalAilmentProcs: 0,
    ...patch,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Proving Bay Live DPS Telemetry HUD (src/game/hud/provingReadout.ts)', () => {
  test('is strictly read-only and never imports three or ECS modules', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/game/hud/provingReadout.ts'), 'utf8');
    expect(source).not.toMatch(/from\s+['"]three/);
    expect(source).not.toMatch(/from\s+['"]koota/);
  });

  test('manages visibility via setVisible(on) and options.visible without side effects', () => {
    const { body } = installDom();
    const readout = createProvingReadout();
    const root = readout.el as unknown as StubElement;
    body.append(root);

    expect(readout.isVisible()).toBe(false);
    expect(root.hidden).toBe(true);
    expect(root.getAttribute('data-visible')).toBe('false');

    readout.setVisible(true);
    expect(readout.isVisible()).toBe(true);
    expect(root.hidden).toBe(false);
    expect(root.getAttribute('data-visible')).toBe('true');

    // Updating telemetry does not alter explicit visibility state.
    readout.setVisible(false);
    readout.update(makeTelemetry({ rollingDps: 120 }));
    expect(readout.isVisible()).toBe(false);
    expect(root.hidden).toBe(true);

    // Optional initial visible flag.
    const openReadout = createProvingReadout({ visible: true, initialMode: 'armored_elite' });
    const openRoot = openReadout.el as unknown as StubElement;
    expect(openReadout.isVisible()).toBe(true);
    expect(openRoot.hidden).toBe(false);
    expect(openRoot.querySelector('[data-testid=proving-preset]')?.textContent).toBe('ARMORED ELITE');

    readout.dispose();
    openReadout.dispose();
  });

  test('displays all three target presets accurately from snapshots and telemetry+mode', () => {
    installDom();
    const readout = createProvingReadout({ visible: true });
    const root = readout.el as unknown as StubElement;
    const presetEl = root.querySelector('[data-testid=proving-preset]');

    const bay = createProvingBay({ seed: 7 });
    readout.update(snapshotProvingBay(bay));
    expect(presetEl?.textContent).toBe(PROVING_PRESET_LABELS.single_standin);
    expect(presetEl?.textContent).toBe('SINGLE PROXY FRAME');
    expect(root.getAttribute('data-mode')).toBe('single_standin');

    selectProvingMode(bay, 'three_pack_cluster');
    readout.update(snapshotProvingBay(bay));
    expect(presetEl?.textContent).toBe('3-PACK CLUSTER');
    expect(root.getAttribute('data-mode')).toBe('three_pack_cluster');

    selectProvingMode(bay, 'armored_elite');
    readout.update(snapshotProvingBay(bay));
    expect(presetEl?.textContent).toBe('ARMORED ELITE');
    expect(root.getAttribute('data-mode')).toBe('armored_elite');

    // Supports passing ProvingTelemetry directly with explicit mode override.
    readout.update(makeTelemetry({ rollingDps: 50 }), 'three_pack_cluster');
    expect(presetEl?.textContent).toBe('3-PACK CLUSTER');

    // Supports passing ProvingTelemetry with inline mode property.
    readout.update({ ...makeTelemetry({ rollingDps: 90 }), mode: 'single_standin' });
    expect(presetEl?.textContent).toBe('SINGLE PROXY FRAME');

    readout.dispose();
  });

  test('renders live rolling 5s DPS, peak crit, total hits, and total damage from provingBay sim without mutating input', () => {
    installDom();
    const readout = createProvingReadout({ visible: true });
    const root = readout.el as unknown as StubElement;

    const bay = createProvingBay({ seed: 11, initialMode: 'single_standin' });
    const targetId = bay.targets[0]?.id ?? 'proving-single_standin-0';

    // Deal one normal hit (100) and one crit hit (150 * 2 = 300).
    damageProvingTarget(bay, targetId, { amount: 100 });
    stepProvingBay(bay, {
      hits: [{ targetId, hit: { amount: 150, crit: true, critMult: 2 } }],
    });

    const snap = snapshotProvingBay(bay);
    const before = structuredClone(snap);
    readout.update(snap);

    // Input snapshot remains completely untouched.
    expect(snap).toEqual(before);

    expect(root.querySelector('[data-testid=proving-rolling-dps]')?.textContent).toBe('80.0');
    expect(root.querySelector('[data-testid=proving-peak-crit]')?.textContent).toBe('300');
    expect(root.querySelector('[data-testid=proving-total-hits]')?.textContent).toBe('2');
    expect(root.querySelector('[data-testid=proving-total-damage]')?.textContent).toBe('400');

    // Resetting targets clears telemetry metrics cleanly.
    resetProvingBay(bay);
    readout.update(getProvingTelemetry(bay));
    expect(root.querySelector('[data-testid=proving-rolling-dps]')?.textContent).toBe('0.0');
    expect(root.querySelector('[data-testid=proving-peak-crit]')?.textContent).toBe('0');
    expect(root.querySelector('[data-testid=proving-total-hits]')?.textContent).toBe('0');
    expect(root.querySelector('[data-testid=proving-total-damage]')?.textContent).toBe('0');

    readout.dispose();
  });

  test('renders all five ailment badges (BURN, SHOCK, CORROSIVE, CRYO, STAGGER) with non-color active state and proc counts', () => {
    installDom();
    const readout = createProvingReadout({ visible: true });
    const root = readout.el as unknown as StubElement;

    const expectedOrder: readonly ProvingAilment[] = ['burn', 'shock', 'corrosive', 'cryo', 'stagger'];
    expect(PROVING_AILMENT_BADGE_ORDER).toEqual(expectedOrder);

    const badges = root.querySelectorAll('.proving-ailment');
    expect(badges).toHaveLength(5);
    expect(badges.map((b) => b.querySelector('.proving-ailment-name')?.textContent)).toEqual([
      'BURN',
      'SHOCK',
      'CORROSIVE',
      'CRYO',
      'STAGGER',
    ]);

    const bay = createProvingBay({ seed: 3, initialMode: 'single_standin' });
    const targetId = bay.targets[0]?.id ?? 'proving-single_standin-0';

    // Proc burn twice and cryo once; leave shock with partial buildup only.
    damageProvingTarget(bay, targetId, {
      amount: 40,
      ailments: { burn: 200, cryo: 100, shock: 65 },
    });

    readout.update(snapshotProvingBay(bay));

    const burnBadge = root.querySelector('[data-testid=proving-ailment-burn]');
    expect(burnBadge?.getAttribute('data-active')).toBe('true');
    expect(burnBadge?.classList.contains('is-active')).toBe(true);
    expect(burnBadge?.getAttribute('data-procs')).toBe('2');
    expect(burnBadge?.querySelector('.proving-ailment-state')?.textContent).toBe('●');
    expect(burnBadge?.querySelector('.proving-ailment-procs')?.textContent).toBe('×2');

    const cryoBadge = root.querySelector('[data-testid=proving-ailment-cryo]');
    expect(cryoBadge?.getAttribute('data-active')).toBe('true');
    expect(cryoBadge?.getAttribute('data-procs')).toBe('1');
    expect(cryoBadge?.querySelector('.proving-ailment-procs')?.textContent).toBe('×1');

    const shockBadge = root.querySelector('[data-testid=proving-ailment-shock]');
    expect(shockBadge?.getAttribute('data-active')).toBe('false');
    expect(shockBadge?.classList.contains('is-active')).toBe(false);
    expect(shockBadge?.getAttribute('data-buildup')).toBe('65');
    expect(shockBadge?.querySelector('.proving-ailment-state')?.textContent).toBe('○');
    expect(shockBadge?.querySelector('.proving-ailment-procs')?.hidden).toBe(true);

    const corrosiveBadge = root.querySelector('[data-testid=proving-ailment-corrosive]');
    const staggerBadge = root.querySelector('[data-testid=proving-ailment-stagger]');
    expect(corrosiveBadge?.getAttribute('data-active')).toBe('false');
    expect(staggerBadge?.getAttribute('data-active')).toBe('false');

    // Null update clears active badges back to baseline.
    readout.update(null);
    expect(burnBadge?.getAttribute('data-active')).toBe('false');
    expect(burnBadge?.getAttribute('data-procs')).toBe('0');
    expect(burnBadge?.querySelector('.proving-ailment-state')?.textContent).toBe('○');

    readout.dispose();
  });

  test('enforces >= 12px typography floor, tabular numerals, and Swiss-brutalist sharp chrome', () => {
    installDom();
    const readout = createProvingReadout({ visible: true });
    const root = readout.el as unknown as StubElement;

    const allEls = collectElements(root);
    const fontSizes = allEls.map((el) => el.style.getPropertyValue('font-size')).filter((v) => v.length > 0);
    expect(fontSizes.length).toBeGreaterThan(0);
    for (const size of fontSizes) {
      expect(size.endsWith('px')).toBe(true);
      expect(Number.parseFloat(size)).toBeGreaterThanOrEqual(12);
    }

    expect(root.style.getPropertyValue('font-variant-numeric')).toBe('tabular-nums');
    expect(root.style.getPropertyValue('border-radius')).toBe('0');
    expect(
      root.querySelector('[data-testid=proving-rolling-dps]')?.style.getPropertyValue('font-variant-numeric'),
    ).toBe('tabular-nums');

    readout.dispose();
  });

  test('sanitizes non-finite/negative values and becomes an inert no-op after dispose()', () => {
    const { body } = installDom();
    const readout = createProvingReadout({ visible: true });
    const root = readout.el as unknown as StubElement;
    body.append(root);

    readout.update(
      makeTelemetry({
        rollingDps: Number.NaN,
        peakCrit: -50,
        totalHits: Number.POSITIVE_INFINITY,
        totalDamage: -12.3,
      }),
    );

    expect(root.querySelector('[data-testid=proving-rolling-dps]')?.textContent).toBe('0.0');
    expect(root.querySelector('[data-testid=proving-peak-crit]')?.textContent).toBe('0');
    expect(root.querySelector('[data-testid=proving-total-hits]')?.textContent).toBe('0');
    expect(root.querySelector('[data-testid=proving-total-damage]')?.textContent).toBe('0');

    expect(body.children).toContain(root);
    readout.dispose();
    expect(body.children).not.toContain(root);
    expect(readout.isVisible()).toBe(false);
    expect(root.hidden).toBe(true);

    // Subsequent calls after dispose do not throw or mutate state.
    readout.setVisible(true);
    readout.update(makeTelemetry({ rollingDps: 999, peakCrit: 500, totalHits: 10, totalDamage: 1500 }));
    expect(readout.isVisible()).toBe(false);
    expect(root.querySelector('[data-testid=proving-rolling-dps]')?.textContent).toBe('0.0');
  });
});
