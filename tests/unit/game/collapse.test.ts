import { describe, expect, test } from 'vitest';
import { COLLAPSE_AUDIO, collapseAudioTargets } from '../../../src/engine/audio/collapse';
import {
  COLLAPSE,
  type CollapseStart,
  collapseAt,
  collapseLength,
  createCollapse,
} from '../../../src/game/collapse';

const START: CollapseStart = {
  from: { x: 30, y: 17, z: 40 },
  target: { x: 17.5, y: 0.9, z: 26 },
  fov: 46,
  far: 220,
};
const at = (t: number, reduced = false) => collapseAt(t, START, reduced);

describe('Collapse timeline', () => {
  test('Pullback: the camera climbs straight up over the player for twelve seconds', () => {
    const a = at(0);
    const b = at(COLLAPSE.pullbackEnd);
    expect(a.phase).toBe('pullback');
    expect(a.camera?.y).toBeCloseTo(START.from.y, 5);
    expect(b.camera?.y).toBeCloseTo(START.from.y + COLLAPSE.rise, 5);
    // Almost directly above the target at the top.
    const off = Math.hypot((b.camera?.x ?? 0) - START.target.x, (b.camera?.z ?? 0) - START.target.z);
    expect(off).toBeLessThan(0.5);
    expect(b.camera?.far ?? 0).toBeGreaterThan(START.from.y + COLLAPSE.rise);
    for (let t = 0; t < COLLAPSE.pullbackEnd; t += 0.5)
      expect(at(t + 0.5).camera?.y ?? 0).toBeGreaterThanOrEqual(at(t).camera?.y ?? 0);
  });

  test('FOV inversion: the angle widens from the play view to 175 degrees by 25 s', () => {
    expect(at(COLLAPSE.pullbackEnd).camera?.fov).toBeCloseTo(START.fov, 5);
    expect(at(18).phase).toBe('inversion');
    expect(at(18).camera?.fov ?? 0).toBeGreaterThan(START.fov);
    expect(at(24.99).camera?.fov ?? 0).toBeGreaterThan(170);
    expect(at(24.99).camera?.fov ?? 0).toBeLessThanOrEqual(175);
  });

  test('Corridor and grading: split grows 0.002 to 0.45, exposure climbs to white-out', () => {
    expect(at(0).post.split).toBeCloseTo(0.002, 6);
    expect(at(47.999).post.split).toBeCloseTo(0.45, 2);
    expect(at(30).phase).toBe('corridor');
    expect(at(30).post.corridor).toBe(1);
    expect(at(10).post.corridor).toBe(0);
    expect(at(30).post.exposure).toBe(1);
    expect(at(47.999).post.exposure).toBeGreaterThan(11.9);
    expect(at(47.999).post.prism).toBeGreaterThan(0.99);
    for (let t = 0; t < 47; t += 1) expect(at(t + 1).post.split).toBeGreaterThan(at(t).post.split);
  });

  test('The snap: at 48 s every pass ends on one frame and a cyan line shrinks to a dot', () => {
    const before = at(47.99);
    const snap = at(COLLAPSE.cut);
    expect(before.post.black).toBe(0);
    expect(snap.phase).toBe('line');
    expect(snap.post).toMatchObject({ on: true, black: 1, corridor: 0, prism: 0, exposure: 1, line: 0.5 });
    expect(at(48.25).post.line).toBeLessThan(0.5);
    expect(at(48.25).post.line).toBeGreaterThan(0);
    expect(at(48.55).post.line).toBe(0);
    expect(at(48.6).post.line).toBe(-1);
    expect(snap.audio.cut).toBe(true);
    expect(before.audio.cut).toBe(false);
    expect(snap.hud).toBe('black');
    expect(before.hud).toBe('cursor');
  });

  test('Black hold: eleven seconds of black, then the title', () => {
    const end = COLLAPSE.lineEnd + COLLAPSE.blackHold;
    expect(collapseLength(false)).toBeCloseTo(end, 6);
    expect(at(COLLAPSE.lineEnd).phase).toBe('black');
    expect(at(end - 0.01)).toMatchObject({ phase: 'black', hud: 'black' });
    expect(at(end)).toMatchObject({ phase: 'done', hud: 'done' });
  });

  test('Reduced motion: a shortened plain fade, no camera move and no lens effects', () => {
    const mid = at(1.5, true);
    expect(mid.phase).toBe('fade');
    expect(mid.camera).toBeNull();
    expect(mid.post.on).toBe(false);
    expect(mid.fade).toBeCloseTo(0.5, 5);
    expect(at(COLLAPSE.reducedFade, true)).toMatchObject({ phase: 'black', fade: 1 });
    expect(collapseLength(true)).toBeLessThan(collapseLength(false));
    expect(at(collapseLength(true), true).phase).toBe('done');
  });

  test('The clock is stepped time: seek and advance agree and never run past the end', () => {
    const a = createCollapse();
    const b = createCollapse();
    expect(a.advance(1)).toBeNull();
    a.start(START, false);
    b.start(START, false);
    for (let i = 0; i < 600; i++) a.advance(1 / 60);
    b.seek(10);
    expect(a.frame?.t).toBeCloseTo(10, 6);
    expect(a.frame?.camera?.y ?? 0).toBeCloseTo(b.frame?.camera?.y ?? 1, 6);
    a.advance(1000);
    expect(a.frame?.phase).toBe('done');
    expect(a.frame?.t).toBe(collapseLength(false));
    a.reset();
    expect(a.active).toBe(false);
  });
});

describe('Collapse audio', () => {
  test('Low-pass sweeps down to a 28 Hz rumble and the sine sweeps 180 Hz to 14,200 Hz', () => {
    const rest = collapseAudioTargets(null);
    expect(rest).toMatchObject({ lowpassHz: COLLAPSE_AUDIO.openHz, rumble: 0, sine: 0, cut: 1 });
    const early = collapseAudioTargets({ t: 0, cut: false, reduced: false });
    const low = collapseAudioTargets({ t: 45, cut: false, reduced: false });
    expect(early.lowpassHz).toBeCloseTo(20000, 0);
    expect(low.lowpassHz).toBeCloseTo(28, 3);
    expect(low.rumble).toBeGreaterThan(0);
    expect(collapseAudioTargets({ t: 12, cut: false, reduced: false }).sineHz).toBeCloseTo(180, 3);
    expect(collapseAudioTargets({ t: 47.99, cut: false, reduced: false }).sineHz).toBeGreaterThan(14000);
  });

  test('The cut hard-mutes every channel', () => {
    expect(collapseAudioTargets({ t: 48, cut: true, reduced: false })).toMatchObject({
      cut: 0,
      world: 0,
      rumble: 0,
      sine: 0,
    });
  });

  test('Reduced motion fades the world without sweeps', () => {
    const g = collapseAudioTargets({ t: 1.5, cut: false, reduced: true });
    expect(g).toMatchObject({ rumble: 0, sine: 0, cut: 1 });
    expect(g.world).toBeCloseTo(0.5, 5);
  });
});
