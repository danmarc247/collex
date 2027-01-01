/**
 * The floor devices of Sectors II and III: shelter post, map projector, arches, Zone portals, plinths and console.
 * One file per Sector holds them all in one material, so any number of them fits into one drawing.
 */
import * as THREE from 'three/webgpu';
import { createTemplateCache } from '../../../../engine/assets';
import type { DisposalBag } from '../../../../engine/disposalBag';
import { ZONE_PALETTES } from '../harmony/zonePalettes';
import {
  disposeGltfScene,
  loadStationFile,
  mapsOf,
  normalizeMeshPart,
  toNodeMaterial,
} from '../stations/stationModels';
import type { TilesetId } from '../tilesets';

export const DEVICES = {
  foundry: ['post', 'projector'],
  gallery: ['archPillar', 'archBeam', 'portalPillar', 'portalHead', 'plinth', 'pedestal', 'console'],
} as const;
export type DeviceSheet = keyof typeof DEVICES;
export type DeviceName = (typeof DEVICES)[DeviceSheet][number];

/** The outpost whose colours a file has. Every other place of the Sector tints them. */
const HOME = { foundry: 'hub_foundry', gallery: 'hub_gallery' } as const satisfies Record<
  DeviceSheet,
  TilesetId
>;
/** Where the file is needed. The Bloom Gallery has none of these devices. */
const PLACES: Partial<Record<TilesetId, DeviceSheet>> = {
  hub_foundry: 'foundry',
  sodium_lightbox: 'foundry',
  ferrofluid_forge: 'foundry',
  amber_dew: 'foundry',
  hub_gallery: 'gallery',
  triptych_monolith: 'gallery',
  polarized_prism: 'gallery',
};

const fileOf = (sheet: DeviceSheet): string => `assets/devices/${sheet}.glb`;

/** The device file of a place, below `public/`, or null. */
export function deviceFile(place: TilesetId): string | null {
  const sheet = PLACES[place];
  return sheet ? fileOf(sheet) : null;
}

export interface DeviceTemplate {
  readonly parts: ReadonlyMap<string, THREE.BufferGeometry>;
  readonly material: THREE.MeshStandardNodeMaterial;
}

const loadDevices = createTemplateCache<DeviceSheet, DeviceTemplate>(
  'device',
  async (sheet) => {
    const gltf = await loadStationFile(fileOf(sheet));
    const parts = new Map<string, THREE.BufferGeometry>();
    const kept = new Set<THREE.Texture>();
    try {
      gltf.scene.updateMatrixWorld(true);
      let material: THREE.MeshStandardNodeMaterial | null = null;
      gltf.scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        parts.set(o.name, normalizeMeshPart(o));
        material ??= toNodeMaterial(o.material as THREE.Material, `device-${sheet}`);
      });
      const missing = DEVICES[sheet].filter((name) => !parts.has(name));
      if (!material || missing.length) throw new Error(`${fileOf(sheet)} lacks ${missing.join(', ')}`);
      for (const map of mapsOf(material)) {
        if (!map) continue;
        if (sheet === 'gallery') map.anisotropy = 4;
        kept.add(map);
      }
      return { parts, material };
    } finally {
      disposeGltfScene(gltf.scene, kept);
    }
  },
  ({ parts, material }) => ({
    geometry: [...parts.values()],
    textures: mapsOf(material),
    materials: [material],
  }),
);

/** Multiplies the surfaces from the colours of the Sector's outpost to those of a Zone. Lamps keep theirs. */
export function tintOf(sheet: DeviceSheet, place: TilesetId): THREE.Color {
  const from = new THREE.Color(ZONE_PALETTES[HOME[sheet]].base);
  const to = new THREE.Color(ZONE_PALETTES[place].base);
  return new THREE.Color(to.r / from.r, to.g / from.g, to.b / from.b);
}

/** What a device mesh holds until its file is read: one empty triangle. The mesh stays hidden meanwhile. */
export function waitingDevice(bag: DisposalBag) {
  const geometry = bag.geometry(new THREE.BufferGeometry());
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
  const material = bag.material(new THREE.MeshStandardNodeMaterial());
  material.name = 'device-waiting';
  return { geometry, material };
}

export interface LoadedDevices {
  /** A copy of a device, on the ground at the origin. Whoever asks disposes it. */
  model(name: DeviceName): THREE.BufferGeometry;
  /** In the colours of the place. Whoever asks disposes it; the pictures belong to the cache. */
  readonly material: THREE.MeshStandardNodeMaterial;
}

/**
 * Reads the devices of a place and hands them to `build`, unless `gone` says that nobody waits any more.
 * Without the file the rest of the place works, so a failure is only reported.
 */
export async function mountDevices(
  sheet: DeviceSheet,
  place: TilesetId,
  gone: () => boolean,
  build: (devices: LoadedDevices) => void,
): Promise<void> {
  const template = await loadDevices(sheet);
  if (gone()) return;
  if (!template) {
    console.warn(`The devices of ${place} did not load`);
    return;
  }
  const material = template.material.clone();
  material.color.copy(tintOf(sheet, place));
  build({
    material,
    model(name) {
      const part = template.parts.get(name);
      if (!part) throw new Error(`No device ${name}`);
      return part.clone();
    },
  });
}
