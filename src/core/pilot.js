// The autopilot. It flies behind the menu, and tests that a track can be flown.
import * as rules from './rules.js';
import {POLE} from '../data/items.js';
import {TUNE} from '../data/physics.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** The controls to use for flight P towards gate `next`. follow: take the swirls, not the straight way. */
export function pilot({gates, next, flight: P, balls}, follow = true) {
  const g = gates[Math.min(next, gates.length - 1)], off = g.aimR, at = rules.local(g, P);
  const lead = clamp(-at.f * .35, 0, 26) + (g.trick == 'roll' ? POLE / 2 : 0);
  let tx = g.x + g.rx * off - g.fx * lead, tz = g.z + g.rz * off - g.fz * lead;
  const ball = follow && (g.swirl || g.via) && balls.dots.find(q => q.swirl && q.i == g.i && (q.x - g.x) * g.fx + (q.z - g.z) * g.fz > at.f + 9);
  if (ball) [tx, tz] = [ball.x, ball.z];
  const d = Math.hypot(tx - P.x, tz - P.z), turn = wrap(Math.atan2(tx - P.x, tz - P.z) - P.h);
  return {x: clamp(-turn * 2.6, -1, 1), y: clamp(Math.atan2((ball && g.via ? ball.y : g.aimY) - P.y, Math.max(d, 9)) / TUNE.climb * 1.5, -1, 1), boost: false, trick: !P.trick && rules.zone(g, P) == 'now' ? g.trick : '',
    dir: g.trick == 'dive' || (g.trick == 'roll' && at.r > 0) ? -1 : 1}; // which way to push: nose up or down, or over the pole for a roll
}
