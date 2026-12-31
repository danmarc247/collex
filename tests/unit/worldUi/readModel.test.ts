import { describe, expect, test } from 'vitest';
import { buildTerminalReadModel } from '../../../src/game/worldUi';
import { createSim, destroySim } from '../../../src/sim/create';
import { getSector1Progress } from '../../../src/sim/systems/flow';
import { Health, Inventory, Player, Run } from '../../../src/sim/world/traits';

describe('world-space UI: TerminalReadModel', () => {
  test('projects authoritative Run, Health, and Inventory state without mutating simulation', () => {
    const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
    try {
      const run = sim.world.get(Run);
      const inv = sim.world.get(Inventory);
      const player = sim.world.queryFirst(Player, Health);
      if (run) {
        sim.world.set(Run, {
          ...run,
          level: 12,
          xp: 45,
          xpNext: 220,
          compliance: 88,
          friction: 37,
          kills: 64,
          deaths: 2,
          sectorsCleared: 4,
          depth: 1,
        });
      }
      if (player) {
        player.set(Health, { hp: 82, max: 120 });
      }
      if (inv) {
        inv.currencies.scrip = 410;
        inv.currencies.tape = 19;
        inv.currencies.redactions = 3;
        inv.stimCooldown = 61;
      }

      const equippedBefore = JSON.stringify(inv?.equipped);
      const model = buildTerminalReadModel(sim);

      expect(model.operativeId).toBe('UNIT K-04');
      expect(model.clearanceLevel).toBe(12);
      expect(model.integrity).toBe(82);
      expect(model.integrityMax).toBe(120);
      expect(model.compliance).toBe(88);
      expect(model.entropy).toBe(37);
      expect(model.kills).toBe(64);
      expect(model.deaths).toBe(2);
      expect(model.sectorsCleared).toBe(4);
      expect(model.currentSectorNumber).toBe(2);
      expect(model.scrip).toBe(410);
      expect(model.tape).toBe(19);
      expect(model.redactions).toBe(3);
      expect(model.stimCooldown).toBe(2);

      // Authoritative equipped items match and were not modified
      const expectedWeapon = inv?.equipped.weapon;
      if (expectedWeapon) {
        const entry = model.equipped.find((e) => e.slot === 'weapon');
        expect(entry).toBeDefined();
        expect(entry?.name).toBe(expectedWeapon.name);
        expect(entry?.tier).toBe(expectedWeapon.tier);
      }
      expect(JSON.stringify(inv?.equipped)).toBe(equippedBefore);
      expect(Object.isFrozen(model)).toBe(true);
      expect(Object.isFrozen(model.equipped)).toBe(true);
    } finally {
      destroySim(sim);
    }
  });

  test('counts each cleared Zone once, however often it was cleared', () => {
    const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
    try {
      const zones = getSector1Progress(sim).zones as Record<string, { status: string }>;
      (zones.corroded_noir as { status: string }).status = 'cleared';
      const run = sim.world.get(Run);
      if (run) sim.world.set(Run, { ...run, sectorsCleared: 15 });
      const model = buildTerminalReadModel(sim);
      expect(model.sectorsCleared).toBe(1);
      expect(model.objectiveSummary).toContain('SECTOR 01');
    } finally {
      destroySim(sim);
    }
  });

  test('handles null, undefined, and invalid read-model inputs defensively without throwing', () => {
    const fromNull = buildTerminalReadModel(null);
    expect(fromNull.operativeId).toBe('UNIT K-04');
    expect(fromNull.clearanceLevel).toBe(1);
    expect(fromNull.integrity).toBe(100);
    expect(fromNull.entropy).toBe(0);
    expect(fromNull.equipped).toEqual([]);

    const bogusSim = {
      world: {
        get: () => ({
          level: Number.NaN,
          compliance: 999,
          friction: -50,
          kills: Number.POSITIVE_INFINITY,
          depth: -9,
        }),
        queryFirst: () => ({
          get: () => ({ hp: -10, max: 0 }),
        }),
      },
    } as unknown as Parameters<typeof buildTerminalReadModel>[0];

    const clamped = buildTerminalReadModel(bogusSim);
    expect(clamped.clearanceLevel).toBe(1);
    expect(clamped.compliance).toBe(100);
    expect(clamped.entropy).toBe(0);
    expect(clamped.integrity).toBe(0);
    expect(clamped.integrityMax).toBe(1);
  });
});
