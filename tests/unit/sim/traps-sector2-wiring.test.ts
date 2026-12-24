import { describe, expect, it } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { summarizeAilments } from '../../../src/sim/systems/ailments';
import {
  areFloorHazardsEnabledForScene,
  getWorldFloorHazardsState,
} from '../../../src/sim/systems/floorHazardState';
import { deploySector1Zone } from '../../../src/sim/systems/flow';
import { HAZARD_TUNING } from '../../../src/sim/systems/trapsAndDestructibles';
import { stepFloorHazards } from '../../../src/sim/systems/worldFloorHazards';
import { noActions } from '../../../src/sim/world/actions';
import { Health, IsPlayer, Position, PrevPosition, Run } from '../../../src/sim/world/traits';
import { hpOf } from './helpers';

function getPlayer(sim: ReturnType<typeof createSim>) {
  const pe = sim.world.queryFirst(IsPlayer);
  if (!pe) throw new Error('expected player entity');
  return pe;
}

describe('Sector 2+ floor hazards gating and live step() wiring', () => {
  describe('areFloorHazardsEnabledForScene', () => {
    it('returns false for hubs, reference scenes, and Sector 1 zones', () => {
      expect(areFloorHazardsEnabledForScene('hub')).toBe(false);
      expect(areFloorHazardsEnabledForScene('hub', 'hub_foundry')).toBe(false);
      expect(areFloorHazardsEnabledForScene('hub_foundry')).toBe(false);
      expect(areFloorHazardsEnabledForScene('projection_sanctuary')).toBe(false);
      expect(areFloorHazardsEnabledForScene('reference')).toBe(false);

      expect(areFloorHazardsEnabledForScene('tenement')).toBe(false);
      expect(areFloorHazardsEnabledForScene('tenement', 'corroded_noir')).toBe(false);
      expect(areFloorHazardsEnabledForScene('tenement', 'subdeck_media')).toBe(false);
      expect(areFloorHazardsEnabledForScene('tenement', 'cyanotype_vault')).toBe(false);

      expect(areFloorHazardsEnabledForScene('corroded_noir')).toBe(false);
      expect(areFloorHazardsEnabledForScene('subdeck_media')).toBe(false);
      expect(areFloorHazardsEnabledForScene('cyanotype_vault')).toBe(false);

      // Even on the Stacks preview, Sector 1 tileset rotations remain clean.
      expect(areFloorHazardsEnabledForScene('stacks', 'subdeck_media')).toBe(false);
      expect(areFloorHazardsEnabledForScene('stacks', 'cyanotype_vault')).toBe(false);
    });

    it('returns true for Sector 2+ combat zones and tilesets', () => {
      expect(areFloorHazardsEnabledForScene('foundry')).toBe(true);
      expect(areFloorHazardsEnabledForScene('foundry', 'sodium_lightbox')).toBe(true);
      expect(areFloorHazardsEnabledForScene('foundry', 'ferrofluid_forge')).toBe(true);
      expect(areFloorHazardsEnabledForScene('foundry', 'amber_dew')).toBe(true);

      expect(areFloorHazardsEnabledForScene('sodium_lightbox')).toBe(true);
      expect(areFloorHazardsEnabledForScene('ferrofluid_forge')).toBe(true);
      expect(areFloorHazardsEnabledForScene('amber_dew')).toBe(true);

      expect(areFloorHazardsEnabledForScene('stacks')).toBe(true);
      expect(areFloorHazardsEnabledForScene('stacks', 'splintered_web')).toBe(true);
      expect(areFloorHazardsEnabledForScene('stacks', 'amber_dew')).toBe(true);
      expect(areFloorHazardsEnabledForScene('stacks', 'ferrofluid_forge')).toBe(true);
    });
  });

  describe('hub and Sector 1 no-op behavior in live step()', () => {
    it('does not initialize or step floor hazards in hub scenes', () => {
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        const startHp = hpOf(getPlayer(sim));
        for (let i = 0; i < 30; i++) {
          step(sim, noActions());
        }
        expect(getWorldFloorHazardsState(sim)).toBeNull();
        expect(hpOf(getPlayer(sim))).toBe(startHp);
      } finally {
        destroySim(sim);
      }
    });

    it('does not initialize or step floor hazards in Sector 1 zones (corroded_noir, subdeck_media, cyanotype_vault)', () => {
      const sim = createSim({ seed: 11, scene: 'tenement' });
      try {
        for (let i = 0; i < 20; i++) {
          step(sim, noActions());
        }
        expect(getWorldFloorHazardsState(sim)).toBeNull();

        // Explicit check for each Sector 1 zone tileset via stepFloorHazards and deploySector1Zone.
        for (const zoneId of ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const) {
          stepFloorHazards(sim, 1 / 60, zoneId);
          expect(getWorldFloorHazardsState(sim, zoneId)).toBeNull();
        }

        const deployed = deploySector1Zone(sim, 'corroded_noir');
        expect(deployed.ok).toBe(true);
        for (let i = 0; i < 15; i++) {
          step(sim, noActions());
        }
        expect(getWorldFloorHazardsState(sim)).toBeNull();
      } finally {
        destroySim(sim);
      }
    });
  });

  describe('Sector 2+ activation, determinism, and damage/status in live step()', () => {
    it('activates floor hazards deterministically during step() in foundry for Sector 2+ tilesets', () => {
      const runFoundry = (seed: number) => {
        const sim = createSim({ seed, scene: 'foundry' });
        try {
          for (let i = 0; i < 10; i++) {
            step(sim, noActions());
          }
          const state = getWorldFloorHazardsState(sim);
          expect(state).not.toBeNull();
          return {
            tick: state?.tick,
            sector: state?.sector,
            vents: state?.pressureVents.map((v) => ({ id: v.id, x: v.x, z: v.z, phaseSteps: v.phaseSteps })),
            pylons: state?.arcPylons.map((p) => ({ id: p.id, ax: p.ax, az: p.az, bx: p.bx, bz: p.bz })),
            slag: state?.slagCanisters.map((c) => ({ id: c.id, x: c.x, z: c.z })),
            coolant: state?.coolantConduits.map((c) => ({ id: c.id, x: c.x, z: c.z })),
          };
        } finally {
          destroySim(sim);
        }
      };

      const a = runFoundry(42);
      const b = runFoundry(42);
      expect(a).toEqual(b);
      expect(a.tick).toBe(10);
      expect(a.sector).toBe(2);
      expect((a.vents?.length ?? 0) + (a.pylons?.length ?? 0)).toBeGreaterThan(0);

      // Verify explicit Sector 2 tilesets activate cleanly via stepFloorHazards.
      for (const tilesetId of ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'] as const) {
        const sim = createSim({ seed: 17, scene: 'foundry' });
        try {
          stepFloorHazards(sim, 1 / 60, tilesetId);
          const st = getWorldFloorHazardsState(sim, tilesetId);
          expect(st).not.toBeNull();
          expect(st?.tick).toBe(1);
        } finally {
          destroySim(sim);
        }
      }
    });

    it('is a no-op when flow is not playing (e.g. dead)', () => {
      const sim = createSim({ seed: 7, scene: 'foundry' });
      try {
        step(sim, noActions());
        const state = getWorldFloorHazardsState(sim);
        expect(state).not.toBeNull();
        expect(state?.tick).toBe(1);

        const r = sim.world.get(Run);
        expect(r).toBeDefined();
        if (r) {
          sim.world.set(Run, { ...r, flow: 'dead' });
        }
        stepFloorHazards(sim, 1 / 60);
        expect(state?.tick).toBe(1);
      } finally {
        destroySim(sim);
      }
    });

    it('deals arc pylon hazard damage and applies shock status cleanly during step()', () => {
      const sim = createSim({ seed: 7, scene: 'foundry' });
      try {
        step(sim, noActions());
        const state = getWorldFloorHazardsState(sim);
        expect(state).not.toBeNull();
        const pylon = state?.arcPylons[0];
        expect(pylon).toBeDefined();
        if (!pylon) return;

        // Place player on the pylon midpoint and step so the armed beam triggers.
        const pe = getPlayer(sim);
        const startHp = hpOf(pe);
        const midX = (pylon.ax + pylon.bx) * 0.5;
        const midZ = (pylon.az + pylon.bz) * 0.5;
        pe.set(Position, { x: midX, z: midZ });
        pe.set(PrevPosition, { x: midX, z: midZ });

        step(sim, noActions());

        expect(pylon.armed).toBe(false);
        expect(hpOf(pe)).toBeLessThan(startHp);
        expect(sim.events.some((e) => e.type === 'hit' && e.player)).toBe(true);

        const ailments = summarizeAilments(sim);
        expect(ailments.shock.active).toBe(true);
        expect(ailments.shock.stacks).toBeGreaterThanOrEqual(1);
      } finally {
        destroySim(sim);
      }
    });

    it('deals pressure vent hazard damage when the vent fires during step()', () => {
      const sim = createSim({ seed: 7, scene: 'foundry' });
      try {
        step(sim, noActions());
        const state = getWorldFloorHazardsState(sim);
        expect(state).not.toBeNull();
        const vent = state?.pressureVents[0];
        expect(vent).toBeDefined();
        if (!vent) return;

        // Place player directly in the vent stream and top up HP.
        const pe = getPlayer(sim);
        const h = pe.get(Health);
        if (h) pe.set(Health, { hp: h.max, max: h.max });
        const startHp = hpOf(pe);

        const targetX = vent.x + vent.dirX * 1.2;
        const targetZ = vent.z + vent.dirZ * 1.2;
        pe.set(Position, { x: targetX, z: targetZ });
        pe.set(PrevPosition, { x: targetX, z: targetZ });

        // Advance through at most one full vent cadence so the vent fires deterministically.
        let hitByVent = false;
        for (let i = 0; i < HAZARD_TUNING.vent.intervalSteps + 2; i++) {
          // Keep player positioned in the vent lane (countering any knockback only before hit).
          if (!hitByVent) {
            pe.set(Position, { x: targetX, z: targetZ });
            pe.set(PrevPosition, { x: targetX, z: targetZ });
          }
          step(sim, noActions());
          if (hpOf(pe) < startHp) {
            hitByVent = true;
            break;
          }
        }

        expect(hitByVent).toBe(true);
        expect(hpOf(pe)).toBeLessThan(startHp);
      } finally {
        destroySim(sim);
      }
    });
  });
});
