import type { Command } from '../../sim/world/actions';
import type { ReactionReviewControls } from './reactionReview';
export function mountDropRoom(command: (c: Command) => void): ReactionReviewControls {
  const row = document.createElement('section');
  row.dataset.testid = 'drop-room';
  row.style.cssText =
    'position:fixed;top:24%;left:2%;z-index:1000;display:grid;grid-template-columns:repeat(2,1fr);gap:4px;padding:8px;background:#15191ef0;pointer-events:auto';
  const names = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Artifact'];
  for (const tier of [1, 2, 3, 4, 5, 6] as const) {
    for (const armor of [false, true]) {
      const b = document.createElement('button');
      b.textContent = `${names[tier - 1]} ${armor ? 'armour' : 'weapon'}`;
      b.onclick = () =>
        command(
          armor ? { type: 'spawn_item', tier, armor } : { type: 'spawn_item', tier, weaponClass: 'rifle' },
        );
      row.append(b);
    }
  }
  document.body.append(row);
  return { wrap: (steps) => steps, dispose: () => row.remove() };
}
