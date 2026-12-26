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
  const steer = () => ({...pilot(race), ...race.next == i && {trick: ''}}); // the autopilot does the tricks before; this one is the test's
  for (let n = 0; n < 90 * 200 && !(race.next == i && rules.local(race.gates[i], race.flight).f > -ahead); n++) race.step(1 / 90, race.phase == 'race' ? steer() : undefined);
  race.events.length = 0; race.trick(kind);
  for (let n = 0; n < 90 * 20 && race.next == i; n++) race.step(1 / 90, steer());
  return race.events.map(e => e.type);
}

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
for (const t of TRACKS) for (const kind of ['loop', 'roll']) if (t.gates.some(g => g.t == kind))
  test(`${t.name}: a ${kind} at the last easy moment is clean`, () => {
    const last = kind == 'loop' ? -1.5 : 6.5; // metres before the item's middle
    assert.ok(pressAt(t, kind, last, true).includes('rounded'));
  });
