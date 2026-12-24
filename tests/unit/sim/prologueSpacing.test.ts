/** The tutorial's steps are spaced: each prompt waits for its place on the way (prologue-onboarding-zone). */
import { afterEach, describe, expect, it } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { prologuePlaces } from '../../../src/sim/level/prologueCorridor';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { deployPrologueZone0, getPrologueState } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import {
  createPrologueState,
  getPrologueHudPrompt,
  isOnPrologueRoute,
  PROLOGUE_STEPS,
} from '../../../src/sim/systems/prologueOnboarding';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Enemy, Npc, Position } from '../../../src/sim/world/traits';

const sims: Sim[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

function prologue(): SimInternal {
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: false }) as SimInternal;
  sims.push(sim);
  deployPrologueZone0(sim, 7);
  step(sim, noActions());
  return sim;
}
const standOn = (sim: SimInternal, p: { x: number; z: number }) => {
  sim.player?.set(Position, { x: p.x, z: p.z });
  step(sim, noActions());
};
/** Dodges, then lets the dodge end and the energy come back. */
function dodge(sim: SimInternal): void {
  step(sim, { ...noActions(), dodge: true, moveX: 1 });
  for (let i = 0; i < 180; i++) step(sim, noActions());
}
function walkEast(sim: SimInternal, metres: number): void {
  const from = sim.player?.get(Position)?.x ?? 0;
  for (let i = 0; i < 600 && (sim.player?.get(Position)?.x ?? 0) < from + metres; i++) {
    step(sim, { ...noActions(), moveX: 1 });
  }
}
const objective = (sim: SimInternal) => getPrologueHudPrompt(getPrologueState(sim)).objective;
const ROUTE = 'Follow the markers';

describe('spaced tutorial steps', () => {
  it('Dash prompt waits for the seam', () => {
    const sim = prologue();
    walkEast(sim, 4);
    expect(getPrologueState(sim)).toMatchObject({ step: 'dash', placesReached: 0 });
    expect(objective(sim)).toBe(ROUTE);
    standOn(sim, prologuePlaces().dash);
    expect(getPrologueState(sim)).toMatchObject({ step: 'dash', placesReached: 1 });
    expect(objective(sim)).not.toBe(ROUTE);
  });

  it('Early dodge does not use up the dash step', () => {
    const sim = prologue();
    walkEast(sim, 4.5);
    dodge(sim);
    expect(getPrologueState(sim)).toMatchObject({ step: 'dash', dashesTriggered: 0 });
    standOn(sim, prologuePlaces().dash);
    dodge(sim);
    expect(getPrologueState(sim).step).toBe('combat');
  });

  it('Combat prompt waits for the encounter bay', () => {
    const sim = prologue();
    walkEast(sim, 4.5);
    standOn(sim, prologuePlaces().dash);
    dodge(sim);
    expect(objective(sim)).toBe(ROUTE);
    standOn(sim, prologuePlaces().combat);
    expect(getPrologueState(sim)).toMatchObject({ step: 'combat', placesReached: 2 });
    expect(objective(sim)).not.toBe(ROUTE);
    // The prompt comes before the first hostile notices the player.
    for (const e of sim.world.query(Enemy)) expect(e.get(Enemy)?.awake).toBe(false);
  });

  it('Hostiles sleep behind the corner', () => {
    const sim = prologue();
    standOn(sim, prologuePlaces().dash);
    const hostiles = [...sim.world.query(Enemy, Position)];
    const before = hostiles.map((e) => ({ ...e.get(Position) }));
    for (let i = 0; i < 600; i++) step(sim, noActions());
    expect(hostiles).toHaveLength(3);
    for (const e of hostiles) expect(e.get(Enemy)?.awake).toBe(false);
    expect(hostiles.map((e) => ({ ...e.get(Position) }))).toEqual(before);
  });

  it('No field encounters in the prologue or a Sector', () => {
    expect(prologue().world.query(Npc)).toHaveLength(0);
    const sector = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
    sims.push(sector);
    expect(sector.world.query(Npc)).toHaveLength(0);
  });

  it('a reload starts the way again and keeps the finished steps', () => {
    const sim = prologue();
    walkEast(sim, 4.5);
    standOn(sim, prologuePlaces().dash);
    dodge(sim);
    const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    if (!save) throw new Error('save refused');
    const loaded = createSim({ seed: 7, scene: 'hub', save }) as SimInternal;
    sims.push(loaded);
    expect(getPrologueState(loaded)).toMatchObject({ step: 'combat', placesReached: 0 });
  });

  it('Prompt voice: every prompt and route line is one line by k04-internal without "go east"', () => {
    for (const name of PROLOGUE_STEPS) {
      for (let placesReached = 0; placesReached <= 3; placesReached++) {
        const state = { ...createPrologueState(), step: name, placesReached };
        const prompt = getPrologueHudPrompt(state);
        expect(prompt.speaker).toBe('k04-internal');
        expect(prompt.line).toMatch(/^.+$/);
        expect(`${prompt.line} ${prompt.objective}`).not.toMatch(/\beast\b/i);
        expect(prompt.objective === ROUTE).toBe(isOnPrologueRoute(state));
      }
    }
  });
});
