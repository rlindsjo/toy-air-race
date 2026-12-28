// A good flight of a track, recorded from the autopilot, and where on it the ghost should be: a little ahead of you,
// however fast you fly, so that it can be followed.
import {Race} from './race.js';
import {Flight} from './flight.js';
import {pilot} from './pilot.js';
import {GHOST} from '../data/ghost.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** The flight, one frame per time step. */
export function record(track, seconds = 300) {
  const P = new Flight(), race = new Race({...track, kind: 'race'}, P), frames = [];
  race.start();
  for (let n = 0; race.phase != 'end' && n < 90 * seconds; n++) {
    race.step(1 / 90, race.phase == 'race' ? pilot(race) : undefined); race.events.length = P.events.length = 0;
    frames.push({x: P.x, y: P.y, z: P.z, turn: P.attitude(), sx: P.sx, sy: P.sy, extraPitch: P.extraPitch, extraRoll: P.extraRoll, next: race.next});
  }
  return frames;
}

export class Ghost {
  constructor(frames) {
    this.frames = frames; this.at = 0; this.first = [];
    frames.forEach((f, i) => this.first[f.next] ??= i); // where the stretch to each gate begins
  }
  restart() { this.at = 0; }
  /** The frame to show, for a player at P heading for gate `next`. */
  ahead(P, next) {
    const F = this.frames, from = this.first[next] ?? F.length - 1, to = this.first[next + 1] ?? F.length;
    const closest = (a, b) => { let best = a; for (let i = a + 1; i < b; i++) if (distance(F[i], P) < distance(F[best], P)) best = i; return best; };
    // look around where you were, within the stretch you are on; after being put back, look along the whole stretch
    const start = Math.min(to - 1, Math.max(from, this.at - 30));
    this.at = closest(start, Math.max(start + 1, Math.min(to, start + 120)));
    if (distance(F[this.at], P) > 30) this.at = closest(Math.max(0, from - 1), to);
    let i = this.at;
    for (let gone = 0; gone < GHOST.lead && i < F.length - 1; i++) gone += distance(F[i], F[i + 1]);
    return F[i];
  }
}
