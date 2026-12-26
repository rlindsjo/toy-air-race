// Water, or sand over an island, thrown up behind a plane that flies low.
import * as T from 'three';
import {Bits} from './world.js';
import {ground} from '../core/islands.js';

const LOW = 6, COUNT = 420; // metres above the surface where it starts
const WATER = [0xffffff, 0xffffff, 0xd6f1ff, 0xa9e0fb], SAND = [0xf3e2a9, 0xe6cf8a, 0x9fd48a];

export class Spray {
  constructor(scene) {
    this.bits = new Bits(scene, COUNT, new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({transparent: true, opacity: .85}), 16, false);
    for (let i = 0; i < COUNT; i++) this.bits.m.setColorAt(i, new T.Color(WATER[0]));
    this.due = this.near = 0; // near: how low the plane is, 0 to 1
  }
  step(dt, P, islands) {
    const floor = ground(islands, P.x, P.z), near = this.near = Math.min(1, Math.max(0, (LOW - (P.y - floor)) / (LOW - 2)));
    this.due = near ? this.due + dt * (60 + 380 * near) : 0; // the lower, the more
    const fx = Math.sin(P.h), fz = Math.cos(P.h), colours = floor ? SAND : WATER;
    for (; this.due >= 1; this.due--) {
      const side = Math.random() < .5 ? -1 : 1, out = side * (.5 + Math.random() * 2.2), back = Math.random() * 1.5, along = P.speed * (.7 + Math.random() * .25), across = side * (2 + Math.random() * 5);
      this.bits.add(P.x - fx * back + fz * out, floor + .2, P.z - fz * back - fx * out, fx * along + fz * across, 3 + Math.random() * 8 * near, fz * along - fx * across,
        .4 + Math.random() * .35, .07 + Math.random() * .13 * (.4 + near), colours[Math.floor(Math.random() * colours.length)]);
    }
    this.bits.step(dt);
  }
  /** How many drops are in the air. */
  get flying() { return this.bits.p.filter(q => q.t > 0).length; }
}
