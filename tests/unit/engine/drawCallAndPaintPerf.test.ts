import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { freezeStaticSubtree } from '../../../src/engine/freezeStatic';
import { QUALITY } from '../../../src/engine/quality';
import { createPropMaterial } from '../../../src/game/view/actors/prop-geo';
import {
  createProvingDummiesRig,
  disposeSharedProvingDummyCache,
  PROVING_DUMMY_SHADOW_RANGE_M,
} from '../../../src/game/view/actors/provingDummies';
import { type ActorLookup, Fx } from '../../../src/game/view/fx';
import { CameraBasis } from '../../../src/game/view/fx/shared';
import {
  createFoundryHubLandmarksRig,
  createHubLandmarksRig,
} from '../../../src/game/view/level/hubLandmarks';
import { createHubTelemetryWall } from '../../../src/game/view/level/hubTelemetryWall';
import { createHubWeaponRackRig } from '../../../src/game/view/level/hubWeaponRack';
import { type BrushStamps, drawSplat, KILL_TINT_BUCKETS } from '../../../src/game/view/level/paint/brushes';
import { frustumOf } from '../../../src/game/view/level/stations/frustumOf';
import { OperatorFigure } from '../../../src/game/view/level/stations/operatorFigure';
import type { OperatorTemplate } from '../../../src/game/view/level/stations/operatorModel';
import { createStations } from '../../../src/game/view/level/stations/stationsView';
import { createSim, destroySim } from '../../../src/sim/create';
import { WEAPON_CLASSES } from '../../../src/sim/items/types';
import { buildHub } from '../../../src/sim/level/hub';
import {
  createProvingBay,
  damageProvingTarget,
  selectProvingMode,
  snapshotProvingBay,
} from '../../../src/sim/systems/provingBay';

afterEach(() => {
  vi.restoreAllMocks();
  disposeSharedProvingDummyCache();
});

function makeMockCtx(): CanvasRenderingContext2D {
  return {
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    arc() {},
    fill() {},
    stroke() {},
    drawImage() {},
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
}

function makeOperatorTemplate(): { template: OperatorTemplate; dispose(): void } {
  const geometry = new THREE.BoxGeometry(0.4, 1.6, 0.3);
  const count = geometry.getAttribute('position').count;
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) skinWeight[i * 4] = 1;
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));

  const joints = [
    { name: 'Spine', parent: -1, at: new THREE.Vector3(0, 0.9, 0) },
    { name: 'Chest', parent: 0, at: new THREE.Vector3(0, 1.2, 0) },
    { name: 'Head', parent: 1, at: new THREE.Vector3(0, 1.55, 0) },
    { name: 'Arm_L', parent: 1, at: new THREE.Vector3(-0.22, 1.35, 0) },
    { name: 'ForeArm_L', parent: 3, at: new THREE.Vector3(-0.25, 1.05, 0) },
    { name: 'Arm_R', parent: 1, at: new THREE.Vector3(0.22, 1.35, 0) },
    { name: 'ForeArm_R', parent: 5, at: new THREE.Vector3(0.25, 1.05, 0) },
  ];
  const arm = (sign: number) => ({
    shoulder: new THREE.Vector3(sign * 0.22, 1.35, 0),
    elbow: new THREE.Vector3(sign * 0.25, 1.05, 0.05),
    hand: new THREE.Vector3(sign * 0.2, 0.9, 0.25),
  });
  const track = new THREE.QuaternionKeyframeTrack(
    'Spine.quaternion',
    [0, 1],
    [0, 0, 0, 1, 0, 0.05, 0, Math.cos(Math.asin(0.05))],
  );
  const idle = new THREE.AnimationClip('idle', 1, [track]);
  const mat = new THREE.MeshStandardNodeMaterial({ color: 0x808080 });

  return {
    template: {
      task: 'type',
      geometry,
      joints,
      arms: { left: arm(-1), right: arm(1) },
      idle,
      sources: [mat],
      material: () => mat.clone(),
    },
    dispose() {
      geometry.dispose();
      mat.dispose();
    },
  };
}

function visibleMeshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const walk = (obj: THREE.Object3D): void => {
    if (!obj.visible) return;
    if ((obj as THREE.Mesh).isMesh) out.push(obj as THREE.Mesh);
    for (const child of obj.children) walk(child);
  };
  walk(root);
  return out;
}

describe('killBrush stamp cache quantization', () => {
  test('reuses cached stamps across 100 kills with <= 3 unique pigment tints per base hex', () => {
    expect(KILL_TINT_BUCKETS).toHaveLength(3);

    const g = makeMockCtx();
    const baseHex = 0xd1123f;
    const darkCoreHex =
      (Math.min(255, Math.round(((baseHex >> 16) & 255) * 0.5)) << 16) |
      (Math.min(255, Math.round(((baseHex >> 8) & 255) * 0.5)) << 8) |
      Math.min(255, Math.round((baseHex & 255) * 0.5));

    const cache = new Map<number, HTMLCanvasElement>();
    let misses = 0;
    let hits = 0;
    const stamps: BrushStamps = {
      get(hex: number) {
        const existing = cache.get(hex);
        if (existing) {
          hits++;
          return existing;
        }
        misses++;
        const stub = { width: 64, height: 64 } as HTMLCanvasElement;
        cache.set(hex, stub);
        return stub;
      },
      dispose() {
        cache.clear();
      },
    };

    for (let i = 0; i < 100; i++) {
      drawSplat(
        g,
        8,
        {
          x: 4 + (i % 17) * 1.37,
          z: 3 + Math.floor(i / 17) * 2.13,
          radius: 1.6 + (i % 5) * 0.15,
          angle: i * 0.41,
          streak: 2.2,
          kill: true,
        },
        baseHex,
        stamps,
      );
    }

    const pigmentHexes = [...cache.keys()].filter((hex) => hex !== darkCoreHex);
    expect(pigmentHexes.length).toBeGreaterThanOrEqual(2);
    expect(pigmentHexes.length).toBeLessThanOrEqual(3);
    expect(misses).toBeLessThanOrEqual(4); // <= 3 pigment buckets + 1 fixed dark core
    expect(hits).toBeGreaterThan(500);
  });

  test('stays well below MAX_STAMP_CACHE across 120 kills spanning 4 palette colors', () => {
    const g = makeMockCtx();
    const palette = [0x18e0d0, 0xd1123f, 0xc8922a, 0xffb347];
    const seen = new Set<number>();
    const stamps: BrushStamps = {
      get(hex: number) {
        seen.add(hex);
        return { width: 64, height: 64 } as HTMLCanvasElement;
      },
      dispose() {},
    };

    for (const hex of palette) {
      for (let i = 0; i < 30; i++) {
        drawSplat(
          g,
          8,
          { x: i * 0.91 + 1.1, z: i * 1.17 + 2.3, radius: 1.8, angle: i * 0.5, streak: 2.4, kill: true },
          hex,
          stamps,
        );
      }
    }

    // At most 4 unique stamps per base hex (3 quantized pigment buckets + 1 dark core) = 16 total.
    expect(seen.size).toBeLessThanOrEqual(palette.length * 4);
  });
});

describe('provingDummies merged draw calls, shadow culling & static freeze', () => {
  test('renders 4 visible meshes and <= 1 shadow caster per active dummy across all presets', () => {
    const parent = new THREE.Group();
    const rig = createProvingDummiesRig(parent);
    const bay = createProvingBay({ seed: 7, initialMode: 'single_standin' });

    // Static root group and child plate meshes are frozen; dynamic groups stay mutable.
    expect(rig.group.matrixAutoUpdate).toBe(false);
    expect(rig.group.matrixWorldAutoUpdate).toBe(false);
    for (const slot of rig.slots) {
      expect(slot.root.userData.dynamicMatrix).toBe(true);
      expect(slot.root.matrixAutoUpdate).toBe(true);
      expect(slot.bodyGroup.userData.dynamicMatrix).toBe(true);
      expect(slot.bodyGroup.matrixAutoUpdate).toBe(true);
      expect(slot.telegraphGroup.userData.dynamicMatrix).toBe(true);
      expect(slot.telegraphGroup.matrixAutoUpdate).toBe(true);

      expect(slot.standardPlates.matrixAutoUpdate).toBe(false);
      expect(slot.standardPlates.matrixWorldAutoUpdate).toBe(false);
      expect(slot.standardBody.matrixAutoUpdate).toBe(false);
      expect(slot.standardBody.matrixWorldAutoUpdate).toBe(false);
      expect(slot.visor.matrixAutoUpdate).toBe(false);
      expect(slot.telegraphRing.matrixAutoUpdate).toBe(false);
    }

    // 1) single_standin: 1 dummy -> 4 visible meshes, 1 shadow caster when within 20 m
    const standinSnap = snapshotProvingBay(bay);
    const target0 = standinSnap.targets[0];
    expect(target0).toBeDefined();
    rig.sync(standinSnap, { x: target0?.x ?? 0, z: target0?.z ?? 0 });

    const standinMeshes = visibleMeshesOf(rig.group);
    expect(standinMeshes).toHaveLength(4);
    expect(standinMeshes.filter((m) => m.castShadow)).toHaveLength(1);

    // Frozen child mesh receives exact propagated world position from slot.root
    const slot0 = rig.slots[0];
    expect(slot0).toBeDefined();
    const bodyWorld = new THREE.Vector3().setFromMatrixPosition(
      (slot0 as NonNullable<typeof slot0>).standardBody.matrixWorld,
    );
    expect(bodyWorld.x).toBeCloseTo(target0?.x ?? 0, 5);
    expect(bodyWorld.z).toBeCloseTo(target0?.z ?? 0, 5);

    // 2) Distance-cull shadow casting when focus is > 20 m away
    rig.sync(standinSnap, {
      x: (target0?.x ?? 0) + PROVING_DUMMY_SHADOW_RANGE_M + 5,
      z: target0?.z ?? 0,
    });
    expect(visibleMeshesOf(rig.group).filter((m) => m.castShadow)).toHaveLength(0);

    // Restore shadow when focus returns within 20 m
    rig.sync(standinSnap, { x: (target0?.x ?? 0) + 5, z: target0?.z ?? 0 });
    expect(visibleMeshesOf(rig.group).filter((m) => m.castShadow)).toHaveLength(1);

    // 3) three_pack_cluster: 3 dummies -> 12 visible meshes (down from 48), 3 shadow casters (down from 39)
    selectProvingMode(bay, 'three_pack_cluster');
    const clusterSnap = snapshotProvingBay(bay);
    rig.sync(clusterSnap, clusterSnap.center);
    const clusterMeshes = visibleMeshesOf(rig.group);
    expect(clusterMeshes).toHaveLength(12);
    expect(clusterMeshes.filter((m) => m.castShadow)).toHaveLength(3);

    // 4) armored_elite: 1 dummy -> 4 visible meshes (down from 19), 1 shadow caster, updated scale in matrixWorld
    selectProvingMode(bay, 'armored_elite');
    const eliteSnap = snapshotProvingBay(bay);
    const eliteId = eliteSnap.targets[0]?.id ?? '';
    damageProvingTarget(bay, eliteId, { amount: 999_999 });
    const defeatedEliteSnap = snapshotProvingBay(bay);
    rig.sync(defeatedEliteSnap, defeatedEliteSnap.center);

    const eliteMeshes = visibleMeshesOf(rig.group);
    expect(eliteMeshes).toHaveLength(4);
    expect(eliteMeshes.filter((m) => m.castShadow)).toHaveLength(1);

    const eliteScale = new THREE.Vector3();
    rig.slots[0]?.eliteBody.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), eliteScale);
    expect(eliteScale.x).toBeCloseTo(1.28, 4);

    rig.dispose();
  });
});

describe('hubWeaponRack, hubTelemetryWall & hubLandmarks static freeze and material optimizations', () => {
  test('hubWeaponRack disables castShadow on tiny silhouettes while keeping frame shadows and freezes subtrees', () => {
    const rig = createHubWeaponRackRig();
    expect(rig.group.matrixAutoUpdate).toBe(false);
    expect(rig.group.matrixWorldAutoUpdate).toBe(false);
    expect(rig.rackGroup.matrixAutoUpdate).toBe(false);
    expect(rig.padGroup.matrixAutoUpdate).toBe(false);

    for (const wc of WEAPON_CLASSES) {
      const slot = rig.slots[wc];
      expect(slot.group.matrixAutoUpdate).toBe(false);
      slot.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) expect(obj.castShadow).toBe(false);
      });
    }

    const rackShadowCasters: THREE.Mesh[] = [];
    rig.rackGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.castShadow) rackShadowCasters.push(obj);
    });
    // Only the 2 merged steel frame meshes cast shadows (not the 10 weapon silhouette meshes).
    expect(rackShadowCasters).toHaveLength(2);

    rig.dispose();
  });

  test('hubTelemetryWall freezes all wall, plaque, and seal matrices', () => {
    const parent = new THREE.Group();
    const wall = createHubTelemetryWall(parent);
    wall.group.traverse((obj) => {
      expect(obj.matrixAutoUpdate).toBe(false);
      expect(obj.matrixWorldAutoUpdate).toBe(false);
    });
    wall.dispose();
  });

  test('hubLandmarks switches ceiling baffles to MeshBasicNodeMaterial and freezes static nodes only', () => {
    const rig1 = createHubLandmarksRig();
    expect(rig1.ceilingBafflesMesh.material).toBeInstanceOf(THREE.MeshBasicNodeMaterial);
    expect(rig1.group.matrixAutoUpdate).toBe(false);
    expect(rig1.conduitsMesh.matrixAutoUpdate).toBe(false);
    expect(rig1.ceilingBafflesMesh.matrixAutoUpdate).toBe(false);
    expect(rig1.dioramaPedestalMesh.matrixAutoUpdate).toBe(false);

    // Spinning/bobbing hologram meshes remain dynamic and animate.
    for (const dyn of [rig1.dioramaHologramMesh, rig1.dioramaWingNodesMesh, rig1.dioramaBossCoreMesh]) {
      expect(dyn.userData.dynamicMatrix).toBe(true);
      expect(dyn.matrixAutoUpdate).toBe(true);
      expect(dyn.matrixWorldAutoUpdate).toBe(true);
    }
    const holoRotBefore = rig1.dioramaHologramMesh.rotation.y;
    rig1.syncDiorama(2, false, 0.5);
    expect(rig1.dioramaHologramMesh.rotation.y).toBeGreaterThan(holoRotBefore);
    rig1.dispose();

    const rig2 = createFoundryHubLandmarksRig();
    expect(rig2.group.matrixAutoUpdate).toBe(false);
    expect(rig2.dioramaPedestalMesh.matrixAutoUpdate).toBe(false);
    for (const dyn of [rig2.dioramaHologramMesh, rig2.dioramaZoneNodesMesh, rig2.dioramaCapstoneCoreMesh]) {
      expect(dyn.userData.dynamicMatrix).toBe(true);
      expect(dyn.matrixAutoUpdate).toBe(true);
      expect(dyn.matrixWorldAutoUpdate).toBe(true);
    }
    const holo2Before = rig2.dioramaHologramMesh.rotation.y;
    rig2.syncDiorama(1, false, 0.5);
    expect(rig2.dioramaHologramMesh.rotation.y).toBeGreaterThan(holo2Before);
    rig2.dispose();
  });
});

describe('operatorFigure shadow culling, shared frustum & stationsView freeze', () => {
  test('disables castShadow when off-screen, restores when on-screen, and stays dynamic under frozen parent', () => {
    const { template, dispose } = makeOperatorTemplate();
    const mat = template.material();
    const place = new THREE.Group();
    place.position.set(10, 0, 10);
    const op = new OperatorFigure(template, 0, 0, mat);
    place.add(op.root);

    // Freezing the static station anchor freezes `place` without freezing operator root, bones, or SkinnedMesh.
    freezeStaticSubtree(place);
    expect(place.matrixAutoUpdate).toBe(false);
    expect(op.root.userData.dynamicMatrix).toBe(true);
    expect(op.root.matrixAutoUpdate).toBe(true);
    expect(op.mesh.matrixAutoUpdate).toBe(true);
    for (const bone of op.bones) {
      expect(bone.userData.dynamicMatrix).toBe(true);
      expect(bone.matrixAutoUpdate).toBe(true);
    }

    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.2, 100);
    const scene = { dt: 1 / 60, player: { x: 100, z: 100 }, camera, reducedMotion: false };

    // On-screen -> castShadow true
    camera.position.set(13, 5, 16);
    camera.lookAt(10, 1, 10);
    camera.updateMatrixWorld(true);
    op.update(1, scene, frustumOf(camera));
    expect(op.mesh.castShadow).toBe(true);

    // Off-screen (camera turns away) -> castShadow false
    camera.lookAt(100, 1, 100);
    camera.updateMatrixWorld(true);
    op.update(2, scene, frustumOf(camera));
    expect(op.mesh.castShadow).toBe(false);

    // Back on-screen -> castShadow restored to true
    camera.lookAt(10, 1, 10);
    camera.updateMatrixWorld(true);
    op.update(3, scene, frustumOf(camera));
    expect(op.mesh.castShadow).toBe(true);

    op.dispose();
    mat.dispose();
    dispose();
  });

  test('stationsView freezes static stations-kit mesh immediately', () => {
    const hub = buildHub(7, 0);
    const gateOnly = { ...hub, stations: hub.stations.filter((s) => s.kind === 'gate') };
    const mat = new THREE.MeshStandardNodeMaterial();
    const part = createStations(gateOnly, mat);
    const kit = part.mesh?.getObjectByName('stations-kit') as THREE.Mesh | undefined;
    expect(kit).toBeInstanceOf(THREE.Mesh);
    expect(kit?.matrixAutoUpdate).toBe(false);
    expect(kit?.matrixWorldAutoUpdate).toBe(false);
    part.dispose();
    mat.dispose();
  });
});

describe('fx/index.ts attack-first decal ordering & static container freeze', () => {
  test('freezes identity fx containers/batches and pushes attack decals before non-attack decals', () => {
    const propMat = createPropMaterial();
    const fx = new Fx(QUALITY.mid, propMat, (t) => createPropMaterial(t));
    const sim = createSim({ seed: 7, scene: 'reference' });
    const cam = new CameraBasis();
    cam.update(new THREE.PerspectiveCamera());
    const look: ActorLookup = {
      position: () => false,
      kind: () => null,
      canStrike: () => true,
      player: { x: 0, z: 0, ok: true },
    };

    try {
      const deathGroup = fx.group.getObjectByName('fx_death_choreography');
      expect(deathGroup).toBeDefined();
      for (const frozen of [
        fx.group,
        fx.decalsAlpha.mesh,
        fx.decalsAdd.mesh,
        fx.spritesAlpha.mesh,
        fx.spritesAdd.mesh,
        fx.projectiles.canisters,
        fx.drops.group,
        fx.lights.group,
        fx.worldText.group,
        fx.sectors.group,
        deathGroup as THREE.Object3D,
      ]) {
        expect(frozen.matrixAutoUpdate, frozen.name).toBe(false);
        expect(frozen.matrixWorldAutoUpdate, frozen.name).toBe(false);
      }
      // Dynamic boss telegraph containers must remain mutable.
      expect(fx.bossTelegraphs.group.matrixAutoUpdate).toBe(true);

      // Emit 2 attack telegraphs (stripes=1) + 4 non-attack propBreak scuffs (stripes=0).
      fx.onEvents(
        [
          { type: 'propBreak', kind: 'crate', x: 1, z: 1 },
          { type: 'propBreak', kind: 'crate', x: 2, z: 1 },
          { type: 'propBreak', kind: 'crate', x: 3, z: 1 },
          { type: 'propBreak', kind: 'crate', x: 4, z: 1 },
          {
            type: 'telegraph',
            entity: 10,
            kind: 'standin',
            x: 5,
            z: 5,
            angle: 0,
            arc: 1.2,
            range: 3,
            steps: 60,
          },
          {
            type: 'telegraph',
            entity: 11,
            kind: 'standin',
            x: 6,
            z: 5,
            angle: 0,
            arc: 1.2,
            range: 3,
            steps: 60,
          },
        ],
        1.0,
        look,
      );
      fx.update(sim, 1, 1.1, 1 / 60, cam);

      expect(fx.decalsAlpha.attackCount).toBe(2);
      expect(fx.decalsAlpha.count).toBeGreaterThan(2);
      // Attack decals occupy [0..attackCount) before non-attack scuffs/marks -> zero non-attack overdraw!
      expect(fx.decalsAlpha.attackEnd).toBe(fx.decalsAlpha.attackCount);
    } finally {
      fx.dispose();
      propMat.dispose();
      destroySim(sim);
    }
  });
});
