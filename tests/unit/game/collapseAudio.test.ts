import type * as THREE from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import type { PostControls } from '../../../src/engine/look';
import { createCollapseController, shouldPauseGameAudio } from '../../../src/game/collapse';

function stubCamera(): THREE.PerspectiveCamera {
  return {
    fov: 46,
    position: { set: vi.fn() },
    updateProjectionMatrix: vi.fn(),
    lookAt: vi.fn(),
  } as unknown as THREE.PerspectiveCamera;
}

function stubControls(): PostControls {
  return {
    collapse: 0,
    collapseSnap: 0,
    collapseTime: 0,
    fade: 0,
  } as unknown as PostControls;
}

describe('Collex-ae9: collapse audio pause & visibility guard', () => {
  it('invokes onEnter once on collapse entry, not on repeated starts or per-frame updates', () => {
    const onEnter = vi.fn();
    const collapse = createCollapseController({ onEnter });
    const camera = stubCamera();
    const controls = stubControls();

    expect(collapse.phase).toBe('idle');
    expect(onEnter).not.toHaveBeenCalled();

    collapse.start();
    expect(collapse.phase).toBe('running');
    expect(onEnter).toHaveBeenCalledTimes(1);

    // Calling start() again or stepping many frames must not re-fire onEnter.
    collapse.start();
    for (let i = 0; i < 10; i++) {
      collapse.update(1 / 60, camera, controls, { x: 0, z: 0 });
    }
    expect(onEnter).toHaveBeenCalledTimes(1);

    collapse.dispose();
  });

  it('keeps main game audio paused while tab is hidden or during any active collapse phase', () => {
    expect(shouldPauseGameAudio('visible', 'idle')).toBe(false);
    expect(shouldPauseGameAudio('hidden', 'idle')).toBe(true);
    expect(shouldPauseGameAudio('visible', 'running')).toBe(true);
    expect(shouldPauseGameAudio('visible', 'hold')).toBe(true);
    expect(shouldPauseGameAudio('visible', 'prompt')).toBe(true);
    expect(shouldPauseGameAudio('hidden', 'running')).toBe(true);
  });
});
