// What an iPhone is told before playing: hold the phone sideways and, in the browser, keep the game on the Home
// Screen. Upright, the notice covers everything and a race under way is paused.
const $ = i => document.getElementById(i);

export function iphoneNotice(pause) {
  if (!/iPhone|iPod/.test(navigator.userAgent)) return;
  const wide = matchMedia('(orientation:landscape)');
  let unsaved = !window.Capacitor && navigator.standalone === false; // Safari, not started from the Home Screen
  const show = () => {
    $('n-turn').hidden = wide.matches; $('n-save').hidden = !unsaved; $('n-ok').hidden = !wide.matches;
    $('notice').hidden = wide.matches && !unsaved;
    if (!wide.matches) pause();
  };
  wide.addEventListener('change', show);
  $('n-ok').addEventListener('click', () => { unsaved = false; show(); });
  show();
}
