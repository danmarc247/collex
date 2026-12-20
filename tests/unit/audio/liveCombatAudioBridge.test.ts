import { describe, expect, test } from 'vitest';
import {
  SECTOR1_BASE_ENEMY_KINDS,
  SECTOR1_RARE_AFFIX_IDS,
} from '../../../src/engine/audio/sector1EnemySounds';
import {
  type AudioRoutingEvent,
  type FurnitureMaterial,
  resolveSound,
  SOUNDS,
} from '../../../src/engine/audio/sounds';
import { type BuildSamples, levels, renderSound } from '../../../src/engine/audio/synth';
import { createSim } from '../../../src/sim/create';
import {
  damageEnemy,
  hurtPlayer,
  killEnemy,
  setEnemyLiveState,
  spawnEnemy,
  spawnZoneBossAheadOfPlayer,
  wakePack,
} from '../../../src/sim/systems/combat';
import { ENEMY_AFFIX_IDS } from '../../../src/sim/systems/enemyAffixes';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { spawnDrops } from '../../../src/sim/systems/loot';
import {
  addDestructibleCover,
  type CoverTier,
  createTrapSimState,
  damageCover,
} from '../../../src/sim/systems/trapsAndDestructibles';
import { Health, Position } from '../../../src/sim/traits';

/** Deterministic Node-safe zzfx sample builder for verifying zzfx-only and hybrid sound definitions. */
const nodeZzfxBuild: BuildSamples = (...params) => {
  expect(params).toHaveLength(21);
  const volume = params[0] ?? 1;
  const freq = Math.max(20, params[2] ?? 220);
  const attack = Math.max(0, params[3] ?? 0);
  const sustain = Math.max(0, params[4] ?? 0);
  const release = Math.max(0.01, params[5] ?? 0.1);
  const dur = Math.max(0.02, attack + sustain + release);
  const len = Math.max(512, Math.floor(dur * 44100));
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / 44100;
    const env = 1 - i / len;
    out[i] = Math.sin(2 * Math.PI * freq * t) * volume * env;
  }
  return out;
};

function assertSynthesizes(soundId: string, seed = 13): void {
  const def = SOUNDS[soundId];
  expect(def, `SOUNDS.${soundId} must exist`).toBeDefined();
  if (!def) return;
  const buf = renderSound(def, 44100, seed, nodeZzfxBuild);
  expect(buf.length, `${soundId} buffer non-empty`).toBeGreaterThan(256);
  const { peak, rms } = levels(buf);
  expect(peak, `${soundId} peak > 0`).toBeGreaterThan(0);
  expect(rms, `${soundId} rms > 0`).toBeGreaterThan(0);
}

function resolvedSoundIds(events: readonly unknown[]): string[] {
  const out: string[] = [];
  for (const ev of events) {
    const id = resolveSound(ev as AudioRoutingEvent);
    if (id) out.push(id);
  }
  return out;
}

describe('live combat, boss, affix, drop & furniture audio-event bridge', () => {
  test('Sector 1 base enemy live combat events resolve to non-fallback archetype sounds', () => {
    for (const kind of SECTOR1_BASE_ENEMY_KINDS) {
      const sim = createSim({ seed: 7, scene: 'tenement', depth: 1 }) as unknown as SimInternal;
      const start = sim.level.start;

      // Spawn sleeping enemy and wake its pack -> emits aggro_<kind>
      const enemy = spawnEnemy(sim, kind, start.x + 2, start.z, {
        pack: 401,
        elite: false,
        level: 1,
        awake: false,
      });
      sim.events.length = 0;
      wakePack(sim, 401);
      expect(resolvedSoundIds(sim.events)).toContain(`aggro_${kind}`);

      // Non-lethal hit on enemy -> emits hit + hurt_<kind>
      sim.events.length = 0;
      damageEnemy(sim, enemy, 1, { dirX: 1, dirZ: 0, knockback: 0, stagger: 0, crit: false });
      const hurtResolved = resolvedSoundIds(sim.events);
      expect(hurtResolved).toContain('hit');
      expect(hurtResolved).toContain(`hurt_${kind}`);

      // Enemy strikes player -> emits hit_player + attack_<kind>
      sim.events.length = 0;
      hurtPlayer(sim, 5, start.x + 2, start.z, 0, enemy);
      const attackResolved = resolvedSoundIds(sim.events);
      expect(attackResolved).toContain('hit_player');
      expect(attackResolved).toContain(`attack_${kind}`);

      // Telegraph event -> emits telegraph_<kind>
      const teleId = resolveSound({
        type: 'telegraph',
        entity: enemy as number,
        kind,
        x: start.x + 2,
        z: start.z,
        angle: 0,
        arc: 1.2,
        range: 2.5,
        steps: 24,
      });
      expect(teleId).toBe(`telegraph_${kind}`);

      // Kill enemy -> emits death_<kind>
      sim.events.length = 0;
      killEnemy(sim, enemy, false);
      expect(resolvedSoundIds(sim.events)).toContain(`death_${kind}`);

      // Verify synthesis buffers for all 5 cues
      for (const action of ['aggro', 'attack', 'hurt', 'telegraph', 'death'] as const) {
        assertSynthesizes(`${action}_${kind}`);
      }
    }
  });

  test('Sector 1 Boss (ochre_sovereign) live phase, attack, telegraph, and death events resolve cleanly', () => {
    const sim = createSim({ seed: 11, scene: 'tenement', depth: 1 }) as unknown as SimInternal;
    const { entity: boss } = spawnZoneBossAheadOfPlayer(sim, 'corroded_noir', { seed: 11 });
    const h = boss.get(Health);
    const pos = boss.get(Position);
    expect(h).toBeDefined();
    expect(pos).toBeDefined();
    if (!h || !pos) return;

    // 1. Telegraph cue for ochre_sovereign
    const teleId = resolveSound({
      type: 'boss',
      action: 'telegraph',
      kind: 'ochre_sovereign',
      x: pos.x,
      z: pos.z,
    });
    expect(teleId).toBe('telegraph_ochre_sovereign');
    assertSynthesizes('telegraph_ochre_sovereign');

    // 2. Live boss strike against player -> attack_ochre_sovereign
    sim.events.length = 0;
    hurtPlayer(sim, 8, pos.x, pos.z, 0, boss);
    expect(resolvedSoundIds(sim.events)).toContain('attack_ochre_sovereign');
    assertSynthesizes('attack_ochre_sovereign');

    // 3. Live damage crossing 66% HP threshold -> phase_ochre_sovereign
    sim.events.length = 0;
    const dmgToPhase2 = Math.ceil(h.max * 0.42);
    damageEnemy(sim, boss, dmgToPhase2, { dirX: 1, dirZ: 0, knockback: 0, stagger: 0, crit: false });
    expect(resolvedSoundIds(sim.events)).toContain('phase_ochre_sovereign');
    assertSynthesizes('phase_ochre_sovereign');

    // 4. Live boss death -> death_ochre_sovereign
    sim.events.length = 0;
    killEnemy(sim, boss, false);
    expect(resolvedSoundIds(sim.events)).toContain('death_ochre_sovereign');
    assertSynthesizes('death_ochre_sovereign');
  });

  test('all Sector 1 Rare Elite affixes and live campaign ENEMY_AFFIX_IDS resolve to real affix sounds', () => {
    // Direct Sector 1 rare affix IDs
    for (const affix of SECTOR1_RARE_AFFIX_IDS) {
      const id = resolveSound({ type: 'affix', affix, x: 1, z: 2 });
      expect(id, `affix:${affix}`).toBe(`affix_${affix}`);
      if (id) assertSynthesizes(id);
    }

    // All 12 live campaign ENEMY_AFFIX_IDS resolve to one of the 6 Sector 1 rare affix sounds
    const validTargets = new Set(SECTOR1_RARE_AFFIX_IDS.map((a) => `affix_${a}`));
    for (const campaignAffix of ENEMY_AFFIX_IDS) {
      const id = resolveSound({ type: 'affix', affix: campaignAffix, x: 0, z: 0 });
      expect(id, `campaign affix:${campaignAffix}`).toBeDefined();
      expect(validTargets.has(id ?? ''), `${campaignAffix} -> ${id}`).toBe(true);
    }

    // Live affixed enemy attack + volatile_core death bridge in combat.ts
    const sim = createSim({ seed: 19, scene: 'tenement', depth: 1 }) as unknown as SimInternal;
    const start = sim.level.start;
    const rareEnemy = spawnEnemy(sim, 'enforcer', start.x + 2, start.z, {
      pack: 502,
      elite: true,
      level: 3,
      awake: true,
    });
    setEnemyLiveState(sim.world, rareEnemy, {
      spawnLevel: 3,
      frozenAtSpawn: true,
      role: 'elite',
      category: 'rare',
      affixes: ['arc_capacitor', 'volatile_core'],
      strippedByAntiClump: false,
      affixHpMult: 1.2,
      affixDamageMult: 1.15,
      affixSpeedMult: 1.05,
      affixArmorBonus: 0,
      baseHpMult: 1,
    });

    sim.events.length = 0;
    hurtPlayer(sim, 6, start.x + 2, start.z, 0, rareEnemy);
    expect(resolvedSoundIds(sim.events)).toContain('affix_arc_conductor');

    sim.events.length = 0;
    killEnemy(sim, rareEnemy, false);
    expect(resolvedSoundIds(sim.events)).toContain('affix_volatile_sump');
  });

  test('all drop tiers (drop_t1..drop_t6) and secondary drops resolve from live spawnDrops + augment', () => {
    const sim = createSim({ seed: 23, scene: 'tenement', depth: 1 }) as unknown as SimInternal;
    const start = sim.level.start;

    for (const tier of [1, 2, 3, 4, 5, 6] as const) {
      sim.events.length = 0;
      spawnDrops(sim, start.x, start.z, [{ what: 'item', amount: 1, tier, item: null }]);
      const resolved = resolvedSoundIds(sim.events);
      expect(resolved).toContain(`drop_t${tier}`);
      assertSynthesizes(`drop_t${tier}`);
    }

    for (const what of ['scrip', 'tape', 'stim', 'redaction'] as const) {
      sim.events.length = 0;
      spawnDrops(sim, start.x, start.z, [{ what, amount: 1, tier: 0, item: null }]);
      const resolved = resolvedSoundIds(sim.events);
      expect(resolved).toContain(`drop_${what}`);
      assertSynthesizes(`drop_${what}`);
    }

    const augmentId = resolveSound({ type: 'drop', what: 'augment', tier: 0, x: start.x, z: start.z });
    expect(augmentId).toBe('drop_augment');
    assertSynthesizes('drop_augment');
  });

  test('live destructible cover (trapsAndDestructibles) and furniture demolition events resolve to material-matched sounds', () => {
    const COVER_EXPECTATIONS: ReadonlyArray<readonly [CoverTier, FurnitureMaterial]> = [
      ['wood_crate', 'wood'],
      ['industrial_crate', 'metal'],
      ['reinforced_crate', 'metal'],
      ['slag_barrier', 'concrete'],
      ['vault_bulkhead', 'metal'],
    ];

    const trapState = createTrapSimState({ seed: 31, sector: 1 });
    for (const [tier, expectedMat] of COVER_EXPECTATIONS) {
      const id = `cover_${tier}`;
      addDestructibleCover(trapState, { id, tier, x: 4, z: 4, hp: 10 });
      trapState.events.length = 0;
      damageCover(trapState, id, 50);
      const destroyedEv = trapState.events.find((e) => e.type === 'coverDestroyed');
      expect(destroyedEv, `coverDestroyed emitted for ${tier}`).toBeDefined();
      const soundId = resolveSound(destroyedEv as unknown as AudioRoutingEvent);
      expect(soundId, `${tier} -> furniture_break_${expectedMat}`).toBe(`furniture_break_${expectedMat}`);
    }

    const ALL_MATERIALS: readonly FurnitureMaterial[] = ['wood', 'metal', 'electronic', 'glass', 'concrete'];
    for (const material of ALL_MATERIALS) {
      const expected = `furniture_break_${material}`;
      expect(resolveSound({ type: 'furniture_break', material, x: 1, z: 1 })).toBe(expected);
      expect(resolveSound({ type: 'propBroken', material, x: 1, z: 1 })).toBe(expected);
      expect(resolveSound({ type: 'coverDestroyed', material, x: 1, z: 1 })).toBe(expected);
      assertSynthesizes(expected);
    }

    // propBreak glass & concrete routing
    expect(resolveSound({ type: 'propBreak', kind: 'display_glass#2', x: 0, z: 0 })).toBe(
      'furniture_break_glass',
    );
    expect(resolveSound({ type: 'propBreak', kind: 'concrete_barrier#1', x: 0, z: 0 })).toBe(
      'furniture_break_concrete',
    );
  });
});
