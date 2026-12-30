// The rules for each item: was it flown right, what was hit, and where a trick can start.
// `g` is a gate placed by course.js, with its definition in g.item. `p` is the plane's position.
import {HALF, PYLON_H, HIT} from '../data/items.js';
import {NORMAL} from '../data/easy.js';

/** The plane seen from a gate: f metres past it, r metres to the right of its centre. */
export const local = (g, p) => { const dx = p.x - g.x, dz = p.z - g.z; return {f: dx * g.fx + dz * g.fz, r: dx * g.rx + dz * g.rz}; };

/** Judged when the plane crosses the item's plane: 'ok', 'hit', 'miss' or 'wrong'. */
export function judge(g, p) {
  const at = local(g, p), a = Math.abs(at.r);
  switch (g.item.pass) {
    case 'ring': { const d = Math.hypot(at.r, p.y - g.y); return d < g.item.ring - 1 ? 'ok' : d < g.item.ring + 1.4 ? 'hit' : 'miss'; }
    case 'side': return a > 26 ? 'miss' : at.r * g.side > 0 ? 'ok' : 'wrong';
    case 'over': return a > HALF ? 'miss' : p.y > g.y + .4 ? 'ok' : 'wrong';
    case 'under': return a > HALF ? 'miss' : p.y < g.y - .4 ? 'ok' : 'wrong';
    case 'between': return a > HALF ? 'miss' : p.y < PYLON_H + 1 ? 'ok' : 'miss';
    default: return 'miss'; // flown past a trick item without the trick
  }
}

/** Where a plane can safely cross an item: metres right of its centre, and height. Null for a trick item. */
export function opening(g) {
  const side = HALF - 3.5;
  switch (g.item.pass) {
    case 'between': return {r: [-side, side], y: [3, PYLON_H - 3]};
    case 'ring': { const d = (g.item.ring - 2) * .7; return {r: [-d, d], y: [g.y - d, g.y + d]}; }
    case 'over': return {r: [-side, side], y: [g.y + 2.5, g.y + 8]};
    case 'under': return {r: [-side, side], y: [3, Math.max(3, g.y - 2.5)]};
    case 'side': return {r: g.side > 0 ? [3.8, 14] : [-14, -3.8], y: [3, PYLON_H - 3]};
    default: return null;
  }
}

/** What went wrong, in words. */
export function why(g, p, verdict) {
  if (g.trick) return g.trick == 'roll' ? 'No roll' : 'No loop';
  if (verdict == 'wrong') return g.item.wrong;
  const dy = p.y - g.aimY, dx = local(g, p).r - g.aimR;
  return Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'Too far right' : 'Too far left' : dy > 0 ? 'Too high' : 'Too low';
}

/** How far past a gate the plane is when it is judged. A trick item waits until a trick can no longer start. */
export const judgedAt = (g, slack = NORMAL) => g.trick ? g.item.window[1] + slack.trick.late[g.trick] : 0;

/** Where the plane is relative to a trick item: '' not near, 'early', 'now', or 'off' (near, but in the wrong place for it). */
export function zone(g, p, slack = NORMAL) {
  if (!g?.trick) return '';
  const q = local(g, p), [from, end] = g.item.window, t = slack.trick, to = end + t.late[g.trick];
  if (q.f < from - t.ahead || q.f > to) return '';
  const inside = Math.abs(q.r) < HALF + t.loopSide, over = p.y - g.y; // between the posts, and how far above the bar
  const ok = g.trick == 'loop' ? inside && over < -t.loopUnder : g.trick == 'dive' ? inside && over > t.diveOver && over < 12 : Math.hypot(q.r, over) < t.rollReach;
  return !ok ? 'off' : q.f < from ? 'early' : 'now';
}

/** Does any of these points on the airframe touch a pylon standing at (x, z)? */
export const touchesPylon = (points, pylon) => points.some(q => q.y < PYLON_H && Math.hypot(q.x - pylon.x, q.z - pylon.z) < HIT.pylon.radius - HIT.pylon.taper * q.y / PYLON_H + HIT.pylon.margin);

/** Or the bar across a gate? */
export const touchesBar = (points, g) => points.some(q => Math.abs(q.y - g.y) < HIT.bar.height && Math.abs((q.x - g.x) * g.fx + (q.z - g.z) * g.fz) < HIT.bar.depth && Math.abs((q.x - g.x) * g.rx + (q.z - g.z) * g.rz) < HALF);
