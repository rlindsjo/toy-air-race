// The islands are part of the game, not only scenery: a plane flying into one is pushed up over it.
import {random} from './random.js';

export const SEED = 7;
const DECOR_DRAWS = 2700; // the sea's waves are drawn from the same sequence first; skipping them keeps the islands in place

/** Places a track's islands, clear of the course and the run-in to it. Also returns the random source, for decorating. */
export function placeIslands(gates) {
  const rnd = random(SEED); for (let i = 0; i < DECOR_DRAWS; i++) rnd();
  const mid = middle(gates), span = reach(gates, mid), islands = [];
  const near = (x, z) => {
    let d = Math.min(...[0, 30, 60, 90, 120].map(back => Math.hypot(x, z + back)));
    gates.forEach((g, i) => { const p = gates[i - 1] || {x: 0, z: 0}; for (let k = 0; k <= 4; k++) d = Math.min(d, Math.hypot(x - p.x - (g.x - p.x) * k / 4, z - p.z - (g.z - p.z) * k / 4)); });
    return d;
  };
  for (let n = 0; n < 500 && islands.length < 24; n++) {
    const a = rnd(0, 6.28), d = span * Math.sqrt(rnd()), x = mid[0] + d * Math.cos(a), z = mid[1] + d * Math.sin(a), r = rnd(13, 34), h = r * rnd(.35, .8);
    if (near(x, z) < r + 26 || islands.some(q => Math.hypot(q.x - x, q.z - z) < q.r + r + 10)) continue;
    islands.push({x, z, r, h});
  }
  return {islands, rnd};
}

/** The centre of a track, and how far out its world goes. */
export const middle = gates => gates.reduce((a, g) => [a[0] + g.x / gates.length, a[1] + g.z / gates.length], [0, 0]);
export const reach = (gates, mid) => Math.max(...gates.map(g => Math.hypot(g.x - mid[0], g.z - mid[1]))) + 170;

/** Height of the island ground under (x, z); 0 over the sea. */
export function ground(islands, x, z) {
  let floor = 0;
  for (const q of islands) { const d = Math.hypot(x - q.x, z - q.z); if (d < q.r) floor = q.h * Math.sqrt(1 - (d / q.r) ** 2); }
  return floor;
}
