import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import {
  createRapidDebugRevealDetector,
  isDebugButtonRevealed,
  onDebugButtonReveal,
  resetDebugButtonReveal,
  revealDebugButton,
} from '../../../src/game/contracts/debugAccess';
import { controlsHelpRows } from '../../../src/game/hud/controlsHelp';

const ROOT = resolve(import.meta.dirname, '../../..');

describe('Debug 0×3 reveal and Escape menu layout', () => {
  afterEach(() => {
    resetDebugButtonReveal();
  });

  test('debug button starts hidden on default URL, visible with ?debug=1, never visible with ?test=1', () => {
    expect(isDebugButtonRevealed('')).toBe(false);
    expect(isDebugButtonRevealed('?debug=1')).toBe(true);
    expect(isDebugButtonRevealed('?test=1')).toBe(false);

    let notified = 0;
    const off = onDebugButtonReveal(() => {
      notified++;
    });
    revealDebugButton();
    expect(notified).toBe(1);
    expect(isDebugButtonRevealed('')).toBe(true);
    expect(isDebugButtonRevealed('?test=1')).toBe(false);
    off();
  });

  test('rapid 0 detector triggers only on 3 taps within the 1200ms window', () => {
    const detector = createRapidDebugRevealDetector(3, 1200);
    expect(detector.tap(100)).toBe(false);
    expect(detector.tap(400)).toBe(false);
    // 3rd tap outside window from 1st tap expires tap 1 (100), leaving [400, 1500]
    expect(detector.tap(1500)).toBe(false);
    // Tap at 1550 is within 1200ms of 400 -> completes 3 rapid taps
    expect(detector.tap(1550)).toBe(true);
  });

  test('Escape menu controls never mention Debug and dialogs.css widens .dlg-pause with 2-column controls', () => {
    const rows = controlsHelpRows();
    for (const row of rows) {
      expect(row.label.toLowerCase()).not.toContain('debug');
      expect(row.keys.toLowerCase()).not.toContain('tab');
    }
    const pauseSrc = readFileSync(resolve(ROOT, 'src/game/hud/menus/pause.ts'), 'utf8');
    expect(pauseSrc).toContain('dlg-pause');
    expect(pauseSrc.toLowerCase()).not.toContain('debug');

    const dialogsCss = readFileSync(resolve(ROOT, 'src/game/hud/styles/dialogs.css'), 'utf8');
    expect(dialogsCss).toMatch(/\.dlg-pause\s*\{[^}]*width:\s*min\(calc\(820/);
    expect(dialogsCss).toMatch(
      /\.dlg-pause\s+\.controls-list\s*\{[^}]*grid-template-columns:\s*auto\s+minmax\(0,\s*1fr\)\s+auto\s+minmax\(0,\s*1fr\)/,
    );
  });
});
