// A smooth curve through a list of points (centripetal Catmull-Rom, the same maths as three.js).
const distSq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
const beyond = (end, next) => ({x: 2 * end.x - next.x, y: 2 * end.y - next.y, z: 2 * end.z - next.z});

function cubic(x0, x1, x2, x3, d0, d1, d2, w) {
  const t1 = ((x1 - x0) / d0 - (x2 - x0) / (d0 + d1) + (x2 - x1) / d1) * d1;
  const t2 = ((x2 - x1) / d1 - (x3 - x1) / (d1 + d2) + (x3 - x2) / d2) * d1;
  return x1 + t1 * w + (-3 * x1 + 3 * x2 - 2 * t1 - t2) * w * w + (2 * x1 - 2 * x2 + t1 + t2) * w * w * w;
}

/** The point a fraction t (0 to 1) of the way along the list. */
export function curvePoint(points, t) {
  const l = points.length, at = (l - 1) * t;
  let i = Math.floor(at), w = at - i;
  if (w === 0 && i === l - 1) { i = l - 2; w = 1; }
  const p0 = i > 0 ? points[i - 1] : beyond(points[0], points[1]), p1 = points[i], p2 = points[i + 1];
  const p3 = i + 2 < l ? points[i + 2] : beyond(points[l - 1], points[l - 2]);
  let d0 = distSq(p0, p1) ** .25, d1 = distSq(p1, p2) ** .25, d2 = distSq(p2, p3) ** .25;
  if (d1 < 1e-4) d1 = 1;
  if (d0 < 1e-4) d0 = d1;
  if (d2 < 1e-4) d2 = d1;
  const axis = k => cubic(p0[k], p1[k], p2[k], p3[k], d0, d1, d2, w);
  return {x: axis('x'), y: axis('y'), z: axis('z')};
}
