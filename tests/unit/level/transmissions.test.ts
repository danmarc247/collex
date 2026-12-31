import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { transmission } from '../../../src/game/view/level/transmissions';

const video = Object.assign(new EventTarget(), {
  play: vi.fn(async () => {}),
  pause: vi.fn(),
  load: vi.fn(),
  hasAttribute: () => true,
  readyState: 2,
  removeAttribute: vi.fn(),
  // A film asks for the next picture again and again.
  requestVideoFrameCallback: (next: () => void) => setTimeout(next, 5),
  cancelVideoFrameCallback: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
});

beforeEach(() => {
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false, createElement: () => video }));
  video.play.mockClear();
  video.pause.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

const film = () => transmission('spine', () => new THREE.Material(), new THREE.Mesh());

test('no film starts while a boss is introduced; it starts afterwards', () => {
  const wall = film();
  wall.update(true, false, true);
  expect(video.play).not.toHaveBeenCalled();
  wall.update(true, false, false);
  expect(video.play).toHaveBeenCalledTimes(1);
  wall.dispose();
});

test('a film that runs goes on during an introduction, and stops out of sight as always', () => {
  const wall = film();
  wall.update(true, false);
  wall.update(true, false, true);
  expect(video.pause).not.toHaveBeenCalled();
  wall.update(false, false, true);
  expect(video.pause).toHaveBeenCalledTimes(1);
  wall.dispose();
});

test('behind the loading screen a film opens, shows its first picture and stops; in play it only goes on', async () => {
  const still = new THREE.Material();
  const motion = new THREE.Material();
  const bind = vi.fn(() => motion);
  const wall = new THREE.Mesh(new THREE.BufferGeometry(), still);
  const film = transmission('spine', bind, wall);
  // No 'playing' yet: the first picture can come before it.
  await film.open();
  expect(bind).toHaveBeenCalledTimes(1);
  expect(video.pause).toHaveBeenCalledTimes(1);
  // The warm-up compiles what hangs on the wall.
  expect(wall.material).toBe(motion);

  film.update(true, false);
  video.dispatchEvent(new Event('playing'));
  expect(video.play).toHaveBeenCalledTimes(2);
  film.update(false, false);
  expect(wall.material, 'out of sight it keeps its material').toBe(motion);
  expect(bind).toHaveBeenCalledTimes(1);

  film.update(true, true);
  expect(wall.material, 'calm mode shows the still picture').toBe(still);
  film.update(true, false);
  expect(wall.material).toBe(motion);
  film.dispose();
  expect(wall.material).toBe(still);
});

test('blocked playback releases the loading screen without waiting for a picture', async () => {
  vi.useFakeTimers();
  const wall = film();
  try {
    video.play.mockRejectedValueOnce(new DOMException('blocked', 'NotAllowedError'));
    let done = false;
    const opening = wall.open().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(true);
    await opening;
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    wall.dispose();
    vi.useRealTimers();
  }
});

test('a decoded picture can warm the wall before the browser presents a video frame', async () => {
  vi.useFakeTimers();
  const wall = film();
  try {
    let done = false;
    const opening = wall.open().then(() => {
      done = true;
    });
    video.dispatchEvent(new Event('loadeddata'));
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(true);
    await opening;
    expect(Reflect.get(video, 'preload')).toBe('auto');
  } finally {
    wall.dispose();
    vi.useRealTimers();
  }
});

test('a picture announced before it counts as loaded still puts the film on the wall', async () => {
  const motion = new THREE.Material();
  const wall = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.Material());
  const early = transmission('spine', () => motion, wall);
  try {
    video.readyState = 1;
    const opening = early.open();
    setTimeout(() => {
      video.readyState = 2;
      video.dispatchEvent(new Event('loadeddata'));
    }, 30);
    await opening;
    expect(wall.material).toBe(motion);
  } finally {
    video.readyState = 2;
    early.dispose();
  }
});

test('a timed-out projection keeps the compiled mural instead of adding a shader during play', async () => {
  vi.useFakeTimers();
  const bind = vi.fn(() => new THREE.Material());
  const wall = transmission('spine', bind, new THREE.Mesh());
  try {
    video.readyState = 1;
    const opening = wall.open();
    await vi.advanceTimersByTimeAsync(6100);
    await opening;
    video.readyState = 2;
    wall.update(true, false);
    video.dispatchEvent(new Event('playing'));
    expect(bind).not.toHaveBeenCalled();
  } finally {
    wall.dispose();
    video.readyState = 2;
    vi.useRealTimers();
  }
});
