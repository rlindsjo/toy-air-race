import test from 'node:test';
import assert from 'node:assert/strict';
import {layout, racingLine, swirlPoints} from '../../src/core/course.js';

const list = [{t: 'gate', d: 100}, {t: 'gate', d: 100}];

test('shaping points written out from a swirl give the same line', () => {
  const swirled = racingLine(layout([list[0], {...list[1], swirl: 6}]));
  const shaped = racingLine(layout([list[0], {...list[1], via: swirlPoints(6)}]));
  assert.deepEqual(shaped, swirled);
});

test('a shaping point is measured to the right of its stretch, and up', () => {
  const [plain, shaped] = [list, [list[0], {...list[1], via: [[.5, 5, 3]]}]].map(l => racingLine(layout(l)));
  const p = shaped.find(q => q.swirl);
  assert.equal(shaped.length, plain.length + 1);
  assert.equal(p.x, -5); // +X is the plane's left
  assert.equal(p.y, 11);
});
