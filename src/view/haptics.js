// What you feel in your hand: a thump when you hit something.
// Only the app has it; the plugin comes from the native side, so in a browser nothing happens.
export class Haptics {
  constructor(plugin) {
    this.plugin = plugin; this.on = true;
    plugin?.selectionStart?.()?.catch?.(() => {}); // wakes the phone's haptics while the game loads, without a sound or a shake
  }
  get available() { return !!this.plugin; }
  send(method, options) { if (this.on && this.plugin) this.plugin[method](options)?.catch?.(() => {}); }
  // not the plugin's vibrate(): it starts a new haptics engine each time, and the game waits for it
  hit() { this.send('impact', {style: 'HEAVY'}); this.send('notification', {type: 'ERROR'}); }
}
