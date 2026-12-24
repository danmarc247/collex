/** Spec paint-grid: what gets painted, in which colour, and what a painted floor does to footsteps. */
import { describe, expect, test } from 'vitest';
import { hexToWorld, worldToHex } from '../../../src/sim/core';
import { Surface, Tile } from '../../../src/sim/level';
import { summarize } from '../../../src/sim/summary';
import { must } from '../../../src/sim/systems';
import { killPaint, paintAt, paintCell, paintGrid, splatBlob } from '../../../src/sim/systems/paint';
import { ENEMY } from '../../../src/sim/tuning';
import { Paint, type PaintId } from '../../../src/sim/world/events';
import { cellAt } from '../../../src/sim/world/nav';
import { Enemy, Facing, Health, Position } from '../../../src/sim/world/traits';
import { actions, invulnerable, ofType, placePlayer, refSim, run, spawn } from './helpers';

/** Turns every floor cell further south than `z` into wall. */
function wallSouthOf(sim: ReturnType<typeof refSim>, z: number): number[] {
  const g = paintGrid(sim);
  const walls: number[] = [];
  for (let i = 0; i < g.cells.length; i++)
    if (hexToWorld(i % g.w, Math.floor(i / g.w)).z > z) {
      sim.level.tiles[i] = Tile.WALL;
      walls.push(i);
    }
  return walls;
}

describe('the paint grid', () => {
  test('Count in snapshot: the cells a splat wrote are the cells counted', () => {
    const sim = refSim();
    const written = splatBlob(sim, 12, 12, 1.5, Paint.CRIMSON);
    expect(written).toBeGreaterThan(3);
    expect(summarize(sim).paintCells).toBe(written);
  });

  test('Wall or outside: neither a wall cell nor a cell outside the level is written', () => {
    const sim = refSim();
    const walls = wallSouthOf(sim, 12);
    const g = paintGrid(sim);
    splatBlob(sim, 12, 12, 3, Paint.CRIMSON);
    expect(paintAt(sim, 12, 10)).toBe(Paint.CRIMSON);
    for (const i of walls) expect(g.cells[i]).toBe(Paint.NONE);
    expect(paintCell(sim, -3, 5, Paint.CRIMSON)).toBe(false);
    expect(splatBlob(sim, -30, -30, 2, Paint.CRIMSON)).toBe(0);
  });

  test('Plain kill colour: crimson without a colour effect', () => {
    const sim = refSim();
    expect(killPaint(sim, false)).toBe(Paint.CRIMSON);
    expect(killPaint(sim, true)).toBe(Paint.CRIMSON);
  });

  test('Colour effects: cyan before white before amber, amber only on a crit', () => {
    const paint = (effects: readonly string[], crit = true) => {
      const sim = refSim();
      for (const e of effects) sim.p.effects.add(e as never);
      return killPaint(sim, crit);
    };
    expect(paint(['industrial_cyan'], false)).toBe(Paint.CYAN);
    expect(paint(['monochrome_bleach'], false)).toBe(Paint.WHITE);
    expect(paint(['sodium_overdrive'])).toBe(Paint.AMBER);
    expect(paint(['sodium_overdrive'], false)).toBe(Paint.CRIMSON);
    expect(paint(['sodium_overdrive', 'monochrome_bleach', 'industrial_cyan'])).toBe(Paint.CYAN);
    expect(paint(['sodium_overdrive', 'monochrome_bleach'])).toBe(Paint.WHITE);
  });

  const swing = (withTarget: boolean) => {
    const sim = refSim();
    invulnerable(sim, 1000);
    placePlayer(sim, 12, 12);
    sim.p.stats.critPct = -1000;
    if (withTarget) spawn(sim, 'enforcer', 12, 13.4).set(Health, { hp: 1e6, max: 1e6 });
    const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 16 }), 150);
    return { sim, splats: ofType(log, 'splat').map((s) => s.ev.paint as PaintId) };
  };

  test('Combo colours: the three halberd steps streak cyan, crimson, ochre', () => {
    const { splats } = swing(true);
    expect(splats.slice(0, 3)).toEqual([Paint.CYAN, Paint.CRIMSON, Paint.OCHRE]);
  });

  test('Whiff: a swing that hits nothing paints nothing', () => {
    const { sim, splats } = swing(false);
    expect(splats).toEqual([]);
    expect(summarize(sim).paintCells).toBe(0);
  });

  test('Canister over wall: of the pool only the floor cells turn ochre', () => {
    const sim = refSim();
    invulnerable(sim, 1000);
    placePlayer(sim, 12, 18);
    spawn(sim, 'heretic', 12, 12, { awake: true });
    run(sim, actions(), 1);
    const walls = wallSouthOf(sim, 18.2);
    const log = run(sim, actions(), 70);
    const pool = ofType(log, 'splat').find((s) => s.ev.paint === Paint.OCHRE);
    expect(pool?.ev.radius).toBe(ENEMY.canisterPool);
    expect(paintAt(sim, 12, 17)).toBe(Paint.OCHRE);
    const g = paintGrid(sim);
    for (const i of walls) expect(g.cells[i]).toBe(Paint.NONE);
  });

  const stride = (paint: PaintId) => {
    const sim = refSim();
    placePlayer(sim, 4, 12);
    for (let x = 4; x <= 20; x++) {
      const at = hexToWorld(x, worldToHex(4, 12).row);
      sim.level.surface[cellAt(sim.nav, at.x, at.z)] = Surface.CONCRETE;
      if (paint !== Paint.NONE) paintCell(sim, at.x, at.z, paint);
    }
    const steps = ofType(run(sim, actions({ moveX: 1 }), 30), 'step');
    expect(steps.length).toBeGreaterThan(0);
    return steps.map((s) => s.ev.wet);
  };

  test('Step on paint: a stride on a crimson cell of concrete is wet', () => {
    expect(stride(Paint.CRIMSON)).not.toContain(false);
  });

  test('Step on bare concrete: a stride on unpainted concrete is dry', () => {
    expect(stride(Paint.NONE)).not.toContain(true);
  });
});

test('Enemy on cyan: a walking enemy runs 1.25 times as fast and turns at 0.35 of its rate', () => {
  const chase = (paint: PaintId) => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 20, 12);
    const enemy = spawn(sim, 'enforcer', 8, 12, { awake: true });
    enemy.set(Enemy, { state: 'chase' });
    paintGrid(sim).cells.fill(paint);
    enemy.set(Facing, { angle: -Math.PI / 2 }); // away from the player
    let turned = 0;
    let top = 0;
    for (let i = 0; i < 40; i++) {
      const before = must(enemy.get(Position));
      const facing = must(enemy.get(Facing)).angle;
      run(sim, actions(), 1);
      const after = must(enemy.get(Position));
      const delta = must(enemy.get(Facing)).angle - facing;
      turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))));
      top = Math.max(top, Math.hypot(after.x - before.x, after.z - before.z));
    }
    return { turned, top };
  };
  const plain = chase(Paint.NONE);
  const cyan = chase(Paint.CYAN);
  expect(cyan.turned / plain.turned).toBeCloseTo(ENEMY.cyanTurn, 2);
  expect(cyan.top / plain.top).toBeCloseTo(1.25, 1);
});
