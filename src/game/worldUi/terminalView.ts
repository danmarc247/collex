import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { NativeCanvasWorldSpaceUIAdapter } from './nativeCanvasAdapter';
import type { TerminalHitTarget, TerminalPresentation } from './types';

export interface ComplianceTerminalPlacement {
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
}

/**
 * Default Outpost-04 placement: central rotunda north-east of K-04 spawn `(23, 17)`,
 * clear of all existing station anchors and the south-east spawn sightline, angled toward spawn.
 */
export const OUTPOST_04_TERMINAL_PLACEMENT: ComplianceTerminalPlacement = Object.freeze({
  x: 26.2,
  z: 14.8,
  rotationY: -Math.PI * 0.25,
});

export interface ScreenUvHit {
  readonly u: number;
  readonly v: number;
  readonly distance: number;
}

export interface ComplianceTerminalViewOptions {
  readonly placement?: ComplianceTerminalPlacement;
  readonly maxAnisotropy?: number;
  readonly adapter?: NativeCanvasWorldSpaceUIAdapter;
}

function buildCasingGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Heavy industrial plinth base
  const base = new THREE.BoxGeometry(1.92, 0.24, 0.96);
  base.translate(0, 0.12, 0);
  parts.push(base);

  // Twin vertical steel stanchions
  const leftPillar = new THREE.BoxGeometry(0.18, 1.48, 0.42);
  leftPillar.translate(-0.76, 0.96, -0.06);
  parts.push(leftPillar);

  const rightPillar = new THREE.BoxGeometry(0.18, 1.48, 0.42);
  rightPillar.translate(0.76, 0.96, -0.06);
  parts.push(rightPillar);

  // Rear housing cabinet (tilted slightly upward for top-down readability)
  const housing = new THREE.BoxGeometry(1.76, 1.32, 0.28);
  housing.rotateX(-0.34);
  housing.translate(0, 1.68, -0.08);
  parts.push(housing);

  // Top protective rain hood
  const hood = new THREE.BoxGeometry(1.82, 0.08, 0.42);
  hood.rotateX(-0.22);
  hood.translate(0, 2.34, 0.12);
  parts.push(hood);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('ComplianceTerminalView: failed to merge casing geometry');
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Physical 3D industrial terminal for Outpost-04.
 * Draw calls: 3 total (1 merged steel casing + 1 TSL screen plane + 1 status beacon strip).
 */
export class ComplianceTerminalView {
  readonly group = new THREE.Group();
  readonly adapter: NativeCanvasWorldSpaceUIAdapter;
  readonly placement: ComplianceTerminalPlacement;
  readonly screenMesh: THREE.Mesh;
  readonly casingMesh: THREE.Mesh;
  readonly beaconMesh: THREE.Mesh;

  private readonly casingGeo: THREE.BufferGeometry;
  private readonly casingMat: THREE.MeshStandardNodeMaterial;
  private readonly screenGeo: THREE.PlaneGeometry;
  private readonly beaconGeo: THREE.BoxGeometry;
  private readonly beaconMat: THREE.MeshStandardNodeMaterial;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private disposed = false;

  constructor(options?: ComplianceTerminalViewOptions) {
    this.placement = options?.placement ?? OUTPOST_04_TERMINAL_PLACEMENT;
    this.adapter =
      options?.adapter ??
      new NativeCanvasWorldSpaceUIAdapter({
        maxAnisotropy: options?.maxAnisotropy ?? 4,
      });
    this.adapter.mount();

    this.group.name = 'outpost04-compliance-terminal';
    this.group.position.set(this.placement.x, 0, this.placement.z);
    this.group.rotation.y = this.placement.rotationY;

    // 1. Industrial steel casing (1 draw call)
    this.casingGeo = buildCasingGeometry();
    this.casingMat = new THREE.MeshStandardNodeMaterial({
      color: 0x161a1f,
      roughness: 0.62,
      metalness: 0.58,
    });
    this.casingMat.name = 'compliance_terminal_casing_mat';
    this.casingMesh = new THREE.Mesh(this.casingGeo, this.casingMat);
    this.casingMesh.name = 'compliance-terminal-casing';
    this.casingMesh.castShadow = true;
    this.casingMesh.receiveShadow = true;

    // 2. Illuminated screen plane (1 draw call, UV raycast target)
    this.screenGeo = new THREE.PlaneGeometry(1.52, 1.14);
    this.screenMesh = new THREE.Mesh(this.screenGeo, this.adapter.screenMaterial.material);
    this.screenMesh.name = 'compliance-terminal-screen';
    this.screenMesh.position.set(0, 1.72, 0.08);
    this.screenMesh.rotation.x = -0.34;
    this.screenMesh.castShadow = false;
    this.screenMesh.receiveShadow = false;

    // 3. Status beacon strip (1 draw call)
    this.beaconGeo = new THREE.BoxGeometry(1.48, 0.055, 0.06);
    this.beaconMat = new THREE.MeshStandardNodeMaterial({
      color: 0x0e1418,
      emissive: new THREE.Color(0x18e0d0),
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.2,
    });
    this.beaconMat.name = 'compliance_terminal_beacon_mat';
    this.beaconMesh = new THREE.Mesh(this.beaconGeo, this.beaconMat);
    this.beaconMesh.name = 'compliance-terminal-beacon';
    this.beaconMesh.position.set(0, 2.31, 0.28);

    this.group.add(this.casingMesh, this.screenMesh, this.beaconMesh);
    for (const obj of [this.group, this.casingMesh, this.screenMesh, this.beaconMesh]) {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    }
    this.group.updateMatrixWorld(true);
  }

  /** Number of renderable meshes owned by this terminal (draw-call upper bound). */
  getDrawCallBudgetCount(): number {
    return 3;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  distanceTo(x: number, z: number): number {
    return Math.hypot(x - this.placement.x, z - this.placement.z);
  }

  update(presentation: TerminalPresentation, timeSec: number): void {
    if (this.disposed) return;
    this.adapter.setFocused(presentation.state === 'active');
    this.adapter.update(presentation, timeSec);

    // Update restrained status beacon color & idle pulse
    const pulse = presentation.reducedMotion ? 1 : 0.85 + 0.15 * Math.sin(timeSec * 3.1);
    if (presentation.entropyBand === 'extreme' && presentation.narrativeExperimentEnabled) {
      this.beaconMat.emissive.setHex(0xd1123f);
      this.beaconMat.emissiveIntensity = (presentation.state === 'active' ? 1.6 : 1.0) * pulse;
    } else if (
      (presentation.entropyBand === 'high' || presentation.entropyBand === 'moderate') &&
      presentation.narrativeExperimentEnabled
    ) {
      this.beaconMat.emissive.setHex(0xffb347);
      this.beaconMat.emissiveIntensity = (presentation.state === 'active' ? 1.45 : 0.95) * pulse;
    } else {
      this.beaconMat.emissive.setHex(0x18e0d0);
      this.beaconMat.emissiveIntensity =
        (presentation.state === 'active' ? 1.5 : presentation.state === 'proximity' ? 1.15 : 0.55) * pulse;
    }
  }

  getHitTargets(): readonly TerminalHitTarget[] {
    return this.adapter.getHitTargets();
  }

  /** Raycasts from NDC pointer coordinates against the screen mesh and returns hit UV coordinates. */
  raycastScreenUv(ndcX: number, ndcY: number, camera: THREE.Camera): ScreenUvHit | null {
    if (this.disposed || !this.group.visible) return null;
    this.group.updateMatrixWorld(true);
    this.ndc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndc, camera);
    const hits = this.raycaster.intersectObject(this.screenMesh, false);
    const first = hits[0];
    if (!first?.uv) return null;
    return { u: first.uv.x, v: first.uv.y, distance: first.distance };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.removeFromParent();
    this.adapter.dispose();
    this.casingGeo.dispose();
    this.casingMat.dispose();
    this.screenGeo.dispose();
    this.beaconGeo.dispose();
    this.beaconMat.dispose();
  }
}
