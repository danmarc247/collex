/**
 * The abstract neon pictures of a Zone: screens on the walls and the sign of the gate. The housings of all screens
 * are one drawing, their glass another, their light on the floor a third; the sign adds two while it is in sight. Light walls print the same motif (lightWallView.ts).
 */
import { attribute, float, positionWorld, smoothstep, varying, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import { createAdditiveMaterial } from '../../../../engine/materials';
import type { Level } from '../../../../sim/level';
import type { Sim } from '../../../../sim/world/sim';
import { inked } from '../../ink/hatch';
import type { ViewContext } from '../../types';
import type { AirPart } from '../air/shafts';
import { sampleFloorMask } from '../floor/floorMask';
import { ZONE_PALETTES } from '../harmony/zonePalettes';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { keepClear } from '../litter/keepClear';
import type { ZoneTileset } from '../litter/litterTable.data';
import { fieldSurface } from '../props/fieldSurface';
import { serviceSites } from '../serviceDrops';
import type { TilesetId } from '../tilesets';
import { TIER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { buildHousings, matrixOf } from './housing';
import { gateSign, type PicturePlace, PLACES, placeScreens } from './places';
import { createGlass } from './surface';
import { pictureHues, pictureRow } from './table.data';

/** Light on the floor before a screen: metres into the room, metres wider than the glass, and strength. */
const SPILL = { reach: 2.6, extra: 0.8, strength: 0.1 } as const;

/** One pane per place. `aAt` counts in heights of a screen, so that a line is as thick on the sign of a gate. */
function buildPanes(places: readonly PicturePlace[], zone: ZoneTileset): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const v = new THREE.Vector3();
  places.forEach((place, k) => {
    // Neighbouring readers show different sections of the same survey or microfilm.
    // Keep the gate and the first screen on the master drawing.
    const film = zone === 'subdeck_media' || zone === 'cyanotype_vault';
    const dx = film ? ([0, 0.26, -0.22, 0.09][k % 4] ?? 0) : 0;
    const dy = film ? ([0, -0.12, 0.14, 0.22][k % 4] ?? 0) : 0;
    const matrix = matrixOf(place);
    const out = new THREE.Vector3(0, 0, 1).transformDirection(matrix);
    for (const [x, y] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ] as const) {
      v.set(x * place.width, y * place.height, 0).applyMatrix4(matrix);
      position.push(v.x, v.y, v.z);
      normal.push(out.x, out.y, out.z);
      at.push((x * place.width) / PLACES.height + dx, (y * place.height) / PLACES.height + dy);
      uv.push(x + 0.5, y + 0.5);
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((i) => k * 4 + i));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/** A soft pool of the leading hue on the floor. Never a real light, never near the red of a warning. */
function createSpill(places: readonly PicturePlace[], hue: number, level: Level, mask: THREE.DataTexture) {
  const batch = new QuadBatch(places.length, [
    { name: 'aFrom', size: 4 },
    { name: 'aWide', size: 1 },
  ]);
  places.forEach((p, i) => {
    batch.set('aFrom', i, p.x, p.z, Math.sin(p.yaw), Math.cos(p.yaw));
    batch.set('aWide', i, p.width + SPILL.extra);
  });
  const corner = cornerAttr();
  const from = attribute('aFrom', 'vec4');
  const across = corner.x.mul(attribute('aWide', 'float'));
  const into = corner.y.mul(SPILL.reach);
  const m = createAdditiveMaterial('neon-pictures-light');
  m.positionNode = vec3(
    from.x.add(from.w.mul(across)).add(from.z.mul(into)),
    0.026,
    from.y.sub(from.z.mul(across)).add(from.w.mul(into)),
  );
  const at = varying(vec2(corner.x.mul(2), corner.y));
  const c = new THREE.Color(hue);
  m.colorNode = vec3(c.r, c.g, c.b)
    .mul(SPILL.strength)
    .mul(float(1).sub(at.y).pow(2))
    // It starts softly at the foot of the wall and ends where the floor does.
    .mul(smoothstep(0, 0.22, at.y))
    .mul(sampleFloorMask(mask, level, positionWorld.xz).r)
    .mul(smoothstep(0, 0.6, at.x.abs().oneMinus()));
  return { batch, material: m, mesh: quadMesh(batch, m, 'neon-pictures-light') };
}

/** Everything of a level, or nothing: outposts have their film, and the lowest two quality levels go without. */
export function createNeonPictures(
  { camera, quality }: Pick<ViewContext, 'camera' | 'quality'>,
  sim: Sim,
  u: LevelUniforms,
  id: TilesetId,
  mask: THREE.DataTexture,
): AirPart[] {
  if (!TIER[quality.tier].detail || !pictureRow(id)) return [];
  const zone = id as ZoneTileset;
  const { level } = sim;
  const palette = ZONE_PALETTES[zone];
  const screens = placeScreens(level, keepClear(sim), serviceSites(level));
  const sign = gateSign(level);
  if (!sign && screens.length === 0) return [];

  const steel = fieldSurface('neon-picture-housing', palette);
  inked(steel);
  const glass = createGlass(zone, u);
  const mesh = new THREE.Group();
  mesh.name = 'neon-pictures-all';
  const owned: THREE.BufferGeometry[] = [];
  const hang = (parent: THREE.Object3D, set: readonly PicturePlace[]) => {
    if (set.length === 0) return null;
    const batch = buildHousings(set, palette);
    const housings = new THREE.Mesh(batch.geometry, steel);
    housings.name = 'neon-pictures-housing';
    housings.receiveShadow = true;
    const panes = new THREE.Mesh(buildPanes(set, zone), glass);
    panes.name = 'neon-pictures';
    owned.push(housings.geometry, panes.geometry);
    for (const m of [housings, panes]) {
      m.matrixAutoUpdate = false;
      parent.add(m);
    }
    return { batch, meshes: [housings, panes] };
  };
  const wall = hang(mesh, screens);
  const gate = new THREE.Group();
  gate.name = 'neon-pictures-gate';
  if (sign) {
    hang(gate, [sign]);
    for (const o of [gate, ...gate.children]) o.userData.dynamicMatrix = true;
    gate.matrixAutoUpdate = false;
    mesh.add(gate);
  }
  const spill =
    palette.pale || screens.length === 0 ? null : createSpill(screens, pictureHues(zone)[0], level, mask);
  if (spill) mesh.add(spill.mesh);
  freezeStaticSubtree(mesh);
  // The gate goes to where the last enemy of the floor fell.
  const { x, z } = level.exit;
  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  return [
    {
      mesh,
      update() {
        if (wall) {
          projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
          frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth);
          wall.batch.cull(frustum);
          for (const m of wall.meshes) m.visible = wall.batch.shown > 0;
        }
        if (gate.position.x === level.exit.x - x && gate.position.z === level.exit.z - z) return;
        gate.position.set(level.exit.x - x, 0, level.exit.z - z);
        gate.updateMatrix();
        gate.updateMatrixWorld(true);
      },
      dispose() {
        mesh.removeFromParent();
        for (const g of owned) g.dispose();
        steel.dispose();
        glass.dispose();
        spill?.batch.dispose();
        spill?.material.dispose();
      },
    },
  ];
}
