/** openspec: art-direction-overhaul, minor-figure-look "Menacing stance". On the real skeleton with the real clips. */
import { describe, expect, test } from 'vitest';
import { footSlide, slideLimit } from '../../../../src/game/view/actorReview/footSlide';
import { enemyClips } from '../../../../src/game/view/actors/anim-table';
import type { StanceRole } from '../../../../src/game/view/actors/stance/table';
import { puppet, ROLES } from '../../fixtures/stancePuppet';

/** Degrees: chest ahead of the hips while it stands, and how far each knee is bent at least. */
const LEAN: Record<StanceRole, readonly [number, number]> = {
  standin: [12, 20],
  runner: [40, 75],
  enforcer: [12, 20],
  heretic: [8, 16],
};
const KNEE: Record<StanceRole, number> = { standin: 25, runner: 45, enforcer: 18, heretic: 12 };
const each = test.each(ROLES);

// Scenario: Ready to strike
describe('Ready to strike', () => {
  each('%s stands low, leans at the player and keeps its hands apart', async (role) => {
    const p = await puppet(role);
    p.play('chase', 40);
    const knees = { l: 180, r: 180 };
    const hips: number[] = [];
    p.play('chase', 240, {}, () => {
      const [low, high] = LEAN[role];
      expect(p.lean()).toBeGreaterThanOrEqual(low);
      expect(p.lean()).toBeLessThanOrEqual(high);
      for (const k of ['l', 'r'] as const) knees[k] = Math.min(knees[k], p.knee(k));
      hips.push(p.at('hips').y);
      const [l, r] = [p.hand('l'), p.hand('r')];
      expect(l.distanceTo(r) / p.height).toBeGreaterThan(0.26);
      // Never both hands on one level, as if offering something.
      expect(Math.abs(l.y - r.y) / p.height).toBeGreaterThan(0.03);
      expect(p.face().down).toBeGreaterThan(-6);
      expect(p.face().down).toBeLessThan(24);
    });
    expect(Math.min(knees.l, knees.r)).toBeGreaterThan(KNEE[role]);
    // No soft sway: the hips stay on their level.
    expect((Math.max(...hips) - Math.min(...hips)) / p.height).toBeLessThan(0.02);
    expect(Math.abs(p.shoulders()) / p.height).toBeGreaterThan(0.012);
  });

  test('the runner goes with its back almost level and its hands behind it', async () => {
    const p = await puppet('runner');
    p.play('chase', 60, { speed: p.stats.speed });
    p.play('chase', 90, { speed: p.stats.speed }, () => {
      expect(p.lean()).toBeGreaterThan(50);
      for (const k of ['l', 'r'] as const) expect(p.hand(k).z).toBeLessThan(p.at('chest').z);
    });
  });

  test('the enforcer never bobs its head, and one arm drags', async () => {
    const p = await puppet('enforcer');
    p.play('chase', 60, { speed: p.stats.speed });
    const heads: number[] = [];
    p.play('chase', 120, { speed: p.stats.speed }, () => {
      heads.push(p.at('head').y);
      expect(p.hand('r').y).toBeLessThan(p.hand('l').y);
    });
    expect((Math.max(...heads) - Math.min(...heads)) / p.height).toBeLessThan(0.02);
  });
});

// Scenario: Feet stay on the floor
describe('Feet stay on the floor', () => {
  each('%s neither slides nor sinks, in no state', async (role) => {
    const p = await puppet(role);
    const down = (what: string) => () =>
      expect(p.soles(), `${what}: sole under the floor`).toBeGreaterThan(-0.006 * p.height);
    for (const share of [0.45, 0.75, 1]) {
      const speed = p.stats.speed * share;
      const feet = { l: [] as { y: number; z: number }[], r: [] as { y: number; z: number }[] };
      p.play('chase', 60, { speed });
      p.play('chase', 240, { speed }, () => {
        down(`at ${speed} m/s`)();
        for (const k of ['l', 'r'] as const) feet[k].push({ y: p.at(`foot${k}`).y, z: p.at(`foot${k}`).z });
      });
      if (share < 1) continue;
      for (const k of ['l', 'r'] as const)
        expect(footSlide(feet[k], speed, 1 / 60, p.height)).toBeLessThanOrEqual(slideLimit(p.height));
    }
    p.play('chase', 30, {}, down('standing'));
    for (const attack of [0, 1]) {
      p.play('windup', p.stats.windup, { attack }, down('wind-up'));
      p.play('strike', p.stats.active, { attack }, down('strike'));
      p.play('recover', p.stats.recover, { attack }, down('recovery'));
    }
    p.play('stagger', 20, {}, down('hit'));
  });
});

// Scenario: A wind-up is seen from the game camera
describe('A wind-up is seen from the game camera', () => {
  each(
    '%s changes its outline early, holds still, and strikes on the step of the simulation',
    async (role) => {
      const p = await puppet(role);
      p.play('chase', 60);
      const rest = { l: p.hand('l'), r: p.hand('r') };
      const track: { l: ReturnType<typeof p.hand>; r: ReturnType<typeof p.hand> }[] = [];
      p.play('windup', p.stats.windup, {}, () => track.push({ l: p.hand('l'), r: p.hand('r') }));
      const end = track[track.length - 1] as (typeof track)[number];
      const high = Math.max(end.l.y, end.r.y);
      // Blade or arm above the head, and one hand at least a quarter of its height from where it was.
      expect(high).toBeGreaterThan(p.at('head').y + 0.05 * p.height);
      expect(Math.max(end.l.distanceTo(rest.l), end.r.distanceTo(rest.r)) / p.height).toBeGreaterThan(0.25);
      // In place by half time, then still.
      const half = track[Math.ceil(p.stats.windup * 0.55)] as (typeof track)[number];
      for (const k of ['l', 'r'] as const) expect(half[k].distanceTo(end[k]) / p.height).toBeLessThan(0.05);
      p.play('strike', p.stats.active);
      const moved = Math.max(p.hand('l').distanceTo(end.l), p.hand('r').distanceTo(end.r));
      expect(moved / p.height).toBeGreaterThan(0.3);
    },
  );

  each('%s: the heavy arm strikes, on whichever side it is', async (role) => {
    const [right, left] = [await puppet(role, { heavy: -1 }), await puppet(role, { heavy: 1 })];
    for (const p of [right, left]) p.play('chase', 40).play('windup', p.stats.windup);
    expect(right.hand('r').y).toBeGreaterThan(right.hand('l').y);
    expect(left.hand('l').y).toBeGreaterThan(left.hand('r').y);
    expect(left.hand('l').y).toBeCloseTo(right.hand('r').y, 1);
  });
});

// Scenario: Nothing waves or dances
describe('Nothing waves or dances', () => {
  type Puppet = Awaited<ReturnType<typeof puppet>>;
  const apart = (p: Puppet) => Math.abs(p.at('footl').x - p.at('footr').x) / p.height;
  const shoulder = (p: Puppet) => Math.max(p.at('upperarml').y, p.at('upperarmr').y);

  each('%s raises one arm in a wind-up, the other hand stays low, and its feet are apart', async (role) => {
    for (const attack of [0, 1]) {
      const p = await puppet(role);
      p.play('chase', 60).play('windup', p.stats.windup, { attack });
      const [l, r] = [p.hand('l'), p.hand('r')];
      expect(r.y).toBeGreaterThan(p.at('head').y + 0.05 * p.height);
      expect(l.y).toBeLessThan(p.at('upperarml').y - 0.05 * p.height);
      expect(apart(p)).toBeGreaterThan(0.16);
    }
  });

  test.each(['standin', 'runner'] as const)('%s aims its raised claws at the player', async (role) => {
    const p = await puppet(role);
    p.play('chase', 60).play('windup', p.stats.windup);
    const [elbow, claws] = [p.at('lowerarmr'), p.hand('r')];
    expect(elbow.y).toBeGreaterThan(p.at('upperarmr').y);
    expect(claws.z - elbow.z).toBeGreaterThan(Math.abs(claws.y - elbow.y));
    expect(claws.z - elbow.z).toBeGreaterThan(Math.abs(claws.x - elbow.x));
  });

  each('%s: no hand goes above the shoulders in a hit or as it dies', async (role) => {
    const p = await puppet(role);
    const low = () => {
      for (const k of ['l', 'r'] as const) expect(p.hand(k).y).toBeLessThan(shoulder(p));
    };
    p.play('chase', 60).play('stagger', 8, {}, (i) => i > 1 && low());
    expect(apart(p)).toBeGreaterThan(0.16);
    const dying = await puppet(role);
    dying.play('chase', 60).die(5, (i) => {
      if (i > 1) for (const k of ['l', 'r'] as const) expect(dying.hand(k).y).toBeLessThan(shoulder(dying));
    });
  });
});

// Scenario: The heretic watches
describe('The heretic watches', () => {
  test('its head is on the player at once, its body follows late', async () => {
    const p = await puppet('heretic');
    p.play('chase', 60);
    // The simulation turns it by 40 degrees to its left; the player is there.
    p.look(0, 0.7).play('chase', 4);
    expect(Math.abs(p.face().yaw)).toBeLessThan(12);
    expect(p.chestYaw()).toBeLessThan(-28);
    p.play('chase', 120);
    expect(p.chestYaw()).toBeGreaterThan(-14);
    expect(Math.abs(p.face().yaw)).toBeLessThan(6);
  });

  each('%s turns its head to the player within its limits, never farther than a neck goes', async (role) => {
    const p = await puppet(role);
    p.look(0.5).play('chase', 60);
    const near = p.face().yaw;
    p.look(3).play('chase', 60);
    expect(near).toBeGreaterThan(5);
    p.play('chase', 200, {}, () => {
      expect(Math.abs(p.face().yaw - p.chestYaw())).toBeLessThan(100);
    });
  });
});

// Scenario: Menace without twitches
describe('Menace without twitches', () => {
  each('%s keeps its stance and its wind-up without a twitch', async (role) => {
    const p = await puppet(role, { calm: true });
    p.play('chase', 120);
    expect(p.lean()).toBeGreaterThanOrEqual(LEAN[role][0]);
    const faces: number[] = [];
    p.play('chase', 240, {}, () => faces.push(p.face().yaw));
    expect(Math.max(...faces) - Math.min(...faces)).toBeLessThan(0.5);
    p.play('windup', p.stats.windup);
    expect(Math.max(p.hand('l').y, p.hand('r').y)).toBeGreaterThan(p.at('head').y);
  });
});

describe('the layer itself', () => {
  each('%s: the same steps give the same pose', async (role) => {
    const run = async () => {
      const p = await puppet(role, { seed: 0.62 });
      p.play('chase', 50).play('chase', 70, { speed: p.stats.speed }).play('windup', 11);
      return p.state();
    };
    expect(await run()).toEqual(await run());
  });

  each('%s: frozen it holds its pose to the last digit', async (role) => {
    const p = await puppet(role);
    p.play('chase', 50, { speed: p.stats.speed }).play('frozen', 30);
    const before = p.state();
    p.play('frozen', 60);
    p.state().forEach((v, i) => {
      expect(v).toBeCloseTo(before[i] as number, 9);
    });
  });

  each('%s: lying down and dead, the body belongs to the clip', async (role) => {
    const own = await puppet(role);
    const clip = await puppet(role, { stance: false });
    own.die(120);
    clip.die(120);
    expect(own.at('head').distanceTo(clip.at('head'))).toBeLessThan(0.02);
    expect(own.at('head').y / own.height).toBeLessThan(0.3);
    own.stance.release();
  });

  each('%s: a hit throws it within two steps', async (role) => {
    const p = await puppet(role);
    p.play('chase', 60);
    const [chest, head] = [p.chestYaw(), p.at('head')];
    p.play('stagger', 2);
    const turned = Math.abs(p.chestYaw() - chest) > 18;
    expect(turned || p.at('head').distanceTo(head) > 0.15 * p.height).toBe(true);
  });

  each('%s: every clip writes every bone the layer reads', async (role) => {
    const { rig } = await puppet(role);
    const clips = (rig as unknown as { clips: Map<string, { tracks: { name: string }[] }> }).clips;
    for (const name of enemyClips(role)) {
      const tracks = new Set(clips.get(name)?.tracks.map((t) => t.name.replaceAll('.', '').toLowerCase()));
      expect(tracks.has('hipsposition'), name).toBe(true);
      for (const b of [
        'hips',
        'spine',
        'chest',
        'head',
        'upperarm',
        'lowerarm',
        'upperleg',
        'lowerleg',
        'foot',
      ])
        for (const side of /arm|leg|foot/.test(b) ? ['l', 'r'] : [''])
          expect(tracks.has(`${b}${side}quaternion`), `${name}: ${b}${side}`).toBe(true);
    }
  });
});

test.each(['chalk_standin', 'noir_standin'])(
  '%s keeps its head behind the contact plane while its hand strikes',
  async (kit) => {
    const p = await puppet('standin', { kit });
    p.stance.playerDistance = 0.8;
    p.play('chase', 40);
    for (let turn = 0; turn < 2; turn++) {
      let front = 0,
        hand = 0;
      const read = () => {
        front = Math.max(front, p.at('head').z, p.at('chest').z);
        hand = Math.max(hand, p.hand('l').z, p.hand('r').z);
      };
      p.play('windup', p.stats.windup, {}, read)
        .play('strike', p.stats.active, {}, read)
        .play('recover', p.stats.recover, {}, read);
      expect(front).toBeLessThan(0.42);
      expect(hand).toBeGreaterThan(0.5);
    }
  },
);
