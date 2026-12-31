import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import {
  COMBAT_SHADOW_INTERVAL_S,
  HUB_SHADOW_INTERVAL_S,
  KeyLight,
} from '../../../src/game/view/level/lights/keyLight';

describe('KeyLight directional shadow cadence (r188 WebGPURenderer)', () => {
  it('updates Ultra shadows every frame even when only a caster moves', () => {
    const key = new KeyLight(new THREE.Group(), 2048, undefined, { everyFrame: true });
    for (const hub of [true, false]) {
      key.follow(0, 0, 1 / 144, hub);
      expect(key.sun.shadow.autoUpdate).toBe(true);
    }
    key.dispose();
  });
  it('keeps shadow.autoUpdate = true in testMode for bit-identical goldens', () => {
    const parent = new THREE.Group();
    const key = new KeyLight(parent, 1024, undefined, { testMode: true });

    expect(key.sun.shadow.autoUpdate).toBe(true);

    // Simulating frames in testMode should never disable autoUpdate.
    key.follow(0, 0, 1 / 60, false);
    key.follow(0, 0, 1 / 60, false);
    key.follow(5, 5, 1 / 60, false);
    expect(key.sun.shadow.autoUpdate).toBe(true);

    key.dispose();
  });

  it('disables autoUpdate and marks needsUpdate = true initially when testMode is false', () => {
    const parent = new THREE.Group();
    const key = new KeyLight(parent, 1024, undefined, { testMode: false });

    expect(key.sun.shadow.autoUpdate).toBe(false);
    // Initial shadow pass (including pipeline.warm()) must render immediately.
    expect(key.sun.shadow.needsUpdate).toBe(true);

    key.dispose();
  });

  it('triggers needsUpdate = true immediately when the texel-snapped light position moves', () => {
    const parent = new THREE.Group();
    const key = new KeyLight(parent, 1024, undefined, { testMode: false });

    // Initial snap establishes lastRs/lastUs/lastD.
    key.follow(0, 0, 1 / 60, false);
    expect(key.sun.shadow.needsUpdate).toBe(true);

    // Simulate WebGPURenderer ShadowBaseNode clearing needsUpdate after rendering.
    key.sun.shadow.needsUpdate = false;

    // Tiny sub-texel nudge does not snap and single 60Hz tick (< 1/30s) does not trigger refresh.
    key.follow(0.0001, 0.0001, 1 / 60, false);
    expect(key.sun.shadow.needsUpdate).toBe(false);

    // Moving by > 1 texel snaps immediately and marks shadow dirty regardless of dt.
    key.follow(2.0, 0, 0.001, false);
    expect(key.sun.shadow.needsUpdate).toBe(true);

    key.dispose();
  });

  it('paces stationary shadow refreshes at 30 Hz in combat zones', () => {
    const parent = new THREE.Group();
    const key = new KeyLight(parent, 1024, undefined, { testMode: false });

    // Establish initial position and clear initial render flag.
    key.follow(0, 0, 1 / 60, false);
    key.sun.shadow.needsUpdate = false;

    const dt = 1 / 60;
    const triggers: boolean[] = [];
    for (let i = 0; i < 6; i++) {
      key.follow(0, 0, dt, false);
      triggers.push(key.sun.shadow.needsUpdate);
      key.sun.shadow.needsUpdate = false;
    }

    // At 60 Hz frame rate, 30 Hz cadence triggers every 2nd frame.
    expect(COMBAT_SHADOW_INTERVAL_S).toBeCloseTo(1 / 30, 6);
    expect(triggers).toEqual([false, true, false, true, false, true]);

    key.dispose();
  });

  it('paces stationary shadow refreshes at 15 Hz in hub zones', () => {
    const parent = new THREE.Group();
    const key = new KeyLight(parent, 1024, undefined, { testMode: false, inHub: true });

    // Establish initial position and clear initial render flag.
    key.follow(0, 0, 1 / 60, true);
    key.sun.shadow.needsUpdate = false;

    const dt = 1 / 60;
    const triggers: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      key.follow(0, 0, dt, true);
      triggers.push(key.sun.shadow.needsUpdate);
      key.sun.shadow.needsUpdate = false;
    }

    // At 60 Hz frame rate, 15 Hz cadence triggers every 4th frame.
    expect(HUB_SHADOW_INTERVAL_S).toBeCloseTo(1 / 15, 6);
    expect(triggers).toEqual([false, false, false, true, false, false, false, true]);

    key.dispose();
  });

  it('supports markShadowDirty() for level rebuilds and resets cadence accumulator', () => {
    const parent = new THREE.Group();
    const key = new KeyLight(parent, 1024, undefined, { testMode: false });

    key.follow(0, 0, 1 / 60, false);
    key.sun.shadow.needsUpdate = false;

    // Advance one frame (halfway to 30 Hz trigger).
    key.follow(0, 0, 1 / 60, false);
    expect(key.sun.shadow.needsUpdate).toBe(false);

    // Explicit dirty resets accumulator and flags immediate render.
    key.markShadowDirty();
    expect(key.sun.shadow.needsUpdate).toBe(true);
    key.sun.shadow.needsUpdate = false;

    // Next single 1/60s frame should NOT trigger because markShadowDirty reset shadowAge.
    key.follow(0, 0, 1 / 60, false);
    expect(key.sun.shadow.needsUpdate).toBe(false);

    key.dispose();
  });
});
