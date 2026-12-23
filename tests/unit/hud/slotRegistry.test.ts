import { describe, expect, test, vi } from 'vitest';
import {
  createHudSlotRegistry,
  type HudSlotWidget,
  type HudZoneSlot,
} from '../../../src/game/hud/slotRegistry';

class StubElement {
  readonly id: string;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  parentNode: StubElement | null = null;

  constructor(id: string) {
    this.id = id;
  }

  appendChild(child: StubElement): StubElement {
    if (child.parentNode) child.remove();
    child.parentElement = this;
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  insertBefore(child: StubElement, ref: StubElement | null): StubElement {
    if (!ref) return this.appendChild(child);
    if (child.parentNode) child.remove();
    const idx = this.children.indexOf(ref);
    if (idx < 0) return this.appendChild(child);
    child.parentElement = this;
    child.parentNode = this;
    this.children.splice(idx, 0, child);
    return child;
  }

  removeChild(child: StubElement): StubElement {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
      child.parentNode = null;
    }
    return child;
  }

  remove(): void {
    this.parentNode?.removeChild(this);
  }
}

interface TestState {
  hp: number;
  floor: number;
}

function createZones(): Record<HudZoneSlot, HTMLElement> {
  const zones = {} as Record<HudZoneSlot, HTMLElement>;
  for (const slot of ['tl', 'tc', 'tr', 'bl', 'bc', 'br', 'overlay'] as const) {
    zones[slot] = new StubElement(`zone-${slot}`) as unknown as HTMLElement;
  }
  return zones;
}

function childIds(zone: HTMLElement): string[] {
  return (zone as unknown as StubElement).children.map((c) => c.id);
}

function makeWidget(
  id: string,
  slot: HudZoneSlot,
  order: number,
  log?: string[],
): HudSlotWidget<TestState> & {
  updateSpy: ReturnType<typeof vi.fn>;
  disposeSpy: ReturnType<typeof vi.fn>;
  stubEl: StubElement;
} {
  const stubEl = new StubElement(id);
  const updateSpy = vi.fn((_state: TestState, _prev: TestState | null) => {
    log?.push(`update:${id}`);
  });
  const disposeSpy = vi.fn(() => {
    log?.push(`dispose:${id}`);
  });
  return {
    id,
    slot,
    order,
    el: stubEl as unknown as HTMLElement,
    stubEl,
    update: updateSpy,
    dispose: disposeSpy,
    updateSpy,
    disposeSpy,
  };
}

describe('createHudSlotRegistry', () => {
  test('nested registration during DOM connection survives and failed connections roll back', () => {
    const zones = createZones();
    const registry = createHudSlotRegistry<TestState>(zones);
    const zone = zones.tc as unknown as StubElement;
    const nested = makeWidget('nested', 'tc', 2);
    const append = zone.appendChild.bind(zone);
    const mount = vi.spyOn(zone, 'appendChild').mockImplementationOnce((child) => {
      append(child);
      registry.register(nested);
      return child;
    });
    registry.register(makeWidget('first', 'tc', 1));
    expect(registry.listWidgets().map((w) => w.id)).toEqual(['first', 'nested']);
    mount.mockImplementationOnce(() => {
      throw new Error('cannot mount');
    });
    expect(() => registry.register(makeWidget('late', 'tc', 3))).toThrow('cannot mount');
    registry.register(makeWidget('late', 'tc', 3));
    expect(childIds(zones.tc)).toEqual(['first', 'nested', 'late']);
    registry.dispose();
    expect(nested.disposeSpy).toHaveBeenCalledOnce();
  });

  test('an update skips removed widgets and defers newly registered ones to the next dispatch', () => {
    const registry = createHudSlotRegistry<TestState>(createZones());
    const first = makeWidget('first', 'tc', 1);
    const removed = makeWidget('removed', 'tc', 2);
    const added = makeWidget('added', 'tc', 3);
    registry.register(first);
    const off = registry.register(removed);
    first.updateSpy.mockImplementationOnce(() => {
      off();
      registry.register(added);
    });
    registry.updateAll({ hp: 80, floor: 2 }, null);
    expect(removed.updateSpy).not.toHaveBeenCalled();
    expect(added.updateSpy).not.toHaveBeenCalled();
    registry.updateAll({ hp: 70, floor: 2 }, null);
    expect(added.updateSpy).toHaveBeenCalledOnce();
    registry.dispose();
    expect(() => registry.register(makeWidget('late', 'tc', 1))).toThrow(/disposed/i);
  });

  test('mounts widget elements into target zone in ascending order regardless of registration sequence', () => {
    const zones = createZones();
    const registry = createHudSlotRegistry<TestState>(zones);

    registry.register(makeWidget('third', 'tl', 30));
    registry.register(makeWidget('first', 'tl', 10));
    registry.register(makeWidget('second', 'tl', 20));
    registry.register(makeWidget('negative', 'tl', -5));
    registry.register(makeWidget('br-widget', 'br', 1));

    expect(childIds(zones.tl)).toEqual(['negative', 'first', 'second', 'third']);
    expect(childIds(zones.br)).toEqual(['br-widget']);
    expect(registry.listWidgets()).toEqual([
      { id: 'negative', slot: 'tl', order: -5 },
      { id: 'first', slot: 'tl', order: 10 },
      { id: 'second', slot: 'tl', order: 20 },
      { id: 'third', slot: 'tl', order: 30 },
      { id: 'br-widget', slot: 'br', order: 1 },
    ]);
  });

  test('breaks ties deterministically by widget id when order values match', () => {
    const zones = createZones();
    const registry = createHudSlotRegistry<TestState>(zones);

    registry.register(makeWidget('beta', 'tc', 10));
    registry.register(makeWidget('alpha', 'tc', 10));
    registry.register(makeWidget('gamma', 'tc', 10));

    expect(childIds(zones.tc)).toEqual(['alpha', 'beta', 'gamma']);
    expect(registry.listWidgets().map((w) => w.id)).toEqual(['alpha', 'beta', 'gamma']);
  });

  test('rejects duplicate widget IDs and invalid inputs', () => {
    const zones = createZones();
    const registry = createHudSlotRegistry<TestState>(zones);
    const first = makeWidget('bars', 'tl', 1);
    const duplicate = makeWidget('bars', 'tr', 2);

    registry.register(first);

    expect(() => registry.register(duplicate)).toThrow(/already registered/i);
    expect(childIds(zones.tl)).toEqual(['bars']);
    expect(childIds(zones.tr)).toEqual([]);
    expect(registry.listWidgets()).toEqual([{ id: 'bars', slot: 'tl', order: 1 }]);

    expect(() => registry.register(makeWidget('', 'tl', 0))).toThrow();
    expect(() => registry.register(makeWidget('nan-order', 'tl', Number.NaN))).toThrow();
  });

  test('updateAll propagates state and prev in deterministic slot + order sequence', () => {
    const zones = createZones();
    const registry = createHudSlotRegistry<TestState>(zones);
    const log: string[] = [];

    const overlay = makeWidget('overlay-modal', 'overlay', 0, log);
    const brLate = makeWidget('br-late', 'br', 20, log);
    const tlSecond = makeWidget('tl-second', 'tl', 20, log);
    const tlFirst = makeWidget('tl-first', 'tl', 10, log);
    const tcMid = makeWidget('tc-mid', 'tc', 5, log);
    const blOne = makeWidget('bl-one', 'bl', 1, log);
    const bcOne = makeWidget('bc-one', 'bc', 1, log);
    const trOne = makeWidget('tr-one', 'tr', 1, log);

    registry.register(overlay);
    registry.register(brLate);
    registry.register(tlSecond);
    registry.register(tlFirst);
    registry.register(tcMid);
    registry.register(blOne);
    registry.register(bcOne);
    registry.register(trOne);

    const prev: TestState = { hp: 100, floor: 1 };
    const next: TestState = { hp: 85, floor: 2 };
    registry.updateAll(next, prev);

    expect(log).toEqual([
      'update:tl-first',
      'update:tl-second',
      'update:tc-mid',
      'update:tr-one',
      'update:bl-one',
      'update:bc-one',
      'update:br-late',
      'update:overlay-modal',
    ]);
    expect(tlFirst.updateSpy).toHaveBeenCalledWith(next, prev);
    expect(overlay.updateSpy).toHaveBeenCalledWith(next, prev);

    registry.updateAll(prev, null);
    expect(tlFirst.updateSpy).toHaveBeenLastCalledWith(prev, null);
  });

  test('unregister and returned handle dispose widget, detach element, and remove from registry', () => {
    const zones = createZones();
    const registry = createHudSlotRegistry<TestState>(zones);

    const a = makeWidget('a', 'tl', 1);
    const b = makeWidget('b', 'tl', 2);
    const disposeA = registry.register(a);
    registry.register(b);

    expect(childIds(zones.tl)).toEqual(['a', 'b']);

    // Returned handle removes 'a', detaches el, and calls dispose once.
    disposeA();
    disposeA(); // idempotent on repeated invocation
    expect(a.disposeSpy).toHaveBeenCalledTimes(1);
    expect(a.stubEl.parentNode).toBeNull();
    expect(childIds(zones.tl)).toEqual(['b']);
    expect(registry.listWidgets()).toEqual([{ id: 'b', slot: 'tl', order: 2 }]);

    // Unregister by id returns true once, then false.
    expect(registry.unregister('b')).toBe(true);
    expect(registry.unregister('b')).toBe(false);
    expect(registry.unregister('missing')).toBe(false);
    expect(b.disposeSpy).toHaveBeenCalledTimes(1);
    expect(b.stubEl.parentNode).toBeNull();
    expect(childIds(zones.tl)).toEqual([]);
    expect(registry.listWidgets()).toEqual([]);

    // Re-registering with the same id succeeds and old handle does not clobber the replacement.
    const a2 = makeWidget('a', 'tl', 5);
    registry.register(a2);
    disposeA();
    expect(a2.disposeSpy).not.toHaveBeenCalled();
    expect(childIds(zones.tl)).toEqual(['a']);
  });

  test('dispose disposes all widgets in reverse order, detaches elements, and clears registry', () => {
    const zones = createZones();
    const registry = createHudSlotRegistry<TestState>(zones);
    const log: string[] = [];

    const tl1 = makeWidget('tl-1', 'tl', 1, log);
    const tl2 = makeWidget('tl-2', 'tl', 2, log);
    const tr1 = makeWidget('tr-1', 'tr', 1, log);
    const ov1 = makeWidget('ov-1', 'overlay', 10, log);

    registry.register(ov1);
    registry.register(tl2);
    registry.register(tr1);
    registry.register(tl1);

    registry.dispose();

    expect(log).toEqual(['dispose:ov-1', 'dispose:tr-1', 'dispose:tl-2', 'dispose:tl-1']);
    for (const w of [tl1, tl2, tr1, ov1]) {
      expect(w.stubEl.parentNode).toBeNull();
    }
    expect(childIds(zones.tl)).toEqual([]);
    expect(childIds(zones.tr)).toEqual([]);
    expect(childIds(zones.overlay)).toEqual([]);
    expect(registry.listWidgets()).toEqual([]);

    // Calling dispose again is a safe no-op.
    registry.dispose();
    expect(log).toHaveLength(4);

    // Subsequent updateAll does not invoke disposed widgets.
    registry.updateAll({ hp: 50, floor: 1 }, null);
    expect(log).toHaveLength(4);
  });
});
