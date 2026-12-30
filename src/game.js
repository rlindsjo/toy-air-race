// The screen: puts the drawing, sound, controls and menus together. The game itself is in core/.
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
import {ITEMS} from './data/items.js';
import {buildWorld, Bits} from './view/world.js';
import {RED, CREAM, YELLOW, GREEN, BLUE} from './view/looks.js';
import {Flight} from './core/flight.js';
import {PlaneView} from './view/plane.js';
import {chaseCamera} from './view/camera.js';
import {Spray} from './view/spray.js';
import {record, Ghost} from './core/ghost.js';
import {GhostView} from './view/ghost.js';
import {Haptics} from './view/haptics.js';
import {controls} from './view/controls.js';
import {TUNE} from './data/physics.js';
import {startSound, engine, sfx, setMuted, muted} from './view/sound.js';
import {iphoneNotice} from './view/iphone.js';
const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('tar-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tar-' + k, JSON.stringify(v)); } catch {} }};
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- state
// the game's state is in `race`; these are only about the screen
let paused = false, clock0 = 0;
const mode = () => paused ? 'pause' : race.phase == 'demo' ? 'menu' : race.phase;
// ---- scene
const r = new T.WebGLRenderer({antialias: true}); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = T.NeutralToneMapping; $('stage').prepend(r.domElement);
const S = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .3, 900);
S.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .55;
const sun = new T.DirectionalLight(0xfff1d6, 2.4); sun.position.set(3, 6, 2); S.add(sun, new T.HemisphereLight(0xcfeaff, 0xffe2bd, .7));
S.background = new T.Color(0x8fd4fa); S.fog = new T.Fog(0x9bdafb, 130, 520);
await document.fonts?.load('600 40px Fredoka').catch(() => {}); // the signs use it
let race, world; const built = {}, P = new Flight();
// index.html?draft also offers the track being made in the editor (tools/editor/)
const draft = new URLSearchParams(location.search).has('draft') ? JSON.parse(localStorage.getItem('tar-draft') ?? 'null') : null;
const RACES = [...TRACKS.filter(t => t.kind == 'race'), ...draft ? [draft] : []], PRACTICE = TRACKS.find(t => t.kind == 'practice');
let picked = draft ?? RACES.find(t => t.id == localStorage.getItem('tar-track')) ?? RACES[0]; // the race chosen on the menu
function course(id) {
  if (world) S.remove(world.root);
  const b = built[id] ??= (r => ({race: r, world: buildWorld(r.gates, r.balls)}))(new Race(id == draft?.id ? draft : track(id), P));
  race = b.race; world = b.world; S.add(world.root);
}
course(picked.id);
const smoke = new Bits(S, 130, new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .8}), 0, true);
const confetti = new Bits(S, 120, new T.BoxGeometry(.5, .5, .08), new T.MeshBasicMaterial(), 14, false);
for (let i = 0; i < 120; i++) confetti.m.setColorAt(i, new T.Color(CREAM));
const spray = new Spray(S), haptics = new Haptics(window.Capacitor?.Plugins?.Haptics);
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

// ---- what the player has chosen
const chase = chaseCamera(cam, P, still), snap = () => { plane.sync(P); chase.snap(); };
fit();
let easy = store.get('easy', false);
const REMADE = {circus: 2, aerobatics: 2, marathon: 2}; // raise a track's number when it changes, so old best scores are dropped
const bestKey = t => (t.id == 'race' ? 'best-score' : `best-score-${t.id}`) + (REMADE[t.id] ? `-v${REMADE[t.id]}` : '') + (easy ? '-easy' : ''); // each track keeps its own best, and Easy mode another
let invert = store.get('invert', false), best = store.get(bestKey(picked), null), combo = 0, trained = store.get('trained', false);
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
function say(text, kind = '') { const d = $('say'); d.textContent = text; d.className = ''; void d.offsetWidth; d.className = 'on ' + kind; }
function screen(id) { for (const s of ['menu', 'pause', 'end']) $(s).hidden = s != id; frameMenu(); $('hud').hidden = $('touch').hidden = mode() == 'menu' || mode() == 'end'; }

// ---- the ghost: a good flight, shown just ahead of you to follow
let haunt = store.get('ghost', false), ghost = null, ghostModel = null; const flights = {}, ghostView = new GhostView(S);
function raise() { // gets the ghost ready for this race, if it is wanted
  ghost = null; ghostView.hide(); if (!haunt) return;
  ghost = new Ghost(flights[race.track.id] ??= record(race.track));
  const id = PLANES[shownPlane].id;
  if (ghostModel != id) { ghostModel = id; loader.loadAsync(`planes/models/${id}.glb`).then(g => ghostView.setModel(g)).catch(() => { ghostModel = null; }); }
}
function start(id = race.track.id) { paused = false; course(id); startSound(); pad.release(); race.easy = easy; raise(); best = store.get(bestKey(race.track.kind == 'race' ? race.track : picked), null); race.start(); react(); screen(''); }
function menu() { paused = false; ghost = null; ghostView.hide(); bestLine(); course(picked.id); race.demo(); react(); screen('menu'); rows.get(picked)?.scrollIntoView({block: 'nearest'}); engine(0, false); }
function pause(on) {
  if (on && (mode() == 'race' || mode() == 'count')) { paused = true; pad.release(); engine(0, false); screen('pause'); $('go-on').focus(); }
  else if (!on && paused) { paused = false; screen(''); document.activeElement?.blur(); }
}
const num = n => n.toLocaleString('en-US');
function finish() {
  engine(0, false); sfx.done();
  if (race.practice) { store.set('trained', trained = true); $('medal').hidden = true; $('e-title').textContent = "You're ready to race"; $('e-time').textContent = '';
    $('e-list').innerHTML = `<p>In a race the clock runs, and mistakes cost seconds. Pink trick signs fill half your boost.</p>`; $('again').textContent = 'Start race'; screen('end'); $('again').focus(); return; }
  $('again').textContent = 'Race again';
  const res = race.result(), rec = best === null || res.total > best, m = res.medal;
  if (rec) { best = res.total; store.set(bestKey(race.track), best); } for (let i = 0; i < 50; i++) burst(P.x, P.y + 2, P.z, 1);
  $('e-time').textContent = `${num(res.total)} pts`; $('e-title').textContent = m ? `${m[0].toUpperCase() + m.slice(1)} medal!` : 'Course complete'; $('medal').className = m; $('medal').hidden = !m;
  $('e-list').innerHTML = [['Time, with penalties', fmt(res.time)], ['Time bonus', num(res.timeBonus)], [`Balls (${res.balls})`, num(res.ballPoints)], ['Streak bonus', num(res.streakPoints)], ['Penalties', res.penalty ? `+${res.penalty} s` : 'None'], ['Clean gates', `${res.clean} of ${res.gates}`], ['Clean tricks', res.tricks], ...race.easy ? [['Mode', 'Easy']] : [], ['Best score', num(best) + (rec ? ' (new)' : '')]].map(a => `<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join('');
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
      case 'hit': sfx.hit(); haptics.hit(); if (e.pylon) world.wobble(e.pylon); break;
      case 'cleared': say(g.item.cheer, 'good'); sfx.good(); burst(P.x + g.fx * 4, P.y + 1, P.z + g.fz * 4); break;
      case 'rounded': say(e.kind == 'loop' ? 'Perfect loop!' : 'Perfect roll!', 'good'); sfx.done(); burst(P.x + g.fx * 5, P.y + 1, P.z + g.fz * 5, 40); break;
      case 'flourish': say(e.kind == 'roll' ? 'Barrel roll!' : e.down ? 'Inverted loop!' : 'Loop!', 'good'); break;
      case 'balls': sfx.ball(); break;
      case 'streak': combo = 1.5; if (!race.practice) sfx.beep(1); break;
      case 'finish': finish(); break;
    }
  }
}
const trick = (kind, dir) => { race.trick(kind, dir); react(); };

// ---- one fixed step of the game
const DT = 1 / 90; let puffT = 0;
function step(dt, ai) { // ai: for tests, lets the autopilot race. true, 'boost' or 'straight'
  if (paused) return; clock0 += dt;
  const c = race.phase != 'race' ? undefined : !ai ? {...pad.input(), manual: true} : {...pilot(race, ai != 'straight'), boost: ai == 'boost'};
  dt = race.step(dt, c); combo = Math.max(0, combo - dt);
  plane.update(P, dt, race.boosting);
  if (ghost && (race.phase == 'count' || race.phase == 'race')) ghostView.show(ghost.ahead(P, race.next), dt); else ghostView.hide();
  if (race.phase != 'end') world.line.update(dt, race.next, clock0, race.easy ? 2 : 1);
  react();
  if (race.phase != 'count' && (puffT += dt) > .025 && (P.trick || race.boosting)) { puffT = 0; const h = P.h; smoke.add(P.x - Math.sin(h) * 2 * Math.cos(P.pitch + P.extraPitch), P.y - Math.sin(P.pitch + P.extraPitch) * 2, P.z - Math.cos(h) * 2 * Math.cos(P.pitch + P.extraPitch), 0, .5, 0, P.trick?.kind == 'loop' ? 1.4 : .3, .7); }
  world.update(dt, clock0); spray.step(dt, P, race.islands); smoke.step(dt); confetti.step(dt); chase.follow(dt);
}
const v3 = new T.Vector3();
function draw() {
  chase.aim();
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
  const {gates, next, queued, pen, practice} = race, g = gates[Math.min(next, gates.length - 1)], z = race.zone(g), hot = !!g.trick && !queued && /early|now/.test(z);
  const arrow = (g.trick == 'dive') != invert ? '↓' : '↑', stickWay = arrow == '↓' ? 'down' : 'up', name = {loop: 'Loop', dive: 'Dive', roll: 'Roll'}[g.trick];
  const key = g.trick == 'roll' ? ['Stick sideways + Roll now!', 'Press ← or → + F now!'] : [`Stick ${stickWay} + ${name} now!`, `Press ${arrow} + F now!`];
  const off = {loop: 'Lower! Get under the bar', dive: P.y > g.y + 6 ? 'Lower, closer to the bar' : 'Higher! Get over the bar', roll: 'Closer to the pole'}[g.trick];
  const text = P.trick?.around ? 'Hold on!' : queued ? 'Ready…' : hot ? key[coarse ? 0 : 1] : z == 'off' ? off : g.item.task;
  if (text != shown) { shown = $('task').textContent = text; } $('task').className = hot || queued || P.trick?.around ? 'hot' : '';
  const b = $('b-trick'), label = hot ? name : 'Trick'; if (b.textContent != label) b.textContent = label; // at a sign it names the trick
  b.classList.toggle('off', !race.can('loop') && !race.can('roll')); b.classList.toggle('hot', hot);
  $('time').textContent = practice ? 'Practice' : fmt(race.time); $('pen').textContent = pen ? `+${pen} s` : ''; $('score').textContent = practice ? '' : `${num(race.points())} pts\n${combo ? `${SCORING.streak} in a row! +${SCORING.streakPoints}` : `Streak ${race.balls.streak % SCORING.streak}/${SCORING.streak}`}`; $('gate').textContent = `Gate ${Math.min(next + 1, gates.length)} of ${gates.length}`; $('fill').style.width = race.meter * 100 + '%';
}

// ---- controls
const pad = controls({
  racing: () => mode() == 'race' || mode() == 'count', flying: () => mode() == 'race', ended: () => mode() == 'end', sign: () => race.gates[race.next]?.trick,
  trick, note: text => say(text, 'note'), restart: () => { if (mode() != 'menu') start(); }, togglePause: () => pause(!paused), pause: () => pause(true), inverted: () => invert,
});
for (const [id, t] of [['play', () => picked.id], ['learn', () => PRACTICE.id], ['again', () => picked.id], ['restart', () => race.track.id]]) $(id).addEventListener('click', e => { e.currentTarget.blur(); start(t()); });
// on touch, a click only comes from the first finger down, so act on the press: the other thumb may be steering
for (const type of ['pointerdown', 'click']) $('b-pause').addEventListener(type, () => pause(true)); $('go-on').addEventListener('click', () => pause(false)); $('to-menu').addEventListener('click', menu); $('e-menu').addEventListener('click', menu);
$('invert').checked = invert; $('invert').addEventListener('change', e => { invert = e.target.checked; store.set('invert', invert); });
$('sound').checked = !store.get('mute', false); setMuted(!$('sound').checked); $('sound').addEventListener('change', e => { setMuted(!e.target.checked); store.set('mute', !e.target.checked); });
$('vibrate-row').hidden = !haptics.available;
$('vibrate').checked = haptics.on = store.get('vibrate', true); $('vibrate').addEventListener('change', e => { haptics.on = e.target.checked; store.set('vibrate', haptics.on); });
$('easy').checked = easy;
$('easy').addEventListener('change', e => { easy = e.target.checked; store.set('easy', easy); best = store.get(bestKey(picked), null); bestLine(); });
$('ghost').checked = haunt; $('ghost').addEventListener('change', e => { haunt = e.target.checked; store.set('ghost', haunt); });
function bestLine() { const gold = `Gold: ${num(picked.medals.gold)} points`; $('m-best').textContent = best === null ? gold : `Your best: ${num(best)}. ${gold}`; markTracks(); }
// the track picker shows only when there is more than one race to pick from
// the list of races, under their sections, with how long each is and the medal won on it
const rows = new Map();
for (const section of new Set(RACES.map(t => t.section ?? 'More'))) {
  $('tracks').append(Object.assign(document.createElement('h3'), {textContent: section}));
  for (const t of RACES.filter(t => (t.section ?? 'More') == section)) {
    const tricks = t.gates.filter(g => ITEMS[g.t].trick).length, row = document.createElement('button');
    row.className = 'track'; row.dataset.id = t.id; row.append(document.createElement('b'), document.createElement('small'), document.createElement('i'));
    row.children[0].textContent = t.name; row.children[1].textContent = `${t.gates.length} gates · ${tricks ? `${tricks} trick${tricks > 1 ? 's' : ''}` : 'no tricks'}`;
    row.addEventListener('click', () => { picked = t; localStorage.setItem('tar-track', t.id); best = store.get(bestKey(t), null); menu(); });
    $('tracks').append(row); rows.set(t, row);
  }
}
const medalFor = (t, score) => score === null ? '' : ['gold', 'silver', 'bronze'].find(m => score >= t.medals[m]) ?? '';
function markTracks() {
  for (const [t, row] of rows) { const medal = medalFor(t, store.get(bestKey(t), null)); row.setAttribute('aria-pressed', t == picked); row.children[2].className = `dot ${medal}`; row.children[2].title = medal ? `${medal} medal` : ''; }
}
// how to play and the settings take the list's place while they are open
function view(id) {
  for (const v of ['help', 'settings']) { $(v).hidden = v != id; $(`b-${v}`).setAttribute('aria-pressed', v == id); }
  $('tracks').hidden = !!id;
}
for (const v of ['help', 'settings']) $(`b-${v}`).addEventListener('click', () => view($(v).hidden ? v : ''));

iphoneNotice(() => pause(true));
// only iPhones and iPads say false here, and only in the browser: started from the Home Screen it is true
$('m-install').hidden = !(!window.Capacitor && navigator.standalone === false && matchMedia('(pointer:coarse)').matches);
bestLine(); react(); snap(); $('load').hidden = true; $('play').disabled = $('learn').disabled = false; if (!trained) { $('learn').classList.add('go'); $('play').classList.remove('go'); } screen('menu');
// for the tests
// the app's splash screen stays up until there is a menu and a plane to show, and long enough to be seen
const SPLASH_MS = 1500;
requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => window.Capacitor?.Plugins?.SplashScreen?.hide({fadeOutDuration: 300}), Math.max(0, SPLASH_MS - performance.now()))));
window.__g = {step, draw, spray, ghostView, start: practice => start(practice ? PRACTICE.id : picked.id), P, plane, get gates() { return race.gates; }, zone: () => race.zone(), can: k => race.can(k), cam, trick, r, S, T, look: chase.look, eye: chase.eye,
  get s() { const {next, time, pen, meter, clean, tricks, collected: balls, bonus} = race; return {mode: mode(), time, pen, next, meter, clean, tricks, balls, bonus, streak: race.balls.streak, best}; }, set boost(v) { pad.boost = v; }};
if (!window.__test) { let prev = performance.now(), acc = 0; r.setAnimationLoop(t => { acc += Math.min(.1, (t - prev) / 1000); prev = t; while (acc >= DT) { step(DT); acc -= DT; } engine(P.speed, mode() == 'race' || mode() == 'count'); draw(); }); }
