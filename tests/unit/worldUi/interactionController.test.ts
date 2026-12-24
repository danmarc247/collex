import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { mergeBindings } from '../../../src/engine/bindings';
import { OUTPOST_04_TERMINAL_PLACEMENT, TerminalInteractionController } from '../../../src/game/worldUi';
import { createSim, destroySim } from '../../../src/sim/create';
import { Player, Position, Run } from '../../../src/sim/world/traits';

function movePlayer(sim: ReturnType<typeof createSim>, x: number, z: number): void {
  const player = sim.world.queryFirst(Player, Position);
  if (player) player.set(Position, { x, z });
}

describe('world-space UI: TerminalInteractionController', () => {
  test('activates on proximity, captures input, navigates keyboard-only, and disconnects cleanly', () => {
    const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
    const ctrl = new TerminalInteractionController(sim);
    try {
      // Outside range -> idle
      movePlayer(sim, OUTPOST_04_TERMINAL_PLACEMENT.x + 10, OUTPOST_04_TERMINAL_PLACEMENT.z);
      ctrl.update(sim, { timeSec: 0, reducedMotion: false, overlayOpen: false });
      expect(ctrl.getSnapshot().state).toBe('idle');
      expect(ctrl.tryActivate()).toBe(false);
      expect(ctrl.isCaptured()).toBe(false);

      // Inside range -> proximity, gameplay state unchanged
      const runBefore = { ...sim.world.get(Run) };
      movePlayer(sim, OUTPOST_04_TERMINAL_PLACEMENT.x, OUTPOST_04_TERMINAL_PLACEMENT.z + 1.5);
      ctrl.update(sim, { timeSec: 0.1, reducedMotion: false, overlayOpen: false });
      expect(ctrl.getSnapshot().state).toBe('proximity');
      expect(ctrl.canActivate()).toBe(true);
      expect(sim.world.get(Run)).toEqual(runBefore);

      // Activate -> captures input
      expect(ctrl.tryActivate()).toBe(true);
      expect(ctrl.isCaptured()).toBe(true);

      // Keyboard navigation works without mouse
      expect(ctrl.handleKeyDown('ArrowDown')).toBe(true);
      expect(ctrl.getSnapshot().selectedIndex).toBe(1);
      expect(ctrl.handleKeyDown('Enter')).toBe(true);
      expect(ctrl.getSnapshot().menu).toBe('equipment_register');

      // Escape disconnects cleanly and releases capture
      expect(ctrl.handleKeyDown('Escape')).toBe(true);
      expect(ctrl.isCaptured()).toBe(false);
      expect(ctrl.getSnapshot().state).toBe('proximity');
    } finally {
      ctrl.dispose();
      destroySim(sim);
    }
  });

  test('respects existing station priority and auto-disconnects on range exit, overlay open, or death', () => {
    const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
    const ctrl = new TerminalInteractionController(sim);
    try {
      movePlayer(sim, OUTPOST_04_TERMINAL_PLACEMENT.x, OUTPOST_04_TERMINAL_PLACEMENT.z + 1.2);
      const run = sim.world.get(Run);
      if (run) sim.world.set(Run, { ...run, nearStation: 'merchant' });
      ctrl.update(sim, { timeSec: 0, reducedMotion: false, overlayOpen: false });
      expect(ctrl.canActivate()).toBe(false);
      expect(ctrl.getSnapshot().state).toBe('idle');

      // Clear station -> terminal activates
      if (run) sim.world.set(Run, { ...run, nearStation: '' });
      ctrl.update(sim, { timeSec: 0.1, reducedMotion: false, overlayOpen: false });
      expect(ctrl.tryActivate()).toBe(true);

      // Opening a mutually exclusive HUD overlay disconnects terminal
      ctrl.update(sim, { timeSec: 0.2, reducedMotion: false, overlayOpen: true });
      expect(ctrl.isCaptured()).toBe(false);

      // Re-activate, then walk past disconnect hysteresis radius -> disconnects
      ctrl.update(sim, { timeSec: 0.3, reducedMotion: false, overlayOpen: false });
      expect(ctrl.tryActivate()).toBe(true);
      movePlayer(sim, OUTPOST_04_TERMINAL_PLACEMENT.x + 8, OUTPOST_04_TERMINAL_PLACEMENT.z);
      ctrl.update(sim, { timeSec: 0.4, reducedMotion: false, overlayOpen: false });
      expect(ctrl.isCaptured()).toBe(false);
      expect(ctrl.getSnapshot().state).toBe('idle');

      // Player incapacitation disconnects immediately
      movePlayer(sim, OUTPOST_04_TERMINAL_PLACEMENT.x, OUTPOST_04_TERMINAL_PLACEMENT.z + 1.2);
      ctrl.update(sim, { timeSec: 0.5, reducedMotion: false, overlayOpen: false });
      expect(ctrl.tryActivate()).toBe(true);
      const curRun = sim.world.get(Run);
      if (curRun) sim.world.set(Run, { ...curRun, flow: 'dead' });
      ctrl.update(sim, { timeSec: 0.6, reducedMotion: false, overlayOpen: false });
      expect(ctrl.isCaptured()).toBe(false);
    } finally {
      ctrl.dispose();
      destroySim(sim);
    }
  });

  test('handles pointer UV raycasting inside and outside screen bounds', () => {
    const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
    const ctrl = new TerminalInteractionController(sim, {
      viewOptions: { placement: { x: 0, z: 0, rotationY: 0 } },
    });
    try {
      movePlayer(sim, 0, 1.5);
      ctrl.update(sim, { timeSec: 0, reducedMotion: false, overlayOpen: false });
      ctrl.tryActivate();
      ctrl.update(sim, { timeSec: 0.05, reducedMotion: false, overlayOpen: false });

      const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
      camera.position.set(0, 2.2, 4.0);
      camera.lookAt(0, 1.72, 0.08);
      camera.updateMatrixWorld(true);

      // Pointer far outside screen clears hover and does not consume click
      expect(ctrl.handlePointerMove(0.95, 0.95, camera)).toBe(false);
      expect(ctrl.getSnapshot().hoveredIndex).toBeNull();
      expect(ctrl.handlePointerClick(0.95, 0.95, camera)).toBe(false);

      // Pointer at screen center hits the screen mesh
      const hit = ctrl.view.raycastScreenUv(0, 0, camera);
      expect(hit).not.toBeNull();
    } finally {
      ctrl.dispose();
      destroySim(sim);
    }
  });
});

describe('terminal keys follow the player bindings', () => {
  // Scenario: Rebound keys
  test('rebound up, down and interact work; the built-in keys stay', () => {
    const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
    const bindings = mergeBindings({ up: ['KeyI'], down: ['KeyK'], interact: ['KeyL'] });
    const ctrl = new TerminalInteractionController(sim, { bindings: () => bindings });
    try {
      ctrl.forceActivate();
      expect(ctrl.handleKeyDown('KeyK')).toBe(true);
      expect(ctrl.getSnapshot().selectedIndex).toBe(1);
      expect(ctrl.handleKeyDown('KeyI')).toBe(true);
      expect(ctrl.getSnapshot().selectedIndex).toBe(0);
      ctrl.handleKeyDown('ArrowDown');
      expect(ctrl.getSnapshot().selectedIndex).toBe(1);
      ctrl.handleKeyDown('KeyW');
      expect(ctrl.getSnapshot().selectedIndex).toBe(0);
      ctrl.handleKeyDown('ArrowDown');
      expect(ctrl.handleKeyDown('KeyL')).toBe(true);
      expect(ctrl.getSnapshot().menu).toBe('equipment_register');
    } finally {
      ctrl.dispose();
      destroySim(sim);
    }
  });
});
