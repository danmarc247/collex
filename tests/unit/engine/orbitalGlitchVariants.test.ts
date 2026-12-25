import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createOrbitalGlitchFrame,
  ORBITAL_GLITCH_PALETTE,
  ORBITAL_GLITCH_PROFILES,
  ORBITAL_GLITCH_VARIANTS,
  sampleOrbitalGlitchFrame,
  selectOrbitalGlitchVariant,
} from '../../../src/engine/orbitalGlitchVariants';
import { startIntroLoader } from '../../../src/game/overlays/introLoader';

const APPROVED_ACCENTS = new Set<string>([
  ORBITAL_GLITCH_PALETTE.industrialCyan,
  ORBITAL_GLITCH_PALETTE.crimsonPulse,
  ORBITAL_GLITCH_PALETTE.sodiumAmber,
  ORBITAL_GLITCH_PALETTE.ultraviolet,
  ORBITAL_GLITCH_PALETTE.monochromeWhite,
]);

const BANNED_INTRO_TERMS =
  /\b(director|understudy|greenroom|soundstage|stage|film|movie|cinema|auditorium|curtain|encore|marquee|spotlight|rehearsal|performer|audience|script|take|cut|act|scene|drama|theat(?:er|re)|gaffer|neon|arcade)\b/i;

describe('Dynamic Orbital Glitch Transition Variants', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('defines exactly 14 distinct variants with balanced CW/CCW directions, all 8 profiles, and approved palette colors', () => {
    expect(ORBITAL_GLITCH_VARIANTS).toHaveLength(14);

    const ids = new Set<string>();
    const profiles = new Set<string>();
    let cwCount = 0;
    let ccwCount = 0;

    for (const v of ORBITAL_GLITCH_VARIANTS) {
      expect(ids.has(v.id)).toBe(false);
      ids.add(v.id);

      expect(v.direction === 1 || v.direction === -1).toBe(true);
      if (v.direction === 1) cwCount++;
      else ccwCount++;

      expect(ORBITAL_GLITCH_PROFILES).toContain(v.glitchProfile);
      expect(v.glitchEffectKind).toBe(v.glitchProfile);
      profiles.add(v.glitchProfile);

      expect(APPROVED_ACCENTS.has(v.accentHex)).toBe(true);
      expect(v.baseTurns).toBeGreaterThan(1);
      expect(v.decayRate).toBeGreaterThan(1);
      expect(v.baseIntensity).toBeGreaterThan(0);
    }

    expect(cwCount).toBe(7);
    expect(ccwCount).toBe(7);
    for (const p of ORBITAL_GLITCH_PROFILES) {
      expect(profiles.has(p)).toBe(true);
    }
  });

  test('selectOrbitalGlitchVariant is deterministic, balances CW/CCW, and prevents back-to-back repeats', () => {
    for (const seed of [0, 7, 42, 1337, -991, 999999]) {
      let cw = 0;
      let ccw = 0;
      let prevId: string | undefined;

      for (let idx = 0; idx < 40; idx++) {
        const a = selectOrbitalGlitchVariant(seed, idx, prevId);
        const b = selectOrbitalGlitchVariant(seed, idx, prevId);
        expect(a).toBe(b);
        expect(a.id).not.toBe(prevId);

        if (a.direction === 1) cw++;
        else ccw++;
        prevId = a.id;
      }

      expect(cw).toBe(20);
      expect(ccw).toBe(20);
    }

    // Even if prevId is explicitly forced to match the candidate that would otherwise be picked,
    // selection deterministically steps away from prevId.
    for (const candidate of ORBITAL_GLITCH_VARIANTS) {
      const picked = selectOrbitalGlitchVariant(77, 0, candidate.id);
      expect(picked.id).not.toBe(candidate.id);
    }
  });

  test('logarithmic angular travel, angular velocity decay, and radial decay are monotonic for all 14 variants', () => {
    const out = createOrbitalGlitchFrame();
    const samples = [0, 0.05, 0.15, 0.3, 0.5, 0.75, 0.95, 1];

    for (const variant of ORBITAL_GLITCH_VARIANTS) {
      let prevSignedAngle = -1;
      let prevAbsVel = Number.POSITIVE_INFINITY;
      let prevRadius = Number.POSITIVE_INFINITY;

      for (const tNorm of samples) {
        const ret = sampleOrbitalGlitchFrame(variant, tNorm, out, false);
        expect(ret).toBe(out);
        expect(out.direction).toBe(variant.direction);
        expect(out.accentHex).toBe(variant.accentHex);

        const signedAngle = out.angleRad * variant.direction;
        const absVel = Math.abs(out.angularVel);

        if (tNorm === 0) {
          expect(out.angleRad).toBe(0);
          expect(out.radiusNorm).toBe(1);
        }

        expect(signedAngle).toBeGreaterThan(prevSignedAngle);
        expect(absVel).toBeLessThan(prevAbsVel);
        expect(out.angularVel * variant.direction).toBeGreaterThan(0);
        expect(out.radiusNorm).toBeLessThan(prevRadius);
        expect(out.radiusNorm).toBeGreaterThan(0);

        prevSignedAngle = signedAngle;
        prevAbsVel = absVel;
        prevRadius = out.radiusNorm;
      }

      // Transition end settles glitch intensity cleanly to zero.
      expect(out.glitchIntensity).toBe(0);
      expect(out.jitterX).toBe(0);
      expect(out.jitterY).toBe(0);
      expect(out.shearOffset).toBe(0);
      expect(out.chromaShift).toBe(0);
      expect(out.dropoutMask).toBe(0);
    }
  });

  test('all 8 glitch profiles produce distinct, characteristic output signatures', () => {
    const out = createOrbitalGlitchFrame();

    const byProfile = new Map(
      ORBITAL_GLITCH_PROFILES.map((profile) => {
        const variant = ORBITAL_GLITCH_VARIANTS.find((v) => v.glitchProfile === profile);
        if (!variant) throw new Error(`Missing variant for ${profile}`);
        return [profile, variant] as const;
      }),
    );

    const samplePeak = (profile: (typeof ORBITAL_GLITCH_PROFILES)[number]) => {
      const variant = byProfile.get(profile);
      if (!variant) throw new Error(`Missing variant for ${profile}`);
      let maxJitter = 0;
      let maxNoise = 0;
      let maxShear = 0;
      let maxChroma = 0;
      let maxDropout = 0;
      let sumIntensity = 0;

      for (let i = 1; i <= 40; i++) {
        sampleOrbitalGlitchFrame(variant, i / 45, out, false);
        maxJitter = Math.max(maxJitter, Math.abs(out.jitterX), Math.abs(out.jitterY));
        maxNoise = Math.max(maxNoise, out.noiseAmp);
        maxShear = Math.max(maxShear, Math.abs(out.shearOffset));
        maxChroma = Math.max(maxChroma, out.chromaShift);
        maxDropout = Math.max(maxDropout, out.dropoutMask);
        sumIntensity += out.glitchIntensity;
      }
      return { maxJitter, maxNoise, maxShear, maxChroma, maxDropout, sumIntensity };
    };

    const distortion = samplePeak('distortion');
    const jitter = samplePeak('jitter');
    const noise = samplePeak('noise');
    const sliceShear = samplePeak('slice_shear');
    const chroma = samplePeak('chromatic_split');
    const block = samplePeak('block_quantize');
    const phosphor = samplePeak('phosphor_persistence');
    const dropout = samplePeak('signal_dropout');

    expect(distortion.maxShear).toBeGreaterThan(0.15);
    expect(jitter.maxJitter).toBeGreaterThan(0.5);
    expect(noise.maxNoise).toBeGreaterThan(0.45);
    expect(sliceShear.maxShear).toBeGreaterThan(0.5);
    expect(chroma.maxChroma).toBeGreaterThan(0.55);
    expect(block.maxJitter).toBeGreaterThan(0.25);
    expect(phosphor.sumIntensity).toBeGreaterThan(jitter.sumIntensity * 0.8);
    expect(phosphor.maxDropout).toBe(0);
    expect(dropout.maxDropout).toBeGreaterThan(0.2);

    // Block quantize jitter values snap to discrete 1/5 steps of intensity.
    const blockVariant = byProfile.get('block_quantize');
    if (!blockVariant) throw new Error('Missing block_quantize variant');
    sampleOrbitalGlitchFrame(blockVariant, 0.27, out, false);
    const stepRatioX = (out.jitterX / (0.65 * out.glitchIntensity)) * 5;
    expect(Math.abs(stepRatioX - Math.round(stepRatioX))).toBeLessThan(1e-9);
  });

  test('reducedMotion === true immediately bypasses motion and returns clean static frame values', () => {
    const out = createOrbitalGlitchFrame();
    for (const variant of ORBITAL_GLITCH_VARIANTS) {
      sampleOrbitalGlitchFrame(variant, 0.35, out, false);
      expect(out.glitchIntensity).toBeGreaterThan(0);

      sampleOrbitalGlitchFrame(variant, 0.35, out, true);
      expect(out.angleRad).toBe(0);
      expect(out.radiusNorm).toBe(1);
      expect(out.direction).toBe(variant.direction);
      expect(out.angularVel).toBe(0);
      expect(out.glitchIntensity).toBe(0);
      expect(out.jitterX).toBe(0);
      expect(out.jitterY).toBe(0);
      expect(out.noiseAmp).toBe(0);
      expect(out.shearOffset).toBe(0);
      expect(out.chromaShift).toBe(0);
      expect(out.dropoutMask).toBe(0);
      expect(out.accentHex).toBe(variant.accentHex);
    }
  });

  test('zero-allocation frame sampling executes 10,000 samples well within 16.6 ms budget', () => {
    const out = createOrbitalGlitchFrame();
    let sameRef = true;
    // Fastest of five batches: one batch alone also times JIT warm-up and whatever
    // else a shared CI runner is doing.
    let elapsedMs = Number.POSITIVE_INFINITY;
    for (let batch = 0; batch < 5; batch++) {
      const start = performance.now();
      for (let i = 0; i < 10_000; i++) {
        const variant = ORBITAL_GLITCH_VARIANTS[i % ORBITAL_GLITCH_VARIANTS.length];
        if (!variant) throw new Error('Missing orbital glitch variant');
        sameRef = sameRef && sampleOrbitalGlitchFrame(variant, (i % 100) / 100, out, false) === out;
      }
      elapsedMs = Math.min(elapsedMs, performance.now() - start);
    }
    expect(sameRef).toBe(true);
    expect(elapsedMs).toBeLessThan(16.6);
  });

  test('introLoader wires orbital glitch variants onto .intro-loader-canvas, respects bypasses, and stays clean of banned terms', () => {
    const src = readFileSync(
      resolve(import.meta.dirname, '../../../src/game/overlays/introLoader.ts'),
      'utf8',
    );
    expect(src.replace(/intro-loader-stage/g, '')).not.toMatch(BANNED_INTRO_TERMS);

    const drawCalls: string[] = [];
    const ctxStub = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
      fillRect: vi.fn(() => drawCalls.push('fillRect')),
      beginPath: vi.fn(),
      arc: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(() => drawCalls.push('stroke')),
      fill: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
    };

    const makeEl = (tag: string): Record<string, unknown> => {
      const attrs = new Map<string, string>();
      const children: Record<string, unknown>[] = [];
      const classes = new Set<string>();
      const el: Record<string, unknown> = {
        tagName: tag.toUpperCase(),
        style: {},
        dataset: {},
        children,
        width: 0,
        height: 0,
        textContent: '',
        className: '',
        classList: {
          add: (c: string) => classes.add(c),
          remove: (c: string) => classes.delete(c),
          contains: (c: string) => classes.has(c),
        },
        setAttribute: (k: string, v: string) => attrs.set(k, v),
        getAttribute: (k: string) => attrs.get(k) ?? null,
        append: (...nodes: Record<string, unknown>[]) => children.push(...nodes),
        remove: vi.fn(),
        getContext: (kind: string) => (kind === '2d' ? ctxStub : null),
      };
      return el;
    };

    const body = makeEl('body');
    const doc = {
      body,
      createElement: makeEl,
      querySelector: () => null,
      querySelectorAll: () => [],
    };
    const rafCallbacks: FrameRequestCallback[] = [];
    const storage = new Map<string, string>();

    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', {
      location: { search: '?seed=12' },
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: false }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      sessionStorage: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => storage.set(k, v),
      },
    });
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    const loaderA = startIntroLoader(true);
    const rootA = (body.children as Record<string, unknown>[])[0] as {
      getAttribute: (k: string) => string | null;
    };
    const variantA = rootA.getAttribute('data-glitch-variant');
    const profileA = rootA.getAttribute('data-glitch-profile');
    const dirA = rootA.getAttribute('data-glitch-direction');

    expect(ORBITAL_GLITCH_VARIANTS.some((v) => v.id === variantA)).toBe(true);
    expect(ORBITAL_GLITCH_PROFILES).toContain(profileA);
    expect(dirA === 'cw' || dirA === 'ccw').toBe(true);

    // Trigger canvas draw frame
    const cb = rafCallbacks.shift();
    expect(cb).toBeTypeOf('function');
    cb?.(performance.now() + 240);
    expect(drawCalls.length).toBeGreaterThan(0);
    loaderA.dispose();

    // Consecutive boot chooses a different variant (no back-to-back repeat).
    const loaderB = startIntroLoader(true);
    const rootB = (body.children as Record<string, unknown>[])[1] as {
      getAttribute: (k: string) => string | null;
    };
    expect(rootB.getAttribute('data-glitch-variant')).not.toBe(variantA);
    loaderB.dispose();
  });
});
