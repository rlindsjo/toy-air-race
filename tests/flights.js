// Fixed flights, sampled as they go. The recording in golden.json says how the game flew them,
// so that restructuring the code can be checked not to change how it plays.
// `g` is the running game: start, step, trick, boost, P (the plane) and s (the state).
export const FLIGHTS = {
  autopilot: {ai: true}, straight: {ai: 'straight'}, boost: {ai: 'boost'}, practice: {ai: true, practice: true},
  // nobody steering: missed gates, penalties and being put back on course
  idle: {seconds: 90}, 'idle practice': {seconds: 40, practice: true},
  // boosting with a loop and rolls away from any sign
  freestyle: {seconds: 30, boost: true, tricks: {350: ['loop', 0], 900: ['roll', -1], 1500: ['roll', 1]}},
};

// Runs in the browser and in Node, so it may not use anything from outside its own body.
export function fly(g, {ai = false, practice = false, seconds = 150, boost = false, tricks = {}}) {
  const out = [], round = (v, n) => +v.toFixed(n);
  const sample = n => { const s = g.s, p = g.P; out.push([n, s.next, round(p.x, 2), round(p.y, 2), round(p.z, 2), round(p.h, 3), round(p.speed, 2), round(s.meter, 3), round(s.time, 2), s.pen, s.balls, s.bonus, s.clean]); };
  g.start(practice); g.boost = boost;
  let n = 0;
  for (; g.s.mode != 'end' && n < 90 * seconds; n++) {
    if (tricks[n]) g.trick(...tricks[n]);
    g.step(1 / 90, ai); if (n % 90 == 0) sample(n);
  }
  sample(n); g.boost = false; return out;
}
