// What you feel in your hand: a light tapping when flying low, and a thump when you hit something.
// Only the app has it; the plugin comes from the native side, so in a browser nothing happens.
export class Haptics {
  constructor(plugin) {
    this.plugin = plugin; this.on = true; this.due = this.quiet = 0;
    plugin?.selectionStart?.()?.catch?.(() => {}); // wakes the phone's haptics while the game loads, without a sound or a shake
  }
  get available() { return !!this.plugin; }
  send(method, options) { if (this.on && this.plugin) this.plugin[method](options)?.catch?.(() => {}); }
  /** near: how low the plane is, from 0 (not low) to 1 (at the surface), as for the spray. */
  step(dt, near) {
    this.quiet = Math.max(0, this.quiet - dt); this.due = near ? this.due - dt : 0;
    if (!near || this.due > 0 || this.quiet) return;
    this.due = .16 - .09 * near; // the lower, the faster
    this.send('impact', {style: near > .65 ? 'MEDIUM' : 'LIGHT'});
  }
  hit() { this.quiet = .45; this.send('impact', {style: 'HEAVY'}); this.send('notification', {type: 'ERROR'}); } // the tapping waits, so the thump stands out
}
