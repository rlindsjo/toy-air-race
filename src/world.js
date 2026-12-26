// Everything you see except the plane: sea, islands, clouds, gates, smoke and confetti.
import * as T from 'three';
import {RING_R, HALF, PYLON_H, POLE, ROLL_R, racingLine} from './core/course.js';
import {SCORING} from './data/scoring.js';
export const RED = 0xe8402f, CREAM = 0xfff6e6, YELLOW = 0xffb71f, NAVY = 0x17408f, GREEN = 0x37b26b, PINK = 0xe23f97; // pink always means: do a trick here
const toy = (o = {}) => new T.MeshStandardMaterial({roughness: .38, ...o});
let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };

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
const G = {
  red: pylonGeo(RED, CREAM), blue: pylonGeo(NAVY, CREAM), yellow: pylonGeo(YELLOW, CREAM), pink: pylonGeo(PINK, CREAM),
  pole: paint(new T.CylinderGeometry(.6, .6, POLE, 16, POLE / 2).rotateX(Math.PI / 2), (x, y, z) => Math.floor((z + POLE / 2) / 2) % 2 ? CREAM : PINK),
  ring: paint(new T.TorusGeometry(RING_R, .55, 16, 60), (x, y) => Math.floor((Math.atan2(y, x) + Math.PI) / (Math.PI / 6) + .001) % 2 ? CREAM : RED),
  bar: c => paint(new T.CylinderGeometry(.5, .5, HALF * 2, 16, 16).rotateZ(Math.PI / 2), x => Math.floor((x + HALF) / 2) % 2 ? CREAM : c),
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
function buildGate(g) {
  const o = new T.Group(); o.position.set(g.x, 0, g.z); o.rotation.y = g.h; g.pylons = []; g.obj = o;
  const pylon = (rx, geo) => { // rx: metres to the pilot's right
    const m = new T.Mesh(geo, painted); m.position.x = -rx; o.add(m);
    g.pylons.push({m, x: g.x + g.rx * rx, z: g.z + g.rz * rx, wob: 0, hit: false}); return m; };
  if (g.t == 'gate') { pylon(-HALF, G.red); pylon(HALF, G.red); }
  if (g.t == 'finish') { pylon(-HALF, G.blue); pylon(HALF, G.blue); const f = new T.Mesh(G.flag, painted); f.position.y = PYLON_H + .6; o.add(f); }
  if (g.side) { const m = pylon(0, g.side > 0 ? G.yellow : G.blue), a = arrow(g.side > 0 ? YELLOW : 0x3f7be8, g.side * Math.PI / 2, 1.5); a.position.set(-g.side * 3.6, 8, 0); m.parent.add(a); }
  if (g.t == 'ring') {
    const m = new T.Mesh(G.ring, painted); m.position.y = g.y; o.add(m); g.ring = m;
    const post = new T.Mesh(new T.CylinderGeometry(.22, .35, g.y - RING_R, 12), toy({color: CREAM})); post.position.y = (g.y - RING_R) / 2; o.add(post);
  }
  if (g.t == 'loop') {
    const bar = new T.Mesh(G.bar(PINK), painted); bar.position.y = g.y; o.add(bar); g.bar = bar; pylon(-HALF - .6, G.pink); pylon(HALF + .6, G.pink);
    const s = sign('LOOP'); s.position.y = g.y + 3.6; o.add(s); g.sign = s;
  }
  if (g.t == 'roll') { // a floating pole with a ribbon showing the way around it
    const pole = new T.Mesh(G.pole, painted); pole.position.y = g.y; o.add(pole); g.pole = pole;
    const pts = []; for (let k = 0; k <= 60; k++) { const a = k / 60 * 2 * Math.PI; pts.push(new T.Vector3(-Math.cos(a) * ROLL_R, g.y + Math.sin(a) * ROLL_R, (k / 60 - .5) * POLE)); }
    o.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, .16, 8), toy({color: PINK, emissive: PINK, emissiveIntensity: .3})));
    for (const f of [-1, 1]) [[0, 13, RED], [1.7, 12, YELLOW], [-1.6, 11.8, 0x3f7be8]].forEach(q => { const z = f * (POLE / 2 - 1), b = new T.Mesh(balloon, toy({color: q[2]})); b.position.set(q[0], g.y + q[1], z); o.add(b);
      const l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, g.y, z), new T.Vector3(q[0], g.y + q[1] - 1.5, z)]), new T.LineBasicMaterial({color: CREAM})); o.add(l); });
    const s = sign('ROLL'); s.position.set(0, g.y + 7.6, -POLE / 2); o.add(s); g.sign = s;
  }
  if (g.t == 'over' || g.t == 'under') {
    const over = g.t == 'over', c = over ? GREEN : RED, bar = new T.Mesh(G.bar(c), painted); bar.position.y = g.y; o.add(bar); g.bar = bar;
    pylon(-HALF - .6, G.yellow); pylon(HALF + .6, G.yellow);
    for (const x of [-4.6, 0, 4.6]) { const a = arrow(c, over ? 0 : Math.PI, 1.25); a.position.set(x, g.y + (over ? 2.2 : -2.2), 0); o.add(a); }
    // a soft curtain fills the side you must not use
    const h = over ? g.y : 7, k = new T.Mesh(new T.PlaneGeometry(HALF * 2, h), new T.MeshBasicMaterial({color: c, transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false}));
    k.position.y = over ? h / 2 : g.y + h / 2; o.add(k);
  }
  return o;
}

export function buildWorld(gates) {
  seed = 7; const sea = 0x2aa6dc, scene = new T.Group();
  const mid = gates.reduce((a, g) => [a[0] + g.x / gates.length, a[1] + g.z / gates.length], [0, 0]);
  const water = new T.Mesh(new T.CircleGeometry(1500, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({color: sea, roughness: .55})); water.position.set(mid[0], 0, mid[1]); scene.add(water);
  // little wave crests give the sea a sense of speed
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), Sc = new T.Vector3();
  const near = (x, z) => { let d = Math.min(...[0, 30, 60, 90, 120].map(back => Math.hypot(x, z + back))); gates.forEach((g, i) => { const p = gates[i - 1] || {x: 0, z: 0}; for (let k = 0; k <= 4; k++) d = Math.min(d, Math.hypot(x - p.x - (g.x - p.x) * k / 4, z - p.z - (g.z - p.z) * k / 4)); }); return d; };
  const span = Math.max(...gates.map(g => Math.hypot(g.x - mid[0], g.z - mid[1]))) + 170;
  const waves = new T.InstancedMesh(new T.CapsuleGeometry(.16, 2.6, 3, 6).rotateZ(Math.PI / 2), new T.MeshBasicMaterial({color: 0xd8f3ff}), 900);
  for (let i = 0; i < 900; i++) { const a = rnd(0, 6.28), r = span * Math.sqrt(rnd()); waves.setMatrixAt(i, M4.compose(V.set(mid[0] + r * Math.cos(a), .03, mid[1] + r * Math.sin(a)), Q.identity(), Sc.set(rnd(.6, 1.8), .4, 1))); }
  waves.frustumCulled = false; scene.add(waves);
  // islands: a sand rim and a green hill, with round trees. They stay clear of the racing line.
  const islands = [], ball = new T.SphereGeometry(1, 28, 14), sand = toy({color: 0xffdf9e, roughness: .8}), grass = [0x5cc46a, 0x43b36a, 0x86cf5a].map(color => toy({color, roughness: .75}));
  for (let n = 0; n < 500 && islands.length < 24; n++) {
    const a = rnd(0, 6.28), d = span * Math.sqrt(rnd()), x = mid[0] + d * Math.cos(a), z = mid[1] + d * Math.sin(a), r = rnd(13, 34), h = r * rnd(.35, .8);
    if (near(x, z) < r + 26 || islands.some(q => Math.hypot(q.x - x, q.z - z) < q.r + r + 10)) continue;
    islands.push({x, z, r, h});
    const s = new T.Mesh(ball, sand); s.position.set(x, 0, z); s.scale.set(r * 1.25, 1.1, r * 1.25);
    const g = new T.Mesh(ball, grass[islands.length % 3]); g.position.set(x, 0, z); g.scale.set(r, h, r); scene.add(s, g);
  }
  const trees = new T.InstancedMesh(new T.SphereGeometry(1, 12, 9), toy({color: 0x2d9150, roughness: .7}), islands.length * 9);
  islands.forEach((q, i) => { for (let k = 0; k < 9; k++) { const a = rnd(0, 6.28), f = rnd(.1, .8), s = rnd(1.2, 2.6);
    trees.setMatrixAt(i * 9 + k, M4.compose(V.set(q.x + q.r * f * Math.cos(a), q.h * Math.sqrt(1 - f * f) + s * .7, q.z + q.r * f * Math.sin(a)), Q.identity(), Sc.set(s, s * 1.35, s))); } });
  trees.frustumCulled = false; scene.add(trees);
  const puffs = new T.InstancedMesh(new T.SphereGeometry(1, 16, 12), new T.MeshStandardMaterial({color: 0xffffff, roughness: 1, emissive: 0xbfe2f7, emissiveIntensity: .4}), 45 * 4);
  for (let i = 0; i < 45; i++) { const a = rnd(0, 6.28), d = span * 1.2 * Math.sqrt(rnd()), s = rnd(5, 11), x = mid[0] + d * Math.cos(a), z = mid[1] + d * Math.sin(a), y = rnd(46, 85);
    [[0, 0, 1], [1, -.15, .7], [-1, -.2, .75], [.35, .4, .7]].forEach((q, k) => puffs.setMatrixAt(i * 4 + k, M4.compose(V.set(x + q[0] * s, y + q[1] * s, z), Q.identity(), Sc.setScalar(q[2] * s)))); }
  puffs.frustumCulled = false; scene.add(puffs);
  gates.forEach(g => scene.add(buildGate(g)));
  const line = new Line(scene, gates), marker = arrow(0xffe14d, Math.PI, 1.6); scene.add(marker);
  return {root: scene, islands, marker, line};
}

/** Golden balls along the ideal line. Pink ones lead around a trick obstacle. */
class Line {
  constructor(scene, gates) {
    const src = racingLine(gates), curve = new T.CatmullRomCurve3([new T.Vector3(0, 8, 10), ...src.map(p => new T.Vector3(p.x, p.y, p.z))], false, 'centripetal');
    this.dots = []; let acc = 0; const N = src.length, q = curve.getPoint(0), p = new T.Vector3();
    for (let k = 1; k <= N * 24; k++) { curve.getPoint(k / (N * 24), p); acc += p.distanceTo(q); q.copy(p); const s = src[Math.min(N - 1, Math.floor(k / 24))], prev = src[Math.max(0, Math.min(N - 1, Math.ceil(k / 24) - 1))], tr = s.trick && prev.trick;
      if (acc > (tr ? 3.6 : 8)) { acc = 0; this.dots.push({x: p.x, y: p.y, z: p.z, i: Math.min(s.i, prev.i), trick: tr, swirl: !!(s.swirl || prev.swirl), got: false, missed: false, s: 0}); } }
    this.dots.forEach((d, k) => { const a = this.dots[k - 1] ?? d, b = this.dots[k + 1] ?? d, L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      d.tx = (b.x - a.x) / L; d.tz = (b.z - a.z) / L; d.home = [d.x, d.y, d.z]; });
    this.gates = gates; this.at = this.streak = 0;
    this.m = new T.InstancedMesh(new T.SphereGeometry(.42, 12, 9), new T.MeshStandardMaterial({roughness: .3, emissive: 0xffffff, emissiveIntensity: .12}), this.dots.length); this.m.frustumCulled = false;
    this.dots.forEach((d, k) => this.m.setColorAt(k, new T.Color(d.trick ? PINK : 0xffcf2e))); this.o = new T.Object3D(); scene.add(this.m);
  }
  /** Puts back the balls from gate `from` onwards, and ends the streak. */
  reset(from = 0) {
    for (const d of this.dots) if (d.i >= from) { d.got = d.missed = false; [d.x, d.y, d.z] = d.home; }
    this.at = this.streak = 0;
  }
  /** Pink balls move onto the way the plane is really rolling, left or right. */
  swing(k) {
    const g = k.around, list = this.dots.filter(d => d.trick && d.i == g.i);
    list.forEach((d, j) => { const a = k.th - (j + .5) / list.length * 2 * Math.PI * k.dir; d.x = d.home[0] + g.rx * (ROLL_R * Math.cos(a)) - g.rx * ((d.home[0] - g.x) * g.rx + (d.home[2] - g.z) * g.rz); d.z = d.home[2] + g.rz * (ROLL_R * Math.cos(a)) - g.rz * ((d.home[0] - g.x) * g.rx + (d.home[2] - g.z) * g.rz); d.y = g.y + ROLL_R * Math.sin(a); });
  }
  /** Collects balls. Golden ones by flying into them, pink ones by getting through the trick (k).
      Returns how many were collected, how many of those in a swirl, and how many streak bonuses were earned. */
  step(dt, P, next, t, k) {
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
    D.forEach((d, i) => { if (!d.trick && !d.got && d.i <= next + 1 && Math.abs(d.x - P.x) < 3 && Math.abs(d.y - P.y) < 3 && Math.abs(d.z - P.z) < 3) take(i); });
    for (; this.at < D.length; this.at++) { // flown past one without getting it?
      const d = D[this.at]; if (d.got || d.missed) continue;
      const dx = P.x - d.x, dz = P.z - d.z, passed = !d.trick && dx * d.tx + dz * d.tz > 3.5 && Math.hypot(dx, dz) < 30;
      if (d.i < next - 1 || (d.trick && d.i < next) || passed) miss(d); else break;
    }
    D.forEach((d, i) => {
      const want = !d.got && d.i >= next && d.i <= next + 1 ? 1 : 0; d.s += (want - d.s) * Math.min(1, dt * (want ? 5 : 14));
      this.o.position.set(d.x, d.y, d.z); this.o.scale.setScalar(Math.max(.0001, d.s * (1 + .15 * Math.sin(t * 6 - i * .7)))); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix);
    }); this.m.instanceMatrix.needsUpdate = true; return got;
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
