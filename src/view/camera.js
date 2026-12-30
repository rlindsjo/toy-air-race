// The camera stays behind the flight path, and steps back to show loops whole.
import * as T from 'three';
import {TUNE} from '../data/physics.js';

export function chaseCamera(cam, P, still) { // still: no leaning, for people who ask for reduced motion
  const E = new T.Vector3(), L = new T.Vector3(), eye = new T.Vector3(), look = new T.Vector3(); let hold = null, roll = 0;
  function goal() {
    const loop = P.trick?.kind == 'loop', rd = !loop && P.trick?.around, p = cam.aspect < 1 ? 1.12 : 1; if (loop && !hold) hold = {x: P.x, y: P.y, z: P.z}; if (!loop) hold = null;
    const q = hold ? {x: hold.x, y: hold.y + (P.trick.down ? -7 : 8), z: hold.z} : rd ? {x: rd.x + rd.fx * P.trick.f, y: rd.y + 1, z: rd.z + rd.fz * P.trick.f} : P, back = (hold ? 31 : rd ? 16 : 10.5 + (P.speed - TUNE.cruise) * .12) * p, up = hold ? 1 : rd ? 5 : 3.6;
    E.set(q.x - Math.sin(P.h) * back, Math.max(2.2, q.y + up - P.pitch * 3), q.z - Math.cos(P.h) * back); L.set(q.x + Math.sin(P.h) * 9, q.y + 1.1 + P.pitch * 5, q.z + Math.cos(P.h) * 9);
  }
  return {
    eye, look,
    /** Jumps straight to the plane. */
    snap() { hold = null; goal(); eye.copy(E); look.copy(L); },
    follow(dt) {
      goal(); const a = 1 - Math.exp(-dt * (hold ? 4 : 8)); eye.addScaledVector(L.clone().sub(look), 0).lerp(E, a); look.lerp(L, 1 - Math.exp(-dt * (hold ? 5 : 11)));
      roll += ((still || P.trick ? 0 : P.sx * .13) - roll) * Math.min(1, dt * 5);
    },
    /** Points the camera, ready to draw. */
    aim() {
      cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(look); cam.rotateZ(-roll);
      const f = (cam.aspect < 1 ? 74 : 58) + (P.speed - TUNE.cruise) * .5; if (Math.abs(f - cam.fov) > .05) { cam.fov = f; cam.updateProjectionMatrix(); }
    },
  };
}
