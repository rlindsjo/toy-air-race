import test from 'node:test';
import assert from 'node:assert/strict';
import {trackSource} from '../../tools/editor/file.js';
import {TRACKS} from '../../src/data/tracks/index.js';

for (const t of TRACKS) test(`${t.name}: the editor's file holds the same track`, async () => {
  const track = {...t, par: 120, section: 'Hard', name: "Roger's \\ track", gates: [...t.gates, {t: 'gate', d: 80, a: 0, via: [[.5, 3, -1]]}]};
  const back = await import('data:text/javascript,' + encodeURIComponent(trackSource(track)));
  assert.deepEqual(back.default, track);
});
