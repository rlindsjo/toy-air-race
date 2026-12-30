// The track editor: the toolbar and the panel beside the map.
import {state, onChange, change, load, refresh, undo, redo} from './state.js';
import {fit} from './map.js';
import './profile.js';
import './line.js';
import './timing.js';
import {trackSource} from './file.js';
import {TRACKS} from '../../src/data/tracks/index.js';
import {ITEMS} from '../../src/data/items.js';

const $ = i => document.getElementById(i);
const HEIGHT = {ring: 9, over: 9, under: 10, loop: 15, dive: 15, roll: 12}; // a sensible y when an item needs one
const blank = {id: 'new', kind: 'race', name: 'New track', medals: {gold: 3000, silver: 2500, bronze: 2000}, gates: [{t: 'gate', d: 110, a: 0}, {t: 'gate', d: 90, a: 0}, {t: 'finish', d: 90, a: 0}]};

for (const t of Object.keys(ITEMS)) $('t').add(new Option(t, t));
$('open').add(new Option('…', '')); for (const t of TRACKS) $('open').add(new Option(t.name, t.id)); $('open').add(new Option('New track', 'new'));
$('open').addEventListener('change', e => { const id = e.target.value; e.target.value = ''; if (!id) return; load(TRACKS.find(t => t.id == id) ?? blank); fit(); });

onChange(() => {
  const g = state.track.gates[state.sel];
  if (document.activeElement != $('name')) $('name').value = state.track.name;
  if (document.activeElement != $('id')) $('id').value = state.track.id;
  $('gates').replaceChildren(...state.track.gates.map((q, i) => Object.assign(document.createElement('li'), {textContent: `${i + 1}. ${q.t} — ${ITEMS[q.t].task}`, className: i == state.sel ? 'on' : '', onclick: () => { state.sel = i; refresh(); }})));
  $('t').value = g.t; $('y-row').hidden = HEIGHT[g.t] === undefined;
  for (const k of ['d', 'a', 'y', 'swirl']) if (document.activeElement != $(k)) $(k).value = g[k] ?? 0;
  $('remove').disabled = state.track.gates.length < 2;
});

$('t').addEventListener('change', e => change(t => { const g = t.gates[state.sel]; g.t = e.target.value; if (HEIGHT[g.t] === undefined) delete g.y; else g.y = HEIGHT[g.t]; }));
for (const k of ['d', 'a', 'y', 'swirl']) $(k).addEventListener('change', e => change(t => {
  const g = t.gates[state.sel], input = e.target, v = Math.min(+input.max, Math.max(+input.min, +input.value || 0));
  if (k == 'swirl' && !v) delete g.swirl; else g[k] = v;
}));
$('name').addEventListener('change', e => change(t => t.name = e.target.value.trim() || 'New track'));
$('id').addEventListener('change', e => change(t => t.id = e.target.value.replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'new'));
$('add').addEventListener('click', () => change(t => { t.gates.splice(state.sel + 1, 0, {t: 'gate', d: 80, a: 0}); state.sel++; }));
$('remove').addEventListener('click', () => change(t => { if (t.gates.length > 1) t.gates.splice(state.sel, 1); }));
$('undo').addEventListener('click', undo); $('redo').addEventListener('click', redo); $('fit').addEventListener('click', fit);
addEventListener('keydown', e => {
  if (e.target.matches('input, select')) return;
  if ((e.metaKey || e.ctrlKey) && e.code == 'KeyZ') { e.preventDefault(); (e.shiftKey ? redo : undo)(); }
});

const say = text => { $('status').textContent = text; };
$('fly').addEventListener('click', () => open('../../index.html?draft', 'tar-fly'));
$('copy').addEventListener('click', () => navigator.clipboard.writeText(trackSource(state.track)).then(() => say('Copied.'), () => say('Could not copy. Use Download.')));
$('download').addEventListener('click', () => {
  const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([trackSource(state.track)], {type: 'text/javascript'})), download: `${state.track.id}.js`});
  a.click(); URL.revokeObjectURL(a.href); say(`Put ${state.track.id}.js in src/data/tracks/ and list it in index.js.`);
});

let work = null; try { work = JSON.parse(localStorage.getItem('tar-editor')); } catch {}
load(work?.gates?.length ? work : TRACKS[0]); fit();
window.__editor = {state, load, undo}; // for the tests
