/**
 * The void outside the map: the real city, far below the film set, seen through rain.
 *
 * One large unlit plane under the level (fog off, it fogs itself). Procedural in world xz:
 * city blocks with lit window grids (mostly sodium, some cyan and magenta), dark streets with
 * a faint sodium centre glow and slowly moving car lights, all sinking into a blue rain haze
 * with drifting mist. The level's own fog colour is the haze colour, so the set's edge melts
 * into it. Two triangles, one draw call; animation runs on the shared time uniform.
 */
import {
  color,
  float,
  floor,
  fract,
  max,
  mix,
  mx_noise_float,
  positionWorld,
  smoothstep,
  step,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { hash12, hash22 } from '../../../../engine/fx/hash';
import type { Level } from '../../../../sim/level/schema';
import { ABYSS, ATMOSPHERE, LIGHTNING, PALETTE } from '../tuning';
import type { LevelUniforms } from '../uniforms';

export interface AbyssPart {
  readonly mesh: THREE.Mesh;
  dispose(): void;
}

export function createAbyss(level: Level, u: LevelUniforms): AbyssPart {
  const size = Math.max(level.w, level.h) + ABYSS.margin * 2;
  const geo = new THREE.PlaneGeometry(size, size);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicNodeMaterial();
  mat.name = 'abyss-city';
  mat.fog = false;
  mat.depthWrite = false;

  const p = positionWorld.xz;
  const t = u.airTime;

  // City blocks: block cells with streets between them.
  // Rows of blocks are staggered so the street grid never lines up into a checkerboard.
  const rowShift = hash12(vec2(floor(p.y.div(ABYSS.block)), 9.1));
  const bq = vec2(p.x.div(ABYSS.block).add(rowShift), p.y.div(ABYSS.block));
  const bcell = floor(bq);
  const bf = fract(bq);
  const street = ABYSS.street / ABYSS.block;
  const inBlock = step(street, bf.x).mul(step(street, bf.y));
  const bh = hash12(bcell.add(17.3));
  // Building height varies: taller blocks get a lighter, closer rooftop tone.
  // Each block splits into two or four buildings of different height (rooftop tone).
  const sub = floor(bf.mul(2));
  const bsub = hash12(bcell.mul(2).add(sub).add(5.7));
  const rooftop = mix(color(0x04070b), color(0x0b1019), bh.mul(0.5).add(bsub.mul(0.5)));
  // Lit windows only on the facade band of each building (seen at a slant from above).
  const sf = fract(bf.mul(2));
  const edge = max(sf.x.sub(0.5).abs(), sf.y.sub(0.5).abs());
  const facade = smoothstep(0.3, 0.44, edge);

  // Windows: grid inside blocks, a few lit, mostly sodium.
  const wq = p.div(ABYSS.window);
  const wcell = floor(wq);
  const wf = fract(wq);
  const wh = hash22(wcell);
  const lit = step(bh.mul(1.2).add(0.4).mul(ABYSS.litShare).oneMinus(), wh.x);
  const pane = smoothstep(0.5, 0.32, wf.x.sub(0.5).abs()).mul(smoothstep(0.5, 0.3, wf.y.sub(0.5).abs()));
  const hueRoll = hash12(wcell.add(3.1));
  const winCol = mix(
    mix(color(PALETTE.sodium), color(PALETTE.cyan), step(0.78, hueRoll)),
    color(PALETTE.magenta),
    step(0.93, hueRoll),
  );
  const flicker = mx_noise_float(vec3(wcell.x.mul(0.37), wcell.y.mul(0.37), t.mul(0.15)))
    .mul(0.25)
    .add(0.85);
  const windows = winCol.mul(lit).mul(pane).mul(inBlock).mul(facade).mul(wh.y.mul(0.8).add(0.4)).mul(flicker);

  // Streets: faint sodium glow along the middle, car lights crawling along them.
  const sx = bf.x.sub(street * 0.5).abs();
  const sy = bf.y.sub(street * 0.5).abs();
  const glowX = smoothstep(street * 0.5, 0, sx).mul(float(1).sub(inBlock));
  const glowY = smoothstep(street * 0.5, 0, sy).mul(float(1).sub(inBlock));
  const lane = max(glowX, glowY);
  const carsX = smoothstep(
    0.82,
    1,
    fract(
      p.y
        .div(7)
        .add(t.mul(0.35))
        .add(hash12(vec2(bcell.x, 1.7))),
    ),
  );
  const carsY = smoothstep(
    0.85,
    1,
    fract(
      p.x
        .div(9)
        .sub(t.mul(0.28))
        .add(hash12(vec2(2.3, bcell.y))),
    ),
  );
  const cars = glowX.pow(4).mul(carsX).add(glowY.pow(4).mul(carsY));
  const streetCol = color(PALETTE.sodium).mul(lane.pow(3).mul(0.12).add(cars.mul(0.9)));

  const city = rooftop.mul(inBlock).add(windows.mul(ABYSS.windowGain)).add(streetCol.mul(ABYSS.streetGain));

  // Rain haze: thicker close to the set edge (looking straight down through more rain), with
  // drifting mist banks.
  const mist = mx_noise_float(vec3(p.x.mul(0.035).add(t.mul(0.04)), p.y.mul(0.035), t.mul(0.03)))
    .mul(0.5)
    .add(0.5);
  const haze = color(ATMOSPHERE.fogHighColor).mul(mist.mul(0.9).add(0.4));
  const cx = level.w / 2;
  const cz = level.h / 2;
  const fromCentre = p
    .sub(vec2(cx, cz))
    .length()
    .div(size * 0.5);
  const thick = float(ABYSS.haze).add(mist.mul(0.25)).sub(fromCentre.mul(0.2)).clamp(0, 0.95);
  // Lightning: the haze lights up from above, cloud-shaped, rooftops catch it.
  const cloud = mx_noise_float(vec3(p.x.mul(0.012), p.y.mul(0.012), 4.2))
    .mul(0.5)
    .add(0.5);
  const flash = color(LIGHTNING.color).mul(u.lightning.mul(LIGHTNING.skyGain).mul(cloud.mul(0.8).add(0.2)));
  mat.colorNode = mix(city, haze, thick).add(flash);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'abyss-city';
  mesh.position.set(level.w / 2, -ABYSS.depth, level.h / 2);
  mesh.renderOrder = -10;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return {
    mesh,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
