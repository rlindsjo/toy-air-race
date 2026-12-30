// How much slack a trick gets, and how much help Easy mode gives.
import {SCORING} from './scoring.js';

export const NORMAL = {
  speed: 1,                    // how fast the game runs
  steer: 0,                    // how strongly the plane is steered towards the ball line when you are not steering
  ballReach: SCORING.ballReach,
  trick: {ahead: 34,           // metres before the window where a press is taken, and waits for the right spot
          late: {loop: 0, dive: 0, roll: 0}, // metres added to the end of the window
          loopSide: 0, loopUnder: 4, diveOver: 2, rollReach: 11}, // where the plane must be: metres of extra width, depth under a loop's bar,
                                                         // height over a dive's bar, distance from a roll's pole
  wait: false,                 // does a press wait for the plane to get into place?
};
export const EASY = {
  speed: .85,
  steer: .3,
  ballReach: SCORING.ballReach + 1.5,
  trick: {ahead: 70, late: {loop: 0, dive: 0, roll: 3}, // a later loop would clip the bar
          loopSide: 4, loopUnder: 2, diveOver: 1, rollReach: 16},
  wait: true,
};
