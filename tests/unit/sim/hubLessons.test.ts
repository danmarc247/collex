import {expect, test} from 'vitest';
import {nextLesson, trainingLevel, stationAvailable} from '../../../src/sim/systems/hubLessons';

test('First shift', () => {
  expect(nextLesson(new Set(), 0, 30)).toBeUndefined();
  expect(['merchant','gate','supervisor','proptable','dubbing','vending','gaffer'].filter(kind=>stationAvailable(kind,0,0))).toEqual(['merchant','gate','supervisor']);
});
test('A single lesson on returning', () => {
  const memory = new Set<string>();
  for (let clear=1;clear<=10;clear++) {
    const next=nextLesson(memory,clear,30);
    expect(next).toBeDefined();
    if(!next) throw Error('missing lesson');
    memory.add(next.knot);
    memory.add(next.stamp);
    expect(nextLesson(new Set([...memory]),clear,30)).toBeUndefined();
    expect(trainingLevel(memory)).toBe(next.level);
  }
});
test('Advanced tools', () => {
  const memory=new Set<string>();
  for(let clear=1;clear<=15;clear++){
    const next=nextLesson(memory,clear,19);
    if(next) {memory.add(next.knot);memory.add(next.stamp);}
  }
  expect(trainingLevel(memory)).toBeLessThan(20);
  expect(nextLesson(memory,16,20)?.level).toBe(20);
});
