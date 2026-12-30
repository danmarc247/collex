/**
 * The follow-spot on the person a new character should talk to next.
 *
 * A stage light from above: a soft cone, a pool of light with a ring round the feet, and dust that
 * sinks through the light. Of the cone only the far wall is drawn, so the light stands behind the person
 * and never veils them; walls and people in front of it cover it like anything else in the scene.
 * When the contact changes, the light goes out, moves and comes up again. Three draw calls.
 */

import {
  abs,
  atan,
  attribute,
  float,
  fract,
  length,
  mix,
  normalView,
  positionLocal,
  positionViewDirection,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { type FloatNode, softDisc, sphericalBillboard } from '../../../engine/fx';
import { createAdditiveMaterial } from '../../../engine/materials';
import type { Level } from '../../../sim/level';
import { observeWorld } from '../../../sim/observations';
import type { Sim } from '../../../sim/world/sim';
import { contactSpot, shiftContact } from '../../contracts/shiftContact';
import { screenPlate, volume } from '../atmosphere';
import type { FrameInfo, ViewContext } from '../types';
import { cornerAttr, QuadBatch, quadMesh } from './kit/quadBatch';
import { viewRng } from './rng';

export const CONTACT_LIGHT = {
  height: 7.5,
  /** Radius of the cone at the lamp and at the floor. */
  top: 0.22,
  foot: 1.15,
  /** Half the side of the pool on the floor. */
  pool: 2.1,
  dust: 26,
  /** Seconds to fade out before a move, and to come up after it. */
  out: 0.25,
  in: 0.7,
  amber: 0xffa640,
  core: 0xffe2b0,
} as const;

export interface ContactLight {
  readonly group: THREE.Group;
  update(sim: Sim, frame: FrameInfo): void;
  dispose(): void;
}

/** Null where nobody guides a new character. */
export function createContactLight(
  ctx: Pick<ViewContext, 'hubCrew' | 'hubOperators' | 'reducedMotion' | 'reduceFlashing'>,
  parent: THREE.Group,
  level: Level,
  sim: Sim,
): ContactLight | null {
  if (level.theme !== 'hub' || !sim.shiftIntro || sim.shiftIntro.complete) return null;
  const C = CONTACT_LIGHT;
  const uLevel = uniform(0);
  const uTime = uniform(0);
  const uAt = uniform(new THREE.Vector3());
  const amber = uniform(new THREE.Color(C.amber));
  const core = uniform(new THREE.Color(C.core));
  const group = new THREE.Group();
  group.name = 'contact-light';
  group.visible = false;

  const cone = volume('follow').scale(1, C.height, 1);
  cone.translate(0, C.height / 2, 0);
  const coneMat = createAdditiveMaterial('contact-light-cone');
  coneMat.side = THREE.BackSide;
  {
    // Bright where the light is thick, nothing at the outline: no visible edge.
    const thick = smoothstep(0.08, 1, abs(normalView.dot(positionViewDirection)));
    const up = uv().y;
    const fall = smoothstep(0.25, 1, up)
      .oneMinus()
      .mul(smoothstep(0, 0.1, up).mul(0.35).add(0.65));
    const around = atan(positionLocal.z, positionLocal.x);
    const shafts = sin(around.mul(9).add(uTime.mul(0.21)))
      .mul(sin(around.mul(5).sub(uTime.mul(0.13))))
      .mul(0.16)
      .add(0.84);
    coneMat.colorNode = mix(amber, core, thick.pow(3))
      .mul(thick.pow(1.5))
      .mul(fall)
      .mul(shafts)
      .mul(uLevel)
      .mul(0.42);
  }
  const coneMesh = new THREE.Mesh(cone, coneMat);
  coneMesh.name = 'contact-light-cone';

  const pool = screenPlate(C.pool * 2, C.pool * 2).rotateX(-Math.PI / 2);
  const poolMat = createAdditiveMaterial('contact-light-pool');
  poolMat.polygonOffset = true;
  poolMat.polygonOffsetFactor = -2;
  poolMat.polygonOffsetUnits = -2;
  {
    const p = uv()
      .sub(0.5)
      .mul(C.pool * 2);
    const r = length(p);
    const band = (at: FloatNode, width: number) => smoothstep(0, width, abs(r.sub(at))).oneMinus();
    const wash = smoothstep(0, C.foot * 1.25, r)
      .oneMinus()
      .mul(0.34);
    const ring = band(float(C.foot), 0.035).mul(1.5);
    // Four short arcs turn slowly outside the ring.
    const turn = fract(
      atan(p.y, p.x)
        .div(Math.PI / 2)
        .add(uTime.mul(0.06)),
    );
    const arcs = band(float(C.foot + 0.2), 0.045).mul(smoothstep(0.13, 0.17, abs(turn.sub(0.5))).oneMinus());
    // One calm wave every 2.6 s says "here".
    const wave = fract(uTime.div(2.6));
    const ripple = band(wave.mul(0.75).add(C.foot), 0.06).mul(float(1).sub(wave).pow(2)).mul(0.7);
    poolMat.colorNode = mix(amber, core, ring.min(1).mul(0.5))
      .mul(wash.add(ring).add(arcs).add(ripple))
      .mul(uLevel);
  }
  const poolMesh = new THREE.Mesh(pool, poolMat);
  poolMesh.name = 'contact-light-pool';

  const batch = new QuadBatch(C.dust, [{ name: 'aSeed', size: 4 }]);
  const rng = viewRng(level.seed ^ 0x5b07);
  for (let i = 0; i < C.dust; i++) batch.set('aSeed', i, rng(), rng(), rng(), rng());
  const dustMat = createAdditiveMaterial('contact-light-dust');
  {
    const s = attribute('aSeed', 'vec4');
    const h = fract(s.x.sub(uTime.mul(s.y.mul(0.03).add(0.025))));
    const wide = mix(float(C.foot), float(C.top), h).mul(s.z.sqrt()).mul(0.9);
    const a = s.w.mul(6.283).add(uTime.mul(0.12));
    // Billboards are built in world space, so the group stays where it is and the dust adds the place itself.
    const centre = uAt.add(vec3(sin(a).mul(wide), h.mul(C.height), sin(a.add(1.5708)).mul(wide)));
    dustMat.positionNode = sphericalBillboard(
      centre,
      vec2(cornerAttr().x, cornerAttr().y.sub(0.5)),
      float(0.045),
    );
    const ends = smoothstep(0, 0.08, h).mul(smoothstep(0.4, 0.75, h).oneMinus());
    dustMat.colorNode = core
      .mul(softDisc(vec2(cornerAttr().x.add(0.5), cornerAttr().y), 2))
      .mul(ends)
      .mul(uLevel)
      .mul(0.9);
  }
  const dustMesh = quadMesh(batch, dustMat, 'contact-light-dust');
  group.add(coneMesh, poolMesh, dustMesh);
  parent.add(group);

  let shown: ReturnType<typeof shiftContact> = null;
  let strength = 0;
  return {
    group,
    update(s, frame) {
      const run = observeWorld(s).run;
      const wanted = run && run.depth <= 1 ? shiftContact(s.shiftIntro?.beat) : null;
      if (wanted === shown) strength = Math.min(1, strength + frame.dt / C.in);
      else {
        strength = Math.max(0, strength - frame.dt / C.out);
        if (strength === 0) shown = wanted;
      }
      const at = contactSpot(shown, ctx.hubCrew, ctx.hubOperators, level.stations);
      if (at) {
        uAt.value.set(at.x, 0, at.z);
        coneMesh.position.set(at.x, 0, at.z);
        poolMesh.position.set(at.x, 0.035, at.z);
      }
      group.visible = at !== null && strength > 0;
      uLevel.value = strength * strength * (3 - 2 * strength);
      if (!ctx.reducedMotion) uTime.value = frame.time;
    },
    dispose() {
      group.removeFromParent();
      cone.dispose();
      pool.dispose();
      batch.dispose();
      coneMat.dispose();
      poolMat.dispose();
      dustMat.dispose();
    },
  };
}
