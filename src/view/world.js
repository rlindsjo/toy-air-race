// Everything you see except the plane: sea, islands, clouds, gates, smoke and confetti.
import * as T from 'three';
import {RING_R, HALF, PYLON_H, POLE, ROLL_R} from '../data/items.js';
import {RED, CREAM, YELLOW, GREEN, PINK, BLUE, look} from './looks.js';
import {random} from '../core/random.js';
import {SEED, placeIslands, middle, reach} from '../core/islands.js';
const toy = (o = {}) => new T.MeshStandardMaterial({roughness: .38, ...o});

/** Paints whole faces, so stripes stay crisp without textures. */
function paint(geo, pick) {
  const g = geo.toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3), col = new T.Color();
  for (let i = 0; i < p.count; i += 3) {
    col.set(pick((p.getX(i) + p.getX(i+1) + p.getX(i+2)) / 3, (p.getY(i) + p.getY(i+1) + p.getY(i+2)) / 3, (p.getZ(i) + p.getZ(i+1) + p.getZ(i+2)) / 3));
    for (let k = 0; k < 3; k++) col.toArray(c, (i + k) * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}
const painted = toy({vertexColors: true});
function pylonGeo(a, b) {
  // 15 rows, three per stripe, so every stripe ends on a clean edge
  const n = 15, pts = [];
  for (let i = 0; i < n; i++) pts.push(new T.Vector2(1.5 - .85 * (i / n) + .07 * Math.sin(i / n * Math.PI * 5) ** 2, i / n * PYLON_H));
  for (let i = 1; i <= 5; i++) pts.push(new T.Vector2(.7 * Math.cos(i / 5 * Math.PI / 2), PYLON_H - 1 + Math.sin(i / 5 * Math.PI / 2)));
  return paint(new T.LatheGeometry(pts, 24), (x, y) => Math.min(4, Math.floor(y / (PYLON_H / 5))) % 2 ? b : a);
}
const made = {}, once = (key, make) => made[key] ??= make(); // one shape per colour
const pylonOf = colour => once('pylon' + colour, () => pylonGeo(colour, CREAM));
const barOf = (colour, width) => once(`bar${colour} ${width}`, () => paint(new T.CylinderGeometry(.5, .5, width, 16, 16).rotateZ(Math.PI / 2), x => Math.floor((x + width / 2) / 2) % 2 ? CREAM : colour));
const G = {
  pole: paint(new T.CylinderGeometry(.6, .6, POLE, 16, POLE / 2).rotateX(Math.PI / 2), (x, y, z) => Math.floor((z + POLE / 2) / 2) % 2 ? CREAM : PINK),
  ring: paint(new T.TorusGeometry(RING_R, .55, 16, 60), (x, y) => Math.floor((Math.atan2(y, x) + Math.PI) / (Math.PI / 6) + .001) % 2 ? CREAM : RED),
  flag: paint(new T.BoxGeometry(HALF * 2, 3.2, .5, 16, 3, 1), (x, y) => (Math.floor(x + 20) + Math.floor((y + 1.6) / 1.067)) % 2 ? 0x1b2440 : CREAM),
};
const arrowShape = new T.Shape([[0, 1.3], [1.25, 0], [.5, 0], [.5, -1.2], [-.5, -1.2], [-.5, 0], [-1.25, 0]].map(p => new T.Vector2(...p)));
const arrowGeo = new T.ExtrudeGeometry(arrowShape, {depth: .3, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 2}).translate(0, 0, -.15);
const arrow = (color, rot, s = 1) => { const m = new T.Mesh(arrowGeo, toy({color, emissive: color, emissiveIntensity: .25})); m.rotation.z = rot; m.scale.setScalar(s); return m; };

const balloon = new T.SphereGeometry(1.2, 20, 14).scale(1, 1.2, 1);
function sign(word) { // faces the oncoming plane
  const c = document.createElement('canvas'); c.width = 512; c.height = 200; const q = c.getContext('2d');
  q.fillStyle = '#e23f97'; q.beginPath(); q.roundRect(4, 4, 504, 192, 60); q.fill(); q.lineWidth = 14; q.strokeStyle = '#fff6e6'; q.beginPath(); q.roundRect(16, 16, 480, 168, 50); q.stroke();
  q.fillStyle = '#fff6e6'; q.font = '600 128px Fredoka, "Trebuchet MS", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(word, 256, 108);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(8.2, 3.2), new T.MeshBasicMaterial({map: t, transparent: true, toneMapped: false})); m.rotation.y = Math.PI; return m;
}
/** Builds an item from the parts its definition lists, and notes on the gate what the game will want to move or hide. */
function buildGate(g) {
  const o = new T.Group(), item = g.item, style = look(g.t), parts = {obj: o, sign: null, pylons: []}; o.position.set(g.x, 0, g.z); o.rotation.y = g.h;
  let top = PYLON_H; // the highest thing, for the marker above the next gate
  (item.pylons ?? []).forEach((rx, i) => { // rx: metres to the pilot's right
    const m = new T.Mesh(pylonOf(style.pylons), painted); m.position.x = -rx; o.add(m);
    parts.pylons.push({m, pylon: g.pylons[i], wob: 0});
  });
  if (style.flag) { const f = new T.Mesh(G.flag, painted); f.position.y = PYLON_H + .6; o.add(f); top = PYLON_H + 2.5; }
  if (item.side) { const a = arrow(style.arrow ?? style.pylons, item.side * Math.PI / 2, 1.5); a.position.set(-item.side * 3.6, 8, 0); o.add(a); }
  if (item.ring) {
    const m = new T.Mesh(G.ring, painted); m.position.y = g.y; o.add(m); top = g.y + item.ring;
    const post = new T.Mesh(new T.CylinderGeometry(.22, .35, g.y - item.ring, 12), toy({color: CREAM})); post.position.y = (g.y - item.ring) / 2; o.add(post);
  }
  if (item.bar) { const bar = new T.Mesh(barOf(style.bar, HALF * 2), painted); bar.position.y = g.y; o.add(bar); }
  if (item.pass == 'over' || item.pass == 'under') {
    const over = item.pass == 'over', c = style.bar;
    for (const x of [-4.6, 0, 4.6]) { const a = arrow(c, over ? 0 : Math.PI, 1.25); a.position.set(x, g.y + (over ? 2.2 : -2.2), 0); o.add(a); }
    // a soft curtain fills the side you must not use
    const h = over ? g.y : 7, k = new T.Mesh(new T.PlaneGeometry(HALF * 2, h), new T.MeshBasicMaterial({color: c, transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false}));
    k.position.y = over ? h / 2 : g.y + h / 2; o.add(k); if (!over) top = g.y + 8;
  }
  if (item.pole) { // a floating pole with a ribbon showing the way around it
    const pole = new T.Mesh(G.pole, painted); pole.position.y = g.y; o.add(pole); top = g.y + 14;
    const pts = []; for (let k = 0; k <= 60; k++) { const a = k / 60 * 2 * Math.PI; pts.push(new T.Vector3(-Math.cos(a) * ROLL_R, g.y + Math.sin(a) * ROLL_R, (k / 60 - .5) * POLE)); }
    o.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, .16, 8), toy({color: PINK, emissive: PINK, emissiveIntensity: .3})));
    for (const f of [-1, 1]) [[0, 13, RED], [1.7, 12, YELLOW], [-1.6, 11.8, BLUE]].forEach(q => { const z = f * (POLE / 2 - 1), b = new T.Mesh(balloon, toy({color: q[2]})); b.position.set(q[0], g.y + q[1], z); o.add(b);
      const l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, g.y, z), new T.Vector3(q[0], g.y + q[1] - 1.5, z)]), new T.LineBasicMaterial({color: CREAM})); o.add(l); });
  }
  if (item.sign) { const s = sign(item.sign); if (item.pole) s.position.set(0, g.y + 7.6, -POLE / 2); else s.position.y = g.y + 3.6; o.add(s); parts.sign = s; }
  parts.markerAt = item.trick == 'loop' ? g.y + 4 : top;
  return parts;
}

export function buildWorld(gates, balls) {
  let rnd = random(SEED); const sea = 0x2aa6dc, scene = new T.Group();
  const mid = middle(gates);
  const water = new T.Mesh(new T.CircleGeometry(1500, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({color: sea, roughness: .55})); water.position.set(mid[0], 0, mid[1]); scene.add(water);
  // little wave crests give the sea a sense of speed
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), Sc = new T.Vector3();
  const span = reach(gates, mid);
  const waves = new T.InstancedMesh(new T.CapsuleGeometry(.16, 2.6, 3, 6).rotateZ(Math.PI / 2), new T.MeshBasicMaterial({color: 0xd8f3ff}), 900);
  for (let i = 0; i < 900; i++) { const a = rnd(0, 6.28), r = span * Math.sqrt(rnd()); waves.setMatrixAt(i, M4.compose(V.set(mid[0] + r * Math.cos(a), .03, mid[1] + r * Math.sin(a)), Q.identity(), Sc.set(rnd(.6, 1.8), .4, 1))); }
  waves.frustumCulled = false; scene.add(waves);
  // islands: a sand rim and a green hill, with round trees
  const placed = placeIslands(gates), islands = placed.islands; rnd = placed.rnd;
  const ball = new T.SphereGeometry(1, 28, 14), sand = toy({color: 0xffdf9e, roughness: .8}), grass = [0x5cc46a, 0x43b36a, 0x86cf5a].map(color => toy({color, roughness: .75}));
  islands.forEach(({x, z, r, h}, i) => {
    const s = new T.Mesh(ball, sand); s.position.set(x, 0, z); s.scale.set(r * 1.25, 1.1, r * 1.25);
    const g = new T.Mesh(ball, grass[(i + 1) % 3]); g.position.set(x, 0, z); g.scale.set(r, h, r); scene.add(s, g);
  });
  const trees = new T.InstancedMesh(new T.SphereGeometry(1, 12, 9), toy({color: 0x2d9150, roughness: .7}), islands.length * 9);
  islands.forEach((q, i) => { for (let k = 0; k < 9; k++) { const a = rnd(0, 6.28), f = rnd(.1, .8), s = rnd(1.2, 2.6);
    trees.setMatrixAt(i * 9 + k, M4.compose(V.set(q.x + q.r * f * Math.cos(a), q.h * Math.sqrt(1 - f * f) + s * .7, q.z + q.r * f * Math.sin(a)), Q.identity(), Sc.set(s, s * 1.35, s))); } });
  trees.frustumCulled = false; scene.add(trees);
  const puffs = new T.InstancedMesh(new T.SphereGeometry(1, 16, 12), new T.MeshStandardMaterial({color: 0xffffff, roughness: 1, emissive: 0xbfe2f7, emissiveIntensity: .4}), 45 * 4);
  for (let i = 0; i < 45; i++) { const a = rnd(0, 6.28), d = span * 1.2 * Math.sqrt(rnd()), s = rnd(5, 11), x = mid[0] + d * Math.cos(a), z = mid[1] + d * Math.sin(a), y = rnd(46, 85);
    [[0, 0, 1], [1, -.15, .7], [-1, -.2, .75], [.35, .4, .7]].forEach((q, k) => puffs.setMatrixAt(i * 4 + k, M4.compose(V.set(x + q[0] * s, y + q[1] * s, z), Q.identity(), Sc.setScalar(q[2] * s)))); }
  puffs.frustumCulled = false; scene.add(puffs);
  const built = gates.map(buildGate), pylons = built.flatMap(b => b.pylons);
  built.forEach(b => scene.add(b.obj));
  const line = new Line(scene, balls), marker = arrow(0xffe14d, Math.PI, 1.6); scene.add(marker);
  return {
    root: scene, marker, line,
    markerAt: g => built[g.i].markerAt,
    hideSign(of) { built.forEach((b, i) => { if (b.sign) b.sign.visible = of != gates[i]; }); }, // the sign of the item being rounded is out of the way
    wobble(pylon) { pylons.find(p => p.pylon == pylon).wob = 1; },
    reset() { for (const p of pylons) p.wob = 0; },
    update(dt, t) {
      for (const p of pylons) if (p.wob > 0) {
        p.wob = Math.max(0, p.wob - dt * .7); const w = p.wob * p.wob, m = p.m;
        m.rotation.set(Math.sin(t * 17) * .3 * w + .5 * w, 0, Math.cos(t * 15) * .22 * w);
        m.scale.set(1 + .3 * w * Math.sin(t * 22), 1 - .25 * w * Math.sin(t * 22), 1 + .3 * w * Math.sin(t * 22));
      }
    },
  };
}

/** Draws the balls. Pink ones lead around a trick obstacle. */
class Line {
  constructor(scene, balls) {
    this.balls = balls; this.size = balls.dots.map(() => 0);
    this.m = new T.InstancedMesh(new T.SphereGeometry(.42, 12, 9), new T.MeshStandardMaterial({roughness: .3, emissive: 0xffffff, emissiveIntensity: .12}), balls.dots.length); this.m.frustumCulled = false;
    balls.dots.forEach((d, k) => this.m.setColorAt(k, new T.Color(d.trick ? PINK : 0xffcf2e))); this.o = new T.Object3D(); scene.add(this.m);
  }
  /** Balls of this gate and the next one pop up, and shrink away when collected. */
  update(dt, next, t, ahead = 1) { // ahead: how many gates past the next one are shown
    this.balls.dots.forEach((d, i) => {
      const want = !d.got && d.i >= next && d.i <= next + ahead ? 1 : 0; this.size[i] += (want - this.size[i]) * Math.min(1, dt * (want ? 5 : 14));
      this.o.position.set(d.x, d.y, d.z); this.o.scale.setScalar(Math.max(.0001, this.size[i] * (1 + .15 * Math.sin(t * 6 - i * .7)))); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix);
    }); this.m.instanceMatrix.needsUpdate = true;
  }
}

/** One pool of small shapes, used for both smoke and confetti. */
export class Bits {
  constructor(scene, n, geo, mat, grav, grow) {
    this.m = new T.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.n = n; this.k = 0; this.grav = grav; this.grow = grow;
    this.p = Array.from({length: n}, () => ({x: 0, y: 0, z: 0, u: 0, v: 0, w: 0, t: 0, life: 1, s: 0, r: 0})); this.d = new T.Object3D(); scene.add(this.m);
  }
  add(x, y, z, u, v, w, life, s, color) {
    const i = this.k++ % this.n; Object.assign(this.p[i], {x, y, z, u, v, w, t: life, life, s, r: Math.random() * 6});
    if (color !== undefined) { this.m.setColorAt(i, new T.Color(color)); this.m.instanceColor.needsUpdate = true; }
  }
  step(dt) {
    this.p.forEach((q, i) => {
      if (q.t > 0) { q.t -= dt; q.v -= this.grav * dt; q.x += q.u * dt; q.y += q.v * dt; q.z += q.w * dt; q.r += dt * 6; }
      const f = Math.max(0, q.t / q.life), s = q.s * (this.grow ? Math.sin(Math.PI * Math.min(1, f * 1.0)) ** .6 : Math.min(1, f * 2));
      this.d.position.set(q.x, q.y, q.z); this.d.rotation.set(q.r, q.r * .7, 0); this.d.scale.setScalar(s || .0001); this.d.updateMatrix(); this.m.setMatrixAt(i, this.d.matrix);
    }); this.m.instanceMatrix.needsUpdate = true;
  }
}
