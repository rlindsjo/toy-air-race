// How items look. An item without an entry gets red pylons and a yellow bar, so a new one shows up without any of this.
export const RED = 0xe8402f, CREAM = 0xfff6e6, YELLOW = 0xffb71f, NAVY = 0x17408f, GREEN = 0x37b26b, PINK = 0xe23f97, BLUE = 0x3f7be8; // pink always means: do a trick here
export const DEFAULT_LOOK = {pylons: RED, bar: YELLOW, marker: null};
export const LOOKS = {
  finish: {pylons: NAVY, flag: true},
  right: {pylons: YELLOW, arrow: YELLOW},
  left: {pylons: NAVY, arrow: BLUE},
  over: {pylons: YELLOW, bar: GREEN},
  under: {pylons: YELLOW, bar: RED},
  loop: {pylons: PINK, bar: PINK},
  dive: {pylons: PINK, bar: PINK},
};
export const look = id => ({...DEFAULT_LOOK, ...LOOKS[id]});
