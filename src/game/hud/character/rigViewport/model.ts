/** The K-04 preview figure: turntable, body, shared equipment and the hand for the weapon. */

import { attribute, positionLocal, uniform, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { castModel } from '../../../view/actors/foundry';
import type { HeroFigure } from '../../../view/actors/heroFile';
import { createHeroLoadout } from '../../../view/actors/heroLoadout';
import { createHeroMaterial } from '../../../view/actors/heroMesh';
import { drawnJoints, stand, standingAt } from '../../../view/actors/heroStance';
import { createHardwareMaterial } from '../../../view/actors/prop-geo';
import { addContour } from '../../../view/ink/contour';
import { createAccentMaterial } from './materials';
import { EDGE_FROM } from './scene';

export interface PreviewRig {
  readonly rigGroup: THREE.Group;
  readonly handSocketR: THREE.Group;
  readonly loadout: ReturnType<typeof createHeroLoadout>;
  readonly accentGlowMat: THREE.MeshStandardNodeMaterial;
  /** Puts the body in its place. Until then only the turntable stands there. */
  setFigure(figure: HeroFigure): void;
  /** Raises chest, arms and head by `metres`; soles and coat stay. */
  breathe(metres: number): void;
  dispose(): void;
}

function standingGear(): PreviewRig['loadout'] {
  const loadout = createHeroLoadout(drawnJoints);
  stand(loadout.geometry);
  return loadout;
}

let laidOut: PreviewRig['loadout'] | null = null;

/** Builds the equipment of the next preview ahead, so that building the rest is a shorter step. */
export function layOutGear(): void {
  laidOut ??= standingGear();
}

export function buildPreviewRig(): PreviewRig {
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
  addPart('turntable_plinth', own(castModel('suit_plinth')), own(createHardwareMaterial()));
  addPart('turntable_ring', own(castModel('suit_inlay')), accentGlowMat);

  const breath = uniform(0);
  const breathing = (m: THREE.MeshPhysicalNodeMaterial): THREE.MeshPhysicalNodeMaterial => {
    const rise = attribute<'float'>('lift', 'float').mul(breath) as unknown as Node<'float'>;
    m.positionNode = positionLocal.add(vec3(0, rise, 0));
    return m;
  };
  const loadout = own(laidOut ?? standingGear());
  laidOut = null;
  const gearMaterial = own(breathing(createHeroMaterial(undefined, undefined, EDGE_FROM)));
  const gear = addPart('loadout', loadout.geometry, gearMaterial);
  addContour(gear);

  // Right-hand socket hosting the 5-weapon mount rig
  const handSocketR = new THREE.Group();
  handSocketR.name = 'k04_hand_r';
  handSocketR.position.copy(standingAt('handslotr'));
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
      body = addPart('figure', standing, own(breathing(createHeroMaterial(maps, gearMaterial, EDGE_FROM))));
      addContour(body);
    },
    breathe(metres) {
      breath.value = metres;
      handSocketR.position.y = standingAt('handslotr').y + metres;
    },
    dispose() {
      for (const thing of drop) thing.dispose();
    },
  };
}
