// Flight and cartoon bending. Knows nothing about gates or scores.
import * as T from 'three';
import {ROLL_R} from './course.js';
export const TUNE = {
  cruise: 30, boost: 46,      // speed
  turn: 1.5, climb: .8,       // turn rate in rad/s, steepest climb in rad
  bank: 1.05,                 // how far it leans in a turn, in rad
  rollTime: .75, rollShift: 6, loopR: 7.5, ceiling: 38,
  zip: 4, zipMax: 12, zipFade: 4, // extra speed per swirl ball, its limit, and how fast it wears off
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
class Spring { constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; } to(t, dt) { this.v += (this.k * (t - this.x) - this.c * this.v) * dt; this.x += this.v * dt; return this.x; } }

export class Plane {
  constructor(gltf) {
    this.obj = new T.Group(); this.setModel(gltf); this.reset(0, 8, 0, 0);
  }
  /** Swaps the airframe. All planes share bone and blend shape names. */
  setModel(gltf) {
    if (this.model) this.obj.remove(this.model);
    this.model = gltf.scene; this.obj.add(this.model); this.bone = {}; this.skins = [];
    this.model.traverse(o => { if (o.isBone) this.bone[o.name] = o; if (o.isSkinnedMesh) { o.frustumCulled = false; this.skins.push(o); } });
    this.props = Object.keys(this.bone).filter(n => /^(prop|fan)/.test(n)); this.spin = 0;
  }
  reset(x, y, z, h) {
    Object.assign(this, {x, y, z, h, pitch: 0, bank: 0, yawRate: 0, speed: TUNE.cruise, trick: null, stun: 0, zip: 0, extraRoll: 0, extraPitch: 0, sx: 0, sy: 0});
    this.extraRoll = this.extraPitch = 0; this.obj.position.set(x, y, z); this.obj.rotation.set(0, h, 0, 'YXZ'); // show it right away, also before it moves
    this.len = new Spring(130, 9); this.flat = new Spring(150, 10); this.flex = new Spring(110, 8); this.bend = new Spring(70, 10); this.nod = new Spring(70, 10);
  }
  /** kind: 'roll' or 'loop'. around: the trick gate to circle, if any. Returns false while another trick is running. */
  start(kind, dir = 1, around = null) {
    if (this.trick || this.stun > .15) return false;
    const k = this.trick = {kind, dir, t: 0, clean: true, around, T: TUNE.rollTime};
    if (kind == 'loop') { k.R = around ? clamp(around.y - this.y, 5.5, 10) : TUNE.loopR; k.a = 0; k.T = 9; } // a loop ends by angle, not by time
    else if (around) { // corkscrew: keep turning around the pole's axis
      const dx = this.x - around.x, dz = this.z - around.z, rt = dx * around.rx + dz * around.rz, up = this.y - around.y;
      k.f = dx * around.fx + dz * around.fz; k.r0 = Math.hypot(rt, up); k.th = Math.atan2(up, rt); k.T = Math.max(.8, (17 - k.f) / this.speed); }  this.len.v += 5; return true;
  }
  bump() { this.stun = .5; this.zip = 0; this.speed *= .6; this.len.v -= 22; this.flex.v -= 9; if (this.trick) this.trick.clean = false; }
  /** Returns the trick when it has just finished, otherwise null. */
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
      else { k.a += this.speed * dt / k.R; this.extraPitch = Math.min(k.a, 2 * Math.PI); if (k.a >= 2 * Math.PI) k.t = k.T; }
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
    this.obj.position.set(this.x, this.y, this.z);
    this.obj.rotation.set(-p, this.h, this.bank + this.extraRoll, 'YXZ');
    this.wobble(dt, boosting); return done;
  }
  wobble(dt, boosting) {
    const g = Math.abs(this.sx) * .16 + this.sy * .14 + (this.extraPitch ? .3 : 0) - (this.extraRoll ? .18 : 0);
    const len = this.len.to((boosting ? .75 : 0) + (this.extraPitch ? .45 : 0) + (this.extraRoll ? .3 : 0), dt), flex = this.flex.to(g, dt);
    const bend = this.bend.to(-this.sx * .28, dt), nod = this.nod.to(this.sy * .16 + (this.extraPitch ? .3 : 0), dt), B = this.bone;
    this.spin -= dt * 34; for (const n of this.props) B[n].rotation.z = this.spin;
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      for (let i = 1; i < 4; i++) B[`wing${i}_${s}`].rotation.z = clamp(flex, -.45, .45) * k * (1.1 - .1 * i);
      if (B[`tailplane_${s}`]) B[`tailplane_${s}`].rotation.z = clamp(flex, -.4, .4) * k * .5;
    }
    B.body_front.rotation.set(-nod, bend, 0); B.body_rear.rotation.set(nod, -bend, 0);
    const set = (n, v) => this.skins.forEach(m => m.morphTargetInfluences[m.morphTargetDictionary[n]] = clamp(v, 0, 1.15));
    set('Stretch', len); set('Squash', -len); set('Flatten', this.flat.to(0, dt));
  }
  /** Points on the airframe used for collisions. */
  points() {
    this.obj.updateMatrix(); return [[0, 0, 1.6], [0, 0, 0], [0, .2, -1.6], [2, 0, 0], [-2, 0, 0], [1, 0, 0], [-1, 0, 0]].map(p => new T.Vector3(...p).applyMatrix4(this.obj.matrix));
  }
}
