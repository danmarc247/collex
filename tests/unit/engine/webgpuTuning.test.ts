// Scenario: WebGPU tuning guards and stress telemetry work on both WebGPU and WebGL 2 fallback
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import { bloomResolutionScale, createPipeline, LOOK } from '../../../src/engine/look';
import { QUALITY } from '../../../src/engine/quality';
import { createStressBenchTabMount } from '../../../src/game/hud/debug/stressBenchTab';
import { KeyLight } from '../../../src/game/view/level/lights/keyLight';

function createMockRenderer(): THREE.WebGPURenderer {
  return {
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: LOOK.exposure,
    outputColorSpace: THREE.SRGBColorSpace,
    domElement: { style: { opacity: '' } },
    backend: { isWebGLBackend: true },
    render: vi.fn(),
  } as unknown as THREE.WebGPURenderer;
}

describe('WebGPU hardware tuning guards & stress profiling', () => {
  describe('KeyLight.follow stationary shadow-follow guard', () => {
    test('skips redundant matrix updates on identical and sub-texel positions, and updates when moved', () => {
      const parent = new THREE.Group();
      const keyLight = new KeyLight(parent, 1024);
      const targetSpy = vi.spyOn(keyLight.sun.target, 'updateMatrixWorld');
      const sunSpy = vi.spyOn(keyLight.sun, 'updateMatrixWorld');

      // Initial call updates both target and sun matrices
      keyLight.follow(10, 12);
      expect(targetSpy).toHaveBeenCalledTimes(1);
      expect(sunSpy).toHaveBeenCalledTimes(1);

      // Identical coordinates short-circuit immediately
      keyLight.follow(10, 12);
      expect(targetSpy).toHaveBeenCalledTimes(1);
      expect(sunSpy).toHaveBeenCalledTimes(1);

      // Tiny sub-texel jitter stays within the same shadow texel -> no matrix churn
      keyLight.follow(10.005, 12.005);
      expect(targetSpy).toHaveBeenCalledTimes(1);
      expect(sunSpy).toHaveBeenCalledTimes(1);

      // Non-finite coordinates are safely ignored
      keyLight.follow(Number.NaN, 12);
      keyLight.follow(10, Number.POSITIVE_INFINITY);
      expect(targetSpy).toHaveBeenCalledTimes(1);
      expect(sunSpy).toHaveBeenCalledTimes(1);

      // Moving well past one shadow texel updates matrices cleanly
      const prevTargetPos = keyLight.sun.target.position.clone();
      keyLight.follow(14, 16);
      expect(targetSpy).toHaveBeenCalledTimes(2);
      expect(sunSpy).toHaveBeenCalledTimes(2);
      expect(keyLight.sun.target.position.distanceTo(prevTargetPos)).toBeGreaterThan(1);

      keyLight.dispose();
    });
  });

  describe('look.ts tier-aware bloom resolution scaling', () => {
    test('preserves 0.5 default in testMode and scales down non-test low or throttled mid tiers', () => {
      // Test mode is always 0.5 for 100% golden parity
      expect(bloomResolutionScale('low', true, 0.7)).toBe(LOOK.bloom.resolutionScale);
      expect(bloomResolutionScale('mid', true, 0.7)).toBe(LOOK.bloom.resolutionScale);
      expect(bloomResolutionScale('high', true, 0.7)).toBe(LOOK.bloom.resolutionScale);

      // Non-test low tier steps down to 0.35
      expect(bloomResolutionScale('low', false, 1)).toBe(LOOK.bloom.lowResolutionScale);
      expect(bloomResolutionScale('minimal', false, 1)).toBe(LOOK.bloom.lowResolutionScale);

      // Non-test mid tier stays steadily at 0.5 so adaptiveScale never pops bloom mip targets
      expect(bloomResolutionScale('mid', false, 1)).toBe(LOOK.bloom.resolutionScale);
      expect(bloomResolutionScale('mid', false, 0.9)).toBe(LOOK.bloom.resolutionScale);
      expect(bloomResolutionScale('mid', false, 0.85)).toBe(LOOK.bloom.resolutionScale);

      // High and ultra remain at 0.5
      expect(bloomResolutionScale('high', false, 0.8)).toBe(LOOK.bloom.resolutionScale);
      expect(bloomResolutionScale('ultra', false, 0.8)).toBe(LOOK.bloom.resolutionScale);
    });

    test('createPipeline builds cleanly with bloom on low, mid, and high tiers', () => {
      const renderer = createMockRenderer();
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);

      const lowPipe = createPipeline(renderer, scene, camera, {
        ...QUALITY.low,
        bloom: true,
        testMode: false,
      });
      expect(lowPipe.steps).toContain('bloom');
      expect(lowPipe.bloomResolutionScale).toBe(LOOK.bloom.lowResolutionScale);
      lowPipe.dispose();

      const midPipe = createPipeline(renderer, scene, camera, {
        ...QUALITY.mid,
        bloom: true,
        testMode: false,
      });
      expect(midPipe.steps).toContain('bloom');
      expect(midPipe.bloomResolutionScale).toBe(LOOK.bloom.resolutionScale);
      midPipe.dispose();

      const highPipe = createPipeline(renderer, scene, camera, {
        ...QUALITY.high,
        bloom: true,
        testMode: false,
      });
      expect(highPipe.steps).toContain('bloom');
      expect(highPipe.bloomResolutionScale).toBe(LOOK.bloom.resolutionScale);
      highPipe.dispose();

      // Golden-safe testMode keeps low tier at 0.5 even when bloom is enabled
      const testPipe = createPipeline(renderer, scene, camera, {
        ...QUALITY.low,
        bloom: true,
        testMode: true,
      });
      expect(testPipe.bloomResolutionScale).toBe(LOOK.bloom.resolutionScale);
      testPipe.dispose();
    });
  });

  describe('scripts/profile-webgpu.mjs hardware stress profiling script', () => {
    const scriptPath = resolve(process.cwd(), 'scripts/profile-webgpu.mjs');

    test('exists, passes node --check syntax validation, and defines the 0..100 enemy ramp', () => {
      expect(existsSync(scriptPath)).toBe(true);
      expect(() => execFileSync(process.execPath, ['--check', scriptPath], { stdio: 'pipe' })).not.toThrow();

      const source = readFileSync(scriptPath, 'utf8');
      expect(source).toContain('--backend');
      expect(source).toContain('--port');
      expect(source).toContain('0, 20, 40, 60, 80, 100');
      expect(source).toContain('g.bench(');
    });
  });

  describe('stressBenchTab live WebGPU / VRAM / adaptive-scale telemetry', () => {
    interface StubNode {
      tagName: string;
      className: string;
      hidden: boolean;
      value: string;
      children: StubNode[];
      parentElement: StubNode | null;
      textContent: string;
      setAttribute(k: string, v: string): void;
      getAttribute(k: string): string | null;
      append(...ns: (StubNode | string)[]): void;
      remove(): void;
      replaceChildren(): void;
      addEventListener(): void;
      querySelector(sel: string): StubNode | null;
    }

    test('renders backend badge, geometries/textures, and adaptiveScale in tab and floating card', () => {
      const makeEl = (tag: string): StubNode => {
        const attrs = new Map<string, string>();
        const children: StubNode[] = [];
        let _text = '';
        const node: StubNode = {
          tagName: tag.toUpperCase(),
          className: '',
          hidden: false,
          value: '',
          children,
          parentElement: null,
          get textContent(): string {
            return children.length ? _text + children.map((c) => c.textContent).join('') : _text;
          },
          set textContent(v: string) {
            _text = v;
            children.length = 0;
          },
          setAttribute: (k, v) => {
            attrs.set(k, v);
          },
          getAttribute: (k) => attrs.get(k) ?? null,
          append: (...ns) => {
            for (const n of ns) {
              if (typeof n === 'string') _text += n;
              else {
                n.parentElement = node;
                children.push(n);
              }
            }
          },
          remove: () => {},
          replaceChildren: () => {
            children.length = 0;
          },
          addEventListener: () => {},
          querySelector: (sel) => {
            const m = sel.match(/^\[data-testid="([^"]+)"\]$/);
            for (const c of children) {
              if (m && c.getAttribute('data-testid') === m[1]) return c;
              const hit = c.querySelector(sel);
              if (hit) return hit;
            }
            return null;
          },
        };
        return node;
      };
      const hostEl = makeEl('div');
      vi.stubGlobal('document', { createElement: makeEl, body: hostEl, querySelector: () => hostEl });
      try {
        const tab = createStressBenchTabMount({
          now: () => 1000,
          requestFrame: () => 1,
          cancelFrame: () => {},
          getSearch: () => '',
          floatingHost: () => hostEl as unknown as HTMLElement,
          readRenderStats: () => ({
            drawCalls: 95,
            triangles: 48200,
            enemies: 20,
            backend: 'webgpu',
            geometries: 42,
            textures: 18,
            adaptiveScale: 0.85,
          }),
        })({ log: () => {} });
        const root = tab.el as unknown as StubNode;
        expect(root.querySelector('[data-testid="stress-backend"]')?.textContent).toBe('WebGPU');
        expect(root.querySelector('[data-testid="stress-gpu"]')?.textContent).toBe('G 42 · T 18 · 85%');
        expect(hostEl.querySelector('[data-testid="stress-float-backend"]')?.textContent).toBe('WebGPU');
        expect(hostEl.querySelector('[data-testid="stress-floating-card"]')?.textContent).toContain(
          'SCALE 85%',
        );
        expect(hostEl.querySelector('[data-testid="stress-floating-card"]')?.textContent).toContain(
          'G 42 · T 18',
        );
        tab.dispose?.();
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });
});
