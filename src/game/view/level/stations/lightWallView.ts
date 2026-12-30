/**
 * The light walls of a level: one merged mesh with one material and one mural, and one batch of light
 * on the floor. No real light, no shadow.
 *
 * A panel is a single face towards its room, so from behind it draws nothing. While the player stands
 * behind it, with the camera in front, it lies in the ground and leaves the fight in view.
 */

import {
  attribute,
  color,
  dot,
  float,
  fract,
  fwidth,
  luminance,
  mix,
  positionLocal,
  positionWorld,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { type AssetScope, estimateTextureVramBytes } from '../../../../engine/assets/memoryBudget';
import { activeAssetScope, residencyTracker } from '../../../../engine/assets/residency';
import type { FloatNode, Vec3Node } from '../../../../engine/fx';
import { glowsLikeALamp } from '../../../../engine/glow';
import { createAdditiveMaterial } from '../../../../engine/materials';
import type { Level } from '../../../../sim/level';
import { screenPlate } from '../../atmosphere';
import { sampleFloorMask } from '../floor/floorMask';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { type Print, wallPrint } from '../pictures/surface';
import type { TilesetSpec } from '../tilesets';
import { transmission, wallReel } from '../transmissions';
import type { LevelUniforms } from '../uniforms';
import { wallHeight } from '../walls/wallGeometry';
import { type LightWall, resolveLightWalls } from './lightWall';
import { evenTint, wallLevel, wallScroll } from './lightWallLight';
import { LIGHT, LIGHT_WALL, LIGHT_WALLS, type LightWallEntry } from './lightWallTuning';

export interface LightWallsPart {
  readonly walls: readonly LightWall[];
  readonly meshes: readonly THREE.Mesh[];
  /** `calm`: reduced motion or reduced flashing. `hold`: start no film now. */
  update(time: number, calm: boolean, frustum?: THREE.Frustum, hold?: boolean): void;
  dispose(): void;
}

export interface LightWallOptions {
  /** False on the minimal tier: the walls stand still and cast no light on the floor. */
  readonly lively: boolean;
  readonly playback?: boolean;
  /** Calm mode: the film stays shut. */
  readonly calm?: boolean;
}

/** Four corners per panel: `aAt` metres across and up, `aHalf` half its width and its top, `aPick` its number. */
export function buildPanels(walls: readonly LightWall[]): THREE.BufferGeometry {
  const n = walls.length * 4;
  const data = {
    position: new Float32Array(n * 3),
    aAt: new Float32Array(n * 2),
    aHalf: new Float32Array(n * 2),
    aFace: new Float32Array(n * 3),
    aPick: new Float32Array(n * 3),
  };
  const index: number[] = [];
  walls.forEach((w, k) => {
    const corners = [
      [-1, w.foot],
      [1, w.foot],
      [1, w.top],
      [-1, w.top],
    ] as const;
    corners.forEach(([side, y], c) => {
      const i = k * 4 + c;
      const across = (side * w.width) / 2;
      // Seen from the room, `across` runs from left to right.
      data.position.set([w.x + w.nz * across, y, w.z - w.nx * across], i * 3);
      data.aAt.set([across, y], i * 2);
      data.aHalf.set([w.width / 2, w.top], i * 2);
      data.aFace.set([w.nx, w.nz, w.x * w.nx + w.z * w.nz], i * 3);
      data.aPick[i * 3 + k] = 1;
    });
    const v = k * 4;
    index.push(v, v + 1, v + 2, v, v + 2, v + 3);
  });
  const g = new THREE.BufferGeometry();
  const size = { position: 3, aAt: 2, aHalf: 2, aFace: 3, aPick: 3 } as const;
  for (const key of Object.keys(size) as (keyof typeof size)[])
    g.setAttribute(key, new THREE.BufferAttribute(data[key], size[key]));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/** 0 while the player is in front of the panel, 1 once they stand on floor behind it. */
function sunk(u: LevelUniforms): FloatNode {
  const face = attribute('aFace', 'vec3');
  const front = dot(u.focus.xz, face.xy).sub(face.z);
  return smoothstep(0, LIGHT_WALL.sinkWithin, front.negate()) as FloatNode;
}

interface Panel {
  /** Metres from the middle, height above the floor, share of the visible height (0 at the rim). */
  readonly x: FloatNode;
  readonly y: FloatNode;
  readonly v: FloatNode;
  readonly half: FloatNode;
  readonly top: FloatNode;
  readonly shown: FloatNode;
}

function panelNodes(material: THREE.NodeMaterial, u: LevelUniforms, rim: number): Panel {
  const at = varying(attribute('aAt', 'vec2'));
  const half = varying(attribute('aHalf', 'vec2'));
  const down = sunk(u);
  // Deep enough that even the panel of a hub ends below the floor.
  material.positionNode = positionLocal.sub(vec3(0, down.mul(14), 0));
  return {
    x: at.x as FloatNode,
    y: at.y as FloatNode,
    v: at.y.sub(rim).div(half.y.sub(rim)) as FloatNode,
    half: half.x as FloatNode,
    top: half.y as FloatNode,
    shown: varying(float(1).sub(down)) as FloatNode,
  };
}

/** The place on the lit part of the wall in heights of it, 0 in the middle. */
const onWall = (p: Panel, rim: number) => vec2(p.x.div(p.top.sub(rim)), p.v.sub(0.5));

/** The kind only sets numbers, so all lit walls share one shader program, but for the picture of the Zone. */
export function createLitMaterial(
  entry: LightWallEntry,
  mural: THREE.Texture,
  u: LevelUniforms,
  rim: number,
  film?: THREE.VideoTexture,
  print?: Print,
) {
  const levels = uniform(new THREE.Vector3(1, 1, 1));
  const scroll = uniform(0);
  const tint = uniform(new THREE.Vector3(...evenTint(entry.tint)));
  const brightness = uniform(entry.brightness);
  const stripes = uniform(entry.kind === 'scan' ? 1 : 0);
  const mullions = uniform(entry.kind === 'triptych' ? 1 : 0);

  const m = new THREE.MeshBasicNodeMaterial({ color: 0x000000 });
  m.name = 'light-wall';
  const p = panelNodes(m, u, rim);
  const across = p.x.div(p.half).mul(0.5).add(0.5);
  const still = texture(mural, vec2(across, p.v.add(scroll))).rgb;
  // Preserve the scanned grain and tint. The moving light is one layer of the original print.
  const picture = film ? mix(still, texture(film, vec2(across, p.v.clamp(0, 1))).rgb, 0.64) : still;

  // Fine lines, which turn into their even mean where they are too narrow for the screen.
  const { period, duty, dark } = LIGHT.stripe;
  const line = p.x.div(period);
  const fine = mix(dark, 1, step(duty, fract(line)));
  const lines = mix(fine, float(dark + (1 - dark) * (1 - duty)), smoothstep(0.12, 0.3, fwidth(line)));
  const third = p.x.abs().sub(p.half.div(3)).abs();
  const bars = float(1).sub(smoothstep(LIGHT.mullion / 2, LIGHT.mullion / 2 + 0.02, third));

  const bare = mix(picture, tint.mul(luminance(picture)), 0.5) as Vec3Node;
  const colour = print ? print.onLight(onWall(p, rim), bare) : bare;
  // The renderer reads an emissive node on every material; the types name it only on lit ones.
  const glowing = m as unknown as THREE.MeshStandardNodeMaterial;
  glowing.emissiveNode = colour
    .mul(brightness)
    .mul(mix(1, lines, stripes))
    .mul(float(1).sub(bars.mul(mullions)))
    .mul(dot(levels, varying(attribute('aPick', 'vec3'))))
    // Dark up to the top of the room's wall: the gap in front of the panel stays black.
    .mul(step(0, p.v))
    .mul(p.shown);
  glowsLikeALamp(glowing);
  return { material: m, levels, scroll };
}

/** A black slab with one hairline frame and an optional non-emissive ink plate, for the white tilesets. */
function createInkMaterial(
  u: LevelUniforms,
  rim: number,
  film?: THREE.VideoTexture,
  print?: Print,
  plate?: THREE.Texture | null,
): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial();
  m.name = 'light-wall-ink';
  // The pale haze of these tilesets would turn the ink grey.
  m.fog = false;
  const p = panelNodes(m, u, rim);
  const { slab, frame, width, inset } = LIGHT.ink;
  const inward = p.half.sub(p.x.abs()).min(p.top.sub(p.y)).min(p.y.sub(rim)).sub(inset);
  const on = step(0, inward).mul(step(inward, width));
  const rgb = (hex: number) => {
    const c = new THREE.Color(hex);
    return vec3(c.r, c.g, c.b);
  };
  const texUv = vec2(p.x.div(p.half).mul(0.5).add(0.5), p.v.clamp(0, 1));
  const inside = step(width * 2, inward);
  const basePlate = plate ? mix(rgb(slab), texture(plate, texUv).rgb.mul(0.42), inside) : rgb(slab);
  const paper = film ? basePlate.add(texture(film, texUv).rgb.mul(0.24).mul(step(width, inward))) : basePlate;
  // The drawing stays inside the frame.
  const drawn = print
    ? mix(paper, print.onSlab(onWall(p, rim), paper as Vec3Node), step(width * 4, inward))
    : paper;
  m.colorNode = mix(drawn, rgb(frame), on);
  return m;
}

function createSpill(
  walls: readonly LightWall[],
  entry: LightWallEntry,
  level: Level,
  mask: THREE.DataTexture,
) {
  const { reach, extra, strength, lead } = LIGHT.spill;
  const batch = new QuadBatch(walls.length, [
    { name: 'aFrom', size: 4 },
    { name: 'aSize', size: 2 },
    { name: 'aLevel', size: 1, dynamic: true },
  ]);
  walls.forEach((w, i) => {
    const start = w.toFloor - lead;
    batch.set('aFrom', i, w.x + w.nx * start, w.z + w.nz * start, w.nx, w.nz);
    batch.set('aSize', i, w.width + extra, reach + lead);
    batch.set('aLevel', i, 1);
  });
  const corner = cornerAttr();
  const from = attribute('aFrom', 'vec4');
  const size = attribute('aSize', 'vec2');
  const m = createAdditiveMaterial('light-wall-spill');
  const across = corner.x.mul(size.x);
  const into = corner.y.mul(size.y);
  m.positionNode = vec3(
    from.x.add(from.w.mul(across)).add(from.z.mul(into)),
    0.027,
    from.y.sub(from.z.mul(across)).add(from.w.mul(into)),
  );
  // Metres along the wall and into the room. The light rises before 0: a hard start is a bright bar on dark floor.
  const at = varying(vec2(across, into.sub(lead)));
  const rise = smoothstep(-lead, 0, at.y);
  const ends = smoothstep(0, 1.5, varying(size.x).mul(0.5).sub(at.x.abs()));
  const tint = new THREE.Color(entry.tint);
  m.colorNode = vec3(tint.r, tint.g, tint.b)
    .mul(strength)
    .mul(float(1).sub(at.y.max(0).div(reach)).max(0).pow(2))
    .mul(rise)
    .mul(ends)
    .mul(varying(attribute('aLevel', 'float')))
    .mul(sampleFloorMask(mask, level, positionWorld.xz).r);
  return { batch, material: m, mesh: quadMesh(batch, m, 'light-wall-spill') };
}

const siteUrl = (file: string): string => `${import.meta.env.BASE_URL.replace(/\/$/, '')}${file}`;

interface MuralCacheEntry {
  scope: AssetScope | undefined;
  promise: Promise<THREE.Texture | null>;
}

let muralLoader: THREE.TextureLoader | null = null;
const muralCache = new Map<string, MuralCacheEntry>();
const muralKey = (file: string) => `surface:mural:${file}`;

residencyTracker.registerAbandoner((active) => {
  for (const entry of muralCache.values()) {
    if (entry.scope !== 'core' && entry.scope !== active) entry.scope = undefined;
  }
});

function getMuralLoader(): THREE.TextureLoader {
  if (!muralLoader) muralLoader = new THREE.TextureLoader();
  return muralLoader;
}

function loadMural(file: string): Promise<THREE.Texture | null> {
  const scope: AssetScope = activeAssetScope() ?? 'core';
  const key = muralKey(file);
  const existing = muralCache.get(file);
  if (existing) {
    if (existing.scope !== 'core') existing.scope = scope;
    if (residencyTracker.touch(key)) residencyTracker.setScope(key, existing.scope);
    return existing.promise;
  }

  const forget = () => {
    if (muralCache.get(file) === entry) muralCache.delete(file);
  };
  const promise = getMuralLoader()
    .loadAsync(siteUrl(file))
    .then((map) => {
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = 8;
      if (entry.scope === undefined) {
        forget();
        map.dispose();
        return null;
      }
      const img = map.image as { width?: number; height?: number } | undefined;
      const w = typeof img?.width === 'number' ? img.width : 0;
      const h = typeof img?.height === 'number' ? img.height : 0;
      residencyTracker.register({
        key,
        kind: 'surface',
        scope: entry.scope,
        estimatedBytes: estimateTextureVramBytes(w, h, map.generateMipmaps !== false),
        dispose() {
          forget();
          map.dispose();
        },
      });
      return map;
    })
    .catch(() => {
      forget();
      return null;
    });
  const entry: MuralCacheEntry = { scope, promise };
  muralCache.set(file, entry);
  return promise;
}

/** Null when the level has none, or when the mural cannot be loaded. */
export async function createLightWalls(
  level: Level,
  tileset: TilesetSpec,
  u: LevelUniforms,
  mask: THREE.DataTexture,
  { lively, playback, calm }: LightWallOptions,
): Promise<LightWallsPart | null> {
  const entry = LIGHT_WALLS[tileset.id];
  const walls = resolveLightWalls(level, tileset.id);
  if (walls.length === 0) return null;
  const mural = entry.mural ? await loadMural(entry.mural) : null;
  if (entry.mural && !mural) return null;
  const plate = entry.plate ? await loadMural(entry.plate) : null;

  const rim = wallHeight(level, 0, 0, tileset);
  const print = lively && playback ? wallPrint(tileset.id, u) : undefined;
  const lit = mural ? createLitMaterial(entry, mural, u, rim, undefined, print) : null;
  const material = lit?.material ?? createInkMaterial(u, rim, undefined, print, plate);
  const geometry = buildPanels(walls);
  const panels = new THREE.Mesh(geometry, material);
  panels.name = 'light-walls';
  panels.matrixAutoUpdate = false;
  const reel = wallReel(tileset.id);
  // One walkable print in the Gallery. The tread joints interrupt the same film as the wall.
  const floor =
    lively && playback && tileset.id === 'hub_gallery'
      ? new THREE.Mesh(screenPlate(6.4, 3.2).rotateX(-Math.PI / 2), createAdditiveMaterial('light-floor'))
      : null;
  if (floor) {
    const w = walls[0] as LightWall;
    floor.name = 'light-floor';
    floor.visible = false;
    floor.position.set(level.start.x, 0.018, level.start.z);
    floor.rotation.y = Math.atan2(w.nx, w.nz);
    floor.updateMatrix();
    floor.matrixAutoUpdate = false;
  }
  let live: typeof lit = null;
  const projection =
    lively && playback && reel
      ? transmission(
          reel,
          (map) => {
            if (floor) {
              const cell = fract(uv().mul(vec2(8, 4)))
                .sub(0.5)
                .abs();
              const joint = float(1).sub(smoothstep(0.454, 0.493, cell.x.max(cell.y)));
              const exposure = luminance(texture(map, uv()).rgb);
              floor.material.colorNode = color(0xb088ff)
                .mul(exposure.sqrt().mul(0.68).add(0.055))
                .mul(joint)
                .mul(sampleFloorMask(mask, level, positionWorld.xz).r);
              floor.material.needsUpdate = true;
            }
            if (!mural) return createInkMaterial(u, rim, map, print, plate);
            live = createLitMaterial(entry, mural, u, rim, map, print);
            if (lit) live.levels.value = lit.levels.value;
            return live.material;
          },
          panels,
        )
      : null;
  const spill = lit && lively ? createSpill(walls, entry, level, mask) : null;
  if (!calm) await projection?.open();
  const height = (walls[0] as LightWall).top - rim;
  const prevLevels = new Float64Array(walls.length).fill(1);

  return {
    walls,
    meshes: [panels, ...(spill ? [spill.mesh] : []), ...(floor ? [floor] : [])],
    update(time, calm, frustum, hold) {
      projection?.update(
        !frustum || frustum.intersectsObject(panels) || (!!floor && frustum.intersectsObject(floor)),
        calm,
        hold,
      );
      if (floor) floor.visible = panels.material !== material;
      if (!lit || !lively) return;
      lit.scroll.value = wallScroll(entry.kind, time, height);
      if (live) live.scroll.value = lit.scroll.value;
      let dirty = false;
      for (let i = 0; i < walls.length; i++) {
        const strength = wallLevel(entry.flicker, i, time, calm);
        if (strength !== prevLevels[i]) {
          prevLevels[i] = strength;
          lit.levels.value.setComponent(i, strength);
          spill?.batch.set('aLevel', i, strength);
          dirty = true;
        }
      }
      if (dirty) spill?.batch.touch('aLevel');
    },
    dispose() {
      floor?.removeFromParent();
      floor?.geometry.dispose();
      floor?.material.dispose();
      projection?.dispose();
      panels.removeFromParent();
      geometry.dispose();
      material.dispose();
      spill?.mesh.removeFromParent();
      spill?.batch.dispose();
      spill?.material.dispose();
    },
  };
}
