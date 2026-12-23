import { newStory } from './index';

const aliases: Record<string, string> = {
  interlocutor: 'anselm',
  ludo: 'gate',
  philippa: 'supervisor',
  sunil: 'vending',
  odalys: 'proptable',
  teddy: 'dubbing',
  marguerite: 'gaffer',
};
const narration = new Set(['titlecard', 'stage', 'k04', 'deck-log', 'intercom', 'telescreen']);

// Read speaker tags from the same compiled knots shipped to the player, including untaken branches.
export function castIndex(json: string) {
  const knots = JSON.parse(json).root.at(-1) as Record<string, unknown>;
  const cast = new Map<string, string[]>();
  for (const [knot, body] of Object.entries(knots)) {
    const speakers = new Set<string>();
    for (const [, tag] of JSON.stringify(body).matchAll(/\^speaker:([\w-]+)/g)) {
      if (tag && !narration.has(tag)) speakers.add(aliases[tag] ?? tag);
    }
    for (const id of speakers) {
      const list = cast.get(id) ?? [];
      list.push(knot);
      cast.set(id, list);
    }
  }
  return cast;
}

export function rehearse(json: string, knot: string, depth: number, mode: string) {
  const ink = newStory(json);
  ink.state.storySeed = 7;
  ink.state.previousRandom = 0;
  const ending = ['quiet', 'courtesy', 'audit', 'renewal'].includes(mode) ? mode : '';
  const experienced = mode !== 'fresh';
  const vars: Record<string, string | number> = {
    depth,
    scene: 'hub',
    sectors: depth,
    knowledge: ending ? 100 : experienced ? 55 : 0,
    deaths: experienced ? 3 : 0,
    kills: experienced ? 200 : 0,
    compliance: mode === 'compliant' ? 80 : 0,
    friction: mode === 'resistant' ? 80 : 0,
    ending,
  };
  if (experienced)
    for (const role of ['merchant', 'gaffer', 'supervisor', 'proptable', 'dubbing', 'solis', 'kroll'])
      vars[`trust_${role}`] = 9;
  for (const [key, value] of Object.entries(vars)) ink.variablesState.$(key, value);
  ink.ChoosePathString(knot);
  return ink;
}
