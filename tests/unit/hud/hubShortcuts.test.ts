import { describe, expect, test, vi } from 'vitest';
import {
  createHubShortcutRegistry,
  type HubShortcutBinding,
  type HubShortcutTarget,
} from '../../../src/game/contracts/hubShortcuts';

function createHarness(opts?: { hubActive?: boolean; inputCaptured?: boolean }) {
  let hubActive = opts?.hubActive ?? true;
  let inputCaptured = opts?.inputCaptured ?? false;
  const onTrigger = vi.fn();

  const registry = createHubShortcutRegistry({
    onTrigger,
    isHubActive: () => hubActive,
    isInputCaptured: () => inputCaptured,
  });

  return {
    registry,
    onTrigger,
    setHubActive(next: boolean) {
      hubActive = next;
    },
    setInputCaptured(next: boolean) {
      inputCaptured = next;
    },
  };
}

describe('createHubShortcutRegistry', () => {
  test('starts empty with zero hardcoded keybinds enabled by default', () => {
    const { registry, onTrigger } = createHarness();

    expect(registry.listBindings()).toEqual([]);

    const commonCodes = ['KeyM', 'KeyG', 'KeyS', 'KeyB', 'KeyW', 'KeyH', 'Digit1', 'Tab', 'F1'];
    for (const code of commonCodes) {
      const preventDefault = vi.fn();
      expect(registry.handleKeyDown({ code, preventDefault })).toBe(false);
      expect(preventDefault).not.toHaveBeenCalled();
    }
    expect(onTrigger).not.toHaveBeenCalled();
  });

  test('registers, lists, and unregisters bindings deterministically', () => {
    const { registry } = createHarness();

    const targets: readonly HubShortcutTarget[] = [
      'merchant',
      'gaffer',
      'supervisor',
      'stash',
      'proving_bay',
      'warp_gate',
      'weapon_rack',
      'hologram',
    ];

    const unsubs = targets.map((target, index) =>
      registry.register({
        id: `bind-${target}`,
        label: `Open ${target}`,
        code: `Digit${index + 1}`,
        target,
      }),
    );

    expect(registry.listBindings()).toHaveLength(targets.length);
    expect(registry.listBindings().map((b) => b.target)).toEqual(targets);

    expect(registry.unregister('bind-stash')).toBe(true);
    expect(registry.unregister('bind-stash')).toBe(false);
    expect(registry.listBindings().some((b) => b.id === 'bind-stash')).toBe(false);

    unsubs[0]?.();
    expect(registry.listBindings().some((b) => b.id === 'bind-merchant')).toBe(false);

    // Unsubscribe handle is idempotent and does not remove a newly re-registered binding with the same id.
    registry.register({
      id: 'bind-merchant',
      label: 'Merchant Reloaded',
      code: 'KeyM',
      target: 'merchant',
    });
    unsubs[0]?.();
    expect(registry.listBindings().some((b) => b.id === 'bind-merchant')).toBe(true);
  });

  test('rejects invalid or duplicate binding registrations', () => {
    const { registry } = createHarness();

    registry.register({
      id: 'shop',
      label: 'Shop',
      code: 'KeyM',
      target: 'merchant',
    });

    expect(() =>
      registry.register({
        id: 'shop',
        label: 'Duplicate',
        code: 'KeyN',
        target: 'gaffer',
      }),
    ).toThrow(/already registered/i);

    expect(() =>
      registry.register({
        id: '   ',
        label: 'Blank ID',
        code: 'KeyB',
        target: 'stash',
      }),
    ).toThrow();

    expect(() =>
      registry.register({
        id: 'no-code',
        label: 'Blank Code',
        code: '',
        target: 'stash',
      }),
    ).toThrow();
  });

  test('invokes onTrigger and preventDefault when an enabled binding matches code and modifiers', () => {
    const { registry, onTrigger } = createHarness();

    registry.register({
      id: 'warp',
      label: 'Warp Gate',
      code: 'KeyG',
      target: 'warp_gate',
    });
    registry.register({
      id: 'rack',
      label: 'Weapon Rack',
      code: 'KeyG',
      target: 'weapon_rack',
      requiresShift: true,
    });
    registry.register({
      id: 'holo',
      label: 'Hologram',
      code: 'KeyG',
      target: 'hologram',
      requiresShift: true,
      requiresAlt: true,
    });

    const p1 = vi.fn();
    expect(
      registry.handleKeyDown({
        code: 'KeyG',
        target: { tagName: 'CANVAS' } as unknown as EventTarget,
        preventDefault: p1,
      }),
    ).toBe(true);
    expect(p1).toHaveBeenCalledTimes(1);
    expect(onTrigger).toHaveBeenLastCalledWith(
      'warp_gate',
      expect.objectContaining({ id: 'warp', code: 'KeyG', target: 'warp_gate' }),
    );

    const p2 = vi.fn();
    expect(registry.handleKeyDown({ code: 'KeyG', shiftKey: true, preventDefault: p2 })).toBe(true);
    expect(p2).toHaveBeenCalledTimes(1);
    expect(onTrigger).toHaveBeenLastCalledWith(
      'weapon_rack',
      expect.objectContaining({ id: 'rack', requiresShift: true, requiresAlt: false }),
    );

    const p3 = vi.fn();
    expect(registry.handleKeyDown({ code: 'KeyG', shiftKey: true, altKey: true, preventDefault: p3 })).toBe(
      true,
    );
    expect(p3).toHaveBeenCalledTimes(1);
    expect(onTrigger).toHaveBeenLastCalledWith(
      'hologram',
      expect.objectContaining({ id: 'holo', requiresShift: true, requiresAlt: true }),
    );

    // Unmatched alt modifier alone must not fire any of the three.
    const p4 = vi.fn();
    expect(registry.handleKeyDown({ code: 'KeyG', altKey: true, preventDefault: p4 })).toBe(false);
    expect(p4).not.toHaveBeenCalled();

    // Ctrl / Meta browser combinations must never trigger hub shortcuts.
    expect(registry.handleKeyDown({ code: 'KeyG', ctrlKey: true, preventDefault: p4 })).toBe(false);
    expect(registry.handleKeyDown({ code: 'KeyG', metaKey: true, preventDefault: p4 })).toBe(false);
    expect(onTrigger).toHaveBeenCalledTimes(3);
  });

  test('returns false and does nothing when hub is inactive, input is captured, or typing in form fields', () => {
    const { registry, onTrigger, setHubActive, setInputCaptured } = createHarness();

    registry.register({
      id: 'stash',
      label: 'Stash',
      code: 'KeyI',
      target: 'stash',
    });

    const preventDefault = vi.fn();

    setHubActive(false);
    expect(registry.handleKeyDown({ code: 'KeyI', preventDefault })).toBe(false);

    setHubActive(true);
    setInputCaptured(true);
    expect(registry.handleKeyDown({ code: 'KeyI', preventDefault })).toBe(false);

    setInputCaptured(false);
    for (const target of [
      { tagName: 'INPUT' },
      { tagName: 'input' },
      { tagName: 'TEXTAREA' },
      { tagName: 'SELECT' },
      { tagName: 'DIV', isContentEditable: true },
    ]) {
      expect(
        registry.handleKeyDown({
          code: 'KeyI',
          target: target as unknown as EventTarget,
          preventDefault,
        }),
      ).toBe(false);
    }

    expect(preventDefault).not.toHaveBeenCalled();
    expect(onTrigger).not.toHaveBeenCalled();
  });

  test('supports enabling and disabling bindings via enabled flag and setEnabled', () => {
    const { registry, onTrigger } = createHarness();

    registry.register({
      id: 'proving',
      label: 'Proving Bay',
      code: 'KeyP',
      target: 'proving_bay',
      enabled: false,
    });
    registry.register({
      id: 'supervisor-alt',
      label: 'Supervisor',
      code: 'KeyP',
      target: 'supervisor',
      enabled: true,
    });

    expect(registry.setEnabled('missing', true)).toBe(false);

    // Disabled proving_bay is skipped; enabled supervisor-alt fires.
    expect(registry.handleKeyDown({ code: 'KeyP' })).toBe(true);
    expect(onTrigger).toHaveBeenLastCalledWith(
      'supervisor',
      expect.objectContaining({ id: 'supervisor-alt' }),
    );

    expect(registry.setEnabled('supervisor-alt', false)).toBe(true);
    expect(registry.handleKeyDown({ code: 'KeyP' })).toBe(false);

    expect(registry.setEnabled('proving', true)).toBe(true);
    expect(registry.handleKeyDown({ code: 'KeyP' })).toBe(true);
    expect(onTrigger).toHaveBeenLastCalledWith('proving_bay', expect.objectContaining({ id: 'proving' }));
  });

  test('dispose clears all bindings cleanly and listBindings returns defensive copies', () => {
    const { registry, onTrigger } = createHarness();

    registry.register({
      id: 'gaffer',
      label: 'Gaffer',
      code: 'KeyF',
      target: 'gaffer',
    });

    const listed = registry.listBindings() as HubShortcutBinding[];
    expect(listed).toHaveLength(1);
    (listed[0] as { enabled?: boolean }).enabled = false;
    expect(registry.listBindings()[0]?.enabled).toBe(true);

    registry.dispose();
    expect(registry.listBindings()).toEqual([]);
    expect(registry.unregister('gaffer')).toBe(false);
    expect(registry.setEnabled('gaffer', true)).toBe(false);

    const preventDefault = vi.fn();
    expect(registry.handleKeyDown({ code: 'KeyF', preventDefault })).toBe(false);
    expect(preventDefault).not.toHaveBeenCalled();
    expect(onTrigger).not.toHaveBeenCalled();
  });
});
