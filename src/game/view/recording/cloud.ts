/**
 * The recording as Gaussian splats (three's `GaussianSplat`), moved by the processor. The class is made for clouds
 * that never change: it keeps its buffers to itself and sorts again only when the view turns. Both are private in
 * r188 and read here on purpose (tests/browser/recording.browser.test.ts fails if a new release renames them).
 */
import { GaussianSplat } from 'three/addons/objects/GaussianSplat.js';
import { mix, uniform, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec3Node } from '../../../engine/fx';
import { createRng } from '../../../sim/core';
import type { FigureSamples } from './figure';
import { type Piece, type State, scoreAt } from './score';

/** Metres: half width of a piece, and how thin it is across the surface. */
const PIECE = { wide: 0.0068, thin: 0.0022 } as const;
/** Light of the brightest piece. Above 2.4 the glow takes hold of it (LOOK.bloom.from). */
const GAIN = { body: 2.45, pale: 1 } as const;
/** Nothing of the recording ever leaves this sphere round the middle of the figure. */
const REACH = 3;

interface Privates {
  readonly _buffers: Record<
    'centerAttribute' | 'covarianceAAttribute' | 'covarianceBAttribute' | 'colorAttribute',
    THREE.StorageBufferAttribute
  >;
  _sortInitialized: boolean;
}

export interface Cloud {
  readonly object: THREE.Object3D;
  /** Takes the places of the figure. Until then every piece is invisible. */
  fill(samples: FigureSamples): void;
  /** Moves every piece to where it is at `time`, and has them sorted for the camera. */
  show(time: number, calm: boolean, across: THREE.Vector3, camera: THREE.Camera): void;
  /** Compiles what sorting needs. Call while loading. */
  prepare(renderer: THREE.WebGPURenderer, camera: THREE.Camera): void;
  dispose(): void;
}

export interface CloudLook {
  readonly count: number;
  readonly hue: number;
  /** On white ground the pieces are ink, not light. */
  readonly pale: boolean;
  readonly fog: THREE.Scene['fog'];
}

const blank = (count: number): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('covariance', new THREE.BufferAttribute(new Float32Array(count * 6), 6));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(count * 4), 4, true));
  g.boundingBox = new THREE.Box3(
    new THREE.Vector3(-REACH, -REACH, -REACH),
    new THREE.Vector3(REACH, REACH, REACH),
  );
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), REACH);
  return g;
};

export function createCloud({ count, hue, pale, fog }: CloudLook): Cloud {
  const source = blank(count);
  const splat = new GaussianSplat(source, { antialiased: true });
  splat.name = 'recording';
  splat.renderOrder = 4;
  splat.boundingSphere = source.boundingSphere?.clone() ?? null;
  const inner = splat as unknown as Privates;

  // One hue. The class writes no fog of its own, so the haze of a white Zone is mixed in here.
  const tint = new THREE.Color(hue);
  const gain = pale ? GAIN.pale : GAIN.body;
  const haze = uniform(0);
  const air = uniform(new THREE.Color(fog?.color ?? 0));
  const drawn = (splat.material.colorNode as unknown as THREE.Node<'vec4'>).toVar('splatSample');
  const lit = drawn.rgb.mul(uniform(tint)).mul(gain) as Vec3Node;
  splat.material.colorNode = vec4(mix(lit, air, haze), drawn.a);
  splat.material.name = 'recording';

  const pieces: Piece[] = [];
  let samples: FigureSamples | null = null;
  const state: State = { x: 0, y: 0, z: 0, alpha: 0, smear: 0, light: 0 };
  const eye = new THREE.Vector3();
  const place = new THREE.Vector3();

  return {
    object: splat,
    fill(figure) {
      samples = figure;
      const rng = createRng(0x4b03);
      pieces.length = 0;
      for (let i = 0; i < count; i++) {
        const [x, y, z] = figure.home.subarray(i * 3, i * 3 + 3) as unknown as [number, number, number];
        pieces.push({
          h: y / figure.height,
          angle: Math.atan2(x, z),
          a: rng.next(),
          b: rng.next(),
          c: rng.next(),
        });
      }
    },
    show(time, calm, across, camera) {
      if (!samples) return;
      const { home, normal, light } = samples;
      const { centerAttribute, covarianceAAttribute, covarianceBAttribute, colorAttribute } = inner._buffers;
      // The WebGL back end replaces these arrays when it first uploads them, so they are read anew each time.
      const centre = centerAttribute.array as Float32Array;
      const first = covarianceAAttribute.array as Float32Array;
      const second = covarianceBAttribute.array as Float32Array;
      const colour = colorAttribute.array as Uint32Array;
      // The sorting without compute shaders reads the places from the source.
      const sorted = (source.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
      const wide = PIECE.wide ** 2;
      const thin = PIECE.thin ** 2 - wide;
      for (let i = 0; i < count; i++) {
        const { x, y, z, alpha, smear, light: line } = scoreAt(time, pieces[i] as Piece, calm, state);
        const [i3, i4] = [i * 3, i * 4];
        const px = (home[i3] as number) + across.x * x - across.z * z;
        const py = (home[i3 + 1] as number) + y;
        const pz = (home[i3 + 2] as number) + across.z * x + across.x * z;
        centre[i4] = sorted[i3] = px;
        centre[i4 + 1] = sorted[i3 + 1] = py;
        centre[i4 + 2] = sorted[i3 + 2] = pz;
        // A flat disc on the surface, drawn out along the picture by `smear`.
        const nx = normal[i3] as number;
        const ny = normal[i3 + 1] as number;
        const nz = normal[i3 + 2] as number;
        const s = smear * smear;
        first[i4] = wide + thin * nx * nx + s * across.x * across.x;
        first[i4 + 1] = thin * nx * ny;
        first[i4 + 2] = thin * nx * nz + s * across.x * across.z;
        first[i4 + 3] = wide + thin * ny * ny;
        second[i4] = thin * ny * nz;
        second[i4 + 1] = wide + thin * nz * nz + s * across.z * across.z;
        const tone = light[i] as number;
        const value = Math.min(255, Math.round(tone * line * 255));
        const density = 0.3 + 0.62 * tone;
        const solid = Math.round(
          Math.min(1, alpha * density * (PIECE.wide / (PIECE.wide + smear * 0.6))) * 255,
        );
        colour[i] = (value | (value << 8) | (value << 16) | (solid << 24)) >>> 0;
      }
      centerAttribute.needsUpdate = true;
      covarianceAAttribute.needsUpdate = true;
      covarianceBAttribute.needsUpdate = true;
      colorAttribute.needsUpdate = true;
      inner._sortInitialized = false;
      if (fog && 'density' in fog) {
        const far = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(splat.getWorldPosition(place));
        haze.value = 1 - Math.exp(-((fog.density * far) ** 2));
        air.value.copy(fog.color);
      }
    },
    prepare(renderer, camera) {
      splat.updateSort(renderer, camera);
      inner._sortInitialized = false;
    },
    dispose() {
      splat.removeFromParent();
      splat.dispose();
      source.dispose();
      pieces.length = 0;
      samples = null;
    },
  };
}
