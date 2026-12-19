/**
 * RUN SAMPLE implementations for the LIBRARY LAB tab, one per library in libraryRegistry.ts.
 *
 * Each sample exercises the project's own adapter (or the library directly when there is no
 * adapter) in isolation: its own instances, no access to the running world, no writes to game
 * state. This module is itself a lazy chunk (loaded when the tab opens); named static imports keep
 * tree-shaking intact (a namespace `import('three/webgpu')` pulled all of three into the app). Rapier's
 * WASM still loads only when its sample runs, inside createRapierPhysics. A sample
 * that cannot run here returns `{ ok: false, text }` saying why instead of faking a result.
 */
import { curveLinearClosed, lineRadial, scaleLinear } from 'd3';
import { keys } from 'idb-keyval';
import { Story } from 'inkjs';
import { createWorld, trait } from 'koota';
import { createNanoEvents } from 'nanoevents';
import { createNoise2D } from 'simplex-noise';
import {
  Mesh,
  MeshBasicNodeMaterial,
  Object3D,
  PlaneGeometry,
  Raycaster,
  REVISION,
  TorusKnotGeometry,
  Vector3,
} from 'three/webgpu';
import { getContext } from 'tone';
import { createStore } from 'zustand/vanilla';
import { ZZFX } from 'zzfx';
import { pulseHitSquash } from '../../../engine/animeThree';
import { animateStreakPulse } from '../../../engine/gsapUi';
import { animatePanelIn } from '../../../engine/motion';
import { createNavPathfinder } from '../../../engine/navigation/pathfinder';
import { buildMeshBvh, disposeMeshBvh } from '../../../engine/physics/bvh';
import { createRapierPhysics } from '../../../engine/physics/rapier';
import { computeKomputeSteer } from '../../../sim/ai/komputeSteering';
import { evaluateTacticalIntent } from '../../../sim/ai/sutraRules';
import { YukaSteering } from '../../../sim/ai/yukaAgent';
import { generateLabyrinthMask } from '../../../sim/level/labyrinthosAdapter';
import { generateRotCaveMask } from '../../../sim/level/rotAdapter';
import { ThemeSchema } from '../../../sim/level/schema';
import { LABYRINTH } from '../../../sim/level/tuning';
import { createRng } from '../../../sim/rng';
import { createFlow } from '../../flow';
import { h } from '../dom';

export interface SampleResult {
  ok: boolean;
  text: string;
  visual?: HTMLElement;
}
export interface SampleInput {
  seed: number;
  /** A scratch element the motion samples animate. */
  demo: HTMLElement;
}
export type Sample = (input: SampleInput) => Promise<SampleResult>;

const fail = (text: string): SampleResult => ({ ok: false, text });

function canvas(size = 64): { el: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const el = h('canvas', { width: size, height: size });
  return { el, ctx: el.getContext('2d') };
}

/** Draws a waveform of `data` into a 128x64 canvas. */
function waveform(data: ArrayLike<number>): HTMLCanvasElement {
  const el = h('canvas', { width: 256, height: 64 });
  const ctx = el.getContext('2d');
  if (ctx) {
    ctx.strokeStyle = '#18e0d0';
    ctx.beginPath();
    const step = Math.max(1, Math.floor(data.length / 256));
    for (let x = 0; x < 256; x++) {
      const v = data[x * step] ?? 0;
      const y = 32 - v * 30;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  el.style.width = '256px';
  el.style.height = '64px';
  return el;
}

/** Seek-and-separate toy shared by the Yuka and Kompute samples: 6 agents, 60 ticks at 1/60 s. */
function steeringToy(
  step: (i: number, agents: { x: number; z: number; vx: number; vz: number }[]) => { x: number; z: number },
): { visual: HTMLCanvasElement; text: string } {
  const agents = Array.from({ length: 6 }, (_, i) => ({ x: -4, z: -2.5 + i, vx: 0, vz: 0 }));
  const paths = agents.map((a) => [{ x: a.x, z: a.z }]);
  for (let t = 0; t < 60; t++) {
    const wants = agents.map((_, i) => step(i, agents));
    agents.forEach((a, i) => {
      const w = wants[i] ?? { x: 0, z: 0 };
      a.vx = w.x * 4;
      a.vz = w.z * 4;
      a.x += a.vx / 60;
      a.z += a.vz / 60;
      paths[i]?.push({ x: a.x, z: a.z });
    });
  }
  const { el, ctx } = canvas(128);
  if (ctx) {
    const px = (v: number) => 64 + v * 12;
    ctx.fillStyle = '#ff2442';
    ctx.fillRect(px(4) - 2, px(0) - 2, 4, 4);
    for (const p of paths) {
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      p.forEach((q, k) => {
        if (k === 0) ctx.moveTo(px(q.x), px(q.z));
        else ctx.lineTo(px(q.x), px(q.z));
      });
      ctx.stroke();
    }
  }
  const minGap = Math.min(
    ...agents.flatMap((a, i) => agents.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.z - b.z))),
  );
  const meanX = agents.reduce((s, a) => s + a.x, 0) / agents.length;
  return {
    visual: el,
    text: `60 ticks: mean x ${meanX.toFixed(2)} (target 4), min gap ${minGap.toFixed(2)} m`,
  };
}

export const SAMPLES: Record<string, Sample> = {
  '@yantra-core/sutra': async () => {
    const cases = [
      {
        label: 'boss at 30 % hp, 3 m',
        kind: 'understudy',
        elite: false,
        dist: 3,
        hpRatio: 0.3,
        nearbyAllies: 0,
      },
      {
        label: 'heretic at 20 % hp, 5 m',
        kind: 'heretic',
        elite: false,
        dist: 5,
        hpRatio: 0.2,
        nearbyAllies: 1,
      },
      {
        label: 'runner in reach, 2 allies',
        kind: 'runner',
        elite: false,
        dist: 1,
        hpRatio: 1,
        nearbyAllies: 2,
      },
    ] as const;
    const lines = cases.map(
      (c) =>
        `${c.label.padEnd(28)} -> ${evaluateTacticalIntent({
          kind: c.kind,
          elite: c.elite,
          dist: c.dist,
          attackRange: 1.4,
          hpRatio: c.hpRatio,
          nearbyAllies: c.nearbyAllies,
          alerted: true,
        })}`,
    );
    return { ok: true, text: lines.join('\n') };
  },

  yuka: async () => {
    const steer = new YukaSteering();
    const r = steeringToy((i, agents) => {
      const a = agents[i] ?? { x: 0, z: 0 };
      steer.begin(a.x, a.z);
      agents.forEach((b, j) => {
        if (j !== i && Math.hypot(a.x - b.x, a.z - b.z) < 1.2) steer.addNeighbor(b.x, b.z);
      });
      steer.arrive(4, 0, 0.3);
      steer.separate(1.5);
      return { x: steer.out.x, z: steer.out.z };
    });
    return { ok: true, text: `YukaSteering arrive + separate\n${r.text}`, visual: r.visual };
  },

  kompute: async () => {
    const r = steeringToy((i, agents) => {
      const a = agents[i] ?? { x: 0, z: 0, vx: 0, vz: 0 };
      const near = agents.filter((b, j) => j !== i && Math.hypot(a.x - b.x, a.z - b.z) < 1.35);
      const out = computeKomputeSteer({ ...a, maxSpeed: 4 }, 4, 0, 0.5, near);
      // Kompute returns an acceleration: integrate it over one tick, as a velocity "want" of length <= 1.
      const wx = (a.vx + out.ax / 60) / 4;
      const wz = (a.vz + out.az / 60) / 4;
      const len = Math.hypot(wx, wz);
      return len > 1 ? { x: wx / len, z: wz / len } : { x: wx, z: wz };
    });
    return {
      ok: true,
      text: `computeKomputeSteer (adapter only, not used by the game)\n${r.text}`,
      visual: r.visual,
    };
  },

  labyrinthos: async ({ seed }) => {
    const mask = generateLabyrinthMask('cellular', 32, 32, seed);
    const { el, ctx } = canvas(32);
    if (ctx) {
      const img = ctx.createImageData(32, 32);
      mask.forEach((v, i) => {
        const c = v ? 235 : 20;
        img.data.set([c, c, c, 255], i * 4);
      });
      ctx.putImageData(img, 0, 0);
    }
    const floor = mask.reduce((s, v) => s + v, 0);
    return {
      ok: true,
      text: `cellular 32x32, seed ${seed}: ${floor} floor cells (${Math.round((floor / 1024) * 100)} %)`,
      visual: el,
    };
  },

  'rot-js': async ({ seed }) => {
    const n = 32;
    const mask = generateRotCaveMask(n, n, seed, LABYRINTH.rot);
    // odd-r hexes drawn as 2x2 pixel blocks, odd rows shifted by one pixel
    const { el, ctx } = canvas(2 * n + 1);
    if (ctx) {
      ctx.fillStyle = 'rgb(20,20,20)';
      ctx.fillRect(0, 0, 2 * n + 1, 2 * n);
      ctx.fillStyle = 'rgb(235,235,235)';
      mask.forEach((v, i) => {
        const row = Math.floor(i / n);
        if (v) ctx.fillRect(2 * (i % n) + (row & 1), 2 * row, 2, 2);
      });
    }
    const floor = mask.reduce((s, v) => s + v, 0);
    return {
      ok: true,
      text: `hex cave ${n}x${n}, seed ${seed}: ${floor} floor cells (${Math.round((floor / (n * n)) * 100)} %)`,
      visual: el,
    };
  },

  'pure-rand': async ({ seed }) => {
    const a = createRng(seed);
    const b = createRng(seed);
    const xs = Array.from({ length: 8 }, () => a.next());
    const same = xs.every((x) => x === b.next());
    return {
      ok: true,
      text: `seed ${seed}: ${xs.map((x) => x.toFixed(3)).join(' ')}\nsecond stream identical: ${same}`,
    };
  },

  'simplex-noise': async ({ seed }) => {
    const rng = createRng(seed);
    const noise = createNoise2D(() => rng.next());
    const { el, ctx } = canvas(64);
    if (ctx) {
      const img = ctx.createImageData(64, 64);
      for (let i = 0; i < 64 * 64; i++) {
        const v = noise((i % 64) / 16, Math.floor(i / 64) / 16);
        const c = Math.round((v * 0.5 + 0.5) * 255);
        img.data.set([c, c, c, 255], i * 4);
      }
      ctx.putImageData(img, 0, 0);
    }
    return {
      ok: true,
      text: `createNoise2D seeded from pure-rand (seed ${seed}), 64x64 at 1/16 scale`,
      visual: el,
    };
  },

  d3: async () => {
    const axes = ['DMG', 'RATE', 'RANGE', 'ARMOR', 'SPEED', 'CRIT'];
    const values = [0.8, 0.55, 0.4, 0.7, 0.9, 0.35];
    const r = scaleLinear().domain([0, 1]).range([0, 52]);
    const path = lineRadial<number>()
      .angle((_, i) => (i / axes.length) * Math.PI * 2)
      .radius((v) => r(v))
      .curve(curveLinearClosed)(values);
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '-64 -64 128 128');
    s.setAttribute('width', '128');
    s.setAttribute('height', '128');
    for (const k of [0.33, 0.66, 1]) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', String(r(k)));
      c.setAttribute('fill', 'none');
      c.setAttribute('stroke', 'rgba(255,255,255,0.2)');
      s.append(c);
    }
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', path ?? '');
    p.setAttribute('fill', 'rgba(24,224,208,0.35)');
    p.setAttribute('stroke', '#18e0d0');
    s.append(p);
    const wrap = h('div');
    wrap.append(s);
    return { ok: true, text: `lineRadial radar over ${axes.join(' / ')}`, visual: wrap };
  },

  gsap: async ({ demo }) => {
    animateStreakPulse(demo);
    return {
      ok: true,
      text: 'animateStreakPulse played on the demo square (skipped if reduced motion is on).',
    };
  },

  motion: async ({ demo }) => {
    animatePanelIn(demo);
    return { ok: true, text: 'animatePanelIn played on the demo square (skipped if reduced motion is on).' };
  },

  animejs: async () => {
    const obj = new Object3D();
    pulseHitSquash(obj, 1, true);
    const samples: string[] = [];
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 60));
      samples.push(`${obj.scale.x.toFixed(2)}/${obj.scale.y.toFixed(2)}`);
    }
    return {
      ok: true,
      text: `pulseHitSquash on a detached Object3D, scale x/y every 60 ms: ${samples.join('  ')}`,
    };
  },

  'three-mesh-bvh': async () => {
    const geo = new TorusKnotGeometry(1, 0.3, 200, 32);
    const mesh = new Mesh(geo, new MeshBasicNodeMaterial());
    const t0 = performance.now();
    buildMeshBvh(geo);
    const t1 = performance.now();
    const ray = new Raycaster();
    let hits = 0;
    for (let i = 0; i < 500; i++) {
      const a = (i / 500) * Math.PI * 2;
      ray.set(new Vector3(Math.cos(a) * 4, 0, Math.sin(a) * 4), new Vector3(-Math.cos(a), 0, -Math.sin(a)));
      if (ray.intersectObject(mesh, false).length > 0) hits++;
    }
    const t2 = performance.now();
    disposeMeshBvh(geo);
    geo.dispose();
    return {
      ok: true,
      text: `${geo.index ? geo.index.count / 3 : 0} triangles: BVH built in ${(t1 - t0).toFixed(1)} ms, 500 rays in ${(t2 - t1).toFixed(1)} ms, ${hits} hits`,
    };
  },

  'three-pathfinding': async () => {
    const geo = new PlaneGeometry(20, 20, 10, 10);
    geo.rotateX(-Math.PI / 2);
    const mesh = new Mesh(geo, new MeshBasicNodeMaterial());
    mesh.updateMatrixWorld(true);
    const nav = createNavPathfinder([mesh]);
    const path = nav.findPath(-8, -8, 8, 7);
    nav.dispose();
    geo.dispose();
    if (!nav.ready && !path) return fail('NavMesh zone could not be built from a 20x20 plane.');
    return {
      ok: path !== null,
      text: path
        ? `open 20x20 plane (straight line expected): ${path.length} waypoints from (-8,-8) to (8,7): ${path.map((p) => `(${p.x.toFixed(1)},${p.z.toFixed(1)})`).join(' ')}`
        : 'No path found on a 20x20 plane.',
    };
  },

  '@dimforge/rapier3d-compat': async () => {
    const t0 = performance.now();
    const phys = await createRapierPhysics();
    const t1 = performance.now();
    const moved = phys.moveCharacter(0, 0, 0.5, 0.25);
    for (let i = 0; i < 60; i++) phys.step();
    phys.dispose();
    return {
      ok: true,
      text: `own Rapier world (no colliders), ready in ${(t1 - t0).toFixed(0)} ms: move (0,0)+(0.5,0.25) -> (${moved.x.toFixed(2)}, ${moved.z.toFixed(2)}); 60 steps run, world disposed`,
    };
  },

  inkjs: async () => {
    const res = await fetch(`${import.meta.env.BASE_URL}story/collex.json`).catch(() => null);
    if (!res?.ok) return fail('public/story/collex.json not served: run `node scripts/story-build.mjs`.');
    const story = new Story(await res.text());
    try {
      story.ChoosePathString('chapter_02');
      const lines: string[] = [];
      while (story.canContinue && lines.length < 4) lines.push((story.Continue() ?? '').trim());
      const choices = story.currentChoices.map((c) => `[${c.text}]`);
      return {
        ok: true,
        text: `own Story instance, knot chapter_02:\n${lines.join('\n')}\n${choices.join(' ')}`,
      };
    } catch (err) {
      return fail(`Story ran into: ${String(err)}`);
    }
  },

  koota: async () => {
    const Pos = trait({ x: 0, z: 0 });
    const world = createWorld();
    for (let i = 0; i < 1000; i++) world.spawn(Pos({ x: i, z: -i }));
    const t0 = performance.now();
    let sum = 0;
    world.query(Pos).updateEach(([p]) => {
      sum += p.x;
    });
    const t1 = performance.now();
    world.destroy();
    return {
      ok: true,
      text: `own world: 1000 entities, one query pass ${(t1 - t0).toFixed(2)} ms, sum x = ${sum}`,
    };
  },

  zod: async () => {
    const good = ThemeSchema.safeParse('tenement');
    const bad = ThemeSchema.safeParse('shopping_mall');
    return {
      ok: true,
      text: `ThemeSchema('tenement') -> ${good.success}\nThemeSchema('shopping_mall') -> ${bad.success}: ${bad.error?.issues[0]?.message ?? ''}`,
    };
  },

  xstate: async () => {
    const flow = createFlow(false);
    const seen = [flow.state];
    for (const type of ['START', 'PAUSE', 'RESUME', 'TITLE'] as const) {
      flow.send({ type });
      seen.push(flow.state);
    }
    return { ok: true, text: `own flow actor: ${seen.join(' -> ')}` };
  },

  'idb-keyval': async () => {
    try {
      const ks = await keys();
      return {
        ok: true,
        text: `read-only: ${ks.length} keys in the default store: ${ks.map(String).join(', ')}`,
      };
    } catch (err) {
      return fail(`IndexedDB not available here: ${String(err)}`);
    }
  },

  zzfx: async () => {
    const samples = ZZFX.buildSamples(1, 0.05, 220, 0, 0.1, 0.2, 2, 1.5);
    const ch = samples;
    return {
      ok: true,
      text: `ZZFX.buildSamples: ${ch.length} samples at ${ZZFX.sampleRate} Hz (not played)`,
      visual: waveform(ch),
    };
  },

  tone: async () => {
    const ctx = getContext();
    return {
      ok: true,
      text: `read-only Tone context: state ${ctx.state}, ${ctx.sampleRate} Hz, lookAhead ${ctx.lookAhead}s. No offline render: Tone.Offline would swap the game's global context.`,
    };
  },

  nanoevents: async () => {
    const bus = createNanoEvents<{ ping: (n: number) => void }>();
    let total = 0;
    const off = bus.on('ping', (n) => {
      total += n;
    });
    for (let i = 1; i <= 1000; i++) bus.emit('ping', i);
    off();
    return { ok: true, text: `own emitter: 1000 events, sum ${total} (expected 500500)` };
  },

  zustand: async () => {
    const store = createStore<{ n: number }>(() => ({ n: 0 }));
    let notified = 0;
    const off = store.subscribe(() => {
      notified++;
    });
    for (let i = 0; i < 100; i++) store.setState({ n: i });
    off();
    return {
      ok: true,
      text: `own vanilla store: 100 sets, ${notified} notifications, n = ${store.getState().n}`,
    };
  },

  three: async () => {
    const gpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
    const forced = new URLSearchParams(window.location.search).get('forceWebGL') === '1';
    return {
      ok: true,
      text: `REVISION ${REVISION}; navigator.gpu ${gpu ? 'present' : 'absent'}; ?forceWebGL=1 ${forced}`,
    };
  },

  '@fontsource/noto-sans': async () => {
    const ok = document.fonts.check('12px "Noto Sans"');
    return { ok, text: ok ? 'document.fonts has Noto Sans loaded' : 'Noto Sans not loaded in this page yet' };
  },

  'three.quarks': async () =>
    fail(
      'Needs the live WebGPU scene and renderer; it cannot run in isolation. The call count shows bursts the game played.',
    ),
  'stats-gl': async () => fail('Needs the renderer; use TOGGLE STATS-GL in the INSPECTOR or SANDBOX tab.'),
  '@pixiv/three-vrm': async () =>
    fail('No .vrm avatar ships in public/assets and no game code calls loadVrmAvatar: nothing to load.'),
};
