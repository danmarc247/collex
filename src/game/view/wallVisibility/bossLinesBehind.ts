/**
 * The warning lines of a Zone boss, a second time where a wall covers them. Only for the lines that
 * are the whole warning: bosses of Sector II and phase rings also have a floor marker, which
 * `outlines.ts` already repeats. A line without cover costs no draw call.
 */
import { Line2 } from 'three/addons/lines/webgpu/Line2.js';
import * as THREE from 'three/webgpu';
import type { Level } from '../../../sim/level';
import type { AnimatedMeshLine } from '../fx/meshLines';
import { createMarkerBehind, DRAW_ORDER } from './behindMaterials';
import { isBehindWall } from './sight';

type Line = Pick<AnimatedMeshLine, 'line' | 'geometry' | 'material'>;

/** Places checked along a line. The longest attack line is 20 m, so a check every 2.5 m at worst. */
const SAMPLES = 8;
const at = new THREE.Vector3();
const end = new THREE.Vector3();

export class BossLinesBehind {
  private readonly twins: { readonly source: Line; readonly twin: Line2 }[];

  constructor(lines: readonly Line[], white: THREE.UniformNode<'float', number>) {
    this.twins = lines.map((source) => {
      const material = createMarkerBehind(source.material, white) as THREE.Line2NodeMaterial;
      // One colour object for both, so a new colour of the line reaches its copy.
      material.color = source.material.color;
      const twin = new Line2(source.geometry, material);
      twin.name = 'boss_line_behind_wall';
      twin.frustumCulled = false;
      twin.renderOrder = DRAW_ORDER.behind;
      twin.visible = false;
      source.line.add(twin);
      return { source, twin };
    });
  }

  update(level: Level, wallTop: number, eye: THREE.Vector3): void {
    for (const { source, twin } of this.twins) {
      const { line, geometry } = source;
      twin.visible = false;
      if (!line.visible || !line.parent?.visible) continue;
      line.updateWorldMatrix(true, false);
      const points = geometry.getAttribute('instanceStart');
      const stride = Math.max(1, Math.floor(points.count / SAMPLES));
      for (let i = 0; i < points.count && !twin.visible; i += stride) {
        at.fromBufferAttribute(points, i).applyMatrix4(line.matrixWorld);
        twin.visible = isBehindWall(level, wallTop, eye, at.x, at.y, at.z);
      }
      // A straight line has one segment only: its middle and its far end count too.
      const ends = geometry.getAttribute('instanceEnd');
      for (let i = 1; i <= SAMPLES && points.count === 1 && !twin.visible; i++) {
        at.fromBufferAttribute(points, 0).lerp(end.fromBufferAttribute(ends, 0), i / SAMPLES);
        at.applyMatrix4(line.matrixWorld);
        twin.visible = isBehindWall(level, wallTop, eye, at.x, at.y, at.z);
      }
    }
  }

  dispose(): void {
    for (const { twin } of this.twins) {
      twin.removeFromParent();
      twin.material.dispose();
    }
  }
}
