import type * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { gameBus, type InspectorState } from '../../../src/engine/bus';
import { bindInspectorToggle } from '../../../src/engine/inspectorToggle';

vi.mock('three/addons/inspector/Inspector.js', () => ({ Inspector: class {} }));

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

function setup(enabled: boolean) {
  const original = { name: 'original' };
  const renderer = { inspector: original, backend: {} };
  const states: InspectorState[] = [];
  cleanups.push(gameBus.on('debug:inspector-state', (s) => states.push(s)));
  const unbind = bindInspectorToggle(renderer as unknown as THREE.WebGPURenderer, enabled);
  cleanups.push(unbind);
  return { renderer, original, states, unbind };
}

describe('bindInspectorToggle', () => {
  test('disabled (test mode) never replaces the inspector', async () => {
    const { renderer, original, states } = setup(false);
    gameBus.emit('debug:inspector', true);
    await vi.waitFor(() => expect(states.length).toBeGreaterThan(0));
    expect(states.at(-1)).toMatchObject({ available: false, attached: false });
    expect(renderer.inspector).toBe(original);
  });

  test('attach then detach restores the previous inspector; a double attach keeps it', async () => {
    const { renderer, original, states } = setup(true);
    gameBus.emit('debug:inspector', true);
    gameBus.emit('debug:inspector', true);
    await vi.waitFor(() => expect(states.at(-1)?.attached).toBe(true));
    expect(states.at(-1)?.message).toContain('WebGL 2');
    gameBus.emit('debug:inspector', true);
    gameBus.emit('debug:inspector', false);
    expect(renderer.inspector).toBe(original);
    expect(states.at(-1)?.attached).toBe(false);
  });

  test('unbinding detaches and stops answering', async () => {
    const { renderer, original, states, unbind } = setup(true);
    gameBus.emit('debug:inspector', true);
    await vi.waitFor(() => expect(states.at(-1)?.attached).toBe(true));
    unbind();
    expect(renderer.inspector).toBe(original);
    const count = states.length;
    gameBus.emit('debug:inspector-query');
    expect(states).toHaveLength(count);
  });
});
