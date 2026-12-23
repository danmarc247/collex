import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';

test('architecture report counts physical lines and flags forbidden cross-layer dependencies', () => {
  const root = mkdtempSync(join(tmpdir(), 'collex-layers-'));
  try {
    for (const [file, text] of Object.entries({
      engine: "import type { Sim } from '../sim';\n",
      sim: "import '../shared';\nexport interface Sim {}",
      shared: "import '../engine';\nimport 'zod';\n",
      game: "import '../engine';\nimport '../sim';\n",
    })) {
      const dir = join(root, 'src', file);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'index.ts'), text);
    }
    const script = resolve(import.meta.dirname, '../../../scripts/arch-report.mjs');
    const report = execFileSync(process.execPath, [script, root], { encoding: 'utf8' });
    expect(report).toContain('4 TypeScript files, 7 lines.');
    const violations = report.split('## Layer boundary violations')[1]?.split('## Deep imports')[0];
    expect(violations).toContain('engine imports sim');
    expect(violations).toContain('shared imports engine');
    expect(violations).toContain('shared imports zod');
    expect(violations).not.toContain('game imports');
    expect(violations).not.toContain('sim imports shared');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
