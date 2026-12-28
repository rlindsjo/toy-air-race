// The race course, flown top to bottom.
//   d: distance from the previous gate   a: turn on the way there in degrees (+ = right)
//   y: height of a ring's centre, or of a bar
//   swirl: how far the balls swing to each side on the way there, in metres. Following them is faster.
// Items: gate (fly between two pylons), ring, over / under (a bar),
//        right / left (pass one pylon on that side), finish
//        loop (fly under the bar and loop around it), roll (barrel roll around a floating pole)
export default {
  id: 'race', kind: 'race', name: 'Island race', section: 'Medium',
  medals: {gold: 7300, silver: 6300, bronze: 5000}, // points
  gates: [
    {t: 'gate',   d: 110, a: 0},
    {t: 'gate',   d: 85,  a: 22,  swirl: 6},
    {t: 'ring',   d: 80,  a: 25,  y: 9},
    {t: 'loop',   d: 100, a: 12,  y: 15},
    {t: 'over',   d: 100, a: 0,   y: 9,  swirl: 6},
    {t: 'under',  d: 75,  a: -15, y: 10},
    {t: 'right',  d: 75,  a: -20},
    {t: 'left',   d: 60,  a: 0},
    {t: 'right',  d: 60,  a: 0},
    {t: 'gate',   d: 80,  a: -40, swirl: 6},
    {t: 'ring',   d: 80,  a: -40, y: 17},
    {t: 'roll',   d: 110, a: -25, y: 12},
    {t: 'under',  d: 95,  a: -10, y: 10},
    {t: 'over',   d: 75,  a: -20, y: 10},
    {t: 'gate',   d: 85,  a: -40, swirl: 6},
    {t: 'loop',   d: 95,  a: -10, y: 15},
    {t: 'ring',   d: 95,  a: -15, y: 12},
    {t: 'finish', d: 100, a: 0,   swirl: 6},
  ],
};
