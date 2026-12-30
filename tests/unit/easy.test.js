import test from 'node:test';
import assert from 'node:assert/strict';
import {Race} from '../../src/core/race.js';
import {Flight} from '../../src/core/flight.js';
import {pilot} from '../../src/core/pilot.js';
import {track, TRACKS} from '../../src/data/tracks/index.js';
import * as rules from '../../src/core/rules.js';


// flies to the first trick item, then presses the trick `ahead` metres before it (negative: after)
export function pressAt(t, kind, ahead, easy) {
  const race = new Race(t, new Flight()); race.easy = easy; race.start();
  const i = race.gates.findIndex(g => g.trick == kind);
  const steer = () => { // the autopilot does the tricks before; this one is the test's
    if (race.next != i) return pilot(race);
    // Past the autopilot's line-up point it would swerve if not allowed to roll, so carry on along the pole like a player
    const g = race.gates[i], P = race.flight, at = rules.local(g, P);
    if (kind != 'roll' || at.f < -34) return {...pilot(race), trick: ''};
    const x = g.x + g.rx * g.aimR + g.fx * (at.f + 25), z = g.z + g.rz * g.aimR + g.fz * (at.f + 25), turn = Math.atan2(Math.sin(Math.atan2(x - P.x, z - P.z) - P.h), Math.cos(Math.atan2(x - P.x, z - P.z) - P.h));
    return {x: Math.max(-1, Math.min(1, -turn * 2.6)), y: Math.max(-1, Math.min(1, (g.aimY - P.y) / 6)), boost: false, trick: ''};
  };
  for (let n = 0; n < 90 * 200 && !(race.next == i && rules.local(race.gates[i], race.flight).f > -ahead); n++) race.step(1 / 90, race.phase == 'race' ? steer() : undefined);
  race.events.length = 0; race.trick(kind, kind == 'dive' ? -1 : 1);
  for (let n = 0; n < 90 * 20 && race.next == i; n++) race.step(1 / 90, steer());
  return race.events.map(e => e.type);
}

// gates flown cleanly with nobody steering
const handsOff = (t, easy) => { const race = new Race(t, new Flight()); race.easy = easy; race.start(); for (let n = 0; race.phase != 'end' && n < 90 * 200; n++) race.step(1 / 90, {x: 0, y: 0, manual: true}); return race.clean; };

test('easy mode helps you along the line, without flying it all for you', () => {
  for (const t of TRACKS.filter(t => t.kind == 'race')) assert.ok(handsOff(t, true) > handsOff(t, false), t.name);
  assert.ok(handsOff(track('quick'), true) < track('quick').gates.length - 2);
});
test('easy mode is a bit slower, and leaves your own steering alone when you push hard', () => {
  const race = new Race(track('race'), new Flight()); race.easy = true; race.start();
  while (race.phase == 'count') race.step(1 / 90);
  for (let i = 0; i < 90; i++) race.step(1 / 90, {x: 0, y: 0});
  assert.ok(Math.abs(race.slow - .85) < .01);
  assert.deepEqual(race.assist({x: 1, y: -1}), {x: 1, y: -1});
});
test('easy mode takes a trick pressed much earlier', () => {
  for (const kind of ['loop', 'roll']) {
    const ahead = kind == 'loop' ? 60 : 72;
    assert.ok(pressAt(track('race'), kind, ahead, false).includes('refused'), `${kind} in normal`);
    assert.ok(pressAt(track('race'), kind, ahead, true).includes('rounded'), `${kind} in easy`);
  }
});
test('easy mode takes a roll pressed a little late', () => {
  assert.ok(!pressAt(track('race'), 'roll', 6.5, false).includes('rounded'));
  assert.ok(pressAt(track('race'), 'roll', 6.5, true).includes('rounded'));
});
for (const t of TRACKS) for (const kind of ['loop', 'dive', 'roll']) if (t.gates.some(g => g.t == kind))
  test(`${t.name}: a ${kind} at the last easy moment is clean`, () => {
    const last = kind == 'roll' ? 6.5 : -1.5; // metres before the item's middle
    assert.ok(pressAt(t, kind, last, true).includes('rounded'));
  });
