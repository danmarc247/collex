/**
 * Nothing that Sectors I to V name may be missing: files on disk, landmarks, models, sounds,
 * ambience, intercoms and greetings. Files that are deliberately absent are listed here by name,
 * so the list can only shrink on purpose.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, test } from 'vitest';
import { LEVEL_DOWNLOAD_BUDGET_BYTES } from '../../../src/engine/assets/residencyManifest';
import { PLACE_BEDS, PLACE_LAYERS } from '../../../src/engine/audio/placeAmbience';
import { EVENT_SOUNDS, SOUNDS } from '../../../src/engine/audio/sounds';
import {
  GREETING_STATIONS,
  OUTPOST_GREETING_PREFIXES,
  resolveGreetingKnot,
  resolveIntercomKnot,
} from '../../../src/game/story/table';
import { ENEMY_ARCHETYPE_GLBS, enemyGlbFor } from '../../../src/game/view/actors/enemyModels';
import { TILESET_LANDMARKS } from '../../../src/game/view/level/murals';
import { placeFiles } from '../../../src/game/view/level/placeFiles';
import { SECONDARY_LANDMARKS } from '../../../src/game/view/level/stations/landmarkAnchor';
import type { TilesetId } from '../../../src/game/view/level/tilesets';
import { ACT2_ENEMY_ROSTER, ACT2_ZONE_BOSS_IDS } from '../../../src/sim/enemies/act2FoundryRoster';
import { ACT3_ENEMY_ROSTER, ACT3_ZONE_BOSS_IDS } from '../../../src/sim/enemies/act3GalleryRoster';
import { ACT4_ENEMY_ROSTER, ACT4_ZONE_BOSS_IDS } from '../../../src/sim/enemies/act4BleachRoster';
import {
  ACT5_ENEMY_ROSTER,
  ACT5_FINALE_BOSS_ID,
  ACT5_ZONE_BOSS_IDS,
} from '../../../src/sim/enemies/act5CollapseRoster';
import { BOSS_ARCHETYPES } from '../../../src/sim/enemies/ecology';
import { fresh } from '../story/helpers';

const ROOT = path.resolve(import.meta.dirname, '../../..');

const HUBS = ['projection_sanctuary', 'hub_foundry', 'hub_gallery', 'hub_bleach', 'hub_collapse'] as const;
const ZONES_BY_SECTOR = {
  1: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
  2: ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'],
  3: ['bloom_gallery', 'triptych_monolith', 'polarized_prism'],
  4: ['white_void', 'schematic_vellum', 'frost_monolith'],
  5: ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex'],
} as const satisfies Record<number, readonly TilesetId[]>;
const ZONES: readonly TilesetId[] = Object.values(ZONES_BY_SECTOR).flat();
const PLACES: readonly TilesetId[] = [...HUBS, ...ZONES, 'wet_room_finale'];

const ENEMY_KINDS = ['standin', 'runner', 'enforcer', 'heretic', 'drone', 'understudy'] as const;
const NAMED_ENEMIES = [ACT2_ENEMY_ROSTER, ACT3_ENEMY_ROSTER, ACT4_ENEMY_ROSTER, ACT5_ENEMY_ROSTER].flatMap(
  (roster) => Object.keys(roster),
);

/** The music is the owner's own work and is not in the repository. */
const OWNER_SUPPLIED = /\.mp3$/;

/** Built by scripts/forge-sector-landmarks.mjs, one for each place after Sector I. */
const PLACE_LANDMARKS = [
  'outpost_foundry_ladle',
  'outpost_gallery_iris',
  'outpost_bleach_fold',
  'outpost_collapse_mast',
  'sodium_lamp_rack',
  'ferrofluid_poles',
  'amber_comb_wall',
  'bloom_petal_fan',
  'triptych_hinge',
  'prism_tower',
  'void_door_frame',
  'vellum_drafting_board',
  'frost_fracture_cluster',
  'web_tension_ring',
  'astrolabe_dial_stand',
  'synaptic_trunk',
  'wet_room_chair',
];

const onDisk = (url: string): boolean =>
  fs.existsSync(path.join(ROOT, 'public', url.replace(/^\/?(public\/)?/, '')));

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? sourceFiles(p) : /\.(ts|css)$/.test(e.name) ? [p] : [];
  });
}

const hasSound = (event: string): boolean => {
  const entry = EVENT_SOUNDS[event];
  const names = entry === undefined ? [] : Array.isArray(entry) ? entry : [entry];
  return names.length > 0 && names.every((name) => SOUNDS[name] !== undefined);
};

describe('Sectors I to V: nothing is missing', () => {
  test('every asset file named in the source exists', () => {
    const missing = new Set<string>();
    for (const file of sourceFiles(path.join(ROOT, 'src'))) {
      const text = fs.readFileSync(file, 'utf8');
      const found = text.matchAll(
        /['"`(]\/?(?:public\/)?((?:assets|story)\/[\w\-./]+\.(?:glb|webp|png|jpg|ktx2|hdr|ogg|mp3|wav|woff2|json|svg))['"`)]/g,
      );
      for (const [, url] of found) {
        if (url && !OWNER_SUPPLIED.test(url) && !onDisk(url)) missing.add(`${url} (${path.basename(file)})`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  test.each(PLACES)('%s prefetch files exist and fit the level download budget', async (place) => {
    for (const tier of ['low', 'mid', 'high'] as const) {
      const files = await placeFiles(place, tier);
      expect(files.length).toBeGreaterThan(0);
      const bytes = files.reduce(
        (total, file) => total + fs.statSync(path.join(ROOT, 'public', file)).size,
        0,
      );
      expect(bytes, `${place} ${tier}`).toBeLessThan(LEVEL_DOWNLOAD_BUDGET_BYTES);
    }
  });

  test('every place has a landmark model on disk', () => {
    for (const place of PLACES) {
      const entry = TILESET_LANDMARKS[place];
      expect(onDisk(entry.landmarkGlb), `${place} landmark`).toBe(true);
    }
    for (const [place, url] of Object.entries(SECONDARY_LANDMARKS)) expect(onDisk(url), place).toBe(true);
  });

  test('every place after Sector I has a landmark of its own within the prop budget', async () => {
    const run = promisify(execFile);
    await Promise.all(
      PLACE_LANDMARKS.map((name) =>
        // asset-lint exits with 1, and the promise rejects with its report, when a budget is broken.
        run(process.execPath, ['scripts/asset-lint.mjs', `public/assets/landmarks/${name}.glb`, 'prop'], {
          cwd: ROOT,
        }),
      ),
    );
    const registered = [
      ...HUBS.slice(1).map((id) => TILESET_LANDMARKS[id].landmarkGlb),
      ...ZONES.slice(3).map((id) => SECONDARY_LANDMARKS[id]),
      TILESET_LANDMARKS.wet_room_finale.landmarkGlb,
    ];
    expect(registered).toEqual(PLACE_LANDMARKS.map((name) => `/assets/landmarks/${name}.glb`));
  }, 60_000);

  test('every place resolves to an enemy model on disk for every enemy kind', () => {
    for (const place of PLACES)
      for (const kind of ENEMY_KINDS) expect(onDisk(enemyGlbFor(place, kind)), `${place} ${kind}`).toBe(true);
    for (const spec of Object.values(ENEMY_ARCHETYPE_GLBS)) expect(onDisk(spec.path), spec.path).toBe(true);
  });

  test('every enemy and boss has its sounds', () => {
    const missing: string[] = [];
    for (const id of [...ENEMY_KINDS, ...NAMED_ENEMIES])
      for (const action of ['aggro', 'telegraph', 'attack', 'hurt', 'move', 'death'])
        if (!hasSound(`${action}:${id}`)) missing.push(`${action}:${id}`);
    const bosses = [
      ...BOSS_ARCHETYPES,
      'rorschach_auditor',
      'deck05_sovereign',
      'prussian_architect',
      ...ACT2_ZONE_BOSS_IDS,
      ...ACT3_ZONE_BOSS_IDS,
      ...ACT4_ZONE_BOSS_IDS,
      ...ACT5_ZONE_BOSS_IDS,
      ACT5_FINALE_BOSS_ID,
    ];
    for (const id of bosses)
      for (const action of ['telegraph', 'attack', 'phase', 'death'])
        if (!hasSound(`${action}:${id}`)) missing.push(`${action}:${id}`);
    expect(missing).toEqual([]);
  });

  test('every place after Sector I has its own ambience', () => {
    const later = PLACES.filter(
      (p) => p !== 'projection_sanctuary' && !(ZONES_BY_SECTOR[1] as readonly string[]).includes(p),
    );
    expect(Object.keys(PLACE_BEDS).sort()).toEqual([...later].sort());
    for (const place of later)
      expect(
        PLACE_LAYERS.some((l) => l.places?.[place]),
        place,
      ).toBe(true);
  });

  test('every outpost has a greeting at every station, and every zone an intercom', () => {
    const missing: string[] = [];
    const has = (knot: string | null): boolean => {
      if (!knot) return false;
      try {
        fresh().ChoosePathString(knot);
        return true;
      } catch {
        return false;
      }
    };
    for (const depth of OUTPOST_GREETING_PREFIXES.keys())
      for (const station of GREETING_STATIONS)
        if (!has(resolveGreetingKnot(station, depth))) missing.push(`greeting ${station} at depth ${depth}`);
    for (const zone of [...ZONES, 'wet_room_finale'])
      if (!has(resolveIntercomKnot(zone))) missing.push(`intercom ${zone}`);
    expect(missing).toEqual([]);
  });

  test('every named enemy of Sectors II to V has a part kit of its own', () => {
    expect(NAMED_ENEMIES.filter((id) => !onDisk(`assets/enemies/parts/${id}.glb`))).toEqual([]);
  });
});
