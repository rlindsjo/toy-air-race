// The "ball line" part of the editor: drag its points, draw it freehand, smooth it.
import {state, onChange, change, refresh, commit} from './state.js';
import * as map from './map.js';
import * as side from './profile.js';
import {ends, place, measure, tidy, pointsOf, smooth, fromStroke} from './shape.js';

const $ = i => document.getElementById(i);
$('extra').insertAdjacentHTML('beforeend', `<h2>Ball line to this gate</h2>
  <div class="row"><button id="draw">Draw</button><button id="smooth">Smooth</button><button id="straight">Straight</button></div>
  <div class="row"><button id="smooth-all">Smooth all stretches</button></div>
  <p class="hint">Draw: drag a rough line on the map from the last gate to this one. Or drag the white points; double-click to add or remove one. Drag them up and down in the side view. Red on the map means a bend too tight to follow.</p>`);

let drawing = false, stroke = [];
const setDrawing = on => { drawing = on; stroke = []; $('draw').textContent = on ? 'Drawing… (Esc)' : 'Draw'; $('map').classList.toggle('draw', on); map.draw(); };
const gate = () => state.track.gates[state.sel], stretch = () => ends(state.gates, state.sel);
/** Writes a stretch's points; a hand-shaped line replaces the swirl. */
function set(g, points) { if (points.length) { g.via = points; delete g.swirl; } else delete g.via; }

$('draw').addEventListener('click', () => setDrawing(!drawing));
addEventListener('keydown', e => { if (e.code == 'Escape') setDrawing(false); });
$('smooth').addEventListener('click', () => change(() => set(gate(), smooth(pointsOf(gate())))));
$('straight').addEventListener('click', () => change(() => { delete gate().via; delete gate().swirl; }));
$('smooth-all').addEventListener('click', () => change(t => { for (const g of t.gates) if (g.via) g.via = smooth(g.via); }));
onChange(() => { $('smooth').disabled = !pointsOf(gate()).length; });

const hit = p => pointsOf(gate()).findIndex(q => map.near(p, place(stretch(), q), 9));
map.layers.push({
  draw(c) {
    for (const q of pointsOf(gate())) { const [x, y] = map.toScreen(place(stretch(), q)); c.fillStyle = '#fff'; c.strokeStyle = '#12305c'; c.lineWidth = 1.5; c.beginPath(); c.rect(x - 4, y - 4, 8, 8); c.fill(); c.stroke(); }
    if (stroke.length) { c.strokeStyle = '#12305c'; c.lineWidth = 2; c.beginPath(); stroke.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...map.toScreen(p))); c.stroke(); }
  },
  down(p) {
    if (drawing) {
      stroke = [p];
      return {move: q => { stroke.push(q); map.draw(); }, up: () => { const made = fromStroke(stretch(), stroke, pointsOf(gate())); setDrawing(false); if (made) change(() => set(gate(), made)); }};
    }
    const k = hit(p); if (k < 0) return;
    const points = structuredClone(pointsOf(gate())), where = stretch();
    return {move: q => { const [t, r] = measure(where, q), moved = structuredClone(points); moved[k] = [t, r, points[k][2]]; set(gate(), tidy(moved)); refresh(); }, up: commit};
  },
  double(p) {
    const k = hit(p), points = pointsOf(gate()), [t, r] = measure(stretch(), p);
    if (k >= 0) change(() => set(gate(), points.filter((_, i) => i != k)));
    else if (t > 0 && t < 1 && Math.abs(r) < 30) change(() => set(gate(), tidy([...points, [t, r, 0]])));
    else return false;
    return true;
  },
});

// heights, in the side view
const onSide = () => pointsOf(gate()).map(q => { const p = place(stretch(), q); return {x: side.toX(side.distance(p, state.sel)), y: side.toY(p.y)}; });
side.layers.push({
  draw(c) { for (const {x, y} of onSide()) { c.fillStyle = '#fff'; c.strokeStyle = '#12305c'; c.lineWidth = 1; c.beginPath(); c.rect(x - 3, y - 3, 6, 6); c.fill(); c.stroke(); } },
  down(x, y) {
    const k = onSide().findIndex(q => Math.hypot(q.x - x, q.y - y) < 7); if (k < 0) return;
    const points = structuredClone(pointsOf(gate())), base = place(stretch(), [points[k][0], 0, 0]).y;
    return {move: (_, sy) => { const moved = structuredClone(points); moved[k][2] = Math.round((Math.min(32, Math.max(3, side.fromY(sy))) - base) * 2) / 2; set(gate(), moved); refresh(); }, up: commit};
  },
});
