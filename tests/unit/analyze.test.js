import test from 'node:test';
import assert from 'node:assert/strict';
import {compare} from '../../src/core/analyze.js';
import {TRACKS} from '../../src/data/tracks/index.js';

for (const t of TRACKS) test(`${t.name}: every route can be flown and timed`, () => {
  for (const run of compare(t)) {
    assert.deepEqual(run.problems, [], run.name);
    assert.equal(run.splits.length, t.gates.length);
  }
});
