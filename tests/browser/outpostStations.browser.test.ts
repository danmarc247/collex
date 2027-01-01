/// <reference types="vite/client" />
/** Outposts II to V: the station models in the colours of their Sector, and people one can click. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { operatorTarget } from '../../src/game/game/operatorTarget';
import { createStations, type StationsPart } from '../../src/game/view/level/stations/stationsView';
import { buildLevel, type Level } from '../../src/sim/level';

const OUTPOSTS = [1, 2, 3, 4];
const material = new THREE.MeshStandardNodeMaterial();

const meshOf = (part: StationsPart, name: string) =>
  part.mesh?.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.Material> | undefined;

async function outpost(
  depth: number,
  run: (part: StationsPart, level: Level) => void | Promise<void>,
): Promise<void> {
  const level = buildLevel('hub', 7, depth);
  const part = createStations(level, material);
  await part.ready;
  try {
    await run(part, level);
  } finally {
    part.dispose();
  }
}

test.each(OUTPOSTS)(
  'Click the staff: a click on each person of outpost %i means its station',
  async (depth) => {
    await outpost(depth, (part, level) => {
      const hubOperators = part.operatorAnchors ?? [];
      expect(hubOperators.map((o) => o.kind).sort()).toEqual(['gaffer', 'merchant', 'supervisor']);
      for (const { kind, x, z } of hubOperators) {
        const eye = { x: x + 6, y: 12, z: z + 9 };
        expect(operatorTarget({ hubOperators }, level.stations, eye, { x, z })?.kind).toBe(kind);
        expect(operatorTarget({ hubOperators }, level.stations, eye, { x: x + 3, z: z + 3 })).toBeNull();
      }
    });
  },
);

test.each(OUTPOSTS)(
  'Models in outpost %i: six stations, grouped by type, each at its place',
  async (depth) => {
    await outpost(depth, (part, level) => {
      expect(meshOf(part, 'stations-stand-ins')).toBeUndefined();
      const models = part.mesh?.getObjectByName('stations-models');
      if (!models) throw new Error('no models');
      const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
      models.traverse((obj) => {
        if (obj instanceof THREE.Mesh) meshes.push(obj);
      });
      expect(meshes.length).toBeGreaterThan(0);
      expect(meshes.length).toBeLessThanOrEqual(4);
      for (const s of level.stations.filter((s) => s.kind !== 'gate')) {
        const reach = { side: 0, depth: 0, top: 0 };
        const turn = (s.rot * Math.PI) / 2;
        for (const mesh of meshes) {
          const at = mesh.geometry.getAttribute('position');
          for (let i = 0; i < at.count; i++) {
            const [dx, dz] = [at.getX(i) - s.x, at.getZ(i) - s.z];
            if (Math.hypot(dx, dz) > 2) continue;
            reach.side = Math.max(reach.side, Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)));
            reach.depth = Math.max(reach.depth, Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)));
            reach.top = Math.max(reach.top, at.getY(i));
          }
        }
        expect(reach.top, s.kind).toBeGreaterThan(1.6);
        // Same footprint: no wider than the counters and booths of before.
        expect(reach.side, s.kind).toBeLessThan(1.25);
        expect(reach.depth, s.kind).toBeLessThan(0.9);
      }
    });
  },
);

test('Models out of view: one station in view draws the mesh, none in view does not', async () => {
  await outpost(3, (part, level) => {
    const models = part.mesh?.getObjectByName('stations-models');
    const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 100);
    const look = (kind: string, x: number) => {
      const s = level.stations.find((s) => s.kind === kind);
      if (!s) throw new Error(kind);
      camera.position.set(s.x + x, 3, s.z);
      camera.lookAt(s.x, 1, s.z);
      camera.updateMatrixWorld();
      part.update(0, { dt: 1 / 60, player: { x: 0, z: 0 }, camera, reducedMotion: false });
      return models?.visible;
    };
    expect(look('merchant', 4)).toBe(true);
    // The gate is at the east end, and nothing stands behind it.
    expect(look('gate', -4)).toBe(false);
    expect(look('dubbing', 4)).toBe(true);
  });
});

test('Colours of the Sector: the same operator and the same lamp look different in every outpost', async () => {
  const renderer = new THREE.WebGPURenderer({ canvas: document.createElement('canvas'), forceWebGL: true });
  await renderer.init();
  const target = new THREE.RenderTarget(160, 160);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffffff, 3));
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  const mean = async (at: THREE.Vector3, turn: number, distance: number): Promise<number[]> => {
    camera.position.set(at.x + Math.sin(turn) * distance, 1.6, at.z + Math.cos(turn) * distance);
    camera.lookAt(at.x, 1, at.z);
    renderer.setRenderTarget(target);
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
    const px = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 160, 160);
    const sum = [0, 0, 0];
    for (let i = 0; i < px.length; i += 4)
      for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + Number(px[i + c]);
    return sum.map((v) => v / (px.length / 4));
  };
  const seen: { station: number[]; person: number[] }[] = [];
  for (const depth of [0, ...OUTPOSTS])
    await outpost(depth, async (part, level) => {
      if (part.mesh) scene.add(part.mesh);
      const s = level.stations.find((s) => s.kind === 'supervisor');
      const who = part.operatorAnchors?.find((o) => o.kind === 'supervisor');
      if (!s || !who) throw new Error('no records desk');
      const turn = (s.rot * Math.PI) / 2;
      seen.push({
        station: await mean(new THREE.Vector3(s.x, 0, s.z), turn, 3),
        person: await mean(new THREE.Vector3(who.x, 0, who.z), turn, 1.9),
      });
      part.mesh?.removeFromParent();
    });
  target.dispose();
  renderer.dispose();
  const apart = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - (b[i] ?? 0)));
  seen.forEach((a, i) => {
    for (const b of seen.slice(i + 1)) {
      expect(apart(a.station, b.station), JSON.stringify(seen)).toBeGreaterThan(1);
      expect(apart(a.person, b.person), JSON.stringify(seen)).toBeGreaterThan(1);
    }
  });
}, 60_000);
