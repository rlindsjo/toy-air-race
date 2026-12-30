import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight} from '../../src/core/flight.js';
import {TUNE} from '../../src/data/physics.js';

const fly = (f, seconds, sx = 0, sy = 0, boost = false) => { let done = null; for (let i = 0; i < seconds * 90; i++) done = f.step(1 / 90, sx, sy, boost) ?? done; return done; };

test('flies straight along its heading at cruise speed', () => {
  const f = new Flight(); fly(f, 2);
  assert.ok(Math.abs(f.z - 2 * TUNE.cruise) < 1e-6 && f.x == 0 && f.y == 8);
});
test('boost is faster, and steering right lowers the heading', () => {
  const f = new Flight(); fly(f, 2, 1, 0, true);
  assert.ok(f.speed > TUNE.cruise + 10 && f.h < -1);
});
test('a loop comes back to where it started heading', () => {
  const f = new Flight(); assert.ok(f.start('loop'));
  const done = fly(f, 3);
  assert.equal(done.kind, 'loop'); assert.equal(f.trick, null);
});
test('an inverted loop goes below and comes back', () => {
  const f = new Flight(); f.y = 25; assert.ok(f.roomBelow() && f.start('loop', -1));
  let low = f.y, done = null; for (let i = 0; i < 270; i++) { done = f.step(1 / 90, 0, 0, false) ?? done; low = Math.min(low, f.y); }
  assert.ok(done.down && low > 8 && low < 12 && Math.abs(f.y - 25) < 1, `${low} ${f.y}`);
});
test('a bump slows the plane and spoils the trick', () => {
  const f = new Flight(); f.start('roll'); f.bump();
  assert.ok(f.speed < TUNE.cruise && !f.trick.clean);
  assert.deepEqual(f.events, ['reset', 'trick', 'bump']);
});
test('the wing tips follow the bank', () => {
  const f = new Flight(); f.bank = Math.PI / 2;
  const [left] = f.points().slice(3);
  assert.ok(Math.abs(left.y - 10) < 1e-9);
});
