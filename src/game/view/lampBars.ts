/**
 * What polished parts of figures mirror: the nearest lamps and light bars of the level, as upright bars. The camera follows the
 * player at one angle, so a picture of the surroundings would stand still on K-04 while they run. Here the
 * streak comes from where figure and lamp really are and travels over the part. No light, pass or texture of its own.
 *
 * Any figure material may use `lampStreak`; rough places give nothing, so no list of parts is needed.
 */
import {
  cameraWorldMatrix,
  clamp,
  exp,
  float,
  length,
  luminance,
  max,
  mix,
  positionViewDirection,
  positionWorld,
  smoothstep,
  uniformArray,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { whiteFloor } from './actors/hitTone';

type F = THREE.Node<'float'>;
type V = THREE.Node<'vec3'>;

/**
 * Metres and shares. `long`: height of a bar below the lamp's head. `wet`: how far its mirror image in the wet floor
 * goes on below. `level`: how much of the steepness of a ray counts, so that upright shells show a lamp as well.
 * `rough`: up to the first value a part is polished, from the second on it is matt. `body`: what white
 * lacquer keeps of its brightness on dark floors, or no streak could stand out from it, and `close` right beside a
 * lamp, where it would burn out; dark lacquer keeps all.
 */
export const LAMP_BAR = {
  count: 4,
  long: 1.7,
  wet: 1.4,
  level: 0.22,
  wide: 0.13,
  reach: 8,
  swap: 1.2,
  gain: 3.6,
  most: 0.9,
  body: 0.42,
  close: 0.24,
  rough: [0.24, 0.4],
  onWhite: 0.3,
  onBlack: 0.62,
} as const;

export interface Lamp {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly color: number;
  readonly intensity: number;
}

/** x, z, strength 0 to 1, height of the upper end. */
const places = Array.from({ length: LAMP_BAR.count }, () => new THREE.Vector4());
const tints = Array.from({ length: LAMP_BAR.count }, () => new THREE.Color(0xffffff));
const placeNode = uniformArray<'vec4'>(places, 'vec4');
const tintNode = uniformArray<'color'>(tints, 'color');
/** The nearest lamps, one more than are drawn: its distance is where the others have faded out. */
const nearest = new Int32Array(LAMP_BAR.count + 1);
const away = new Float32Array(LAMP_BAR.count + 1);

/** Takes the lamps nearest to (x, z). `levels`: how bright each is now; lamps beyond its end are steady. */
export function setLampBars(lamps: readonly Lamp[], levels: ArrayLike<number>, x: number, z: number): void {
  const { count, reach, swap, long } = LAMP_BAR;
  away.fill(reach);
  nearest.fill(-1);
  for (let i = 0; i < lamps.length; i++) {
    const lamp = lamps[i] as Lamp;
    const far = Math.hypot(lamp.x - x, lamp.z - z);
    if (far >= (away[count] as number)) continue;
    let j = count;
    for (; j > 0 && (away[j - 1] as number) > far; j--) {
      away[j] = away[j - 1] as number;
      nearest[j] = nearest[j - 1] as number;
    }
    away[j] = far;
    nearest[j] = i;
  }
  const end = away[count] as number;
  for (let j = 0; j < count; j++) {
    const place = places[j] as THREE.Vector4;
    const at = nearest[j] as number;
    const lamp = lamps[at];
    if (!lamp) {
      place.z = 0;
      continue;
    }
    // Whoever is about to be replaced is dark by then, so nothing jumps.
    const near = Math.min(1, (end - (away[j] as number)) / swap);
    const bright = 1 - Math.exp(-2 * lamp.intensity * (levels[at] ?? 1));
    place.set(lamp.x, lamp.z, near * bright, Math.max(lamp.y + 0.6, long));
    (tints[j] as THREE.Color).setHex(lamp.color);
  }
}

/** The bars as the shader reads them, for tests. */
export const lampBars = (): readonly THREE.Vector4[] => places;

export interface LampStreak {
  /** To add to the emission: the streak on dark floors. */
  readonly light: V;
  /** To add on white floors where the paint is black: there a lamp shows as a bright bar. */
  readonly dark: V;
  /** To multiply with the paint. On white floors a lamp shows as a soft dark bar in it instead. */
  readonly shade: F;
}

/** `normal` in view space: take the shape, with little of the normal map, or the streak breaks into dots. */
export function lampStreak(normal: V, rough: F, paint: V): LampStreak {
  const polish = smoothstep(LAMP_BAR.rough[0], LAMP_BAR.rough[1], rough).oneMinus();
  const ray = positionViewDirection.negate().reflect(normal).transformDirection(cameraWorldMatrix);
  const flat = max(length(ray.xz), 0.001);
  const way = ray.xz.div(flat);
  // Angle and height at which the bar still counts as hit; both blur with the roughness.
  const blur = rough.mul(rough).mul(1.6);
  let sum: V = vec3(0);
  let shade: F = float(0);
  let beside: F = float(0);
  for (let i = 0; i < LAMP_BAR.count; i++) {
    const bar = placeNode.element(i);
    const to = bar.xy.sub(positionWorld.xz);
    const far = max(length(to), 0.3);
    const spread = blur.add(float(LAMP_BAR.wide).div(far)).add(0.04);
    const aside = way.dot(to.div(far)).oneMinus().mul(2);
    const height = positionWorld.y.add(ray.y.div(flat).mul(far, LAMP_BAR.level));
    const soft = blur.mul(far).add(0.35);
    const along = smoothstep(soft.negate(), soft, height.sub(bar.w.sub(LAMP_BAR.long + LAMP_BAR.wet))).mul(
      smoothstep(soft.negate(), soft, height.sub(bar.w)).oneMinus(),
    );
    // Squared: the nearest lamp leads, so a shell shows one streak and not a row of them.
    const near = clamp(far.div(LAMP_BAR.reach).oneMinus(), 0, 1).pow2().mul(bar.z);
    const hit = exp(aside.negate().div(spread.mul(spread))).mul(along, near);
    beside = max(beside, near) as F;
    sum = sum.add(tintNode.element(i).mul(hit)) as unknown as V;
    shade = shade.add(exp(aside.negate().div(spread.mul(spread).mul(4))).mul(along, near)) as F;
  }
  const body = mix(float(LAMP_BAR.body), float(LAMP_BAR.close), smoothstep(0.2, 0.65, beside));
  return {
    dark: sum.mul(polish, LAMP_BAR.gain).min(vec3(LAMP_BAR.onBlack)).mul(whiteFloor) as unknown as V,
    light: sum.mul(polish, LAMP_BAR.gain).min(vec3(LAMP_BAR.most)).mul(whiteFloor.oneMinus()) as unknown as V,
    shade: mix(
      float(1),
      mix(
        mix(float(1), body, smoothstep(0.2, 0.6, luminance(paint))),
        clamp(shade, 0, 1).mul(LAMP_BAR.onWhite).oneMinus(),
        whiteFloor,
      ),
      polish,
    ) as F,
  };
}
