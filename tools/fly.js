// Flies tracks with the autopilot, without a browser or graphics, and reports how it went.
//   node tools/fly.js             every track
//   node tools/fly.js race        one track, by its id
import {TRACKS} from '../src/data/tracks/index.js';
import {flyTrack} from '../tests/headless.js';

const wanted = process.argv[2], tracks = TRACKS.filter(t => !wanted || t.id == wanted);
if (!tracks.length) { console.error(`No track "${wanted}". There are: ${TRACKS.map(t => t.id).join(', ')}`); process.exit(1); }

for (const track of tracks) {
  console.log(`\n${track.name} (${track.id})`);
  for (const [how, options] of [['autopilot', {}], ['with boost', {boost: true}], ['ignoring swirls', {follow: false}]]) {
    const {race, problems} = flyTrack(track, options), r = race.result();
    console.log(`  ${how.padEnd(16)} ${r.time.toFixed(1)} s, ${r.clean} of ${r.gates} clean, ${r.balls} balls${race.practice ? '' : `, ${r.total} points ${r.medal}`}`);
    for (const p of problems.slice(0, 5)) console.log(`    ${p}`);
    if (problems.length) process.exitCode = 1;
  }
}
