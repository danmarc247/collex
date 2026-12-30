import * as THREE from 'three/webgpu';
import type { TilesetId } from './tilesets';

const reels: Partial<Record<TilesetId, string>> = {
  projection_sanctuary: 'memory',
  hub_foundry: 'nerve',
  hub_gallery: 'plume',
  hub_bleach: 'reliquary',
  hub_collapse: 'eclipse',
  corroded_noir: 'shutters',
  cyanotype_vault: 'nerve',
  bloom_gallery: 'bloom',
  triptych_monolith: 'memory',
  astrolabe_abyss: 'orbits',
};
export function screenReel(id: TilesetId) {
  return reels[id] ?? null;
}

/** Decode on demand. A blocked codec, hidden tab or calm mode leaves the original mural intact. */
export function transmission(
  name: string,
  bind: (map: THREE.VideoTexture) => THREE.Material,
  mesh: THREE.Mesh,
) {
  const still = mesh.material;
  const video = document.createElement('video');
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.loop = true;
  video.preload = 'none';
  let map: THREE.VideoTexture | undefined;
  let motion: THREE.Material | undefined;
  let active = false,
    failed = false,
    disposed = false,
    wanted = false;
  function fail() {
    failed = true;
    sync();
  }
  function playing() {
    if (!active || disposed) return;
    if (!map) {
      map = new THREE.VideoTexture(video);
      map.colorSpace = THREE.SRGBColorSpace;
      motion = bind(map);
    }
    mesh.material = motion ?? still;
  }
  function sync() {
    const next = wanted && !document.hidden && !failed && !disposed;
    if (next === active) return;
    active = next;
    if (next) {
      if (!video.hasAttribute('src'))
        video.src = `${import.meta.env.BASE_URL}assets/transmissions/${name}.webm`;
      video.play().catch((e: unknown) => {
        if (active && !(e instanceof DOMException && e.name === 'AbortError')) fail();
      });
    } else {
      video.pause();
      mesh.material = still;
    }
  }
  video.addEventListener('playing', playing);
  video.addEventListener('error', fail);
  document.addEventListener('visibilitychange', sync);
  return {
    update(visible: boolean, calm: boolean) {
      wanted = visible && !calm;
      sync();
    },
    dispose() {
      disposed = true;
      sync();
      document.removeEventListener('visibilitychange', sync);
      video.removeEventListener('playing', playing);
      video.removeEventListener('error', fail);
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
      map?.dispose();
      motion?.dispose();
    },
  };
}
