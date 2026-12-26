// The course from the side, stretched out: how high everything is.
import {state, onChange, refresh, commit} from './state.js';

const canvas = document.getElementById('profile'), c = canvas.getContext('2d'), TOP = 36;
export const layers = []; // {draw(c), down(sx, sy) -> {move(sx, sy), up()} or nothing}
const along = () => state.gates.reduce((a, g) => [...a, a.at(-1) + g.d], [0]); // metres flown at each gate
export const toX = m => 20 + m / (along().at(-1) + 40) * (canvas.clientWidth - 40);
export const toY = h => canvas.clientHeight - 14 - h / TOP * (canvas.clientHeight - 26);
export const fromY = sy => (canvas.clientHeight - 14 - sy) / (canvas.clientHeight - 26) * TOP;
/** Metres along the course of a point on the way to gate i. */
export function distance(p, i) {
  const s = along(), a = state.gates[i - 1] ?? {x: 0, z: 0}, g = state.gates[Math.min(i, state.gates.length - 1)];
  if (i >= state.gates.length) return s.at(-1) + Math.hypot(p.x - g.x, p.z - g.z);
  const dx = g.x - a.x, dz = g.z - a.z, t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz);
  return s[i] + Math.min(1.3, Math.max(0, t)) * (s[i + 1] - s[i]);
}
const handles = () => state.gates.map((g, i) => ({g, i, x: toX(along()[i + 1]), y: toY(g.y || g.aimY)}));

export function draw() {
  const dpr = devicePixelRatio; canvas.width = canvas.clientWidth * dpr; canvas.height = canvas.clientHeight * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#6fc3ee'; c.fillRect(0, toY(0), canvas.clientWidth, 14); c.font = '11px system-ui';
  for (const d of state.dots) { c.fillStyle = d.trick ? '#ff5fa2' : '#e0a500'; c.fillRect(toX(distance(d, d.i)) - 1, toY(d.y) - 1, 3, 3); }
  for (const h of handles()) {
    c.strokeStyle = h.i == state.sel ? '#12305c' : '#b9d5ea'; c.lineWidth = 1; c.beginPath(); c.moveTo(h.x, toY(0)); c.lineTo(h.x, 8); c.stroke();
    c.fillStyle = '#12305c'; c.fillText(h.i + 1, h.x + 2, 14);
    if (h.g.y) { c.beginPath(); c.arc(h.x, h.y, 6, 0, 7); c.fillStyle = h.g.t == 'over' ? '#2d9150' : h.g.trick ? '#e0408a' : '#d8362a'; c.fill(); }
  }
  for (const l of layers) l.draw?.(c);
}
onChange(draw); new ResizeObserver(() => state.track && draw()).observe(canvas);

let drag = null;
const at = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); const [x, y] = at(e);
  for (const l of layers) if ((drag = l.down?.(x, y))) return;
  const h = handles().find(h => Math.abs(h.x - x) < 9); if (!h) return;
  state.sel = h.i; refresh();
  if (h.g.y) drag = {move: (_, sy) => { state.track.gates[h.i].y = Math.round(Math.min(30, Math.max(5, fromY(sy))) * 2) / 2; refresh(); }, up: commit};
});
canvas.addEventListener('pointermove', e => drag?.move(...at(e)));
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag?.up?.(); drag = null; });
