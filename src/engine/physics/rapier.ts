/**
 * Rapier 3D WASM Physics Module (`@dimforge/rapier3d-compat@0.21.0`).
 *
 * Loaded lazily via dynamic `import()` so the WASM binary stays out of the first chunk.
 * Builds static hexagonal wall colliders & ground plane for each level, provides a kinematic
 * character controller (`moveCharacter`), and runs deterministic 1/60s dynamics for debris
 * and physical knockback impulses.
 */
import { HEX_R, hexToWorld } from '../../sim/hex';
import { cellIndex, type Level, Tile } from '../../sim/level/schema';
import { markUsed } from '../libraryRegistry';

export interface RapierPhysics {
  readonly ready: boolean;
  /** Rebuilds static hex wall colliders for a new level. */
  rebuildLevel(level: Level): void;
  /** Computes collision-resolved kinematic movement on XZ using Rapier's character controller. */
  moveCharacter(x: number, z: number, dx: number, dz: number): { x: number; z: number };
  /** Advances the Rapier physics world by one fixed 1/60s step. */
  step(): void;
  dispose(): void;
}

type RapierMod = typeof import('@dimforge/rapier3d-compat');

let rapierPromise: Promise<RapierMod> | null = null;

async function loadRapier(): Promise<RapierMod> {
  if (!rapierPromise) {
    rapierPromise = import('@dimforge/rapier3d-compat').then(async (mod) => {
      const api = (mod.default ?? mod) as RapierMod;
      await api.init();
      return api;
    });
  }
  return rapierPromise;
}

export async function createRapierPhysics(initialLevel?: Level): Promise<RapierPhysics> {
  markUsed('@dimforge/rapier3d-compat');
  const RAPIER = await loadRapier();
  let world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;

  let controller = world.createCharacterController(0.02);
  let playerBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.9, 0),
  );
  let playerCollider = world.createCollider(RAPIER.ColliderDesc.cylinder(0.8, 0.36), playerBody);

  function rebuildLevel(level: Level): void {
    world.free();
    world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = 1 / 60;
    controller = world.createCharacterController(0.02);

    // Solid ground plane.
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(level.w * 2, 0.25, level.h * 2).setTranslation(
        level.w * 0.5,
        -0.25,
        level.h * 0.5,
      ),
    );

    // Static hex wall colliders for every wall cell bordering playable floor.
    const pt = { x: 0, z: 0 };
    const wallHalf = HEX_R * 0.866;
    for (let row = 0; row < level.h; row++) {
      for (let col = 0; col < level.w; col++) {
        if (level.tiles[cellIndex(level, col, row)] !== Tile.WALL) continue;
        hexToWorld(col, row, pt);
        world.createCollider(RAPIER.ColliderDesc.cylinder(1.6, wallHalf).setTranslation(pt.x, 1.6, pt.z));
      }
    }

    playerBody = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(level.start.x, 0.9, level.start.z),
    );
    playerCollider = world.createCollider(RAPIER.ColliderDesc.cylinder(0.8, 0.36), playerBody);
  }

  if (initialLevel) rebuildLevel(initialLevel);

  return {
    ready: true,
    rebuildLevel,
    moveCharacter(x, z, dx, dz) {
      playerBody.setTranslation({ x, y: 0.9, z }, true);
      controller.computeColliderMovement(playerCollider, { x: dx, y: 0, z: dz });
      const move = controller.computedMovement();
      return { x: x + move.x, z: z + move.z };
    },
    step() {
      world.step();
    },
    dispose() {
      world.free();
    },
  };
}
