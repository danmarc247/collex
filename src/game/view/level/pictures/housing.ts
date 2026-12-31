/**
 * What a picture hangs in: a deep steel box with a proud frame, a rain hood, screwed corners and a cable tail into
 * the wall. Matt body, brushed frame, polished bolts, in the materials of the Zone and with the drawn line of every other machine.
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { withContour } from '../../ink/edges';
import { contoursOn } from '../../ink/look';
import type { ZonePalette } from '../harmony/zonePalettes';
import { type Ring, type Skin, TubeBuilder } from '../roots/tube';
import type { PicturePlace } from './places';
import { mergeInSight, type SightBatch } from './sight';

/** Metres. */
const FRAME = { wide: 0.075, proud: 0.05, deep: 0.13 } as const;

interface Skins {
  readonly body: Skin;
  readonly frame: Skin;
  /** Bolts and collars: too small to flash. */
  readonly bright: Skin;
  readonly dark: Skin;
}

function skinsOf(palette: ZonePalette): Skins {
  const hue = (hex: number) => new THREE.Color(hex);
  const { base, second, metal, ink, pale } = palette;
  const steel = hue(metal).lerp(hue(ink), pale ? 0.1 : 0.45);
  return {
    bright: { color: steel, rough: 0.27, metal: 0.78 },
    body: { color: hue(pale ? base : second), rough: 0.72, metal: 0.12 },
    // Brushed, not a mirror: a flat rail would throw the hero's lamp back like a signal in a hue of its own.
    frame: { color: steel, rough: 0.46, metal: 0.5 },
    dark: { color: hue(ink), rough: 0.78, metal: 0.05 },
  };
}

type Triple = readonly [number, number, number];

function box(size: Triple, at: Triple, skin: Skin, tilt = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(...size).toNonIndexed();
  if (tilt) g.rotateX(tilt);
  g.translate(...at);
  const corners = g.getAttribute('position').count;
  const fill = (values: readonly number[]) =>
    new THREE.BufferAttribute(
      Float32Array.from({ length: corners * values.length }, (_, i) => values[i % values.length] as number),
      values.length,
    );
  g.setAttribute('color', fill(skin.color.toArray()));
  g.setAttribute('aEmissive', fill([0, 0, 0]));
  g.setAttribute('aPbr', fill([skin.rough, skin.metal]));
  return g;
}

/** A hose with ridges, from under the box back into the wall. */
function tail(out: TubeBuilder, x: number, half: number, skins: Skins): void {
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, -half - 0.02, -0.07),
    new THREE.Vector3(x + 0.02, -half - 0.24, -0.04),
    new THREE.Vector3(x + 0.05, -half - 0.44, -0.2),
    new THREE.Vector3(x + 0.05, -half - 0.46, -0.75),
  ]);
  const rings = Array.from({ length: 15 }, (_, i): Ring => {
    const collar = i < 2;
    return {
      at: path.getPointAt(i / 14),
      radius: collar ? 0.042 : i % 2 ? 0.033 : 0.026,
      skin: collar ? skins.bright : skins.dark,
    };
  });
  out.tube(rings, 5);
}

/** One housing round a glass that lies at z = 0 and looks along +z. */
function build({ width, height, kind, y, lean }: PicturePlace, skins: Skins): THREE.BufferGeometry {
  const { wide, proud, deep } = FRAME;
  const [w, h] = [width / 2, height / 2];
  const rail = proud + deep;
  const middle = proud - rail / 2;
  const parts = [
    box([width + wide, height + wide, deep - 0.01], [0, 0, -deep / 2 - 0.008], skins.body),
    box([width + wide * 2, wide, rail], [0, h + wide / 2, middle], skins.frame),
    box([width + wide * 2, wide, rail], [0, -h - wide / 2, middle], skins.frame),
    box([wide, height, rail], [w + wide / 2, 0, middle], skins.frame),
    box([wide, height, rail], [-w - wide / 2, 0, middle], skins.frame),
    ...[-1, 1].flatMap((x) =>
      [-1, 1].map((y) =>
        box([0.034, 0.034, 0.016], [x * (w + wide / 2), y * (h + wide / 2), proud + 0.008], skins.bright),
      ),
    ),
  ];
  if (kind === 'sign') {
    // The glass leans toward the player. Keep both stanchions plumb, on
    // the deck's rear corner plates and behind the face of the display.
    const length = y - 0.04;
    for (const x of [wide - w, w - wide]) {
      parts.push(
        box([0.076, length, 0.094], [x, -length / 2, -0.151], skins.frame).rotateX(lean),
        box([0.137, 0.29, 0.143], [x, -length + 0.145, -0.151], skins.body).rotateX(lean),
        box([0.108, 0.052, 0.126], [x, -0.49, -0.151], skins.bright).rotateX(lean),
      );
    }
  } else {
    parts.push(
      box([width + 0.3, 0.03, 0.27], [0, h + wide + 0.03, 0.03], skins.body, 0.14),
      box([0.62, 0.13, 0.12], [w - 0.36, -h - wide - 0.065, -0.05], skins.body),
      ...[0, 1, 2, 3].map((i) =>
        box([0.07, 0.02, 0.012], [w - 0.52 + i * 0.105, -h - wide - 0.065, 0.014], skins.dark),
      ),
      ...[-1, 1].map((x) => box([0.09, 0.16, 0.8], [x * w * 0.62, 0.1, -deep - 0.4], skins.dark)),
    );
    const hoses = new TubeBuilder();
    tail(hoses, w - 0.46, h + wide + 0.11, skins);
    tail(hoses, w - 0.32, h + wide + 0.11, skins);
    parts.push(hoses.build());
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/** The housings of all places in one drawing, in the space of the level. */
export function buildHousings(places: readonly PicturePlace[], palette: ZonePalette): SightBatch {
  const skins = skinsOf(palette);
  return mergeInSight(
    places.map((p) => {
      const shape = build(p, skins).applyMatrix4(matrixOf(p));
      return contoursOn() ? withContour(shape) : shape;
    }),
  );
}

export function matrixOf({ x, y, z, yaw, lean }: PicturePlace): THREE.Matrix4 {
  return new THREE.Matrix4()
    .makeRotationY(yaw)
    .multiply(new THREE.Matrix4().makeRotationX(-lean))
    .setPosition(x, y, z);
}
