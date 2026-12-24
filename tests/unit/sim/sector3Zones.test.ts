import { describe, expect, it } from 'vitest';
import {
  checkPointInLaserBeam,
  createPolarizedPrismState,
  LASER_PRISM_DEFAULT_DAMAGE_PER_HIT,
  LASER_PRISM_DEFAULT_HIT_COOLDOWN_TICKS,
  LASER_PRISM_DEFAULT_OPTIC_BUILDUP,
  LASER_PRISM_STEP_SECONDS,
  POLARIZED_PRISM_FLOOR_MATERIAL,
  stepLaserPrismSystem,
  traceLaserBeams,
} from '../../../src/sim/systems/laserPrism';
import { createSector3ProgressState, markSector3ZoneCleared } from '../../../src/sim/systems/sector3Progress';
import {
  createHubGalleryState,
  getHubGallerySnapshot,
  HUB_GALLERY_PORTAL_ANCHORS,
  HUB_GALLERY_TERMINALS,
  HUB_GALLERY_ZONE_PARAMS,
  stepHubGalleryState,
  syncHubGalleryPortalsWithProgress,
} from '../../../src/sim/systems/zones/hubGallery';
import {
  activateTriptychMonolith,
  BLOOM_GALLERY_COLOR_GRADING,
  createTriptychMonolithState,
  generateBloomGalleryLayout,
  MIRROR_FLOOR_PHYSICS,
  OPTIC_ZONE_SPECS,
  stepTriptychMonolithState,
} from '../../../src/sim/systems/zones/opticZones';

describe('Sector III — hub_gallery outpost (hubGallery.ts)', () => {
  it('initializes with safe zones active, enemy spawn director inactive, and 3 bi-directional portal anchors', () => {
    const state = createHubGalleryState(42);
    const snapshot = getHubGallerySnapshot(state);

    expect(state.zoneId).toBe('hub_gallery');
    expect(HUB_GALLERY_ZONE_PARAMS.safeZone).toBe(true);
    expect(HUB_GALLERY_ZONE_PARAMS.enemySpawnDirectorActive).toBe(false);
    expect(snapshot.currentZone).toBe('hub_gallery');
    expect(snapshot.safeZone).toBe(true);
    expect(snapshot.enemySpawnDirectorActive).toBe(false);
    expect(snapshot.activeTerminalIds.length).toBe(HUB_GALLERY_TERMINALS.length);
    expect(HUB_GALLERY_PORTAL_ANCHORS).toHaveLength(3);
    expect(snapshot.portalAnchors.every((p) => p.bidirectional)).toBe(true);
    expect(snapshot.portalAnchors.find((p) => p.targetZoneId === 'bloom_gallery')?.unlocked).toBe(true);
    expect(snapshot.portalAnchors.find((p) => p.targetZoneId === 'triptych_monolith')?.unlocked).toBe(false);
    expect(snapshot.portalAnchors.find((p) => p.targetZoneId === 'polarized_prism')?.unlocked).toBe(false);
  });

  it('opens the next portal once the zone before it is cleared, and counts fixed steps', () => {
    const progress = createSector3ProgressState({ outpost3Authorized: true });
    const cleared = markSector3ZoneCleared(progress, 'bloom_gallery', { tick: 120 }).state;
    const state = syncHubGalleryPortalsWithProgress(createHubGalleryState(7, progress), cleared);
    expect(state.portals.map((p) => p.unlocked)).toEqual([true, true, false]);
    expect(stepHubGalleryState(state, 30).tick).toBe(30);
    expect(stepHubGalleryState(state, 0)).toBe(state);
  });
});

describe('Sector III — bloom_gallery & triptych_monolith (opticZones.ts)', () => {
  it('generates deterministic bloom_gallery flora-optic obstacles, canopy arches, and color grading metadata', () => {
    const layoutA = generateBloomGalleryLayout(42);
    const layoutB = generateBloomGalleryLayout(42);
    const layoutOther = generateBloomGalleryLayout(99);

    expect(layoutA).toEqual(layoutB);
    expect(layoutA.floraNodes).not.toEqual(layoutOther.floraNodes);

    expect(layoutA.zoneId).toBe('bloom_gallery');
    expect(layoutA.colorGrading).toEqual(BLOOM_GALLERY_COLOR_GRADING);
    expect(layoutA.colorGrading.bloomStrength).toBeGreaterThan(0.5);
    expect(layoutA.colorGrading.refractionIndex).toBeGreaterThan(1.3);
    expect(layoutA.canopyArches.length).toBeGreaterThanOrEqual(2);
    expect(layoutA.obstacleCount).toBeGreaterThanOrEqual(1);

    // Verify all flora nodes respect spawn safe radius
    const [sx, sz] = layoutA.spawnPoint;
    for (const node of layoutA.floraNodes) {
      const dist = Math.hypot(node.x - sx, node.z - sz);
      expect(dist).toBeGreaterThanOrEqual(4.49);
    }
  });

  it('blocks triptych_monolith light wall until all 3 alignment monoliths are activated in correct sequence', () => {
    const state = createTriptychMonolithState(42);
    expect(state.gate.status).toBe('closed');
    expect(state.gate.blocksPath).toBe(true);

    // Out-of-order activation resets sequence and keeps gate closed
    const wrong = activateTriptychMonolith(state, 'right_panel');
    expect(wrong.gateOpened).toBe(false);
    expect(wrong.events[0]?.type).toBe('monolithSequenceReset');
    expect(wrong.state.gate.blocksPath).toBe(true);

    // Activate in correct sequence: left -> center -> right
    const step1 = activateTriptychMonolith(wrong.state, 'left_panel');
    expect(step1.events[0]?.type).toBe('monolithAligned');
    expect(step1.state.gate.blocksPath).toBe(true);

    const step2 = activateTriptychMonolith(step1.state, 'center_panel');
    expect(step2.events[0]?.type).toBe('monolithAligned');
    expect(step2.state.gate.blocksPath).toBe(true);

    const step3 = activateTriptychMonolith(step2.state, 'right_panel');
    expect(step3.gateOpened).toBe(true);
    expect(step3.state.gate.status).toBe('open');
    expect(step3.state.gate.blocksPath).toBe(false);
    expect(step3.events.some((e) => e.type === 'lightWallOpened')).toBe(true);
  });

  it('supports synchronized delay opening and timed auto-close in fixed steps', () => {
    let state = createTriptychMonolithState(7, { syncDurationTicks: 5, autoCloseTicks: 10 });
    state = activateTriptychMonolith(state, 'left_panel').state;
    state = activateTriptychMonolith(state, 'center_panel').state;
    const synced = activateTriptychMonolith(state, 'right_panel');

    expect(synced.state.gate.status).toBe('synchronizing');
    expect(synced.state.gate.blocksPath).toBe(true);
    expect(synced.events.some((e) => e.type === 'lightWallSyncStarted')).toBe(true);

    // 4 steps: still synchronizing
    const after4 = stepTriptychMonolithState(synced.state, 4);
    expect(after4.state.gate.status).toBe('synchronizing');
    expect(after4.gateOpened).toBe(false);

    // 5th step: opens and emits lightWallOpened
    const after5 = stepTriptychMonolithState(after4.state, 1);
    expect(after5.state.gate.status).toBe('open');
    expect(after5.gateOpened).toBe(true);
    expect(after5.state.gate.blocksPath).toBe(false);
    expect(after5.events.some((e) => e.type === 'lightWallOpened')).toBe(true);

    // 10 more steps: auto-closes and emits lightWallClosed
    const afterClose = stepTriptychMonolithState(after5.state, 10);
    expect(afterClose.state.gate.status).toBe('closed');
    expect(afterClose.state.gate.blocksPath).toBe(true);
    expect(afterClose.events.some((e) => e.type === 'lightWallClosed')).toBe(true);
  });

  it('exposes canonical mirror-floor PBR physics for polarized_prism', () => {
    const spec = OPTIC_ZONE_SPECS.polarized_prism;
    expect(spec.mirrorFloor).toEqual(MIRROR_FLOOR_PHYSICS);
    expect(spec.mirrorFloor?.roughness).toBe(0.05);
    expect(spec.mirrorFloor?.metalness).toBe(0.95);
    expect(POLARIZED_PRISM_FLOOR_MATERIAL.roughness).toBe(0.05);
    expect(POLARIZED_PRISM_FLOOR_MATERIAL.metalness).toBe(0.95);
  });
});

describe('Sector III — polarized_prism laser beams & rotating prisms (laserPrism.ts)', () => {
  it('traces deterministic raycast laser beam reflections, splits, and wall interceptions', () => {
    const beams = traceLaserBeams(
      [
        {
          id: 'emitter_1',
          origin: { x: 0, z: 10 },
          directionRad: 0, // +X
          angularVelocityRadPerSec: 0,
          maxRange: 50,
          beamRadius: 0.35,
          damagePerHit: 12,
          buildupPerHit: 18,
          active: true,
          colorHex: '#ff2a6d',
        },
      ],
      [
        {
          id: 'prism_reflect',
          position: { x: 10, z: 10 },
          radius: 0.5,
          // Normal at 135 deg (-0.707, +0.707) reflects (+1, 0) to (0, +1) (+Z)
          normalAngleRad: (3 * Math.PI) / 4,
          angularVelocityRadPerSec: 0,
          mode: 'reflect',
          deflectionAngleRad: Math.PI / 3,
        },
        {
          id: 'prism_split',
          position: { x: 10, z: 20 },
          radius: 0.5,
          normalAngleRad: 0,
          angularVelocityRadPerSec: 0,
          mode: 'split',
          deflectionAngleRad: Math.PI / 4,
        },
      ],
      [{ id: 'south_wall', a: { x: 0, z: 28 }, b: { x: 25, z: 28 } }],
      4,
    );

    // Segment 0: emitter -> prism_reflect
    expect(beams[0]?.hitKind).toBe('prism');
    expect(beams[0]?.hitTargetId).toBe('prism_reflect');
    expect(beams[0]?.bounceIndex).toBe(0);

    // Segment 1: prism_reflect -> prism_split along +Z
    expect(beams[1]?.hitKind).toBe('prism');
    expect(beams[1]?.hitTargetId).toBe('prism_split');
    expect(beams[1]?.bounceIndex).toBe(1);

    // Segments 2 & 3: split beams terminate on south_wall
    expect(beams).toHaveLength(4);
    expect(beams[2]?.bounceIndex).toBe(2);
    expect(beams[3]?.bounceIndex).toBe(2);
    expect(beams[2]?.hitKind).toBe('wall');
    expect(beams[3]?.hitKind).toBe('wall');
  });

  it('rotates crystal prisms in 1/60 s fixed steps and updates reflected beam geometry', () => {
    const initial = createPolarizedPrismState(42, {
      emitters: [
        {
          id: 'e1',
          origin: { x: 0, z: 10 },
          directionRad: 0,
          angularVelocityRadPerSec: 0,
          maxRange: 30,
          beamRadius: 0.35,
          damagePerHit: 12,
          buildupPerHit: 18,
          active: true,
          colorHex: '#ff2a6d',
        },
      ],
      prisms: [
        {
          id: 'p1',
          position: { x: 10, z: 10 },
          radius: 0.8,
          normalAngleRad: Math.PI / 4,
          angularVelocityRadPerSec: 1.2,
          mode: 'reflect',
          deflectionAngleRad: Math.PI / 3,
        },
      ],
      walls: [],
    });

    const stepped = stepLaserPrismSystem(initial, [], 30);
    const prismBefore = initial.prisms[0];
    const prismAfter = stepped.state.prisms[0];
    expect(prismBefore).toBeDefined();
    expect(prismAfter).toBeDefined();
    if (!prismBefore || !prismAfter) return;

    expect(prismAfter.normalAngleRad).toBeCloseTo(
      prismBefore.normalAngleRad + 1.2 * 30 * LASER_PRISM_STEP_SECONDS,
      6,
    );
    expect(stepped.state.beams[1]?.end).not.toEqual(initial.beams[1]?.end);
  });

  it('deals deterministic laser damage and buildup on 1 fixed step and enforces hit cooldown', () => {
    const state = createPolarizedPrismState(42, {
      emitters: [
        {
          id: 'hazard_beam',
          origin: { x: 0, z: 10 },
          directionRad: 0,
          angularVelocityRadPerSec: 0,
          maxRange: 30,
          beamRadius: 0.35,
          damagePerHit: LASER_PRISM_DEFAULT_DAMAGE_PER_HIT,
          buildupPerHit: LASER_PRISM_DEFAULT_OPTIC_BUILDUP,
          active: true,
          colorHex: '#ff2a6d',
        },
      ],
      prisms: [],
      walls: [],
    });

    const player = { id: 'player', position: { x: 8, z: 10 }, radius: 0.45, hp: 100 };
    expect(checkPointInLaserBeam(player.position, player.radius, state.beams)).not.toBeNull();

    // 1 fixed step -> deterministic HP reduction + optic buildup applied
    const step1 = stepLaserPrismSystem(state, [player], 1);
    expect(step1.events).toHaveLength(1);
    expect(step1.events[0]?.damageApplied).toBe(LASER_PRISM_DEFAULT_DAMAGE_PER_HIT);
    expect(step1.events[0]?.buildupApplied).toBe(LASER_PRISM_DEFAULT_OPTIC_BUILDUP);
    expect(step1.targetResults.player?.hp).toBe(100 - LASER_PRISM_DEFAULT_DAMAGE_PER_HIT);
    expect(step1.targetResults.player?.opticBuildup).toBe(LASER_PRISM_DEFAULT_OPTIC_BUILDUP);

    // Immediate next step within cooldown -> no additional damage
    const step2 = stepLaserPrismSystem(
      step1.state,
      [{ ...player, hp: step1.targetResults.player?.hp ?? 100 }],
      1,
    );
    expect(step2.events).toHaveLength(0);
    expect(step2.targetResults.player?.damageTaken).toBe(0);

    // Advance remaining cooldown ticks -> next hit triggers deterministically
    const afterCooldown = stepLaserPrismSystem(
      step2.state,
      [{ ...player, hp: step2.targetResults.player?.hp ?? 100 }],
      LASER_PRISM_DEFAULT_HIT_COOLDOWN_TICKS,
    );
    expect(afterCooldown.events).toHaveLength(1);
    expect(afterCooldown.targetResults.player?.hp).toBe(100 - LASER_PRISM_DEFAULT_DAMAGE_PER_HIT * 2);
  });
});

describe('Sector III — Full Determinism Check', () => {
  it('produces byte-identical serialized state for identical seed and step sequence across all Sector III modules', () => {
    const runAll = (seed: number) => {
      // 1. hub_gallery
      let hub = createHubGalleryState(seed);
      hub = stepHubGalleryState(hub, 45);

      // 2. bloom_gallery
      const bloom = generateBloomGalleryLayout(seed);

      // 3. triptych_monolith
      let triptych = createTriptychMonolithState(seed, {
        syncDurationTicks: 6,
        shuffleSequence: true,
      });
      for (const panelId of triptych.requiredSequence) {
        triptych = activateTriptychMonolith(triptych, panelId).state;
      }
      triptych = stepTriptychMonolithState(triptych, 10).state;

      // 4. polarized_prism
      const prismInit = createPolarizedPrismState(seed);
      const prismStep = stepLaserPrismSystem(
        prismInit,
        [{ id: 'player', position: { x: 8, z: 12 }, radius: 0.45, hp: 100 }],
        60,
      );

      return JSON.stringify({
        hub,
        bloom,
        triptych,
        prism: prismStep.state,
        prismEvents: prismStep.events,
      });
    };

    const runA = runAll(1337);
    const runB = runAll(1337);
    const runDifferentSeed = runAll(1338);

    expect(runA).toBe(runB);
    expect(runA).not.toBe(runDifferentSeed);
  });
});
