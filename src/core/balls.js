// The balls along the ideal line: where they are, which are collected or missed, and the streak.
import {racingLine} from './course.js';
import {ROLL_R} from '../data/items.js';
import {curvePoint} from './curve.js';
import {SCORING} from '../data/scoring.js';

export class Balls {
  constructor(gates) {
    const src = racingLine(gates), path = [{x: 0, y: 8, z: 10}, ...src], N = src.length;
    this.gates = gates; this.dots = []; this.at = this.streak = 0;
    this.reach = SCORING.ballReach; // how close the plane must come to a golden one
    let acc = 0, last = curvePoint(path, 0);
    for (let k = 1; k <= N * 24; k++) {
      const p = curvePoint(path, k / (N * 24));
      acc += Math.sqrt((p.x - last.x) ** 2 + (p.y - last.y) ** 2 + (p.z - last.z) ** 2); last = p;
      const s = src[Math.min(N - 1, Math.floor(k / 24))], prev = src[Math.max(0, Math.min(N - 1, Math.ceil(k / 24) - 1))], trick = s.trick && prev.trick;
      if (acc > (trick ? SCORING.trickBallSpacing : SCORING.ballSpacing)) { acc = 0; this.dots.push({x: p.x, y: p.y, z: p.z, i: Math.min(s.i, prev.i), trick, swirl: !!(s.swirl || prev.swirl), got: false, missed: false}); }
    }
    this.dots.forEach((d, k) => {
      const a = this.dots[k - 1] ?? d, b = this.dots[k + 1] ?? d, L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      d.tx = (b.x - a.x) / L; d.tz = (b.z - a.z) / L; d.home = [d.x, d.y, d.z];
    });
  }

  /** Puts back the balls from gate `from` onwards, and ends the streak. */
  reset(from = 0) {
    for (const d of this.dots) if (d.i >= from) { d.got = d.missed = false; [d.x, d.y, d.z] = d.home; }
    this.at = this.streak = 0;
  }

  /** Pink balls move onto the way the plane is really rolling, left or right. */
  swing(k) {
    const g = k.around, list = this.dots.filter(d => d.trick && d.i == g.i);
    list.forEach((d, j) => {
      const a = k.th - (j + .5) / list.length * 2 * Math.PI * k.dir, out = ROLL_R * Math.cos(a), was = (d.home[0] - g.x) * g.rx + (d.home[2] - g.z) * g.rz;
      d.x = d.home[0] + g.rx * out - g.rx * was; d.z = d.home[2] + g.rz * out - g.rz * was; d.y = g.y + ROLL_R * Math.sin(a);
    });
  }

  /** Collects balls for a plane at P heading for gate `next`. Golden ones by flying into them, pink ones by getting through
      the trick (k). Returns how many were collected, how many of those in a swirl, and how many streak bonuses were earned. */
  step(P, next, k) {
    const got = {n: 0, swirl: 0, bonus: 0}, D = this.dots;
    const miss = d => { d.missed = true; this.streak = 0; };
    const take = i => {
      for (let j = this.at; j < i; j++) if (!D[j].got && !D[j].missed) miss(D[j]);
      D[i].got = true; got.n++; if (D[i].swirl) got.swirl++; if (++this.streak % SCORING.streak == 0) got.bonus++;
    };
    if (k?.around && k.clean) {
      if (k.kind == 'roll' && !k.swung) { this.swing(k); k.swung = true; }
      const list = D.flatMap((d, i) => d.trick && d.i == k.around.i ? [i] : []), done = k.t >= k.T ? 1 : k.kind == 'loop' ? k.a / (2 * Math.PI) : k.b ?? 0;
      for (const i of list.slice(0, Math.round(done * list.length))) if (!D[i].got) take(i);
    }
    D.forEach((d, i) => { if (!d.trick && !d.got && d.i <= next + 1 && Math.abs(d.x - P.x) < this.reach && Math.abs(d.y - P.y) < this.reach && Math.abs(d.z - P.z) < this.reach) take(i); });
    for (; this.at < D.length; this.at++) { // flown past one without getting it?
      const d = D[this.at]; if (d.got || d.missed) continue;
      const dx = P.x - d.x, dz = P.z - d.z, passed = !d.trick && dx * d.tx + dz * d.tz > 3.5 && Math.hypot(dx, dz) < 30;
      if (d.i < next - 1 || (d.trick && d.i < next) || passed) miss(d); else break;
    }
    return got;
  }
}
