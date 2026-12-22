/** Pure decisions for owner-supplied stems. The manifest uses the legacy installment names. */
interface SlotEntry {
  file: string;
  zoneTilesets?: readonly string[];
  tilesetOverrides?: readonly string[];
  tilesetFile?: string;
  sceneFallback?: string;
}
export function slotFor(slots: Readonly<Record<string, SlotEntry>>, scene: string, tileset?: string) {
  const entries = Object.entries(slots);
  const match = tileset
    ? entries.find(
        ([, s]) =>
          s.tilesetFile === `${tileset}.mp3` ||
          s.tilesetOverrides?.includes(`${tileset}.mp3`) ||
          s.zoneTilesets?.includes(`${tileset}.mp3`),
      )
    : undefined;
  const key =
    (['title', 'hub', 'boss', 'finale'].includes(scene) ? scene : match?.[0]) ??
    entries.find(([, s]) => s.sceneFallback === `${scene}.mp3`)?.[0] ??
    scene;
  const name = key.replace(/^installment_/, 'sector_');
  const roots = [...new Set([...(tileset ? [tileset] : []), name, scene])];
  return {
    name,
    calm:
      name === 'boss' ? ['boss.mp3', 'default.mp3'] : [...roots.map((r) => `${r}.calm.mp3`), 'default.mp3'],
    combat: name === 'hub' || name === 'boss' ? [] : roots.map((r) => `${r}.combat.mp3`),
  };
}

const targets = {
  silent: [0, 0, 0],
  calm: [1, 0, 0],
  title: [1, 0, 0],
  hub: [1, 0, 0],
  combat: [0.3, 1, 0],
  boss: [0, 0, 1],
} as const;
interface Score {
  state: keyof typeof targets;
  gains: (typeof targets)[keyof typeof targets];
  elapsed: number;
  collapsed: boolean;
}
function score(state: Score['state'], elapsed = 0, collapsed = false): Score {
  return { state, gains: targets[state], elapsed, collapsed };
}
export const initialScore = score('silent');
interface Facts {
  scene: string;
  combat: number;
  awakeBossDistance?: number;
  unlocked: boolean;
  available: boolean;
  collapse: boolean;
}
export function nextMusicState(previous: Score, facts: Facts, dt: number): Score {
  if (previous.collapsed || facts.collapse) return score('silent', 0, true);
  if (!facts.unlocked || !facts.available) return initialScore;
  if (facts.scene === 'title' || facts.scene === 'hub') return score(facts.scene);
  if ((facts.awakeBossDistance ?? Infinity) <= 30) return score('boss');
  const fighting = previous.state === 'combat';
  const elapsed = previous.state === 'calm' || fighting ? previous.elapsed : 0;
  const high = facts.combat >= 0.35;
  const low = facts.combat < 0.15;
  if (!high && !low) return score(fighting ? 'combat' : 'calm', elapsed);
  if (fighting === high) return score(fighting ? 'combat' : 'calm');
  // Allow for accumulated floating point error at 30 and 180 fixed steps.
  const next = elapsed + dt;
  if (next + 1e-10 >= (fighting ? 3 : 0.5)) return score(fighting ? 'calm' : 'combat');
  return score(fighting ? 'combat' : 'calm', next);
}
