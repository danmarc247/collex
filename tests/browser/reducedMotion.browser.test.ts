import gsap from 'gsap';
import { Object3D } from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { pulseHitSquash, pulseSpawnPop } from '../../src/engine/animeThree';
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

  test('anime.js spawn pop sets the target scale without animating', () => {
    const obj = new Object3D();
    pulseSpawnPop(obj, 2);
    expect(obj.scale.x).toBe(2);
    expect(obj.scale.y).toBe(2);
    expect(obj.scale.z).toBe(2);
  });

  test('anime.js hit squash sets the base scale without animating', () => {
    const obj = new Object3D();
    pulseHitSquash(obj, 1.5, true);
    expect(obj.scale.x).toBe(1.5);
    expect(obj.scale.y).toBe(1.5);
    expect(obj.scale.z).toBe(1.5);
  });
});
