// The ghost plane: a pale, see-through copy of your plane.
import * as T from 'three';
import {PlaneView} from './plane.js';

function pale(gltf) {
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const fade = m => { const c = m.clone(); c.transparent = true; c.opacity = .4; c.color?.lerp(new T.Color(0xffffff), .65); if (c.emissive) { c.emissive.set(0xbfe6ff); c.emissiveIntensity = .35; } return c; };
    o.material = Array.isArray(o.material) ? o.material.map(fade) : fade(o.material);
  });
  return gltf;
}

export class GhostView {
  constructor(scene) { this.scene = scene; this.view = null; }
  /** gltf: a copy of the model for the ghost alone, not the one the player's plane uses. */
  setModel(gltf) { if (this.view) this.view.setModel(pale(gltf)); else { this.view = new PlaneView(pale(gltf)); this.scene.add(this.view.obj); } this.view.obj.visible = false; }
  hide() { if (this.view) this.view.obj.visible = false; }
  show(frame, dt) {
    if (!this.view) return; this.view.obj.visible = true;
    this.view.update({...frame, attitude: () => frame.turn, events: []}, dt, false);
  }
}
