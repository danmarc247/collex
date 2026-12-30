/** The K-04 preview figure: turntable, body, shared equipment and the hand for the weapon. */

import {
  attribute,
  cameraProjectionMatrix,
  cameraViewMatrix,
  Fn,
  modelWorldMatrix,
  normalLocal,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { castModel } from '../../../view/actors/foundry';
import type { HeroFigure } from '../../../view/actors/heroFile';
import { createHeroIdle, type IdleState, idleJoint } from '../../../view/actors/heroIdle';
import { createHeroLoadout } from '../../../view/actors/heroLoadout';
import { createHeroMaterial } from '../../../view/actors/heroMesh';
import { drawnJoints, stand, standingAt } from '../../../view/actors/heroStance';
import type { HeroStudio } from '../../../view/actors/heroStudio';
import { addContour, inkPlace, isContour } from '../../../view/ink/contour';
import { CONTOUR } from '../../../view/ink/edges';
import { INK } from '../../../view/ink/look';
import { createAccentMaterial } from './materials';
import { createTurntableMaterial, turntableGeometry } from './turntable';

export interface PreviewRig {
  readonly rigGroup: THREE.Group;
  readonly handSocketR: THREE.Group;
  readonly loadout: ReturnType<typeof createHeroLoadout>;
  readonly accentGlowMat: THREE.MeshStandardNodeMaterial;
  /** Puts the body in its place. Until then only the turntable stands there. */
  setFigure(figure: HeroFigure): void;
  /** Where the small movements have come. The right hand follows after `follow`. */
  readonly idle: IdleState;
  follow(): void;
  dispose(): void;
}

function standingGear(): PreviewRig['loadout'] {
  const loadout = createHeroLoadout(drawnJoints);
  stand(loadout.geometry);
  return loadout;
}

const handAt = standingAt('handslotr');

function movingPen(place: Node<'vec3'>): THREE.MeshBasicNodeMaterial {
  const pen = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
  pen.name = 'ink-contour-idle';
  pen.colorNode = vec3(...INK.tone);
  pen.vertexNode = Fn(() => {
    const at = modelWorldMatrix.mul(vec4(place, 1)).xyz.toVar() as unknown as Node<'vec3'>;
    const out = modelWorldMatrix.mul(vec4(normalLocal, 0)).xyz as unknown as Node<'vec3'>;
    const line = attribute<'float'>(CONTOUR, 'float') as unknown as Node<'float'>;
    return cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(inkPlace(at, out, line), 1));
  })();
  return pen;
}

let laidOut: PreviewRig['loadout'] | null = null;

/** Builds the equipment of the next preview ahead, so that building the rest is a shorter step. */
export function layOutGear(): void {
  laidOut ??= standingGear();
}

export function buildPreviewRig(studio?: HeroStudio): PreviewRig {
  const drop: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(thing: T): T => {
    drop.push(thing);
    return thing;
  };
  const rigGroup = new THREE.Group();
  rigGroup.name = 'k04_preview_rig';
  const addPart = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `k04_${name}`;
    // The body material reads the hit light of its object. Nobody strikes the one on the turntable.
    mesh.userData.flash = 0;
    rigGroup.add(mesh);
    return mesh;
  };

  const accentGlowMat = own(createAccentMaterial());
  addPart('turntable_plinth', own(turntableGeometry()), own(createTurntableMaterial(studio)));
  addPart('turntable_ring', own(castModel('suit_inlay')), accentGlowMat);

  const { state: idle, place } = createHeroIdle();
  const alive = (m: THREE.MeshPhysicalNodeMaterial): THREE.MeshPhysicalNodeMaterial => {
    m.positionNode = place;
    return m;
  };
  const pen = own(movingPen(place));
  /** The drawn line has to move with the surface, so it needs the same numbers and a pen of its own. */
  const outline = (mesh: THREE.Mesh): void => {
    addContour(mesh);
    const line = mesh.children.find(isContour) as THREE.Mesh | undefined;
    if (!line) return;
    line.geometry.setAttribute('idle', mesh.geometry.getAttribute('idle'));
    line.material = pen;
  };
  const loadout = own(laidOut ?? standingGear());
  laidOut = null;
  const gearMaterial = own(alive(createHeroMaterial(undefined, undefined, studio)));
  const gear = addPart('loadout', loadout.geometry, gearMaterial);
  outline(gear);

  // Right-hand socket hosting the 5-weapon mount rig
  const handSocketR = new THREE.Group();
  handSocketR.name = 'k04_hand_r';
  const held = new THREE.Matrix4();
  const follow = (): void => {
    held.identity();
    handSocketR.position.copy(handAt).applyMatrix4(idleJoint('handslotr', idle, held));
  };
  follow();
  handSocketR.rotation.set(-0.18, 0.12, 0.06);
  rigGroup.add(handSocketR);

  let body: THREE.Mesh | null = null;
  return {
    rigGroup,
    handSocketR,
    loadout,
    accentGlowMat,
    setFigure({ geometry, maps }) {
      if (body) return;
      const standing = own(stand(geometry.clone()));
      body = addPart('figure', standing, own(alive(createHeroMaterial(maps, gearMaterial, studio))));
      outline(body);
    },
    idle,
    follow,
    dispose() {
      for (const thing of drop) thing.dispose();
    },
  };
}
