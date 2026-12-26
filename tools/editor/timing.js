// How long the ways through take, flown by the autopilot after every change.
import {state, onChange, change, refresh} from './state.js';
import * as map from './map.js';
import {compare} from '../../src/core/analyze.js';

const $ = i => document.getElementById(i), COLOUR = {short: '#12305c', balls: '#e0408a'};
$('extra').insertAdjacentHTML('beforeend', `<h2>Timing</h2><div id="times" class="hint">Flying…</div>
  <label><input type="checkbox" id="paths" checked> Show the flown paths: <span style="color:${COLOUR.short}">shortest</span> <span style="color:${COLOUR.balls}">ball line</span></label>
  <div id="problems" class="bad"></div><div id="splits"></div>
  <div class="row"><button id="medals">Set medals from these flights</button></div><div id="medal-line" class="hint"></div>
  <p class="hint">Shortest way: crosses each gate where the way is shortest and ignores swirls. Both boost whenever there is boost. A person can do better or worse than the autopilot.</p>`);

let runs = [], timer = 0;
const table = (head, rows) => `<table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.join('')}</table>`;
const row = (cells, on, gate) => `<tr${on ? ' class="on"' : ''}${gate === undefined ? '' : ` data-gate="${gate}"`}>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
const stretches = run => run.splits.map((t, i) => t - (run.splits[i - 1] ?? 0));

function show() {
  $('times').innerHTML = table(['Route', 'Time', 'Balls', 'Points'], runs.map(r => row([r.name, `${r.result.time.toFixed(1)} s`, r.result.balls, r.result.total])));
  $('problems').innerHTML = runs.flatMap(r => r.problems.slice(0, 3).map(p => `<div>${r.name}: ${p}</div>`)).join('');
  const [short, balls] = runs.map(stretches);
  // + means following the balls took longer on that stretch
  $('splits').innerHTML = table(['Gate', 'Shortest', 'Ball line', 'Balls ±'], state.track.gates.map((g, i) => {
    const d = balls[i] - short[i], known = !isNaN(d);
    return row([`${i + 1}. ${g.t}`, known ? short[i].toFixed(2) : '–', known ? balls[i].toFixed(2) : '–', known ? `<span style="color:${d > .05 ? '#c0261c' : d < -.05 ? '#1f7a3d' : 'inherit'}">${d > 0 ? '+' : ''}${d.toFixed(2)}</span>` : '–'], i == state.sel, i);
  }));
  const m = state.track.medals; $('medal-line').textContent = m ? `Medals: gold ${m.gold}, silver ${m.silver}, bronze ${m.bronze}` : '';
  map.draw();
}
function fly() { runs = compare(state.track); show(); }
onChange(() => { clearTimeout(timer); $('times').style.opacity = .5; timer = setTimeout(() => { fly(); $('times').style.opacity = 1; }, 250); });

$('splits').addEventListener('click', e => { const r = e.target.closest('[data-gate]'); if (r) { state.sel = +r.dataset.gate; refresh(); } });
$('paths').addEventListener('change', map.draw);
// gold is about the better of the two main flights, rounded down
$('medals').addEventListener('click', () => { fly(); const gold = Math.floor(Math.max(runs[0].result.total, runs[1].result.total) / 100) * 100 - 200; change(t => t.medals = {gold, silver: gold - 1000, bronze: gold - 2300}); });

map.layers.unshift({draw(c) {
  if (!$('paths').checked) return;
  for (const run of runs) { if (!COLOUR[run.id]) continue; c.strokeStyle = COLOUR[run.id]; c.lineWidth = 1.2; c.beginPath(); run.path.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...map.toScreen(p))); c.stroke(); }
}});
