// The training flight: one of each, far apart. A mistake means another try, not a penalty. See race.js for the letters.
export default {
  id: 'practice', kind: 'practice', name: 'Practice flight',
  gates: [
    {t: 'gate',   d: 110, a: 0},
    {t: 'ring',   d: 110, a: 15,  y: 11},
    {t: 'over',   d: 110, a: 0,   y: 9},
    {t: 'under',  d: 110, a: 0,   y: 10},
    {t: 'right',  d: 110, a: -15},
    {t: 'left',   d: 90,  a: 0},
    {t: 'loop',   d: 125, a: 0,   y: 15},
    {t: 'dive',   d: 135, a: 0,   y: 15},
    {t: 'roll',   d: 135, a: 0,   y: 12},
    {t: 'finish', d: 120, a: 0,   swirl: 6},
  ],
};
