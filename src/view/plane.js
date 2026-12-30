// The plane you see: the model, placed where the flight says, with its cartoon bending.
import * as T from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
class Spring { constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; } to(t, dt) { this.v += (this.k * (t - this.x) - this.c * this.v) * dt; this.x += this.v * dt; return this.x; } }

export class PlaneView {
  constructor(gltf) { this.obj = new T.Group(); this.setModel(gltf); this.settle(); }
  /** Swaps the airframe. All planes share bone and blend shape names. */
  setModel(gltf) {
    if (this.model) this.obj.remove(this.model);
    this.model = gltf.scene; this.obj.add(this.model); this.bone = {}; this.skins = [];
    this.model.traverse(o => { if (o.isBone) this.bone[o.name] = o; if (o.isSkinnedMesh) { o.frustumCulled = false; this.skins.push(o); } });
    this.props = Object.keys(this.bone).filter(n => /^(prop|fan)/.test(n)); this.spin = 0;
  }
  settle() { this.len = new Spring(130, 9); this.flat = new Spring(150, 10); this.flex = new Spring(110, 8); this.bend = new Spring(70, 10); this.nod = new Spring(70, 10); }
  /** Reacts to what happened to the plane, and shows it where it now is. */
  sync(f) {
    for (const e of f.events) {
      if (e == 'reset') this.settle();
      else if (e == 'trick') this.len.v += 5;
      else if (e == 'bump') { this.len.v -= 22; this.flex.v -= 9; }
    }
    f.events.length = 0;
    const a = f.attitude(); this.obj.position.set(f.x, f.y, f.z); this.obj.rotation.set(a.x, a.y, a.z, 'YXZ');
  }
  update(f, dt, boosting) { this.sync(f); this.wobble(f, dt, boosting); }
  wobble(f, dt, boosting) {
    const g = Math.abs(f.sx) * .16 + f.sy * .14 + (f.extraPitch ? .3 : 0) - (f.extraRoll ? .18 : 0);
    const len = this.len.to((boosting ? .75 : 0) + (f.extraPitch ? .45 : 0) + (f.extraRoll ? .3 : 0), dt), flex = this.flex.to(g, dt);
    const bend = this.bend.to(-f.sx * .28, dt), nod = this.nod.to(f.sy * .16 + Math.sign(f.extraPitch) * .3, dt), B = this.bone;
    this.spin -= dt * 34; for (const n of this.props) B[n].rotation.z = this.spin;
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      for (let i = 1; i < 4; i++) B[`wing${i}_${s}`].rotation.z = clamp(flex, -.45, .45) * k * (1.1 - .1 * i);
      if (B[`tailplane_${s}`]) B[`tailplane_${s}`].rotation.z = clamp(flex, -.4, .4) * k * .5;
    }
    B.body_front.rotation.set(-nod, bend, 0); B.body_rear.rotation.set(nod, -bend, 0);
    const set = (n, v) => this.skins.forEach(m => m.morphTargetInfluences[m.morphTargetDictionary[n]] = clamp(v, 0, 1.15));
    set('Stretch', len); set('Squash', -len); set('Flatten', this.flat.to(0, dt));
  }
}
