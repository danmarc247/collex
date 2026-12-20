import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { initialHudState } from '../../../src/game/hud';
import { createHotbar } from '../../../src/game/hud/hotbar';
import type { HudIntents, HudState, PrologueBannerState } from '../../../src/game/hud/state';
import {
  createPrologueMarkers,
  PROLOGUE_EXIT_BEACON_MESH_NAME,
} from '../../../src/game/view/level/prologueMarkers';
import { buildPrologueCorridorLevel } from '../../../src/sim/level/prologueCorridor';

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
  hidden = false;
  children: StubElement[] = [];
  private _text = '';
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, Set<() => void>>();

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

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(val: string) {
    this.children = [];
    this._text = String(val ?? '');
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
    this.attrs.set(name, String(value));
    if (name === 'hidden') this.hidden = true;
    if (name === 'class') this.className = String(value);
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
      if (typeof n === 'string') this._text += n;
      else this.children.push(n);
    }
  }

  addEventListener(type: string, cb: () => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(cb);
  }
}

function installStubDom(): void {
  vi.stubGlobal('document', {
    createElement: (tag: string) => new StubElement(tag),
  });
}

function makeIntents(): HudIntents {
  return {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
  };
}

function makeState(prologue: PrologueBannerState | null | undefined): HudState {
  return {
    ...initialHudState(),
    flow: 'playing',
    prologue,
  };
}

function getGearSlot(hotbarEl: HTMLElement): StubElement {
  const el = hotbarEl as unknown as StubElement;
  const slot = el.children.find((child) => child.textContent.includes('GEAR'));
  if (!slot) throw new Error('GEAR hotbar slot not found');
  return slot;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('hotbar GEAR [I] prologue tutorial pulse', () => {
  test('sets data-tutorial-pulse and cyan highlight ONLY when pickup_and_equip && sampleItemPickedUp && !sampleItemEquipped', () => {
    installStubDom();
    const hotbar = createHotbar(makeIntents());
    const gear = getGearSlot(hotbar.el);
    const allSlots = (hotbar.el as unknown as StubElement).children;

    // 1. No prologue -> no pulse
    hotbar.update(makeState(null));
    expect(gear.getAttribute('data-tutorial-pulse')).toBeNull();
    expect(gear.style.getPropertyValue('border-color')).toBe('');
    expect(gear.style.getPropertyValue('box-shadow')).toBe('');

    // 2. Earlier steps (move / dash / combat) -> no pulse
    hotbar.update(
      makeState({
        active: true,
        step: 'combat',
        hostilesDefeated: 2,
        sampleItemSpawned: false,
        sampleItemPickedUp: false,
        sampleItemEquipped: false,
        prologueCompleted: false,
      }),
    );
    expect(gear.getAttribute('data-tutorial-pulse')).toBeNull();

    // 3. pickup_and_equip BEFORE pickup -> no pulse
    hotbar.update(
      makeState({
        active: true,
        step: 'pickup_and_equip',
        hostilesDefeated: 3,
        sampleItemSpawned: true,
        sampleItemPickedUp: false,
        sampleItemEquipped: false,
        prologueCompleted: false,
      }),
    );
    expect(gear.getAttribute('data-tutorial-pulse')).toBeNull();
    expect(gear.style.getPropertyValue('border-color')).toBe('');

    // 4. pickup_and_equip AFTER pickup and BEFORE equip -> pulse ON (only on GEAR slot)
    hotbar.update(
      makeState({
        active: true,
        step: 'pickup_and_equip',
        hostilesDefeated: 3,
        sampleItemSpawned: true,
        sampleItemPickedUp: true,
        sampleItemEquipped: false,
        prologueCompleted: false,
      }),
    );
    expect(gear.getAttribute('data-tutorial-pulse')).toBe('true');
    expect(gear.style.getPropertyValue('border-color')).toBe('#18e0d0');
    expect(gear.style.getPropertyValue('box-shadow')).toContain('rgba(24, 224, 208');
    for (const slot of allSlots) {
      if (slot !== gear) {
        expect(slot.getAttribute('data-tutorial-pulse')).toBeNull();
      }
    }

    // 5. Immediately clears once sampleItemEquipped becomes true
    hotbar.update(
      makeState({
        active: true,
        step: 'pickup_and_equip',
        hostilesDefeated: 3,
        sampleItemSpawned: true,
        sampleItemPickedUp: true,
        sampleItemEquipped: true,
        prologueCompleted: false,
      }),
    );
    expect(gear.getAttribute('data-tutorial-pulse')).toBeNull();
    expect(gear.style.getPropertyValue('border-color')).toBe('');
    expect(gear.style.getPropertyValue('box-shadow')).toBe('');
  });

  test('clears data-tutorial-pulse when prologue becomes inactive, completed, or null', () => {
    installStubDom();
    const hotbar = createHotbar(makeIntents());
    const gear = getGearSlot(hotbar.el);

    const pulsingState: PrologueBannerState = {
      active: true,
      step: 'pickup_and_equip',
      hostilesDefeated: 3,
      sampleItemSpawned: true,
      sampleItemPickedUp: true,
      sampleItemEquipped: false,
      prologueCompleted: false,
    };

    // Turn pulse ON then deactivate prologue
    hotbar.update(makeState(pulsingState));
    expect(gear.getAttribute('data-tutorial-pulse')).toBe('true');

    hotbar.update(makeState({ ...pulsingState, active: false }));
    expect(gear.getAttribute('data-tutorial-pulse')).toBeNull();
    expect(gear.style.getPropertyValue('border-color')).toBe('');
    expect(gear.style.getPropertyValue('box-shadow')).toBe('');

    // Turn pulse ON then mark prologueCompleted
    hotbar.update(makeState(pulsingState));
    expect(gear.getAttribute('data-tutorial-pulse')).toBe('true');

    hotbar.update(makeState({ ...pulsingState, prologueCompleted: true }));
    expect(gear.getAttribute('data-tutorial-pulse')).toBeNull();

    // Turn pulse ON then clear prologue to null
    hotbar.update(makeState(pulsingState));
    expect(gear.getAttribute('data-tutorial-pulse')).toBe('true');

    hotbar.update(makeState(null));
    expect(gear.getAttribute('data-tutorial-pulse')).toBeNull();
  });
});

describe('Zone 0 East Exit Gate beacon in prologueMarkers', () => {
  test('places vertical cyan MeshStandardNodeMaterial beacon at level.exit, pulses smoothly, and respects reducedMotion', () => {
    const level = buildPrologueCorridorLevel();
    const parent = new THREE.Group();
    const markers = createPrologueMarkers(parent, level);

    try {
      expect(markers.drawCallCount).toBeLessThanOrEqual(3);
      expect(markers.exitBeacon.name).toBe(PROLOGUE_EXIT_BEACON_MESH_NAME);
      expect(markers.exitBeacon.position.x).toBeCloseTo(level.exit.x, 4);
      expect(markers.exitBeacon.position.z).toBeCloseTo(level.exit.z, 4);
      expect(markers.exitBeacon.position.y).toBeGreaterThan(0.5);

      const mat = markers.exitBeacon.material as THREE.MeshStandardNodeMaterial;
      expect(mat).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(mat.emissive.getHex()).toBe(0x18e0d0);

      // Animated pulse changes emissiveIntensity over time
      markers.update(0, false);
      const t0 = mat.emissiveIntensity;
      markers.update(0.55, false);
      const t1 = mat.emissiveIntensity;
      expect(t1).not.toBeCloseTo(t0, 3);

      // Reduced motion holds static glow regardless of time
      markers.update(0, true);
      const r0 = mat.emissiveIntensity;
      markers.update(1.2, true);
      const r1 = mat.emissiveIntensity;
      expect(r1).toBe(r0);
    } finally {
      markers.dispose();
    }

    expect(parent.children).toHaveLength(0);
    expect(markers.exitBeacon.parent).toBeNull();
  });
});
