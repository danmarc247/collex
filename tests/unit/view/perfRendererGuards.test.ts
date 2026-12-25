/**
 * Regression guards for Wave 1B 3D renderer, TSL shader, GPU upload, draw-call, and animation
 * optimizations (P0.1-P0.5, P1.1-P1.3, P1.5-P1.8, P2.1-P2.4).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import type { SurfaceMaps } from '../../../src/engine/assets/loader';
import { gameBus } from '../../../src/engine/bus';
import { QUALITY } from '../../../src/engine/quality';
import { createCameraRig } from '../../../src/game/camera';
import { FigureBatches, type FigurePart } from '../../../src/game/view/actors/figureBatches';
import { cloneMerged, type MergedCharacter } from '../../../src/game/view/actors/rig';
import { prunableCrowdBoneNames, rigClips, unusedCrowdLeaves } from '../../../src/game/view/actors/rigClips';
import { DECAL, DecalBatch, decalSpec } from '../../../src/game/view/fx/decals';
import {
  CANVAS_H,
  CANVAS_W,
  type NumericGlyphBank,
  rasterNumericLabel,
} from '../../../src/game/view/fx/labelRaster';
import { applyDitherReveal } from '../../../src/game/view/level/ditherReveal';
import { createFoundryHazardView } from '../../../src/game/view/level/foundryHazardView';
import { createGlowDecals } from '../../../src/game/view/level/lights/glowDecals';
import { TILESETS } from '../../../src/game/view/level/tilesets';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { buildSplitWallChunks } from '../../../src/game/view/level/walls/wallGeometry';
import { createWallCapMaterial, createWallMaterial } from '../../../src/game/view/level/walls/wallMaterial';
import { createWalls } from '../../../src/game/view/level/walls/wallView';
import { BodyBlobs } from '../../../src/game/view/wallVisibility/bodyBlobs';
import { isBehindWall, isColumnCovered } from '../../../src/game/view/wallVisibility/sight';
import { hexToWorld } from '../../../src/sim/core';
import { buildLevel, type Level, Tile } from '../../../src/sim/level';
import { createAct2FoundryHazardState } from '../../../src/sim/systems/act2FoundryHazards';
import type { Sim } from '../../../src/sim/world/sim';
import { Run } from '../../../src/sim/world/traits';

const src = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

function dummyMaps(): SurfaceMaps {
  const mk = () => {
    const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
    t.needsUpdate = true;
    return t;
  };
  return { color: mk(), normal: mk(), orm: mk(), tile: 2 };
}

function miniLevel(tiles: number[], w: number, h: number): Level {
  return {
    v: 1,
    theme: 'tenement',
    seed: 7,
    depth: 0,
    w,
    h,
    tiles,
    surface: tiles.map((t) => (t === Tile.FLOOR ? 1 : 0)),
    rooms: [],
    links: [],
    props: [],
    lights: [
      {
        kind: 'tube',
        x: 2,
        y: 2.5,
        z: 2,
        color: 0x18e0d0,
        intensity: 1.5,
        radius: 4,
        flicker: 'steady',
        rot: 0,
      },
      {
        kind: 'sodium',
        x: 90,
        y: 3.5,
        z: 90,
        color: 0xffb347,
        intensity: 1.5,
        radius: 5,
        flicker: 'steady',
        rot: 0,
      },
    ],
    spawns: [],
    stations: [],
    start: { x: 1, z: 1 },
    exit: { x: 2, z: 2 },
  };
}

describe('P0.1 — Wall ceiling cap split', () => {
  test('buildSplitWallChunks produces position-only capGeometry and separate PBR sideGeometry', () => {
    const tiles = [
      Tile.VOID,
      Tile.WALL,
      Tile.VOID,
      Tile.WALL,
      Tile.FLOOR,
      Tile.WALL,
      Tile.VOID,
      Tile.WALL,
      Tile.VOID,
    ];
    const level = miniLevel(tiles, 3, 3);
    const chunks = buildSplitWallChunks(level, TILESETS.corroded_noir);
    expect(chunks).toHaveLength(1);
    const chunk = chunks[0];
    expect(chunk?.sideGeometry).not.toBeNull();
    expect(chunk?.capGeometry).not.toBeNull();

    // Ceiling cap carries ONLY position + index (zero normal/uv/aExpose bloat).
    expect(Object.keys(chunk?.capGeometry?.attributes ?? {})).toEqual(['position']);
    expect(chunk?.capGeometry?.getAttribute('position').count).toBe(8 * 6);

    // Sides carry full PBR attributes and zero upward normals.
    const sideNrm = chunk?.sideGeometry?.getAttribute('normal');
    expect(sideNrm).toBeDefined();
    if (sideNrm) {
      for (let i = 0; i < sideNrm.count; i++) expect(sideNrm.getY(i)).toBe(0);
    }

    chunk?.sideGeometry?.dispose();
    chunk?.capGeometry?.dispose();
  });

  test('createWalls splits unlit cap mesh (receiveShadow=false) from PBR side mesh and drops isTop from wallMaterial', () => {
    const tiles = [
      Tile.WALL,
      Tile.WALL,
      Tile.WALL,
      Tile.WALL,
      Tile.FLOOR,
      Tile.WALL,
      Tile.WALL,
      Tile.WALL,
      Tile.WALL,
    ];
    const level = miniLevel(tiles, 3, 3);
    const maps = dummyMaps();
    const walls = createWalls(level, maps, true, TILESETS.corroded_noir);
    try {
      const cap = walls.meshes.find((m) => m.name.startsWith('walls-cap-'));
      const side = walls.meshes.find((m) => m.name.startsWith('walls-side-'));
      expect(cap).toBeDefined();
      expect(side).toBeDefined();
      expect(cap?.material).toBeInstanceOf(THREE.MeshBasicNodeMaterial);
      expect((cap?.material as THREE.MeshBasicNodeMaterial | undefined)?.fog).toBe(false);
      expect(cap?.receiveShadow).toBe(false);
      expect(cap?.castShadow).toBe(true);
      expect(side?.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(side?.receiveShadow).toBe(true);
      expect(walls.materials).toHaveLength(2);

      const capMat = createWallCapMaterial(TILESETS.white_void);
      expect(capMat.fog).toBe(false);
      expect(capMat.depthWrite).toBe(true);
      capMat.dispose();

      const wallMat = createWallMaterial(maps, true, TILESETS.corroded_noir);
      wallMat.dispose();
    } finally {
      walls.dispose();
      maps.color.dispose();
      maps.normal.dispose();
      maps.orm.dispose();
    }

    const wallMatSrc = src('src/game/view/level/walls/wallMaterial.ts');
    expect(wallMatSrc).not.toMatch(/\bisTop\b|\bisSide\b|\bnormalLocal\b/);
  });
});

describe('P0.2 — TSL noise deduplication & glowDecals culling', () => {
  test('tslTextures deduplicates clouds and rust noise evaluations', () => {
    const code = src('src/engine/materials/tslTextures.ts');
    const concreteBlock = code.slice(
      code.indexOf('export function createWetConcreteWearNode'),
      code.indexOf('export function createBrushedMetalWearNode'),
    );
    expect(concreteBlock).toContain('tslClouds(');
    expect(concreteBlock).not.toContain('tslClouds.opacity(');

    const metalBlock = code.slice(
      code.indexOf('export function createBrushedMetalWearNode'),
      code.indexOf('export function createOilSlickGrimeNode'),
    );
    expect(metalBlock).toMatch(/tslRust\s*\.opacity\(/);
    expect(metalBlock).not.toContain('tslRust(');
  });

  test('glowDecals reuses poolFloor in wetAt and frustum-culls off-screen lights', () => {
    const code = src('src/game/view/level/lights/glowDecals.ts');
    expect(code).toContain('wetAt(poolFloor)');

    const level = miniLevel(new Array<number>(16).fill(Tile.FLOOR), 4, 4);
    const mask = new THREE.DataTexture(new Uint8Array(16 * 4), 4, 4);
    const uniforms = createLevelUniforms();
    const glow = createGlowDecals(level, mask, uniforms, true);
    try {
      const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 60);
      camera.position.set(2, 12, 12);
      camera.lookAt(2, 0, 2);
      camera.updateMatrixWorld();
      const proj = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const frustum = new THREE.Frustum().setFromProjectionMatrix(proj);

      glow.update(new Float32Array([1, 1]), new Float32Array([0, 0]), frustum, camera.position);
      const poolMesh = glow.meshes[0] as THREE.Mesh;
      const streakMesh = glow.meshes[1] as THREE.Mesh;
      // Only light 0 at (2, 2) is in view; light 1 at (90, 90) is culled.
      expect(poolMesh.geometry.drawRange.count).toBe(6);
      expect(poolMesh.visible).toBe(true);
      expect(streakMesh.geometry.drawRange.count).toBe(6);
      expect(streakMesh.visible).toBe(true);

      // Move camera far away: both lights culled -> drawRange=0 (leaves mesh.visible untouched for callers).
      camera.position.set(-200, 12, -200);
      camera.lookAt(-200, 0, -210);
      camera.updateMatrixWorld();
      proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(proj);
      glow.update(new Float32Array([1, 1]), new Float32Array([0, 0]), frustum, camera.position);
      expect(poolMesh.geometry.drawRange.count).toBe(0);
      expect(streakMesh.geometry.drawRange.count).toBe(0);
    } finally {
      glow.dispose();
      mask.dispose();
    }
  });
});

describe('P0.3 — Numeric glyph stamp compositor & WorldTextLayer cache guards', () => {
  test('rasterNumericLabel composites hit/hurt/crit directly into RGBA without Canvas2D or getImageData', () => {
    const makeStamp = (w: number) => ({
      advance: w,
      left: 0,
      top: 40,
      width: w,
      height: 30,
      stroke: new Uint8Array(w * 30).fill(255),
      fill: new Uint8Array(w * 30).fill(255),
    });
    const num = new Map(Array.from('-0123456789', (ch) => [ch, makeStamp(20)] as const));
    const crit = new Map(
      ['CRIT ', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '!'].map(
        (tok) => [tok, makeStamp(tok === 'CRIT ' ? 80 : 22)] as const,
      ),
    );
    const bank: NumericGlyphBank = { num, crit };
    const rgba = new Uint8Array(CANVAS_W * CANVAS_H * 4);

    expect(rasterNumericLabel(rgba, bank, '42', 'hit')).toBe(true);
    expect(rgba.some((v, i) => i % 4 === 3 && v === 255)).toBe(true);

    expect(rasterNumericLabel(rgba, bank, '-17', 'hurt')).toBe(true);
    // Hurt fill color is #FF2442.
    let sawHurt = false;
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i] === 0xff && rgba[i + 1] === 0x24 && rgba[i + 2] === 0x42 && rgba[i + 3] === 255) {
        sawHurt = true;
        break;
      }
    }
    expect(sawHurt).toBe(true);

    expect(rasterNumericLabel(rgba, bank, 'CRIT 99!', 'crit')).toBe(true);
    // Crit pill border #FF2442 and fill #FFB347 both present.
    let sawCritFill = false;
    let sawCritBorder = false;
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i] === 0xff && rgba[i + 1] === 0xb3 && rgba[i + 2] === 0x47) sawCritFill = true;
      if (rgba[i] === 0xff && rgba[i + 1] === 0x24 && rgba[i + 2] === 0x42) sawCritBorder = true;
    }
    expect(sawCritFill).toBe(true);
    expect(sawCritBorder).toBe(true);

    // Non-numeric strings or accented labels gracefully fall back to Canvas2D.
    expect(rasterNumericLabel(rgba, bank, 'Δ 42', 'hit')).toBe(false);
    expect(rasterNumericLabel(rgba, bank, 'ELITE DOWN', 'event')).toBe(false);
  });

  test('WorldTextLayer uses LRU slice reuse and bounded addUpdateRange uploads', () => {
    const code = src('src/game/view/fx/worldText.ts');
    expect(code).toContain('lastUsed');
    expect(code).toContain('this.centers.clearUpdateRanges()');
    expect(code).toContain('this.sizes.clearUpdateRanges()');
  });
});

describe('P0.4 — Crowd rigClips bind-pose stripping, leaf pruning, and matrix culling', () => {
  test('rigClips strips constant bind-pose .position tracks when stripBindPositions is true', () => {
    const hips = new THREE.Bone();
    hips.name = 'hips';
    hips.position.set(0, 0.9, 0);
    const arm = new THREE.Bone();
    arm.name = 'upperarml';
    arm.position.set(0.2, 0.4, 0);

    const staticArmPos = new THREE.VectorKeyframeTrack(
      'upperarml.position',
      [0, 1],
      [0.2, 0.4, 0, 0.2, 0.4, 0],
    );
    const movingHipsPos = new THREE.VectorKeyframeTrack('hips.position', [0, 1], [0, 0.9, 0, 0, 1.05, 0]);
    const clip = new THREE.AnimationClip('Run', 1, [staticArmPos, movingHipsPos]);

    const kept = rigClips([clip], [hips, arm], undefined, false, true).get('Run');
    expect(kept?.tracks.map((t) => t.name)).toEqual(['hips.position']);
  });

  test('unusedCrowdLeaves drops left hand/wrist/socket and toes while preserving right-hand weapon socket and feet', () => {
    const names = [
      'hips',
      'wristl',
      'handl',
      'handslotl',
      'wristr',
      'handr',
      'handslotr',
      'footl',
      'footr',
      'toesl',
      'toesr',
    ];
    const bones = names.map((n) => {
      const b = new THREE.Bone();
      b.name = n;
      return b;
    });
    const omit = unusedCrowdLeaves(bones);
    expect(omit.has('wristl.quaternion')).toBe(true);
    expect(omit.has('handl.quaternion')).toBe(true);
    expect(omit.has('handslotl.position')).toBe(true);
    expect(omit.has('toesl.quaternion')).toBe(true);
    expect(omit.has('toesr.quaternion')).toBe(true);
    expect(omit.has('wristr.quaternion')).toBe(false);
    expect(omit.has('handslotr.position')).toBe(false);
    expect(omit.has('footl.quaternion')).toBe(false);
    expect(omit.has('footr.quaternion')).toBe(false);
  });

  test('cloneMerged detaches prunable IK and leaf subtrees from cloned crowd skeletons', () => {
    const root = new THREE.Group();
    const hips = new THREE.Bone();
    hips.name = 'hips';
    const armL = new THREE.Bone();
    armL.name = 'lowerarml';
    const wristL = new THREE.Bone();
    wristL.name = 'wristl';
    const handL = new THREE.Bone();
    handL.name = 'handl';
    const ikFoot = new THREE.Bone();
    ikFoot.name = 'IK-footl';
    const ikKnee = new THREE.Bone();
    ikKnee.name = 'kneeIKl';
    armL.add(wristL);
    wristL.add(handL);
    hips.add(armL, ikFoot, ikKnee);
    root.add(hips);

    const bones = [hips, armL, wristL, handL, ikFoot, ikKnee];
    const geo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const vCount = geo.getAttribute('position').count;
    const sIdx = new Uint16Array(vCount * 4);
    const sW = new Float32Array(vCount * 4);
    for (let i = 0; i < vCount; i++) sW[i * 4] = 1;
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(sIdx, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sW, 4));
    const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
    mesh.bind(new THREE.Skeleton(bones));
    root.add(mesh);

    const pruneBones = prunableCrowdBoneNames(bones, sIdx, sW, true);
    const merged: MergedCharacter = {
      scene: root,
      geometry: geo,
      map: null,
      clips: new Map(),
      height: 1.8,
      sourceMeshes: 1,
      triangles: 12,
      pruneBones,
    };
    const mat = new THREE.MeshBasicMaterial();
    const cloned = cloneMerged(merged, mat);
    let nodeCount = 0;
    const seen = new Set<string>();
    cloned.root.traverse((o) => {
      nodeCount++;
      if (o.name) seen.add(o.name);
    });
    expect(seen.has('hips')).toBe(true);
    expect(seen.has('lowerarml')).toBe(true);
    expect(seen.has('wristl')).toBe(false);
    expect(seen.has('handl')).toBe(false);
    expect(seen.has('IK-footl')).toBe(false);
    expect(seen.has('kneeIKl')).toBe(false);
    expect(nodeCount).toBe(4); // root, hips, lowerarml, SkinnedMesh
    geo.dispose();
    mat.dispose();
  });

  test('crowdDraw skips unconditional corpse matrix refresh and routes flying kits through 3-node updates', () => {
    const code = src('src/game/view/actors/crowdDraw.ts');
    const drawBlock = code.slice(code.indexOf('function drawFigures'));
    expect(drawBlock).not.toContain('|| a.corpse');
    expect(drawBlock).not.toContain('|| a.rig.acc === 0');
    expect(code).toContain('if (!a.kit?.flies)');
    expect(code).toContain('if (a.kit?.flies)');
  });
});

describe('P0.5 & P1.1 & P1.3 & P1.8 — Shader branching, inline rgbShift, JointedBatch/FigureBatches, and Quarks', () => {
  test('SpriteBatch, DecalBatch, and ailmentSurface use TSL If branching', () => {
    const spritesSrc = src('src/game/view/fx/sprites.ts');
    const decalsSrc = src('src/game/view/fx/decals.ts');
    const ailmentSrc = src('src/game/view/actors/ailmentSurface.ts');

    expect(spritesSrc).toContain('.ElseIf(');
    expect(spritesSrc).not.toContain('function pick(');
    expect(decalsSrc).toContain('.ElseIf(');
    expect(decalsSrc).toContain('If(stripes.greaterThan(0.5)');
    expect(decalsSrc).not.toContain('function pick(');
    expect(ailmentSrc).toContain('If(hasAilment');
  });

  test('look.ts uses inline 3-tap rgbShift on standard tiers without extra convertToTexture RTT', () => {
    const code = src('src/engine/look.ts');
    expect(code).toContain('if (!quality.ao && !quality.dof && !quality.flares)');
    expect(code).toContain('sampleOutAt(baseUV.add(offset))');
  });

  test('JointedBatch caches texel(3) once and FigureBatches caches resolved part handles + shadow prefix', () => {
    const jbSrc = src('src/game/view/actors/jointedBatch.ts');
    expect(jbSrc).toContain('const t3 = texel(3)');
    expect(jbSrc).not.toContain('texel(3).w');

    const batches = new FigureBatches();
    const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const mat = new THREE.MeshBasicNodeMaterial();
    try {
      batches.add({ key: 'wep', geometry: geo, material: mat, capacity: 8, castShadow: true });
      const node = new THREE.Object3D();
      const part: FigurePart = { key: 'wep', node, local: null, color: null };

      batches.begin();
      batches.push(part, true);
      batches.push(part, true);
      batches.push(part, false);
      batches.push(part, false);
      batches.end();

      const mesh = batches.group.getObjectByName('figures_wep') as THREE.InstancedMesh;
      expect(mesh.count).toBe(4);
      // onBeforeShadow caps to the 2 shadow-casting instances, onAfterShadow restores all 4.
      mesh.onBeforeShadow(
        null as never,
        null as never,
        null as never,
        null as never,
        geo,
        mat,
        null as never,
      );
      expect(mesh.count).toBe(2);
      mesh.onAfterShadow(null as never, null as never, null as never, null as never, geo, mat, null as never);
      expect(mesh.count).toBe(4);
      expect(mesh.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 4 * 16 }]);
    } finally {
      batches.dispose();
      geo.dispose();
      mat.dispose();
    }
  });

  test('Fx removes duplicate createQuarksFx and emits combat:burst on gameBus', () => {
    const code = src('src/game/view/fx/index.ts');
    expect(code).not.toContain('createQuarksFx(');
    expect(code).toContain("gameBus.emit('combat:burst'");
    const received: unknown[] = [];
    const off = gameBus.on('combat:burst', (p) => received.push({ ...p }));
    try {
      gameBus.emit('combat:burst', { x: 1, y: 0.7, z: 2, color: 0x18e0d0, count: 10 });
      expect(received).toHaveLength(1);
    } finally {
      off();
    }
  });
});

describe('P1.5, P1.6, P1.7, P2.1, P2.3, P2.4 — Outlines, DitherReveal, Foundry, Camera, HitSquash', () => {
  test('DecalBatch tracks attackCount/attackEnd and BodyBlobs uses bounded updateRanges', () => {
    const decals = new DecalBatch(16, false, 'test');
    const spec = decalSpec();
    try {
      decals.begin();
      spec.stripes = 0;
      decals.push(spec);
      decals.push(spec);
      expect(decals.count).toBe(2);
      expect(decals.attackCount).toBe(0);
      expect(decals.attackEnd).toBe(0);

      spec.stripes = 1;
      spec.shape = DECAL.disk;
      decals.push(spec);
      spec.stripes = 0;
      decals.push(spec);
      expect(decals.count).toBe(4);
      expect(decals.attackCount).toBe(1);
      expect(decals.attackEnd).toBe(3);
    } finally {
      decals.dispose();
    }

    const blobs = new BodyBlobs(new THREE.MeshBasicNodeMaterial(), true);
    const box = new THREE.BoxGeometry(1, 1, 1);
    try {
      blobs.begin();
      blobs.push(box, new THREE.Matrix4(), null);
      blobs.push(box, new THREE.Matrix4(), null);
      blobs.end();
      expect(blobs.mesh.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 32 }]);
    } finally {
      blobs.dispose();
      box.dispose();
    }
  });

  test('isColumnCovered matches exact 3-ray isBehindWall across a generated level', () => {
    const level = buildLevel('tenement', 7, 1, 'corroded_noir');
    const top = 2.6;
    for (let i = 0; i < level.tiles.length; i += 7) {
      if (level.tiles[i] !== Tile.FLOOR) continue;
      const p = hexToWorld(i % level.w, Math.floor(i / level.w));
      const eye = { x: p.x + 7, y: 12, z: p.z + 7 };
      const expected =
        isBehindWall(level, top, eye, p.x, 0.1, p.z) ||
        isBehindWall(level, top, eye, p.x + 0.35, 0.1, p.z - 0.35) ||
        isBehindWall(level, top, eye, p.x - 0.35, 0.1, p.z + 0.35);
      expect(isColumnCovered(level, top, eye, p.x, p.z)).toBe(expected);
    }
  });

  test('ditherReveal restores Early-Z (alphaTest=0) when starting opaque or finishing reveal', () => {
    const instantMat = new THREE.MeshStandardNodeMaterial();
    const instant = applyDitherReveal(instantMat, 1, { solidWhenComplete: true });
    expect(instant.uniform.value).toBe(1);
    expect(instantMat.alphaTest).toBe(0);
    instantMat.dispose();

    const fadeMat = new THREE.MeshStandardNodeMaterial();
    const fade = applyDitherReveal(fadeMat, 0, { solidWhenComplete: true });
    expect(fadeMat.alphaTest).toBe(0.5);
    fade.setReveal(0.5);
    expect(fadeMat.alphaTest).toBe(0.5);
    fade.setReveal(1);
    expect(fade.uniform.value).toBe(1);
    expect(fadeMat.alphaTest).toBe(0);
    fadeMat.dispose();
  });

  test('foundryHazardView batches hazards into <= 10 InstancedMeshes with frustum culling', () => {
    const scene = new THREE.Scene();
    const view = createFoundryHazardView(scene);
    try {
      const instanced: THREE.InstancedMesh[] = [];
      let nonInstancedMeshes = 0;
      view.group.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) instanced.push(o);
        else if (o instanceof THREE.Mesh) nonInstancedMeshes++;
      });
      expect(nonInstancedMeshes).toBe(0);
      expect(instanced.length).toBeGreaterThan(0);
      expect(instanced.length).toBeLessThanOrEqual(10);

      const world = createWorld();
      world.add(Run({ scene: 'foundry', depth: 0 }));
      const sim = {
        level: miniLevel([Tile.FLOOR], 1, 1),
        world,
        nav: { w: 1, h: 1, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
        events: [],
        act2Hazards: createAct2FoundryHazardState({
          zoneId: 'sodium_lightbox',
          seed: 7,
          pools: [
            {
              id: 'p1',
              kind: 'molten_sodium',
              x: 4,
              z: 4,
              baseRadius: 2,
              viscosityCoeff: 0,
              slipCoeff: 0,
              thermalPerStep: 0.3,
              damagePerStep: 0,
            },
          ],
          landmarks: [],
        }),
      } as unknown as Sim;
      const frame = { tick: 1, alpha: 1, time: 0.1, dt: 1 / 60, focus: { x: 4, z: 4 }, azimuth: 0 };
      view.update(sim, [], frame, false, () => true);
      const sodium = view.group.getObjectByName('foundry_pools_sodium') as THREE.InstancedMesh;
      expect(sodium.count).toBe(1);
      expect(sodium.visible).toBe(true);

      // Frustum culls off-screen pools cleanly.
      view.update(sim, [], frame, false, () => false);
      expect(sodium.count).toBe(0);
      expect(sodium.visible).toBe(false);
      world.destroy();
    } finally {
      view.dispose();
    }
  });

  test('camera.ts skips engineRig.setNamedView on follow updates and actorSync drops GSAP hit squash', () => {
    const rig = createCameraRig(16 / 9, { testMode: false });
    try {
      rig.snap(0, 0);
      const spy = vi.spyOn(rig.engineRig, 'setNamedView');
      for (let i = 1; i <= 10; i++) {
        rig.update({ x: i * 0.5, z: i * 0.25 }, null, 1 / 60, i / 60);
      }
      expect(spy).not.toHaveBeenCalled();
      expect(QUALITY.mid.shadowCasters).toBeGreaterThan(0);
    } finally {
      rig.dispose();
    }

    const actorSyncSrc = src('src/game/view/actors/actorSync.ts');
    expect(actorSyncSrc).not.toContain('pulseHitSquash');
    const crowdSrc = src('src/game/view/actors/crowdDraw.ts');
    expect(crowdSrc).toContain('2 ** (-10 * (elapsed / dur))');
  });
});
