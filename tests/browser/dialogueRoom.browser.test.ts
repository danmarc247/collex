import { PerspectiveCamera, Scene } from 'three/webgpu';
import { expect, test } from 'vitest';
import { dialogueRoom } from '../../src/game/game/dialogueRoom';
import { hexToWorld } from '../../src/sim/core';

test('approach, switch outposts, answer and replay in a fresh dialogue session', async () => {
  const scene = new Scene();
  const room = await dialogueRoom({ scene, camera: new PerspectiveCamera() });
  try {
    expect(scene.children).toHaveLength(29);
    room.update({ x: 0, z: 0 }, true);
    expect(room.interact()).toBe(false);
    for (const person of scene.children) {
      room.update(person.position, true);
      expect(room.interact()).toBe(true);
      expect(room.conversation()?.lines.length).toBeGreaterThan(0);
      room.close();
    }
    room.update(hexToWorld(20, 12), true);
    function select(label: string, value: string) {
      const el = document.querySelector<HTMLSelectElement>(`.dialogue-tools [aria-label="${label}"]`);
      if (!el) throw Error(label);
      el.value = value;
      el.dispatchEvent(new Event('change'));
    }
    select('Sector', 'II · Foundry');
    select('Story state', 'resistant');
    expect(room.interact()).toBe(true);
    expect(room.conversation()?.choices).toHaveLength(3);
    room.choose(1);
    expect(room.conversation()?.lines.at(-1)?.line).toContain('hospital stock');
    room.close();
    room.interact();
    expect(room.conversation()?.choices).toHaveLength(3);
  } finally {
    room.dispose();
  }
  expect(scene.children).toHaveLength(0);
  expect(document.querySelector('.dialogue-room')).toBeNull();
});
