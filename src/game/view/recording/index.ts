/**
 * Teddy Vasquez-Moll's unwiped off-duty recording of K-03 laughing (`story/act3.ink · ch12_menu`,
 * `chapter_12_021`). K-03 and K-04 share the same reissued chassis (`LORE.md` §3.2), so the cloud of
 * Gaussian splats is sampled from our own `k04_body` figure with no external scan or file.
 *
 * Prepared behind the loading curtain on `high` and `ultra` tiers so no shader compiles during play,
 * and disposed as soon as the 12.4 s playback finishes or the player leaves the Outpost.
 */
import * as THREE from 'three/webgpu';
import { gameBus } from '../../../engine/bus';
import type { TierName } from '../../../engine/quality';
import { walkable } from '../../../sim/world/nav';
import type { Sim } from '../../../sim/world/sim';
import type { ZonePalette } from '../level/harmony/zonePalettes';
import type { ViewContext } from '../types';
import { type Cloud, createCloud } from './cloud';
import { sampleFigure } from './figure';
import { SCORE } from './score';

const SPLAT_COUNT = 9216;
const SAMPLE_SEED = 0x4b03;
const REVIEW_ID = 'recorded-apparition';
const REVIEW_START_TIME = 0.9;
const LAUGH_PROMPT = 'Want to hear him laugh?';

export interface RecordingSpot {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface RecordingOptions {
  readonly allowTestMode?: boolean;
  readonly autoplay?: boolean;
  readonly count?: number;
}

export interface RecordingPart {
  readonly object: THREE.Object3D;
  readonly spot: RecordingSpot;
  readonly active: boolean;
  play(startAt?: number): void;
  update(dt: number, calm: boolean): void;
  dispose(): void;
}

export const isRecordingTier = (tier: TierName): boolean => tier === 'high' || tier === 'ultra';

export const recordingHue = (palette: ZonePalette): number => (palette.pale ? palette.ink : palette.accent);

export function isLaughLine(lines: readonly { readonly speaker: string; readonly line: string }[]): boolean {
  return lines.some((l) => l.speaker === 'dubbing' && l.line.includes(LAUGH_PROMPT));
}

function isReviewJump(): boolean {
  const search = typeof globalThis !== 'undefined' ? globalThis.location?.search : '';
  return typeof search === 'string' && new URLSearchParams(search).get('review') === REVIEW_ID;
}

/** Walkable spot beside the Acoustic Relay Booth (`dubbing`), clear of sign posts and turned to the camera. */
export function recordingSpot(sim: Pick<Sim, 'level' | 'nav'>): RecordingSpot | null {
  if (sim.level.theme !== 'hub') return null;
  const booth = sim.level.stations.find((s) => s.kind === 'dubbing');
  if (!booth) return null;
  const turn = (booth.rot * Math.PI) / 2;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const clearOfFixtures = (x: number, z: number): boolean =>
    sim.level.lights.every((l) => Math.hypot(l.x - x, l.z - z) > 1.45) &&
    sim.level.props.every((p) => Math.hypot(p.x - x, p.z - z) > 0.95);
  const offsets = [
    [0.35, -1.95],
    [0.35, 1.95],
    [1.65, -1.45],
    [1.65, 1.45],
    [1.1, -1.75],
    [1.1, 1.75],
    [1.8, 0],
  ] as const;
  for (const strict of [true, false]) {
    for (const [ahead, side] of offsets) {
      const x = booth.x + sin * ahead + cos * side;
      const z = booth.z + cos * ahead - sin * side;
      if (walkable(sim.nav, x, z) && (!strict || clearOfFixtures(x, z))) return { x, z, yaw: 0.68 };
    }
  }
  return null;
}

function findHeroMesh(scene: THREE.Object3D): THREE.SkinnedMesh | null {
  const found = scene.getObjectByName('k04_body') as THREE.SkinnedMesh | undefined;
  return found?.isSkinnedMesh ? found : null;
}

export function createRecording(
  ctx: Pick<ViewContext, 'renderer' | 'scene' | 'camera' | 'quality' | 'testMode' | 'reducedMotion'>,
  sim: Pick<Sim, 'level' | 'nav'>,
  palette: ZonePalette,
  opts: RecordingOptions = {},
): RecordingPart | null {
  if ((ctx.testMode && !opts.allowTestMode) || !isRecordingTier(ctx.quality.tier)) return null;
  const spot = recordingSpot(sim);
  if (!spot) return null;

  const count = opts.count ?? SPLAT_COUNT;
  let cloud: Cloud | null = createCloud({
    count,
    hue: recordingHue(palette),
    pale: palette.pale,
    fog: ctx.scene.fog,
  });

  const holder = new THREE.Group();
  holder.name = 'recording-anchor';
  holder.position.set(spot.x, 0, spot.z);
  holder.rotation.y = spot.yaw;
  holder.updateMatrix();
  holder.matrixAutoUpdate = false;
  cloud.object.visible = false;
  holder.add(cloud.object);

  // Compile compute sort / WebGL PBOs during loading; `pipeline.warm()` compiles the material in scenePass.
  cloud.prepare(ctx.renderer, ctx.camera);

  let playing = false;
  let filled = false;
  let elapsed = 0;
  const across = new THREE.Vector3(1, 0, 0);

  const releaseCloud = (): void => {
    if (!cloud) return;
    cloud.dispose();
    cloud = null;
    playing = false;
  };

  const ensureFilled = (): boolean => {
    if (filled) return true;
    if (!cloud) return false;
    const hero = findHeroMesh(ctx.scene);
    if (!hero) return false;
    cloud.fill(sampleFigure(hero, count, SAMPLE_SEED));
    filled = true;
    return true;
  };

  const play = (startAt = 0): void => {
    if (!cloud || playing) return;
    playing = true;
    elapsed = startAt;
  };

  const offLines = gameBus.on('story:lines', (lines) => {
    if (isLaughLine(lines)) play(0);
  });

  if (opts.autoplay ?? isReviewJump()) play(REVIEW_START_TIME);

  return {
    object: holder,
    spot,
    get active() {
      return playing && cloud !== null;
    },
    play,
    update(dt, calm) {
      if (!playing || !cloud) return;
      if (!ensureFilled()) return;
      elapsed += Math.max(0, dt);
      if (elapsed >= SCORE.end) {
        releaseCloud();
        return;
      }
      cloud.object.visible = true;
      ctx.camera.updateMatrixWorld();
      const e = ctx.camera.matrixWorld.elements;
      const wx = e[0] ?? 1;
      const wz = e[2] ?? 0;
      const len = Math.hypot(wx, wz) || 1;
      const rx = wx / len;
      const rz = wz / len;
      const c = Math.cos(spot.yaw);
      const s = Math.sin(spot.yaw);
      // Camera right vector expressed in the local XZ plane of the rotated anchor.
      across.set(rx * c - rz * s, 0, rx * s + rz * c);
      cloud.show(elapsed, calm, across, ctx.camera);
    },
    dispose() {
      offLines();
      releaseCloud();
      holder.removeFromParent();
    },
  };
}
