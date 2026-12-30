// Turns a track's list of gates into world positions and the ideal line through them.
import {ITEMS, POLE, ROLL_R} from '../data/items.js';

/** Turns the list into world positions. Heading 0 looks along +Z; a right turn lowers it. */
export function layout(list, items = ITEMS) {
  let x = 0, z = 0, h = 0;
  return list.map((g, i) => {
    const turn = -(g.a || 0) * Math.PI / 180;
    h += turn / 2; x += Math.sin(h) * g.d; z += Math.cos(h) * g.d; h += turn / 2;
    const item = items[g.t], side = item.side ?? 0, y = g.y ?? 0;
    const aimY = item.aim.height ?? y + item.aim.rise, aimR = item.aim.right ?? 0; // metres above the sea, and right of centre
    return {...g, item, i, x, z, h, side, aimY, aimR, trick: item.trick ?? '', y,
      fx: Math.sin(h), fz: Math.cos(h), rx: -Math.cos(h), rz: Math.sin(h)};
  });
}

/** Where the line starts, before the first gate. */
export const START = {x: 0, y: 8, z: 10};

/** The point a fraction t of the way from a to b, moved r metres to the right of that stretch and `up` metres higher. */
export function beside(a, b, t, r = 0, up = 0) {
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
  return {x: a.x + dx * t - dz / L * r, y: a.y + (b.y - a.y) * t + up, z: a.z + dz * t + dx / L * r};
}

/** A swirl as shaping points [t, right, up]: one swing to each side. */
export const swirlPoints = metres => [1, 2, 3, 4, 5, 6, 7].map(k => [k / 8, metres * Math.sin(k / 8 * 2 * Math.PI), 0]);

const spot = (g, f, r, y) => ({x: g.x + g.fx * f + g.rx * r, y, z: g.z + g.fz * f + g.rz * r, i: g.i, trick: false});
/** The point where the line has to be straight again on its way into a gate. */
export const leadIn = (g, at = spot) => g.trick == 'loop' || g.trick == 'dive' ? at(g, -26, 0, g.aimY) : g.trick == 'roll' ? at(g, -POLE / 2 - 14, g.aimR, g.y) : at(g, -14, g.aimR, g.aimY);

/** Points along the ideal line, including the way around trick obstacles. */
export function racingLine(gates) {
  const pts = [], at = spot;
  for (const g of gates) {
    if (g.via?.length) { // a hand-shaped line from the last gate to this one; it replaces the swirl
      const a = pts.at(-1) ?? START, b = leadIn(g, at);
      for (const [t, r, up] of g.via) pts.push({...beside(a, b, t, r, up), i: g.i, trick: false, swirl: true});
    } else if (g.swirl) { // one swing to each side, between the last gate and the lead-in to this one
      const a = pts.at(-1) ?? START, b = at(g, -14, g.aimR, g.aimY);
      for (const [t, r] of swirlPoints(g.swirl)) pts.push({...beside(a, b, t, r), i: g.i, trick: false, swirl: true});
    }
    if (g.trick == 'loop' || g.trick == 'dive') { pts.push(at(g, -26, 0, g.aimY), at(g, -13, 0, g.aimY)); for (let k = 0; k <= 12; k++) { const a = k / 12 * 2 * Math.PI, rise = g.aimY - g.y; pts.push({...at(g, Math.sin(a) * Math.abs(rise), 0, g.y + Math.cos(a) * rise), trick: true}); } pts.push({...at(g, 13, 0, g.aimY), i: g.i + 1}); }
    else if (g.trick == 'roll') { pts.push(at(g, -POLE / 2 - 14, g.aimR, g.y)); for (let k = 0; k <= 10; k++) { const a = k / 10 * 2 * Math.PI; pts.push({...at(g, (k / 10 - .5) * POLE, Math.cos(a) * ROLL_R, g.y + Math.sin(a) * ROLL_R), trick: true}); } }
    else pts.push(at(g, -14, g.aimR, g.aimY), at(g, 0, g.aimR, g.aimY), {...at(g, 10, g.aimR, g.aimY), i: g.i + 1});
  }
  return pts;
}
