import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, test } from 'vitest';
import { barName } from '../../../src/game/hudSync/enemyBars';
import {
  BOSS_MODELS,
  type BossArchetypeId,
  type BossModelSpec,
  bossSpecForSector,
  bossSpecForTileset,
} from '../../../src/game/view/actors/bossModels';
import {
  SECTORS,
  type SectorIndex,
  TILESET_IDS,
  type TilesetId,
} from '../../../src/game/view/level/tilesets';
import {
  BOSS_PATTERN_IDS,
  BOSS_PATTERN_SPECS,
  BOSS_PHASE_CADENCE,
  BOSS_PHASE_THRESHOLDS,
  BOSS_STEP_SECONDS,
  type BossChoreographyEvent,
  type BossPatternId,
  type BossPhase,
  createBossAttackInstance,
  createBossChoreography,
  isPointInBossAttack,
  resolveBossPhase,
  resolveBossPhaseFromRatio,
  resolvePatternPlan,
  snapshotBossChoreography,
  stepBossChoreography,
} from '../../../src/sim/ai/bossChoreography';
import { ACT3_ZONE_BOSS_SPECS } from '../../../src/sim/enemies/act3GalleryRoster';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { readModuleSource } from '../fixtures/moduleSource';

const ROOT = resolve(import.meta.dirname, '../../..');
const BOSSES_DIR = resolve(ROOT, 'public/assets/bosses');
const BOSS_MODELS_PATH = resolve(ROOT, 'src/game/view/actors/bossModels.ts');

const EXPECTED_ARCHETYPE_IDS: readonly BossArchetypeId[] = [
  'boss_01_ochre_sovereign',
  'boss_02_cobalt_leviathan',
  'boss_03_chrome_dreadnought',
  'boss_04_ink_colossus',
  'boss_05_masked_wraith',
  'boss_06_pale_sovereign',
];

/** Canonical `colors.accent` palette from DESIGN.md. */
const DESIGN_ACCENT_COLORS = new Set<number>([
  0xff2442, // crimson
  0x18e0d0, // cyan
  0xd4f4ff, // iceCyan
  0xffb347, // sodiumAmber
  0xc8a258, // ochre
  0xb088ff, // ultraviolet
]);

const MAX_BOSS_TRIANGLES = 8000;
const MAX_BOSS_MATERIALS = 2;

const FORBIDDEN_FILM_SET_TERMS =
  /\b(director|understudy|greenroom|soundstage|stage|film|movie|cinema|auditorium|curtain|encore|marquee|spotlight|rehearsal|performer|audience|script|take|cut|act|scene|drama|theat(?:er|re))\b/i;

const FORBIDDEN_FILM_SET_SOURCE_TERMS =
  /\b(director|understudy|greenroom|soundstage|stage|film|movie|cinema|auditorium|curtain|encore|marquee|spotlight|rehearsal|performer|audience|script|take|cut|act|drama|theat(?:er|re))\b/i;

interface GlbMetadata {
  readonly magic: string;
  readonly version: number;
  readonly totalLength: number;
  readonly byteLength: number;
  readonly meshCount: number;
  readonly nodeCount: number;
  readonly materialCount: number;
  readonly triangleCount: number;
  readonly extensionsUsed: readonly string[];
}

function parseGlbMetadata(absPath: string): GlbMetadata {
  const buf = readFileSync(absPath);
  assert.ok(buf.byteLength >= 20, `GLB file too small: ${absPath}`);

  const magic = buf.toString('ascii', 0, 4);
  const version = buf.readUInt32LE(4);
  const totalLength = buf.readUInt32LE(8);
  const jsonChunkLength = buf.readUInt32LE(12);
  const jsonChunkType = buf.toString('ascii', 16, 20);

  assert.equal(magic, 'glTF', `${absPath} must start with glTF magic`);
  assert.equal(version, 2, `${absPath} must be GLB version 2`);
  assert.equal(totalLength, buf.byteLength, `${absPath} header length must match file byte length`);
  assert.equal(jsonChunkType, 'JSON', `${absPath} first chunk must be JSON`);
  assert.ok(20 + jsonChunkLength <= buf.byteLength, `${absPath} JSON chunk exceeds file bounds`);

  if (20 + jsonChunkLength + 8 <= buf.byteLength) {
    const binChunkType = buf.toString('ascii', 20 + jsonChunkLength + 4, 20 + jsonChunkLength + 8);
    assert.equal(binChunkType, 'BIN\0', `${absPath} second chunk must be BIN`);
  }

  const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonChunkLength)) as {
    meshes?: Array<{
      primitives?: Array<{
        indices?: number;
        attributes?: Record<string, number>;
      }>;
    }>;
    nodes?: unknown[];
    materials?: unknown[];
    accessors?: Array<{ count: number }>;
    extensionsUsed?: string[];
  };

  const accessors = gltf.accessors ?? [];
  let triangleCount = 0;
  for (const mesh of gltf.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      if (typeof prim.indices === 'number') {
        const count = accessors[prim.indices]?.count ?? 0;
        triangleCount += count / 3;
      } else if (typeof prim.attributes?.POSITION === 'number') {
        const count = accessors[prim.attributes.POSITION]?.count ?? 0;
        triangleCount += count / 3;
      }
    }
  }

  return {
    magic,
    version,
    totalLength,
    byteLength: buf.byteLength,
    meshCount: gltf.meshes?.length ?? 0,
    nodeCount: gltf.nodes?.length ?? 0,
    materialCount: gltf.materials?.length ?? 0,
    triangleCount,
    extensionsUsed: gltf.extensionsUsed ?? [],
  };
}

describe('six-boss-archetypes: tileset & sector registry', () => {
  test('all 21 tilesets map to one of the 6 boss archetypes with valid height and DESIGN.md accent color', () => {
    assert.equal(TILESET_IDS.length, 21);

    const seenArchetypes = new Set<BossArchetypeId>();
    const specByArchetype = new Map<BossArchetypeId, BossModelSpec>();

    for (const tilesetId of TILESET_IDS) {
      const fromRegistry = BOSS_MODELS[tilesetId];
      const fromSelector = bossSpecForTileset(tilesetId);
      assert.deepEqual(fromSelector, fromRegistry);

      assert.ok(
        EXPECTED_ARCHETYPE_IDS.includes(fromSelector.id),
        `unexpected archetype id ${fromSelector.id} for ${tilesetId}`,
      );
      assert.equal(fromSelector.glbPath, `public/assets/bosses/${fromSelector.id}.glb`);
      assert.ok(Number.isFinite(fromSelector.targetHeight));
      assert.ok(
        fromSelector.targetHeight >= 2.65 && fromSelector.targetHeight <= 3.2,
        `${tilesetId} height ${fromSelector.targetHeight} outside [2.65, 3.2]`,
      );
      assert.ok(
        DESIGN_ACCENT_COLORS.has(fromSelector.accentColor),
        `${tilesetId} accentColor 0x${fromSelector.accentColor.toString(16)} is not in DESIGN.md palette`,
      );
      assert.ok(fromSelector.title.trim().length > 0, `${tilesetId} must have non-empty title`);

      seenArchetypes.add(fromSelector.id);
      const previous = specByArchetype.get(fromSelector.id);
      if (previous) {
        assert.deepEqual(fromSelector, previous);
      } else {
        specByArchetype.set(fromSelector.id, fromSelector);
      }
    }

    assert.equal(seenArchetypes.size, 6, 'all 6 boss archetypes must be represented across the 21 tilesets');
    for (const expectedId of EXPECTED_ARCHETYPE_IDS) {
      assert.ok(seenArchetypes.has(expectedId), `missing boss archetype ${expectedId}`);
    }

    const uniqueTitles = new Set([...specByArchetype.values()].map((s) => s.title));
    const uniqueAccents = new Set([...specByArchetype.values()].map((s) => s.accentColor));
    assert.equal(uniqueTitles.size, 6, 'each archetype must have a distinct title');
    assert.equal(uniqueAccents.size, 6, 'each archetype must have a distinct accent color');
  });

  test('Sectors I-V hubs/zones and wet_room_finale match canonical archetype assignments', () => {
    const expectedSectorBoss: Record<SectorIndex, BossArchetypeId> = {
      0: 'boss_01_ochre_sovereign',
      1: 'boss_01_ochre_sovereign',
      2: 'boss_02_cobalt_leviathan',
      3: 'boss_03_chrome_dreadnought',
      4: 'boss_04_ink_colossus',
      5: 'boss_05_masked_wraith',
    };

    for (const idx of [0, 1, 2, 3, 4, 5] as const) {
      const fromMap = BOSS_MODELS[idx];
      const fromFn = bossSpecForSector(idx);
      assert.deepEqual(fromFn, fromMap);
      assert.equal(fromFn.id, expectedSectorBoss[idx]);
    }

    const coveredTilesets = new Set<TilesetId>();
    for (const group of SECTORS) {
      const expectedBoss = expectedSectorBoss[group.sector];
      assert.equal(bossSpecForTileset(group.hub).id, expectedBoss);
      coveredTilesets.add(group.hub);

      for (const zone of group.zones) {
        assert.equal(bossSpecForTileset(zone).id, expectedBoss);
        coveredTilesets.add(zone);
      }

      if (group.finale) {
        assert.equal(group.finale, 'wet_room_finale');
        assert.equal(bossSpecForTileset(group.finale).id, 'boss_06_pale_sovereign');
        coveredTilesets.add(group.finale);
      }
    }

    assert.equal(coveredTilesets.size, 21, 'SECTORS must account for all 21 tilesets');
    for (const tilesetId of TILESET_IDS) {
      assert.ok(coveredTilesets.has(tilesetId), `tileset ${tilesetId} missing from SECTORS`);
    }

    // Defensive fallback for unknown runtime values
    assert.equal(bossSpecForTileset('nonexistent_tileset' as TilesetId).id, 'boss_01_ochre_sovereign');
    assert.equal(bossSpecForSector(99 as SectorIndex).id, 'boss_01_ochre_sovereign');
  });
});

describe('six-boss-archetypes: GLB assets on disk', () => {
  test('public/assets/bosses/ contains exactly the 6 valid Meshopt GLBs within triangle and material budgets', () => {
    const diskFiles = readdirSync(BOSSES_DIR)
      .filter((f) => f.endsWith('.glb'))
      .sort();

    const expectedFiles = EXPECTED_ARCHETYPE_IDS.map((id) => `${id}.glb`).sort();
    assert.deepEqual(diskFiles, expectedFiles);

    const binaryFingerprints = new Set<string>();

    for (const id of EXPECTED_ARCHETYPE_IDS) {
      const relPath = `public/assets/bosses/${id}.glb`;
      const absPath = resolve(ROOT, relPath);
      assert.ok(existsSync(absPath), `missing GLB file ${relPath}`);

      const stats = statSync(absPath);
      assert.ok(stats.size > 0, `${relPath} must not be empty`);

      const meta = parseGlbMetadata(absPath);
      assert.ok(meta.meshCount >= 1, `${relPath} must contain at least one mesh`);
      assert.ok(meta.nodeCount >= 1, `${relPath} must contain at least one node`);
      assert.ok(
        meta.materialCount >= 1 && meta.materialCount <= MAX_BOSS_MATERIALS,
        `${relPath} material count ${meta.materialCount} outside [1, ${MAX_BOSS_MATERIALS}]`,
      );
      assert.ok(
        Number.isInteger(meta.triangleCount) &&
          meta.triangleCount > 0 &&
          meta.triangleCount <= MAX_BOSS_TRIANGLES,
        `${relPath} triangle count ${meta.triangleCount} outside (0, ${MAX_BOSS_TRIANGLES}]`,
      );
      assert.ok(
        meta.extensionsUsed.includes('EXT_meshopt_compression'),
        `${relPath} must use EXT_meshopt_compression to match MeshoptDecoder`,
      );

      binaryFingerprints.add(`${meta.byteLength}:${meta.meshCount}:${meta.triangleCount}`);
    }

    assert.equal(binaryFingerprints.size, 6, 'each of the 6 boss GLBs must have distinct geometry metadata');
  });
});

describe('six-boss-archetypes: deterministic boss choreography', () => {
  test('fixed step is 1/60 s and phase thresholds divide (>66%, 33-66%, <=33%) cleanly', () => {
    assert.equal(BOSS_STEP_SECONDS, 1 / 60);
    assert.equal(BOSS_PHASE_THRESHOLDS.phase2MaxRatio, 0.66);
    assert.equal(BOSS_PHASE_THRESHOLDS.phase3MaxRatio, 0.33);

    assert.equal(resolveBossPhaseFromRatio(1.0), 1);
    assert.equal(resolveBossPhaseFromRatio(0.6601), 1);
    assert.equal(resolveBossPhaseFromRatio(0.66), 2);
    assert.equal(resolveBossPhaseFromRatio(0.3301), 2);
    assert.equal(resolveBossPhaseFromRatio(0.33), 3);
    assert.equal(resolveBossPhaseFromRatio(0), 3);
    assert.equal(resolveBossPhaseFromRatio(Number.NaN), 1);

    assert.equal(resolveBossPhase(661, 1000), 1);
    assert.equal(resolveBossPhase(660, 1000), 2);
    assert.equal(resolveBossPhase(330, 1000), 3);
    assert.equal(resolveBossPhase(100, 0), 3);
  });

  test('all 4 attack patterns escalate windup, recovery, cooldown, damage, reach, and subCount across phases 1-3', () => {
    assert.deepEqual(BOSS_PATTERN_IDS, ['cleave_sweep', 'halo_charge', 'piercing_lance', 'ground_fissure']);

    for (const pattern of BOSS_PATTERN_IDS) {
      const p1 = resolvePatternPlan(pattern, 1);
      const p2 = resolvePatternPlan(pattern, 2);
      const p3 = resolvePatternPlan(pattern, 3);

      for (const plan of [p1, p2, p3]) {
        assert.ok(plan.windupTicks > 0);
        assert.ok(plan.activeTicks > 0);
        assert.ok(plan.recoveryTicks > 0);
        assert.ok(plan.cooldownTicks > 0);
        assert.equal(
          plan.totalCycleTicks,
          plan.windupTicks + plan.activeTicks + plan.recoveryTicks + plan.cooldownTicks,
        );
        assert.ok(plan.rangeMeters > 0);
        assert.ok(plan.arcRad > 0);
        assert.ok(plan.subCount >= 1);
      }

      assert.ok(p2.windupTicks < p1.windupTicks && p3.windupTicks <= p2.windupTicks);
      assert.ok(p3.windupTicks >= 30); // shortest warning of a heavy attack (combat-fairness)
      assert.ok(p2.recoveryTicks < p1.recoveryTicks && p3.recoveryTicks < p2.recoveryTicks);
      assert.ok(p2.cooldownTicks < p1.cooldownTicks && p3.cooldownTicks < p2.cooldownTicks);
      assert.ok(p2.totalCycleTicks < p1.totalCycleTicks && p3.totalCycleTicks < p2.totalCycleTicks);
      assert.ok(p2.damageMultiplier > p1.damageMultiplier && p3.damageMultiplier > p2.damageMultiplier);
      assert.ok(p2.rangeMeters > p1.rangeMeters && p3.rangeMeters > p2.rangeMeters);
      assert.ok(p2.subCount > p1.subCount && p3.subCount > p2.subCount);
    }
  });

  test('telegraph segments and point hit-testing match geometry for all 4 patterns', () => {
    const cleave = createBossAttackInstance('cleave_sweep', 1, 7, 0, 0, 0, 0, 5);
    assert.equal(cleave.shape, 'arc');
    assert.equal(cleave.segments.length, cleave.subCount);
    assert.ok(cleave.segments.every((s) => s.kind === 'arc_ribbon'));
    assert.equal(isPointInBossAttack(cleave, 0, 3.0, 0.4), true);
    assert.equal(isPointInBossAttack(cleave, 0, -4.0, 0.4), false);
    assert.equal(isPointInBossAttack(cleave, 0, 8.0, 0.4), false);

    const halo = createBossAttackInstance('halo_charge', 2, 7, 1, 0, 0, 0, 5);
    assert.equal(halo.shape, 'halo_ring');
    assert.equal(halo.segments.length, halo.subCount);
    assert.ok(halo.segments.every((s) => s.kind === 'halo_ring'));
    assert.equal(isPointInBossAttack(halo, 0, 0.2, 0.4), false);
    assert.equal(isPointInBossAttack(halo, 0, 3.5, 0.4), true);
    assert.equal(isPointInBossAttack(halo, -3.5, 0, 0.4), true);
    assert.equal(isPointInBossAttack(halo, 0, 10.0, 0.4), false);

    const lance = createBossAttackInstance('piercing_lance', 1, 7, 2, 0, 0, 10, 0);
    assert.equal(lance.shape, 'beam');
    assert.equal(lance.segments.length, 1);
    assert.equal(lance.segments[0]?.kind, 'beam_ray');
    assert.equal(isPointInBossAttack(lance, 12, 0, 0.4), true);
    assert.equal(isPointInBossAttack(lance, 12, 4.0, 0.4), false);
    assert.equal(isPointInBossAttack(lance, -5, 0, 0.4), false);

    const fissureA = createBossAttackInstance('ground_fissure', 3, 7, 3, 0, 0, 0, 8);
    const fissureB = createBossAttackInstance('ground_fissure', 3, 7, 3, 0, 0, 0, 8);
    assert.deepEqual(fissureA, fissureB);
    assert.equal(fissureA.shape, 'fissure');
    assert.ok(fissureA.segments.length > fissureA.subCount);
    assert.ok(fissureA.segments.every((s) => s.kind === 'fissure_branch'));
    const seg = fissureA.segments[0];
    assert.ok(seg);
    assert.equal(
      isPointInBossAttack(fissureA, (seg.startX + seg.endX) * 0.5, (seg.startZ + seg.endZ) * 0.5, 0.4),
      true,
    );
    assert.equal(isPointInBossAttack(fissureA, 0, -9.0, 0.4), false);
  });

  test('600-step fixed-step replay is deterministic across seeds, phase transitions, and snapshots', () => {
    const run600 = (seed: number) => {
      const state = createBossChoreography(seed, 1.0, 6);
      const events: BossChoreographyEvent[] = [];
      const activeHits: boolean[] = [];

      for (let t = 0; t < 600; t++) {
        const hp = t < 180 ? 1000 : t < 380 ? 550 : 220;
        const playerAngle = t * 0.04;
        const targetX = Math.sin(playerAngle) * 4.5;
        const targetZ = Math.cos(playerAngle) * 4.5;

        const stepRes = stepBossChoreography(state, {
          hp,
          maxHp: 1000,
          bossX: 0.5,
          bossZ: -0.25,
          targetX,
          targetZ,
        });
        events.push(...stepRes.events);
        if (stepRes.activeAttack) {
          activeHits.push(isPointInBossAttack(stepRes.activeAttack, targetX, targetZ, 0.4));
        }
      }

      return {
        events,
        activeHits,
        snapshot: snapshotBossChoreography(state),
      };
    };

    const runA = run600(77);
    const runB = run600(77);
    const runOther = run600(9001);

    assert.deepEqual(runA, runB);
    assert.ok(runA.activeHits.length > 0);

    const telegraphs = runA.events.filter(
      (e): e is Extract<BossChoreographyEvent, { type: 'telegraph_start' }> => e.type === 'telegraph_start',
    );
    const transitions = runA.events.filter(
      (e): e is Extract<BossChoreographyEvent, { type: 'phase_transition' }> => e.type === 'phase_transition',
    );

    assert.deepEqual(
      transitions.map((t) => ({ tick: t.tick, from: t.from, to: t.to })),
      [
        { tick: 181, from: 1, to: 2 },
        { tick: 381, from: 2, to: 3 },
      ],
    );

    const seenPatterns = new Set<BossPatternId>(telegraphs.map((t) => t.pattern));
    assert.equal(seenPatterns.size, 4);
    for (let i = 1; i < telegraphs.length; i++) {
      assert.notEqual(telegraphs[i]?.pattern, telegraphs[i - 1]?.pattern);
    }

    const otherTelegraphs = runOther.events.filter(
      (e): e is Extract<BossChoreographyEvent, { type: 'telegraph_start' }> => e.type === 'telegraph_start',
    );
    assert.notDeepEqual(
      telegraphs.map((t) => t.pattern),
      otherTelegraphs.map((t) => t.pattern),
    );
  });

  test('paused step freezes sequencer and snapshotBossChoreography returns an immutable copy', () => {
    const state = createBossChoreography(13, 1.0, 20);
    const snapBefore = snapshotBossChoreography(state);

    const paused = stepBossChoreography(state, {
      hp: 1000,
      maxHp: 1000,
      bossX: 0,
      bossZ: 0,
      targetX: 0,
      targetZ: 4,
      paused: true,
    });
    assert.equal(paused.status, 'cooldown');
    assert.equal(paused.cooldownRemaining, 20);
    assert.equal(snapBefore.tick, 0);

    const escalated = stepBossChoreography(state, {
      hp: 200,
      maxHp: 1000,
      bossX: 0,
      bossZ: 0,
      targetX: 0,
      targetZ: 4,
    });
    assert.equal(escalated.phase, 3);
    assert.ok(escalated.cooldownRemaining <= BOSS_PHASE_CADENCE[3].cooldownTicks - 1);
    assert.ok(escalated.events.some((e) => e.type === 'phase_transition' && e.to === 3));
  });
});

describe('six-boss-archetypes: pure hard sci-fi terminology audit', () => {
  test('boss names in the ecology, the Gallery roster and the boss bar hold no theatrical word', () => {
    const E = { kind: 'understudy', elite: true, awake: true, pack: 1, attackCooldown: 0 };
    const names = [
      ...Object.values(TILESET_ECOLOGIES).map((e) => e.boss.name),
      ...Object.values(ACT3_ZONE_BOSS_SPECS).map((b) => b.name),
      barName(E as unknown as Parameters<typeof barName>[0], undefined, true, undefined),
    ];
    assert.ok(names.length >= 20);
    for (const name of names) {
      assert.doesNotMatch(name, FORBIDDEN_FILM_SET_TERMS);
      assert.doesNotMatch(name, /choreograph/i);
    }
  });

  test('runtime specs in bossModels.ts and bossChoreography.ts contain zero legacy film-set terminology', () => {
    for (const tilesetId of TILESET_IDS) {
      const spec = bossSpecForTileset(tilesetId);
      assert.equal(FORBIDDEN_FILM_SET_TERMS.test(spec.id), false, `forbidden term in id ${spec.id}`);
      assert.equal(FORBIDDEN_FILM_SET_TERMS.test(spec.title), false, `forbidden term in title ${spec.title}`);
      assert.equal(
        FORBIDDEN_FILM_SET_TERMS.test(spec.glbPath),
        false,
        `forbidden term in path ${spec.glbPath}`,
      );
    }

    for (const pattern of BOSS_PATTERN_IDS) {
      const spec = BOSS_PATTERN_SPECS[pattern];
      assert.equal(FORBIDDEN_FILM_SET_TERMS.test(spec.id), false, `forbidden term in pattern ${spec.id}`);
      assert.equal(
        FORBIDDEN_FILM_SET_TERMS.test(spec.callout),
        false,
        `forbidden term in callout ${spec.callout}`,
      );
      assert.equal(FORBIDDEN_FILM_SET_TERMS.test(spec.shape), false, `forbidden term in shape ${spec.shape}`);
    }

    for (const phase of [1, 2, 3] as const satisfies readonly BossPhase[]) {
      const cadence = BOSS_PHASE_CADENCE[phase];
      assert.equal(
        FORBIDDEN_FILM_SET_TERMS.test(cadence.designation),
        false,
        `forbidden term in phase designation ${cadence.designation}`,
      );
    }
  });

  test('source files bossModels.ts and bossChoreography.ts contain zero legacy film-set terms and no sim Three/DOM imports', () => {
    const modelsSource = readFileSync(BOSS_MODELS_PATH, 'utf8');
    const choreographySource = readModuleSource('src/sim/ai/bossChoreography.ts');

    const modelsMatch = modelsSource.match(FORBIDDEN_FILM_SET_SOURCE_TERMS);
    assert.equal(modelsMatch, null, `legacy film-set term in bossModels.ts: ${modelsMatch?.[0]}`);

    const choreographyMatch = choreographySource.match(FORBIDDEN_FILM_SET_TERMS);
    assert.equal(
      choreographyMatch,
      null,
      `legacy film-set term in bossChoreography.ts: ${choreographyMatch?.[0]}`,
    );

    assert.equal(
      /\bfrom\s+['"]three\b/.test(choreographySource),
      false,
      'bossChoreography.ts must not import three',
    );
    assert.equal(
      /\b(window|document)\b/.test(choreographySource),
      false,
      'bossChoreography.ts must not touch DOM',
    );
  });
});
