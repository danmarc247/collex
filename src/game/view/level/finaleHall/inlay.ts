import { abs, atan, float, length, max, mix, smoothstep, vec2, vec3 } from 'three/tsl';
import type { FloatNode, Vec2Node, Vec3Node } from '../../../../engine/fx';
import { HALL } from './layout';

/** Twelve drainage channels connect the chair to the condenser housings. Inset metal
 * shares the wet floor's lighting and lies under combat paint. No emission or animation. */
export function condenserInlay(p: Vec2Node, albedo: Vec3Node, rough: FloatNode) {
  const local = p.sub(vec2(HALL.centre.x, HALL.centre.z));
  const r = length(local);
  const angle = atan(local.y, local.x).mul(6 / Math.PI);
  const sector = abs(angle.add(0.5).fract().sub(0.5));
  const cross = sector.mul(r).mul(Math.PI / 6);
  const band = (d: FloatNode, w: number) => smoothstep(w, w + 0.032, abs(d)).oneMinus();
  const annulus = band(r.sub(12.55), 0.38).max(band(r.sub(3.12), 0.23));
  const outside = smoothstep(2.42, 2.52, r).mul(smoothstep(13.02, 13.12, r).oneMinus());
  const channel = band(cross, 0.19).mul(outside);
  const lip = band(cross.sub(0.16), 0.024).mul(outside);
  const divider = band(r.sub(12.94), 0.038)
    .max(band(r.sub(12.15), 0.026))
    .max(band(r.sub(3.36), 0.033));
  const teeth = band(positiveTick(angle), 0.065).mul(band(r.sub(12.56), 0.23));
  const breaks = smoothstep(0.04, 0.055, sector);
  const gold = divider.mul(breaks).max(teeth).max(lip.mul(0.5));
  const channelShade = max(annulus.mul(0.73), channel.mul(0.85));
  const steel = albedo.mul(float(1).sub(channelShade));
  return {
    albedo: mix(steel, vec3(0.071, 0.063, 0.054).mul(albedo.r.add(0.46)), gold) as Vec3Node,
    rough: mix(rough, float(0.37), channelShade.max(gold)) as FloatNode,
  };
}
const positiveTick = (angle: FloatNode) => angle.mul(12).add(0.5).fract().sub(0.5);
