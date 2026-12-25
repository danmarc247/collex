/**
 * Comprehensive Unit Tests for Collex AI, Steering, Behavior Rules & Library Registry
 * using `node:assert/strict` + Vitest.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { LOADED_LIBRARIES } from '../../src/engine/libraryRegistry';
import { evaluateTacticalIntent } from '../../src/sim/ai/sutraRules';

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

describe('Loaded Library Architecture Registry', () => {
  it('registers all core runtime libraries with valid metadata and dependency links', () => {
    assert.ok(LOADED_LIBRARIES.length >= 20);
    const names = new Set(LOADED_LIBRARIES.map((l) => l.pkg));
    for (const required of [
      'three',
      'koota',
      '@yantra-core/sutra',
      'yuka',
      'd3',
      'gsap',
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
