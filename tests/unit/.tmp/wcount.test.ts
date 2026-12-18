import { test } from 'vitest';
import { PLAYER_WEAPONS } from '../../../src/game/view/actors/weapons';

test('count', () => {
  for (const [k, f] of Object.entries(PLAYER_WEAPONS)) {
    const g = f();
    process.stderr.write('TRI ' + k + ' ' + g.attributes.position!.count / 3 + '\n');
    void ('TRI', k, g.attributes.position!.count / 3);
  }
});
