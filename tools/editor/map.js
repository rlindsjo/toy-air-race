// The map from above: the course as the plane would see it, with north being the way you start.
import {state, onChange, refresh, commit} from './state.js';
import {START} from '../../src/core/course.js';
import {HALF, POLE} from '../../src/data/items.js';
import {TUNE} from '../../src/data/physics.js';

const canvas = document.getElementById('map'), c = canvas.getContext('2d');
const view = {x: 0, z: 200, scale: .8};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// +X is the plane's left, so it is drawn to the left
export const toScreen = p => [canvas.clientWidth / 2 - (p.x - view.x) * view.scale, canvas.clientHeight / 2 - (p.z - view.z) * view.scale];
export const toWorld = (sx, sy) => ({x: view.x - (sx - canvas.clientWidth / 2) / view.scale, z: view.z - (sy - canvas.clientHeight / 2) / view.scale});
/** Others can draw on the map, and take over the pointer: {draw(c), down(at, event) -> {move(at), up()} or nothing, double(at)} */
export const layers = [];

export function fit() {
  const all = [...state.gates, {x: 0, z: -30}], xs = all.map(g => g.x), zs = all.map(g => g.z), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  view.x = (x0 + x1) / 2; view.z = (z0 + z1) / 2;
  view.scale = Math.min(canvas.clientWidth / (x1 - x0 + 140), canvas.clientHeight / (z1 - z0 + 140)); draw();
}

function line(a, b, colour, width) { c.strokeStyle = colour; c.lineWidth = width; c.beginPath(); c.moveTo(...toScreen(a)); c.lineTo(...toScreen(b)); c.stroke(); }
export function disc(p, r, colour) { c.fillStyle = colour; c.beginPath(); c.arc(...toScreen(p), r, 0, 7); c.fill(); }
const beside = (g, r, f = 0) => ({x: g.x + g.rx * r + g.fx * f, z: g.z + g.rz * r + g.fz * f});

export function draw() {
  const dpr = devicePixelRatio; canvas.width = canvas.clientWidth * dpr; canvas.height = canvas.clientHeight * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const q of state.islands) { disc(q, q.r * view.scale, '#e8d9a0'); disc(q, q.r * .8 * view.scale, '#67b96b'); }
  disc({x: 0, z: -30}, 6, '#12305c'); c.fillStyle = '#12305c'; c.font = '12px system-ui'; const [sx, sy] = toScreen({x: 0, z: -30}); c.fillText('Start', sx + 9, sy + 4);

  // the line the balls follow; red where it bends more tightly than the plane can turn
  const path = [START, ...state.dots], tight = TUNE.cruise / TUNE.turn;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], n = path[i + 1];
    let radius = Infinity;
    if (n && !b.trick && !a.trick && !n.trick) { const u = Math.hypot(b.x - a.x, b.z - a.z), v = Math.hypot(n.x - b.x, n.z - b.z), w = Math.hypot(n.x - a.x, n.z - a.z), area = Math.abs((b.x - a.x) * (n.z - a.z) - (b.z - a.z) * (n.x - a.x)); if (area > 1e-6) radius = u * v * w / (2 * area); }
    line(a, b, radius < tight ? '#c0261c' : 'rgba(255,255,255,.8)', radius < tight ? 3 : 1.5);
  }
  for (const d of state.dots) disc(d, clamp(view.scale * 1.2, 1.5, 4), d.trick ? '#ff5fa2' : '#ffc21c');

  state.gates.forEach((g, i) => {
    const on = i == state.sel;
    if (on) { c.strokeStyle = '#12305c'; c.lineWidth = 2; c.beginPath(); c.arc(...toScreen(g), Math.max(14, (HALF + 4) * view.scale), 0, 7); c.stroke(); }
    if (g.item.bar) line(beside(g, -HALF), beside(g, HALF), g.t == 'over' ? '#2d9150' : '#d8362a', 4);
    if (g.item.ring) line(beside(g, -g.item.ring), beside(g, g.item.ring), '#d8362a', 4);
    if (g.item.pole) line(beside(g, 0, -POLE / 2), beside(g, 0, POLE / 2), '#e0408a', 5);
    for (const r of g.item.pylons ?? []) disc(beside(g, r), Math.max(3, 1.6 * view.scale), '#d8362a');
    line(g, beside(g, 0, 9), '#12305c', 2);
    const [x, y] = toScreen(beside(g, HALF + 5)); c.fillStyle = '#12305c'; c.font = `${on ? 'bold ' : ''}12px system-ui`; c.fillText(`${i + 1} ${g.t}`, x + 3, y + 4);
  });
  for (const l of layers) l.draw?.(c);
}
onChange(draw); new ResizeObserver(() => state.track && draw()).observe(canvas);

// Gate i is placed by the turn and distance from the one before, so the ones after it come along.
function moveGate(i, to) {
  const from = state.gates[i - 1] ?? {x: 0, z: 0, h: 0}, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const turn = 2 * wrap(Math.atan2(to.x - from.x, to.z - from.z) - from.h), g = state.track.gates[i];
  g.a = Math.round(clamp(-turn * 180 / Math.PI, -90, 90)); g.d = Math.round(clamp(Math.hypot(to.x - from.x, to.z - from.z), 40, 180)); refresh();
}

let drag = null;
const at = e => { const b = canvas.getBoundingClientRect(), sx = e.clientX - b.left, sy = e.clientY - b.top; return {...toWorld(sx, sy), sx, sy}; };
export const near = (p, q, px = 12) => { const [x, y] = toScreen(q); return Math.hypot(x - p.sx, y - p.sy) < px; };
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); const p = at(e);
  for (const l of layers) if ((drag = l.down?.(p, e))) return;
  const i = state.gates.findIndex(g => near(p, g, Math.max(14, HALF * view.scale)));
  if (i >= 0) { state.sel = i; refresh(); const g = state.gates[i], off = {x: g.x - p.x, z: g.z - p.z}; drag = {moved: false, move(q) { if (!this.moved && Math.hypot(q.sx - p.sx, q.sy - p.sy) < 4) return; this.moved = true; moveGate(i, {x: q.x + off.x, z: q.z + off.z}); }, up: commit}; return; }
  drag = {move(q) { view.x += p.x - q.x; view.z += p.z - q.z; draw(); }};
});
canvas.addEventListener('pointermove', e => drag?.move(at(e)));
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag?.up?.(); drag = null; });
canvas.addEventListener('dblclick', e => { const p = at(e); for (const l of layers) if (l.double?.(p)) return; });
canvas.addEventListener('wheel', e => {
  e.preventDefault(); const p = at(e); view.scale = clamp(view.scale * Math.exp(-e.deltaY * .0015), .15, 8);
  const q = at(e); view.x += p.x - q.x; view.z += p.z - q.z; draw();
}, {passive: false});
