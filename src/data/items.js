// What each item on a track is. A track only says which items go where (see tracks/).
//   task     what the prompt asks of the player
//   pylons   where they stand, in metres to the pilot's right of the item's centre. Touching one costs time.
//   bar      a bar across at the track's height y. Touching it costs time.
//   ring     radius of a ring centred at height y
//   pole     a floating pole along the flight path at height y, for rolling around
//   pass     how it is flown: between, over, under, side, ring or trick (see core/rules.js)
//   side     for pass 'side': +1 go right of it, -1 go left
//   trick    for pass 'trick': loop, dive (a loop downwards, over the bar) or roll. `window` is where along the item it may start.
//   aim      the ideal way through: `height` above the sea, or `rise` above y; `right` metres off centre
//   wrong    said when it is flown the wrong way
//   boost    what flying it cleanly adds to the boost meter
//   cheer    said when it is flown cleanly
// A new item made of these parts needs nothing but an entry here (and may be given a look in view/looks.js).
export const HALF = 8, PYLON_H = 15, RING_R = 5.2, POLE = 34, ROLL_R = 4.6;
// how thick things are to hit: a pylon narrows from bottom to top
export const HIT = {pylon: {radius: 1.45, taper: .85, margin: .1}, bar: {height: .6, depth: .7}};

const gatePair = [-HALF, HALF], barPosts = [-HALF - .6, HALF + .6];
export const ITEMS = {
  gate: {task: 'Between the pylons', pylons: gatePair, pass: 'between', aim: {height: 8}, boost: .08, cheer: 'Clean!'},
  finish: {task: 'Through the finish', pylons: gatePair, pass: 'between', aim: {height: 8}, boost: .08, cheer: 'Finish!'},
  ring: {task: 'Through the ring', ring: RING_R, pass: 'ring', aim: {rise: 0}, boost: .12, cheer: 'Clean ring!'},
  over: {task: 'Over the green bar', pylons: barPosts, bar: true, pass: 'over', aim: {rise: 4}, wrong: 'Go over green', boost: .08, cheer: 'Clean!'},
  under: {task: 'Under the red bar', pylons: barPosts, bar: true, pass: 'under', aim: {rise: -4.5}, wrong: 'Go under red', boost: .08, cheer: 'Clean!'},
  right: {task: 'Pass on the right', pylons: [0], pass: 'side', side: 1, aim: {height: 8, right: 4.6}, wrong: 'Pass on the right', boost: .08, cheer: 'Clean!'},
  left: {task: 'Pass on the left', pylons: [0], pass: 'side', side: -1, aim: {height: 8, right: -4.6}, wrong: 'Pass on the left', boost: .08, cheer: 'Clean!'},
  loop: {task: 'Fly under the bar, then loop', pylons: barPosts, bar: true, pass: 'trick', trick: 'loop', window: [-2, 5], aim: {rise: -8}, sign: 'LOOP'},
  dive: {task: 'Fly over the bar, then loop down', pylons: barPosts, bar: true, pass: 'trick', trick: 'dive', window: [-2, 3], aim: {rise: 8}, sign: 'DIVE'},
  roll: {task: 'Fly beside the pole, then roll', pole: true, pass: 'trick', trick: 'roll', window: [-POLE / 2 - 1, -POLE / 2 + 9], aim: {rise: 0, right: ROLL_R}, sign: 'ROLL'},
};
