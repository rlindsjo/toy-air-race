// Rules, controls, camera and screens.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {TRACKS, track} from './data/tracks/index.js';
import {PLANES} from './data/planes.js';
import {layout, RING_R, HALF, PYLON_H, POLE} from './core/course.js';
import {Balls} from './core/balls.js';
import {ground} from './core/islands.js';
import {SCORING} from './data/scoring.js';
import {buildWorld, Bits, RED, CREAM, YELLOW, GREEN, PINK} from './world.js';
import {Flight} from './core/flight.js';
import {PlaneView} from './view/plane.js';
import {TUNE, BOOST} from './data/physics.js';
import {startSound, engine, sfx, setMuted, muted} from './sound.js';
const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const COST = SCORING.penalty, FILL = BOOST.fill;
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('tar-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tar-' + k, JSON.stringify(v)); } catch {} }};
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- state
let mode = 'menu', time = 0, pen = 0, next = 0, meter = BOOST.start, count = 0, tricks = 0, clean = 0, lock = -1, queued = null, practice = false, slow = 1, look = new T.Vector3(), eye = new T.Vector3(), roll = 0, clock0 = 0, resume = 'race';

// ---- scene
const r = new T.WebGLRenderer({antialias: true}); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = T.NeutralToneMapping; $('stage').prepend(r.domElement);
const S = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .3, 900);
S.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .55;
const sun = new T.DirectionalLight(0xfff1d6, 2.4); sun.position.set(3, 6, 2); S.add(sun, new T.HemisphereLight(0xcfeaff, 0xffe2bd, .7));
S.background = new T.Color(0x8fd4fa); S.fog = new T.Fog(0x9bdafb, 130, 520);
await document.fonts?.load('600 40px Fredoka').catch(() => {}); // the signs use it
let gates, world, line; const built = {}, medals = TRACKS.find(t => t.kind == 'race').medals;
function course(id) { if (world) S.remove(world.root); const b = built[id] ??= ((g, l) => ({g, l, w: buildWorld(g, l)}))(...(g => [g, new Balls(g)])(layout(track(id).gates))); gates = b.g; world = b.w; line = b.l; S.add(world.root); }
course('race');
const smoke = new Bits(S, 130, new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .8}), 0, true);
const confetti = new Bits(S, 120, new T.BoxGeometry(.5, .5, .08), new T.MeshBasicMaterial(), 14, false);
for (let i = 0; i < 120; i++) confetti.m.setColorAt(i, new T.Color(CREAM));
const shadow = new T.Mesh(new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: 0x06335c, transparent: true, opacity: .32, depthWrite: false})); S.add(shadow);
function fit() { const w = $('stage').clientWidth, h = $('stage').clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 74 : 58; frameMenu(); }
// on the menu and result screens, slide the view so the plane sits beside the card
function frameMenu() { const w = $('stage').clientWidth, h = $('stage').clientHeight; if (mode != 'menu' && mode != 'end') cam.clearViewOffset(); else if (w > 760 || (w > h && h <= 480)) cam.setViewOffset(w, h, -w * (w > 760 ? .2 : .3), 0, w, h); else cam.setViewOffset(w, h, 0, h * .43, w, h); cam.updateProjectionMatrix(); }
const ro = new ResizeObserver(fit); ro.observe($('stage'));

// ---- the planes. They look different and fly the same.
const models = {}, loader = new GLTFLoader();
const load = id => models[id] ??= loader.loadAsync(`planes/models/${id}.glb`, e => { $('load').textContent = `Loading the plane… ${Math.round(e.loaded / 1024)} KB`; }).catch(e => { delete models[id]; throw e; });
let chosen = Math.max(0, PLANES.findIndex(p => p.id == localStorage.getItem('tar-plane'))), shownPlane = chosen;
$('plane-name').textContent = PLANES[chosen].name;
const P = new Flight(), plane = new PlaneView(await load(PLANES[chosen].id)); S.add(plane.obj);
async function choose(step) {
  const i = chosen = (chosen + step + PLANES.length) % PLANES.length, {id, name} = PLANES[i];
  $('plane-name').textContent = name; $('play').disabled = $('learn').disabled = true; $('load').hidden = false; $('load').textContent = 'Loading the plane…';
  try {
    const gltf = await load(id); if (i != chosen) return; // another one was picked meanwhile
    plane.setModel(gltf); shownPlane = i; localStorage.setItem('tar-plane', id); $('load').hidden = true;
  } catch { if (i != chosen) return; chosen = shownPlane; $('plane-name').textContent = PLANES[chosen].name; $('load').textContent = `The ${name} could not be loaded. Try again.`; }
  $('play').disabled = $('learn').disabled = false;
}
$('plane-prev').addEventListener('click', () => choose(-1)); $('plane-next').addEventListener('click', () => choose(1));

// ---- input state
fit(); const keys = new Set(), stick = {id: null, x: 0, y: 0, ox: 0, oy: 0}; let boostHeld = false;
let invert = store.get('invert', false), best = store.get('best-score', null), balls = 0, bonus = 0, combo = 0, trained = store.get('trained', false);
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
function say(text, kind = '') { const d = $('say'); d.textContent = text; d.className = ''; void d.offsetWidth; d.className = 'on ' + kind; }
function screen(id) { for (const s of ['menu', 'pause', 'end']) $(s).hidden = s != id; frameMenu(); $('hud').hidden = $('touch').hidden = mode == 'menu' || mode == 'end'; }
function place() { P.reset(0, 9, -30, 0); next = 0; time = pen = tricks = clean = balls = bonus = combo = 0; meter = BOOST.start; lock = -1; queued = null; slow = 1; line.reset(); gates.forEach(g => { g.done = g.knock = 0; g.pylons.forEach(p => { p.hit = false; p.wob = 0; }); }); snap(); hud(); }
function release() { keys.clear(); boostHeld = false; stick.id = null; stick.x = stick.y = 0; $('knob').style.transform = ''; $('base').classList.remove('on'); }
// A running start: the countdown is flown, and ends where the race begins.
function start(p = practice) { practice = p; course(p ? 'practice' : 'race'); startSound(); release(); place(); mode = 'count'; count = RUN_IN;
  P.reset(0, 9, P.z - RUN_IN * TUNE.cruise, 0); snap(); $('big').textContent = RUN_IN; sfx.beep(0); screen(''); }
function menu() { bestLine(); practice = false; course('race'); place(); mode = 'menu'; screen('menu'); engine(0, false); }
function pause(on) { if (on && (mode == 'race' || mode == 'count')) { resume = mode; mode = 'pause'; release(); engine(0, false); screen('pause'); $('go-on').focus(); } else if (!on && mode == 'pause') { mode = resume; screen(''); document.activeElement?.blur(); } }
const points = () => balls * SCORING.ballPoints + bonus * SCORING.streakPoints, num = n => n.toLocaleString('en-US');
function finish() {
  if (practice) { mode = 'end'; engine(0, false); sfx.done(); store.set('trained', trained = true); $('medal').hidden = true; $('e-title').textContent = "You're ready to race"; $('e-time').textContent = '';
    $('e-list').innerHTML = `<p>In a race the clock runs, and mistakes cost seconds. Loop and roll signs fill half your boost.</p>`; $('again').textContent = 'Start race'; screen('end'); $('again').focus(); return; }
  $('again').textContent = 'Race again';
  const t = time + pen, timeBonus = Math.round(Math.max(0, SCORING.par - t) * SCORING.timePoints), total = timeBonus + points(), m = total >= medals.gold ? 'gold' : total >= medals.silver ? 'silver' : total >= medals.bronze ? 'bronze' : '', rec = best === null || total > best;
  if (rec) { best = total; store.set('best-score', total); } mode = 'end'; engine(0, false); sfx.done(); for (let i = 0; i < 50; i++) burst(P.x, P.y + 2, P.z, 1);
  $('e-time').textContent = `${num(total)} pts`; $('e-title').textContent = m ? `${m[0].toUpperCase() + m.slice(1)} medal!` : 'Course complete'; $('medal').className = m; $('medal').hidden = !m;
  $('e-list').innerHTML = [['Time, with penalties', fmt(t)], ['Time bonus', num(timeBonus)], [`Balls (${balls})`, num(balls * SCORING.ballPoints)], ['Streak bonus', num(bonus * SCORING.streakPoints)], ['Penalties', pen ? `+${pen} s` : 'None'], ['Clean gates', `${clean} of ${gates.length}`], ['Clean tricks', tricks], ['Best score', num(best) + (rec ? ' (new)' : '')]].map(a => `<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join('');
  screen('end'); $('again').focus();
}
function burst(x, y, z, n = 26) { const c = [RED, YELLOW, CREAM, GREEN, 0x3f7be8], q = P.speed * 1.05; for (let i = 0; i < n; i++) confetti.add(x, y, z, Math.sin(P.h) * q + (Math.random() - .5) * 16, Math.random() * 11, Math.cos(P.h) * q + (Math.random() - .5) * 16, .9 + Math.random() * .6, .6 + Math.random() * .5, c[i % 5]); }
// ---- tricks. One per gate: after a trick the trick button stays locked until you clear another gate.
// At a loop or roll sign you can press early, and the trick starts by itself at the right spot.
function zone(g = gates[next]) { // where the plane is relative to a trick obstacle
  if (!g?.trick || P.trick) return ''; const q = local(g), from = g.t == 'loop' ? -2 : -POLE / 2 - 1, to = g.t == 'loop' ? 5 : -POLE / 2 + 9;
  if (q.f < from - 34 || q.f > to) return ''; const ok = g.t == 'loop' ? Math.abs(q.r) < HALF && P.y < g.y - 4 : Math.hypot(q.r, P.y - g.y) < 11; return !ok ? 'off' : q.f < from ? 'early' : 'now';
}
function can(kind) { const g = gates[next]; if (mode != 'race' || P.trick || !g) return false; return g.trick ? g.trick == kind && /early|now/.test(zone()) && !queued : lock != next && !practice; }
function trick(kind, dir = 0) {
  if (!can(kind)) { if (mode == 'race' && !P.trick && !queued) say(practice || gates[next].trick ? gates[next].trick == kind ? 'Closer first' : 'Not here' : 'Clear a gate first', 'note'); return; }
  if (gates[next].trick) queued = {kind, dir}; else { lock = next; P.start(kind, dir || 1); sfx.trick(); }
}
function fire() { // starts a queued trick once the plane reaches the obstacle
  if (!queued) return; const g = gates[next], z = zone(g); if (z == 'early') return; const q = queued; queued = null; if (z != 'now') return;
  const over = local(g).r > 0 ? -1 : 1; P.start(q.kind, q.dir || over, g); sfx.trick();
}
function fine(s, why) { if (practice) { say(why, 'bad'); return; } pen += s; say(`${why}  +${s} s`, 'bad'); }
function retry(why) { const g = gates[next]; say(`${why}. Try again`, 'bad'); sfx.bad(); P.reset(g.x - g.fx * 85, g.trick ? g.aimY : 8, g.z - g.fz * 85, g.h); g.knock = 0; g.pylons.forEach(p => p.hit = false); line.reset(next); queued = null; snap(); }

// ---- gates
const local = g => { const dx = P.x - g.x, dz = P.z - g.z; return {f: dx * g.fx + dz * g.fz, r: dx * g.rx + dz * g.rz}; };
function why(g, at, v) { // say what went wrong, not only that it did
  if (g.trick) return g.trick == 'loop' ? 'No loop' : 'No roll'; if (v == 'wrong') return g.side > 0 ? 'Pass on the right' : g.side ? 'Pass on the left' : g.t == 'over' ? 'Go over green' : 'Go under red';
  const dy = P.y - g.aimY, dx = at.r - g.aimR; return Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'Too far right' : 'Too far left' : dy > 0 ? 'Too high' : 'Too low';
}
function judge(g, at) { // at.r: metres right of centre when crossing the gate's plane
  const a = Math.abs(at.r);
  if (g.t == 'ring') { const d = Math.hypot(at.r, P.y - g.y); return d < RING_R - 1 ? 'ok' : d < RING_R + 1.4 ? 'hit' : 'miss'; }
  if (g.side) return a > 26 ? 'miss' : at.r * g.side > 0 ? 'ok' : 'wrong';
  if (a > HALF) return 'miss';
  if (g.t == 'over') return P.y > g.y + .4 ? 'ok' : 'wrong'; if (g.t == 'under') return P.y < g.y - .4 ? 'ok' : 'wrong';
  return P.y < PYLON_H + 1 ? 'ok' : 'miss';
}
function pass() {
  const g = gates[next], at = local(g); if (P.trick?.around) return; if (at.f < (g.t == 'loop' ? 5 : g.t == 'roll' ? -POLE / 2 + 9 : 0)) return;
  const v = g.trick ? 'miss' : judge(g, at), knocked = g.knock || g.pylons.some(p => p.hit); g.done = v == 'ok' ? 1 : -1;
  if (practice && v != 'ok') return retry(v == 'hit' ? 'Aim for the middle' : why(g, at, v));
  if (v == 'ok') { if (!knocked) clean++; meter = Math.min(1, meter + (g.t == 'ring' ? FILL.ring : FILL.gate)); say(g.t == 'ring' ? 'Clean ring!' : g.t == 'finish' ? 'Finish!' : 'Clean!', 'good'); sfx.good(); burst(P.x + g.fx * 4, P.y + 1, P.z + g.fz * 4); }
  else if (v == 'hit') { fine(COST.hit, 'Clipped the ring'); P.bump(); sfx.hit(); }
  else if (v == 'wrong' && knocked) sfx.bad(); // already fined for the hit
  else { fine(COST[v], why(g, at, v)); sfx.bad(); }
  if (++next >= gates.length) finish();
}
function rounded(k) { // a loop or roll around its obstacle has just ended
  const g = gates[next]; if (!k.clean) { if (practice) return retry('You touched it'); fine(COST.miss, 'Touched it'); }
  else { clean++; tricks++; g.done = 1; meter = Math.min(1, meter + FILL.trick); say(k.kind == 'loop' ? 'Perfect loop!' : 'Perfect roll!', 'good'); sfx.done(); burst(P.x + g.fx * 5, P.y + 1, P.z + g.fz * 5, 40); }
  next++; lock = next;
}
function collide() {
  const pts = P.points();
  for (const g of gates.slice(Math.max(0, next - 1), next + 2)) {
    for (const p of g.pylons) if (!p.hit && pts.some(q => q.y < PYLON_H && Math.hypot(q.x - p.x, q.z - p.z) < 1.45 - .85 * q.y / PYLON_H + .1)) { p.hit = true; p.wob = 1; P.bump(); fine(COST.hit, 'Pylon hit'); sfx.hit(); }
    if (g.bar && !g.knock && pts.some(q => Math.abs(q.y - g.y) < .6 && Math.abs((q.x - g.x) * g.fx + (q.z - g.z) * g.fz) < .7 && Math.abs((q.x - g.x) * g.rx + (q.z - g.z) * g.rz) < HALF)) { g.knock = 1; P.bump(); fine(COST.hit, 'Bar hit'); sfx.hit(); }
  }
  for (const q of world.islands) { const d = Math.hypot(P.x - q.x, P.z - q.z); if (d < q.r) { const top = q.h * Math.sqrt(1 - (d / q.r) ** 2) + 2; if (P.y < top) { P.y += Math.min(top - P.y, .6); P.pitch = Math.max(P.pitch, .5); } } }
}
function rescue() { // strayed far away: back on the line, facing the next gate
  const g = gates[next], dx = P.x - g.x, dz = P.z - g.z; if (Math.hypot(dx, dz) < 230) return;
  P.reset(g.x - g.fx * 60, g.aimY, g.z - g.fz * 60, g.h); fine(COST.miss, 'Back on course'); snap();
}

// ---- autopilot: flies behind the menu, and tests that the course can be flown
export function pilot(follow = true) { // follow: take the swirls, not the straight way
  const g = gates[Math.min(next, gates.length - 1)], off = g.aimR, lead = clamp(-local(g).f * .35, 0, 26) + (g.t == 'roll' ? POLE / 2 : 0); let tx = g.x + g.rx * off - g.fx * lead, tz = g.z + g.rz * off - g.fz * lead;
  const ball = follow && g.swirl && line.dots.find(q => q.swirl && q.i == g.i && (q.x - g.x) * g.fx + (q.z - g.z) * g.fz > local(g).f + 9);
  if (ball) [tx, tz] = [ball.x, ball.z];
  const d = Math.hypot(tx - P.x, tz - P.z), turn = wrap(Math.atan2(tx - P.x, tz - P.z) - P.h);
  return {x: clamp(-turn * 2.6, -1, 1), y: clamp(Math.atan2(g.aimY - P.y, Math.max(d, 9)) / TUNE.climb * 1.5, -1, 1), b: false, trick: zone(g) == 'now' ? g.trick : ''};
}
function input() {
  const k = (...a) => a.some(c => keys.has(c)) ? 1 : 0; let x = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA') + stick.x, y = k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS') + stick.y;
  return {x: clamp(x, -1, 1), y: clamp(invert ? -y : y, -1, 1), b: boostHeld || !!k('Space', 'ShiftLeft', 'ShiftRight')};
}

// ---- one fixed step of the game
const DT = 1 / 90, RUN_IN = 3; let puffT = 0; // RUN_IN: seconds of countdown
function step(dt, ai) {
  if (mode == 'pause') return; clock0 += dt;
  // practice is flown a little slower, and time stretches at a sign until you press the button
  slow += ((!practice || mode != 'race' ? 1 : !queued && !ai && /early|now/.test(zone()) ? .3 : .8) - slow) * Math.min(1, dt * 8); dt *= slow;
  if (mode == 'count') { const b = Math.ceil(count); count -= dt; if (count <= 0) { mode = 'race'; $('big').textContent = ''; say('Go!', 'good'); sfx.beep(1); } else if (Math.ceil(count) != b) { $('big').textContent = Math.ceil(count); sfx.beep(0); } P.step(dt, 0, 0, false); plane.update(P, dt, false); line.step(P, next); world.line.update(dt, next, clock0); }
  else {
    const flying = mode == 'race', c = flying && !ai ? input() : flying && ai == 'boost' ? {...pilot(), b: true} : mode == 'end' ? {x: .25, y: P.y < 16 ? .4 : 0, b: false} : pilot(ai != 'straight');
    const boosting = flying && c.b && meter > 0; if (boosting) meter = Math.max(0, meter - BOOST.burn * dt);
    if (c.trick) { if (flying) trick(c.trick); else P.start(c.trick, c.trick == 'roll' ? -1 : 1, gates[next]); }
    if (flying) fire();
    const done = P.step(dt, c.x, c.y, boosting); plane.update(P, dt, boosting);
    if (flying) {
      time += dt; combo = Math.max(0, combo - dt); const got = line.step(P, next, P.trick ?? done); world.line.update(dt, next, clock0); if (got.n) { balls += got.n; meter = Math.min(1, meter + got.n * FILL.ball); P.zip = Math.min(TUNE.zipMax, P.zip + got.swirl * TUNE.zip); sfx.ball(); }
      if (got.bonus) { bonus += got.bonus; combo = 1.5; if (!practice) sfx.beep(1); }
      collide(); if (done?.around) rounded(done); else pass(); if (mode == 'race') rescue();
      if (done?.clean && !done.around) { tricks++; meter = Math.min(1, meter + FILL.free); say(done.kind == 'roll' ? 'Barrel roll!' : 'Loop!', 'good'); }
    } else if (mode == 'menu') { line.step(P, next, P.trick ?? done); world.line.update(dt, next, clock0); if ((done?.around || (!P.trick?.around && local(gates[next]).f > (gates[next].trick ? 20 : 0))) && ++next >= gates.length) place(); }
    if ((puffT += dt) > .025 && (P.trick || boosting)) { puffT = 0; const h = P.h; smoke.add(P.x - Math.sin(h) * 2 * Math.cos(P.pitch + P.extraPitch), P.y - Math.sin(P.pitch + P.extraPitch) * 2, P.z - Math.cos(h) * 2 * Math.cos(P.pitch + P.extraPitch), 0, .5, 0, P.trick?.kind == 'loop' ? 1.4 : .3, .7); }
  }
  for (const g of gates) for (const p of g.pylons) if (p.wob > 0) { p.wob = Math.max(0, p.wob - dt * .7); const w = p.wob * p.wob; p.m.rotation.set(Math.sin(clock0 * 17) * .3 * w + .5 * w, 0, Math.cos(clock0 * 15) * .22 * w); p.m.scale.set(1 + .3 * w * Math.sin(clock0 * 22), 1 - .25 * w * Math.sin(clock0 * 22), 1 + .3 * w * Math.sin(clock0 * 22)); }
  smoke.step(dt); confetti.step(dt); follow(dt);
}
// ---- camera stays behind the flight path, and steps back to show loops whole
const E = new T.Vector3(), L = new T.Vector3(); let hold = null;
function goal() {
  const loop = P.trick?.kind == 'loop', rd = !loop && P.trick?.around, p = cam.aspect < 1 ? 1.12 : 1; if (loop && !hold) hold = {x: P.x, y: P.y, z: P.z}; if (!loop) hold = null;
  const q = hold ? {x: hold.x, y: hold.y + 8, z: hold.z} : rd ? {x: rd.x + rd.fx * P.trick.f, y: rd.y + 1, z: rd.z + rd.fz * P.trick.f} : P, back = (hold ? 31 : rd ? 16 : 10.5 + (P.speed - TUNE.cruise) * .12) * p, up = hold ? 1 : rd ? 5 : 3.6;
  E.set(q.x - Math.sin(P.h) * back, Math.max(2.2, q.y + up - P.pitch * 3), q.z - Math.cos(P.h) * back); L.set(q.x + Math.sin(P.h) * 9, q.y + 1.1 + P.pitch * 5, q.z + Math.cos(P.h) * 9);
}
function snap() { plane.sync(P); hold = null; goal(); eye.copy(E); look.copy(L); }
function follow(dt) {
  goal(); const a = 1 - Math.exp(-dt * (hold ? 4 : 8)); eye.addScaledVector(L.clone().sub(look), 0).lerp(E, a); look.lerp(L, 1 - Math.exp(-dt * (hold ? 5 : 11)));
  roll += ((still || P.trick ? 0 : P.sx * .13) - roll) * Math.min(1, dt * 5);
}
const v3 = new T.Vector3();
function draw() {
  cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(look); cam.rotateZ(-roll);
  const f = (cam.aspect < 1 ? 74 : 58) + (P.speed - TUNE.cruise) * .5; if (Math.abs(f - cam.fov) > .05) { cam.fov = f; cam.updateProjectionMatrix(); }
  const floor = ground(world.islands, P.x, P.z);
  shadow.position.set(P.x, floor + .12, P.z); shadow.rotation.y = P.h; const s = 1 + P.y * .025; shadow.scale.set(1.9 * s, 1, 1.7 * s); shadow.material.opacity = clamp(.4 - P.y * .008, .08, .4);
  const g = gates[Math.min(next, gates.length - 1)]; world.marker.visible = mode != 'end' && !g.trick; for (const q of gates) if (q.sign) q.sign.visible = P.trick?.around != q;
  world.marker.position.set(g.x, (g.t == 'ring' ? g.y + RING_R : g.t == 'loop' ? g.y + 4 : g.t == 'roll' ? g.y + 14 : g.bar && g.t == 'under' ? g.y + 8 : PYLON_H + (g.t == 'finish' ? 2.5 : 0)) + 3 + Math.sin(clock0 * 5) * .5, g.z); world.marker.rotation.y += .04;
  // arrow at the screen edge when the next gate is out of view
  const n = $('nav'); if (mode == 'race') { v3.set(g.x, g.aimY, g.z); const behind = v3.clone().sub(cam.position).dot(cam.getWorldDirection(new T.Vector3())) < 0; v3.project(cam); if (behind) { v3.x *= -1; v3.y *= -1; }
    const off = behind || Math.abs(v3.x) > .95 || Math.abs(v3.y) > .95; n.hidden = !off; if (off) { const m = Math.max(Math.abs(v3.x), Math.abs(v3.y)) || 1, x = v3.x / m, y = v3.y / m; n.style.left = 50 + x * 40 + '%'; n.style.top = 50 - y * 34 + '%'; n.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(x * cam.aspect, y)}rad)`; } } else n.hidden = true;
  if (mode == 'race' || mode == 'count') hud(); r.render(S, cam);
}
const TASK = {gate: 'Between the pylons', finish: 'Through the finish', ring: 'Through the ring', over: 'Over the green bar', under: 'Under the red bar', right: 'Pass on the right', left: 'Pass on the left', loop: 'Fly under the bar, then loop', roll: 'Fly beside the pole, then roll'};
const coarse = matchMedia('(any-pointer:coarse)').matches; let shown = '';
function hud() {
  const g = gates[Math.min(next, gates.length - 1)], z = zone(g), hot = !!g.trick && !queued && /early|now/.test(z), key = g.trick == 'loop' ? ['Tap Loop now!', 'Press F now!'] : ['Tap Roll now!', 'Press F now!'];
  const text = P.trick?.around ? 'Hold on!' : queued ? 'Ready…' : hot ? key[coarse ? 0 : 1] : z == 'off' ? g.t == 'loop' ? 'Lower! Get under the bar' : 'Closer to the pole' : TASK[g.t];
  if (text != shown) { shown = $('task').textContent = text; } $('task').className = hot || queued || P.trick?.around ? 'hot' : '';
  const b = $('b-trick'), label = hot ? g.trick == 'loop' ? 'Loop' : 'Roll' : 'Trick'; if (b.textContent != label) b.textContent = label; // at a sign it names the trick
  b.classList.toggle('off', !can('loop') && !can('roll')); b.classList.toggle('hot', hot);
  $('time').textContent = practice ? 'Practice' : fmt(time); $('pen').textContent = pen ? `+${pen} s` : ''; $('score').textContent = practice ? '' : `${num(points())} pts\n${combo ? `${SCORING.streak} in a row! +${SCORING.streakPoints}` : `Streak ${line.streak % SCORING.streak}/${SCORING.streak}`}`; $('gate').textContent = `Gate ${Math.min(next + 1, gates.length)} of ${gates.length}`; $('fill').style.width = meter * 100 + '%';
}

// ---- controls
// The one trick key. At a sign it does that sign's trick. Elsewhere the held arrow picks: up loops, left or right rolls.
function trickKey() {
  const g = gates[next], held = (...a) => a.some(c => keys.has(c));
  if (g?.trick) return trick(g.trick);
  const dir = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
  if (held('ArrowUp', 'KeyW')) trick('loop'); else if (dir) trick('roll', dir); else if (mode == 'race') say('Hold an arrow too', 'note');
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const racing = mode == 'race' || mode == 'count';
  if (racing && /^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (e.repeat) return; if (racing) keys.add(e.code);
  if (e.code == 'KeyF') trickKey();
  else if (e.code == 'KeyR' && mode != 'menu') start(); else if (e.code == 'Escape' || e.code == 'KeyP') pause(mode != 'pause');
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { release(); pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
const pad = $('pad'), R = 56;
pad.addEventListener('pointerdown', e => { if (stick.id !== null) return; pad.setPointerCapture(e.pointerId); const b = pad.getBoundingClientRect(); stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; const q = $('base'); q.classList.add('on'); q.style.left = e.clientX - b.left + 'px'; q.style.top = e.clientY - b.top + 'px'; });
pad.addEventListener('pointermove', e => { if (e.pointerId != stick.id) return; let x = e.clientX - stick.ox, y = e.clientY - stick.oy; const d = Math.hypot(x, y), m = d > R ? R / d : 1; x *= m; y *= m; $('knob').style.transform = `translate(${x}px,${y}px)`; const curve = v => Math.sign(v) * Math.abs(v) ** 1.3; stick.x = curve(x / R); stick.y = -curve(y / R); });
const lift = e => { if (e.pointerId != stick.id) return; stick.id = null; stick.x = stick.y = 0; $('knob').style.transform = ''; const q = $('base'); q.classList.remove('on'); q.style.left = q.style.top = ''; }; pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift);
const hold2 = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); on(); }); if (off) for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, off); };
hold2('b-boost', () => boostHeld = true, () => boostHeld = false); // The one trick button. At a sign it does that sign's trick. Elsewhere it rolls (the way the stick leans), or loops with the stick up.
hold2('b-trick', () => { const g = gates[next]; if (g?.trick) return trick(g.trick);
  if (stick.y > .5 && stick.y > Math.abs(stick.x)) trick('loop'); else trick('roll', stick.x < -.3 ? -1 : stick.x > .3 ? 1 : 0); });
document.addEventListener('contextmenu', e => { if (e.target.closest('#touch')) e.preventDefault(); });
for (const [id, p] of [['play', false], ['learn', true], ['again', false], ['restart', undefined]]) $(id).addEventListener('click', e => { e.currentTarget.blur(); start(p); });
$('b-pause').addEventListener('click', () => pause(true)); $('go-on').addEventListener('click', () => pause(false)); $('to-menu').addEventListener('click', menu); $('e-menu').addEventListener('click', menu);
$('invert').checked = invert; $('invert').addEventListener('change', e => { invert = e.target.checked; store.set('invert', invert); });
$('sound').checked = !store.get('mute', false); setMuted(!$('sound').checked); $('sound').addEventListener('change', e => { setMuted(!e.target.checked); store.set('mute', !e.target.checked); });
function bestLine() { $('m-best').textContent = best === null ? `Gold: ${num(medals.gold)} points` : `Your best: ${num(best)}. Gold: ${num(medals.gold)} points`; }

bestLine(); place(); $('load').hidden = true; $('play').disabled = $('learn').disabled = false; if (!trained) { $('learn').classList.add('go'); $('play').classList.remove('go'); } screen('menu');
window.__g = {step, draw, start, P, plane, get gates() { return gates; }, zone, can, pilot, cam, trick, r, S, T, look, eye, get s() { return {mode, time, pen, next, meter, clean, tricks, balls, bonus, streak: line.streak, best}; }, set boost(v) { boostHeld = v; }};
if (!window.__test) { let prev = performance.now(), acc = 0; r.setAnimationLoop(t => { acc += Math.min(.1, (t - prev) / 1000); prev = t; while (acc >= DT) { step(DT); acc -= DT; } engine(P.speed, mode == 'race' || mode == 'count'); draw(); }); }
