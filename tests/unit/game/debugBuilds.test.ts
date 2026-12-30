import { expect, test } from 'vitest';
import { DEBUG_WEAPONS } from '../../../src/shared/debugBuilds';
import { SECTOR_CATALOG } from '../../../src/shared/sectorCatalog';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { CHASSIS_PROFILE_IDS, getActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import { inventory, run } from '../../../src/sim/systems/internal';
import { xpForLevel } from '../../../src/sim/systems/rating';
import { resolveSkillEligibility } from '../../../src/sim/systems/skills/eligibility';
import { getSkillLoadout } from '../../../src/sim/systems/skills/loadout';
import { type DebugCommand, noActions } from '../../../src/sim/world/actions';

function fixture() {
  const sim = createSim({ seed: 7, scene: 'hub' });
  return { sim, send: (command: DebugCommand) => step(sim, { ...noActions(), commands: [command] }) };
}
test('all 21 builds switch in place, including a downgrade to one plain weapon', () => {
  const { sim, send } = fixture();
  try {
    for (const profile of CHASSIS_PROFILE_IDS)
      for (const level of [5, 10, 15, 20, 27, 30, 1] as const) {
        send({ type: 'debug_build', level, profile });
        expect(getActiveChassisProfile(sim)).toBe(profile);
        expect(run(sim.world)).toMatchObject({ level, xp: 0, xpNext: xpForLevel(level) });
        const gear = Object.values(inventory(sim.world).equipped).filter((x) => !!x);
        const weapon = inventory(sim.world).equipped.weapon;
        expect(weapon?.weaponClass).toBe(DEBUG_WEAPONS[profile]);
        if (level === 1) expect(weapon).toMatchObject({ tier: 1, affixes: [] });
        expect(gear.length).toBe(level === 1 ? 1 : level === 5 ? 3 : 6);
        expect(gear.every((x) => x.level === level)).toBe(true);
        const skills = getSkillLoadout(sim)
          .slots.map((x) => x.skillId)
          .filter((x) => !!x);
        expect(new Set(skills).size).toBe(skills.length);
        expect(skills.length, profile + level).toBeGreaterThanOrEqual(
          level === 1 ? 1 : level === 5 ? 2 : level < 20 ? 3 : 4,
        );
        for (const id of skills) expect(resolveSkillEligibility(sim, id).eligible, id).toBe(true);
      }
    send({ type: 'level_up', levels: 5 });
    expect(run(sim.world).level).toBe(6);
  } finally {
    destroySim(sim);
  }
});
test('all outposts and zones accept direct jumps on a fresh save', () => {
  const { sim, send } = fixture();
  try {
    send({ type: 'debug_build', level: 27, profile: 'optic_marksman' });
    for (const sector of Object.values(SECTOR_CATALOG)) {
      send({ type: 'debug_jump', destination: sector.hubTileset });
      expect(run(sim.world)).toMatchObject({ scene: 'hub', depth: sector.id - 1 });
      for (const destination of sector.zoneTilesets) {
        send({ type: 'debug_jump', destination });
        expect(sim.level.zoneId ?? sim.level.tilesetId, destination).toBe(destination);
      }
    }
    send({ type: 'debug_jump', destination: 'wet_room_finale' });
    expect(sim.level.zoneId).toBe('wet_room_finale');
    send({ type: 'debug_jump', destination: 'zone0_prologue' });
    expect(sim.level.zoneId).toBe('zone0_prologue');
    expect(run(sim.world).level).toBe(27);
  } finally {
    destroySim(sim);
  }
}, 30000);
