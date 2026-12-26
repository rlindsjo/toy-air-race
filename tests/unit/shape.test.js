import test from 'node:test';
import assert from 'node:assert/strict';
import {ends, place, measure, smooth, fromStroke} from '../../tools/editor/shape.js';
import {layout} from '../../src/core/course.js';

const stretch = ends(layout([{t: 'gate', d: 100}, {t: 'gate', d: 100}]), 1);

test('a place on the map measures back to the same point', () => {
  const [t, r] = measure(stretch, place(stretch, [.3, 7, 0]));
  assert.ok(Math.abs(t - .3) < 1e-9 && Math.abs(r - 7) < 1e-9);
});
test('a stroke becomes evenly spaced points', () => {
  const stroke = [.1, .3, .5, .7, .9].map(t => place(stretch, [t, 6, 0]));
  const points = fromStroke(stretch, stroke);
  assert.equal(points.length, 7);
  assert.ok(points[3][1] > 5);
});
test('smoothing flattens a zigzag', () => {
  const zigzag = [[.25, 5, 0], [.5, -5, 0], [.75, 5, 0]];
  assert.ok(Math.max(...smooth(zigzag).map(p => Math.abs(p[1]))) < 3);
});
