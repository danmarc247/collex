import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { createDisposalBag, type DisposalBag } from '../../../src/engine/disposalBag';

type BvhGeometry = THREE.BufferGeometry & { disposeBoundsTree?: () => void };

describe('createDisposalBag', () => {
  it('starts empty and not disposed', () => {
    const bag: DisposalBag = createDisposalBag();
    expect(bag.size).toBe(0);
    expect(bag.disposed).toBe(false);

    bag.dispose();
    expect(bag.size).toBe(0);
    expect(bag.disposed).toBe(true);
  });

  it('tracks and disposes geometry, material, materials, texture, renderTarget, and trackable resources', () => {
    const bag = createDisposalBag();

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const matSingle = new THREE.MeshStandardNodeMaterial();
    const matA = new THREE.MeshBasicNodeMaterial();
    const matB = new THREE.MeshBasicNodeMaterial();
    const matFromArray = new THREE.MeshStandardNodeMaterial();
    const meshWithUnionMat = new THREE.Mesh(geo, new THREE.MeshBasicNodeMaterial());
    const meshUnionMatSpy = vi.spyOn(meshWithUnionMat.material as THREE.Material, 'dispose');
    const tex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const rt = new THREE.RenderTarget(16, 16);
    const cubeRt = new THREE.CubeRenderTarget(8);
    const custom = { dispose: vi.fn() };

    const geoSpy = vi.spyOn(geo, 'dispose');
    const matSingleSpy = vi.spyOn(matSingle, 'dispose');
    const matASpy = vi.spyOn(matA, 'dispose');
    const matBSpy = vi.spyOn(matB, 'dispose');
    const matFromArraySpy = vi.spyOn(matFromArray, 'dispose');
    const texSpy = vi.spyOn(tex, 'dispose');
    const rtSpy = vi.spyOn(rt, 'dispose');
    const cubeRtSpy = vi.spyOn(cubeRt, 'dispose');

    expect(bag.geometry(geo)).toBe(geo);
    expect(bag.material(matSingle)).toBe(matSingle);
    const matPair = [matA, matB] as const;
    expect(bag.materials(matPair)).toBe(matPair);
    const matOverload = [matFromArray] as const;
    expect(bag.material(matOverload)).toBe(matOverload);
    expect(bag.material(meshWithUnionMat.material)).toBe(meshWithUnionMat.material);
    expect(bag.materials([])).toEqual([]);
    expect(bag.texture(tex)).toBe(tex);
    expect(bag.renderTarget(rt)).toBe(rt);
    expect(bag.renderTarget(cubeRt)).toBe(cubeRt);
    expect(bag.track(custom)).toBe(custom);

    expect(bag.size).toBe(10);
    expect(bag.disposed).toBe(false);

    bag.dispose();

    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSingleSpy).toHaveBeenCalledTimes(1);
    expect(matASpy).toHaveBeenCalledTimes(1);
    expect(matBSpy).toHaveBeenCalledTimes(1);
    expect(matFromArraySpy).toHaveBeenCalledTimes(1);
    expect(meshUnionMatSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
    expect(rtSpy).toHaveBeenCalledTimes(1);
    expect(cubeRtSpy).toHaveBeenCalledTimes(1);
    expect(custom.dispose).toHaveBeenCalledTimes(1);
    expect(bag.size).toBe(0);
    expect(bag.disposed).toBe(true);
    bag.materials([]);
    expect(bag.disposed).toBe(true);
  });

  it('invokes duck-typed disposeBoundsTree before geometry.dispose for both geometry() and bvh()', () => {
    const bag = createDisposalBag();
    const order: string[] = [];

    const bvhGeo = new THREE.BoxGeometry(1, 1, 1) as BvhGeometry;
    bvhGeo.disposeBoundsTree = vi.fn(() => {
      order.push('bvh:boundsTree');
    });
    const bvhDisposeOrig = bvhGeo.dispose.bind(bvhGeo);
    const bvhDisposeSpy = vi.spyOn(bvhGeo, 'dispose').mockImplementation(() => {
      order.push('bvh:dispose');
      bvhDisposeOrig();
    });

    const plainGeoWithTree = new THREE.PlaneGeometry(2, 2) as BvhGeometry;
    plainGeoWithTree.disposeBoundsTree = vi.fn(() => {
      order.push('geo:boundsTree');
    });
    const plainDisposeOrig = plainGeoWithTree.dispose.bind(plainGeoWithTree);
    const plainDisposeSpy = vi.spyOn(plainGeoWithTree, 'dispose').mockImplementation(() => {
      order.push('geo:dispose');
      plainDisposeOrig();
    });

    const regularGeo = new THREE.SphereGeometry(1, 6, 4);
    const regularDisposeSpy = vi.spyOn(regularGeo, 'dispose');

    expect(bag.bvh(bvhGeo)).toBe(bvhGeo);
    expect(bag.geometry(plainGeoWithTree)).toBe(plainGeoWithTree);
    expect(bag.geometry(regularGeo)).toBe(regularGeo);

    bag.dispose();

    expect(bvhGeo.disposeBoundsTree).toHaveBeenCalledTimes(1);
    expect(bvhDisposeSpy).toHaveBeenCalledTimes(1);
    expect(plainGeoWithTree.disposeBoundsTree).toHaveBeenCalledTimes(1);
    expect(plainDisposeSpy).toHaveBeenCalledTimes(1);
    expect(regularDisposeSpy).toHaveBeenCalledTimes(1);

    expect(order.indexOf('bvh:boundsTree')).toBeLessThan(order.indexOf('bvh:dispose'));
    expect(order.indexOf('geo:boundsTree')).toBeLessThan(order.indexOf('geo:dispose'));
  });

  it('disposes InstancedMesh buffers via instanced() without double-disposing geometry or material', () => {
    const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
    const sharedMat = new THREE.MeshStandardNodeMaterial();
    const instA = new THREE.InstancedMesh(sharedGeo, sharedMat, 4);
    const instB = new THREE.InstancedMesh(sharedGeo, sharedMat, 4);

    const geoSpy = vi.spyOn(sharedGeo, 'dispose');
    const matSpy = vi.spyOn(sharedMat, 'dispose');
    const instASpy = vi.spyOn(instA, 'dispose');
    const instBSpy = vi.spyOn(instB, 'dispose');

    // Tracking only instA leaves shared geometry and material untouched
    const bagOnlyInst = createDisposalBag();
    expect(bagOnlyInst.instanced(instA)).toBe(instA);
    bagOnlyInst.dispose();

    expect(instASpy).toHaveBeenCalledTimes(1);
    expect(geoSpy).toHaveBeenCalledTimes(0);
    expect(matSpy).toHaveBeenCalledTimes(0);

    // Tracking instB alongside shared geometry and material disposes each exactly once
    const bagAll = createDisposalBag();
    bagAll.geometry(sharedGeo);
    bagAll.material(sharedMat);
    bagAll.instanced(instB);
    bagAll.dispose();

    expect(instBSpy).toHaveBeenCalledTimes(1);
    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
  });

  it('disposes all InstancedMesh descendants via instancesUnder(root), including late children and deduplication', () => {
    const bag = createDisposalBag();
    const root = new THREE.Group();
    const nested = new THREE.Group();
    root.add(nested);

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicNodeMaterial();
    const regularMesh = new THREE.Mesh(geo, mat);
    const earlyInst = new THREE.InstancedMesh(geo, mat, 3);
    nested.add(regularMesh, earlyInst);

    // Register root before adding a second instanced mesh, and also register nested & earlyInst directly
    bag.instancesUnder(root);
    bag.instancesUnder(nested);
    bag.instanced(earlyInst);

    const lateInst = new THREE.InstancedMesh(geo, mat, 2);
    root.add(lateInst);

    const rootInst = new THREE.InstancedMesh(geo, mat, 2);
    bag.instancesUnder(rootInst);

    const events: string[] = [];
    const earlySpy = vi.spyOn(earlyInst, 'dispose').mockImplementation(() => {
      events.push('earlyInst');
    });
    const lateSpy = vi.spyOn(lateInst, 'dispose').mockImplementation(() => {
      events.push('lateInst');
    });
    const rootInstSpy = vi.spyOn(rootInst, 'dispose').mockImplementation(() => {
      events.push('rootInst');
    });
    const geoSpy = vi.spyOn(geo, 'dispose');
    const matSpy = vi.spyOn(mat, 'dispose');

    // Clearing the root inside onDispose must run AFTER instancesUnder traverses the hierarchy
    bag.onDispose(() => {
      events.push('clearRoot');
      root.clear();
    });

    bag.dispose();

    expect(earlySpy).toHaveBeenCalledTimes(1);
    expect(lateSpy).toHaveBeenCalledTimes(1);
    expect(rootInstSpy).toHaveBeenCalledTimes(1);
    expect(geoSpy).toHaveBeenCalledTimes(0);
    expect(matSpy).toHaveBeenCalledTimes(0);
    expect(events.indexOf('earlyInst')).toBeLessThan(events.indexOf('clearRoot'));
    expect(events.indexOf('lateInst')).toBeLessThan(events.indexOf('clearRoot'));

    geo.dispose();
    mat.dispose();
  });

  it('deduplicates repeated and cross-method tracking of the same resource', () => {
    const bag = createDisposalBag();
    const geo = new THREE.BoxGeometry(1, 1, 1) as BvhGeometry;
    geo.disposeBoundsTree = vi.fn();
    const geoSpy = vi.spyOn(geo, 'dispose');

    const geo2 = new THREE.PlaneGeometry(1, 1) as BvhGeometry;
    geo2.disposeBoundsTree = vi.fn();
    const geo2Spy = vi.spyOn(geo2, 'dispose');

    const mat = new THREE.MeshBasicNodeMaterial();
    const matSpy = vi.spyOn(mat, 'dispose');

    const tex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const texSpy = vi.spyOn(tex, 'dispose');

    const rt = new THREE.RenderTarget(8, 8);
    const rtSpy = vi.spyOn(rt, 'dispose');

    const inst = new THREE.InstancedMesh(geo, mat, 2);
    const instSpy = vi.spyOn(inst, 'dispose');

    const cb = vi.fn();

    // Register duplicates via same and different methods (both orders for track vs geometry)
    bag.geometry(geo);
    bag.bvh(geo);
    bag.track(geo);

    bag.track(geo2);
    bag.bvh(geo2);

    bag.material(mat);
    bag.materials([mat, mat]);
    bag.track(mat);

    bag.texture(tex);
    bag.texture(tex);
    bag.track(tex);

    bag.renderTarget(rt);
    bag.renderTarget(rt);
    bag.track(rt);

    bag.instanced(inst);
    bag.instanced(inst);
    bag.track(inst);

    bag.onDispose(cb);
    bag.onDispose(cb);

    expect(bag.size).toBe(7);

    bag.dispose();

    expect(geo.disposeBoundsTree).toHaveBeenCalledTimes(1);
    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(geo2.disposeBoundsTree).toHaveBeenCalledTimes(1);
    expect(geo2Spy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
    expect(rtSpy).toHaveBeenCalledTimes(1);
    expect(instSpy).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('is idempotent across repeated dispose() calls and safe under re-entrant callbacks', () => {
    const bag = createDisposalBag();
    const order: string[] = [];

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const geoSpy = vi.spyOn(geo, 'dispose');
    const nestedBag = createDisposalBag();
    const nestedResource = { dispose: vi.fn() };
    nestedBag.track(nestedResource);

    bag.geometry(geo);
    bag.track(nestedBag);
    bag.onDispose(() => {
      order.push('first');
      // Re-entrant dispose call must be a safe no-op
      bag.dispose();
    });
    bag.onDispose(() => {
      order.push('second');
    });

    bag.dispose();
    bag.dispose();
    bag.dispose();

    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(nestedResource.dispose).toHaveBeenCalledTimes(1);
    expect(nestedBag.disposed).toBe(true);
    expect(order).toEqual(['first', 'second']);
    expect(bag.size).toBe(0);
    expect(bag.disposed).toBe(true);
  });

  it('supports unbound destructured methods and tracking fresh resources after dispose()', () => {
    const bag = createDisposalBag();
    const { geometry, material, dispose } = bag;

    const geo1 = geometry(new THREE.BoxGeometry(1, 1, 1));
    const mat1 = material(new THREE.MeshBasicNodeMaterial());
    const geo1Spy = vi.spyOn(geo1, 'dispose');
    const mat1Spy = vi.spyOn(mat1, 'dispose');

    dispose();
    expect(bag.disposed).toBe(true);
    expect(bag.size).toBe(0);
    expect(geo1Spy).toHaveBeenCalledTimes(1);
    expect(mat1Spy).toHaveBeenCalledTimes(1);

    const geo2 = geometry(new THREE.BoxGeometry(2, 2, 2));
    const geo2Spy = vi.spyOn(geo2, 'dispose');
    expect(bag.disposed).toBe(false);
    expect(bag.size).toBe(1);

    dispose();
    expect(geo1Spy).toHaveBeenCalledTimes(1);
    expect(mat1Spy).toHaveBeenCalledTimes(1);
    expect(geo2Spy).toHaveBeenCalledTimes(1);
    expect(bag.disposed).toBe(true);
    expect(bag.size).toBe(0);
  });

  it('keeps src/engine/disposalBag.ts boot-safe with no three-mesh-bvh or bare three imports', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/engine/disposalBag.ts'), 'utf8');
    expect(source).not.toMatch(/['"]three-mesh-bvh['"]/);
    expect(source).not.toMatch(/physics\/bvh/);
    expect(source).not.toMatch(/from\s+['"]three['"]/);
    expect(source).toMatch(/from\s+['"]three\/webgpu['"]/);
  });
});
