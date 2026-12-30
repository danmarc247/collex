/**
 * The contour of a whole kind of figure as one drawing of its own. The figures arrive nearest first, so on
 * a tier that is short of triangles the line goes to the nearest ones; elsewhere everybody gets it.
 */
import { attribute, cameraProjectionMatrix, cameraViewMatrix, select, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { FarBody } from '../actors/farBody';
import { crossfadeMask } from '../detail/crossfade';
import { inkPlace } from './contour';
import { CONTOUR, edgesOf } from './edges';
import { INK, linedFigures } from './look';
import { cornersOf, type PieceOptions } from './pieces';

type V = Node<'vec3'>;

interface Options extends PieceOptions {
  /** Lamps get no line: nothing may dim them. */
  readonly skip: (corner: number) => boolean;
  /** Where a corner of the figure lies in the world, and its direction there. */
  readonly place: V;
  readonly out: V;
  readonly progress: Node<'float'>;
  /** 0 at the corners of a body that is not drawn at all, else 1. */
  readonly kept: Node<'float'>;
}

export class CrowdLine {
  private readonly line: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshBasicNodeMaterial>;
  private readonly far: FarBody | null;

  constructor(body: THREE.Mesh<THREE.InstancedBufferGeometry>, options: Options) {
    const source = body.geometry;
    const { out, width } = edgesOf(source, options);
    const faces: number[] = [];
    const total = cornersOf(source);
    for (let t = 0; t + 2 < total; t += 3) {
      const face = [0, 2, 1].map((k) => source.index?.getX(t + k) ?? t + k);
      if (face.every((c) => width[c] && !options.skip(c))) faces.push(...face);
    }
    const shell = new THREE.InstancedBufferGeometry();
    // The corners are those of the body: only directions and faces are its own.
    for (const name of ['position', 'joint', 'aDetail']) shell.setAttribute(name, source.getAttribute(name));
    shell.setAttribute('normal', new THREE.BufferAttribute(out, 3));
    shell.setAttribute(CONTOUR, new THREE.BufferAttribute(width, 1));
    shell.setIndex(faces);
    const pen = new THREE.MeshBasicNodeMaterial();
    pen.name = 'ink-crowd';
    pen.colorNode = vec3(...INK.tone);
    const detail = attribute<'float'>('aDetail', 'float');
    pen.maskNode = crossfadeMask(select(detail.greaterThan(0.5), options.progress, options.progress.sub(1)));
    const thick = attribute<'float'>(CONTOUR, 'float') as unknown as Node<'float'>;
    const at = vec4(inkPlace(options.place, options.out, thick).mul(options.kept), 1);
    pen.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(at);
    this.line = new THREE.Mesh(shell, pen);
    this.line.name = `${body.name}_ink`;
    this.line.frustumCulled = false;
    this.far = FarBody.of(this.line);
    body.add(this.line);
  }

  /** `count` of the `all` figures on screen are of this kind; `versions`: which of its two bodies they show (farBody.ts). */
  show(count: number, all: number, versions: { readonly full: number; readonly far: boolean }): void {
    const share = Math.min(1, linedFigures() / Math.max(1, all));
    const lined = Math.round(count * share);
    if (this.far) this.far.show(Math.min(lined, versions.full), lined, versions.far);
    // Never 0: the loading warm-up must find something to compile.
    else this.line.geometry.instanceCount = Math.max(1, lined);
  }

  dispose(): void {
    this.far?.dispose();
    this.line.removeFromParent();
    this.line.geometry.dispose();
    this.line.material.dispose();
  }
}
