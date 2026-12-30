/** Builds one figure of the review sheet from the same code that draws it in the game. */
import * as THREE from 'three/webgpu';
import { loadCharacter } from '../../../engine/assets/loader';
import { HUB_CREW_CAST, type HubCrewId } from '../../../sim/npc/crewCast';
import { figureScale } from '../actors/actorState';
import { createBossFigure } from '../actors/bossFigure';
import { loadBossModel } from '../actors/bossModels';
import type { BossSigns } from '../actors/bossMotion';
import { CharacterRig } from '../actors/character';
import { addChassisBatches, attachSciFiChassis, type SciFiChassis } from '../actors/enemyMesh';
import { FigureBatches } from '../actors/figureBatches';
import { playGait } from '../actors/gait';
import { createHubNpcView, loadHubCrew } from '../actors/hubNpcView';
import { EnemyKits, type KitBody } from '../actors/kits';
import { KIT_LOOK } from '../actors/kits/look';
import { isLean } from '../actors/kits/table';
import { leanCharacter } from '../actors/leanRig';
import { createPersonMaterial } from '../actors/people/personSurface';
import { prepareRig } from '../actors/rig';
import { isStanceRole, Stance } from '../actors/stance';
import { tempoOf } from '../actors/stance/tempo';
import { ENEMY_MESH, PLAYER_HEIGHT } from '../actors/tuning';
import { OperatorFigure } from '../level/stations/operatorFigure';
import { loadHubOperatorTemplate } from '../level/stations/operatorModel';
import type { HubOperatorGlbId } from '../level/stations/stationModels';
import { type FootSample, footSlide } from './footSlide';
import type { ReviewModel } from './registry';
import { stanceSigns } from './stanceSigns';

/** What the figure does: moving at its speed in the game, or one clip. */
export type Act = 'move' | (string & {});

export interface ReviewFigure {
  readonly root: THREE.Object3D;
  /** The move first, then every required clip. */
  readonly acts: readonly Act[];
  readonly missing: readonly string[];
  play(act: Act): void;
  update(dt: number): void;
  /** Longest slide of a planted foot in metres at the speed of the game, null without feet. */
  slide(): number | null;
  dispose(): void;
}

type Leg = { readonly node: THREE.Object3D; readonly foot: THREE.Vector3 };
const SAMPLE = 1 / 120;
const SECONDS = 2;
/** Walking pace of the crew, in m/s. */
const WALK = 1.1;

/** Centre of the lowest three centimetres of some points. */
function sole(points: readonly THREE.Vector3[]): THREE.Vector3 {
  const low = Math.min(...points.map((p) => p.y));
  const near = points.filter((p) => p.y < low + 0.03);
  return near.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(near.length);
}

/** The drawn end of each leg, hung on the bone that carries it. */
function drawnLegs(chassis: SciFiChassis, batches: FigureBatches): Leg[] {
  return ['l', 'r'].flatMap((side) => {
    for (const bone of ['foot', 'lowerleg', 'upperleg']) {
      const parts = chassis.parts.filter(
        (p) => p.node.name.toLowerCase().replaceAll('.', '') === bone + side,
      );
      const node = parts[0]?.node;
      if (!node) continue;
      const points = parts.flatMap((p) => {
        const at = new THREE.Matrix4().copy(node.matrixWorld);
        if (p.local) at.multiply(p.local);
        const shape = batches.shape(p.key)?.getAttribute('position');
        return Array.from({ length: shape?.count ?? 0 }, (_, i) =>
          new THREE.Vector3().fromBufferAttribute(shape as THREE.BufferAttribute, i).applyMatrix4(at),
        );
      });
      return [{ node, foot: node.worldToLocal(sole(points)) }];
    }
    return [];
  });
}

function bossLegs(root: THREE.Object3D): Leg[] {
  return ['Leg_L', 'Leg_R'].flatMap((name) => {
    const node = root.getObjectByName(name);
    if (!node) return [];
    const points: THREE.Vector3[] = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      const bone = o.skeleton.bones.indexOf(node as THREE.Bone);
      const index = o.geometry.getAttribute('skinIndex');
      const weight = o.geometry.getAttribute('skinWeight');
      for (let i = 0; i < index.count; i++)
        for (let k = 0; k < 4; k++)
          if (index.getComponent(i, k) === bone && weight.getComponent(i, k) > 0.5)
            points.push(o.localToWorld(o.getVertexPosition(i, new THREE.Vector3())));
    });
    return points.length ? [{ node, foot: node.worldToLocal(sole(points)) }] : [];
  });
}

function measure(
  figure: { root: THREE.Object3D; update(dt: number): void },
  legs: readonly Leg[],
  m: ReviewModel,
) {
  if (legs.length === 0 || m.speed === 0) return null;
  const at = new THREE.Vector3();
  const samples: FootSample[][] = legs.map(() => []);
  // The fade into the gait is over before the first sample.
  for (let t = 0; t < 0.5; t += SAMPLE) figure.update(SAMPLE);
  for (let i = 0; i < SECONDS / SAMPLE; i++) {
    figure.update(SAMPLE);
    figure.root.updateMatrixWorld(true);
    legs.forEach((leg, k) => {
      at.copy(leg.foot).applyMatrix4(leg.node.matrixWorld);
      samples[k]?.push({ y: at.y, z: at.z });
    });
  }
  return Math.max(...samples.map((s) => footSlide(s, m.speed, SAMPLE, m.height)));
}

const CALM: BossSigns = {
  state: 'chase',
  steps: 0,
  speed: 0,
  attack: 0,
  windup: 0,
  shifted: -1,
  cast: null,
  dead: -1,
};

/** Signs of the simulation that show `act`, `steps` after it began. */
function bossSigns(act: Act, steps: number, speed: number): BossSigns {
  switch (act) {
    case 'Idle':
      return CALM;
    case 'Attack':
      if (steps < 60) return { ...CALM, state: 'windup', steps, windup: 60 };
      if (steps < 70) return { ...CALM, state: 'strike', steps: steps - 60 };
      return { ...CALM, state: 'recover', steps: steps - 70 };
    case 'Hit_A':
      return { ...CALM, shifted: steps };
    case 'Death_A':
      return { ...CALM, dead: steps };
    case 'Run':
      return { ...CALM, speed: speed * 2.5 };
    default:
      return { ...CALM, speed };
  }
}

async function operator(model: ReviewModel): Promise<ReviewFigure> {
  const id = model.id as HubOperatorGlbId;
  const template = await loadHubOperatorTemplate(id);
  if (!template) throw new Error(`${id} did not load`);
  const look = createPersonMaterial(undefined, 'apart', template.skin);
  const operator = new OperatorFigure(template, 0, 0, look);
  let time = 0;
  let act: Act = 'work';
  return {
    root: operator.root,
    acts: ['work', 'idle', 'stand'],
    missing: [],
    play(next) {
      act = next;
    },
    update(dt) {
      time += dt;
      if (act === 'stand') operator.stand();
      else operator.play(time, act === 'work' ? 1 : 0);
    },
    slide: () => null,
    // The template belongs to the cache of the outposts.
    dispose() {
      operator.dispose();
      look.dispose();
    },
  };
}

/** One of the walking crew, from the view that draws all of them. The walk stays on its spot. */
async function crewMember(look: HubCrewId): Promise<ReviewFigure> {
  await loadHubCrew();
  const root = new THREE.Group();
  const view = createHubNpcView(root);
  const npcId = HUB_CREW_CAST.find((c) => c.look === look)?.npcId ?? look;
  let act: Act = 'walk';
  let z = 0;
  return {
    root,
    acts: ['walk', 'idle'],
    missing: [],
    play(next) {
      act = next;
    },
    update(dt) {
      const walks = act === 'walk';
      if (walks) z += WALK * dt;
      view.sync(
        [{ id: npcId, x: 0, z, yaw: 0, state: walks ? 'patrol' : 'idle_console', braced: false }],
        null,
        dt,
      );
      view.group.position.z = -view.getSlot(npcId).root.position.z;
    },
    slide: () => null,
    dispose() {
      view.dispose();
    },
  };
}

export async function createReviewFigure(model: ReviewModel): Promise<ReviewFigure> {
  const { body } = model;
  if (body.type === 'operator') return operator(model);
  if (body.type === 'crew') return crewMember(body.look);
  const mesh =
    body.type === 'chassis'
      ? body.mesh
      : body.type === 'boss'
        ? 'enforcer'
        : ENEMY_MESH[body.kind === 'drone' ? 'runner' : body.kind];
  const stock = prepareRig(await loadCharacter(mesh, 'core'), mesh);
  const lean = body.type === 'chassis' || (body.type === 'kit' && isLean(body.id));
  const merged = lean ? leanCharacter(stock) : stock;
  const rig = new CharacterRig(merged);
  const scale = figureScale(mesh, model.height / PLAYER_HEIGHT);
  rig.root.scale.setScalar(body.type === 'boss' ? 1 : scale);
  rig.root.updateMatrixWorld(true);
  const batches = new FigureBatches();
  const root = new THREE.Group();
  root.add(rig.root, batches.group);

  const cleanup: (() => void)[] = [];
  let chassis: SciFiChassis | null = null;
  let kit: KitBody | null = null;
  let legs: Leg[] = [];
  let showBoss: ((act: Act, steps: number) => void) | null = null;
  if (body.type === 'chassis') {
    const plain = addChassisBatches(batches, 1);
    plain.wear(KIT_LOOK);
    cleanup.push(plain.dispose);
    chassis = attachSciFiChassis(rig, body.kind, KIT_LOOK);
  } else if (body.type === 'kit') {
    const kits = new EnemyKits(
      batches,
      1,
      (clips) => {
        for (const c of clips) merged.clips.set(c.name, c);
      },
      body.compact,
    );
    cleanup.push(() => kits.dispose());
    await kits.prepare(body.zone);
    kit = kits.attach(rig, body.id, 0);
    if (!kit) throw new Error(`${model.id} did not load`);
    chassis = kit;
  } else {
    const template = await loadBossModel(body.spec);
    if (!template) throw new Error(`${model.id} did not load`);
    rig.root.scale.setScalar(model.height / body.spec.targetHeight);
    const boss = createBossFigure(template, rig, 1, false);
    cleanup.push(() => boss.dispose());
    if (boss.motion.weight) boss.motion.weight.floorRuns = model.speed;
    showBoss = (act, steps) => boss.motion.follow(bossSigns(act, steps, model.speed));
  }
  const role = body.type === 'kit' || body.type === 'chassis' ? body.kind : null;
  const bodyId = body.type === 'kit' ? body.id : null;
  const stance =
    lean && isStanceRole(role) && !kit?.flies
      ? new Stance(rig, role, 0, kit?.heavy, undefined, tempoOf(bodyId), bodyId)
      : null;
  if (stance) {
    stance.unit = scale;
    rig.afterUpdate = (dt) => stance.update(dt, 1);
  }
  root.updateMatrixWorld(true);
  if (chassis && !(kit && model.gait === null)) legs = drawnLegs(chassis, batches);
  if (body.type === 'boss') legs = bossLegs(rig.root);

  const missing = body.type === 'boss' ? [] : model.clips.filter((c) => !rig.has(c));
  let act: Act = 'move';
  let time = 0;
  const figure = {
    root,
    acts: ['move', ...model.clips],
    missing,
    play(next: Act) {
      act = next;
      time = 0;
      if (showBoss) return;
      if (next !== 'move') rig.play(next, 0.18, 1, false, true);
      else if (model.gait) playGait(rig, model.gait, model.speed, model.height);
      else rig.play('Idle', 0.18);
    },
    update(dt: number) {
      time += dt;
      showBoss?.(act, time * 60);
      if (stance && isStanceRole(role)) stance.follow(stanceSigns(role, act, time * 60, model.speed), 0, 0);
      rig.update(dt);
      kit?.animate(time, 'live');
      root.updateMatrixWorld(true);
      if (!chassis) return;
      batches.begin();
      batches.pushFigure(chassis.parts, 0, 0);
      batches.end();
    },
    slide() {
      figure.play('move');
      return measure(figure, legs, model);
    },
    dispose() {
      chassis?.dispose();
      for (const f of cleanup) f();
      rig.dispose();
      batches.dispose();
      root.removeFromParent();
    },
  };
  figure.play('move');
  return figure;
}
