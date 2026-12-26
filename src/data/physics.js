// How the plane flies.
export const TUNE = {
  cruise: 30, boost: 46,      // speed
  turn: 1.5, climb: .8,       // turn rate in rad/s, steepest climb in rad
  bank: 1.05,                 // how far it leans in a turn, in rad
  rollTime: .75, rollShift: 6, loopR: 7.5, ceiling: 38,
  zip: 4, zipMax: 12, zipFade: 4, // extra speed per swirl ball, its limit, and how fast it wears off
};
// The boost meter runs from 0 to 1. `fill` is what each thing adds (items say their own in items.js), `burn` what a second of boost uses.
export const BOOST = {start: .3, burn: .34, fill: {ball: .012, free: .12, trick: .5}};
