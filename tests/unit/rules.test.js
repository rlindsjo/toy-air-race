import test from 'node:test';
import assert from 'node:assert/strict';
import {judge, why, zone, touchesPylon, touchesBar} from '../../src/core/rules.js';
import {layout} from '../../src/core/course.js';
import {ITEMS} from '../../src/data/items.js';
import {TRACKS} from '../../src/data/tracks/index.js';

const one = (t, more = {}, items = ITEMS) => layout([{t, d: 100, ...more}], items)[0];
const at = (right, y, g) => ({x: g.x + g.rx * right, y, z: g.z + g.rz * right});
const judged = (g, right, y) => judge(g, at(right, y, g));

test('each way of passing an item', () => {
  assert.deepEqual([judged(one('gate'), 0, 8), judged(one('gate'), 12, 8), judged(one('gate'), 0, 20)], ['ok', 'miss', 'miss']);
  const ring = one('ring', {y: 10});
  assert.deepEqual([judged(ring, 0, 10), judged(ring, 5, 10), judged(ring, 9, 10)], ['ok', 'hit', 'miss']);
  assert.deepEqual([judged(one('over', {y: 9}), 0, 12), judged(one('over', {y: 9}), 0, 6)], ['ok', 'wrong']);
  assert.deepEqual([judged(one('under', {y: 10}), 0, 6), judged(one('under', {y: 10}), 0, 14)], ['ok', 'wrong']);
  assert.deepEqual([judged(one('right'), 4, 8), judged(one('right'), -4, 8), judged(one('left'), -4, 8)], ['ok', 'wrong', 'ok']);
  assert.equal(judged(one('loop', {y: 15}), 0, 7), 'miss');
});

test('mistakes are explained', () => {
  const g = one('gate');
  assert.equal(why(g, at(12, 8, g), 'miss'), 'Too far right');
  assert.equal(why(one('under', {y: 10}), at(0, 14, g), 'wrong'), 'Go under red');
});

test('a trick starts inside its window', () => {
  const g = one('loop', {y: 15});
  assert.equal(zone(g, {x: g.x, y: 7, z: g.z - 20}), 'early');
  assert.equal(zone(g, {x: g.x, y: 7, z: g.z}), 'now');
  assert.equal(zone(g, {x: g.x, y: 14, z: g.z}), 'off');
});

test('pylons and bars can be hit', () => {
  const g = one('over', {y: 9});
  assert.ok(touchesPylon([{x: 1, y: 5, z: 0}], {x: 0, z: 0}));
  assert.ok(touchesBar([{x: g.x, y: 9.2, z: g.z}], g) && !touchesBar([{x: g.x, y: 11, z: g.z}], g));
});

test('a new item made of existing parts needs only its definition', () => {
  const items = {...ITEMS, wide: {...ITEMS.gate, task: 'Through the wide gate', pylons: [-12, 12]}};
  assert.equal(one('wide', {}, items).item.task, 'Through the wide gate');
});

test('every track uses only items that exist', () => {
  for (const track of TRACKS) for (const g of track.gates) assert.ok(ITEMS[g.t], `${track.id}: ${g.t}`);
});
