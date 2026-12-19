/**
 * Comprehensive Unit Tests for Collex AI, Steering, Behavior Rules & Library Registry
 * using `power-assert` + Vitest.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { LOADED_LIBRARIES } from '../../src/engine/libraryRegistry';
import { computeKomputeSteer } from '../../src/sim/ai/komputeSteering';
import { evaluateTacticalIntent } from '../../src/sim/ai/sutraRules';
import { YukaEncounterCoordinator } from '../../src/sim/ai/yukaAgent';

describe('Sutra.js declarative tactical rule engine (@yantra-core/sutra)', () => {
  it('triggers boss_surge when an understudy boss drops below 45% HP', () => {
    const intent = evaluateTacticalIntent({
      kind: 'understudy',
      elite: false,
      dist: 4.5,
      attackRange: 2.4,
      hpRatio: 0.4,
      nearbyAllies: 2,
      alerted: true,
    });
    assert.strictEqual(intent, 'boss_surge');
  });

  it('triggers rally_pack for an unalerted elite within 11m', () => {
    const intent = evaluateTacticalIntent({
      kind: 'enforcer',
      elite: true,
      dist: 8.5,
      attackRange: 2.0,
      hpRatio: 1.0,
      nearbyAllies: 4,
      alerted: false,
    });
    assert.strictEqual(intent, 'rally_pack');
  });

  it('triggers retreat for a critically wounded non-elite heretic', () => {
    const intent = evaluateTacticalIntent({
      kind: 'heretic',
      elite: false,
      dist: 5.0,
      attackRange: 6.5,
      hpRatio: 0.2,
      nearbyAllies: 1,
      alerted: true,
    });
    assert.strictEqual(intent, 'retreat');
  });

  it('triggers kite when a ranged heretic or drone is too close', () => {
    const intent = evaluateTacticalIntent({
      kind: 'drone',
      elite: false,
      dist: 2.0,
      attackRange: 7.0,
      hpRatio: 0.9,
      nearbyAllies: 0,
      alerted: true,
    });
    assert.strictEqual(intent, 'kite');
  });

  it('triggers strike when a melee unit is inside attack range', () => {
    const intent = evaluateTacticalIntent({
      kind: 'standin',
      elite: false,
      dist: 1.6,
      attackRange: 1.8,
      hpRatio: 0.8,
      nearbyAllies: 2,
      alerted: true,
    });
    assert.strictEqual(intent, 'strike');
  });

  it('triggers flank when a fast runner has >=3 nearby pack allies at mid-range', () => {
    const intent = evaluateTacticalIntent({
      kind: 'runner',
      elite: false,
      dist: 4.2,
      attackRange: 1.5,
      hpRatio: 1.0,
      nearbyAllies: 4,
      alerted: true,
    });
    assert.strictEqual(intent, 'flank');
  });

  it('defaults to advance when out of range with no special condition', () => {
    const intent = evaluateTacticalIntent({
      kind: 'enforcer',
      elite: false,
      dist: 12.0,
      attackRange: 2.0,
      hpRatio: 1.0,
      nearbyAllies: 1,
      alerted: true,
    });
    assert.strictEqual(intent, 'advance');
  });
});

describe('Kompute spatial steering adapter (kompute)', () => {
  it('steers deterministically toward target and produces identical outputs for identical inputs', () => {
    const agent = { x: 0, z: 0, vx: 0, vz: 0, maxSpeed: 4 };
    const a = computeKomputeSteer(agent, 10, 0, 2.0, []);
    const b = computeKomputeSteer(agent, 10, 0, 2.0, []);
    assert.deepStrictEqual(a, b);
    assert.ok(a.ax > 0);
    assert.strictEqual(Math.round(a.az * 1000), 0);
  });

  it('applies inverse-distance separation away from crowded pack neighbors', () => {
    const agent = { x: 0, z: 0, vx: 0, vz: 0, maxSpeed: 4 };
    const noNeighbors = computeKomputeSteer(agent, 0, 10, 0, []);
    const crowdedEast = computeKomputeSteer(agent, 0, 10, 0, [
      { x: 0.4, z: 0 },
      { x: 0.5, z: 0.1 },
    ]);
    assert.ok(crowdedEast.ax < noNeighbors.ax);
  });

  it('caps acceleration magnitude to maxSpeed * 6', () => {
    const agent = { x: 0, z: 0, vx: 0, vz: 0, maxSpeed: 3 };
    const dense = Array.from({ length: 12 }, (_, i) => ({ x: 0.05 + i * 0.01, z: 0.02 }));
    const out = computeKomputeSteer(agent, -50, -50, 0, dense, 2.0, 5.0);
    const mag = Math.hypot(out.ax, out.az);
    assert.ok(mag <= agent.maxSpeed * 6 + 1e-6);
  });
});

describe('Yuka encounter & NPC coordinator (yuka)', () => {
  it('creates, updates, switches tactical intents, and removes autonomous vehicles deterministically', () => {
    const coord = new YukaEncounterCoordinator();
    const agent = coord.ensureAgent(101, 0, 0, 4.5);
    assert.strictEqual(agent.id, 101);
    assert.strictEqual(coord.ensureAgent(101, 5, 5, 4.5), agent);

    agent.applyIntent('advance', 10, 0);
    assert.strictEqual(agent.seek.active, true);
    assert.strictEqual(agent.flee.active, false);

    for (let i = 0; i < 15; i++) coord.step(1 / 60);
    assert.ok(agent.vehicle.position.x > 0);

    agent.applyIntent('retreat', 10, 0);
    assert.strictEqual(agent.flee.active, true);
    assert.strictEqual(agent.seek.active, false);

    agent.applyIntent('strike', 1, 0);
    assert.strictEqual(agent.arrive.active, true);

    coord.removeAgent(101);
    assert.strictEqual(coord.manager.entities.length, 0);
    coord.clear();
  });
});

describe('Loaded Library Architecture Registry', () => {
  it('registers all core runtime libraries with valid metadata and dependency links', () => {
    assert.ok(LOADED_LIBRARIES.length >= 25);
    const names = new Set(LOADED_LIBRARIES.map((l) => l.pkg));
    for (const required of [
      'three',
      'koota',
      '@yantra-core/sutra',
      'yuka',
      'kompute',
      'd3',
      'gsap',
      'motion',
      'animejs',
      'labyrinthos',
      'nanoevents',
      'inkjs',
    ]) {
      assert.ok(names.has(required), `Missing required library ${required} in LOADED_LIBRARIES`);
    }
    for (const lib of LOADED_LIBRARIES) {
      assert.ok(lib.version.length > 0);
      assert.ok(lib.role.length > 10);
      assert.ok(lib.module.length > 0);
    }
  });
});
