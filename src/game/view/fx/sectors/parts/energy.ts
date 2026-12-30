/** Unit shapes of the see-through effects: a beam from 0 to 1 along +z and a shell of radius 1. */

import * as THREE from 'three/webgpu';
import { volume } from '../../../atmosphere';
import { ENERGY } from '../materials';

export type EnergyPart = 'beam' | 'shell';

/** Drops the index and stores each corner's place in its triangle, from which the seams are drawn. */
function shaped(source: THREE.BufferGeometry, mode: number): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source;
  if (geo !== source) source.dispose();
  const n = geo.getAttribute('position').count;
  const shape = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    shape[i * 4 + (i % 3)] = 1;
    shape[i * 4 + 3] = mode;
  }
  geo.setAttribute('aShape', new THREE.BufferAttribute(shape, 4));
  geo.deleteAttribute('uv');
  return geo;
}

export function buildEnergyParts(): Record<EnergyPart, THREE.BufferGeometry> {
  const beam = volume('shaft')
    .rotateX(Math.PI / 2)
    .translate(0, 0, 0.5);
  return {
    beam: shaped(beam, ENERGY.tube),
    shell: shaped(volume('stasis'), ENERGY.shell),
  };
}
