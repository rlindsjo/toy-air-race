import test from 'node:test';
import assert from 'node:assert/strict';
import {placeIslands, ground} from '../../src/core/islands.js';
import {layout} from '../../src/core/course.js';
import {TRACKS} from '../../src/data/tracks/index.js';

test('every track has islands, none of them on the course', () => {
  for (const track of TRACKS) {
    const gates = layout(track.gates), {islands} = placeIslands(gates);
    assert.ok(islands.length > 0, track.id);
    for (const g of gates) assert.equal(ground(islands, g.x, g.z), 0, `${track.id} gate ${g.i}`);
  }
});
