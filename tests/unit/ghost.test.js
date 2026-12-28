import test from 'node:test';
import assert from 'node:assert/strict';
import {record, Ghost} from '../../src/core/ghost.js';
import {Race} from '../../src/core/race.js';
import {Flight} from '../../src/core/flight.js';
import {pilot} from '../../src/core/pilot.js';
import {local} from '../../src/core/rules.js';
import {track, TRACKS} from '../../src/data/tracks/index.js';

test('every track has a ghost that gets to the end', () => {
  for (const t of TRACKS) { const frames = record(t); assert.equal(frames.at(-1).next, t.gates.length, t.name); }
});

// flies the track and watches the ghost: how far away it is, and whether it is in front
function follow(t, {boost = false, easy = false} = {}) {
  const race = new Race(t, new Flight()), ghost = new Ghost(record(t)), seen = [];
  race.easy = easy; race.start();
  for (let n = 0; race.phase != 'end' && n < 90 * 300; n++) {
    race.step(1 / 90, race.phase == 'race' ? {...pilot(race), boost} : undefined); if (race.phase == 'end') break;
    const g = ghost.ahead(race.flight, race.next), P = race.flight;
    if (n % 30 == 0) seen.push({away: Math.hypot(g.x - P.x, g.y - P.y, g.z - P.z), front: (g.x - P.x) * Math.sin(P.h) + (g.z - P.z) * Math.cos(P.h), trick: !!P.trick, last: race.next >= race.gates.length - 1});
  }
  return seen;
}
for (const how of [{}, {boost: true}, {easy: true}]) test(`the ghost stays just ahead ${JSON.stringify(how)}`, () => {
  const straight = follow(track('race'), how).filter(s => !s.trick && !s.last);
  assert.ok(straight.every(s => s.away < 30), Math.max(...straight.map(s => s.away)));
  assert.ok(straight.filter(s => s.front > 3).length > straight.length * .9);
});

test('after being put back, the ghost is found again', () => {
  const ghost = new Ghost(record(track('race'))), g = new Race(track('race'), new Flight()).gates[5];
  ghost.ahead({x: 0, y: 8, z: -30}, 0);
  const shown = ghost.ahead({x: g.x - g.fx * 60, y: 8, z: g.z - g.fz * 60}, 5);
  assert.ok(Math.abs(local(g, shown).f + 40) < 20);
});
