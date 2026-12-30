/** openspec: art-direction-overhaul, minor-figure-look "Weight in every attack". On the real skeleton with the real clips. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { footSlide, slideLimit } from '../../../../src/game/view/actorReview/footSlide';
import { TEMPOS, type Tempo, tempoOf } from '../../../../src/game/view/actors/stance/tempo';
import { puppet, ROLES } from '../../fixtures/stancePuppet';

const each = test.each(ROLES);
const everywhere = test.each(TEMPOS.flatMap((t) => ROLES.map((r) => [t.name, r, t] as const)));
type Puppet = Awaited<ReturnType<typeof puppet>>;
type V = THREE.Vector3;

/** Every step of an attack, with the hand that strikes. */
async function attack(role: (typeof ROLES)[number], n: number, tempo?: Tempo) {
  const p = await puppet(role, { tempo });
  p.play('chase', 90);
  const rows: { hips: number; chest: number; hand: V; other: V; head: V }[] = [];
  const note = () =>
    rows.push({
      hips: hipsYaw(p),
      chest: p.chestYaw(),
      hand: p.hand('r'),
      other: p.hand('l'),
      head: p.at('head'),
    });
  note();
  const { windup, active, recover } = p.stats;
  p.play('windup', windup, { attack: n }, note);
  p.play('strike', active, { attack: n }, note);
  p.play('recover', recover, { attack: n }, note);
  p.play('chase', 40, {}, note);
  return { p, rows, windup, active, recover };
}
const hipsYaw = (p: Puppet) => {
  const across = p.at('upperlegl').sub(p.at('upperlegr'));
  return Math.atan2(-across.z, across.x);
};
/** Step at which a course has covered half of its way. */
const middle = (values: number[]) => {
  const [a, b] = [values[0] as number, values[values.length - 1] as number];
  return values.findIndex((v) => Math.abs(v - a) >= Math.abs(b - a) / 2);
};

// Scenario: Two attacks of one role
describe('Two attacks of one role', () => {
  each('%s: the wind-ups and the ways of the hand differ', async (role) => {
    const [a, b] = [await attack(role, 0), await attack(role, 1)];
    const far = (i: number) => {
      const [x, y] = [a.rows[i], b.rows[i]] as const;
      if (!x || !y) throw new Error('no step');
      return Math.max(x.hand.distanceTo(y.hand), x.other.distanceTo(y.other), x.head.distanceTo(y.head));
    };
    const { height } = a.p;
    expect(far(a.windup) / height).toBeGreaterThan(0.2);
    expect(far(a.windup + a.active) / height).toBeGreaterThan(0.2);
    expect(far(a.windup + a.active + Math.round(a.recover * 0.3)) / height).toBeGreaterThan(0.25);
  });

  each('%s takes them in turn', async (role) => {
    const p = await puppet(role);
    const ends: V[] = [];
    for (let i = 0; i < 3; i++) {
      p.play('chase', 90).play(
        'windup',
        p.stats.windup,
        {},
        (k) => k === p.stats.windup - 1 && ends.push(p.hand('r')),
      );
      p.play('strike', p.stats.active).play('recover', p.stats.recover);
    }
    const [a, b, c] = ends as [V, V, V];
    expect(a.distanceTo(b) / p.height).toBeGreaterThan(0.15);
    expect(a.distanceTo(c) / p.height).toBeLessThan(0.05);
  });
});

// Scenario: The body moves in turn
describe('The body moves in turn', () => {
  each('%s: hips before chest before hand', async (role) => {
    const { rows, windup } = await attack(role, 0);
    // From the end of the move the wrong way.
    const from = Math.floor(windup * 0.18);
    const part = rows.slice(from, windup);
    const end = part[part.length - 1] as (typeof rows)[number];
    const [hips, chest, hand] = [
      middle(part.map((r) => r.hips)),
      middle(part.map((r) => r.chest)),
      middle(part.map((r) => -r.hand.distanceTo(end.hand))),
    ];
    expect(hips).toBeLessThanOrEqual(chest);
    expect(chest).toBeLessThanOrEqual(hand);
    expect(hand - hips).toBeGreaterThanOrEqual(1);
  });

  each('%s: it moves the wrong way first and runs past the target after', async (role) => {
    for (const n of [0, 1]) {
      const { p, rows, windup, active, recover } = await attack(role, n);
      const at = (i: number) => (rows[i] as (typeof rows)[number]).chest;
      const [rest, coil] = [at(0), at(windup)];
      const wrong = at(Math.max(2, Math.round(windup * 0.14)));
      expect(Math.sign(wrong - rest)).toBe(-Math.sign(coil - rest));
      const hit = (rows[windup + active] as (typeof rows)[number]).hand;
      const out = (rows[windup + active + Math.round(recover * 0.25)] as (typeof rows)[number]).hand;
      expect(out.distanceTo(hit) / p.height).toBeGreaterThan(0.08);
    }
  });

  each('%s is back in its stance after an attack', async (role) => {
    const { p, windup, active, recover } = await attack(role, 0);
    const twin = await puppet(role);
    twin.play('chase', 90 + windup + active + recover + 40);
    p.play('chase', 30);
    twin.play('chase', 30);
    expect(p.at('head').distanceTo(twin.at('head')) / p.height).toBeLessThan(0.05);
    expect(p.hand('r').distanceTo(twin.hand('r')) / p.height).toBeLessThan(0.08);
  });
});

// Scenario: It stands alert
describe('It stands alert', () => {
  each('%s goes from one guard into the other, and is nearly still between', async (role) => {
    for (const tempo of TEMPOS) {
      const p = await puppet(role, { tempo });
      p.play('chase', 90);
      const at = () => [p.at('head'), p.hand('l'), p.hand('r')];
      const first = at();
      let last = first;
      let far = 0;
      let still = 0;
      const steps = 60 * 14;
      p.play('chase', steps, {}, () => {
        const now = at();
        far = Math.max(far, ...now.map((v, i) => v.distanceTo(first[i] as V) / p.height));
        if (Math.max(...now.map((v, i) => v.distanceTo(last[i] as V))) / p.height < 0.004) still++;
        last = now;
      });
      expect(far, tempo.name).toBeGreaterThan(role === 'heretic' ? 0.05 : 0.09);
      expect(still / steps, tempo.name).toBeGreaterThan(0.5);
    }
  });
});

// Scenario: A rhythm for each Sector
describe('A rhythm for each Sector', () => {
  test('the bodies of a Sector share its rhythm', () => {
    expect(tempoOf('noir_standin').name).toBe('nervous');
    expect(tempoOf('slag_brute').name).toBe('hydraulic');
    expect(tempoOf('gallery_usher').name).toBe('glassy');
    expect(tempoOf('chalk_standin').name).toBe('surgical');
    expect(tempoOf('splinter_standin').name).toBe('broken');
    expect(tempoOf('court_enforcer').name).toBe('certain');
    expect(tempoOf(null).name).toBe('nervous');
  });

  each('%s gets into its wind-up differently in each', async (role) => {
    const courses = await Promise.all(
      TEMPOS.map(async (t) => {
        const { rows, windup, p } = await attack(role, 0, t);
        const all = [...Array(windup).keys()].map((i) => (rows[i + 1] as (typeof rows)[number]).hand);
        return { name: t.name, all, height: p.height };
      }),
    );
    for (const a of courses)
      for (const b of courses) {
        if (a.name >= b.name) continue;
        const most = Math.max(...a.all.map((v, i) => v.distanceTo(b.all[i] as V))) / a.height;
        expect(most, `${a.name} and ${b.name}`).toBeGreaterThan(0.08);
      }
  });

  test('the surgical one moves in cuts, the feet do not', async () => {
    const p = await puppet('standin', { tempo: tempoOf('chalk_standin') });
    p.play('chase', 90, { speed: p.stats.speed });
    let held = 0;
    let feet = 0;
    let [chest, foot] = [p.chestYaw(), p.at('footl')];
    p.play('chase', 120, { speed: p.stats.speed }, () => {
      if (Math.abs(p.chestYaw() - chest) < 1e-6) held++;
      if (p.at('footl').distanceTo(foot) > 1e-4) feet++;
      [chest, foot] = [p.chestYaw(), p.at('footl')];
    });
    expect(held).toBeGreaterThan(80);
    expect(feet).toBeGreaterThan(110);
  });

  everywhere('%s %s: feet planted, soles on the floor, coil in time and held', async (_name, role, tempo) => {
    const p = await puppet(role, { tempo });
    const down = () => expect(p.soles()).toBeGreaterThan(-0.006 * p.height);
    const { speed } = p.stats;
    const feet = { l: [] as { y: number; z: number }[], r: [] as { y: number; z: number }[] };
    p.play('chase', 60, { speed }).play('chase', 240, { speed }, () => {
      down();
      for (const k of ['l', 'r'] as const) feet[k].push({ y: p.at(`foot${k}`).y, z: p.at(`foot${k}`).z });
    });
    for (const k of ['l', 'r'] as const)
      expect(footSlide(feet[k], speed, 1 / 60, p.height)).toBeLessThanOrEqual(slideLimit(p.height));
    for (const n of [0, 1]) {
      p.play('chase', 90, {}, down);
      // The attacks take turns, whatever number the simulation gives.
      const hands: V[] = [];
      p.play('windup', p.stats.windup, {}, () => {
        down();
        hands.push(p.hand('r'));
      });
      const end = hands[hands.length - 1] as V;
      expect(end.y, `attack ${n}`).toBeGreaterThan(p.at('head').y + 0.05 * p.height);
      expect(p.hand('l').y).toBeLessThan(p.at('upperarml').y);
      expect((hands[Math.ceil(p.stats.windup * 0.55)] as V).distanceTo(end) / p.height).toBeLessThan(0.07);
      p.play('strike', p.stats.active, {}, down);
      expect(p.hand('r').distanceTo(end) / p.height).toBeGreaterThan(0.3);
      p.play('recover', p.stats.recover, {}, down);
    }
  });

  // Chilled, hasted, and with the dragging leg on either side.
  everywhere('%s %s: no foot scrapes at any speed', async (_name, role, tempo) => {
    for (const heavy of [1, -1] as const)
      for (const speed of [0.8, 1.4, 2.1, 6]) {
        const p = await puppet(role, { tempo, heavy });
        const feet = { l: [] as { y: number; z: number }[], r: [] as { y: number; z: number }[] };
        p.play('chase', 60, { speed }).play('chase', 200, { speed }, () => {
          for (const k of ['l', 'r'] as const) feet[k].push({ y: p.at(`foot${k}`).y, z: p.at(`foot${k}`).z });
        });
        for (const k of ['l', 'r'] as const)
          expect(footSlide(feet[k], speed, 1 / 60, p.height)).toBeLessThanOrEqual(slideLimit(p.height));
      }
  });

  everywhere('%s %s: with Reduced motion nothing twitches, breaks or drifts', async (_name, role, tempo) => {
    const p = await puppet(role, { tempo, calm: true });
    p.play('chase', 200);
    const parts = () => [p.at('hips'), p.at('chest'), p.at('head'), p.hand('l'), p.hand('r')];
    const before = parts();
    p.play('chase', 120, {}, () => {
      parts().forEach((v, i) => {
        expect(v.distanceTo(before[i] as V) / p.height).toBeLessThan(0.002);
      });
    });
  });
});

// Scenario: Layers on top
describe('Layers on top', () => {
  each('%s: what another layer adds is gone in the next frame', async (role) => {
    const bones: THREE.Object3D[] = [];
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.2);
    const over = () => {
      for (const b of bones) b.quaternion.multiply(turn);
    };
    const [own, layered] = [await puppet(role), await puppet(role, { over })];
    for (const name of ['chest', 'head', 'upperarmr', 'hips']) bones.push(layered.bone(name));
    for (const p of [own, layered]) {
      p.play('chase', 200).play('windup', p.stats.windup).play('strike', p.stats.active);
      p.play('frozen', 60).play('chase', 100, { speed: p.stats.speed });
    }
    const back = turn.clone().invert();
    for (const b of bones) b.quaternion.multiply(back);
    const plain = own.state();
    layered.state().forEach((v, i) => {
      expect(v).toBeCloseTo(plain[i] as number, 6);
    });
  });
});
