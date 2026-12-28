// Every kind of item once or twice, still with time to think. See race.js for the letters.
export default {
  id: 'harbour', kind: 'race', name: 'Harbour hop', section: 'Easy',
  medals: {gold: 7600, silver: 6600, bronze: 5300},
  gates: [
    {t: 'gate',   d: 110, a: 0},
    {t: 'ring',   d: 100, a: -18, y: 10},
    {t: 'over',   d: 100, a: -15, y: 9},
    {t: 'under',  d: 100, a: -10, y: 10},
    {t: 'loop',   d: 115, a: 0,   y: 15},
    {t: 'right',  d: 100, a: 18,  swirl: 5},
    {t: 'left',   d: 85,  a: 12},
    {t: 'gate',   d: 95,  a: 20},
    {t: 'roll',   d: 120, a: 10,  y: 12},
    {t: 'ring',   d: 105, a: 20,  y: 13},
    {t: 'gate',   d: 95,  a: 22,  swirl: 5},
    {t: 'finish', d: 100, a: 0},
  ],
};
