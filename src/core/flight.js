// How a plane moves. It has no looks: it notes what happened in `events`, for the drawing code to react to.
import {ROLL_R} from '../data/items.js';
import {TUNE} from '../data/physics.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
// points on the airframe used for collisions: x to the left, y up, z forward
const AIRFRAME = [[0, 0, 1.6], [0, 0, 0], [0, .2, -1.6], [2, 0, 0], [-2, 0, 0], [1, 0, 0], [-1, 0, 0]];

export class Flight {
  constructor() { this.events = []; this.reset(0, 8, 0, 0); }
  reset(x, y, z, h) {
    Object.assign(this, {x, y, z, h, pitch: 0, bank: 0, yawRate: 0, speed: TUNE.cruise, trick: null, stun: 0, zip: 0, extraRoll: 0, extraPitch: 0, sx: 0, sy: 0});
    this.events.push('reset');
  }
  /** kind: 'roll' or 'loop'. dir: which way to roll; -1 loops downwards. around: the trick gate to circle, if any. Returns false while another trick is running. */
  start(kind, dir = 1, around = null) {
    if (this.trick || this.stun > .15) return false;
    const k = this.trick = {kind, dir, t: 0, clean: true, around, T: TUNE.rollTime};
    if (kind == 'loop') { k.down = dir < 0; k.a = 0; k.T = 9;
      k.R = !around ? TUNE.loopR : k.down ? clamp(this.y - around.y, TUNE.loopR, 10) : clamp(around.y - this.y, 5.5, 10); } // a loop ends by angle, not by time
    else if (around) { // corkscrew: keep turning around the pole's axis
      const dx = this.x - around.x, dz = this.z - around.z, rt = dx * around.rx + dz * around.rz, up = this.y - around.y;
      k.f = dx * around.fx + dz * around.fz; k.r0 = Math.hypot(rt, up); k.th = Math.atan2(up, rt); k.T = Math.max(.8, (17 - k.f) / this.speed);
    }
    this.events.push('trick'); return true;
  }
  /** Is there height for an inverted loop? A nose that already points down loses some more on the way in. */
  roomBelow() { return this.y - 2 * TUNE.loopR - this.speed * Math.max(0, -this.pitch) / 4 > 2; }
  bump() { this.stun = .5; this.zip = 0; this.speed *= .6; this.events.push('bump'); if (this.trick) this.trick.clean = false; }
  /** Moves one time step. sx and sy are the steering, -1 to 1. Returns the trick when it has just finished, otherwise null. */
  step(dt, sx, sy, boosting) {
    let done = null; const loop = this.trick?.kind == 'loop', round = this.trick?.around && !loop;
    this.stun = Math.max(0, this.stun - dt);
    this.sx += (sx - this.sx) * Math.min(1, dt * 9); this.sy += (sy - this.sy) * Math.min(1, dt * 9);
    this.zip = Math.max(0, this.zip - TUNE.zipFade * dt);
    this.speed += ((boosting ? TUNE.boost : TUNE.cruise) + this.zip - this.speed) * Math.min(1, dt * 1.8);
    this.yawRate = -this.sx * TUNE.turn * (round ? 0 : loop ? .15 : 1); this.h += this.yawRate * dt;
    let want = this.sy * TUNE.climb; if (this.y > TUNE.ceiling - 8) want = Math.min(want, (TUNE.ceiling - this.y) / 8 * TUNE.climb);
    if (this.y < 5) want = Math.max(want, -(this.y - 1.6) / 3.4 * TUNE.climb);
    this.pitch += ((loop || round ? 0 : want) - this.pitch) * Math.min(1, dt * 4);
    this.bank += (this.sx * TUNE.bank - this.bank) * Math.min(1, dt * 6);
    this.extraRoll = this.extraPitch = 0; let side = 0;
    if (this.trick) {
      const k = this.trick, a = ease(Math.min(1, k.t / k.T)); k.t += dt; const b = ease(Math.min(1, k.t / k.T));
      if (k.kind == 'roll') { this.extraRoll = b * 2 * Math.PI * k.dir; side = round ? 0 : (b - a) * TUNE.rollShift * k.dir; k.b = b; }
      else { k.a += this.speed * dt / k.R; this.extraPitch = Math.min(k.a, 2 * Math.PI) * (k.down ? -1 : 1); if (k.a >= 2 * Math.PI) k.t = k.T; }
      if (k.t >= k.T) { this.trick = null; this.extraRoll = this.extraPitch = 0; done = k; }
    }
    if (round && !done) {
      const k = this.trick, g = k.around, th = k.th - k.b * 2 * Math.PI * k.dir, R = k.r0 + (ROLL_R - k.r0) * Math.min(1, k.b * 4); k.f += this.speed * dt;
      this.h += Math.atan2(Math.sin(g.h - this.h), Math.cos(g.h - this.h)) * Math.min(1, dt * 7);
      this.x = g.x + g.fx * k.f + g.rx * R * Math.cos(th); this.z = g.z + g.fz * k.f + g.rz * R * Math.cos(th); this.y = Math.max(1.4, g.y + R * Math.sin(th));
    }
    const p = this.pitch + this.extraPitch, c = Math.cos(p), v = round && !done ? 0 : this.speed * dt;
    this.x += Math.sin(this.h) * c * v - Math.cos(this.h) * side; this.z += Math.cos(this.h) * c * v + Math.sin(this.h) * side;
    this.y = Math.max(1.4, this.y + Math.sin(p) * v);
    return done;
  }
  /** Which way the airframe is turned: nose up or down, heading, and roll (applied in the order heading, pitch, roll). */
  attitude() { return {x: -(this.pitch + this.extraPitch), y: this.h, z: this.bank + this.extraRoll}; }
  /** Points on the airframe used for collisions, in the world. */
  points() {
    const a = this.attitude(), cr = Math.cos(a.z), sr = Math.sin(a.z), cp = Math.cos(a.x), sp = Math.sin(a.x), ch = Math.cos(a.y), sh = Math.sin(a.y);
    return AIRFRAME.map(([x, y, z]) => {
      const u = x * cr - y * sr, v = x * sr + y * cr, up = v * cp - z * sp, fwd = v * sp + z * cp;
      return {x: this.x + u * ch + fwd * sh, y: this.y + up, z: this.z - u * sh + fwd * ch};
    });
  }
}
