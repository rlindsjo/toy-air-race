// How much slack a trick gets, and how much help Easy mode gives.
export const NORMAL = {
  trick: {ahead: 34,           // metres before the window where a press is taken, and waits for the right spot
          late: {loop: 0, roll: 0}, // metres added to the end of the window
          loopSide: 0, loopUnder: 4, rollReach: 11}, // where the plane must be: metres of extra width, depth under a loop's bar, distance from a roll's pole
  wait: false,                 // does a press wait for the plane to get into place?
};
export const EASY = {
  trick: {ahead: 70, late: {loop: 0, roll: 3}, // a later loop would clip the bar
          loopSide: 4, loopUnder: 2, rollReach: 16},
  wait: true,
};
