// The course, flown top to bottom. Edit this list to make a new track.
//   d: distance from the previous gate   a: turn on the way there in degrees (+ = right)
//   y: height of a ring's centre, or of a bar
// Types: gate (fly between two pylons), ring, over / under (a bar),
//        right / left (pass one pylon on that side), finish
//        loop (fly under the bar and loop around it), roll (barrel roll around a floating pole)
export const RACE = [
  {t: 'gate',   d: 110, a: 0},
  {t: 'gate',   d: 85,  a: 22},
  {t: 'ring',   d: 80,  a: 25,  y: 9},
  {t: 'loop',   d: 100, a: 12,  y: 15},
  {t: 'over',   d: 100, a: 0,   y: 9},
  {t: 'under',  d: 75,  a: -15, y: 10},
  {t: 'right',  d: 75,  a: -20},
  {t: 'left',   d: 60,  a: 0},
  {t: 'right',  d: 60,  a: 0},
  {t: 'gate',   d: 80,  a: -40},
  {t: 'ring',   d: 80,  a: -40, y: 17},
  {t: 'roll',   d: 110, a: -25, y: 12},
  {t: 'under',  d: 95,  a: -10, y: 10},
  {t: 'over',   d: 75,  a: -20, y: 10},
  {t: 'gate',   d: 85,  a: -40},
  {t: 'loop',   d: 95,  a: -10, y: 15},
  {t: 'ring',   d: 95,  a: -15, y: 12},
  {t: 'finish', d: 100, a: 0},
];
// One of each, far apart. A mistake in practice means another try, not a penalty.
export const PRACTICE = [
  {t: 'gate',   d: 110, a: 0},
  {t: 'ring',   d: 110, a: 15,  y: 11},
  {t: 'over',   d: 110, a: 0,   y: 9},
  {t: 'under',  d: 110, a: 0,   y: 10},
  {t: 'right',  d: 110, a: -15},
  {t: 'left',   d: 90,  a: 0},
  {t: 'loop',   d: 125, a: 0,   y: 15},
  {t: 'roll',   d: 135, a: 0,   y: 12},
  {t: 'finish', d: 120, a: 0},
];
export const MEDALS = {gold: 50, silver: 56, bronze: 66}; // seconds, penalties included
export const RING_R = 5.2, HALF = 8, PYLON_H = 15, POLE = 34, ROLL_R = 4.6;

/** Turns the list into world positions. Heading 0 looks along +Z; a right turn lowers it. */
export function layout(list) {
  let x = 0, z = 0, h = 0;
  return list.map((g, i) => {
    const turn = -(g.a || 0) * Math.PI / 180;
    h += turn / 2; x += Math.sin(h) * g.d; z += Math.cos(h) * g.d; h += turn / 2;
    const side = g.t == 'right' ? 1 : g.t == 'left' ? -1 : 0;
    const aimY = g.t == 'ring' ? g.y : g.t == 'over' ? g.y + 4 : g.t == 'under' ? g.y - 4.5 : g.t == 'loop' ? g.y - 8 : g.t == 'roll' ? g.y : 8;
    const aimR = side * 4.6 + (g.t == 'roll' ? ROLL_R : 0); // metres right of centre
    return {...g, i, x, z, h, side, aimY, aimR, trick: g.t == 'loop' || g.t == 'roll' ? g.t : '', y: g.y ?? 0,
      fx: Math.sin(h), fz: Math.cos(h), rx: -Math.cos(h), rz: Math.sin(h)};
  });
}

/** Points along the ideal line, including the way around trick obstacles. */
export function racingLine(gates) {
  const pts = [], at = (g, f, r, y) => ({x: g.x + g.fx * f + g.rx * r, y, z: g.z + g.fz * f + g.rz * r, i: g.i, trick: false});
  for (const g of gates) {
    if (g.t == 'loop') { pts.push(at(g, -26, 0, g.aimY), at(g, -13, 0, g.aimY)); for (let k = 0; k <= 12; k++) { const a = k / 12 * 2 * Math.PI, R = g.y - g.aimY; pts.push({...at(g, Math.sin(a) * R, 0, g.y - Math.cos(a) * R), trick: true}); } pts.push({...at(g, 13, 0, g.aimY), i: g.i + 1}); }
    else if (g.t == 'roll') { pts.push(at(g, -POLE / 2 - 14, g.aimR, g.y)); for (let k = 0; k <= 10; k++) { const a = k / 10 * 2 * Math.PI; pts.push({...at(g, (k / 10 - .5) * POLE, Math.cos(a) * ROLL_R, g.y + Math.sin(a) * ROLL_R), trick: true}); } }
    else pts.push(at(g, -14, g.aimR, g.aimY), at(g, 0, g.aimR, g.aimY), {...at(g, 10, g.aimR, g.aimY), i: g.i + 1});
  }
  return pts;
}
