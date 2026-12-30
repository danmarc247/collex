/** The weight of the six main bosses: feet, blows, turns, rest and habits, on their real files. openspec: hero-motion. */
import { readFile } from 'node:fs/promises';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { BossMotion, type BossSigns } from '../../../src/game/view/actors/bossMotion';
import type { BossArchetypeId } from '../../../src/game/view/actors/bossSpecs';
import { BossWeight } from '../../../src/game/view/actors/bossWeight';
import { SIZE } from '../../../src/game/view/actors/bossWeight/pose';
import { BOSS_ATTACKS } from '../../../src/sim/tuning';

const BOSSES: readonly BossArchetypeId[] = [
  'boss_01_ochre_sovereign',
  'boss_02_cobalt_leviathan',
  'boss_03_chrome_dreadnought',
  'boss_04_ink_colossus',
  'boss_05_masked_wraith',
  'boss_06_pale_sovereign',
];
const files = new Map<string, Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }>>();
/** From the ankle to the tip and to the heel, in leg lengths. */
const [TIP, HEEL] = [0.15, 0.05];
const STILL: BossSigns = {
  state: 'chase',
  steps: 0,
  speed: 0,
  attack: 0,
  windup: 0,
  shifted: -1,
  cast: null,
  dead: -1,
};

async function boss(id: BossArchetypeId, how: { calm?: boolean } = {}) {
  if (!files.has(id))
    files.set(
      id,
      readFile(`public/assets/bosses/${id}.glb`).then((b) =>
        new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(new Uint8Array(b).buffer, ''),
      ),
    );
  const { scene, animations } = (await files.get(id)) as Awaited<ReturnType<GLTFLoader['parseAsync']>>;
  const body = new THREE.Group();
  const model = scene.clone(true);
  body.add(model);
  const motion = new BossMotion(model, animations, 1.9);
  const weight = BossWeight.of(model, id, body, () => how.calm ?? false) as BossWeight;
  motion.weight = weight;
  const at = (name: string) =>
    (model.getObjectByName(name) as THREE.Object3D).getWorldPosition(new THREE.Vector3());
  const yaw = (name: string) => {
    const v = new THREE.Vector3(0, 0, 1).transformDirection(
      (model.getObjectByName(name) as THREE.Object3D).matrixWorld,
    );
    return (Math.atan2(v.x, v.z) * 180) / Math.PI;
  };
  return {
    body,
    motion,
    at,
    yaw,
    weight,
    feet: weight.footing.feet,
    step(signs: Partial<BossSigns> = {}, count = 1, each?: (i: number) => void) {
      for (let i = 0; i < count; i++) {
        motion.follow({ ...STILL, ...signs });
        motion.update(1 / 60);
        body.updateMatrixWorld(true);
        each?.(i);
      }
    },
  };
}
type Boss = Awaited<ReturnType<typeof boss>>;
/** Plays an attack; `each` gets the steps since the hit. */
const strike = (b: Boss, attack: 0 | 1 | 2, each: (since: number) => void) => {
  const { windup, active, recover } = BOSS_ATTACKS[attack];
  for (let i = 0; i < windup; i++) {
    b.step({ state: 'windup', steps: i, attack });
    each(i - windup);
  }
  for (let i = 0; i < active; i++) {
    b.step({ state: 'strike', steps: i, attack });
    each(i);
  }
  for (let i = 0; i < recover; i++) {
    b.step({ state: 'recover', steps: i, attack });
    each(active + i);
  }
};

describe.each(BOSSES)('%s', (id) => {
  // Scenario: Feet of a boss hold
  it('a foot that carries stays where it is while it walks, turns and strikes, and the shin ends on it', async () => {
    const b = await boss(id);
    const feet = b.feet;
    const from: ({ x: number; z: number } | null)[] = [null, null];
    let slid = 0;
    let loose = 0;
    let steps = 0;
    const watch = () => {
      for (const [i, f] of feet.entries()) {
        if (f.swings) {
          if (from[i]) steps++;
          from[i] = null;
          continue;
        }
        from[i] ??= { x: f.x, z: f.z };
        slid = Math.max(slid, Math.hypot(f.x - (from[i]?.x ?? 0), f.z - (from[i]?.z ?? 0)));
        const shin = (b.body.getObjectByName(`Leg_${i ? 'R' : 'L'}`) as THREE.Object3D).matrixWorld;
        // Foot and shin are one piece: it stands on its tip or on its heel, and that point stays.
        const off = [TIP, -HEEL].map((ahead) => {
          const touches = new THREE.Vector3(0, -(lengths[i] as number), ahead * leg).applyMatrix4(shin);
          return Math.hypot(
            touches.x - f.x - Math.sin(f.yaw) * ahead * leg,
            touches.z - f.z - Math.cos(f.yaw) * ahead * leg,
          );
        });
        loose = Math.max(loose, Math.min(...off));
      }
    };
    // The bones as the file has them: from the knee to the floor.
    const rest = (await files.get(id))?.scene as THREE.Object3D;
    const high = (name: string) => (rest.getObjectByName(name) as THREE.Object3D).position.y;
    const lengths = ['L', 'R'].map((s) => high('Hips') + high(`UpLeg_${s}`) + high(`Leg_${s}`));
    const leg = high('Hips') + high('UpLeg_L');
    b.step({}, 30, watch);
    b.step({ speed: 2.2 }, 120, () => {
      b.body.position.z += 2.2 / 60;
      watch();
    });
    const walked = steps;
    expect(walked).toBeGreaterThanOrEqual(3);
    // It turns on the spot: steps, not a slide.
    b.step({}, 70, (i) => {
      b.body.rotation.y = Math.min(1, i / 40) * 2.2;
      watch();
    });
    expect(steps - walked).toBeGreaterThanOrEqual(3);
    for (const k of [0, 1, 2] as const) strike(b, k, watch);
    expect(slid).toBeLessThan(1e-6);
    expect(loose).toBeLessThan(0.12);
  });

  // Scenario: The blow comes out of the floor
  it('the pelvis goes ahead before the arm, the front foot is down at the hit, then everything stops', async () => {
    const b = await boss(id);
    b.step({}, 60);
    const feet = b.feet;
    const hips = new Map<number, number>();
    const chest = new Map<number, number>();
    let down = true;
    strike(b, 1, (since) => {
      hips.set(since, b.at('Hips').z);
      chest.set(since, b.at('Head').y);
      if (since >= 0 && since < 20) down &&= !feet[0].swings && !feet[1].swings;
    });
    const h = (n: number) => hips.get(n) as number;
    const c = (n: number) => chest.get(n) as number;
    // Back over the rear foot for most of the warning.
    expect(h(-8)).toBeLessThan(h(-34) - 0.1);
    // Half of the way of the pelvis is over before half of the fall of the head.
    const half = (at: (n: number) => number) => {
      const [from, to] = [at(-9), at(12)];
      for (let n = -9; n <= 12; n++) if ((at(n) - from) / (to - from) > 0.5) return n;
      return 99;
    };
    expect(half(h)).toBeLessThan(half(c));
    expect(down).toBe(true);
    // Dead stop: hardly anything moves afterwards, and the way up takes long.
    expect(Math.abs(h(18) - h(12))).toBeLessThan(0.05);
    expect(c(34)).toBeLessThan(c(-34) - 0.25);
    expect(c(55)).toBeGreaterThan(c(20) + 0.2);
  });

  // Scenario: Hips lead a turn
  it('the pelvis turns before the chest, and the head looks ahead', async () => {
    const b = await boss(id);
    b.step({}, 60);
    let behind = 0;
    b.step({}, 12, (i) => {
      b.body.rotation.y = (i / 12) * 0.9;
      b.body.updateMatrixWorld(true);
      behind = Math.max(behind, b.yaw('Hips') - b.yaw('Chest'));
    });
    expect(behind).toBeGreaterThan(8);
  });

  // Scenario: Never quite still
  it('never stands still, unless motion is reduced', async () => {
    const moved = async (calm: boolean) => {
      const b = await boss(id, { calm });
      b.step({}, 90);
      let least = Number.POSITIVE_INFINITY;
      for (let n = 0; n < 8; n++) {
        const before = ['Head', 'ForeArm_L', 'ForeArm_R', 'Hips'].map(b.at);
        b.step({}, 40);
        const after = ['Head', 'ForeArm_L', 'ForeArm_R', 'Hips'].map(b.at);
        least = Math.min(
          least,
          after.reduce((sum, p, i) => sum + p.distanceTo(before[i] as THREE.Vector3), 0),
        );
      }
      return least;
    };
    expect(await moved(false)).toBeGreaterThan(0.02);
    const calm = await boss(id, { calm: true });
    calm.step({}, 120);
    const before = calm.weight.drawn.slice();
    calm.step({}, 60);
    for (let i = 0; i < SIZE; i++) expect(calm.weight.drawn[i]).toBeCloseTo(before[i] as number, 3);
  });
});

// Scenario: Each boss by its own movement
it('no two main bosses move alike while they stand', async () => {
  const courses = await Promise.all(
    BOSSES.map(async (id) => {
      const b = await boss(id);
      b.step({}, 60);
      const rows: number[][] = [];
      b.step({}, 480, (i) => {
        if (i % 8 === 0) rows.push([...b.weight.drawn]);
      });
      const mean = rows[0]?.map((_, k) => rows.reduce((s, r) => s + (r[k] as number), 0) / rows.length) ?? [];
      // How far each number swings, in degrees; lengths count as hundredths of a leg.
      return mean.map(
        (m, k) =>
          Math.sqrt(rows.reduce((s, r) => s + ((r[k] as number) - m) ** 2, 0) / rows.length) *
          (k < 3 ? 100 : 1),
      );
    }),
  );
  for (const [i, a] of courses.entries())
    for (const c of courses.slice(i + 1))
      expect(Math.hypot(...a.map((v, k) => v - (c[k] as number)))).toBeGreaterThan(4);
});
