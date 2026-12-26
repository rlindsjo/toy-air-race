import test from 'node:test';
import assert from 'node:assert/strict';
import {Balls} from '../../src/core/balls.js';
import {layout} from '../../src/core/course.js';
import {SCORING} from '../../src/data/scoring.js';

const straight = () => new Balls(layout([{t: 'gate', d: 300}, {t: 'finish', d: 200}]));
const flyThrough = (line, dots) => dots.reduce((sum, d) => { const g = line.step(d, 0); return {n: sum.n + g.n, bonus: sum.bonus + g.bonus}; }, {n: 0, bonus: 0});

test('balls flown into are collected, and every streak earns a bonus', () => {
  const line = straight(), some = line.dots.filter(d => d.i == 0).slice(0, SCORING.streak * 2);
  const got = flyThrough(line, some);
  assert.equal(some.length, SCORING.streak * 2);
  assert.equal(got.n, some.length);
  assert.equal(got.bonus, 2);
});

test('skipping a ball ends the streak', () => {
  const line = straight();
  flyThrough(line, line.dots.slice(0, 5));
  assert.equal(line.streak, 5);
  line.step(line.dots[8], 0);
  assert.equal(line.streak, 1);
});

test('reset puts the balls back', () => {
  const line = straight();
  flyThrough(line, line.dots.slice(0, 5));
  line.reset();
  assert.equal(line.streak, 0);
  assert.ok(line.dots.every(d => !d.got && !d.missed));
});
