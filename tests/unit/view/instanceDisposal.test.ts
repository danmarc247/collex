/** Instanced meshes own their matrix and colour buffers; disposing geometry and material leaves those on the GPU. */
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createDisposalBag } from '../../../src/engine/disposalBag';
import { disposeInstances } from '../../../src/game/view/instances';
import {
  createFoundryHubLandmarksRig,
  createHubLandmarksRig,
} from '../../../src/game/view/level/hubLandmarks';
import { createBuildKit } from '../../../src/game/view/level/hubLandmarks/buildKit';
import { createHubWeaponRackRig } from '../../../src/game/view/level/hubWeaponRack';
import { createRackBuildKit, mergeRackParts } from '../../../src/game/view/level/hubWeaponRack/buildKit';
import { createStations } from '../../../src/game/view/level/stations/stationsView';
import { createGalleryOpticView } from '../../../src/game/view/zones/galleryOpticView';
import { createHubGalleryView } from '../../../src/game/view/zones/hubGalleryView';
import { buildHub } from '../../../src/sim/level/hub';
import { createSector3ProgressState } from '../../../src/sim/systems/sector3Progress';
import { createHubGalleryState } from '../../../src/sim/systems/zones/hubGallery';

type BvhGeometry = THREE.BufferGeometry & { disposeBoundsTree?: () => void };

afterEach(() => {
  vi.restoreAllMocks();
});

test.each([
  ['Outpost I', createHubLandmarksRig, 8],
  ['Outpost II', createFoundryHubLandmarksRig, 2],
  ['weapon rack', createHubWeaponRackRig, 3],
  ['laser gallery', () => createGalleryOpticView(), 1],
] as const)('%s frees every instance buffer once and is idempotent', (_name, make, atLeast) => {
  const rig = make();
  const live = new Set<THREE.InstancedMesh>();
  const disposeCounts = new Map<THREE.InstancedMesh, number>();
  rig.group.traverse((o) => {
    if (!(o instanceof THREE.InstancedMesh)) return;
    live.add(o);
    disposeCounts.set(o, 0);
    o.addEventListener('dispose', () => {
      live.delete(o);
      disposeCounts.set(o, (disposeCounts.get(o) ?? 0) + 1);
    });
  });
  expect(live.size).toBeGreaterThanOrEqual(atLeast);

  const geoSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
  const matSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

  rig.dispose();
  expect([...live].map((m) => m.name)).toEqual([]);
  const firstGeoCalls = geoSpy.mock.calls.length;
  const firstMatCalls = matSpy.mock.calls.length;
  expect(firstGeoCalls).toBeGreaterThan(0);
  expect(firstMatCalls).toBeGreaterThan(0);

  // Repeated dispose must be a strict no-op for instances, geometries, and materials.
  rig.dispose();
  for (const count of disposeCounts.values()) expect(count).toBe(1);
  expect(geoSpy).toHaveBeenCalledTimes(firstGeoCalls);
  expect(matSpy).toHaveBeenCalledTimes(firstMatCalls);
});

describe('disposeInstances (DisposalBag delegation)', () => {
  test('frees nested and root InstancedMeshes without disposing shared geometry or material', () => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicNodeMaterial();
    const root = new THREE.Group();
    const nested = new THREE.Group();
    const plain = new THREE.Mesh(geo, mat);
    const instA = new THREE.InstancedMesh(geo, mat, 2);
    const instB = new THREE.InstancedMesh(geo, mat, 3);
    nested.add(instB);
    root.add(plain, instA, nested);

    const instASpy = vi.spyOn(instA, 'dispose');
    const instBSpy = vi.spyOn(instB, 'dispose');
    const geoSpy = vi.spyOn(geo, 'dispose');
    const matSpy = vi.spyOn(mat, 'dispose');

    disposeInstances(root);

    expect(instASpy).toHaveBeenCalledTimes(1);
    expect(instBSpy).toHaveBeenCalledTimes(1);
    expect(geoSpy).not.toHaveBeenCalled();
    expect(matSpy).not.toHaveBeenCalled();

    // Direct InstancedMesh root and empty group both behave safely.
    const solo = new THREE.InstancedMesh(geo, mat, 1);
    const soloSpy = vi.spyOn(solo, 'dispose');
    disposeInstances(solo);
    expect(soloSpy).toHaveBeenCalledTimes(1);

    expect(() => disposeInstances(new THREE.Group())).not.toThrow();
    geo.dispose();
    mat.dispose();
  });
});

describe('hubLandmarks createBuildKit (DisposalBag adoption)', () => {
  test('tracks all resource kinds through bag, disposes BVH before geometry, and is idempotent', () => {
    const kit = createBuildKit();
    expect(kit.bag.size).toBe(0);
    expect(kit.bag.disposed).toBe(false);

    const order: string[] = [];
    const geo = new THREE.BoxGeometry(1, 1, 1) as BvhGeometry;
    geo.disposeBoundsTree = vi.fn(() => {
      order.push('bvh');
    });
    const origGeoDispose = geo.dispose.bind(geo);
    const geoSpy = vi.spyOn(geo, 'dispose').mockImplementation(() => {
      order.push('geo');
      origGeoDispose();
    });

    const mat = new THREE.MeshStandardNodeMaterial();
    const tex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const rt = new THREE.RenderTarget(8, 8);
    const instDirect = new THREE.InstancedMesh(geo, mat, 2);
    const instSubtree = new THREE.InstancedMesh(geo, mat, 2);
    const custom = { dispose: vi.fn() };
    const root = new THREE.Group();
    root.add(instDirect, instSubtree);

    const matSpy = vi.spyOn(mat, 'dispose');
    const texSpy = vi.spyOn(tex, 'dispose');
    const rtSpy = vi.spyOn(rt, 'dispose');
    const instDirectSpy = vi.spyOn(instDirect, 'dispose');
    const instSubtreeSpy = vi.spyOn(instSubtree, 'dispose');

    expect(kit.trackGeo(geo)).toBe(geo);
    expect(kit.trackMat(mat)).toBe(mat);
    expect(kit.trackTexture(tex)).toBe(tex);
    expect(kit.trackRenderTarget(rt)).toBe(rt);
    expect(kit.trackInstanced(instDirect)).toBe(instDirect);
    expect(kit.track(custom)).toBe(custom);
    kit.instancesUnder(root);

    expect(kit.bag.size).toBe(7);

    kit.disposeTracked();
    expect(kit.bag.disposed).toBe(true);
    expect(kit.bag.size).toBe(0);
    expect(order).toEqual(['bvh', 'geo']);
    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
    expect(rtSpy).toHaveBeenCalledTimes(1);
    expect(instDirectSpy).toHaveBeenCalledTimes(1);
    expect(instSubtreeSpy).toHaveBeenCalledTimes(1);
    expect(custom.dispose).toHaveBeenCalledTimes(1);

    // Repeated dispose through any entrypoint is a no-op.
    kit.disposeTracked();
    kit.dispose();
    kit.bag.dispose();
    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
    expect(rtSpy).toHaveBeenCalledTimes(1);
    expect(instDirectSpy).toHaveBeenCalledTimes(1);
    expect(instSubtreeSpy).toHaveBeenCalledTimes(1);
    expect(custom.dispose).toHaveBeenCalledTimes(1);
  });

  test('Outpost II rig disposes its hologram material once through the kit DisposalBag', () => {
    const parent = new THREE.Group();
    const rig = createFoundryHubLandmarksRig(parent);
    const holoMat = rig.dioramaHologramMesh.material as THREE.Material;
    const holoSpy = vi.spyOn(holoMat, 'dispose');

    rig.dispose();
    expect(holoSpy).toHaveBeenCalledTimes(1);
    expect(parent.children).toHaveLength(0);
    expect(rig.group.children).toHaveLength(0);
    expect(rig.dioramaGroup.children).toHaveLength(0);

    rig.dispose();
    expect(holoSpy).toHaveBeenCalledTimes(1);
  });
});

describe('hubWeaponRack createRackBuildKit & mergeRackParts (DisposalBag adoption)', () => {
  test('bridges legacy geometries/materials arrays into bag and disposes idempotently', () => {
    const kit = createRackBuildKit();
    expect(kit.bag.size).toBe(0);

    const namedGeo = kit.trackGeo('named_geo', new THREE.BoxGeometry(1, 1, 1));
    const namedMat = kit.trackMat('named_mat', new THREE.MeshStandardNodeMaterial());
    expect(namedGeo.name).toBe('named_geo');
    expect(namedMat.name).toBe('named_mat');

    // Direct push (matches slots.ts) registers in bag immediately.
    const pushedMat = new THREE.MeshBasicNodeMaterial();
    pushedMat.name = 'pushed_mat';
    kit.materials.push(pushedMat);

    // mergeRackParts into kit.geometries (matches frame.ts & slots.ts) registers merged geo in bag.
    const rackPartGroup = new THREE.Group();
    rackPartGroup.name = 'test_rack_part';
    const partA = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    partA.name = 'part_a';
    const partB = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    partB.name = 'part_b';
    rackPartGroup.add(new THREE.Mesh(partA, namedMat), new THREE.Mesh(partB, namedMat));
    mergeRackParts(rackPartGroup, kit.geometries, true);

    const mergedMesh = rackPartGroup.children[0] as THREE.Mesh;
    const mergedGeo = mergedMesh.geometry;
    expect(kit.geometries).toContain(mergedGeo);

    const custom = { dispose: vi.fn() };
    kit.track(custom);
    const inst = kit.trackInstanced(new THREE.InstancedMesh(namedGeo, namedMat, 2));

    const namedGeoSpy = vi.spyOn(namedGeo, 'dispose');
    const mergedGeoSpy = vi.spyOn(mergedGeo, 'dispose');
    const namedMatSpy = vi.spyOn(namedMat, 'dispose');
    const pushedMatSpy = vi.spyOn(pushedMat, 'dispose');
    const instSpy = vi.spyOn(inst, 'dispose');

    kit.disposeTracked();
    expect(kit.bag.disposed).toBe(true);
    expect(kit.geometries).toHaveLength(0);
    expect(kit.materials).toHaveLength(0);
    expect(namedGeoSpy).toHaveBeenCalledTimes(1);
    expect(mergedGeoSpy).toHaveBeenCalledTimes(1);
    expect(namedMatSpy).toHaveBeenCalledTimes(1);
    expect(pushedMatSpy).toHaveBeenCalledTimes(1);
    expect(instSpy).toHaveBeenCalledTimes(1);
    expect(custom.dispose).toHaveBeenCalledTimes(1);

    // Idempotent across disposeTracked / dispose / bag.dispose.
    kit.disposeTracked();
    kit.dispose();
    kit.bag.dispose();
    expect(namedGeoSpy).toHaveBeenCalledTimes(1);
    expect(mergedGeoSpy).toHaveBeenCalledTimes(1);
    expect(namedMatSpy).toHaveBeenCalledTimes(1);
    expect(pushedMatSpy).toHaveBeenCalledTimes(1);
    expect(instSpy).toHaveBeenCalledTimes(1);
    expect(custom.dispose).toHaveBeenCalledTimes(1);
  });

  test('calling bag.dispose() directly followed by disposeTracked() does not double-dispose', () => {
    const kit = createRackBuildKit();
    const geo = kit.trackGeo('direct_bag_geo', new THREE.BoxGeometry(1, 1, 1));
    const mat = kit.trackMat('direct_bag_mat', new THREE.MeshBasicNodeMaterial());
    const geoSpy = vi.spyOn(geo, 'dispose');
    const matSpy = vi.spyOn(mat, 'dispose');

    kit.bag.dispose();
    kit.disposeTracked();

    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(kit.geometries).toHaveLength(0);
    expect(kit.materials).toHaveLength(0);
  });

  test('mergeRackParts also accepts a DisposalBag directly', () => {
    const bag = createDisposalBag();
    const mat = bag.material(new THREE.MeshBasicNodeMaterial());
    mat.name = 'direct_mat';
    const group = new THREE.Group();
    group.name = 'bag_group';
    group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));

    mergeRackParts(group, bag);
    const mergedGeo = (group.children[0] as THREE.Mesh).geometry;
    const mergedGeoSpy = vi.spyOn(mergedGeo, 'dispose');

    bag.dispose();
    expect(mergedGeoSpy).toHaveBeenCalledTimes(1);
  });
});

describe('hubGalleryView (DisposalBag adoption)', () => {
  test('disposes all tracked geometries and materials once and is idempotent', () => {
    const progress = createSector3ProgressState({ outpost3Authorized: true });
    const view = createHubGalleryView(createHubGalleryState(42, progress));

    const uniqueGeos = new Set<THREE.BufferGeometry>();
    const uniqueMats = new Set<THREE.Material>();
    view.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        uniqueGeos.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          for (const m of obj.material) uniqueMats.add(m);
        } else {
          uniqueMats.add(obj.material);
        }
      }
    });

    const geoSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const matSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

    view.dispose();
    expect(geoSpy).toHaveBeenCalledTimes(uniqueGeos.size);
    expect(matSpy).toHaveBeenCalledTimes(uniqueMats.size);

    view.dispose();
    expect(geoSpy).toHaveBeenCalledTimes(uniqueGeos.size);
    expect(matSpy).toHaveBeenCalledTimes(uniqueMats.size);
  });
});

describe('stationsView (DisposalBag adoption)', () => {
  test('disposes kit geometry and foundry signs once and is idempotent', async () => {
    const hub = buildHub(7, 1);
    const gateOnly = {
      ...hub,
      stations: hub.stations.filter((s) => s.kind === 'gate'),
    };
    const sharedMat = new THREE.MeshStandardNodeMaterial();
    const part = createStations(gateOnly, sharedMat);
    await part.ready;

    const kitMesh = part.mesh?.getObjectByName('stations-kit') as THREE.Mesh | undefined;
    const signMesh = part.mesh?.getObjectByName('hub2-holo-sign-gate') as THREE.Mesh | undefined;
    expect(kitMesh).toBeInstanceOf(THREE.Mesh);
    expect(signMesh).toBeInstanceOf(THREE.Mesh);

    const kitGeoSpy = vi.spyOn((kitMesh as THREE.Mesh).geometry, 'dispose');
    const signGeoSpy = vi.spyOn((signMesh as THREE.Mesh).geometry, 'dispose');
    const signMatSpy = vi.spyOn((signMesh as THREE.Mesh).material as THREE.Material, 'dispose');
    const sharedMatSpy = vi.spyOn(sharedMat, 'dispose');

    part.dispose();
    expect(kitGeoSpy).toHaveBeenCalledTimes(1);
    expect(signGeoSpy).toHaveBeenCalledTimes(1);
    expect(signMatSpy).toHaveBeenCalledTimes(1);
    expect(sharedMatSpy).not.toHaveBeenCalled();
    expect(part.mesh?.children).toHaveLength(0);

    part.dispose();
    expect(kitGeoSpy).toHaveBeenCalledTimes(1);
    expect(signGeoSpy).toHaveBeenCalledTimes(1);
    expect(signMatSpy).toHaveBeenCalledTimes(1);
    sharedMat.dispose();
  });
});
