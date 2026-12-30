/** One motion language: DESIGN.md, the script tokens and the style sheet name the same values. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { MENU_MOTION } from '../../../src/game/hud/menuMotion/tokens';

const design = readFileSync('DESIGN.md', 'utf8');
const css = readFileSync('src/game/hud/menuMotion/menuMotion.css', 'utf8');

const TIMES = ['open', 'close', 'answer', 'travel', 'count', 'line'] as const;

test('every time lies in the range of the spec and closing is the shortest', () => {
  for (const name of TIMES) {
    expect(MENU_MOTION[name], name).toBeGreaterThanOrEqual(120);
    expect(MENU_MOTION[name], name).toBeLessThanOrEqual(280);
    expect(MENU_MOTION.close).toBeLessThanOrEqual(MENU_MOTION[name]);
  }
  expect(MENU_MOTION.answer + MENU_MOTION.step * MENU_MOTION.steps).toBeLessThanOrEqual(280);
});

test('DESIGN.md and the style sheet carry the same tokens', () => {
  const block = design.slice(design.indexOf('\nmotion:'), design.indexOf('\ncomponents:'));
  for (const name of TIMES) {
    expect(block, name).toMatch(new RegExp(`  ${name}:\\n    duration: "${MENU_MOTION[name]}ms"`));
  }
  for (const [name, value] of [
    ['panel', MENU_MOTION.panelShift],
    ['content', MENU_MOTION.nudge],
  ] as const)
    expect(block).toContain(`    ${name}: "${value}px"`);
  for (const [token, value] of [
    ['open', `${MENU_MOTION.open}ms`],
    ['close', `${MENU_MOTION.close}ms`],
    ['line', `${MENU_MOTION.line}ms`],
    ['answer', `${MENU_MOTION.answer}ms`],
    ['shift', `${MENU_MOTION.panelShift}px`],
    ['ease', MENU_MOTION.ease],
  ])
    expect(css).toContain(`--mm-${token}: ${value};`);
  expect(block).toContain(MENU_MOTION.ease);
});
