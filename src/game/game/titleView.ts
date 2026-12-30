/** The picture behind the title screen: a sculpture on black instead of the level. */
import * as THREE from 'three/webgpu';
import type { InputState } from '../../engine/input';
import type { TitleSculpture } from '../view/titleSculpture';
import type { LevelViews } from './levelViews';

/** Returns the per-frame update; call it after the camera has moved, because the title has a camera place of its own. */
export function createTitleView(deps: {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sculpture: TitleSculpture;
  levels: Pick<LevelViews, 'group' | 'rebuilding'>;
  input: Pick<InputState, 'pointer'>;
}): (shown: boolean, reducedMotion: boolean) => void {
  const { scene, camera, sculpture, levels, input } = deps;
  const black = new THREE.Color(0x000000);
  return (shown, reducedMotion) => {
    sculpture.setVisible(shown);
    const level = levels.group();
    if (shown) {
      if (level) level.visible = false;
      if (scene.background !== black) scene.background = black;
      camera.position.set(0, 0, 8.2);
      camera.lookAt(0, 0, 0);
      const { x, y } = input.pointer;
      sculpture.update(performance.now() * 0.001, x * 2 - 1, -(y * 2 - 1), reducedMotion);
    } else if (level && !levels.rebuilding && !level.visible) level.visible = true;
  };
}
