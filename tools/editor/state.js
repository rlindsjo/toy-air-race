// The track being edited, what is selected, and undo.
import {layout} from '../../src/core/course.js';
import {Balls} from '../../src/core/balls.js';
import {placeIslands} from '../../src/core/islands.js';

export const state = {track: null, sel: 0, gates: [], dots: [], islands: []};
const listeners = [], past = [], future = [];
export const onChange = f => listeners.push(f);

const snapshot = () => JSON.stringify(state.track);
let saved = '';

/** Works out the course again and redraws. Call after any change. */
export function refresh() {
  state.sel = Math.max(0, Math.min(state.sel, state.track.gates.length - 1));
  state.gates = layout(state.track.gates);
  state.dots = new Balls(state.gates).dots;
  state.islands = placeIslands(state.gates).islands;
  for (const f of listeners) f();
}
/** A change is finished: remember it, so it can be undone and survives a reload. */
export function commit() {
  const now = snapshot(); if (now == saved) return;
  past.push(saved); future.length = 0; saved = now; store();
}
export function change(f) { f(state.track); refresh(); commit(); }
function store() { localStorage.setItem('tar-editor', saved); localStorage.setItem('tar-draft', JSON.stringify({...state.track, id: 'draft', kind: 'race', medals: state.track.medals ?? {gold: 7300, silver: 6300, bronze: 5000}})); }

export function load(track) {
  const first = !state.track; state.track = structuredClone(track); state.sel = 0;
  if (!first) past.push(saved); future.length = 0; saved = snapshot(); store(); refresh();
}
function step(from, to) {
  if (!from.length) return; to.push(saved); saved = from.pop(); state.track = JSON.parse(saved); store(); refresh();
}
export const undo = () => step(past, future), redo = () => step(future, past);
