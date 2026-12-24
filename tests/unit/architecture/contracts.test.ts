import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../../..');
const CONTRACTS_PATH = join(ROOT, 'src/game/contracts/index.ts');

function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, (_m, pre: string) => pre);
}

describe('src/game/contracts/index.ts boundary invariants', () => {
  const raw = readFileSync(CONTRACTS_PATH, 'utf8');
  const code = stripComments(raw);

  test('has zero runtime imports or dynamic imports', () => {
    const importLines = [...code.matchAll(/^\s*import\s+(.+)$/gm)].map((m) => m[0].trim());
    for (const line of importLines) {
      expect(line, `Expected type-only import, found: ${line}`).toMatch(/^import\s+type\b/);
    }

    const runtimeReexports = [...code.matchAll(/^\s*export\s+(?!type\b)[^;]*\bfrom\s+['"][^'"]+['"]/gm)];
    expect(runtimeReexports).toEqual([]);

    expect(code).not.toMatch(/\bimport\s*\(/);
    expect(code).not.toMatch(/\brequire\s*\(/);
  });

  test('has zero imports from hud, view, story, or three (even type-only)', () => {
    const specifiers = [...code.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');
    expect(specifiers.length).toBeGreaterThan(0);

    for (const spec of specifiers) {
      expect(spec).not.toMatch(/(^|\/)(hud|view|story)(\/|$)/);
      expect(spec).not.toMatch(/^three(\/|$)/);
    }
  });

  test('routed HUD modules consume read-only view contracts without direct src/sim imports', () => {
    const routedModules = [
      { path: 'src/game/hud/dockMeters.ts', contract: 'HudVitalsView' },
      { path: 'src/game/hud/currencies.ts', contract: 'HudCurrenciesView' },
      { path: 'src/game/hud/prompt.ts', contract: 'HudPromptView' },
    ] as const;

    for (const mod of routedModules) {
      const modCode = stripComments(readFileSync(join(ROOT, mod.path), 'utf8'));
      const specifiers = [...modCode.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');
      expect(specifiers, `${mod.path} should import contracts from ../contracts`).toContain('../contracts');
      expect(modCode, `${mod.path} should reference ${mod.contract}`).toContain(mod.contract);
      for (const spec of specifiers) {
        expect(spec, `${mod.path} must not directly import from src/sim`).not.toMatch(/(^|\/)sim(\/|$)/);
      }
    }
  });
});
