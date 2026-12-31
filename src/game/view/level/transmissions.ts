import * as THREE from 'three/webgpu';
import type { TilesetId } from './tilesets';

/** Outposts only: a Zone keeps its abstract picture on wall screens (pictures/). */
const reels: Partial<Record<TilesetId, string>> = {
  projection_sanctuary: 'memory',
  hub_foundry: 'nerve',
  hub_gallery: 'plume',
  hub_bleach: 'reliquary',
  hub_collapse: 'eclipse',
};
/** Showcase Zone light-wall loops that layer behind the Zone's drawn print. */
const zoneWallReels: Partial<Record<TilesetId, string>> = {
  corroded_noir: 'spine',
  ferrofluid_forge: 'ferro',
  astrolabe_abyss: 'armillary',
};
export function screenReel(id: TilesetId) {
  return reels[id] ?? null;
}
/** Silent looping projection for a place's light wall (Outposts and filmed showcase Zones). */
export function wallReel(id: TilesetId) {
  return reels[id] ?? zoneWallReels[id] ?? null;
}

/** Longest wait of a loading screen for a film. A late film keeps its still mural for this visit. */
const OPEN_WAIT = 6000;
/** HTMLMediaElement.HAVE_CURRENT_DATA. */
const HAS_PICTURE = 2;

/**
 * A film on a wall. A blocked codec or calm mode leaves the original mural intact. Out of sight it stands still but
 * stays on the wall: another material would have to be prepared in the middle of play.
 */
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
    quiet = false,
    wanted = false;
  let finishPicture: (() => void) | undefined;
  function fail() {
    failed = true;
    sync();
  }
  function playing() {
    if (!active || disposed) return;
    if (!map) {
      map = new THREE.VideoTexture(video);
      map.colorSpace = THREE.SRGBColorSpace;
      // Its first picture may be here already, and a film that is stopped sends no other.
      if (video.readyState >= HAS_PICTURE) map.needsUpdate = true;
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
      finishPicture?.();
      video.pause();
      if (quiet || failed || disposed) mesh.material = still;
    }
  }
  /** The next picture of the film is there, or the film is broken. */
  const picture = () =>
    new Promise<void>((resolve) => {
      let frame: number | undefined;
      const finish = () => {
        clearTimeout(timer);
        if (frame !== undefined) video.cancelVideoFrameCallback(frame);
        video.removeEventListener('loadeddata', finish);
        finishPicture = undefined;
        resolve();
      };
      finishPicture = finish;
      const timer = setTimeout(fail, OPEN_WAIT);
      // A covered video may have decoded the frame long before it is presented.
      video.addEventListener('loadeddata', finish, { once: true });
      if (typeof video.requestVideoFrameCallback === 'function')
        frame = video.requestVideoFrameCallback(() => {
          frame = undefined;
          // Some come before the picture counts as loaded; `loadeddata` follows then.
          if (video.readyState >= HAS_PICTURE) finish();
        });
    });
  video.addEventListener('playing', playing);
  video.addEventListener('error', fail);
  document.addEventListener('visibilitychange', sync);
  return {
    /** Behind the loading screen: opens the film, puts it on the wall with its first picture and stops it there. */
    async open(): Promise<void> {
      // Allow buffering to continue while the first picture is paused behind the loading screen.
      video.preload = 'auto';
      wanted = true;
      sync();
      if (active) await picture();
      // The picture can be here before the browser says that the film plays.
      if (video.readyState >= HAS_PICTURE) playing();
      if (disposed) return;
      wanted = false;
      sync();
    },
    /** `hold`: do not start now. Opening a film costs up to 0.1 s of picture; one that runs goes on. */
    update(visible: boolean, calm: boolean, hold = false) {
      wanted = visible && !calm && (active || !hold);
      if (calm !== quiet) {
        quiet = calm;
        if (!active) mesh.material = calm ? still : (motion ?? still);
      }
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
