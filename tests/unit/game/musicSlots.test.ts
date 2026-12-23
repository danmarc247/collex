import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { MUSIC_SLOTS, type MusicPlace, musicSlot } from '../../../src/game/musicSlots';
import { SECTORS, TILESET_IDS } from '../../../src/game/view/level/tilesets';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';

const place = (p: Partial<MusicPlace> = {}): MusicPlace => ({
  tileset: 'corroded_noir',
  title: false,
  credits: false,
  won: false,
  refused: false,
  silent: false,
  finaleFight: false,
  bossDistance: Infinity,
  capstone: false,
  ...p,
});

describe('music slot list', () => {
  test('42 distinct slots: 1 menu, 5 hubs, 16 zones, 17 bosses, 1 won, 1 refused, 1 credits', () => {
    const count = (prefix: string) => MUSIC_SLOTS.filter((s) => s.startsWith(prefix)).length;
    expect(new Set(MUSIC_SLOTS).size).toBe(42);
    expect(['menu', 'hub_', 'zone_', 'boss_', 'won', 'refused', 'credits'].map(count)).toEqual([
      1, 5, 16, 17, 1, 1, 1,
    ]);
  });

  test('every tileset has its slot, every zone with a boss has a boss slot', () => {
    const hubs = SECTORS.map((s) => s.hub);
    for (const id of TILESET_IDS) {
      const slot = musicSlot(place({ tileset: id }), null);
      expect(slot).toBe(hubs.includes(id) ? `hub_${hubs.indexOf(id) + 1}` : `zone_${id}`);
      expect(MUSIC_SLOTS).toContain(slot);
      if (hubs.includes(id)) continue;
      expect(TILESET_ECOLOGIES[id]?.boss.name).toBeTruthy();
      expect(MUSIC_SLOTS).toContain(`boss_${id}`);
    }
  });

  test('CUSTOM_MUSIC.md lists exactly these files', () => {
    const guide = readFileSync('CUSTOM_MUSIC.md', 'utf8');
    const listed = [...guide.matchAll(/^\| `(\w+\.mp3)` \|/gm)].map((m) => m[1]);
    expect(listed.sort()).toEqual(MUSIC_SLOTS.map((s) => `${s}.mp3`).sort());
  });
});

describe('music slot choice', () => {
  test('title and credits', () => {
    expect(musicSlot(place({ title: true }), null)).toBe('menu');
    expect(musicSlot(place({ title: true, credits: true }), 'menu')).toBe('credits');
  });

  test('White Void uses its zone loop without an active boss', () => {
    expect(musicSlot(place({ tileset: 'white_void' }), null)).toBe('zone_white_void');
  });

  test('a boss starts within 30 m, holds to 45 m, and ends when it dies', () => {
    const at = (bossDistance: number, previous: string) =>
      musicSlot(place({ tileset: 'bloom_gallery', bossDistance }), previous);
    const [zone, boss] = ['zone_bloom_gallery', 'boss_bloom_gallery'];
    expect(at(30.1, zone)).toBe(zone);
    expect(at(30, zone)).toBe(boss);
    expect(at(45, boss)).toBe(boss);
    expect(at(45.1, boss)).toBe(zone);
    expect(at(Infinity, boss)).toBe(zone);
  });

  test('the capstone of Amber Dew has its own loop', () => {
    const amber = place({ tileset: 'amber_dew', bossDistance: 10 });
    expect(musicSlot(amber, null)).toBe('boss_amber_dew');
    expect(musicSlot({ ...amber, capstone: true }, null)).toBe('boss_cobalt_leviathan');
  });

  test('silence wins over everything', () => {
    expect(musicSlot(place({ silent: true, refused: true, won: true, title: true }), 'menu')).toBeNull();
  });
});
