/** What scripts/motion-strip.mjs plays: who, doing what, for how many steps of 1/60 s. */
import { readFile } from 'node:fs/promises';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { figureScale } from '../../src/game/view/actors/actorState';
import { HOUND_STYLE } from '../../src/game/view/actors/anim-table';
import { animateDeath, animateEnemy, type EnemyAnimInput } from '../../src/game/view/actors/animate';
import { BossMotion, type BossSigns } from '../../src/game/view/actors/bossMotion';
import { type BossArchetypeId, bossSpecForTileset } from '../../src/game/view/actors/bossSpecs';
import { BossWeight } from '../../src/game/view/actors/bossWeight';
import { SMALLER_BOSSES, smallerOf } from '../../src/game/view/actors/bossWeight/smaller';
import { CharacterRig } from '../../src/game/view/actors/character';
import { HOUND_GAIT } from '../../src/game/view/actors/gait';
import { heroGeometry } from '../../src/game/view/actors/heroFile';
import { DRAWN_BONES } from '../../src/game/view/actors/heroStance';
import { Reactions } from '../../src/game/view/actors/reactions';
import { layered } from '../../src/game/view/actors/reactions/wiring';
import { prepareRig } from '../../src/game/view/actors/rig';
import type { StanceRole } from '../../src/game/view/actors/stance/table';
import { PLAYER_WEAPONS } from '../../src/game/view/actors/weapons';
import type { WeaponClass } from '../../src/sim/items';
import { BOSS_ATTACKS, ENEMY_STATS } from '../../src/sim/tuning';
import type { EnemyAnim } from '../../src/sim/world/traits';
import { type Hold, heroPuppet } from '../../tests/unit/fixtures/heroPuppet';
import { FROM, HARD, LIGHT, reactor } from '../../tests/unit/fixtures/reactionPuppet';
import { flierTakes } from './fliers';
import { type Bodies, rigid, skinned } from './raster';

interface Shot {
  readonly bodies: () => Bodies;
  readonly x: number;
  readonly z: number;
}
export interface Take {
  readonly steps: number;
  readonly make: () => Promise<(step: number) => Shot>;
  readonly metres?: number;
  readonly turn?: number;
  readonly high?: number;
  /** First and last moment of the strip. */
  readonly strip?: readonly [number, number];
}

const file = async (path: string) =>
  new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(new Uint8Array(await readFile(`public/assets/${path}`)).buffer, '');
const meshOf = (scene: THREE.Object3D) => {
  let found: THREE.Mesh | null = null;
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
  });
  return found as unknown as THREE.Mesh;
};

/** K-04 with what is held down at each step. */
const hero =
  (weapon: WeaponClass, keys: (i: number) => Hold, state?: (i: number) => 'hit' | 'dead' | undefined) =>
  async () => {
    const p = await heroPuppet(weapon);
    const body = heroGeometry(meshOf((await file('characters/hero/k04.glb')).scene).geometry);
    const at = DRAWN_BONES.map((name) => p.hero.i(name));
    const arm = PLAYER_WEAPONS[weapon]();
    return (i: number): Shot => {
      const now = state?.(i);
      if (now) p.enter(now);
      p.step(keys(i));
      const bodies = () => [
        skinned(
          body,
          at.map((b) =>
            new THREE.Matrix4().multiplyMatrices(
              (p.hero.bones[b] as THREE.Bone).matrixWorld,
              p.hero.skeleton.boneInverses[b] as THREE.Matrix4,
            ),
          ),
        ),
        rigid(arm, p.hero.slotR.matrixWorld),
      ];
      return { bodies, ...p.pos };
    };
  };

type Act = readonly [from: number, state: EnemyAnim, speed?: number, attack?: number];
/** The rigid parts of a body from its file, on the bones of a rig. */
async function parts(kit: string, rig: CharacterRig) {
  const { scene } = await file(`enemies/crowd/${kit}.glb`);
  const all: { g: THREE.BufferGeometry; bone: THREE.Object3D; local: THREE.Matrix4 }[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const { bone, local } = mesh.userData as { bone: string; local: number[] };
    const plain = (s: string) => s.toLowerCase().replaceAll('.', '');
    const node = rig.bones.find((b) => plain(b.name) === plain(bone));
    if (node) all.push({ g: mesh.geometry, bone: node, local: new THREE.Matrix4().fromArray(local) });
  });
  return () =>
    all.map(({ g, bone, local }) => rigid(g, new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, local)));
}

/** A minor enemy on two legs. `blow` at a step: a hit it survives, or the one that kills it. */
const enemy =
  (
    role: StanceRole,
    kit: string,
    acts: readonly Act[],
    blows: Readonly<Record<number, 'light' | 'hard' | 'kill'>> = {},
  ) =>
  async () => {
    const { p, r } = await reactor(role, { seed: 0.3, kit });
    const show = await parts(kit, p.rig);
    let z = 0;
    let died = -1;
    return (i: number): Shot => {
      const act = [...acts].reverse().find(([from]) => from <= i) as Act;
      const blow = blows[i];
      if (blow === 'kill') {
        died = i;
        r.killed({ ...HARD, ...FROM.front }, 0, z, 0, 'halberd', (_x, _z, _dx, _dz, far) => far);
      } else if (blow) r.struck({ ...(blow === 'hard' ? HARD : LIGHT), ...FROM.front }, 0, 'halberd');
      if (died < 0) {
        z += (act[2] ?? 0) / 60;
        p.play(act[1], 1, { speed: act[2] ?? 0, attack: act[3] ?? 0, steps: i - act[0] });
        r.follow(act[1], true, 100);
      } else {
        p.rig.root.position.set(0, 0, 0);
        p.rig.root.rotation.y = 0;
        r.dead(i - died);
        r.place(p.rig.root);
        p.die(1);
      }
      const { root } = p.rig;
      const at = died < 0 ? { x: 0, z: 0 } : { x: root.position.x, z: root.position.z };
      root.position.set(at.x, root.position.y, at.z + z);
      root.updateMatrixWorld(true);
      const shot = { bodies: show, x: 0, z };
      return shot;
    };
  };

/** A hound, on its own clips. */
const hound =
  (acts: readonly Act[], body = 'void_fracture_hound') =>
  async () => {
    const [{ scene }, own] = await Promise.all([
      file('characters/rig_medium.glb'),
      file('characters/anim_hound.glb'),
    ]);
    const rig = new CharacterRig(
      prepareRig({ scene, clips: own.animations, height: 2.17 } as never, 'runner'),
    );
    const { height, size } = { height: 1.7, size: 1 };
    rig.root.scale.setScalar(figureScale('runner', size));
    const reacts = new Reactions(rig, 'runner', 0.3, false, () => false);
    rig.afterUpdate = layered(rig, null, reacts);
    const show = await parts(body, rig);
    const s: EnemyAnimInput = {
      kind: 'runner',
      state: 'chase',
      steps: 0,
      awake: true,
      speed: 0,
      attack: 0,
      windup: 0,
      staggerSteps: 20,
      seed: 0.3,
      figureHeight: height,
      time: 0,
      gait: HOUND_GAIT,
      style: HOUND_STYLE,
    };
    const mem = { asleepClip: 'Hound_Asleep', wasAsleep: false, wakeT0: -1 };
    let z = 0;
    return (i: number): Shot => {
      const act = [...acts].reverse().find(([from]) => from <= i) as Act;
      s.state = act[1];
      s.steps = i - act[0];
      s.speed = act[2] ?? 0;
      s.time = i / 60;
      // The lunge covers its reach in the active steps.
      z += s.state === 'strike' ? 3.6 / 8 / 60 : s.speed / 60;
      if (s.state === 'dead') animateDeath(rig, s.steps, s.seed, HOUND_STYLE);
      else rig.speedNow = animateEnemy(rig, s, mem);
      rig.root.position.set(0, 0, z);
      rig.update(1 / 60, 1);
      rig.root.updateMatrixWorld(true);
      return { bodies: show, x: 0, z };
    };
  };

const boss =
  (name: BossArchetypeId, signs: (i: number) => Partial<BossSigns> & { yaw?: number }, smaller = '') =>
  async () => {
    const { scene, animations } = await file(`bosses/${name}.glb`);
    const box = new THREE.Box3().setFromObject(scene);
    const tall = 1.7 * 1.9;
    scene.scale.setScalar(tall / (box.max.y - box.min.y));
    const motion = new BossMotion(scene, animations, tall * 0.47);
    motion.weight = BossWeight.of(scene, name, scene, () => false);
    const own = smallerOf(undefined, smaller);
    if (own) motion.weight?.becomes(own);
    const rest = {
      state: 'idle',
      steps: 0,
      speed: 0,
      attack: 0,
      windup: 0,
      shifted: -1,
      cast: null,
      dead: -1,
    } as const;
    let z = 0;
    return (i: number): Shot => {
      const now = { ...rest, ...signs(i) };
      z += now.speed / 60;
      scene.position.z = z;
      scene.rotation.y = now.yaw ?? 0;
      motion.follow(now);
      motion.update(1 / 60);
      scene.updateMatrixWorld(true);
      const bodies = () => {
        const all: { points: Float32Array; index: ArrayLike<number> }[] = [];
        scene.traverse((o) => {
          const m = o as THREE.SkinnedMesh;
          if (!m.isMesh) return;
          const p = m.geometry.getAttribute('position');
          const points = new Float32Array(p.count * 3);
          const v = new THREE.Vector3();
          for (let k = 0; k < p.count; k++)
            m.getVertexPosition(k, v)
              .applyMatrix4(m.matrixWorld)
              .toArray(points, k * 3);
          all.push({ points, index: m.geometry.index?.array ?? [] });
        });
        return all;
      };
      return { bodies, x: 0, z };
    };
  };

const run = { z: 1 };
const attacks = (role: StanceRole, n = 0): Act[] => {
  const { windup, active, recover } = ENEMY_STATS[role];
  return [
    [0, 'chase', 0],
    [20, 'windup', 0, n],
    [20 + windup, 'strike', 0, n],
    [20 + windup + active, 'recover', 0, n],
    [20 + windup + active + recover, 'chase', 0],
  ];
};
const swing = (weapon: WeaponClass): Take => ({
  steps: 130,
  strip: [8, 74],
  metres: 3.2,
  make: hero(weapon, (i) => ({ attack: i > 8 && i < 100 })),
});
const minor = (role: StanceRole, kit: string, as: string = role): Record<string, Take> => ({
  [`${as}-walk`]: {
    steps: 120,
    strip: [40, 84],
    make: enemy(role, kit, [[0, 'chase', ENEMY_STATS[role].speed * 0.55]]),
  },
  [`${as}-run`]: {
    steps: 120,
    strip: [40, 76],
    make: enemy(role, kit, [[0, 'chase', ENEMY_STATS[role].speed]]),
  },
  [`${as}-idle`]: { steps: 240, make: enemy(role, kit, [[0, 'chase', 0]]) },
  [`${as}-attack`]: { steps: 100, strip: [18, 84], make: enemy(role, kit, attacks(role)) },
  [`${as}-attack2`]: { steps: 100, strip: [18, 84], make: enemy(role, kit, attacks(role, 1)) },
  [`${as}-hit`]: {
    steps: 100,
    strip: [18, 62],
    make: enemy(role, kit, [[0, 'chase', 0]], { 20: 'light', 55: 'hard' }),
  },
  [`${as}-death`]: {
    steps: 110,
    strip: [8, 74],
    metres: 3.6,
    make: enemy(role, kit, [[0, 'chase', 0]], { 10: 'kill' }),
  },
});

const BOSSES = [
  'boss_01_ochre_sovereign',
  'boss_02_cobalt_leviathan',
  'boss_03_chrome_dreadnought',
  'boss_04_ink_colossus',
  'boss_05_masked_wraith',
  'boss_06_pale_sovereign',
] as const;
/** A blow of a boss from step 15 on. */
const bossBlow = (attack: 0 | 1 | 2) => (i: number) => {
  const { windup, active, recover } = BOSS_ATTACKS[attack];
  const at = i - 15;
  if (at < 0) return {};
  if (at < windup) return { state: 'windup', steps: at, attack } as const;
  if (at < windup + active) return { state: 'strike', steps: at - windup, attack } as const;
  if (at < windup + active + recover)
    return { state: 'recover', steps: at - windup - active, attack } as const;
  return {};
};
const bossTakes = (name: BossArchetypeId, i: number): Record<string, Take> => ({
  [`boss${i + 1}-walk`]: {
    steps: 120,
    strip: [40, 100],
    metres: 5,
    make: boss(name, () => ({ state: 'chase', speed: 2.2 })),
  },
  [`boss${i + 1}-idle`]: { steps: 330, strip: [0, 319], metres: 5, make: boss(name, () => ({})) },
  [`boss${i + 1}-turn`]: {
    steps: 110,
    strip: [8, 74],
    metres: 5,
    make: boss(name, (n) => ({ yaw: Math.min(1, Math.max(0, n - 10) / 40) * 2.2 })),
  },
  [`boss${i + 1}-sweep`]: { steps: 120, strip: [15, 103], metres: 5, make: boss(name, bossBlow(0)) },
  [`boss${i + 1}-slam`]: { steps: 120, strip: [15, 103], metres: 5, make: boss(name, bossBlow(1)) },
  [`boss${i + 1}-summon`]: { steps: 120, strip: [15, 103], metres: 5, make: boss(name, bossBlow(2)) },
});

export const TAKES: Readonly<Record<string, Take>> = {
  'hero-idle': { steps: 240, make: hero('halberd', () => ({})) },
  'hero-run': { steps: 120, strip: [48, 92], make: hero('halberd', () => run) },
  'hero-start-stop': {
    steps: 150,
    strip: [18, 84],
    metres: 3.2,
    make: hero('halberd', (i) => (i >= 20 && i < 60 ? run : {})),
  },
  'hero-turn': {
    steps: 150,
    strip: [36, 80],
    metres: 3.2,
    make: hero('halberd', (i) => (i < 40 ? run : i < 80 ? { z: -1 } : i < 120 ? { x: 1 } : {})),
  },
  'hero-dash': {
    steps: 110,
    strip: [18, 62],
    metres: 4,
    make: hero('halberd', (i) => ({ ...(i < 80 ? run : {}), dodge: i === 24 })),
  },
  'hero-dash-stand': {
    steps: 80,
    strip: [8, 52],
    metres: 4,
    make: hero('halberd', (i) => ({ dodge: i === 12 })),
  },
  'hero-hit': {
    steps: 60,
    strip: [8, 40],
    make: hero(
      'halberd',
      () => ({}),
      (i) => (i === 10 ? 'hit' : undefined),
    ),
  },
  'hero-death': {
    steps: 130,
    strip: [8, 100],
    metres: 3.6,
    make: hero(
      'halberd',
      () => ({}),
      (i) => (i === 10 ? 'dead' : undefined),
    ),
  },
  'hero-halberd': swing('halberd'),
  'hero-baton': swing('baton'),
  'hero-shotgun': swing('shotgun'),
  'hero-rifle': swing('rifle'),
  'hero-run-baton': { steps: 120, strip: [48, 92], make: hero('baton', () => run) },
  'hero-run-shotgun': { steps: 120, strip: [48, 92], make: hero('shotgun', () => run) },
  'hero-run-rifle': { steps: 120, strip: [48, 92], make: hero('rifle', () => run) },
  ...minor('standin', 'noir_standin'),
  ...minor('standin', 'foundry_hand', 'hand'),
  ...minor('standin', 'gallery_usher', 'usher'),
  ...flierTakes,
  ...minor('runner', 'noir_runner'),
  ...minor('enforcer', 'noir_enforcer'),
  ...minor('heretic', 'noir_heretic'),
  'hound-run': { steps: 120, strip: [40, 84], make: hound([[0, 'chase', 5.4]]) },
  'hound-walk': { steps: 120, strip: [40, 84], make: hound([[0, 'chase', 1.2]]) },
  'hound-attack': {
    steps: 110,
    strip: [18, 84],
    metres: 4,
    make: hound([
      [0, 'chase', 0],
      [20, 'windup'],
      [50, 'strike'],
      [58, 'recover'],
      [82, 'chase', 0],
    ]),
  },
  'hound-ferro-run': {
    steps: 120,
    strip: [40, 84],
    make: hound([[0, 'chase', 5.4]], 'ferrofluid_hound'),
  },
  'hound-hit-death': {
    steps: 130,
    strip: [18, 100],
    metres: 3.2,
    make: hound([
      [0, 'chase', 0],
      [20, 'stagger'],
      [44, 'chase', 0],
      [60, 'dead'],
    ]),
  },
  ...Object.assign({}, ...BOSSES.map(bossTakes)),
  ...Object.fromEntries(
    SMALLER_BOSSES.map((id) => [
      `smaller-${id}`,
      {
        steps: 380,
        strip: [30, 360],
        metres: 5,
        make: boss(id === 'amber_manifold' ? BOSSES[1] : bossSpecForTileset(id).id, () => ({}), id),
      } satisfies Take,
    ]),
  ),
  'boss-death': {
    steps: 130,
    strip: [0, 120],
    metres: 5,
    make: boss('boss_01_ochre_sovereign', (i) => ({ dead: i })),
  },
};
