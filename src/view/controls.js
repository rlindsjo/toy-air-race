// Keyboard, thumb stick and buttons. Turns them into steering and trick requests; the game decides what happens.
const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** game: {racing(), flying(), ended(), sign(), trick(kind, dir), note(text), restart(), togglePause(), pause(), inverted()} */
export function controls(game) {
  const keys = new Set(), stick = {id: null, x: 0, y: 0, ox: 0, oy: 0}; let boostHeld = false;
  const held = (...a) => a.some(c => keys.has(c));
  function release() { keys.clear(); boostHeld = false; stick.id = null; stick.x = stick.y = 0; $('knob').style.transform = ''; $('base').classList.remove('on'); }

  const nose = up => game.inverted() ? -up : up; // above 0 when this way of pushing raises the nose

  // The one trick key. At a sign it asks for that sign's trick, the way the arrows for it point. Elsewhere the held arrow picks: nose up loops, nose down loops
  // downwards (an inverted loop), left or right rolls.
  function trickKey() {
    const dir = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
    const up = nose(held('ArrowUp', 'KeyW') - held('ArrowDown', 'KeyS'));
    if (game.sign()) return game.trick(game.sign(), game.sign() == 'roll' ? dir : up);
    if (up) game.trick('loop', up); else if (dir) game.trick('roll', dir); else if (game.flying()) game.note('Hold an arrow too');
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const racing = game.racing();
    if (racing && /^(Arrow|Space)/.test(e.code)) e.preventDefault();
    // Space boosts, and would also press whichever button has the focus: not on the result screen, where you may
    // still be boosting, and no key that has been held down since before the button showed up
    if ((e.code == 'Space' && game.ended()) || (e.repeat && /^(Space|Enter)/.test(e.code))) e.preventDefault();
    if (e.repeat) return; if (racing) keys.add(e.code);
    if (e.code == 'KeyF') trickKey();
    else if (e.code == 'KeyR') game.restart(); else if (e.code == 'Escape' || e.code == 'KeyP') game.togglePause();
  });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { release(); game.pause(); }); document.addEventListener('visibilitychange', () => document.hidden && game.pause());

  const pad = $('pad'), R = 56;
  // The newest touch takes the stick: should a phone never report the last one lifting, it must not stay held.
  pad.addEventListener('pointerdown', e => { $('knob').style.transform = ''; stick.x = stick.y = 0; pad.setPointerCapture(e.pointerId); const b = pad.getBoundingClientRect(); stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; const q = $('base'); q.classList.add('on'); q.style.left = e.clientX - b.left + 'px'; q.style.top = e.clientY - b.top + 'px'; });
  pad.addEventListener('pointermove', e => { if (e.pointerId != stick.id) return; let x = e.clientX - stick.ox, y = e.clientY - stick.oy; const d = Math.hypot(x, y), m = d > R ? R / d : 1; x *= m; y *= m; $('knob').style.transform = `translate(${x}px,${y}px)`; const curve = v => Math.sign(v) * Math.abs(v) ** 1.3; stick.x = curve(x / R); stick.y = -curve(y / R); });
  const lift = e => { if (e.pointerId != stick.id) return; stick.id = null; stick.x = stick.y = 0; $('knob').style.transform = ''; const q = $('base'); q.classList.remove('on'); q.style.left = q.style.top = ''; }; pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift); pad.addEventListener('lostpointercapture', lift);

  const hold = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); on(); }); if (off) for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off); };
  hold('b-boost', () => boostHeld = true, () => boostHeld = false);
  // The one trick button. At a sign it asks for that sign's trick, the way the stick leans for it. Elsewhere it rolls (the way the stick leans), or loops the way the stick
  // pushes the nose.
  hold('b-trick', () => {
    const side = stick.x < -.3 ? -1 : stick.x > .3 ? 1 : 0, up = Math.abs(stick.y) > .3 ? Math.sign(nose(stick.y)) : 0;
    if (game.sign()) return game.trick(game.sign(), game.sign() == 'roll' ? side : up);
    if (Math.abs(stick.y) > .5 && Math.abs(stick.y) > Math.abs(stick.x)) game.trick('loop', Math.sign(nose(stick.y))); else game.trick('roll', side);
  });
  // iOS shows a magnifying glass under a finger that rests or double-taps. Only refusing the touch itself stops it;
  // the stick and buttons listen to pointer events, which still arrive.
  for (const type of ['touchstart', 'touchmove', 'touchend']) $('touch').addEventListener(type, e => e.preventDefault(), {passive: false});
  document.addEventListener('contextmenu', e => { if (e.target.closest('#touch')) e.preventDefault(); });

  return {
    release,
    set boost(v) { boostHeld = v; },
    /** What the player is asking for right now. */
    input() {
      const k = (...a) => held(...a) ? 1 : 0, x = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA') + stick.x, y = k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS') + stick.y;
      return {x: clamp(x, -1, 1), y: clamp(nose(y), -1, 1), boost: boostHeld || held('Space', 'ShiftLeft', 'ShiftRight')};
    },
  };
}
