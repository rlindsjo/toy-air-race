import test from 'node:test';
import assert from 'node:assert/strict';
import {Race, RUN_IN} from '../../src/core/race.js';
import {Flight} from '../../src/core/flight.js';
import {TRACKS, track} from '../../src/data/tracks/index.js';
import {SCORING} from '../../src/data/scoring.js';
import {flyTrack} from '../headless.js';
import {pilot} from '../../src/core/pilot.js';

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

// Fly to the first sign of a kind, push the stick and press, and keep pushing for a while
function atSign(kind, push, holdFor = 1) {
  const race = new Race(track('practice'), new Flight()); race.start();
  const step = input => race.step(1 / 90, input);
  while (race.phase == 'count') step();
  for (let i = 0; !(race.gates[race.next].t == kind && race.zone() == 'early') && i < 90 * 60; i++) step(pilot(race));
  const at = race.next, idle = {x: 0, y: 0, manual: true}, held = {...idle, ...push};
  for (let i = 0; i < 27; i++) step(held);
  race.events.length = 0; race.trick(kind, push.x ?? push.y);
  for (let i = 0; i < 90 * holdFor; i++) step(held);
  for (let i = 0; race.next == at && i < 900; i++) step(idle);
  return {race, events: race.events.map(e => e.type)};
}
for (const [name, kind, push] of [['nose up for a loop', 'loop', {y: 1}], ['left for a roll', 'roll', {x: -1}], ['right for a roll', 'roll', {x: 1}]])
  test(`at a sign, ${name}: holding it does not spoil the trick`, () => assert.ok(atSign(kind, push).events.includes('rounded')));
test('at a sign, the wrong way only says what to do', () => {
  for (const [kind, push, text] of [['loop', {y: -1}, 'Nose up for a loop'], ['roll', {x: 0}, 'Left or right for a roll']]) {
    const race = new Race(track('practice'), new Flight()); race.start();
    while (race.phase == 'count') race.step(1 / 90);
    for (let i = 0; !(race.gates[race.next].t == kind && race.zone() == 'early') && i < 90 * 60; i++) race.step(1 / 90, pilot(race));
    race.events.length = 0; race.trick(kind, push.x ?? push.y);
    assert.equal(race.queued, null); assert.equal(race.events[0].text, text);
  }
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
