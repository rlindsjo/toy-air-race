import test from 'node:test';
import assert from 'node:assert/strict';
import {Race, RUN_IN} from '../../src/core/race.js';
import {Flight} from '../../src/core/flight.js';
import {TRACKS, track} from '../../src/data/tracks/index.js';
import {SCORING} from '../../src/data/scoring.js';
import {flyTrack} from '../headless.js';

for (const t of TRACKS) test(`${t.name}: the autopilot can fly it cleanly`, () => {
  const {race, events} = flyTrack(t);
  assert.equal(race.phase, 'end');
  assert.equal(race.clean, race.gates.length);
  assert.equal(race.pen, 0);
  assert.ok(events.includes('finish'));
});

test('flying with nobody at the controls earns penalties', () => {
  const race = new Race(track('race'), new Flight()); race.start();
  for (let i = 0; i < 90 * 40; i++) race.step(1 / 90, {x: 0, y: 0, manual: true});
  assert.ok(race.pen >= SCORING.penalty.miss);
});

test('the countdown is a running start', () => {
  const race = new Race(track('race'), new Flight()); race.start();
  assert.equal(race.flight.z, -30 - RUN_IN * 30);
  while (race.phase == 'count') race.step(1 / 90);
  assert.ok(Math.abs(race.flight.z + 30) < 1 && race.time == 0);
});

test('one trick per gate', () => {
  const race = new Race(track('race'), new Flight()); race.start();
  while (race.phase == 'count') race.step(1 / 90);
  race.trick('roll'); assert.ok(race.flight.trick);
  race.flight.trick = null;
  assert.equal(race.can('loop'), false);
});

test('too low for an inverted loop: it says so, and the trick is not used up', () => {
  const race = new Race(track('race'), new Flight()); race.start();
  while (race.phase == 'count') race.step(1 / 90);
  race.trick('loop', -1);
  assert.ok(!race.flight.trick && race.can('loop'));
  assert.equal(race.events.at(-1).text, 'Too low: climb first');
  race.flight.y = 25; race.trick('loop', -1);
  assert.ok(race.flight.trick.down);
});

test('a long track can set its own target time', () => {
  const short = flyTrack(track('race')).race.result(), long = flyTrack({...track('race'), par: 190}).race.result();
  assert.equal(long.timeBonus - short.timeBonus, 100 * SCORING.timePoints);
});

test('the score adds a time bonus to the balls', () => {
  const {race} = flyTrack(track('race')), r = race.result();
  assert.equal(r.total, r.timeBonus + r.ballPoints + r.streakPoints);
  assert.equal(r.medal, 'gold');
});
