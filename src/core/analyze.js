// Flies tracks with the autopilot to see whether they work, and how long the different ways through take.
import {Race} from './race.js';
import {Flight} from './flight.js';
import {pilot} from './pilot.js';
import {beside, START} from './course.js';
import {opening} from './rules.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Moves each gate's aim to where the shortest way crosses it, staying inside the opening. */
export function shorten(gates) {
  const at = g => ({x: g.x + g.rx * g.aimR, y: g.aimY, z: g.z + g.rz * g.aimR});
  for (let n = 0; n < 200; n++) gates.forEach((g, i) => {
    const room = opening(g); if (!room) return;
    const a = i ? at(gates[i - 1]) : START, f = p => (p.x - g.x) * g.fx + (p.z - g.z) * g.fz;
    let b = gates[i + 1] ? at(gates[i + 1]) : beside(a, at(g), 2); // after the last gate, carry straight on
    const t = clamp(-f(a) / ((f(b) - f(a)) || 1), 0, 1), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    g.aimR = clamp((x - g.x) * g.rx + (z - g.z) * g.rz, ...room.r); g.aimY = clamp(a.y + (b.y - a.y) * t, ...room.y);
  });
}

/** Flies the whole track. follow: take the swirls and shaped stretches. short: cross each gate where the way is shortest.
    Returns the race, what happened, what went wrong, the time at each gate and the path flown. */
export function flyTrack(track, {boost = false, follow = true, short = false, seconds = 300} = {}) {
  const race = new Race(track, new Flight()), events = [], problems = [], splits = [], path = [];
  if (short) shorten(race.gates);
  race.start();
  for (let n = 0; race.phase != 'end' && n < 90 * seconds; n++) {
    race.step(1 / 90, race.phase == 'race' ? {...pilot(race, follow), boost} : undefined);
    for (const e of race.events.splice(0)) {
      events.push(e.type);
      if (e.type == 'penalty' || e.type == 'mistake') problems.push(`gate ${race.next + 1}: ${e.text}`);
    }
    while (splits.length < race.next) splits.push(race.time + race.pen);
    if (race.phase == 'race' && n % 9 == 0) path.push({x: race.flight.x, y: race.flight.y, z: race.flight.z});
  }
  if (race.phase != 'end') problems.push(`not finished, stopped at gate ${race.next + 1}`);
  return {race, events, problems, splits, path};
}

export const ROUTES = [
  {id: 'short', name: 'Shortest way', how: {follow: false, short: true, boost: true}},
  {id: 'balls', name: 'Ball line with boost', how: {follow: true, boost: true}},
  {id: 'easy', name: 'Ball line, no boost button', how: {follow: true, boost: false}},
];

/** Times the routes. Always as a race, so mistakes cost seconds instead of a retry. */
export const compare = track => ROUTES.map(route => {
  const run = flyTrack({...track, kind: 'race'}, route.how), result = run.race.result();
  return {...route, ...run, result};
});
