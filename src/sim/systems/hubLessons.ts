/** Minimum level and completed maps. Leave whole returns free for practice. */
const campaignLessons = [
  { level: 1, after: 1, knot: 'teach_scrap', station: 'merchant' },
  { level: 2, after: 2, knot: 'teach_skills', station: 'gaffer' },
  { level: 3, after: 3, knot: 'teach_stash', station: 'merchant' },
  { level: 4, after: 5, knot: 'teach_bounty', station: 'supervisor' },
  { level: 5, after: 6, knot: 'teach_practice', station: 'gaffer' },
  { level: 7, after: 7, knot: 'teach_trade', station: 'merchant' },
  { level: 9, after: 8, knot: 'teach_report', station: 'supervisor' },
  { level: 11, after: 9, knot: 'teach_vending', station: 'merchant' },
  { level: 20, after: 10, knot: 'teach_profile', station: 'gaffer' },
  { level: 21, after: 11, knot: 'teach_modifier', station: 'gaffer' },
  { level: 22, after: 13, knot: 'teach_preset', station: 'merchant' },
  { level: 23, after: 14, knot: 'teach_workshop', station: 'gaffer' },
] as const;

// At scaling the whole menu is available. These calls teach it without putting more locks on it.
const replayLessons = [
  { knot: 'teach_challenge', station: 'supervisor' },
  { knot: 'teach_socket', station: 'gaffer' },
  { knot: 'teach_partner', station: 'supervisor' },
  { knot: 'teach_trial', station: 'gaffer' },
] as const;
export const LESSONS = [...campaignLessons, ...replayLessons] as const;

export function trainingLevel(seen?: ReadonlySet<string>): number {
  return campaignLessons.findLast((l) => seen?.has(l.knot))?.level ?? 0;
}

/**
 * A character from before the lessons, three or more maps in and never taught, keeps every tool that its maps and
 * level would have shown by now. Without this it would lose them and get one back per map.
 */
export function knownFromBefore(seen: ReadonlySet<string>, clears: number, level: number): string[] {
  if (clears < 3 || [...seen].some((id) => /^(teach_|lesson_clear_)/.test(id))) return [];
  return campaignLessons.filter((l) => l.after <= clears && l.level <= level).map((l) => l.knot);
}

export function nextLesson(seen: ReadonlySet<string>, clears: number, level: number, replayReady = false) {
  const stamp = `lesson_clear_${clears}`;
  if (clears < 1 || seen.has(stamp)) return;
  const last = trainingLevel(seen);
  const next = replayReady
    ? replayLessons.find((l) => !seen.has(l.knot))
    : campaignLessons.find((l) => l.level > last && l.level <= level && l.after <= clears);
  if (next) return { ...next, stamp };
}

/** Later outposts have story-critical stations. Only Outpost-04 has the introductory layout. */
export function stationAvailable(kind: string, depth: number, training: number): boolean {
  if (depth > 0) return true;
  switch (kind) {
    case 'gaffer':
      return training >= 1;
    case 'proptable':
      return training >= 1;
    case 'vending':
      return training >= 11;
    case 'dubbing':
      return training >= 5;
    default:
      return true;
  }
}
