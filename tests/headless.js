// Flies a whole track with the autopilot, without a browser or graphics.
import {Race} from '../src/core/race.js';
import {Flight} from '../src/core/flight.js';
import {pilot} from '../src/core/pilot.js';

export function flyTrack(track, {boost = false, follow = true, seconds = 300} = {}) {
  const race = new Race(track, new Flight()), events = [], problems = [];
  race.start();
  for (let n = 0; race.phase != 'end' && n < 90 * seconds; n++) {
    race.step(1 / 90, race.phase == 'race' ? {...pilot(race, follow), boost} : undefined);
    for (const e of race.events.splice(0)) {
      events.push(e.type);
      if (e.type == 'penalty' || e.type == 'mistake') problems.push(`gate ${race.next + 1}: ${e.text}`);
    }
  }
  if (race.phase != 'end') problems.push(`not finished, stopped at gate ${race.next + 1}`);
  return {race, events, problems};
}
