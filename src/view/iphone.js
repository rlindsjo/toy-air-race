// What an iPhone in the browser is told before playing: keep the game on the Home Screen, and hold the phone
// sideways. Upright, the notice covers everything and a race under way is paused. The app never shows it: it is
// locked to landscape (ios/App/App/Info.plist).
const $ = i => document.getElementById(i);

export function iphoneNotice(pause) {
  if (window.Capacitor || !/iPhone|iPod/.test(navigator.userAgent)) return;
  const wide = matchMedia('(orientation:landscape)');
  let unsaved = navigator.standalone === false; // Safari, not started from the Home Screen
  const show = () => {
    $('n-turn').hidden = wide.matches; $('n-save').hidden = !unsaved; $('n-ok').hidden = !wide.matches;
    $('notice').hidden = wide.matches && !unsaved;
    if (!wide.matches) pause();
  };
  wide.addEventListener('change', show);
  $('n-ok').addEventListener('click', () => { unsaved = false; show(); });
  show();
}
