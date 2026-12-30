/**
 * Draws the floor hazards that can hurt the player in Sector II and later: steam jets and electric
 * tripwires. Reads the trap state only.
 *
 * Steam jet: a nozzle block and the steel grating of its lane are always there. During the last
 * WARN_STEPS before a burst a glow runs along under the grating, then the steam covers it. Tripwire:
 * two pylons, joined by an electric beam while it is armed; after it has fired the beam is gone and
 * grows back from both pylons. The hardware itself is modelled in floorHazardParts.ts.
 */

import { mix, mx_noise_float, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { type ArcPylon, getWorldFloorHazardsState, type PressureVent } from '../../../sim/systems';
import type { Sim } from '../../../sim/world/sim';
import { castModel } from '../actors/foundry';
import type { FrameInfo } from '../types';
import {
  buildChannelSegment,
  buildGratingSegment,
  buildJetBlock,
  buildWirePost,
  EMITTER_REACH,
  JET_WIDTH,
  SEGMENT,
  WIRE_HEIGHT,
} from './floorHazardParts';
import { createHazardMetal } from './hazardMetal';

const MAX_VENTS = 8;
const MAX_WIRES = 6;
/** Steps before a burst in which the lane fills up: 0.75 s. */
const WARN_STEPS = 45;
const JET_HEIGHT = 1.3;
/** Room for segments per trap; a longer trap gets longer segments. */
const MAX_SEGMENTS = 16;

const AMBER = 0xffb347;
const DANGER = 0xff5a1f;
const STEAM = 0xcfe6ee;
const ARC = 0xa98bff;
const ARC_CORE = 0xf1ecff;
const OFF = 0x1c1830;

/** How full the warning is: 0 while the lane is safe, 1 at the burst. */
export function ventWarning(v: PressureVent): number {
  if (v.active) return 1;
  const left = v.intervalSteps - ((v.elapsedSteps + v.phaseSteps) % v.intervalSteps);
  return Math.max(0, 1 - left / WARN_STEPS);
}

/** Share of the beam that is back: 1 while the wire is armed. */
export function wireCharge(p: ArcPylon): number {
  return p.armed ? 1 : 1 - p.cooldownSteps / p.rearmSteps;
}

export interface FloorHazardView {
  readonly group: THREE.Group;
  update(
    sim: Sim,
    frame: FrameInfo,
    reducedMotion: boolean,
    visible?: (x: number, z: number, radius: number) => boolean,
  ): void;
  dispose(): void;
}

export function createFloorHazardView(parent: THREE.Object3D): FloorHazardView {
  const group = new THREE.Group();
  group.name = 'floor_hazards';
  parent.add(group);

  const metal = createHazardMetal();
  const glow = (color: number, opacity: number, additive = false) =>
    new THREE.MeshBasicNodeMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

  // Steam: streaks that race away from the grate and thin out along the jet.
  const flow = uniform(0);
  const steam = glow(STEAM, 1);
  const alongJet = uv().y;
  const streaks = mx_noise_float(vec3(uv().x.mul(9), alongJet.mul(2.5).sub(flow.mul(5)), flow.mul(1.5)));
  steam.opacityNode = smoothstep(-0.55, 0.7, streaks)
    .mul(mix(0.75, 0.0, alongJet.mul(alongJet)))
    .mul(smoothstep(0, 0.06, alongJet));

  // Arc: a restless glow around the thin core of the beam.
  const arc = glow(ARC, 1, true);
  const crackle = mx_noise_float(vec3(uv().x.mul(14), flow.mul(9), 0));
  arc.opacityNode = smoothstep(-0.5, 0.6, crackle).mul(0.45).add(0.12);

  // Unit shapes: the lane glow runs from 0 to 1 along +x, the beam from -0.5 to 0.5.
  const floor = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
  const jet = new THREE.CylinderGeometry(0.5, 0.18, 1, 10, 1, true)
    .rotateZ(-Math.PI / 2)
    .translate(0.5, 0, 0);
  const lamp = castModel('detail_lamp');
  const lens = castModel('detail_lens');
  const beam = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, true).rotateZ(Math.PI / 2);

  const batch = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, n: number, order = 0) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.name = name;
    m.count = 0;
    m.frustumCulled = false;
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  const blocks = batch('vent_block', buildJetBlock(), metal, MAX_VENTS);
  const grates = batch('vent_grate', buildGratingSegment(), metal, MAX_VENTS * MAX_SEGMENTS);
  const lamps = batch('vent_lamp', lamp, glow(0xffffff, 1), MAX_VENTS, 3);
  const fills = batch('vent_fill', floor, glow(DANGER, 0.9), MAX_VENTS, 2);
  const jets = batch('vent_steam', jet, steam, MAX_VENTS, 4);
  const posts = batch('wire_post', buildWirePost(), metal, MAX_WIRES * 2);
  const channels = batch('wire_channel', buildChannelSegment(), metal, MAX_WIRES * MAX_SEGMENTS);
  const caps = batch('wire_cap', lens, glow(0xffffff, 1), MAX_WIRES * 2, 3);
  const beams = batch('wire_beam', beam, glow(ARC_CORE, 1), MAX_WIRES * 2, 4);
  const arcs = batch('wire_arc', beam.clone(), arc, MAX_WIRES * 2, 5);
  const batches = [blocks, grates, lamps, fills, jets, posts, channels, caps, beams, arcs];

  const amber = new THREE.Color(AMBER);
  const danger = new THREE.Color(DANGER);
  const live = new THREE.Color(ARC_CORE);
  const off = new THREE.Color(OFF);
  // Compile with instance colours even if the opening view contains no hazards.
  lamps.setColorAt(0, amber);
  caps.setColorAt(0, off);
  const tint = new THREE.Color();
  const at = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const put = (
    b: THREE.InstancedMesh,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
  ) => {
    if (b.count >= b.instanceMatrix.count) return;
    b.setMatrixAt(b.count++, m.compose(at.set(x, y, z), turn, size.set(sx, sy, sz)));
  };
  /** Lays segments end to end over `length` metres. */
  const run = (
    b: THREE.InstancedMesh,
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
    length: number,
    wide: number,
  ) => {
    const n = Math.min(MAX_SEGMENTS, Math.max(1, Math.round(length / SEGMENT)));
    const each = length / n;
    for (let i = 0; i < n; i++) put(b, x + dirX * each * i, 0, z + dirZ * each * i, each / SEGMENT, 1, wide);
  };

  const staticBatches = [blocks, grates, posts, channels];
  const dynamicBatches = [lamps, fills, jets, caps, beams, arcs];
  const colorBatches = [lamps, caps];
  let cachedState: ReturnType<typeof getWorldFloorHazardsState> | undefined;
  let cachedVentMask = -1;
  let cachedPylonMask = -1;

  return {
    group,
    update(sim, frame, reducedMotion, visible) {
      flow.value = reducedMotion ? 0 : frame.time;
      for (const b of dynamicBatches) b.count = 0;
      const state = getWorldFloorHazardsState(sim);
      let ventMask = 0;
      let pylonMask = 0;
      if (state) {
        const vents = state.pressureVents;
        const ventCount = Math.min(vents.length, 31);
        for (let i = 0; i < ventCount; i++) {
          const v = vents[i];
          if (!v?.enabled) continue;
          const half = v.range / 2;
          if (visible && !visible(v.x + v.dirX * half, v.z + v.dirZ * half, half + v.halfWidth + JET_HEIGHT))
            continue;
          ventMask |= 1 << i;
        }
        const pylons = state.arcPylons;
        const pylonCount = Math.min(pylons.length, 31);
        for (let i = 0; i < pylonCount; i++) {
          const p = pylons[i];
          if (!p?.enabled) continue;
          const dx = p.bx - p.ax;
          const dz = p.bz - p.az;
          const length = Math.hypot(dx, dz);
          if (visible && !visible(p.ax + dx / 2, p.az + dz / 2, length / 2 + 1)) continue;
          pylonMask |= 1 << i;
        }
      }
      const staticDirty =
        state !== cachedState || ventMask !== cachedVentMask || pylonMask !== cachedPylonMask;
      if (staticDirty) {
        cachedState = state;
        cachedVentMask = ventMask;
        cachedPylonMask = pylonMask;
        for (const b of staticBatches) b.count = 0;
      }
      if (state) {
        const vents = state.pressureVents;
        const ventCount = Math.min(vents.length, 31);
        for (let i = 0; i < ventCount; i++) {
          if ((ventMask & (1 << i)) === 0) continue;
          const v = vents[i] as PressureVent;
          turn.setFromAxisAngle(up, Math.atan2(-v.dirZ, v.dirX));
          const width = v.halfWidth * 2;
          if (staticDirty) {
            const wide = width / JET_WIDTH;
            put(blocks, v.x, 0, v.z, 1, 1, wide);
            run(grates, v.x, v.z, v.dirX, v.dirZ, v.range, wide);
          }
          const warn = ventWarning(v);
          put(lamps, v.x - v.dirX * 0.2, 0.33, v.z - v.dirZ * 0.2, 1, 1, 1);
          lamps.setColorAt(lamps.count - 1, warn > 0 ? danger : amber);
          // Under the slats, so the grating stays visible as metal.
          if (warn > 0) put(fills, v.x, 0.016, v.z, v.range * warn, 1, width);
          if (v.active) {
            const shake = reducedMotion ? 1 : 0.92 + 0.08 * Math.sin(frame.time * 40 + v.x);
            put(jets, v.x, JET_HEIGHT * 0.45, v.z, v.range, JET_HEIGHT * shake, width * shake);
          }
        }
        const pylons = state.arcPylons;
        const pylonCount = Math.min(pylons.length, 31);
        for (let i = 0; i < pylonCount; i++) {
          if ((pylonMask & (1 << i)) === 0) continue;
          const p = pylons[i] as ArcPylon;
          const dx = p.bx - p.ax;
          const dz = p.bz - p.az;
          const length = Math.hypot(dx, dz);
          const yaw = Math.atan2(-dz, dx);
          turn.setFromAxisAngle(up, yaw);
          if (staticDirty) run(channels, p.ax, p.az, dx / length, dz / length, length, 1);
          const charge = wireCharge(p);
          const flicker = reducedMotion ? 1 : 1 + 0.25 * Math.sin(frame.time * 15 + p.ax);
          // Each half grows from its emitter; armed, the two halves meet.
          const reach = EMITTER_REACH / length;
          const half = (length / 2 - EMITTER_REACH) * charge;
          for (let end = 0; end < 2; end++) {
            const tip = end === 0 ? reach : 1 - reach;
            const mid = end === 0 ? reach + half / 2 / length : 1 - (reach + half / 2 / length);
            turn.setFromAxisAngle(up, yaw + end * Math.PI);
            if (staticDirty) put(posts, p.ax + dx * end, 0, p.az + dz * end, 1, 1, 1);
            put(caps, p.ax + dx * tip, WIRE_HEIGHT, p.az + dz * tip, 1, 1, 1);
            caps.setColorAt(caps.count - 1, p.armed ? live : tint.lerpColors(off, danger, charge));
            if (half <= 0) continue;
            const thick = p.armed ? 0.035 : 0.015;
            put(beams, p.ax + dx * mid, WIRE_HEIGHT, p.az + dz * mid, half, thick, thick);
            if (p.armed)
              put(arcs, p.ax + dx * mid, WIRE_HEIGHT, p.az + dz * mid, half, 0.17 * flicker, 0.17 * flicker);
          }
        }
      }
      for (const b of colorBatches) {
        if (b.instanceColor && b.count > 0) {
          b.instanceColor.clearUpdateRanges();
          b.instanceColor.addUpdateRange(0, b.count * 3);
          b.instanceColor.needsUpdate = true;
        }
      }
      if (staticDirty) {
        for (const b of staticBatches) {
          b.visible = b.count > 0;
          if (b.count > 0) {
            b.instanceMatrix.clearUpdateRanges();
            b.instanceMatrix.addUpdateRange(0, b.count * 16);
            b.instanceMatrix.needsUpdate = true;
          }
        }
      }
      for (const b of dynamicBatches) {
        b.visible = b.count > 0;
        if (b.count > 0) {
          b.instanceMatrix.clearUpdateRanges();
          b.instanceMatrix.addUpdateRange(0, b.count * 16);
          b.instanceMatrix.needsUpdate = true;
        }
      }
    },
    dispose() {
      group.removeFromParent();
      for (const b of batches) {
        b.geometry.dispose();
        (b.material as THREE.Material).dispose();
        b.dispose();
      }
    },
  };
}
