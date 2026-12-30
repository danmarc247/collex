/** The effect chain in a real audio context (openspec/changes/dynamic-sound-effects). */
import { expect, test, vi } from 'vitest';
import { createRig, decibel, energy, listenerAt, mixOf, RATE, spectrum } from './soundRig';

const WARNINGS = ['telegraph', 'telegraph_enforcer', 'vent_warning', 'heat_alarm', 'inspector_warn'];

// Scenario: Warnings and voices
test('a warning is the same sample for sample with low health, full Friction and a menu as without effects', async () => {
  for (const name of [...WARNINGS, 'heat_warning', 'power_sag', 'bossArrivalKlaxon']) {
    const play = async (tier: 'minimal' | 'high') => {
      const rig = await createRig({ seconds: 3, tier, ambience: 0 });
      const listener = listenerAt(100);
      rig.at(0, () => rig.engine.settle(listener, mixOf({ health: 0.05, friction: 1, menu: true })));
      rig.at(1, () => expect(rig.engine.play(name, listener, 4, 0)).toBe(true));
      const [left] = await rig.render();
      rig.engine.dispose();
      return left as Float32Array;
    };
    const plain = await play('minimal');
    const withEffects = await play('high');
    let most = 0;
    let difference = 0;
    for (let i = RATE; i < plain.length; i++) {
      most = Math.max(most, Math.abs(plain[i] as number));
      difference = Math.max(difference, Math.abs((plain[i] as number) - (withEffects[i] as number)));
    }
    expect(most, name).toBeGreaterThan(0.01);
    expect(difference, name).toBeLessThan(1e-6);
  }
});

// Scenario: Behind a wall
test('an explosion behind a wall is darker than the same one in the open', async () => {
  const play = async (walled: boolean) => {
    const rig = await createRig({ seconds: 4, tier: 'high', ambience: 0 });
    const listener = listenerAt(100, { blocked: () => walled });
    rig.at(0, () => rig.engine.settle(listener, mixOf()));
    rig.at(0.5, () => rig.engine.play('explosion', listener, 6, 0));
    const [left] = await rig.render();
    rig.engine.dispose();
    const all = spectrum(left as Float32Array, 0.5, 3);
    const total = energy(all, 20, 20000);
    let weighted = 0;
    for (const [i, p] of all.power.entries()) weighted += i * all.hz * p;
    return { total, high: energy(all, 2000, 20000) / total, centroid: weighted / total };
  };
  const open = await play(false);
  const walled = await play(true);
  console.log(
    `wall: centroid ${open.centroid.toFixed(0)} -> ${walled.centroid.toFixed(0)} Hz, share above 2 kHz ${decibel(walled.high / open.high).toFixed(1)} dB, level ${decibel(walled.total / open.total).toFixed(1)} dB`,
  );
  // An explosion is low already; what a wall takes from it is its top.
  expect(walled.centroid).toBeLessThan(open.centroid * 0.9);
  expect(decibel(walled.high / open.high)).toBeLessThan(-12);
  expect(walled.total).toBeLessThan(open.total);
});

/**
 * The worst step and bend against what a clean tone of the same pitch and of the level it has at that moment
 * makes. A clean tone measures 1; a jump stands far above.
 */
function roughness(signal: Float32Array, hz: number): { step: number; bend: number } {
  const period = Math.ceil(RATE / hz);
  const turn = 2 * Math.sin((Math.PI * hz) / RATE);
  let step = 0;
  let bend = 0;
  for (let i = RATE / 2; i < signal.length - period; i++) {
    const before = signal[i - 1] as number;
    const here = signal[i] as number;
    const after = signal[i + 1] as number;
    const moved = Math.abs(here - before);
    const bent = Math.abs(after - 2 * here + before);
    // The level is looked up only where this sample could be a new worst case.
    if (moved <= step * 0.02 * turn && bent <= bend * 0.02 * turn ** 2) continue;
    let level = 0;
    for (let j = -period; j <= period; j++) level = Math.max(level, Math.abs(signal[i + j] as number));
    // Below this the tone is inaudible.
    if (level < 0.002) continue;
    step = Math.max(step, moved / (level * turn));
    bend = Math.max(bend, bent / (level * turn ** 2));
  }
  return { step, bend };
}

// Scenario: No click
test.each([220, 1000])(
  'menu, health and sweeps change under a %i Hz tone without a step larger than the tone makes',
  async (hz) => {
    const states = [
      { health: 1, menu: false },
      { health: 1, menu: true },
      { health: 0, menu: false },
      { health: 0.2, menu: false },
    ];
    const run = async (changes: 'game' | 'jumps') => {
      const rig = await createRig({ seconds: 8, tier: 'high', ambience: 0 });
      const inner = rig.engine as unknown as {
        graph: { effects: { buses: { world: GainNode }; makeRoom(...a: number[]): void } };
        effects: { sweep(seconds: number, now: number): void };
      };
      const tone = new OscillatorNode(rig.ctx, { frequency: hz });
      const level = new GainNode(rig.ctx, { gain: 0.2 });
      tone.connect(level).connect(inner.graph.effects.buses.world);
      tone.start();
      rig.at(0, () => rig.engine.settle(listenerAt(0), mixOf(states[0])));
      if (changes === 'jumps')
        // The control: a level that is set at once, as a careless change would do it.
        for (const [i, t] of [2.0107, 3.0231, 4.0379, 5.0513].entries())
          rig.at(t, () => {
            level.gain.value = i % 2 ? 0.2 : 0.02;
          });
      for (let i = 1; changes === 'game' && i < 150; i++) {
        const t = i * 0.05;
        // A new state every 0.7 s, a sweep every 1.6 s.
        const mix = mixOf(states[Math.floor(t / 0.7) % states.length]);
        if (i % 32 === 16) rig.at(t, () => inner.effects.sweep(1.2, rig.ctx.currentTime));
        // Warnings overlap and take turns: each time the tone steps back in its own octave.
        if (i % 7 === 3) rig.at(t, () => inner.graph.effects.makeRoom(hz, 0.3, 1, 1, rig.ctx.currentTime));
        rig.at(t, () => rig.engine.update(listenerAt(i * 3), mix, 0.05));
      }
      const [left] = (await rig.render()) as [Float32Array];
      rig.engine.dispose();
      return roughness(left, hz);
    };
    const moving = await run('game');
    const jumped = await run('jumps');
    console.log(
      `${hz} Hz: step ${moving.step.toFixed(3)} and bend ${moving.bend.toFixed(3)} of the tone's own; with hard jumps ${jumped.step.toFixed(1)} and ${jumped.bend.toFixed(1)}`,
    );
    // A level that glides adds a few percent to the slope of a tone.
    expect(moving.step).toBeLessThanOrEqual(1.05);
    // Making room for a warning is a fade of a few hundredths of a second; its start and end bend a little.
    expect(moving.bend).toBeLessThanOrEqual(1.5);
    expect(Math.max(jumped.step, jumped.bend / 2)).toBeGreaterThan(2);
  },
);

// Scenario: Fixed number of nodes
test('a thousand sounds leave the graph with the nodes and connections it had', async () => {
  const known = new Set<object>();
  const edges = new Map<AudioNode, number>();
  let counting = false;
  const added: string[] = [];
  const see = (node: object) => {
    if (known.has(node)) return;
    known.add(node);
    if (counting && !(node instanceof AudioBufferSourceNode)) added.push(node.constructor.name);
  };
  const connect = AudioNode.prototype.connect;
  const disconnect = AudioNode.prototype.disconnect;
  const spies = [
    vi.spyOn(AudioNode.prototype, 'connect').mockImplementation(function (this: AudioNode, ...args: never[]) {
      see(this);
      see(args[0] as unknown as object);
      if (!(this instanceof AudioBufferSourceNode)) edges.set(this, (edges.get(this) ?? 0) + 1);
      return (connect as (...a: never[]) => AudioNode).apply(this, args);
    } as typeof connect),
    vi.spyOn(AudioNode.prototype, 'disconnect').mockImplementation(function (
      this: AudioNode,
      ...args: never[]
    ) {
      if (!(this instanceof AudioBufferSourceNode)) edges.set(this, (edges.get(this) ?? 0) - 1);
      return (disconnect as (...a: never[]) => void).apply(this, args);
    } as typeof disconnect),
  ];
  // Watched from before the engine is built, so that every node of the graph is known.
  const rig = await createRig({ seconds: 26, tier: 'high', ambience: 0 });
  try {
    const names = ['hit', 'explosion', 'telegraph', 'break_fire', 'fault_sparks', 'shot', 'vent_warning'];
    let played = 0;
    let asked = 0;
    const sound = () => {
      const i = asked++;
      // Open, behind a wall, without a place: every way through the graph.
      const listener = listenerAt(asked * 40, { blocked: () => i % 3 === 0 });
      const name = names[i % names.length] as string;
      if (rig.engine.play(name, listener, i % 5 === 0 ? undefined : 4, 0)) played++;
    };
    const stats = () => rig.engine.stats().persistent;
    rig.at(0, () => rig.engine.settle(listenerAt(0), mixOf()));
    let before = { nodes: 0, edges: 0 };
    const total = () => [...edges.values()].reduce((sum, n) => sum + n, 0);
    rig.at(0.5, () => {
      // Every voice has been on every way once before the count starts.
      for (let i = 0; i < 96; i++) sound();
    });
    rig.at(1, () => {
      before = { nodes: stats(), edges: total() };
      counting = true;
      played = 0;
    });
    for (let step = 0; step < 100; step++)
      rig.at(1.1 + step * 0.24, () => {
        for (let i = 0; i < 12; i++) sound();
      });
    await rig.render();
    expect(played).toBeGreaterThanOrEqual(1000);
    expect(stats()).toBe(before.nodes);
    expect(added).toEqual([]);
    // A voice that changes its way takes one connection down and makes one.
    expect(total()).toBe(before.edges);
    console.log(
      `nodes: ${played} sounds, ${before.nodes} shared nodes before and after, ${before.edges} connections`,
    );
  } finally {
    for (const spy of spies) spy.mockRestore();
    rig.engine.dispose();
  }
});
