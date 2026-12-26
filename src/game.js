// The screen: drawing, sound, controls and menus. The game itself is in core/.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {TRACKS, track} from './data/tracks/index.js';
import {PLANES} from './data/planes.js';
import * as rules from './core/rules.js';
import {Race, RUN_IN} from './core/race.js';
import {pilot} from './core/pilot.js';
import {ground} from './core/islands.js';
import {SCORING} from './data/scoring.js';
import {buildWorld, Bits} from './view/world.js';
import {RED, CREAM, YELLOW, GREEN, BLUE} from './view/looks.js';
import {Flight} from './core/flight.js';
import {PlaneView} from './view/plane.js';
import {TUNE} from './data/physics.js';
import {startSound, engine, sfx, setMuted, muted} from './view/sound.js';
const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('tar-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tar-' + k, JSON.stringify(v)); } catch {} }};
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- state
// the game's state is in `race`; these are only about the screen
let paused = false, look = new T.Vector3(), eye = new T.Vector3(), roll = 0, clock0 = 0;
const mode = () => paused ? 'pause' : race.phase == 'demo' ? 'menu' : race.phase;
// ---- scene
const r = new T.WebGLRenderer({antialias: true}); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = T.NeutralToneMapping; $('stage').prepend(r.domElement);
const S = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .3, 900);
S.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .55;
const sun = new T.DirectionalLight(0xfff1d6, 2.4); sun.position.set(3, 6, 2); S.add(sun, new T.HemisphereLight(0xcfeaff, 0xffe2bd, .7));
S.background = new T.Color(0x8fd4fa); S.fog = new T.Fog(0x9bdafb, 130, 520);
await document.fonts?.load('600 40px Fredoka').catch(() => {}); // the signs use it
let race, world; const built = {}, P = new Flight();
const RACES = TRACKS.filter(t => t.kind == 'race'), PRACTICE = TRACKS.find(t => t.kind == 'practice');
let picked = RACES.find(t => t.id == localStorage.getItem('tar-track')) ?? RACES[0]; // the race chosen on the menu
function course(id) {
  if (world) S.remove(world.root);
  const b = built[id] ??= (r => ({race: r, world: buildWorld(r.gates, r.balls)}))(new Race(track(id), P));
  race = b.race; world = b.world; S.add(world.root);
}
course(picked.id);
const smoke = new Bits(S, 130, new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .8}), 0, true);
const confetti = new Bits(S, 120, new T.BoxGeometry(.5, .5, .08), new T.MeshBasicMaterial(), 14, false);
for (let i = 0; i < 120; i++) confetti.m.setColorAt(i, new T.Color(CREAM));
const shadow = new T.Mesh(new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: 0x06335c, transparent: true, opacity: .32, depthWrite: false})); S.add(shadow);
function fit() { const w = $('stage').clientWidth, h = $('stage').clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 74 : 58; frameMenu(); }
// on the menu and result screens, slide the view so the plane sits beside the card
function frameMenu() { const w = $('stage').clientWidth, h = $('stage').clientHeight; if (mode() != 'menu' && mode() != 'end') cam.clearViewOffset(); else if (w > 760 || (w > h && h <= 480)) cam.setViewOffset(w, h, -w * (w > 760 ? .2 : .3), 0, w, h); else cam.setViewOffset(w, h, 0, h * .43, w, h); cam.updateProjectionMatrix(); }
const ro = new ResizeObserver(fit); ro.observe($('stage'));

// ---- the planes. They look different and fly the same.
const models = {}, loader = new GLTFLoader();
const load = id => models[id] ??= loader.loadAsync(`planes/models/${id}.glb`, e => { $('load').textContent = `Loading the plane… ${Math.round(e.loaded / 1024)} KB`; }).catch(e => { delete models[id]; throw e; });
let chosen = Math.max(0, PLANES.findIndex(p => p.id == localStorage.getItem('tar-plane'))), shownPlane = chosen;
$('plane-name').textContent = PLANES[chosen].name;
const plane = new PlaneView(await load(PLANES[chosen].id)); S.add(plane.obj);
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
const bestKey = t => t == RACES[0] ? 'best-score' : `best-score-${t.id}`; // each race track keeps its own best
let invert = store.get('invert', false), best = store.get(bestKey(picked), null), combo = 0, trained = store.get('trained', false);
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
function say(text, kind = '') { const d = $('say'); d.textContent = text; d.className = ''; void d.offsetWidth; d.className = 'on ' + kind; }
function screen(id) { for (const s of ['menu', 'pause', 'end']) $(s).hidden = s != id; frameMenu(); $('hud').hidden = $('touch').hidden = mode() == 'menu' || mode() == 'end'; }
function release() { keys.clear(); boostHeld = false; stick.id = null; stick.x = stick.y = 0; $('knob').style.transform = ''; $('base').classList.remove('on'); }
function start(id = race.track.id) { paused = false; course(id); startSound(); release(); race.start(); react(); screen(''); }
function menu() { paused = false; bestLine(); course(picked.id); race.demo(); react(); screen('menu'); engine(0, false); }
function pause(on) {
  if (on && (mode() == 'race' || mode() == 'count')) { paused = true; release(); engine(0, false); screen('pause'); $('go-on').focus(); }
  else if (!on && paused) { paused = false; screen(''); document.activeElement?.blur(); }
}
const num = n => n.toLocaleString('en-US');
function finish() {
  engine(0, false); sfx.done();
  if (race.practice) { store.set('trained', trained = true); $('medal').hidden = true; $('e-title').textContent = "You're ready to race"; $('e-time').textContent = '';
    $('e-list').innerHTML = `<p>In a race the clock runs, and mistakes cost seconds. Loop and roll signs fill half your boost.</p>`; $('again').textContent = 'Start race'; screen('end'); $('again').focus(); return; }
  $('again').textContent = 'Race again';
  const res = race.result(), rec = best === null || res.total > best, m = res.medal;
  if (rec) { best = res.total; store.set(bestKey(race.track), best); } for (let i = 0; i < 50; i++) burst(P.x, P.y + 2, P.z, 1);
  $('e-time').textContent = `${num(res.total)} pts`; $('e-title').textContent = m ? `${m[0].toUpperCase() + m.slice(1)} medal!` : 'Course complete'; $('medal').className = m; $('medal').hidden = !m;
  $('e-list').innerHTML = [['Time, with penalties', fmt(res.time)], ['Time bonus', num(res.timeBonus)], [`Balls (${res.balls})`, num(res.ballPoints)], ['Streak bonus', num(res.streakPoints)], ['Penalties', res.penalty ? `+${res.penalty} s` : 'None'], ['Clean gates', `${res.clean} of ${res.gates}`], ['Clean tricks', res.tricks], ['Best score', num(best) + (rec ? ' (new)' : '')]].map(a => `<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join('');
  screen('end'); $('again').focus();
}
function burst(x, y, z, n = 26) { const c = [RED, YELLOW, CREAM, GREEN, BLUE], q = P.speed * 1.05; for (let i = 0; i < n; i++) confetti.add(x, y, z, Math.sin(P.h) * q + (Math.random() - .5) * 16, Math.random() * 11, Math.cos(P.h) * q + (Math.random() - .5) * 16, .9 + Math.random() * .6, .6 + Math.random() * .5, c[i % 5]); }
// ---- what happened in the game, shown and heard
function react() {
  for (const e of race.events.splice(0)) {
    const g = e.gate;
    switch (e.type) {
      case 'placed': combo = 0; world.reset(); snap(); hud(); break;
      case 'moved': snap(); break;
      case 'count': $('big').textContent = e.n; sfx.beep(0); break;
      case 'go': $('big').textContent = ''; say('Go!', 'good'); sfx.beep(1); break;
      case 'trick': sfx.trick(); break;
      case 'refused': say(e.text, 'note'); break;
      case 'mistake': say(e.text, 'bad'); break;
      case 'penalty': say(`${e.text}  +${e.seconds} s`, 'bad'); break;
      case 'retry': say(`${e.text}. Try again`, 'bad'); sfx.bad(); break;
      case 'wrong': sfx.bad(); break;
      case 'hit': sfx.hit(); if (e.pylon) world.wobble(e.pylon); break;
      case 'cleared': say(g.item.cheer, 'good'); sfx.good(); burst(P.x + g.fx * 4, P.y + 1, P.z + g.fz * 4); break;
      case 'rounded': say(e.kind == 'loop' ? 'Perfect loop!' : 'Perfect roll!', 'good'); sfx.done(); burst(P.x + g.fx * 5, P.y + 1, P.z + g.fz * 5, 40); break;
      case 'flourish': say(e.kind == 'roll' ? 'Barrel roll!' : 'Loop!', 'good'); break;
      case 'balls': sfx.ball(); break;
      case 'streak': combo = 1.5; if (!race.practice) sfx.beep(1); break;
      case 'finish': finish(); break;
    }
  }
}
const trick = (kind, dir) => { race.trick(kind, dir); react(); };

function input() {
  const k = (...a) => a.some(c => keys.has(c)) ? 1 : 0; let x = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA') + stick.x, y = k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS') + stick.y;
  return {x: clamp(x, -1, 1), y: clamp(invert ? -y : y, -1, 1), boost: boostHeld || !!k('Space', 'ShiftLeft', 'ShiftRight')};
}

// ---- one fixed step of the game
const DT = 1 / 90; let puffT = 0;
function step(dt, ai) { // ai: for tests, lets the autopilot race. true, 'boost' or 'straight'
  if (paused) return; clock0 += dt;
  const c = race.phase != 'race' ? undefined : !ai ? {...input(), manual: true} : {...pilot(race, ai != 'straight'), boost: ai == 'boost'};
  dt = race.step(dt, c); combo = Math.max(0, combo - dt);
  plane.update(P, dt, race.boosting);
  if (race.phase != 'end') world.line.update(dt, race.next, clock0);
  react();
  if (race.phase != 'count' && (puffT += dt) > .025 && (P.trick || race.boosting)) { puffT = 0; const h = P.h; smoke.add(P.x - Math.sin(h) * 2 * Math.cos(P.pitch + P.extraPitch), P.y - Math.sin(P.pitch + P.extraPitch) * 2, P.z - Math.cos(h) * 2 * Math.cos(P.pitch + P.extraPitch), 0, .5, 0, P.trick?.kind == 'loop' ? 1.4 : .3, .7); }
  world.update(dt, clock0); smoke.step(dt); confetti.step(dt); follow(dt);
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
  const floor = ground(race.islands, P.x, P.z), gates = race.gates, next = race.next;
  shadow.position.set(P.x, floor + .12, P.z); shadow.rotation.y = P.h; const s = 1 + P.y * .025; shadow.scale.set(1.9 * s, 1, 1.7 * s); shadow.material.opacity = clamp(.4 - P.y * .008, .08, .4);
  const g = gates[Math.min(next, gates.length - 1)]; world.marker.visible = mode() != 'end' && !g.trick; world.hideSign(P.trick?.around);
  world.marker.position.set(g.x, world.markerAt(g) + 3 + Math.sin(clock0 * 5) * .5, g.z); world.marker.rotation.y += .04;
  // arrow at the screen edge when the next gate is out of view
  const n = $('nav'); if (mode() == 'race') { v3.set(g.x, g.aimY, g.z); const behind = v3.clone().sub(cam.position).dot(cam.getWorldDirection(new T.Vector3())) < 0; v3.project(cam); if (behind) { v3.x *= -1; v3.y *= -1; }
    const off = behind || Math.abs(v3.x) > .95 || Math.abs(v3.y) > .95; n.hidden = !off; if (off) { const m = Math.max(Math.abs(v3.x), Math.abs(v3.y)) || 1, x = v3.x / m, y = v3.y / m; n.style.left = 50 + x * 40 + '%'; n.style.top = 50 - y * 34 + '%'; n.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(x * cam.aspect, y)}rad)`; } } else n.hidden = true;
  if (mode() == 'race' || mode() == 'count') hud(); r.render(S, cam);
}
const coarse = matchMedia('(any-pointer:coarse)').matches; let shown = '';
function hud() {
  const {gates, next, queued, pen, practice} = race, g = gates[Math.min(next, gates.length - 1)], z = race.zone(g), hot = !!g.trick && !queued && /early|now/.test(z), key = g.trick == 'loop' ? ['Tap Loop now!', 'Press F now!'] : ['Tap Roll now!', 'Press F now!'];
  const text = P.trick?.around ? 'Hold on!' : queued ? 'Ready…' : hot ? key[coarse ? 0 : 1] : z == 'off' ? g.t == 'loop' ? 'Lower! Get under the bar' : 'Closer to the pole' : g.item.task;
  if (text != shown) { shown = $('task').textContent = text; } $('task').className = hot || queued || P.trick?.around ? 'hot' : '';
  const b = $('b-trick'), label = hot ? g.trick == 'loop' ? 'Loop' : 'Roll' : 'Trick'; if (b.textContent != label) b.textContent = label; // at a sign it names the trick
  b.classList.toggle('off', !race.can('loop') && !race.can('roll')); b.classList.toggle('hot', hot);
  $('time').textContent = practice ? 'Practice' : fmt(race.time); $('pen').textContent = pen ? `+${pen} s` : ''; $('score').textContent = practice ? '' : `${num(race.points())} pts\n${combo ? `${SCORING.streak} in a row! +${SCORING.streakPoints}` : `Streak ${race.balls.streak % SCORING.streak}/${SCORING.streak}`}`; $('gate').textContent = `Gate ${Math.min(next + 1, gates.length)} of ${gates.length}`; $('fill').style.width = race.meter * 100 + '%';
}

// ---- controls
// The one trick key. At a sign it does that sign's trick. Elsewhere the held arrow picks: up loops, left or right rolls.
function trickKey() {
  const g = race.gates[race.next], held = (...a) => a.some(c => keys.has(c));
  if (g?.trick) return trick(g.trick);
  const dir = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
  if (held('ArrowUp', 'KeyW')) trick('loop'); else if (dir) trick('roll', dir); else if (mode() == 'race') say('Hold an arrow too', 'note');
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const racing = mode() == 'race' || mode() == 'count';
  if (racing && /^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (e.repeat) return; if (racing) keys.add(e.code);
  if (e.code == 'KeyF') trickKey();
  else if (e.code == 'KeyR' && mode() != 'menu') start(); else if (e.code == 'Escape' || e.code == 'KeyP') pause(!paused);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { release(); pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
const pad = $('pad'), R = 56;
pad.addEventListener('pointerdown', e => { if (stick.id !== null) return; pad.setPointerCapture(e.pointerId); const b = pad.getBoundingClientRect(); stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; const q = $('base'); q.classList.add('on'); q.style.left = e.clientX - b.left + 'px'; q.style.top = e.clientY - b.top + 'px'; });
pad.addEventListener('pointermove', e => { if (e.pointerId != stick.id) return; let x = e.clientX - stick.ox, y = e.clientY - stick.oy; const d = Math.hypot(x, y), m = d > R ? R / d : 1; x *= m; y *= m; $('knob').style.transform = `translate(${x}px,${y}px)`; const curve = v => Math.sign(v) * Math.abs(v) ** 1.3; stick.x = curve(x / R); stick.y = -curve(y / R); });
const lift = e => { if (e.pointerId != stick.id) return; stick.id = null; stick.x = stick.y = 0; $('knob').style.transform = ''; const q = $('base'); q.classList.remove('on'); q.style.left = q.style.top = ''; }; pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift);
const hold2 = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); on(); }); if (off) for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, off); };
hold2('b-boost', () => boostHeld = true, () => boostHeld = false); // The one trick button. At a sign it does that sign's trick. Elsewhere it rolls (the way the stick leans), or loops with the stick up.
hold2('b-trick', () => { const g = race.gates[race.next]; if (g?.trick) return trick(g.trick);
  if (stick.y > .5 && stick.y > Math.abs(stick.x)) trick('loop'); else trick('roll', stick.x < -.3 ? -1 : stick.x > .3 ? 1 : 0); });
document.addEventListener('contextmenu', e => { if (e.target.closest('#touch')) e.preventDefault(); });
for (const [id, t] of [['play', () => picked.id], ['learn', () => PRACTICE.id], ['again', () => picked.id], ['restart', () => race.track.id]]) $(id).addEventListener('click', e => { e.currentTarget.blur(); start(t()); });
$('b-pause').addEventListener('click', () => pause(true)); $('go-on').addEventListener('click', () => pause(false)); $('to-menu').addEventListener('click', menu); $('e-menu').addEventListener('click', menu);
$('invert').checked = invert; $('invert').addEventListener('change', e => { invert = e.target.checked; store.set('invert', invert); });
$('sound').checked = !store.get('mute', false); setMuted(!$('sound').checked); $('sound').addEventListener('change', e => { setMuted(!e.target.checked); store.set('mute', !e.target.checked); });
function bestLine() { const gold = `Gold: ${num(picked.medals.gold)} points`; $('m-best').textContent = best === null ? gold : `Your best: ${num(best)}. ${gold}`; }
// the track picker shows only when there is more than one race to pick from
function pickTrack(step) {
  picked = RACES[(RACES.indexOf(picked) + step + RACES.length) % RACES.length]; localStorage.setItem('tar-track', picked.id);
  best = store.get(bestKey(picked), null); $('track-name').textContent = picked.name; menu();
}
$('track-pick').hidden = RACES.length < 2; $('track-name').textContent = picked.name;
$('track-prev').addEventListener('click', () => pickTrack(-1)); $('track-next').addEventListener('click', () => pickTrack(1));

bestLine(); react(); snap(); $('load').hidden = true; $('play').disabled = $('learn').disabled = false; if (!trained) { $('learn').classList.add('go'); $('play').classList.remove('go'); } screen('menu');
// for the tests
window.__g = {step, draw, start: practice => start(practice ? PRACTICE.id : picked.id), P, plane, get gates() { return race.gates; }, zone: () => race.zone(), can: k => race.can(k), cam, trick, r, S, T, look, eye,
  get s() { const {next, time, pen, meter, clean, tricks, collected: balls, bonus} = race; return {mode: mode(), time, pen, next, meter, clean, tricks, balls, bonus, streak: race.balls.streak, best}; }, set boost(v) { boostHeld = v; }};
if (!window.__test) { let prev = performance.now(), acc = 0; r.setAnimationLoop(t => { acc += Math.min(.1, (t - prev) / 1000); prev = t; while (acc >= DT) { step(DT); acc -= DT; } engine(P.speed, mode() == 'race' || mode() == 'count'); draw(); }); }
