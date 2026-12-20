import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  BOSS_DEATH_ARCHETYPES,
  createDeathChoreographyFrame,
  type DeathChoreographyPhase,
  evaluateBossDeathChoreography,
  evaluateRareDeathChoreography,
  getBossDeathDurationS,
  getRareDeathDurationS,
  MAX_DEATH_EMISSIVE_STRENGTH,
  RARE_DEATH_VARIANTS,
} from '../../../src/game/view/fx/deathChoreography';

const STEP_S = 1 / 60;

describe('deathChoreography — pure module hygiene & zero-allocation contract', () => {
  test('contains zero three, WebGLRenderer, GLSL, or DOM references', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/game/view/fx/deathChoreography.ts'), 'utf8');
    expect(src).not.toMatch(/from\s+['"]three/);
    expect(src).not.toMatch(
      /WebGLRenderer|ShaderMaterial|RawShaderMaterial|EffectComposer|gl_FragCoord|void\s+main/,
    );
    expect(src).not.toMatch(/\b(window|document|HTMLElement)\b/);
  });

  test('reuses caller-supplied scratch frame with zero object allocations', () => {
    const scratch = createDeathChoreographyFrame();
    const bossOut = evaluateBossDeathChoreography('ochre_sovereign', 0.65, false, scratch);
    expect(bossOut).toBe(scratch);

    const rareOut = evaluateRareDeathChoreography('capacitor_arc_shortout', 0.25, false, scratch);
    expect(rareOut).toBe(scratch);
  });
});

describe('evaluateBossDeathChoreography — all 6 Boss archetypes', () => {
  test('durations span 2.1–2.4 s (within 1.8–2.4 s) and every archetype has a distinct emissiveHex', () => {
    const hexSet = new Set<number>();
    for (const archetype of BOSS_DEATH_ARCHETYPES) {
      const dur = getBossDeathDurationS(archetype);
      expect(dur).toBeGreaterThanOrEqual(1.8);
      expect(dur).toBeLessThanOrEqual(2.4);
      expect(dur).toBeGreaterThanOrEqual(2.1);

      const frame = evaluateBossDeathChoreography(archetype, dur * 0.35, false);
      hexSet.add(frame.emissiveHex);
    }
    expect(hexSet.size).toBe(BOSS_DEATH_ARCHETYPES.length);
  });

  test.each(BOSS_DEATH_ARCHETYPES)(
    '%s runs 4 beats, fires lootEjectNow at beat 3, dissolves ditherReveal 1->0, and keeps emissive <= 0.92',
    (archetype) => {
      const dur = getBossDeathDurationS(archetype);
      const out = createDeathChoreographyFrame();
      const seenPhases: DeathChoreographyPhase[] = [];
      let lootEjectFrames = 0;
      let maxEmissive = 0;
      let maxShockwave = 0;
      let maxJitter = 0;
      let prevDissolve = 1;
      let prevStain = 0;

      for (let t = 0; t <= dur + 0.1; t += STEP_S) {
        const frame = evaluateBossDeathChoreography(archetype, t, false, out);
        if (seenPhases[seenPhases.length - 1] !== frame.phase) {
          seenPhases.push(frame.phase);
        }

        expect(frame.emissiveStrength).toBeGreaterThanOrEqual(0);
        expect(frame.emissiveStrength).toBeLessThanOrEqual(MAX_DEATH_EMISSIVE_STRENGTH);
        expect(frame.emissiveStrength).toBeLessThanOrEqual(0.92);
        maxEmissive = Math.max(maxEmissive, frame.emissiveStrength);
        maxShockwave = Math.max(maxShockwave, frame.shockwaveRadius);
        maxJitter = Math.max(maxJitter, Math.abs(frame.jitterX), Math.abs(frame.jitterZ));

        expect(frame.scaleX).toBeGreaterThan(0);
        expect(frame.scaleY).toBeGreaterThan(0);
        expect(frame.scaleZ).toBeGreaterThan(0);

        expect(frame.stainRadius).toBeGreaterThanOrEqual(prevStain - 1e-9);
        prevStain = frame.stainRadius;

        if (frame.lootEjectNow) {
          expect(frame.phase).toBe('collapse');
          lootEjectFrames += 1;
        }

        if (frame.phase === 'lock' || frame.phase === 'overload' || frame.phase === 'collapse') {
          expect(frame.ditherReveal).toBe(1);
          expect(frame.foleyCue).toEqual(expect.any(String));
        } else if (frame.phase === 'dissolve') {
          expect(frame.ditherReveal).toBeLessThanOrEqual(prevDissolve + 1e-9);
          expect(frame.ditherReveal).toBeGreaterThanOrEqual(0);
          prevDissolve = frame.ditherReveal;
          expect(frame.foleyCue).toEqual(expect.any(String));
        } else {
          expect(frame.ditherReveal).toBe(0);
          expect(frame.emissiveStrength).toBe(0);
          expect(frame.shockwaveRadius).toBe(0);
          expect(frame.foleyCue).toBeNull();
        }
      }

      expect(seenPhases).toEqual(['lock', 'overload', 'collapse', 'dissolve', 'done']);
      expect(lootEjectFrames).toBeGreaterThanOrEqual(1);
      expect(maxEmissive).toBeGreaterThan(0.5);
      expect(maxShockwave).toBeGreaterThan(3);
      expect(maxJitter).toBeGreaterThan(0.01);
      expect(prevDissolve).toBeLessThan(0.2);
    },
  );

  test('reducedMotion: true zeroes jitterX and jitterZ across all 6 Boss archetypes while preserving dissolve & loot', () => {
    const out = createDeathChoreographyFrame();
    for (const archetype of BOSS_DEATH_ARCHETYPES) {
      const dur = getBossDeathDurationS(archetype);
      let sawLootEject = false;
      for (let t = 0; t <= dur + 0.05; t += STEP_S) {
        evaluateBossDeathChoreography(archetype, t, true, out);
        expect(out.jitterX).toBe(0);
        expect(out.jitterZ).toBe(0);
        expect(out.emissiveStrength).toBeLessThanOrEqual(0.92);
        if (out.lootEjectNow) sawLootEject = true;
      }
      expect(sawLootEject).toBe(true);
      expect(out.phase).toBe('done');
      expect(out.ditherReveal).toBe(0);
    }
  });

  test('is deterministic and clamps invalid/negative/overflow elapsedS inputs', () => {
    const a = evaluateBossDeathChoreography('pale_sovereign', 1.12, false, createDeathChoreographyFrame());
    const b = evaluateBossDeathChoreography('pale_sovereign', 1.12, false, createDeathChoreographyFrame());
    expect(a).toEqual(b);

    const neg = evaluateBossDeathChoreography('ink_colossus', -1, false, createDeathChoreographyFrame());
    expect(neg.phase).toBe('lock');
    expect(neg.progress).toBe(0);
    expect(neg.ditherReveal).toBe(1);

    const nan = evaluateBossDeathChoreography(
      'ink_colossus',
      Number.NaN,
      false,
      createDeathChoreographyFrame(),
    );
    expect(nan.phase).toBe('lock');
    expect(nan.progress).toBe(0);

    const done = evaluateBossDeathChoreography('ink_colossus', 99, false, createDeathChoreographyFrame());
    expect(done.phase).toBe('done');
    expect(done.progress).toBe(1);
    expect(done.ditherReveal).toBe(0);
    expect(done.lootEjectNow).toBe(false);
  });
});

describe('evaluateRareDeathChoreography — all 4 Rare variants', () => {
  test('durations span 0.50–0.70 s (within 0.45–0.75 s) with distinct emissive palettes', () => {
    const hexSet = new Set<number>();
    for (const variant of RARE_DEATH_VARIANTS) {
      const dur = getRareDeathDurationS(variant);
      expect(dur).toBeGreaterThanOrEqual(0.45);
      expect(dur).toBeLessThanOrEqual(0.75);
      expect(dur).toBeGreaterThanOrEqual(0.5);
      expect(dur).toBeLessThanOrEqual(0.7);

      const frame = evaluateRareDeathChoreography(variant, dur * 0.3, false);
      hexSet.add(frame.emissiveHex);
    }
    expect(hexSet.size).toBe(RARE_DEATH_VARIANTS.length);
  });

  test.each(RARE_DEATH_VARIANTS)(
    '%s completes 4 beats, fires lootEjectNow cleanly, dissolves ditherReveal 1->0, and keeps emissive <= 0.92',
    (variant) => {
      const dur = getRareDeathDurationS(variant);
      const out = createDeathChoreographyFrame();
      const seenPhases: DeathChoreographyPhase[] = [];
      let lootEjectFrames = 0;
      let maxJitter = 0;
      let prevDissolve = 1;

      for (let t = 0; t <= dur + 0.05; t += STEP_S) {
        evaluateRareDeathChoreography(variant, t, false, out);
        if (seenPhases[seenPhases.length - 1] !== out.phase) {
          seenPhases.push(out.phase);
        }

        expect(out.emissiveStrength).toBeGreaterThanOrEqual(0);
        expect(out.emissiveStrength).toBeLessThanOrEqual(0.92);
        maxJitter = Math.max(maxJitter, Math.abs(out.jitterX), Math.abs(out.jitterZ));

        if (out.lootEjectNow) {
          expect(out.phase).toBe('collapse');
          lootEjectFrames += 1;
        }

        if (out.phase === 'dissolve') {
          expect(out.ditherReveal).toBeLessThanOrEqual(prevDissolve + 1e-9);
          expect(out.ditherReveal).toBeGreaterThanOrEqual(0);
          prevDissolve = out.ditherReveal;
        } else if (out.phase === 'done') {
          expect(out.ditherReveal).toBe(0);
          expect(out.foleyCue).toBeNull();
        } else {
          expect(out.ditherReveal).toBe(1);
          expect(out.foleyCue).toEqual(expect.any(String));
        }
      }

      expect(seenPhases).toEqual(['lock', 'overload', 'collapse', 'dissolve', 'done']);
      expect(lootEjectFrames).toBeGreaterThanOrEqual(1);
      expect(maxJitter).toBeGreaterThan(0.01);
      expect(prevDissolve).toBeLessThan(0.35);
    },
  );

  test('tailors distinct silhouettes per Rare variant and zeroes jitter under reducedMotion: true', () => {
    const scanline = evaluateRareDeathChoreography(
      'sheared_scanline_collapse',
      getRareDeathDurationS('sheared_scanline_collapse') * 0.65,
      true,
    );
    const filigree = evaluateRareDeathChoreography(
      'filigree_ink_unravel',
      getRareDeathDurationS('filigree_ink_unravel') * 0.65,
      true,
    );
    const capacitor = evaluateRareDeathChoreography(
      'capacitor_arc_shortout',
      getRareDeathDurationS('capacitor_arc_shortout') * 0.65,
      true,
    );
    const slag = evaluateRareDeathChoreography(
      'thermal_slag_meltdown',
      getRareDeathDurationS('thermal_slag_meltdown') * 0.65,
      true,
    );

    // Scanline shears horizontally wider than filigree unravels
    expect(scanline.scaleX).toBeGreaterThan(filigree.scaleX);
    // Thermal slag leaves a wider floor stain than capacitor arc shortout
    expect(slag.stainRadius).toBeGreaterThan(capacitor.stainRadius);
    // Capacitor shortout emits wider shockwave than filigree unravel
    expect(capacitor.shockwaveRadius).toBeGreaterThan(filigree.shockwaveRadius);

    // Reduced motion zeroes jitter across the entire timeline for every variant
    const out = createDeathChoreographyFrame();
    for (const variant of RARE_DEATH_VARIANTS) {
      const dur = getRareDeathDurationS(variant);
      for (let t = 0; t <= dur + 0.03; t += STEP_S) {
        evaluateRareDeathChoreography(variant, t, true, out);
        expect(out.jitterX).toBe(0);
        expect(out.jitterZ).toBe(0);
      }
    }
  });
});
