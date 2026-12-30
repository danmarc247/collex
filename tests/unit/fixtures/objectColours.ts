/** Which shipped objects stand in which Zone, and how strong and bright their colours are there. */
import { readdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { chromaOf, lightnessOf } from '../../../src/game/view/level/harmony/colour';
import type { HarmonyRole } from '../../../src/game/view/level/harmony/finishes';
import { TILESET_LANDMARKS } from '../../../src/game/view/level/murals';
import { fieldFurniture } from '../../../src/game/view/level/props/fieldFurniture';
import { withVariety } from '../../../src/game/view/level/props/propVariety';
import { propSpecsFor } from '../../../src/game/view/level/props/tilesetProps';
import { SECONDARY_LANDMARKS } from '../../../src/game/view/level/stations/landmarkAnchor';
import { TILESET_IDS, TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';

const ASSETS = resolve(import.meta.dirname, '../../../public/assets');

export interface ObjectUse {
  readonly zone: TilesetId;
  readonly role: HarmonyRole;
  /** Kind of prop, or `landmark`. */
  readonly kind: string;
}

/** Every object file with the Zones in which the game draws it. The stations bring pictures and are not here. */
export function objectUses(): Map<string, ObjectUse[]> {
  const uses = new Map<string, ObjectUse[]>();
  for (const folder of ['props', 'landmarks'])
    for (const file of readdirSync(join(ASSETS, folder)).sort())
      if (file.endsWith('.glb') && !file.startsWith('grit_station_')) uses.set(`${folder}/${file}`, []);
  const add = (file: string, zone: TilesetId, role: HarmonyRole, kind: string) => {
    const known = uses.get(file);
    if (!known) throw new Error(`${zone} names ${file}, which is not shipped`);
    known.push({ zone, role, kind });
  };
  for (const zone of TILESET_IDS) {
    // The shared kit draws these kinds; the file named for them never appears.
    for (const [kind, model] of withVariety(zone, propSpecsFor(TILESETS[zone])))
      if (!fieldFurniture.has(kind))
        add(`props/${model}.glb`, zone, kind === 'barrel_red' ? 'explosive' : 'furniture', kind);
    for (const path of [TILESET_LANDMARKS[zone].landmarkGlb, SECONDARY_LANDMARKS[zone]])
      if (path) add(`landmarks/${basename(path)}`, zone, 'furniture', 'landmark');
  }
  return uses;
}

export interface ColourReading {
  /** Mean over the surface that does not glow: OKLab chroma and lightness. */
  readonly chroma: number;
  readonly lightness: number;
  /** Strongest colour that covers at least a hundredth of the surface. */
  readonly loudest: number;
  /** Share of the surface whose chroma is above `loud`. */
  readonly loudShare: number;
  /** Share of the surface that shines. */
  readonly glow: number;
}

/** Reads vertex colours, weighted by area. `loud`: chroma from which a surface counts as painted loudly. */
export function readColours(geometry: THREE.BufferGeometry, loud: number): ColourReading {
  const position = geometry.getAttribute('position');
  const colour = geometry.getAttribute('color');
  const light = geometry.getAttribute('aEmissive');
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const seen = new THREE.Color();
  const faces: [chroma: number, size: number][] = [];
  let [plain, shining, chroma, lightness] = [0, 0, 0, 0];
  for (let i = 0; i + 2 < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const size = b.cross(c).length() / 2;
    if (Math.max(light.getX(i), light.getY(i), light.getZ(i)) > 0.01) {
      shining += size;
      continue;
    }
    seen.setRGB(colour.getX(i), colour.getY(i), colour.getZ(i));
    const strength = chromaOf(seen);
    faces.push([strength, size]);
    plain += size;
    chroma += strength * size;
    lightness += lightnessOf(seen) * size;
  }
  faces.sort(([p], [q]) => q - p);
  let covered = 0;
  let loudest = 0;
  for (const [strength, size] of faces) {
    covered += size;
    loudest = strength;
    if (covered >= plain * 0.01) break;
  }
  const loudArea = faces.reduce((sum, [strength, size]) => sum + (strength > loud ? size : 0), 0);
  return {
    chroma: chroma / plain,
    lightness: lightness / plain,
    loudest,
    loudShare: loudArea / plain,
    glow: shining / (plain + shining),
  };
}
