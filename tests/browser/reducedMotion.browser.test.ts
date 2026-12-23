import gsap from 'gsap';
import { Object3D } from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { pulseHitSquash, pulseSpawnPop } from '../../src/engine/gsapThree';
import { animateStreakPulse } from '../../src/engine/gsapUi';
import { isReducedMotion } from '../../src/engine/reducedMotion';

let host: HTMLElement;

beforeEach(() => {
  host = document.createElement('div');
  host.className = 'hud reduced-motion';
  document.body.append(host);
});
afterEach(() => {
  host.remove();
});

describe('shared reduced-motion check', () => {
  test('returns true when the HUD root has the reduced-motion class', () => {
    expect(isReducedMotion(host)).toBe(true);
    expect(isReducedMotion()).toBe(true);
    const child = document.createElement('span');
    host.append(child);
    expect(isReducedMotion(child)).toBe(true);
  });
});

describe('reduced motion applies end states synchronously', () => {
  test('GSAP streak pulse starts no tween and rests at its end state at once', () => {
    const el = document.createElement('div');
    host.append(el);
    animateStreakPulse(el);
    expect(gsap.getTweensOf(el)).toHaveLength(0);
    expect(el.style.filter).toBe('brightness(1)');
    expect(gsap.getProperty(el, 'scale')).toBe(1);
  });

  test('GSAP spawn pop sets the target scale without animating', () => {
    const obj = new Object3D();
    pulseSpawnPop(obj, 2);
    expect(obj.scale.x).toBe(2);
    expect(obj.scale.y).toBe(2);
    expect(obj.scale.z).toBe(2);
  });

  test('GSAP hit squash sets the base scale without animating', () => {
    const obj = new Object3D();
    pulseHitSquash(obj, 1.5, true);
    expect(obj.scale.x).toBe(1.5);
    expect(obj.scale.y).toBe(1.5);
    expect(obj.scale.z).toBe(1.5);
  });
});

test('test mode leaves the enemy at base scale with no hit tween even without the HUD setting', () => {
  host.classList.remove('reduced-motion');
  const original = new URL(window.location.href);
  const url = new URL(original);
  url.searchParams.set('test', '1');
  const enemy = new Object3D();
  enemy.scale.set(2, 0.5, 2);
  try {
    history.replaceState(history.state, '', url);
    pulseHitSquash(enemy, 1.25, true);
    expect(enemy.scale.toArray()).toEqual([1.25, 1.25, 1.25]);
    expect(gsap.getTweensOf(enemy.scale)).toHaveLength(0);
  } finally {
    history.replaceState(history.state, '', original);
    gsap.killTweensOf(enemy.scale);
  }
});

test('first reduced-motion streak does not force the dirty HUD to lay out', () => {
  const el = document.createElement('div');
  el.className = 'streak';
  host.append(el);
  const styles = vi.spyOn(window, 'getComputedStyle');
  try {
    animateStreakPulse(el);
    expect(styles.mock.calls.filter(([target]) => target === el)).toHaveLength(0);
  } finally {
    styles.mockRestore();
  }
  expect(el.style.filter).toBe('brightness(1)');
  expect(gsap.getProperty(el, 'scale')).toBe(1);
});
