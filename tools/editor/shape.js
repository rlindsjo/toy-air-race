// Shaping the ball line on one stretch: points measured along, beside and above the straight way to a gate.
import {beside, leadIn, racingLine, swirlPoints, START} from '../../src/core/course.js';

const round = v => Math.round(v * 100) / 100;
/** The two ends of the stretch that leads to gate i. */
export const ends = (gates, i) => ({a: racingLine(gates.slice(0, i)).at(-1) ?? START, b: leadIn(gates[i])});
/** A shaping point [t, right, up] in the world. */
export const place = ({a, b}, [t, r, up]) => beside(a, b, t, r, up);
/** A place on the map as [t, right] of the stretch. */
export function measure({a, b}, p) {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
  return [((p.x - a.x) * dx + (p.z - a.z) * dz) / L2, (-(p.x - a.x) * dz + (p.z - a.z) * dx) / Math.sqrt(L2)];
}
export const tidy = points => points.map(([t, r, up]) => [round(Math.min(.98, Math.max(.02, t))), round(Math.min(25, Math.max(-25, r))), round(up)]).sort((p, q) => p[0] - q[0]);

/** The points of a gate's stretch as they are now, whether shaped by hand or swirled. */
export const pointsOf = g => g.via ?? (g.swirl ? swirlPoints(g.swirl) : []);

/** Each point moves towards its neighbours. The ends of the stretch stay where they are. */
export const smooth = points => points.map(([t, r, up], i) => {
  const [, r0, u0] = points[i - 1] ?? [0, 0, 0], [, r2, u2] = points[i + 1] ?? [1, 0, 0];
  return [t, round((r0 + 2 * r + r2) / 4), round((u0 + 2 * up + u2) / 4)];
});

// value at t along a line of [t, v] pairs that starts and ends at zero
const sample = (line, t) => {
  const all = [[0, 0], ...line, [1, 0]], k = Math.max(1, all.findIndex(q => q[0] >= t)), [t0, v0] = all[k - 1], [t1, v1] = all[k];
  return v0 + (v1 - v0) * (t - t0) / ((t1 - t0) || 1);
};

/** Turns a freehand stroke (places on the map) into evenly spaced, smoothed points. Heights are kept from `was`. */
export function fromStroke(stretch, stroke, was = [], count = 7) {
  const measured = stroke.map(p => measure(stretch, p)).filter(([t]) => t > .02 && t < .98).sort((p, q) => p[0] - q[0]);
  if (measured.length < 2) return null;
  const from = measured[0][0], to = measured.at(-1)[0];
  const points = Array.from({length: count}, (_, k) => { const t = (k + 1) / (count + 1); return [t, t < from - .08 || t > to + .08 ? 0 : sample(measured, t), sample(was.map(p => [p[0], p[2]]), t)]; });
  return tidy(smooth(points));
}
