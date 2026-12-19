/**
 * Shared-Geometry, Shared-Material Hard-Surface Sci-Fi Chassis Builder for Enemies & Outpost Units.
 *
 * Follows Codrops 2025 Three.js performance discipline:
 *  - ZERO per-enemy material allocations (all enemies share 1 cached material set per archetype)
 *  - ZERO per-enemy geometry allocations (all enemies share 1 cached geometry library)
 *  - Clean disposal removes only child mesh nodes without leaking GPU buffers or shaders.
 */
import * as THREE from 'three/webgpu';
import type { EnemyKind } from '../../../sim/level/schema';
import type { CharacterRig } from './character';

export interface SciFiChassis {
  setShadow(cast: boolean): void;
  dispose(): void;
}

function findBone(root: THREE.Object3D, names: readonly string[]): THREE.Object3D | null {
  let hit: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (hit) return;
    const n = o.name.toLowerCase();
    for (const target of names) {
      if (n === target || n.endsWith(target)) {
        hit = o;
        return;
      }
    }
  });
  return hit;
}

const ARCHETYPE_PALETTE: Record<string, { body: number; plate: number; optic: number; bulk: number }> = {
  standin: { body: 0x15181e, plate: 0x2a303a, optic: 0xff2442, bulk: 1.0 },
  runner: { body: 0x111318, plate: 0x202630, optic: 0x18e0d0, bulk: 0.84 },
  enforcer: { body: 0x181c24, plate: 0x3a4250, optic: 0xff8a1f, bulk: 1.24 },
  heretic: { body: 0x16121c, plate: 0x2e2438, optic: 0xd926ff, bulk: 1.04 },
  understudy: { body: 0x0b0d12, plate: 0xd0d4dc, optic: 0xff2442, bulk: 1.38 },
  cast: { body: 0x1c2028, plate: 0x454e5c, optic: 0x18e0d0, bulk: 1.02 },
};

interface SharedMatSet {
  dark: THREE.MeshStandardNodeMaterial;
  plate: THREE.MeshStandardNodeMaterial;
  optic: THREE.MeshStandardNodeMaterial;
}

const matCache = new Map<string, SharedMatSet>();

function getMaterials(kind: string, elite: boolean): SharedMatSet {
  const key = `${kind}:${elite ? 1 : 0}`;
  const hit = matCache.get(key);
  if (hit) return hit;
  const pal = ARCHETYPE_PALETTE[kind] ?? { body: 0x15181e, plate: 0x2a303a, optic: 0xff2442, bulk: 1.0 };
  const dark = new THREE.MeshStandardNodeMaterial({ color: pal.body, roughness: 0.48, metalness: 0.62 });
  const plate = new THREE.MeshStandardNodeMaterial({
    color: elite ? 0xd8dce4 : pal.plate,
    roughness: 0.28,
    metalness: 0.78,
  });
  const optic = new THREE.MeshStandardNodeMaterial({
    color: 0x050507,
    roughness: 0.1,
    metalness: 0.1,
    emissive: new THREE.Color(pal.optic),
    emissiveIntensity: elite ? 2.2 : 1.6,
  });
  const set: SharedMatSet = { dark, plate, optic };
  matCache.set(key, set);
  return set;
}

interface SharedGeos {
  helm: THREE.BufferGeometry;
  visor: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  breast: THREE.BufferGeometry;
  pelvis: THREE.BufferGeometry;
  arm: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
  /** Role-distinct silhouette attachments (zero per-enemy allocations). */
  enforcerPauldron: THREE.BufferGeometry;
  hereticCrest: THREE.BufferGeometry;
  runnerCowl: THREE.BufferGeometry;
  bossCrown: THREE.BufferGeometry;
}

let sharedGeos: SharedGeos | null = null;
function getGeos(): SharedGeos {
  if (sharedGeos) return sharedGeos;
  sharedGeos = {
    helm: new THREE.OctahedronGeometry(0.19, 1),
    visor: new THREE.BoxGeometry(0.26, 0.045, 0.1),
    torso: new THREE.CylinderGeometry(0.24, 0.18, 0.44, 6),
    breast: new THREE.BoxGeometry(0.38, 0.26, 0.24),
    pelvis: new THREE.CylinderGeometry(0.18, 0.16, 0.22, 6),
    arm: new THREE.CylinderGeometry(0.068, 0.048, 0.56, 5),
    leg: new THREE.CylinderGeometry(0.092, 0.06, 0.78, 5),
    enforcerPauldron: new THREE.BoxGeometry(0.66, 0.18, 0.34),
    hereticCrest: new THREE.ConeGeometry(0.11, 0.54, 4),
    runnerCowl: new THREE.ConeGeometry(0.16, 0.38, 5),
    bossCrown: new THREE.TorusGeometry(0.32, 0.036, 6, 16),
  };
  return sharedGeos;
}

/** Disposes the shared chassis geometries and materials; they are rebuilt lazily on next use. */
export function disposeSharedChassis(): void {
  if (sharedGeos) for (const g of Object.values(sharedGeos)) g.dispose();
  sharedGeos = null;
  for (const set of matCache.values()) {
    set.dark.dispose();
    set.plate.dispose();
    set.optic.dispose();
  }
  matCache.clear();
}

export function attachSciFiChassis(
  rig: CharacterRig,
  kind: EnemyKind | 'cast',
  elite: boolean,
): SciFiChassis {
  rig.mesh.visible = false;

  const pal = ARCHETYPE_PALETTE[kind] ?? { body: 0x15181e, plate: 0x2a303a, optic: 0xff2442, bulk: 1.0 };
  const b = pal.bulk;
  const mats = getMaterials(kind, elite);
  const geos = getGeos();
  const attached: THREE.Object3D[] = [];
  const shadowMeshes: THREE.Mesh[] = [];

  const mount = (bone: THREE.Object3D | null, obj: THREE.Object3D) => {
    if (!bone) return;
    bone.add(obj);
    attached.push(obj);
  };
  const mkMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, cast = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    if (cast) shadowMeshes.push(m);
    return m;
  };

  const head = findBone(rig.root, ['head']);
  const chest = findBone(rig.root, ['chest', 'spine']);
  const hips = findBone(rig.root, ['hips', 'pelvis']);
  const armL = findBone(rig.root, ['upperarm.l', 'arm.l']);
  const armR = findBone(rig.root, ['upperarm.r', 'arm.r']);
  const thighL = findBone(rig.root, ['upperleg.l', 'thigh.l']);
  const thighR = findBone(rig.root, ['upperleg.r', 'thigh.r']);

  // Minimal draw-call budget: 1 helm + 1 visor + 2 torso + 1 pelvis + 2 arms + 2 legs = 9 shared-material meshes.
  if (head) {
    const g = new THREE.Group();
    const helm = mkMesh(geos.helm, mats.plate, true);
    helm.scale.set(0.92 * b, 1.08 * b, 1.05 * b);
    helm.position.set(0, 0.17, 0);
    const visor = mkMesh(geos.visor, mats.optic, false);
    visor.scale.setScalar(b);
    visor.position.set(0, 0.17, 0.14 * b);
    g.add(helm, visor);
    // Role-distinct top-down silhouette markers (1 extra shared mesh per specialist role).
    if (kind === 'runner') {
      const cowl = mkMesh(geos.runnerCowl, mats.dark, false);
      cowl.rotation.x = -Math.PI * 0.38;
      cowl.position.set(0, 0.24, -0.14 * b);
      g.add(cowl);
    } else if (kind === 'heretic') {
      const crest = mkMesh(geos.hereticCrest, mats.optic, false);
      crest.position.set(0, 0.44 * b, -0.02);
      g.add(crest);
    } else if (kind === 'understudy') {
      const crown = mkMesh(geos.bossCrown, mats.optic, false);
      crown.rotation.x = Math.PI * 0.5;
      crown.position.set(0, 0.36 * b, 0);
      g.add(crown);
    }
    mount(head, g);
  }

  if (chest) {
    const g = new THREE.Group();
    const torso = mkMesh(geos.torso, mats.dark, true);
    torso.scale.set(1.12 * b, 1, 0.78 * b);
    torso.position.set(0, 0.16, 0);
    const breast = mkMesh(geos.breast, mats.plate, false);
    breast.scale.set(b, 1, b);
    breast.position.set(0, 0.22, 0.05);
    g.add(torso, breast);
    if (kind === 'enforcer' || kind === 'understudy') {
      const pauldrons = mkMesh(geos.enforcerPauldron, mats.plate, true);
      pauldrons.scale.set(b, b, b);
      pauldrons.position.set(0, 0.34, 0);
      g.add(pauldrons);
    }
    mount(chest, g);
  }

  if (hips) {
    const pelvis = mkMesh(geos.pelvis, mats.dark, false);
    pelvis.scale.set(b, 1, b);
    mount(hips, pelvis);
  }

  const placeLimb = (
    bone: THREE.Object3D | null,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    yOff: number,
  ) => {
    if (!bone) return;
    const m = mkMesh(geo, mat, false);
    m.scale.set(b, 1, b);
    m.position.set(0, yOff, 0);
    mount(bone, m);
  };
  placeLimb(armL, geos.arm, mats.plate, -0.24);
  placeLimb(armR, geos.arm, mats.plate, -0.24);
  placeLimb(thighL, geos.leg, mats.plate, -0.36);
  placeLimb(thighR, geos.leg, mats.plate, -0.36);

  return {
    setShadow(cast) {
      for (const m of shadowMeshes) m.castShadow = cast;
    },
    dispose() {
      for (const o of attached) o.removeFromParent();
      rig.mesh.visible = true;
    },
  };
}
