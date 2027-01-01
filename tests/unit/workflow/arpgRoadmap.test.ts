/** Proposal coverage only. Replace design evidence with combat or UI tests at delivery. */
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const cases = [
  [
    'bench-preview',
    'Deterministic transfer in play',
    'Collex-307j.4',
    'only the donor is destroyed, the imprint survives and duplicate confirmation spends nothing',
  ],
  [
    'bench-preview',
    'Overclock risk in play',
    'Collex-307j.5',
    'one key is consumed and the paired benefit and penalty persist together',
  ],
  [
    'bench-preview',
    'Reroll guarantee in play',
    'Collex-307j.6',
    'the same options remain without a sixth charge or a way to reroll by reloading',
  ],
  [
    'scaled-route-board',
    'Contract offers in play',
    'Collex-mdo1.4',
    'offers remain identical and immediate ordinary replay stays available',
  ],
  [
    'scaled-route-board',
    'Targeted farming in play',
    'Collex-mdo1.6',
    'the selected encounter changes and reward weights normalize without extra gear rolls or bypassing eligibility',
  ],
  [
    'scaled-route-board',
    'Horizontal mastery in play',
    'Collex-mdo1.7',
    'the Pale Sovereign remains available and contracts can be played afterward',
  ],
  [
    'signature-tradeoffs',
    'Signature effects in play',
    'Collex-8lff.6',
    'one half-strength echo occurs 42 ticks later and no echo follows it',
  ],
  [
    'tactical-combat',
    'Starter combination in play',
    'Collex-n58p.1',
    'the player can trigger Volatile Slag without a drop and sees one short prompt at most once',
  ],
  [
    'tactical-combat',
    'Impact and execution in play',
    'Collex-n58p.2',
    'the arc hits one other eligible target and cannot trigger another arc',
  ],
  [
    'tactical-combat',
    'Reaction and contrast in play',
    'Collex-n58p.3',
    'danger outlines remain readable with sound off and repeated hits cannot stun-lock the pack',
  ],
  [
    'tactical-combat',
    'Precision dodge in play',
    'Collex-n58p.4',
    'energy is credited once up to capacity and an empty dodge grants nothing',
  ],
  [
    'skill-transformations',
    'Mutually exclusive transformations in play',
    'Collex-ttzh.1',
    'the next cast chains only among afflicted enemies, loses penetration and retains its cooldown',
  ],
  [
    'skill-transformations',
    'Early experimentation in play',
    'Collex-ttzh.2',
    'the chosen behaviour persists without spending Scrip or changing bindings',
  ],
  [
    'rarity-roles',
    'Lower tier utility in play',
    'Collex-h2sh.2',
    'each has a legal use and the T2 specialty can exceed the same T3 roll',
  ],
  [
    'rarity-roles',
    'Upper tier tradeoffs in play',
    'Collex-h2sh.2',
    'the comparison shows the downside and any lost interaction before equipping',
  ],
  [
    'rarity-roles',
    'Campaign budget in play',
    'Collex-h2sh.4',
    'experience milestones hold and drop counts stay within the existing budget',
  ],
] as const;

test.each(cases)('%s specifies %s', (name, scenario, bead, outcome) => {
  const archived = name === 'skill-transformations';
  const dir = archived
    ? 'openspec/changes/archive/2026-12-31-skill-transformations'
    : `openspec/changes/${name}`;
  if (archived) {
    expect(readFileSync(`${dir}/proposal.md`, 'utf8')).toContain('Deferred on 31 December 2026');
    expect(readFileSync(`${dir}/proposal.md`, 'utf8')).toContain('Retired by the owner on 1 January 2027');
    expect(existsSync(`openspec/specs/${name}`)).toBe(false);
  }
  const active = existsSync(dir);
  const spec = readFileSync(
    active ? `${dir}/specs/${name}/spec.md` : `openspec/specs/${name}/spec.md`,
    'utf8',
  );
  const section = spec.split(`#### Scenario: ${scenario}\n`)[1]?.split('\n#')[0];
  expect(section).toContain('- **WHEN** ');
  expect(section).toContain(`- **THEN** ${outcome}`);
  if (active) {
    const row = readFileSync(`${dir}/verification.md`, 'utf8')
      .split('\n')
      .find((line) => line.startsWith(`| ${scenario} |`));
    expect(row).toContain(bead);
  }
});
