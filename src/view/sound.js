// Small synthesised sounds, so there are no audio files to load.
let ac, eng, gain, low; export let muted = false;
export function startSound() {
  try { if (ac) { ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)(); eng = ac.createOscillator(); eng.type = 'sawtooth'; low = ac.createBiquadFilter(); low.frequency.value = 420;
    gain = ac.createGain(); gain.gain.value = 0; eng.connect(low).connect(gain).connect(ac.destination); eng.start(); } catch { ac = null; }
}
export function engine(speed, on) { if (!ac) return; const t = ac.currentTime; eng.frequency.setTargetAtTime(38 + speed * 1.5, t, .1); low.frequency.setTargetAtTime(250 + speed * 9, t, .1); gain.gain.setTargetAtTime(on && !muted ? .035 : 0, t, .08); }
export function setMuted(v) { muted = v; }
function note(f, at, len, vol = .12, type = 'triangle', to = f) { if (!ac || muted) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); }
export const sfx = {
  good: () => { note(660, 0, .12); note(990, .08, .18); }, bad: () => note(220, 0, .3, .16, 'square', 90), hit: () => note(160, 0, .25, .3, 'sine', 45),
  ball: () => note(1250, 0, .07, .03), trick: () => note(300, 0, .5, .08, 'sine', 900), done: () => { [523, 659, 784, 1046].forEach((f, i) => note(f, i * .1, .3)); }, beep: h => note(h ? 880 : 440, 0, h ? .4 : .15),
};
